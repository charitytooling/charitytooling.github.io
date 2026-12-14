// Offline #34 and #42. Exercise the actual query builders, cache, Calls page and
// sponsor timeline. The only transport is this fictional in-memory reader.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { PostgrestClient } from '@supabase/postgrest-js';

// Match the bundled page's CommonJS instance of the online manager.
const { onlineManager, QueryClient } = createRequire(import.meta.url)('@tanstack/react-query');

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
    import { useInbox, useInboxOwnership } from '@/state/inbox';
    export { sortCallsIn } from '@/routes/Calls';
    export { checkReview, reviewList } from '@/routes/calls/review';
    function Capture() {
      state.inbox = useInbox(state.charity, state.user);
      state.ownership = useInboxOwnership(state.charity, state.user, state.day);
      return null;
    }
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
const { draw, capture, history, sortCallsIn, reviewList, checkReview } = mod.exports;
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
const person = { id: 'maya', email: ' MAYA@EXAMPLE.TEST ' };
const email = { ...base, customer: { ...customer, customer_contacts: [person] }, id: 'e', subject: 'Spring plans', sent_at: before, to_email: 'maya@example.test',
  status: 'bounced', resend_id: 'delivery', sent_by: other };
const thread = { ...base, id: 'thread', user_id: user, last_mail_at: after };
const mail = { ...base, id: 'm', thread_id: thread.id, thread, sent_at: after, from_sponsor: true,
  direction: 'in', subject: 'Saved invitation', rfc_message_id: 'one@example.test' };
