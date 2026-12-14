// #41. Fictional work only. No browser storage, account or database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

// Render the two real routes with a disposable query cache. Substitute the
// session, day and Today reads, and supply server snapshots as in timeline-check.
process.env.NODE_ENV = 'production';
const fixture = {};
const mocks = {
  '@/auth/AuthProvider': 'export const useAuth = () => ({ user: { id: fixture.rep } });',
  '@/lib/supabase': 'export const supabase = {};',
  '@/state/today': 'export const useToday = () => fixture.query;',
  '@/state/followUpDay': 'export const useCharityDate = () => fixture.day; export const useFollowUpDay = () => ({todayYmd:fixture.day});',
  react: `
    export * from 'react'; import * as R from 'react'; export default R;
    export const useSyncExternalStore = (listen, read, server) => R.useSyncExternalStore(listen, read, server ?? read);
  `,
  'react-router-dom': `
    export * from 'react-router-dom';
    import { Link as RouterLink } from 'react-router-dom';
    import { forwardRef, createElement } from 'react';
    export const Link = forwardRef((props, ref) => {
      if (props.to.startsWith('/contact/')) fixture.links.push({ ...props, anchor: !!ref });
      return createElement(RouterLink, { ...props, ref });
    });
  `,
};
const bundle = await build({
  stdin: { loader: 'tsx', resolveDir: resolve('.'), contents: `
    import { renderToStaticMarkup } from 'react-dom/server';
    import { StaticRouter } from 'react-router-dom/server';
    import { Routes, Route } from 'react-router-dom';
    import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
    import Today from '@/routes/Today';
    import { ContactPage } from '@/routes/Contact';
    export * from '@/lib/todayResume';
    export function render(location, cache) {
      const client = new QueryClient();
      for (const [key, value] of cache) client.setQueryData(key, value);
      try {
        return renderToStaticMarkup(<QueryClientProvider client={client}>
          <StaticRouter location={location}><Routes>
            <Route path="/today" element={<Today />} />
            <Route path="/contact/:id" element={<ContactPage />} />
          </Routes></StaticRouter>
        </QueryClientProvider>);
      } finally { client.clear(); }
    }
  ` },
  bundle: true, write: false, jsx: 'automatic', define: { 'import.meta.env': '{}' },
  platform: 'node', format: 'cjs', alias: { '@': resolve('src') },
  external: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
  plugins: [{ name: 'offline', setup(b) {
    b.onResolve({ filter: /.*/ }, ({ path, importer }) => {
      if (!importer.startsWith(resolve('src'))) return;
      if (path.endsWith('/supabase')) path = '@/lib/supabase';
      if (path.endsWith('/auth/AuthProvider')) path = '@/auth/AuthProvider';
      if (path === 'react-router-dom' && !importer.endsWith('/Today.tsx')) return;
      if (Object.hasOwn(mocks, path)) return { path, namespace: 'fixture' };
    });
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: mocks[path], resolveDir: resolve('.') }));
  } }],
});
const mod = {};
new Function('require', 'module', 'fixture', bundle.outputFiles[0].text)(createRequire(import.meta.url), mod, fixture);
const { todaySections, sponsorPath, openToday, resumeToday, nextToday, advanceToday, returnRow, restoreLink } = mod.exports;

const scope = { rep: 'jordan', charity: 'lake', day: '2031-05-03', zone: 'America/Chicago' };
const task = (id, customerId, time) => ({
  key: 'task:' + id, customerId, group: 'schedule', events: [],
  task: { due_date: scope.day, due_time: time, reason: 'Private note' },
});
const rows = [
  { key: 'gift:1', customerId: 'pine', group: 'receipts', gift: {}, events: [] },
  { key: 'review:oak', customerId: 'oak', group: 'review', events: [{ at: 1 }] },
  { key: 'review:elm', customerId: 'elm', group: 'review', events: [{ at: 3 }] },
  task(1, 'ash', null), task(2, 'maple', '09:00'), task(3, 'maple', '10:30'),
  task(4, 'birch', '10:00'), task(5, 'fir', '11:00'), task(6, 'spruce', '12:00'),
  task(7, 'pine', '13:00'), task(8, 'lime', '14:00'),
];
const ordered = todaySections(rows).flatMap(s => s.rows);
assert.deepEqual(ordered.map(r => r.key), ['task:2', 'task:4', 'task:3', 'task:5', 'task:6',
  'task:7', 'task:8', 'task:1', 'review:elm', 'review:oak', 'gift:1']);
