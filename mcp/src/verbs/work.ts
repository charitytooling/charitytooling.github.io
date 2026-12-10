// Verbs that write a rep's own work: a note, a follow-up, and marking a
// follow-up done. Each writes what the app's own screen writes, as the
// signed-in person, so the database's rules and triggers decide exactly as
// they do for a tap in the app.
//
// What is different from the app, on purpose:
//   - A note's words open with a line saying an agent wrote it. A teammate
//     reading the sponsor's page sees that before anything else.
//   - A follow-up that belongs to a teammate is not marked done from here.
//
// Not here, and not to be added without the owner's word: recording a
// donation (it sends a receipt), sending an email, placing a call, and
// deleting or archiving anything.

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { dbError, fail, NOTHING_CHANGED, ok, type Caller } from '../context';
import {
  FOLLOW_UP_COLUMNS,
  FOLLOW_UP_NEWER,
  followUpView,
  NO_SPONSOR,
  personView,
  rows,
  sponsorHead,
  sponsorPeople,
  teammates,
  todayIn,
  type Row,
} from './sponsors';

const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false } as const;

// The first line of every note written from here.
export const AGENT_LINE = 'Written by an agent.';

// The kinds that say the sponsor was reached. The app stamps the sponsor's
// "last contacted" for these, and the database opens an approach (card #6).
const CONTACT_KINDS = ['call', 'email', 'meeting'];

const ARCHIVED = 'That sponsor is archived. Restore it in the app before adding to it.';

/** A real calendar day, written YYYY-MM-DD. */
export function isRealDay(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const when = new Date(`${ymd}T00:00:00Z`);
  return !Number.isNaN(when.getTime()) && when.toISOString().slice(0, 10) === ymd;
}

