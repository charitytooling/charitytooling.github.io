// Verbs that read a rep's daily work: sponsors, their notes, follow-ups and
// donations. Nothing here writes. Each one asks the database as the signed-in
// person, so a member sees their own charity's records and nobody else's.
//
// Every read names its columns. What is not named does not leave the
// database: a donation's Stripe payment id and the path of its receipt file
// are never asked for.

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { dbError, fail, ok, type Caller } from '../context';

const READ = { readOnlyHint: true, openWorldHint: false } as const;

// A sponsor as a list shows it. The same columns as find_sponsors.
export const SPONSOR_LIST_COLUMNS = ['id', 'display_name', 'city', 'state', 'website', 'tags', 'fit', 'last_contacted_at', 'archived_at'] as const;

// A sponsor's record, as the Contact page shows it.
const SPONSOR_COLUMNS = [
  'id',
  'charity_id',
  'display_name',
  'website',
  'address_line1',
  'address_line2',
  'city',
  'state',
  'postal_code',
  'country',
  'preferred_contact_method',
  'last_contacted_at',
  'tags',
  'notes_summary',
  'ein',
  'filing_revenue',
  'filing_income',
  'filing_assets',
  'filing_tax_period',
  'filing_phone',
  'website_phone',
  'archived_at',
  'created_at',
  'updated_at',
] as const;
// Added by later migrations. A read that names a column the database does not
// have is refused whole, so these are asked for first and dropped if refused.
const SPONSOR_FIT_COLUMNS = ['fit', 'fit_scope', 'fit_note', 'fit_set_at'] as const;

const PERSON_COLUMNS = ['id', 'first_name', 'last_name', 'email', 'phone', 'note', 'is_primary', 'sort_order'] as const;
export const FOLLOW_UP_COLUMNS = ['id', 'customer_id', 'due_date', 'status', 'reason', 'created_at'] as const;
export const FOLLOW_UP_NEWER = ['contact_id', 'assigned_to', 'due_time'] as const;

// What list_donations asks for. stripe_payment_intent_id and
// receipt_storage_path are left out on purpose.
export const DONATION_COLUMNS = [
  'id',
  'amount_cents',
  'currency',
  'method',
  'received_date',
  'reference',
  'notes',
  'receipt_number',
  'receipt_sent_at',
  'created_at',
] as const;

export interface PgError {
  message: string;
  code?: string;
}
interface Answer {
  data: unknown;
  error: PgError | null;
  count?: number | null;
}

/** Postgres's "no such column", passed on by the API. */
function columnMissing(error: PgError | null): boolean {
  return error?.code === '42703';
}

/** A read with the newer columns, and once more without them if one is missing. */
async function readEither(run: (columns: string) => PromiseLike<Answer>, base: readonly string[], newer: readonly string[]): Promise<Answer> {
  const first = await run([...base, ...newer].join(', '));
  if (!columnMissing(first.error)) return first;
  return run(base.join(', '));
}

export type Row = Record<string, unknown>;
export const rows = (data: unknown): Row[] => (Array.isArray(data) ? (data as Row[]) : []);
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

function personName(p: Row | undefined): string | null {
  if (!p) return null;
  const name = [text(p.first_name), text(p.last_name)].filter(Boolean).join(' ');
  return name === '' ? null : name;
}

/** The sponsor's person a note or follow-up is with, or null. */
export function personView(p: Row | undefined): { id: unknown; name: string | null; title: string | null } | null {
  if (!p) return null;
  return { id: p.id, name: personName(p), title: text(p.title) };
}

/** A teammate as a note's author or a follow-up's owner. */
function teammateView(p: Row | undefined, id: unknown): { user_id: unknown; full_name: string | null; email: string | null } | null {
  if (id === null || id === undefined) return null;
  return { user_id: id, full_name: text(p?.full_name), email: text(p?.email) };
}

