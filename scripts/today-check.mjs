// Offline #32 rehearsal. Render the real page and exercise the actual query
// builder with fictional rows. No browser, credentials or service required.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { PostgrestClient } from '@supabase/postgrest-js';

const rep = 'jordan', charity = 'lake', zone = 'America/Chicago', day = '2030-12-31';
const state = {
  user: { id: rep }, charity, team: [{ user_id: rep }],
  charities: [{ id: charity, default_tz: zone }, { id: 'hill', default_tz: 'Asia/Tokyo' }],
};
const requests = [];
let tables = {};
state.client = new PostgrestClient('https://standin.invalid', {
  fetch: async (url, init) => {
    const { pathname, searchParams: params } = new URL(url);
    const table = pathname.slice(1);
    requests.push({ table, params, method: init.method });
    if (tables[table] === null) return Response.json({ message: 'Unavailable' }, { status: 403 });
    const offset = Number(params.get('offset') ?? 0);
    // Deliberately pass back other charities and reps too. A result still
    // has to match the active rep and charity before becoming a link.
    const rows = table === 'customers' && params.has('fit') ? tables.prospects : tables[table];
    return Response.json((rows ?? []).slice(offset, offset + Number(params.get('limit') ?? 1000)));
  },
});
const mocks = {
  '@/routes/Prepared': 'export const Prepared = () => null;',
  '@/lib/supabase': 'export const supabase = state.client;',
  '@/auth/AuthProvider': 'export const useAuth = () => ({user:state.user});',
  '@/state/charities': 'export const useMyCharities = () => ({data:state.charities});',
  '@/state/activeCharity': 'export const useActiveCharity = () => ({activeCharityId:state.charity});',
  '@/state/relationships': 'export const useTeammates = () => ({data:state.team});',
  '@tanstack/react-query': `
    export const useQuery = options => { state.key = options.queryKey; return state.query; };
    export const useMutation = () => {}; export const useQueryClient = () => {};
  `,
};
const bundle = await build({
  stdin: { resolveDir: resolve('.'), loader: 'tsx', contents: `
    import { renderToStaticMarkup } from 'react-dom/server';
    import { StaticRouter } from 'react-router-dom/server';
    import Today from '@/routes/Today';
    import { DayNav } from '@/components/DayNav';
    export { startPage, setStartToday } from '@/lib/startPage';
    export function nav(path) { return renderToStaticMarkup(<StaticRouter location={path}><DayNav /></StaticRouter>); }
    export { workDate } from '@/state/followUpDay';
    export { loadToday } from '@/state/today';
    export { charityDay, commitmentDate } from '@/lib/today';
    export function draw() { return renderToStaticMarkup(<StaticRouter location="/today"><Today /></StaticRouter>); }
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
const { draw, loadToday, charityDay, commitmentDate } = mod.exports;
let checks = 0;
function same(actual, expected) {
  assert.deepEqual(actual, expected);
  checks++;
}
function render(query) {
  state.query = query;
  state.key = null;
  return draw();
}
const load = () => loadToday(charity, rep, day, zone);
const midnight = new Date('2031-01-01T05:59:59.000Z');
same(charityDay(midnight, zone), day);
same(charityDay(midnight, 'Asia/Tokyo'), '2031-01-01');
same(charityDay(new Date(+midnight + 1000), zone), '2031-01-01');
same(charityDay(new Date('2030-03-10T08:00Z'), zone), '2030-03-10');
same(charityDay(midnight, 'Unknown/zone'), null);

same(commitmentDate(day, midnight, zone), 'today');
same(commitmentDate(day, midnight, 'Asia/Tokyo'), '1 day late');
same(commitmentDate(day, new Date(+midnight + 1000), zone), '1 day late');
same(commitmentDate(day, midnight, 'Unknown/zone'), day);
same(commitmentDate(day, midnight), day);

const { nav, startPage, setStartToday, workDate } = mod.exports;
same(workDate(midnight, zone), '2030-12-31');
same(workDate(midnight, 'Asia/Tokyo'), '2031-01-01');
same(workDate(new Date(+midnight + 1000), zone), '2031-01-01');
same(workDate(midnight, 'Unknown/zone'), workDate(midnight));
const device = new Map();
globalThis.localStorage = {
  getItem: (key) => device.get(key) ?? null,
  setItem: (key, value) => device.set(key, value),
  removeItem: (key) => device.delete(key),
};
same(startPage(rep), '/ledger');
same(setStartToday(rep, true), true);
same(startPage(rep), '/today');
same(startPage('another-account'), '/ledger');
same(setStartToday(rep, false), true);
same(device.size, 0);
device.set('ct.startPage.' + rep, '/calls');
same(startPage(rep), '/ledger');
same(setStartToday('', true), false);
globalThis.localStorage = { getItem() { throw Error(); }, setItem() { throw Error(); } };
same(startPage(rep), '/ledger');
same(setStartToday(rep, true), false);
delete globalThis.localStorage;
for (const path of ['/calendar', '/calls', '/today']) {
  const links = nav(path);
  same((links.match(/aria-current="page"/g) ?? []).length, 1);
  for (const link of ['/calendar', '/calls', '/today']) same(links.includes('href="' + link + '"'), true);
}
same(nav('/ledger'), '');
same(nav('/contact/abc'), '');
state.team = [];
same(nav('/calls'), '');
state.team = [{ user_id: rep }];

const quiet = await load();
same(render({ data: quiet }).includes('/settings?setup=1'), true);
same(render({ data: quiet }).includes('Start on Today'), true);
same(quiet, { rows: [], cut: false, unavailable: [] });
same(render({ data: quiet }).includes('Nothing on your list'), true);
same(state.key.slice(2, 4), [charity, rep]);
same(render({ isPending: true }).includes('Loading your day'), true);
same(render({ isError: true }).includes('Try again'), true);
state.team = [];
same(render({ data: quiet }).includes('active members'), true);
same(state.key, null);
state.team = [{ user_id: rep }];
state.charity = 'gone';
same(render({ data: quiet }).includes('Choose a charity'), true);
same(state.key, null);
state.charity = charity;

const stamp = '2030-12-31T19:00:00Z';
const base = { charity_id: charity, customer_id: 'maple', contact_id: 'maya' };
const task = { ...base, id: 'f', status: 'open', assigned_to: rep, created_by: 'casey', reason: 'Call Maya', due_date: day };
const meeting = { ...base, id: 'm', rep_id: rep, meet_url: 'https://meet.example.test/1', starts_at: '2031-01-01T04:00Z', minutes: 30 };
const slot = { ...task, id: 'slot', google_meeting_id: 'm', reason: 'Google Meet', due_date: '2031-01-01' };
const call = { ...base, id: 'call', direction: 'inbound', status: 'missed', rep_id: null, started_at: stamp };
const text = { ...base, id: 'text', customer_id: 'oak', direction: 'inbound', status: 'received', rep_id: null, other_number: '5550100', created_at: stamp };
const gift = { ...base, id: 'gift', created_by: rep, receipt_sent_at: null, amount_cents: 1000, currency: 'usd', received_date: day };
const email = { ...base, id: 'email', customer_id: 'elm', to_email: 'a@example.test', sent_at: stamp, status: 'bounced', sent_by: rep };
const mail = { ...base, id: 'mail', customer_id: 'elm', from_sponsor: true, thread_id: 'thread', sent_at: stamp, thread: { user_id: rep, customer_id: 'elm', charity_id: charity, last_mail_at: stamp } };
const sponsor = (id) => ({ id, display_name: id, charity_id: charity, archived_at: null, last_contacted_at: null,
  customer_contacts: [{ id: 'maya', first_name: 'Maya', last_name: 'Patel', phone: '5550100' }] });
const fit = { ...sponsor('fir'), fit: 'fit', fit_set_by: rep };
tables = {
  customers: [sponsor('maple'), sponsor('oak'), sponsor('elm'), fit, sponsor('team'), sponsor('no-route'), { ...sponsor('old'), archived_at: stamp },
    { ...sponsor('other'), charity_id: 'hill' }],
  follow_ups: [task, task, slot, slot, { ...task, id: 'late', contact_id: 'another', due_date: '2026-01-01', status: 'snoozed' },
    { ...task, id: 'done', status: 'done' }, { ...task, id: 'future', due_date: '2031-01-02' },
    { ...task, id: 'theirs', assigned_to: 'casey' }, { ...task, id: 'orphan', assigned_to: null },
    { ...task, id: 'old', customer_id: 'old' }, { ...task, id: 'lost', customer_id: 'missing' },
    { ...task, id: 'other', charity_id: 'hill', customer_id: 'other' }],
  meetings: [meeting],
  approaches: [{ ...base, customer_id: 'oak', rep_id: rep, closed_at: null }],
  calls: [call, call, { ...call, id: 'older', status: 'voicemail' }, { ...call, customer_id: null }],
  donations: [gift, gift, { ...gift, id: 'sent', receipt_sent_at: stamp }, { ...gift, id: 'team', created_by: 'casey' }],
  text_messages: [text, { ...text, other_number: '5550101', keyword: 'stop' },
    { ...text, other_number: '5550102', direction: 'outbound', rep_id: rep, status: 'undelivered' }],
  email_log: [email, { ...email, sent_by: 'casey', to_email: 'b@example.test' }],
  sponsor_mail_messages: [mail, mail, { ...mail, thread_id: 'theirs', thread: { ...mail.thread, user_id: 'casey' } }],
  prospects: [fit, { ...fit, id: 'team', fit_set_by: 'casey' }, { ...fit, id: 'no-route', customer_contacts: [] }],
};
requests.length = 0;
const busy = await load();
same(busy.rows.map((r) => r.key), ['task:f', 'meet:m', 'task:late', 'review:oak', 'review:elm', 'gift:gift', 'fit:fir']);
same(busy.rows[0].events.map((e) => e.label), ['Missed call']);
same(busy.rows[1].task.due_time, '22:00');
same(busy.rows[3].events.map((e) => e.label), ['Incoming text', 'Text didn’t arrive']);
same(busy.rows[4].events.map((e) => e.kind), ['delivery', 'reply']);
same(requests.length, 10);
same(requests.every((q) => q.method === 'GET' && q.params.get('charity_id') === 'eq.lake'), true);
const params = (name) => requests.find((q) => q.table === name).params;
same(params('follow_ups').get('assigned_to'), 'eq.jordan');
same(params('customers').get('fit_set_by'), 'eq.jordan');
same(['approaches', 'follow_ups', 'calls', 'text_messages', 'sponsor_mail_threads', 'email_log', 'donations'].every(
  (name) => params('customers').get(name) === 'is.null'), true);
same(params('sponsor_mail_messages').get('thread.user_id'), 'eq.jordan');
same(requests.some((q) => /body|snippet|transcript/.test(q.params.get('select'))), false);
const html = render({ data: busy });
same(html.includes('Maya Patel'), true);
same(html.includes('href="/contact/maple?details=1"'), true);
same(html.includes('href="/contact/oak"'), true);
same(html.match(/Join Meet/g)?.length, 1);
same(html.indexOf('Join Meet') < html.indexOf('Call Maya'), true);
same(html.includes('10:00 pm'), true);
same(html.includes('$10.00'), true);
same(html.includes('Nothing on your list'), false);

state.charity = 'hill';
const other = await loadToday('hill', rep, '2031-01-01', 'Asia/Tokyo');
same(other.rows.map((r) => r.key), ['task:other']);
same(render({ data: other }).includes('maple'), false);
same(state.key.slice(2, 4), ['hill', rep]);
state.charity = charity;
tables.customers[0].last_contacted_at = '2030-12-31T20:00Z';
tables.email_log.unshift({ ...email, sent_by: 'casey', status: 'delivered' });
tables.text_messages.unshift({ ...text, rep_id: 'casey', direction: 'outbound', status: 'sent' });
tables.sponsor_mail_messages = [{ ...mail, thread: { ...mail.thread, last_mail_at: '2030-12-31T21:00Z' } }];
same((await load()).rows.flatMap((r) => r.events.map((e) => e.label)), ['Text didn’t arrive']);
tables = {
  customers: [sponsor('maple'), sponsor('oak'), sponsor('elm')],
  calls: [call], text_messages: [text], meetings: null, follow_ups: [slot],
  sponsor_mail_messages: [{ ...mail, thread: { ...mail.thread, charity_id: 'hill' } }],
};
const partial = await load();
same(partial.rows, []);
same(partial.unavailable, ['Meetings']);
same(render({ data: partial }).includes('Nothing on your list'), false);
same(render({ data: partial }).includes('Refresh'), true);
tables = { customers: [sponsor('maple')], follow_ups: Array.from({ length: 1001 }, (_, i) => ({ ...task, id: String(i) })) };
requests.length = 0;
const many = await load();
same(many.rows.length, 1001);
same(many.cut, false);
same(requests.filter((q) => q.table === 'follow_ups').length, 2);
same(requests.filter((q) => q.table === 'customers').length, 2);
same(render({ data: many }).match(/Open follow-ups/g)?.length, 5);
same(render({ data: many }).includes('Show more'), true);
tables = {
  customers: [sponsor('maple'), sponsor('oak')],
  follow_ups: [task], calls: [{ ...call, rep_id: rep, status: 'voicemail' }],
  approaches: [{ ...base, customer_id: 'oak', rep_id: rep, closed_at: null }],
  text_messages: [{ ...text, keyword: 'stop' }, text],
};
same((await load()).rows.map((r) => [r.key, r.events.map((e) => e.label)]), [['task:f', ['Voicemail']]]);
tables.calls = [{ ...call, contact_id: 'someone-else' }];
same((await load()).rows[0].events, []);
tables.follow_ups = null;
tables.text_messages = Array(1000).fill(text);
const capped = await load();
same(capped.cut, true);
same(capped.unavailable, ['Follow-ups']);
same(capped.rows.map((r) => r.key), ['review:oak']);
same(render({ data: capped }).includes('Some work may be missing'), true);
tables.customers = null;
await assert.rejects(load, (error) => error.message === 'Unavailable');
checks++;
console.log(checks + ' checks passed.');