assert.equal(sponsorPath(rows[0]), '/contact/pine?details=1');
assert.equal(sponsorPath(ordered[0]), '/contact/maple?details=1');
assert.equal(sponsorPath(ordered[0], true), '/contact/maple');
assert.equal(sponsorPath(rows[1]), '/contact/oak');

const entry = 'entry1';
const limits = { schedule: 15, overdue: 25 };
const start = (index) => openToday(scope, entry, ordered, ordered[index], limits, 174, true);
start(0);
const visit = resumeToday(scope, entry, 'maple');
assert.ok(visit);
assert.equal(JSON.stringify(visit).includes('Private note'), false);
assert.equal(resumeToday(scope, undefined, 'maple'), null);
assert.equal(resumeToday(scope, 'elsewhere'), null);
assert.equal(resumeToday(scope, entry, 'birch'), null);
for (const change of [{ charity: 'hill' }, { rep: 'casey' }, { day: '2031-05-04' }, { zone: 'Asia/Tokyo' }]) {
  assert.equal(resumeToday({ ...scope, ...change }, entry), null);
}
assert.deepEqual(visit.limits, limits);
assert.equal(returnRow(visit, rows), ordered[0]);
const first = nextToday(visit, rows);
assert.equal(first, ordered[1]);
advanceToday(visit, first);
const second = resumeToday(scope, entry, 'birch');
assert.equal(returnRow(second, rows), first);
assert.equal(second.conversation, false);
assert.equal(nextToday(second, rows), ordered[3]); // Skip Maple, even after another sponsor.
assert.equal(nextToday(second, []), undefined);
assert.equal(nextToday(second, [task(99, 'unrelated', null)]), undefined);
assert.equal(nextToday(second, [{ ...ordered[3], customerId: 'changed' }]), undefined);

start(6);
const back = resumeToday(scope, entry);
assert.equal(returnRow(back, rows), ordered[6]);
assert.equal(back.conversation, true);
assert.equal(returnRow(back, [ordered[5], ordered[7]]), ordered[7]); // Removed while away.
assert.equal(returnRow(back, [ordered[5]]), ordered[5]);
assert.equal(returnRow(back, []), undefined);
assert.equal(nextToday(back, [ordered[6], ordered[9]]), ordered[9]); // Reassigned rows skipped.
start(9);
assert.equal(nextToday(resumeToday(scope, entry), rows), undefined); // No wrap or repeat Pine.

let focused = false, moved = 0;
const link = {
  ownerDocument: { querySelector: () => ({ getBoundingClientRect: () => ({ bottom: 64, top: 660 }) }) },
  focus: options => { focused = options.preventScroll; },
  getBoundingClientRect: () => ({ top: 1220, height: 48 }),
};
globalThis.window = { scrollBy: ({ top }) => { moved += top; }, innerHeight: 740 };
restoreLink(link, back.top);
assert.equal(focused, true);
assert.equal(moved, 1046);
moved = 0;
restoreLink(link, -30);
assert.equal(moved, 1220 - 64); // Clear the sticky heading.
moved = 0;
restoreLink(link, 800);
assert.equal(moved, 1220 - 600); // Clear the tab bar after rotation.
moved = 0;
restoreLink({ ...link, getBoundingClientRect: () => ({ top: 1220, height: 152 }),
  ownerDocument: { querySelector: selector => selector === '[data-call-bar]'
    ? { getBoundingClientRect: () => ({ top: 590 }) } : link.ownerDocument.querySelector() },
}, 540);
assert.equal(moved, 1220 - (590 - 152));
delete globalThis.window;

