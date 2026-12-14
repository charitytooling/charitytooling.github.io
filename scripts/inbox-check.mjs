// Offline #34. Exercise the actual query builders, cache, Calls page and
// sponsor timeline. The only transport is this fictional in-memory reader.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { PostgrestClient } from '@supabase/postgrest-js';
import { QueryClient } from '@tanstack/react-query';

const charity = 'river', user = 'jordan', other = 'casey';
const state = { charity, user, qc: new QueryClient(), requests: [], tables: {} };
state.client = new PostgrestClient('https://fixture.invalid', {
  fetch: async (url, init) => {
    const { pathname, searchParams: params } = new URL(url);
    const table = pathname.slice(1);
    state.requests.push({ table, params, method: init.method });
    // Ignore server-side filters to also exercise sponsor/charity checks.
    const data = state.tables[table];
    return data ? Response.json(data) : Response.json({ message: 'Unavailable' }, { status: 403 });
  },
});
const mocks = {
  './supabase': 'export const supabase = state.client;',
  '@/lib/supabase': 'export const supabase = state.client;',
  '@/auth/AuthProvider': 'export const useAuth = () => ({user: state.user && {id: state.user}});',
  '@/state/activeCharity': 'export const useActiveCharity = () => ({activeCharityId: state.charity});',
};
const bundle = await build({
  stdin: { resolveDir: resolve('.'), loader: 'tsx', contents: `
    import { renderToStaticMarkup } from 'react-dom/server';
    import { StaticRouter } from 'react-router-dom/server';
    import { QueryClientProvider } from '@tanstack/react-query';
    import { CallsPage } from '@/routes/Calls';
    import { SponsorTimeline } from '@/routes/contact/timeline/Timeline';
    import { useInbox } from '@/state/inbox';
    export { sortCallsIn } from '@/routes/Calls';
    export { stillCurrent, reviewList } from '@/routes/calls/review';
    function Capture() { state.inbox = useInbox(state.charity, state.user); return null; }
    function render(component, location) {
      return renderToStaticMarkup(<QueryClientProvider client={state.qc}>
        <StaticRouter location={location}>{component}</StaticRouter>
      </QueryClientProvider>);
    }
    export const draw = (query = '') => render(<CallsPage />, '/calls' + query);
    export const capture = () => render(<Capture />, '/calls');
    export const history = (props) => render(<SponsorTimeline {...props} />, '/contact/maple');
  ` },
  platform: 'node', format: 'cjs', bundle: true, write: false, jsx: 'automatic',
  external: ['react', 'react-router-dom', 'react-dom', '@tanstack/react-query'],
  alias: { '@': resolve('src') }, define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'fixtures', setup(b) {
    b.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(mocks, path) ? { path, namespace: 'fixture' } : undefined);
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: mocks[path] }));
  } }],
});
const mod = {};
new Function('require', 'module', 'state', bundle.outputFiles[0].text)(createRequire(import.meta.url), mod, state);
const { draw, capture, history, sortCallsIn, reviewList, stillCurrent } = mod.exports;
let checks = 0;
function same(actual, expected) { assert.deepEqual(actual, expected); checks++; }
const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
const before = ago(20), now = ago(10), after = ago(1);
const customer = { id: 'maple', display_name: 'Maple Partners', charity_id: charity, archived_at: null };
const base = { charity_id: charity, customer_id: customer.id, customer, contact_id: 'maya' };
const text = { ...base, id: 't', direction: 'inbound', status: 'received', keyword: null, rep_id: null,
  body: 'Could we volunteer?', other_number: '+12025550111', created_at: now, set_aside_at: null };
const sent = { ...text, id: 's', direction: 'outbound', status: 'sent', rep_id: other, created_at: after };
const stop = { ...text, id: 'z', keyword: 'stop', body: 'STOP', created_at: after };
const email = { ...base, id: 'e', subject: 'Spring plans', sent_at: before, to_email: 'maya@example.test',
  status: 'bounced', resend_id: 'delivery', sent_by: other };
