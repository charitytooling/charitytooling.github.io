// #38. Render the real disclosure, query hooks and field/verification logic
// with a fictional query cache. No providers, credentials or browser required.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const state = { user: 'rae', charity: 'brook' };
const cache = new Map();
const seen = [];
const put = (key, data, flags = {}) => cache.set(JSON.stringify(key), { data, isSuccess: true, ...flags });
state.read = ({ queryKey, enabled }) => {
  if (enabled === false) return { isPending: true };
  seen.push(queryKey);
  const result = cache.get(JSON.stringify(queryKey));
  assert.ok(result, 'Unexpected query ' + JSON.stringify(queryKey));
  return result;
};
const mocks = {
  '@/auth/AuthProvider': 'export const useAuth = () => ({user: state.user && {id:state.user}});',
  '@/state/activeCharity': 'export const useActiveCharity = () => ({activeCharityId:state.charity});',
  '@/lib/supabase': 'export const supabase = null;',
  '@/lib/edgeFunctions': 'export const edgeFunctions = null, functionRefusal = null;',
  '@tanstack/react-query': `
    export const useQuery = state.read;
    export const useMutation = () => { throw Error('Unexpected mutation'); };
    export const useQueryClient = null, useQueries = null, useInfiniteQuery = null;
  `,
};
const bundle = await build({
  stdin: { resolveDir: resolve('.'), loader: 'tsx', contents: `
    import { renderToStaticMarkup } from 'react-dom/server';
    import { StaticRouter } from 'react-router-dom/server';
    import { GettingStarted } from '@/routes/settings/GettingStarted';
    import { SettingsHeader } from '@/routes/settings/SettingsHeader';
    export { tutorialCards } from '@/state/tutorial';
    export const header = () => renderToStaticMarkup(
      <StaticRouter location="/settings"><SettingsHeader /></StaticRouter>
    );
    export { FACT_SECTIONS } from '@/lib/fields';
    export const draw = location => renderToStaticMarkup(
      <StaticRouter location={location}><GettingStarted /></StaticRouter>
    );
  ` },
  platform: 'node', format: 'cjs', bundle: true, write: false, jsx: 'automatic',
  external: ['react', 'react-router-dom', 'react-dom'],
  alias: { '@': resolve('src') },
  plugins: [{ name: 'fixtures', setup(builder) {
    builder.onResolve({ filter: /.*/ }, ({ path }) => path in mocks ? { path, namespace: 'fixture' } : undefined);
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: mocks[path] }));
  } }],
});
const mod = {};
new Function('require', 'module', 'state', bundle.outputFiles[0].text)(createRequire(import.meta.url), mod, state);
const { draw, FACT_SECTIONS, header, tutorialCards } = mod.exports;
const open = () => draw('/settings?setup=1');
const brook = { id: 'brook', name: 'Brook Garden', fact_what_we_do: null,
  receipt_signatory_name: null, receipt_logo_path: null, ach_account_number: 'PRIVATE' };
const grove = { id: 'grove', name: 'Grove Pantry', is_sandbox: true };
const rae = { id: 'rae', full_name: 'Rae Green', is_super_admin: false };
put(['profile', 'rae'], rae);
put(['charities', 'rae'], [brook, grove]);
put(['memberships', 'rae'], [{ charity_id: 'brook', role: 'admin' }, { charity_id: 'grove', role: 'rep' }]);
put(['phone_tables'], true);
put(['charity_verifications_table'], true);
for (const charity of [brook, grove]) {
  put(['charity', charity.id], charity);
  put(['charity_verifications', charity.id], []);
  put(['call_script', charity.id], []);
  put(['templates', charity.id, 'all'], []);
  put(['phone_line', charity.id], null);
  put(['sponsor_mail_status', 'rae', charity.id], { state: 'off' });
}
put(['rep_phone', 'rae'], { user_id: 'rae', verified_at: '2026-01-01', phone_number: 'PRIVATE' });