// Enter through the secondary conversation link on a row past Show more.
const work = ordered.filter(r => r.task).map(row => ({ ...row, name: row.customerId, person: '' }));
work[6].events = [{ kind: 'call', label: 'Missed call', at: 1 }];
Object.assign(fixture, scope, { query: { data: { rows: work, unavailable: [], cut: false } } });
function draw(pathname, state, search = '', member = true) {
  const id = pathname.split('/')[2];
  fixture.links = [];
  return mod.exports.render({ pathname, key: entry, state, search }, [
    [['charities', fixture.rep], [{ id: fixture.charity, name: 'Lake', default_tz: scope.zone }]],
    [['teammates', fixture.charity], member ? [{ user_id: fixture.rep }] : []],
    [['customer', id], { id, charity_id: fixture.charity, customer_contacts: [], tags: [], display_name: 'Fictional sponsor' }],
    [['notes', id], []], [['follow_ups', id], []], [['approaches_table'], false],
  ]);
}
globalThis.window = { history: { state: { idx: 2 } } };
start(6);
assert.equal(draw('/today').match(/Open follow-ups/g).length, 8);
assert.doesNotMatch(draw('/today'), /Jump to a section/);
fixture.query.data.rows = [...work, { ...rows[1], name: 'Oak', person: '' }];
assert.match(draw('/today'), /Jump to a section[^]*aria-controls="today-review"[^]*id="today-review"/);
fixture.query.data.rows = work;
draw('/today');
const conversation = fixture.links.find(link => link.anchor);
assert.equal(conversation.to, '/contact/lime');
assert.deepEqual(conversation.state, { today: entry });
const click = { button: 0, currentTarget: { getBoundingClientRect: () => ({ top: 210 }) } };
conversation.onClick({ ...click, ctrlKey: true });
assert.equal(resumeToday(scope, entry).top, 174);
conversation.onClick(click);
assert.equal(resumeToday(scope, entry).top, 210);
delete globalThis.window;
const contact = () => draw(conversation.to, conversation.state);
assert.match(contact(), /Back to Today/);
assert.match(contact(), /Next sponsor/);
assert.match(contact(), /data-region="details" class="[^"]*hidden lg:block/);
assert.match(draw(conversation.to, conversation.state, '?details=1'), /data-region="conversation" class="[^"]*hidden lg:block/);
assert.doesNotMatch(draw(conversation.to, undefined, '?event=call-1'), /Back to Today|Next sponsor/);
assert.doesNotMatch(draw(conversation.to, conversation.state, '', false), /Next sponsor/);
fixture.query.data.unavailable = ['Follow-ups'];
assert.doesNotMatch(contact(), /Next sponsor/);
assert.match(contact(), /Back to Today/);
fixture.query.data.unavailable = [];
fixture.query.isError = true;
assert.doesNotMatch(contact(), /Next sponsor/);
fixture.query.isError = false;
fixture.rep = 'casey';
assert.doesNotMatch(contact(), /Back to Today|Next sponsor/);
fixture.rep = scope.rep;
fixture.charity = 'hill';
assert.doesNotMatch(contact(), /Back to Today|Next sponsor/);
fixture.charity = scope.charity;
globalThis.window = { history: { state: null } };
assert.equal(draw('/today').match(/Open follow-ups/g).length, 5);
window.history.state = { idx: 2 };
openToday(scope, entry, work, work[4], {}, 155, false);
advanceToday(resumeToday(scope, entry), work[5]);
assert.equal(draw('/today').match(/Open follow-ups/g).length, 8);
assert.equal(fixture.links.find(link => link.anchor).to, '/contact/pine?details=1');
fixture.links[0].onClick(click);
assert.equal(draw('/today').match(/Open follow-ups/g).length, 8);
assert.equal(fixture.links.find(link => link.anchor).to, '/contact/maple?details=1');
delete globalThis.window;
console.log('Today resume checks passed.');