const thread = { ...base, id: 'thread', user_id: user, last_mail_at: after };
const mail = { ...base, id: 'm', thread_id: thread.id, thread, sent_at: after, from_sponsor: true,
  direction: 'in', subject: 'Saved invitation', rfc_message_id: 'one@example.test' };
const call = { ...base, id: 'c', direction: 'inbound', started_at: now, status: 'voicemail', rep_id: null };
const keys = (sources, rep = null, ownership) => reviewList(sources, rep, ownership).map((r) => r.key);
const all = { texts: [text], emails: [email], mail: [mail] };
const own = { accounts: new Set(['maple']), due: new Set() };
same(keys(all), ['sponsor_mail_messages:m', 'text_messages:t', 'email_log:e']);
same(keys(all, user), ['sponsor_mail_messages:m']);
same(keys(all, other), ['email_log:e']);
same(keys(all, user, own), ['sponsor_mail_messages:m', 'text_messages:t']);
for (const [person, count] of [['maya', 1], ['', 1], ['lee', 0]]) {
  same(keys({ texts: [text] }, user, { accounts: new Set(), due: new Set(['maple:' + person]) }).length, count);
}
same(keys({ texts: [text, text, { ...text, id: 'old', created_at: before }] }), ['text_messages:t']);
same(keys({ texts: [text, sent] }, user, own), []);
same(keys({ texts: [{ ...sent, rep_id: user, status: 'failed', created_at: before }, { ...sent, id: 'second' }] }, user), []);
same(keys({ texts: [text, { ...sent, other_number: '+12025550112' }] }), ['text_messages:t']);
for (const message of [stop, { ...stop, created_at: now }, { ...stop, keyword: 'help' }, { ...stop, keyword: 'start' }]) {
  same(keys({ texts: [text, message] }), []);
}
for (const status of ['refused', 'undelivered', 'failed']) {
  same(keys({ texts: [text, { ...sent, status }] }), ['text_messages:s']);
}
same(keys({ texts: [{ ...text, other_number: null }, { ...text, set_aside_at: after }] }), []);
same(keys({ emails: [email, { ...email, id: 'copy', sent_at: now, status: 'delivered' }] }), ['email_log:e']);
same(keys({ emails: [email, { ...email, id: 'new', resend_id: 'new', sent_by: user,
  sent_at: now, status: 'delivered', to_email: ' MAYA@EXAMPLE.TEST ' }] }, other), []);
same(keys({ emails: [email, { ...email, id: 'new', resend_id: 'new', sent_at: now, to_email: 'lee@example.test' }] }),
  ['email_log:new', 'email_log:e']);
for (const status of ['delivered', 'delayed', 'sent']) same(keys({ emails: [{ ...email, status }] }), []);
const copy = { ...mail, id: 'n', thread_id: 'also', thread: { ...thread, id: 'also', user_id: other } };
same(keys({ mail: [mail, copy] }), ['sponsor_mail_messages:m']);
same(keys({ mail: [mail, copy] }, other), ['sponsor_mail_messages:n']);
same(keys({ mail: [mail, { ...copy, thread: { ...copy.thread, last_mail_at: ago(0) } }] }), []);
for (const change of [{ thread: null }, { thread: { ...thread, charity_id: 'hill' } },
  { thread: { ...thread, customer_id: 'elm' } }, { sent_at: before }, { from_sponsor: false }, { sent_at: null }]) {
  same(keys({ mail: [{ ...mail, ...change }] }), []);
}

const missed = { ...call, id: 'miss', status: 'missed', started_at: before };
const unknown = { ...call, id: 'unknown', customer_id: null };
const aside = { ...unknown, id: 'aside', set_aside_at: now };
const calls = [call, missed, unknown, aside];
same(sortCallsIn(calls, [customer]), { toReturn: [call], toFile: [unknown], setAside: [aside] });
same(sortCallsIn(calls, [{ ...customer, last_contacted_at: after }]).toReturn, []);
same(sortCallsIn(calls, []).toReturn, []);
same(sortCallsIn(calls, [{ ...customer, archived_at: now }]).toReturn, []);
same(sortCallsIn([missed, call], [customer]).toReturn, [call]);
same(sortCallsIn([{ ...call, direction: 'outbound' }, { ...call, status: 'completed' }], [customer]).toReturn, []);