/** 'HH:MM' as the database keeps a time, or null when it is not a time of day. */
export function asTime(hhmm: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${m[2]}:00`;
}

/** The rep whose approach is open on a sponsor, or null. A missing table reads as nobody. */
async function lockedIn(caller: Caller, sponsorId: string): Promise<Row | null> {
  const { data } = await caller.db.from('approaches').select('id, rep_id, opened_at').eq('customer_id', sponsorId).is('closed_at', null).limit(1);
  return rows(data)[0] ?? null;
}

export function registerWorkVerbs(server: McpServer, caller: Caller): void {
  server.registerTool(
    'add_note',
    {
      title: 'Add a note to a sponsor',
      description:
        'Writes one note on a sponsor, as the signed-in person, for teammates to read. Its first line says an agent wrote it. Kind "research" or "other" only records words. Kind "call", "email" or "meeting" says the sponsor was reached: it also marks the sponsor as contacted today, and can lock the signed-in person in on that sponsor so teammates leave it to them. Use those three only for a contact your person really had, and read the words back to them before you call this. It does not send anything to the sponsor.',
      inputSchema: z.object({
        sponsor_id: z.string().uuid().describe('The sponsor\'s id, from find_sponsors or list_sponsors.'),
        kind: z.enum(['call', 'email', 'meeting', 'research', 'other']),
        body: z.string().trim().min(1).max(5000).describe('The note\'s words, as your person would write them.'),
        person_id: z.string().uuid().optional().describe('Which of the sponsor\'s people it was with: an id from get_sponsor\'s people.'),
      }),
      annotations: WRITE,
    },
    async ({ sponsor_id, kind, body, person_id }) => {
      const head = await sponsorHead(caller, sponsor_id);
      if (head.error) return dbError(head.error);
      if (!head.row) return fail(NO_SPONSOR);
      if (head.row.archived_at) return fail(ARCHIVED);

      const reached = CONTACT_KINDS.includes(kind);
      const [before, sponsorBefore] = await Promise.all([
        reached ? lockedIn(caller, sponsor_id) : Promise.resolve(null),
        reached ? caller.db.from('customers').select('id, last_contacted_at').eq('id', sponsor_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);

      const { data, error } = await caller.db
        .from('notes')
        .insert({
          customer_id: sponsor_id,
          charity_id: head.row.charity_id,
          kind,
          body: `${AGENT_LINE}\n${body}`,
          created_by: caller.userId,
          ...(person_id ? { contact_id: person_id } : {}),
        })
        .select('id, kind, body, created_at')
        .single();
      if (error) return dbError(error);
      const note = data as Row;

      // What the app does after a call, email or meeting note.
      let contacted: { from: unknown; to: unknown } | undefined;
      let after: Row | null = null;
      if (reached) {
        const stamp = await caller.db.from('customers').update({ last_contacted_at: new Date().toISOString() }).eq('id', sponsor_id).select('id, last_contacted_at');
        const stamped = rows(stamp.data)[0];
        if (stamped) contacted = { from: (sponsorBefore.data as Row | null)?.last_contacted_at ?? null, to: stamped.last_contacted_at };
        after = await lockedIn(caller, sponsor_id);
      }
      const people = person_id ? await sponsorPeople(caller, 'id', [person_id]) : [];
      const opened = reached && !before && after !== null && after.rep_id === caller.userId;

      return ok({
        added: { ...note, with_person: personView(people[0]) },
        sponsor: { id: head.row.id, display_name: head.row.display_name },
        changed: {
          ...(contacted ? { last_contacted_at: contacted } : {}),
          ...(opened ? { locked_in: { from: null, to: { rep_user_id: caller.userId, since: after?.opened_at ?? null } } } : {}),
        },
        note: [
          opened ? 'This note opened an approach: your person is now locked in on this sponsor for this charity, and teammates are told so. It is closed or handed over in the app.' : null,
          'Its author can edit or delete the note in the app for 24 hours; after that only an admin can delete it.',
        ]
          .filter(Boolean)
          .join(' '),
      });
    },
  );

  server.registerTool(
    'add_follow_up',
    {
      title: 'Add a follow-up on a sponsor',
      description:
        'Sets a follow-up on a sponsor for a day, as the signed-in person: it belongs to them and shows on their Calendar and in the top bar\'s count. Give the day as YYYY-MM-DD on the charity\'s own calendar (list_follow_ups says what today is there). A time of day and one of the sponsor\'s people are optional. It reminds nobody outside the app and sends nothing to the sponsor.',
      inputSchema: z.object({
        sponsor_id: z.string().uuid().describe('The sponsor\'s id, from find_sponsors or list_sponsors.'),
        due_date: z.string().describe('The day, as YYYY-MM-DD.'),
        reason: z.string().trim().max(500).optional().describe('What to do that day, in a few words.'),
        due_time: z.string().optional().describe('A time of day on the charity\'s clock, as HH:MM in 24 hours. Leave out for the day as a whole.'),
        person_id: z.string().uuid().optional().describe('Which of the sponsor\'s people to follow up with: an id from get_sponsor\'s people.'),
      }),
      annotations: WRITE,
    },
    async ({ sponsor_id, due_date, reason, due_time, person_id }) => {
      if (!isRealDay(due_date)) return fail(`"${due_date}" is not a day. Write it as YYYY-MM-DD, such as 2027-01-15.`);
      const time = due_time === undefined ? undefined : asTime(due_time);
      if (time === null) return fail(`"${due_time}" is not a time of day. Write it as HH:MM in 24 hours, such as 14:30.`);

      const head = await sponsorHead(caller, sponsor_id);
      if (head.error) return dbError(head.error);
      if (!head.row) return fail(NO_SPONSOR);
      if (head.row.archived_at) return fail(ARCHIVED);

      // The database gives it to whoever made it, as it does for the app.
      const { data, error } = await caller.db
        .from('follow_ups')
        .insert({
          customer_id: sponsor_id,
          charity_id: head.row.charity_id,
          due_date,
          reason: reason ? reason : null,
          ...(person_id ? { contact_id: person_id } : {}),
          ...(time ? { due_time: time } : {}),
        })
        .select([...FOLLOW_UP_COLUMNS, ...FOLLOW_UP_NEWER].join(', '))
        .single();
      if (error) return dbError(error);
      const made = data as unknown as Row;

      const [people, owners, charity] = await Promise.all([
        sponsorPeople(caller, 'id', [made.contact_id]),
        teammates(caller, [made.assigned_to]),
        caller.db.from('charities').select('id, default_tz').eq('id', String(head.row.charity_id)).maybeSingle(),
      ]);
      const today = todayIn((charity.data as Row | null)?.default_tz as string | undefined);
      const view = followUpView(made, today, new Map(people.map((p) => [p.id, p])), owners);
      return ok({
        added: view,
        sponsor: { id: head.row.id, display_name: head.row.display_name },
        ...(due_date < today ? { note: `That day is already past: today is ${today} where the charity is. It shows as overdue.` } : {}),
      });
    },
  );

  server.registerTool(
    'complete_follow_up',
    {
      title: 'Mark a follow-up done',
      description:
        'Marks one follow-up as done, as the signed-in person. Only their own follow-ups and those that belong to nobody: a teammate\'s is marked done by that teammate, in the app. Get the id from list_follow_ups or get_sponsor. It writes no note; add_note records what happened.',
      inputSchema: z.object({ follow_up_id: z.string().uuid().describe('The follow-up\'s id, from list_follow_ups or get_sponsor.') }),
      annotations: { ...WRITE, idempotentHint: true },
    },
    async ({ follow_up_id }) => {
      const columns = [...FOLLOW_UP_COLUMNS, ...FOLLOW_UP_NEWER, 'charity_id'].join(', ');
      const found = await caller.db.from('follow_ups').select(columns).eq('id', follow_up_id).maybeSingle();
      if (found.error) return dbError(found.error);
      const was = found.data as unknown as Row | null;
      if (!was) return fail('No such follow-up, or your account cannot see it.');

      const owners = await teammates(caller, [was.assigned_to]);
      if (was.assigned_to && was.assigned_to !== caller.userId) {
        const owner = owners.get(was.assigned_to);
        const who = (owner?.full_name as string | null) || (owner?.email as string | null) || 'a teammate';
        return fail(`That follow-up belongs to ${who}. From here only your own and those that belong to nobody are marked done; a teammate's is marked done in the app.`);
      }
      if (was.status === 'done') return ok({ changed: {}, note: 'It was already done. Nothing was changed.' });

      const { data, error } = await caller.db.from('follow_ups').update({ status: 'done' }).eq('id', follow_up_id).select(columns);
      if (error) return dbError(error);
      const now = (rows(data) as Row[])[0];
      if (!now) return fail(NOTHING_CHANGED);

      const [people, sponsor, charity] = await Promise.all([
        sponsorPeople(caller, 'id', [now.contact_id]),
        caller.db.from('customers').select('id, display_name').eq('id', String(now.customer_id)).maybeSingle(),
        caller.db.from('charities').select('id, default_tz').eq('id', String(now.charity_id)).maybeSingle(),
      ]);
      const today = todayIn((charity.data as Row | null)?.default_tz as string | undefined);
      const sponsors = new Map(sponsor.data ? [[(sponsor.data as Row).id, sponsor.data as Row]] : []);
      return ok({
        changed: { status: { from: was.status, to: now.status } },
        follow_up: followUpView(now, today, new Map(people.map((p) => [p.id, p])), owners, sponsors),
      });
    },
  );
}