assert.match(draw('/settings'), /aria-expanded="false"/);
assert.match(draw('/settings?setup=0'), /aria-expanded="false"/);
assert.deepEqual(seen, []);
let page = open();
assert.match(page, /aria-expanded="true"/);
assert.match(page, /href="\/admin\/charities\/brook"/);
assert.match(page, /Never checked/);
assert.match(page, /Missing.*EIN/);
assert.match(page, /No active line/);
assert.match(page, /Reading is off/);
assert.match(page, /Rae Green.*Brook Garden/);
assert.match(page, /aria-expanded="false">Try a follow-up/);
assert.match(page, /aria-expanded="false">Compare roles with a sample teammate/);
assert.doesNotMatch(page, /Alex asks|Sam only needs/);
assert.doesNotMatch(page, /PRIVATE|Grove Pantry|<form|mailto:|tel:/);

const facts = Object.fromEntries(FACT_SECTIONS.flatMap(s => s.boxes.map(b => [b.column, 'PRIVATE'])));
put(['charity', 'brook'], { ...brook, ...facts, ein: 'PRIVATE', check_payable_to: 'PRIVATE',
  check_mail_to_line1: 'PRIVATE', check_mail_to_city: 'PRIVATE', check_mail_to_state: 'IL',
  check_mail_to_postal_code: '00000', receipt_signatory_name: 'PRIVATE', receipt_logo_path: 'PRIVATE' });
const check = { charity_id: 'brook', checked_on: '2020-01-01', next_due_on: '2099-01-01', meets_standard: true };
put(['charity_verifications', 'brook'], [check]);
put(['call_script', 'brook'], [{ charity_id: 'brook', body: 'PRIVATE' }]);
put(['templates', 'brook', 'all'], [{ charity_id: 'brook', subject: 'PRIVATE', body_md: 'PRIVATE' }]);
put(['phone_line', 'brook'], { charity_id: 'brook', active: true, phone_number: 'PRIVATE' });
const mail = { state: 'yes', address: 'PRIVATE@example.test' };
put(['sponsor_mail_status', 'rae', 'brook'], mail);
page = open();
for (const words of ['Facts filled in', 'Verified until', 'Logo saved', 'Script saved', 'Template saved',
  'Phone verified', 'Reading available']) assert.ok(page.includes(words), words);
assert.doesNotMatch(page, /PRIVATE/);

// A newer failure wins. Errors may retain stale data from a previous success.
put(['charity_verifications', 'brook'], [check, { ...check, checked_on: '2021-01-01', meets_standard: false }]);
put(['sponsor_mail_status', 'rae', 'brook'], { ...mail, until: '2001-01-01' });
put(['templates', 'brook', 'all'], [{ charity_id: 'brook', subject: 'old', body_md: 'old' }], { isError: true, isSuccess: false });
put(['phone_line', 'brook'], { charity_id: 'grove', active: true });
page = open();
assert.match(page, /Below 95%/);
assert.match(page, /Connect or verify your work mailbox/);
assert.match(page, /Templates unavailable/);
assert.match(page, /Phone status unavailable/);
assert.doesNotMatch(page, /Verified until|Reading available|Template saved|Phone verified/);

// Empty wording, other charities' rows and failed reads are not evidence.
put(['call_script', 'brook'], [{ charity_id: 'brook', body: '  ' }, { charity_id: 'grove', body: 'PRIVATE' }]);
put(['templates', 'brook', 'all'], [{ charity_id: 'brook', subject: 'filled', body_md: ' ' }]);
put(['charity_verifications', 'brook'], [{ ...check, next_due_on: '2021-01-01' }, { ...check, charity_id: 'grove', checked_on: '2022-01-01' }]);
page = open();
assert.match(page, /Missing call script/);
assert.match(page, /Missing email template/);
assert.match(page, /Overdue since/);
put(['charity', 'brook'], grove);
put(['charity_verifications', 'brook'], [check], { isError: true, isSuccess: false });
page = open();
assert.doesNotMatch(page, /Grove Pantry|Sandbox|Verified until|Facts filled in|Logo saved/);

state.charity = 'grove';
page = open();
assert.match(page, /Grove Pantry/);
assert.match(page, /Sandbox/);
assert.match(page, /Ask an admin/);
assert.match(page, /Try a follow-up/);
assert.doesNotMatch(page, /Compare roles|Sam only needs/);
assert.match(page, /href="\/today"/);
assert.doesNotMatch(page, /standard set/);
assert.doesNotMatch(page, /Brook Garden|\/admin\/|PRIVATE|Below 95%|Facts filled in/);