const call = { ...base, id: 'c', direction: 'inbound', started_at: now, status: 'voicemail', rep_id: null };
const keys = (sources, rep = null, ownership) => reviewList(sources, rep, ownership).map((r) => r.key);
const all = { texts: [text], emails: [email], mail: [mail] };
const own = { accounts: new Map([['maple', [user]]]), tasks: new Map(), day: '2026-12-13' };
same(keys(all), ['sponsor_mail_messages:m', 'text_messages:t', 'email_log:e']);
same(keys(all, user), ['sponsor_mail_messages:m']);
same(keys(all, other), ['email_log:e']);
same(keys(all, user, own), ['sponsor_mail_messages:m', 'text_messages:t']);
for (const [person, count] of [['maya', 1], ['', 1], ['lee', 0]]) {
  const task = { assigned_to: user, due_date: own.day, contact_id: person || null };
  const assigned = { day: own.day, accounts: new Map(), tasks: new Map([['maple', [task]]]) };
  same(keys({ texts: [text] }, user, assigned).length, count);
  same(keys({ texts: [text] }, other, assigned).length, 0);
  same(keys({ texts: [text] }, user, { ...assigned, day: null }).length, 0);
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
for (const update of [{ status: 'refused' }, { status: 'failed', error_code: 21610 }]) {
  const [blocked] = reviewList({ texts: [{ ...sent, ...update }] }, null);
  same(blocked.guidance, 'Opt-out recorded. Do not text this number.');
}
same(reviewList({ emails: [{ ...email, status: 'complained' }] }, null)[0].guidance.includes('Do not resend'), true);
same(keys({ texts: [{ ...text, other_number: null }, { ...text, set_aside_at: after }] }), []);
same(keys({ emails: [email, { ...email, id: 'copy', sent_at: now, status: 'delivered' }] }), ['email_log:e']);
same(keys({ emails: [email, { ...email, id: 'new', resend_id: 'new', sent_by: user,
  sent_at: now, status: 'delivered', to_email: ' MAYA@EXAMPLE.TEST ' }] }, other), []);
same(keys({ emails: [email, { ...email, id: 'new', resend_id: 'new', sent_at: now, to_email: 'lee@example.test' }] }),
  ['email_log:new', 'email_log:e']);
for (const status of ['delivered', 'delayed', 'sent']) same(keys({ emails: [{ ...email, status }] }), []);
const copy = { ...mail, id: 'n', thread_id: 'also', thread: { ...thread, id: 'also', user_id: other } };
same(keys({ mail: [mail, copy] }), ['sponsor_mail_messages:m']);
const differentPerson = { ...copy, thread: { ...copy.thread, contact_id: 'lee' } };
for (const rep of [null, user, other]) {
  same(reviewList({ mail: [mail, differentPerson] }, rep)[0].contactId, null);
}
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
  same(state.requests[1].params.get('select').includes('customer_contacts(id,email)'), true);
  const html = draw();
  for (const words of ['Shared inbox', 'My mail to file', 'Calls to return (1)', 'Calls to file (1)',
    'Texts to file (from 1 number)', 'Put it back', 'Could we volunteer?', 'Spring plans', 'Saved invitation',
    '?event=text_messages%3At', '?event=email_log%3Ae', '?event=sponsor_mail_messages%3Am', '?event=calls%3Ac']) {
    same(html.includes(words), true);
  }
  const row = (markup, event) => {
    const line = markup.split('<li').find((part) => part.includes('?event=' + encodeURIComponent(event) + '"'));
    assert.ok(line, 'Missing row for ' + event);
    return line.split('</li>')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  };
  const bounce = (markup) => row(markup, 'email_log:e');
  const incomingText = (markup) => row(markup, 'text_messages:t');
  same(bounce(html).includes('Sender · Casey Sample'), true);
  same(bounce(html).includes('Check the address'), true);
  same(row(html, 'sponsor_mail_messages:m').includes('From sponsor · Saved by you'), true);
  same(incomingText(html).includes('From sponsor · Shared line'), true);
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
  // Everyone gets the same scoped assignment evidence as the rep picker.
  const assignment = qc.getQueryCache().findAll({ queryKey: ['inbox_ownership', charity, user] })[0];
  const day = assignment.queryKey[3];
  const shift = (days) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);
  const task = { ...base, assigned_to: user, due_date: day, status: 'open', google_meeting_id: null };
  const account = { charity_id: charity, customer_id: 'maple', closed_at: null, rep_id: other };
  state.tables.approaches = [{ ...account, charity_id: 'hill' }, { ...account, closed_at: now }];
  state.tables.follow_ups = [
    { ...task, contact_id: 'lee' }, { ...task, customer_id: 'another' }, { ...task, status: 'done' },
    { ...task, charity_id: 'hill' }, { ...task, google_meeting_id: 'meeting' },
  ];
  await assignment.fetch();
  const [approachQuery, taskQuery] = state.requests.slice(-2).map((r) => r.params);
  for (const params of [approachQuery, taskQuery]) {
    same(params.get('charity_id'), 'eq.river');
    same(params.get('limit'), '1000');
    same(/reason|created_by|opened_by|\*/.test(params.get('select')), false);
  }
  same(approachQuery.get('closed_at'), 'is.null');
  same(taskQuery.get('google_meeting_id'), 'is.null');
  same(taskQuery.get('status'), 'in.(open,snoozed)');
  same(taskQuery.has('due_date') || taskQuery.has('assigned_to') || approachQuery.has('rep_id'), false);
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(draw('?rep=casey').includes('Could we volunteer?'), false);
  same(incomingText(draw()).includes('Shared · Confirm who will take this.'), true);
  same(/Follow-up ·|Open approach ·/.test(draw()), false);

  state.tables.follow_ups = [{ ...task, due_date: shift(1) }];
  await assignment.fetch();
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(bounce(draw()).includes('Follow-up · You · due tomorrow'), true);
  same(draw('?rep=me').includes('Spring plans'), false);
  // A shared email address cannot establish a contact-specific assignment.
  state.tables.email_log = [{ ...email, customer: { ...customer, customer_contacts: [person, { ...person, id: 'lee' }] } }];
  await read(reviewKeys[1]);
  same(bounce(draw()).includes('Follow-up ·'), false);
  state.tables.email_log = [email];
  await read(reviewKeys[1]);

  state.tables.approaches = [account];
  state.tables.follow_ups = [{ ...task, status: 'snoozed' }];
  await assignment.fetch();
  for (const event of ['text_messages:t', 'email_log:e', 'sponsor_mail_messages:m', 'calls:c']) {
    const detail = row(draw(), event);
    same(detail.includes('Open approach · Casey Sample'), true);
    same(detail.includes('Follow-up · You · due today'), true);
    same(detail.includes('Different owners · Coordinate before acting.'), true);
  }
  same(draw('?rep=me').includes('Could we volunteer?'), true);
  same(draw('?rep=casey').includes('Could we volunteer?'), true);
  same(draw('?rep=casey').includes('Saved invitation'), false);
  same(/unread|awaiting|owed|promise|needs a reply|pending reply|reply now|resend now/i.test(draw()), false);

  // Reassignment, sponsor-wide work and unknown users must never fall back to the author.
  state.tables.approaches = [];
  state.tables.follow_ups = [{ ...task, contact_id: null, due_date: shift(-1), assigned_to: other },
    { ...task, assigned_to: null }];
  await assignment.fetch();
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(draw('?rep=casey').includes('Could we volunteer?'), true);
  same(incomingText(draw()).includes('Follow-up · Casey Sample · 1 day late'), true);
  same(incomingText(draw()).includes('Follow-up · Unassigned'), true);
  same(incomingText(draw()).includes('Confirm ownership'), true);
  state.tables.follow_ups = [task, { ...task, due_date: shift(1) }, { ...task, assigned_to: other, due_date: shift(1) }];
  await assignment.fetch();
  const multiple = incomingText(draw());
  same(multiple.includes('Follow-up · You · due today'), true);
  same(multiple.includes('Follow-up · Casey Sample · due tomorrow'), true);
  same(multiple.includes('Different owners'), true);
  same(multiple.includes('+1 more follow-up in Details'), true);
  state.tables.approaches = [{ ...account, rep_id: 'former-id' }];
  state.tables.follow_ups = [];
  await assignment.fetch();
  same(bounce(draw()).includes('Open approach · Name unavailable'), true);
  same(draw().includes('former-id'), false);

  state.tables.approaches = null;
  state.tables.follow_ups = [task];
  await assignment.fetch();
  same(draw().includes('Couldn’t load approaches'), true);
  same(draw().includes('Retry'), true);
  same(incomingText(draw()).includes('Follow-up · You'), true);
  same(incomingText(draw()).includes('Ownership may be incomplete'), true);
  state.tables.approaches = [];
  state.tables.follow_ups = null;
  await assignment.fetch();
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(incomingText(draw()).includes('Shared · Confirm'), false);
  state.tables.follow_ups = Array(1000).fill({ ...task, contact_id: 'lee' });
  await assignment.fetch();
  same(draw().includes('1,000 records'), true);
  same(incomingText(draw()).includes('Ownership may be incomplete'), true);
  state.tables.follow_ups = [task];
  await assignment.fetch();
  same(draw().includes('Ownership may be incomplete'), false);
  seed(['charities', user], [{ id: charity, default_tz: 'Invalid/Zone' }]);
  draw();
  await read(['inbox_ownership', charity, user, null]);
  same(incomingText(draw()).includes('due ' + day), true);
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(draw().includes('Charity date unavailable'), true);
  seed(['charities', user], [{ id: charity, default_tz: 'America/Chicago' }, { id: 'hill', default_tz: 'UTC' }]);

  // Refetch the clicked source through the real observer. A changed
  // conversation or a refused read cannot proceed on the cached result.
  state.day = day;
  capture();
  const [saved, incoming, failed] = reviewList(all, null);
  const check = (row, rep = null) => checkReview(row, state.inbox, rep, state.ownership);
  const start = state.requests.length;
  onlineManager.setOnline(false);
  try {
    same(await check(incoming, user), 'unavailable');
    same(state.requests.length, start);
  } finally {
    onlineManager.setOnline(true);
  }
  same(await check(incoming), 'current');
  same(await check(failed, other), 'current');
  same(await check(saved, user), 'current');
  same(state.requests.slice(start).map((r) => r.table), ['text_messages', 'email_log', 'sponsor_mail_messages']);

  // A shared text can leave the filtered list without the text itself
  // changing. Hand it off to Casey after Jordan has already rendered it.
  same(await check(incoming, user), 'current');
  same(draw('?rep=me&outcome=answered').includes('Could we volunteer?'), true);
  state.tables.follow_ups = [{ ...task, assigned_to: other }];
  same(await check(incoming, user), 'coverage');
  same(draw('?rep=me').includes('Could we volunteer?'), false);
  same(draw('?rep=casey').includes('Could we volunteer?'), true);
  same(incomingText(draw()).includes('Follow-up · Casey Sample · due today'), true);
  same(await check(incoming, other), 'current');
  same(draw('?rep=me&outcome=undelivered').includes('Show all conversations for everyone'), true);
  same(draw().includes('Show all conversations for everyone'), false);
  state.tables.approaches = [{ ...account, rep_id: user }];
  same(await check(incoming, user), 'current');
  state.tables.approaches = [{ ...account, rep_id: user, closed_at: now }];
  same(await check(incoming, user), 'coverage');
  state.tables.follow_ups = null;
  same(await check(incoming, other), 'unavailable');
  same(draw('?rep=casey').includes('Couldn’t load follow-ups'), true);
  state.tables.follow_ups = [task];
  same(await check(incoming, user), 'current');
  state.tables.text_messages = [text, sent];
  same(await check(incoming), 'changed');
  state.tables.text_messages = [text, stop];
  same(await check(incoming, user), 'changed');
  same(draw().includes('Could we volunteer?'), false);
  state.tables.sponsor_mail_messages = [mail, copy];
  const [otherCopy] = reviewList({ mail: [mail, copy] }, other);
  same(await check(otherCopy, other), 'current');
  state.tables.sponsor_mail_messages = [];
  same(await check(saved), 'changed');
  state.tables.email_log = null;
  same(await check(failed), 'unavailable');
  same(draw().includes('Retry'), true);
  same(draw().includes('No conversations to review'), false);
  same(draw().includes('Spring plans'), false);
  state.tables.email_log = [email];
  same(await check(failed), 'current');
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
  same(qc.getQueryCache().findAll({ queryKey: ['inbox_ownership', 'hill', user] }).length, 1);
  state.charity = charity;
  state.user = other;
  seed(['charities', other], [{ id: charity, default_tz: 'UTC' }]);
  same(/Spring plans|My mail to file|Could we volunteer/.test(draw()), false);
  same(qc.getQueryCache().findAll({ queryKey: ['inbox_ownership', charity, other] }).length, 1);
  seed(['texts', 'inbox', charity, other], { rows: [text], cut: false });
  same(incomingText(draw()).includes('Follow-up ·'), false);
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
