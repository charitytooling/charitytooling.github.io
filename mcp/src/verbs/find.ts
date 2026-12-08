// Verbs that only read. Each one asks the database as the signed-in person,
// so what comes back is what that person could see in the app and no more.

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { dbError, fail, ok, type Caller } from '../context';

// What get_charity and the charity verbs show of a charity. Bank details, the
// Stripe account and the donation email templates are left out on purpose:
// they are edited in the app, on the charity's admin page, and an agent has no
// need to carry them.
export const CHARITY_SETTINGS = [
  'name',
  'ein',
  'address_line1',
  'address_line2',
  'city',
  'state',
  'postal_code',
  'country',
  'default_tz',
  'resend_from_name',
  'receipt_signatory_name',
  'receipt_disclaimer',
] as const;

export const CHARITY_FACTS = [
  'fact_legal_name',
  'fact_what_we_do',
  'fact_who_we_serve',
  'fact_where_we_serve',
  'fact_story_1',
  'fact_story_2',
  'fact_form_990_year',
  'fact_revenue',
  'fact_people_helped',
  'fact_program_percent',
  'fact_form_990_url',
  'fact_next_contact_name',
  'fact_next_contact_title',
  'fact_tax_receipt_answer',
  'fact_reporting_promise',
] as const;

// Read but never written here: a wrong sending address stops every email the
// charity sends, receipts included, so it is changed in the app.
export const CHARITY_READ_ONLY = ['resend_from_email', 'facts_updated_at', 'created_at'] as const;

export const CHARITY_COLUMNS = ['id', ...CHARITY_SETTINGS, ...CHARITY_READ_ONLY, ...CHARITY_FACTS].join(', ');

const READ = { readOnlyHint: true, openWorldHint: false } as const;

interface MemberRow {
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: 'admin' | 'rep';
  invited_at: string | null;
  accepted_at: string | null;
  deactivated_at: string | null;
  suspended_at: string | null;
}

/** Whether the caller is a super admin, by their own profile row. */
export async function isSuperAdmin(caller: Caller): Promise<boolean> {
  const { data } = await caller.db.from('profiles').select('is_super_admin').eq('id', caller.userId).maybeSingle();
  return (data as { is_super_admin?: boolean } | null)?.is_super_admin === true;
}