state.user = 'lee';
put(['charities', 'lee'], [grove]);
put(['memberships', 'lee'], [{ charity_id: 'grove', role: 'rep' }]);
put(['profile', 'lee'], { id: 'lee', full_name: '  ' });
put(['rep_phone', 'lee'], null);
put(['phone_line', 'grove'], { charity_id: 'grove', active: true });
put(['sponsor_mail_status', 'lee', 'grove'], { state: 'sign-in' });
page = open();
assert.match(page, /Your name: not filled in yet/);
assert.match(page, /Verify your phone/);
assert.match(page, /Sign in with Google/);
assert.doesNotMatch(page, /Rae Green|Reading is off|\/admin\//);
put(['sponsor_mail_status', 'lee', 'grove'], { state: 'no' });
put(['rep_phone', 'lee'], { user_id: 'rae', verified_at: '2026-01-01' });
assert.doesNotMatch(open(), /Phone verified/);
put(['phone_tables'], false);
page = open();
assert.doesNotMatch(page, /Verify your phone|Reading available|My Google inboxes/);
put(['memberships', 'lee'], []);
assert.doesNotMatch(open(), /Grove Pantry|\/admin\/|Try a follow-up|Compare roles/);
put(['profile', 'lee'], { id: 'lee', is_super_admin: true });
assert.match(open(), /href="\/admin\/charities\/grove"/);
assert.match(open(), /Compare roles/);

state.charity = 'brook'; // A remembered id grants no access.
seen.length = 0;
assert.doesNotMatch(open(), /Brook Garden|Grove Pantry|\/admin\//);
assert.ok(!seen.some(key => key.includes('brook')));
state.charity = 'grove';
put(['charities', 'lee'], [grove], { isError: true, isSuccess: false });
assert.doesNotMatch(open(), /Grove Pantry|\/admin\/|Try a follow-up|Compare roles/);
put(['charities', 'lee'], undefined, { isLoading: true, isPending: true, isSuccess: false });
assert.match(open(), /role="status"/);
state.user = null;
assert.match(open(), /role="alert"/);

// Same footer for reps and admins. Only admins are shown the route to
// their team, including when viewing a different charity as a rep.
for (const admin of [false, true]) {
  const cards = tutorialCards(admin);
  assert.deepEqual([...new Set(cards.map(c => c.tab).filter(Boolean))].sort(),
    ['contact', 'details', 'ledger', 'search', 'update']);
  assert.match(cards.find(c => c.id === 'contact').title, /Messages/);
  assert.equal(cards.some(c => c.id === 'admin' && c.tab === null && c.body.includes('Settings')), admin);
}
state.user = 'rae';
state.charity = 'grove';
seen.length = 0;
put(['charity_facts_columns'], true);
put(['charities_facts'], new Map([['brook', 2], ['grove', 7]]));
const mixed = header();
assert.match(mixed, /2 facts empty/);
assert.doesNotMatch(mixed, /7 facts empty/);
assert.match(mixed, /href="\/admin\/charities\/brook"/);
assert.doesNotMatch(mixed, /href="\/admin"|\/admin\/charities\/grove/);
for (const section of ['profile', 'email', 'phone', 'app', 'inboxes', 'calendar']) {
  assert.ok(mixed.includes('href="/settings?section=' + section + '"'));
}
assert.ok(!seen.some(key => key.includes('pending-count')));
put(['memberships', 'rae'], [{ charity_id: 'grove', role: 'rep' }]);
seen.length = 0;
assert.doesNotMatch(header(), /\/admin|facts empty/);
assert.ok(!seen.some(key => key.includes('charities_facts')));
put(['profile', 'rae'], { ...rae, is_super_admin: true });
put(['access-requests', 'pending-count'], 2);
assert.match(header(), /href="\/admin"/);
assert.match(header(), /href="\/admin\/requests".*2 requests waiting/);
put(['access-requests', 'pending-count'], 0);
assert.doesNotMatch(header(), /waiting/);
console.log('Getting started passed for admins, reps, interrupted checks, user and charity switches.');
