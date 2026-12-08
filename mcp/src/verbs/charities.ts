// Verbs that change a charity. They write the same columns the charity's
// admin page writes, as the signed-in person, and the database decides whether
// that person may: an admin of the charity, or a super admin.

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { changedFields, cleanText, dbError, fail, NOTHING_CHANGED, ok, type Caller } from '../context';
import { CHARITY_COLUMNS, CHARITY_FACTS, CHARITY_SETTINGS } from './find';

const text = (what: string) => z.string().max(4000).nullable().optional().describe(`${what} Send "" or null to empty it; leave it out to keep it.`);

// Each fact's meaning, in the words the app's own form uses (src/lib/fields.ts).
const FACT_LABELS: Record<string, string> = {
  fact_legal_name: 'Legal name, if different from the name the app shows.',
  fact_what_we_do: 'What the charity does, in a sentence or two.',
  fact_who_we_serve: 'Who it serves. Finishes the sentence "We serve ...".',
  fact_where_we_serve: 'Where it serves, for example "anywhere in Texas".',
  fact_story_1: 'A true story, two or three sentences. No name without permission.',
  fact_story_2: 'A second true story.',
  fact_form_990_year: 'Year of the latest filing (Form 990).',
  fact_revenue: 'Revenue that year, as it would be said: "$412,000".',
  fact_people_helped: 'People helped that year, as it would be said: "about 140 people".',
  fact_program_percent: 'Share of income that goes to the work, for example "97%". Check it against the filing.',
  fact_form_990_url: 'Link to the filing.',
  fact_next_contact_name: 'Name of the person a sponsor is passed to next.',
  fact_next_contact_title: 'That person\'s title.',
  fact_tax_receipt_answer: 'The answer to "Will the donor get a tax receipt?".',
  fact_reporting_promise: 'What the charity reports back on a grant.',
};

const settingsShape = {
  name: z.string().min(2).max(200).optional().describe('The charity\'s name as the app shows it.'),
  ein: text('The EIN.'),
  address_line1: text('Street address.'),
  address_line2: text('Second address line.'),
  city: text('City.'),
  state: text('State.'),
  postal_code: text('Postal code.'),
  country: text('Country, such as US.'),
  default_tz: z.string().min(3).max(64).optional().describe('An IANA time zone, such as America/Chicago.'),
  resend_from_name: text('The name emails from this charity are sent under.'),
  receipt_signatory_name: text('Who signs a donation receipt.'),
  receipt_disclaimer: text('The disclaimer printed on a receipt.'),
};

const factsShape = Object.fromEntries(
  CHARITY_FACTS.map((k) => [k, text(FACT_LABELS[k] ?? k)]),
) as Record<(typeof CHARITY_FACTS)[number], ReturnType<typeof text>>;

/** The patch a caller's arguments make: only what was sent, empty boxes as null. */
export function patchFrom(args: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const k of keys) {
    const v = args[k];
    if (v === undefined) continue;
    patch[k] = typeof v === 'string' || v === null ? cleanText(v) : v;
  }
  return patch;
}