const { qc } = state;
const seed = (key, data) => qc.setQueryData(key, data);
const read = (key) => qc.getQueryCache().find({ queryKey: key }).fetch();
const reviewKeys = ['texts', 'email_log', 'sponsor_mail_saved'].map((name) => [name, 'inbox', charity, user]);
const load = () => Promise.all(reviewKeys.map(read));
const profile = (id) => ({ user_id: id, full_name: id === user ? 'Jordan Sample' : 'Casey Sample' });
const role = (role) => seed(['memberships', user], [{ charity_id: charity, role }]);
try {
  seed(['charities', user], [{ id: charity, default_tz: 'America/Chicago' }, { id: 'hill', default_tz: 'UTC' }]);
  seed(['teammates', charity], [profile(user), profile(other)]);
  role('rep');
  seed(['calls', 'in', charity], calls);
  seed(['customers', charity, 'active'], [customer]);
  const loose = { ...text, id: 'u', customer_id: null, body: 'Unmatched' };
  seed(['texts', 'to-file', charity], [loose, { ...loose, id: 'v' }]);
  seed(['texts', 'set-aside', charity], [{ ...loose, id: 'w', set_aside_at: after }]);
  seed(['sponsor_mail_status', user, charity], { state: 'yes', address: 'private@example.test' });
  seed(['unfiled_mail', 'list', charity, '', 'someone-else'], { threads: [{ subject: 'Private subject' }] });
  same(draw().includes('Loading conversations'), true);
  same(qc.getQueryCache().findAll({ queryKey: ['unfiled_mail'] }).length, 1);
  state.tables = {
    text_messages: [text, loose, { ...text, id: 'wrong', charity_id: 'hill' }, { ...text, id: 'missing', customer: null }],
    email_log: [email, { ...email, id: 'gone', customer: { ...customer, archived_at: now } }],
    sponsor_mail_messages: [mail, { ...mail, id: 'mixed', customer: { ...customer, charity_id: 'hill' } }],
  };
  const results = await load();
  same(results.map((r) => r.rows.map((row) => row.id)), [['t'], ['e'], ['m']]);
  same(state.requests.map((r) => r.table), ['text_messages', 'email_log', 'sponsor_mail_messages']);
  for (const { params } of state.requests) {
    same(params.get('charity_id'), 'eq.river');
    same(params.get('limit'), '1000');
    same(params.has('rep_id') || params.has('thread.user_id'), false);
    same(/body_html|body_text|gmail_thread_id/.test(params.get('select')), false);
    const when = params.get('created_at') ?? params.get('sent_at');
    same(Math.round((Date.now() - Date.parse(when.slice(4))) / 86400000), 30);
  }
  const html = draw();
  for (const words of ['Shared inbox', 'My mail to file', 'Calls to return (1)', 'Calls to file (1)',
    'Texts to file (from 1 number)', 'Put it back', 'Could we volunteer?', 'Spring plans', 'Saved invitation',
    '?event=text_messages%3At', '?event=email_log%3Ae', '?event=sponsor_mail_messages%3Am', '?event=calls%3Ac']) {
    same(html.includes(words), true);
  }
  same(/unread|Private subject|private@example|compose=|Write again|>Reply<|>Send</i.test(html), false);
  same(draw('?rep=casey').includes('Saved invitation'), true);
  same(draw('?rep=casey').includes('value="casey"'), false);
  role('admin');
  same(draw('?rep=casey').includes('Saved invitation'), false);
  same(draw('?rep=casey').includes('Spring plans'), true);
  same(draw('?rep=casey').includes('Calls to return (1)'), true);
  same(draw('?rep=gone').includes('Saved invitation'), true);
  same(draw('?outcome=undelivered').includes('Could we volunteer?'), false);
  same(draw('?outcome=answered').includes('Spring plans'), false);
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  state.tables.approaches = [];
  state.tables.follow_ups = [{ customer_id: 'maple', contact_id: 'maya' }];
  const assignment = qc.getQueryCache().findAll({ queryKey: ['inbox_ownership', charity, user] })[0];
  await assignment.fetch();
  same(draw('?rep=me').includes('Could we volunteer?'), true);
  const scope = state.requests.at(-1).params;
  same(scope.get('assigned_to'), 'eq.jordan');
  same(scope.get('google_meeting_id'), 'is.null');
  same(scope.get('due_date').startsWith('lte.'), true);
  same(scope.get('status'), 'in.(open,snoozed)');

  // Refetch the clicked source through the real observer. A changed
  // conversation or a refused read cannot proceed on the cached result.
  capture();
  const [saved, incoming, failed] = reviewList(all, null);
  same(await stillCurrent(incoming, state.inbox, null), true);
  state.tables.text_messages = [text, sent];
  same(await stillCurrent(incoming, state.inbox, null), false);
  state.tables.text_messages = [text, stop];
  same(await stillCurrent(incoming, state.inbox, null), false);
  same(draw().includes('Could we volunteer?'), false);
  state.tables.sponsor_mail_messages = [mail, copy];
  const [otherCopy] = reviewList({ mail: [mail, copy] }, other);
  same(await stillCurrent(otherCopy, state.inbox, other), true);
  state.tables.sponsor_mail_messages = [];
  same(await stillCurrent(saved, state.inbox, null), false);
  state.tables.email_log = null;
  same(await stillCurrent(failed, state.inbox, null), false);
  same(draw().includes('Retry'), true);
  same(draw().includes('No conversations to review'), false);
  same(draw().includes('Spring plans'), false);
  state.tables.email_log = [email];
  same(await stillCurrent(failed, state.inbox, null), true);
  same(draw().includes('Spring plans'), true);
  seed(['calls', 'in', charity], null);
  same(draw().includes('Couldn’t load all calls'), true);
  seed(['calls', 'in', charity], []);
  seed(['texts', 'set-aside', charity], null);
  same(draw().includes('Couldn’t load all calls'), true);
  seed(['texts', 'set-aside', charity], []);
  // Filing moves a group to the shared conversation once. Its earlier
  // event remains available in History.
  seed(['texts', 'to-file', charity], []);
  state.tables.text_messages = [text, { ...text, created_at: before, id: 'u' }];
  await read(reviewKeys[0]);
  same(draw().includes('Texts to file'), false);
  same(draw().split('Could we volunteer?').length, 2);
  state.tables.text_messages = Array(1000).fill(text);
  await read(reviewKeys[0]);
  same(draw().includes('1,000 records'), true);
  same(draw().split('Could we volunteer?').length, 2);
  same(state.requests.every((r) => r.method === 'GET'), true);
  state.charity = 'hill';
  same(/Spring plans|My mail to file|Could we volunteer/.test(draw()), false);
  state.charity = charity;
  state.user = other;
  seed(['charities', other], [{ id: charity, default_tz: 'UTC' }]);
  same(/Spring plans|My mail to file|Could we volunteer/.test(draw()), false);
  state.user = null;
  same(draw().includes('Conversations to review'), false);
  state.user = user;

  // A deep link reaches the original event, even after a long conversation.
  const notes = Array.from({ length: 110 }, (_, i) => ({ ...base, id: 'note' + i, created_at: now,
    kind: 'other', body: 'Other note', created_by: user }));
  seed(['email_log', 'customer', 'maple', 'note0'], [email]);
  seed(['sponsor_mail_saved', 'lines', 'maple'], []);
  seed(['sponsor_mail_saved', 'sponsor', 'maple'], []);
  const props = { customerId: 'maple', charityId: charity, notes, calls: [], followUps: [], userId: user,
    teammates: [], people: [], isAdmin: false, loading: false, newestLast: true };
  same(history(props).includes('Spring plans'), false);
  const focused = history({ ...props, eventKey: failed.key });
  same(focused.includes('Spring plans'), true);
  same(focused.split('aria-current="true"').length, 2);
  same(history({ ...props, eventKey: 'email_log:removed' }).includes('event is unavailable'), true);
} finally {
  qc.clear();
}
console.log('inbox-check:', checks, 'checks passed');