export function registerFindVerbs(server: McpServer, caller: Caller): void {
  server.registerTool(
    'whoami',
    {
      title: 'Who am I signed in as',
      description:
        'The account this connection acts as: its email, whether it is a super admin, and its role in each charity. Every other verb is limited to what this account may do in the app. Call this first.',
      inputSchema: z.object({}),
      annotations: READ,
    },
    async () => {
      const [profile, memberships, charities] = await Promise.all([
        caller.db.from('profiles').select('id, email, full_name, is_super_admin, suspended_at').eq('id', caller.userId).maybeSingle(),
        caller.db.from('charity_members').select('charity_id, role, accepted_at, deactivated_at').eq('user_id', caller.userId),
        caller.db.from('charities').select('id, name'),
      ]);
      if (profile.error) return dbError(profile.error);
      const names = new Map(((charities.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
      return ok({
        user_id: caller.userId,
        email: (profile.data as { email?: string | null } | null)?.email ?? caller.email,
        full_name: (profile.data as { full_name?: string | null } | null)?.full_name ?? null,
        is_super_admin: (profile.data as { is_super_admin?: boolean } | null)?.is_super_admin === true,
        memberships: ((memberships.data ?? []) as { charity_id: string; role: string; accepted_at: string | null; deactivated_at: string | null }[]).map((m) => ({
          charity_id: m.charity_id,
          charity_name: names.get(m.charity_id) ?? null,
          role: m.role,
          active: m.deactivated_at === null,
        })),
      });
    },
  );

  server.registerTool(
    'list_charities',
    {
      title: 'List charities',
      description:
        'Every charity this account can see, with its id and this account\'s role there. A super admin sees all of them; anyone else sees the ones they belong to.',
      inputSchema: z.object({}),
      annotations: READ,
    },
    async () => {
      const [charities, memberships, superAdmin] = await Promise.all([
        caller.db.from('charities').select('id, name, default_tz').order('name'),
        caller.db.from('charity_members').select('charity_id, role').eq('user_id', caller.userId),
        isSuperAdmin(caller),
      ]);
      if (charities.error) return dbError(charities.error);
      const roles = new Map(((memberships.data ?? []) as { charity_id: string; role: string }[]).map((m) => [m.charity_id, m.role]));
      return ok(
        ((charities.data ?? []) as { id: string; name: string; default_tz: string }[]).map((c) => ({
          id: c.id,
          name: c.name,
          default_tz: c.default_tz,
          my_role: roles.get(c.id) ?? (superAdmin ? 'super_admin' : null),
        })),
      );
    },
  );

  server.registerTool(
    'get_charity',
    {
      title: 'Read one charity',
      description:
        'One charity\'s settings (name, EIN, address, time zone, receipt wording) and its facts (what it does, who it serves, stories, figures). Bank details, Stripe and the donation email templates are not included; those are read and edited in the app.',
      inputSchema: z.object({ charity_id: z.string().uuid().describe('The charity\'s id, from list_charities.') }),
      annotations: READ,
    },
    async ({ charity_id }) => {
      const { data, error } = await caller.db.from('charities').select(CHARITY_COLUMNS).eq('id', charity_id).maybeSingle();
      if (error) return dbError(error);
      if (!data) return fail('No such charity, or your account cannot see it.');
      const row = data as unknown as Record<string, unknown>;
      const empty = CHARITY_FACTS.filter((k) => row[k] === null || row[k] === '');
      return ok({ ...row, facts_not_filled_in: empty });
    },
  );

  server.registerTool(
    'list_members',
    {
      title: 'List a charity\'s members',
      description:
        'The people in one charity: name, email, role (admin or rep), and whether they are active, deactivated or suspended. Only an admin of that charity or a super admin gets the list; anyone else gets an empty one.',
      inputSchema: z.object({ charity_id: z.string().uuid() }),
      annotations: READ,
    },
    async ({ charity_id }) => {
      const { data, error } = await caller.db.rpc('list_charity_members', { c_id: charity_id });
      if (error) return dbError(error);
      const rows = (data ?? []) as MemberRow[];
      if (rows.length === 0) {
        return ok({ members: [], note: 'No members came back. Either the charity has none, or your account is not an admin of it.' });
      }
      return ok({ members: rows.map(memberView) });
    },
  );

  server.registerTool(
    'list_invitations',
    {
      title: 'List invitations not yet accepted',
      description:
        'Invitations to one charity that nobody has accepted yet: who was invited, as what, and when it expires. The join code is not shown; it is on the charity\'s admin page in the app.',
      inputSchema: z.object({ charity_id: z.string().uuid() }),
      annotations: READ,
    },
    async ({ charity_id }) => {
      const { data, error } = await caller.db
        .from('invitations')
        .select('id, email, role, created_at, expires_at')
        .eq('charity_id', charity_id)
        .is('accepted_at', null)
        .order('created_at', { ascending: false });
      if (error) return dbError(error);
      return ok({ invitations: data ?? [] });
    },
  );

  server.registerTool(
    'find_user',
    {
      title: 'Find a person',
      description:
        'Looks a person up by part of their name or email, and says which charities they are in and as what. A super admin searches every account; a charity admin searches the members of their own charities. Use it to get the user_id the user verbs need.',
      inputSchema: z.object({
        query: z.string().min(2).describe('Part of a name or an email address. Case does not matter.'),
      }),
      annotations: READ,
    },
    async ({ query }) => {
      const needle = query.trim().toLowerCase();
      const { data: charities, error } = await caller.db.from('charities').select('id, name').order('name').limit(MAX_CHARITIES);
      if (error) return dbError(error);
      const list = (charities ?? []) as { id: string; name: string }[];

      const people = new Map<string, FoundUser>();
      const perCharity = await Promise.all(
        list.map(async (c) => {
          const { data } = await caller.db.rpc('list_charity_members', { c_id: c.id });
          return { charity: c, rows: (data ?? []) as MemberRow[] };
        }),
      );
      for (const { charity, rows } of perCharity) {
        for (const m of rows) {
          const person = people.get(m.user_id) ?? { user_id: m.user_id, email: m.email, full_name: m.full_name, memberships: [] };
          person.memberships.push({ charity_id: charity.id, charity_name: charity.name, ...memberStatus(m) });
          people.set(m.user_id, person);
        }
      }
      // Accounts that are in no charity yet. This returns rows to a super
      // admin only, and nothing to anyone else.
      const { data: everyone } = await caller.db.rpc('super_admin_user_overview', {});
      for (const u of (everyone ?? []) as { user_id: string; email: string | null; full_name: string | null }[]) {
        if (!people.has(u.user_id)) people.set(u.user_id, { user_id: u.user_id, email: u.email, full_name: u.full_name, memberships: [] });
      }

      const found = [...people.values()].filter((p) => matches(p, needle));
      return ok({
        users: found.slice(0, MAX_FOUND),
        ...(found.length > MAX_FOUND ? { note: `${found.length} people match; the first ${MAX_FOUND} are shown. Narrow the search.` } : {}),
        ...(found.length === 0 ? { note: 'Nobody matched among the people your account can see.' } : {}),
      });
    },
  );

  server.registerTool(
    'list_access_requests',
    {
      title: 'List sign-in requests',
      description:
        'People who signed in with Google and asked to be let in, and what was decided. Only a super admin gets the list; anyone else gets an empty one.',
      inputSchema: z.object({
        status: z.enum(['pending', 'approved', 'rejected']).optional().describe('Leave out for all of them.'),
      }),
      annotations: READ,
    },
    async ({ status }) => {
      let q = caller.db
        .from('charity_access_requests')
        .select('id, user_id, email, full_name, provider, note, status, requested_at, decided_at, charity_id, role, decision_note')
        .order('requested_at', { ascending: false })
        .limit(100);
      if (status) q = q.eq('status', status);
      const { data, error } = await q;
      if (error) return dbError(error);
      return ok({ requests: data ?? [] });
    },
  );

  server.registerTool(
    'find_sponsors',
    {
      title: 'Find sponsors in a charity\'s list',
      description:
        'Searches one charity\'s sponsors (donor-advised fund sponsors and other organizations) by part of the name. Gives each one\'s id, place, website, tags, fit and when it was last contacted. Archived sponsors are left out unless asked for.',
      inputSchema: z.object({
        charity_id: z.string().uuid(),
        query: z.string().min(2).describe('Part of the sponsor\'s name.'),
        include_archived: z.boolean().optional(),
        limit: z.number().int().min(1).max(50).optional().describe('How many to return. 20 unless said.'),
      }),
      annotations: READ,
    },
    async ({ charity_id, query, include_archived, limit }) => {
      // % and _ are wildcards to ILIKE, and a comma or parenthesis would end
      // the filter early. A name search needs none of them.
      const safe = query.trim().replace(/[%_,()\\]/g, ' ');
      let q = caller.db
        .from('customers')
        .select('id, display_name, city, state, website, tags, fit, last_contacted_at, archived_at')
        .eq('charity_id', charity_id)
        .ilike('display_name', `%${safe}%`)
        .order('display_name')
        .limit(limit ?? 20);
      if (!include_archived) q = q.is('archived_at', null);
      const { data, error } = await q;
      if (error) return dbError(error);
      return ok({ sponsors: data ?? [] });
    },
  );
}

const MAX_CHARITIES = 200;
const MAX_FOUND = 25;

interface FoundUser {
  user_id: string;
  email: string | null;
  full_name: string | null;
  memberships: { charity_id: string; charity_name: string; role: string; status: string }[];
}

function matches(p: FoundUser, needle: string): boolean {
  return (p.email ?? '').toLowerCase().includes(needle) || (p.full_name ?? '').toLowerCase().includes(needle);
}

export function memberStatus(m: Pick<MemberRow, 'role' | 'accepted_at' | 'deactivated_at' | 'suspended_at'>): { role: string; status: string } {
  const status = m.suspended_at ? 'suspended' : m.deactivated_at ? 'deactivated' : m.accepted_at ? 'active' : 'invited';
  return { role: m.role, status };
}

function memberView(m: MemberRow) {
  return { user_id: m.user_id, email: m.email, full_name: m.full_name, ...memberStatus(m), invited_at: m.invited_at, accepted_at: m.accepted_at };
}