export function validTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function registerCharityVerbs(server: McpServer, caller: Caller): void {
  async function update(charityId: string, patch: Record<string, unknown>, keys: readonly string[]) {
    if (Object.keys(patch).length === 0) return fail('Nothing to change: no field was sent.');
    const before = await caller.db.from('charities').select(CHARITY_COLUMNS).eq('id', charityId).maybeSingle();
    if (before.error) return dbError(before.error);
    if (!before.data) return fail('No such charity, or your account cannot see it.');
    const { data, error } = await caller.db.from('charities').update(patch).eq('id', charityId).select(CHARITY_COLUMNS);
    if (error) return dbError(error);
    const after = (data ?? [])[0];
    if (!after) return fail(NOTHING_CHANGED + ' Changing a charity takes an admin of that charity or a super admin.');
    const changed = changedFields(before.data as unknown as Record<string, unknown>, after as unknown as Record<string, unknown>, keys);
    return ok({ charity_id: charityId, changed, ...(Object.keys(changed).length === 0 ? { note: 'Saved, and every field already held that value.' } : {}) });
  }

  server.registerTool(
    'update_charity_settings',
    {
      title: 'Change a charity\'s settings',
      description:
        'Changes a charity\'s name, EIN, address, time zone, sender name or receipt wording. Send only the fields to change. Takes an admin of the charity or a super admin. The sending email address, bank details and Stripe are not changed here: a wrong sending address stops every email the charity sends, so that one is set in the app. Answers with each field\'s old and new value.',
      inputSchema: z.object({ charity_id: z.string().uuid(), ...settingsShape }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      const patch = patchFrom(args, CHARITY_SETTINGS);
      if (patch.name === null) return fail('A charity needs a name.');
      if (typeof patch.default_tz === 'string' && !validTimeZone(patch.default_tz)) {
        return fail(`"${patch.default_tz}" is not a time zone the app knows. Use a name such as America/Chicago.`);
      }
      return update(args.charity_id, patch, CHARITY_SETTINGS);
    },
  );

  server.registerTool(
    'update_charity_facts',
    {
      title: 'Change a charity\'s facts',
      description:
        'Fills in or changes the facts reps quote: what the charity does, who and where it serves, two stories, its Form 990 figures, the next contact, and its standard answers. These appear in the FAQ, the call script and email templates, so use the charity\'s own words and never invent a figure. Send only the facts to change. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({ charity_id: z.string().uuid(), ...factsShape }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      const patch = patchFrom(args, CHARITY_FACTS);
      if (Object.keys(patch).length === 0) return fail('Nothing to change: no fact was sent.');
      return update(args.charity_id, { ...patch, facts_updated_at: new Date().toISOString() }, CHARITY_FACTS);
    },
  );

  server.registerTool(
    'create_charity',
    {
      title: 'Add a charity',
      description:
        'Adds a new charity to CharityTooling, as the New charity page does. Takes a super admin. It starts with no members, sponsors, bank details or sending address; invite its first admin with invite_user. Check list_charities first so the same charity is not added twice.',
      inputSchema: z.object({
        name: z.string().min(2).max(200),
        ein: text('The EIN.'),
        address_line1: text('Street address.'),
        city: text('City.'),
        state: text('State.'),
        postal_code: text('Postal code.'),
        country: z.string().max(60).optional().describe('US unless said.'),
        default_tz: z.string().min(3).max(64).optional().describe('An IANA time zone. America/Chicago unless said.'),
        receipt_signatory_name: text('Who signs a donation receipt.'),
        receipt_disclaimer: text('Left out, the app\'s usual wording is used.'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      const tz = args.default_tz ?? 'America/Chicago';
      if (!validTimeZone(tz)) return fail(`"${tz}" is not a time zone the app knows. Use a name such as America/Chicago.`);
      const name = args.name.trim();
      const same = await caller.db.from('charities').select('id, name').ilike('name', name.replace(/[%_\\]/g, ' ')).limit(1);
      if (same.data && same.data.length > 0) {
        return fail(`A charity named "${(same.data[0] as { name: string }).name}" already exists (id ${(same.data[0] as { id: string }).id}). Nothing was added.`);
      }
      const payload = {
        ...patchFrom(args, ['ein', 'address_line1', 'city', 'state', 'postal_code', 'receipt_signatory_name']),
        name,
        country: args.country?.trim() || 'US',
        default_tz: tz,
        receipt_disclaimer:
          cleanText(args.receipt_disclaimer) ?? 'No goods or services were provided in exchange for this contribution.',
      };
      const { data, error } = await caller.db.from('charities').insert(payload).select('id, name').maybeSingle();
      if (error) return dbError(error);
      if (!data) return fail('The charity was not added. Adding one takes a super admin.');
      return ok({ created: data });
    },
  );
}