/** Today's date, YYYY-MM-DD, on the clock where the charity is. */
export function todayIn(timeZone: string | null | undefined, now: Date = new Date()): string {
  try {
    // Built from the parts, because how a locale orders a date is not the
    // same on every runtime.
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const ymd = `${part('year')}-${part('month')}-${part('day')}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : now.toISOString().slice(0, 10);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function daysBetween(fromYmd: string, toYmd: string): number {
  return Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86_400_000);
}

function money(cents: number, currency: string): string {
  try {
    return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: currency.toUpperCase() });
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

// A gift paid by card through Stripe carries Stripe's payment id in
// `reference`. Nothing from Stripe is passed on, so that one is blanked. A
// check number or a wire id typed by a rep is not Stripe's and stays.
const STRIPE_ID = /^(pi|ch|py|cs|in|sub|seti|pm|cus|re|txn|evt)_[A-Za-z0-9_]+$/;
export function withoutStripe(reference: unknown): string | null {
  const ref = text(reference);
  return ref && STRIPE_ID.test(ref.trim()) ? null : ref;
}

export const NO_SPONSOR = 'No such sponsor, or your account cannot see it.';

/**
 * Part of a sponsor's name as an ILIKE pattern. % and _ are ILIKE's own
 * wildcards, * is the API's spelling of %, and a comma or a parenthesis can
 * end a filter early. Each becomes _, which matches any one character, so a
 * name that holds one ("Example Fund, Inc.") is still found when it is typed
 * whole. Before 0.4.1 each became a space, and such a name was never found.
 */
export function namePattern(query: string): string {
  return `%${query.trim().replace(/[%_*,()\\]/g, '_')}%`;
}

/** Gifts added up as the sponsor's page adds them: every gift, in cents. */
export function givingTotal(gifts: Row[]): number {
  return gifts.reduce((sum, g) => sum + Number(g.amount_cents ?? 0), 0);
}

/** The sponsor's id, name and charity, or null when the caller cannot see it. */
export async function sponsorHead(caller: Caller, sponsorId: string): Promise<{ row: Row | null; error: PgError | null }> {
  const { data, error } = await caller.db.from('customers').select('id, display_name, charity_id, archived_at').eq('id', sponsorId).maybeSingle();
  return { row: (data as Row | null) ?? null, error };
}

export async function teammates(caller: Caller, ids: unknown[]): Promise<Map<unknown, Row>> {
  const wanted = [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
  if (wanted.length === 0) return new Map();
  const { data } = await caller.db.from('profiles').select('id, full_name, email').in('id', wanted);
  return new Map(rows(data).map((p) => [p.id, p]));
}

export async function sponsorPeople(caller: Caller, column: 'id' | 'customer_id', ids: unknown[]): Promise<Row[]> {
  const wanted = [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
  if (wanted.length === 0) return [];
  const answer = await readEither(
    (columns) => caller.db.from('customer_contacts').select(columns).in(column, wanted).order('sort_order'),
    PERSON_COLUMNS,
    ['title'],
  );
  return rows(answer.data);
}

export function followUpView(f: Row, today: string, people: Map<unknown, Row>, owners: Map<unknown, Row>, sponsors?: Map<unknown, Row>) {
  const due = String(f.due_date ?? '');
  const late = due ? daysBetween(due, today) : 0;
  return {
    id: f.id,
    due_date: f.due_date,
    due_time: f.due_time ?? null,
    days_overdue: late > 0 ? late : 0,
    status: f.status,
    reason: f.reason ?? null,
    ...(sponsors ? { sponsor: { id: f.customer_id, display_name: sponsors.get(f.customer_id)?.display_name ?? null } } : {}),
    with_person: personView(people.get(f.contact_id)),
    assigned_to: teammateView(owners.get(f.assigned_to), f.assigned_to),
  };
}

export function registerSponsorVerbs(server: McpServer, caller: Caller): void {
  server.registerTool(
    'list_sponsors',
    {
      title: 'List a charity\'s sponsors, by filter',
      description:
        'One charity\'s sponsors, narrowed by state, tag, fit and part of the name; every filter is optional and they combine. Gives the same short line per sponsor as find_sponsors, and the total that match, so a long list can be read a page at a time with offset. Archived sponsors are left out unless asked for. Use get_sponsor for one sponsor\'s full record.',
      inputSchema: z.object({
        charity_id: z.string().uuid().describe('The charity\'s id, from list_charities.'),
        state: z.string().trim().length(2).optional().describe('Two-letter state, such as TX.'),
        tag: z.string().trim().min(1).optional().describe('One tag, spelled exactly as it shows on a sponsor, such as National.'),
        fit: z.enum(['fit', 'not_fit', 'unsure', 'not_judged']).optional().describe('How the sponsor was judged. not_judged: nobody has said yet.'),
        query: z.string().trim().min(2).optional().describe('Part of the sponsor\'s name.'),
        include_archived: z.boolean().optional(),
        limit: z.number().int().min(1).max(100).optional().describe('How many to return. 25 unless said.'),
        offset: z.number().int().min(0).optional().describe('How many to skip, for the next page.'),
      }),
      annotations: READ,
    },
    async ({ charity_id, state, tag, fit, query, include_archived, limit, offset }) => {
      const size = limit ?? 25;
      const from = offset ?? 0;
      let q = caller.db.from('customers').select(SPONSOR_LIST_COLUMNS.join(', '), { count: 'exact' }).eq('charity_id', charity_id);
      if (state) q = q.eq('state', state.toUpperCase());
      // An array literal, quoted, so a tag with a comma or a space is one tag.
      if (tag) q = q.contains('tags', `{"${tag.replace(/(["\\])/g, '\\$1')}"}`);
      if (fit === 'not_judged') q = q.is('fit', null);
      else if (fit) q = q.eq('fit', fit);
      if (query) q = q.ilike('display_name', namePattern(query));
      if (!include_archived) q = q.is('archived_at', null);
      const { data, error, count } = await q.order('display_name').range(from, from + size - 1);
      if (error) return dbError(error);
      const sponsors = rows(data);
      const total = count ?? sponsors.length;
      const more = total > from + sponsors.length;
      return ok({
        total,
        offset: from,
        sponsors,
        ...(more ? { note: `${total} sponsors match; ${sponsors.length} are shown. Ask again with offset ${from + sponsors.length} for the next ones.` } : {}),
        ...(total === 0 ? { note: 'No sponsor matched. Either the filters leave none, or your account is not in this charity.' } : {}),
      });
    },
  );

  server.registerTool(
    'get_sponsor',
    {
      title: 'Read one sponsor\'s record',
      description:
        'One sponsor as its page in the app shows it: name, address, website, phones, EIN and filing figures, tags, fit, the giving total (every gift added up, in cents), when it was last contacted, the people there, the charity\'s own extra fields, the follow-ups still open, and which rep is locked in on it, if any. Notes and donations have their own verbs: list_notes and list_donations.',
      inputSchema: z.object({ sponsor_id: z.string().uuid().describe('The sponsor\'s id, from find_sponsors or list_sponsors.') }),
      annotations: READ,
    },
    async ({ sponsor_id }) => {
      const found = await readEither(
        (columns) => caller.db.from('customers').select(columns).eq('id', sponsor_id).maybeSingle(),
        SPONSOR_COLUMNS,
        SPONSOR_FIT_COLUMNS,
      );
      if (found.error) return dbError(found.error);
      const sponsor = found.data as Row | null;
      if (!sponsor) return fail(NO_SPONSOR);

      const [people, defs, values, followUps, approach, charity, gifts] = await Promise.all([
        sponsorPeople(caller, 'customer_id', [sponsor_id]),
        caller.db.from('customer_field_defs').select('id, label, kind, sort_order').eq('charity_id', String(sponsor.charity_id)).is('archived_at', null).order('sort_order'),
        caller.db.from('customer_field_values').select('field_def_id, value').eq('customer_id', sponsor_id),
        readEither(
          (columns) => caller.db.from('follow_ups').select(columns).eq('customer_id', sponsor_id).in('status', ['open', 'snoozed']).order('due_date'),
          FOLLOW_UP_COLUMNS,
          FOLLOW_UP_NEWER,
        ),
        // The table arrives with a later migration. Without it nobody is locked in.
        caller.db.from('approaches').select('id, rep_id, opened_at').eq('customer_id', sponsor_id).is('closed_at', null).limit(1),
        caller.db.from('charities').select('id, name, default_tz').eq('id', String(sponsor.charity_id)).maybeSingle(),
        // The giving total is added up from the gifts, as the sponsor's page
        // does. customers.giving_total_cents is a column nothing fills: on the
        // live database it read 0 for a sponsor with gifts.
        caller.db.from('donations').select('amount_cents').eq('customer_id', sponsor_id).limit(1000),
      ]);

      const open = rows(followUps.data);
      const lockedIn = rows(approach.data)[0];
      const names = await teammates(caller, [...open.map((f) => f.assigned_to), lockedIn?.rep_id]);
      const peopleById = new Map(people.map((p) => [p.id, p]));
      const valueByDef = new Map(rows(values.data).map((v) => [v.field_def_id, v.value]));
      const home = charity.data as Row | null;
      const today = todayIn(home?.default_tz as string | undefined);

      return ok({
        ...sponsor,
        // null, not 0, when the gifts could not be read.
        giving_total_cents: gifts.error ? null : givingTotal(rows(gifts.data)),
        charity_name: home?.name ?? null,
        people: people.map((p) => ({
          id: p.id,
          name: personName(p),
          title: text(p.title),
          email: p.email ?? null,
          phone: p.phone ?? null,
          note: p.note ?? null,
          is_primary: p.is_primary === true,
        })),
        extra_fields: rows(defs.data).map((d) => ({ label: d.label, kind: d.kind, value: valueByDef.get(d.id) ?? null })),
        open_follow_ups: open.map((f) => followUpView(f, today, peopleById, names)),
        locked_in: lockedIn ? { rep: teammateView(names.get(lockedIn.rep_id), lockedIn.rep_id), since: lockedIn.opened_at } : null,
      });
    },
  );

  server.registerTool(
    'list_notes',
    {
      title: 'Read a sponsor\'s notes',
      description:
        'The notes on one sponsor, newest first: what kind each is (call, email, meeting, research or other), its words, who wrote it, when, and which of the sponsor\'s people it was with. Read only.',
      inputSchema: z.object({
        sponsor_id: z.string().uuid().describe('The sponsor\'s id, from find_sponsors or list_sponsors.'),
        limit: z.number().int().min(1).max(200).optional().describe('How many to return. 50 unless said.'),
      }),
      annotations: READ,
    },
    async ({ sponsor_id, limit }) => {
      const head = await sponsorHead(caller, sponsor_id);
      if (head.error) return dbError(head.error);
      if (!head.row) return fail(NO_SPONSOR);
      const size = limit ?? 50;
      const answer = await readEither(
        (columns) => caller.db.from('notes').select(columns, { count: 'exact' }).eq('customer_id', sponsor_id).order('created_at', { ascending: false }).limit(size),
        ['id', 'kind', 'body', 'created_by', 'created_at'],
        ['contact_id'],
      );
      if (answer.error) return dbError(answer.error);
      const notes = rows(answer.data);
      const [authors, people] = await Promise.all([
        teammates(caller, notes.map((n) => n.created_by)),
        sponsorPeople(caller, 'id', notes.map((n) => n.contact_id)),
      ]);
      const peopleById = new Map(people.map((p) => [p.id, p]));
      const total = answer.count ?? notes.length;
      return ok({
        sponsor: { id: head.row.id, display_name: head.row.display_name },
        total,
        notes: notes.map((n) => ({
          id: n.id,
          kind: n.kind,
          body: n.body,
          created_at: n.created_at,
          written_by: teammateView(authors.get(n.created_by), n.created_by),
          with_person: personView(peopleById.get(n.contact_id)),
        })),
        ...(total > notes.length ? { note: `${total} notes in all; the newest ${notes.length} are shown.` } : {}),
      });
    },
  );

  server.registerTool(
    'list_follow_ups',
    {
      title: 'List a person\'s open follow-ups',
      description:
        'The follow-ups in one charity that are still to do (open or snoozed), soonest first, with the sponsor, the person to follow up with, whose it is and how many days overdue. Left alone it gives the signed-in account\'s own and those that belong to nobody yet, which is what the app\'s top bar counts. Name a user_id for a teammate\'s, or set everyone for the whole charity\'s.',
      inputSchema: z.object({
        charity_id: z.string().uuid().describe('The charity\'s id, from list_charities.'),
        user_id: z.string().uuid().optional().describe('Whose follow-ups. Leave out for the signed-in account\'s own.'),
        include_unassigned: z.boolean().optional().describe('Also those that belong to nobody. Yes unless said.'),
        everyone: z.boolean().optional().describe('Every open follow-up in the charity, whoever it belongs to.'),
        limit: z.number().int().min(1).max(200).optional().describe('How many to return. 100 unless said.'),
      }),
      annotations: READ,
    },
    async ({ charity_id, user_id, include_unassigned, everyone, limit }) => {
      const whose = user_id ?? caller.userId;
      const size = limit ?? 100;
      let q = caller.db
        .from('follow_ups')
        .select([...FOLLOW_UP_COLUMNS, ...FOLLOW_UP_NEWER].join(', '), { count: 'exact' })
        .eq('charity_id', charity_id)
        .in('status', ['open', 'snoozed']);
      if (!everyone) {
        q = include_unassigned === false ? q.eq('assigned_to', whose) : q.or(`assigned_to.eq.${whose},assigned_to.is.null`);
      }
      const [answer, charity] = await Promise.all([
        q.order('due_date').order('created_at').limit(size),
        caller.db.from('charities').select('id, name, default_tz').eq('id', charity_id).maybeSingle(),
      ]);
      if (answer.error) return dbError(answer.error);
      const list = rows(answer.data);
      const home = charity.data as Row | null;
      const today = todayIn(home?.default_tz as string | undefined);

      const sponsorIds = [...new Set(list.map((f) => f.customer_id).filter((id): id is string => typeof id === 'string'))];
      const [sponsorRows, people, owners] = await Promise.all([
        sponsorIds.length ? caller.db.from('customers').select('id, display_name').in('id', sponsorIds) : Promise.resolve({ data: [] }),
        sponsorPeople(caller, 'id', list.map((f) => f.contact_id)),
        teammates(caller, list.map((f) => f.assigned_to)),
      ]);
      const sponsors = new Map(rows(sponsorRows.data).map((s) => [s.id, s]));
      const peopleById = new Map(people.map((p) => [p.id, p]));
      const total = answer.count ?? list.length;
      return ok({
        today,
        whose: everyone ? 'everyone' : { user_id: whose, and_unassigned: include_unassigned !== false },
        total,
        follow_ups: list.map((f) => followUpView(f, today, peopleById, owners, sponsors)),
        ...(total > list.length ? { note: `${total} follow-ups in all; the ${list.length} due soonest are shown.` } : {}),
        ...(total === 0 ? { note: 'No open follow-up came back. Either there is none, or your account is not in this charity.' } : {}),
      });
    },
  );

  server.registerTool(
    'list_donations',
    {
      title: 'Read a sponsor\'s donations',
      description:
        'The gifts recorded from one sponsor, newest first: amount, how it was paid, the date received, the rep\'s reference and notes, and the receipt\'s number and when it was sent. Read only: a gift is recorded in the app, because recording one sends a receipt. Nothing from Stripe is passed on, and the receipt file is opened in the app.',
      inputSchema: z.object({ sponsor_id: z.string().uuid().describe('The sponsor\'s id, from find_sponsors or list_sponsors.') }),
      annotations: READ,
    },
    async ({ sponsor_id }) => {
      const head = await sponsorHead(caller, sponsor_id);
      if (head.error) return dbError(head.error);
      if (!head.row) return fail(NO_SPONSOR);
      const { data, error } = await caller.db
        .from('donations')
        .select(DONATION_COLUMNS.join(', '))
        .eq('customer_id', sponsor_id)
        .order('received_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) return dbError(error);
      const gifts = rows(data);
      const totals = new Map<string, number>();
      for (const g of gifts) {
        const currency = String(g.currency ?? 'usd').toLowerCase();
        totals.set(currency, (totals.get(currency) ?? 0) + Number(g.amount_cents ?? 0));
      }
      return ok({
        sponsor: { id: head.row.id, display_name: head.row.display_name },
        count: gifts.length,
        totals: [...totals].map(([currency, cents]) => ({ currency, amount_cents: cents, amount: money(cents, currency) })),
        donations: gifts.map((g) => {
          const currency = String(g.currency ?? 'usd').toLowerCase();
          return {
            id: g.id,
            amount_cents: g.amount_cents,
            amount: money(Number(g.amount_cents ?? 0), currency),
            currency,
            method: g.method,
            received_date: g.received_date,
            reference: withoutStripe(g.reference),
            notes: g.notes ?? null,
            receipt_number: g.receipt_number ?? null,
            receipt_sent_at: g.receipt_sent_at ?? null,
            recorded_at: g.created_at,
          };
        }),
      });
    },
  );
}
