// Fictional rows only. Render the real History and inspect the props it hands
// the closed disclosure. Render those same props open and simulate source taps.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const built = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { renderToStaticMarkup as render } from 'react-dom/server';
      import { SponsorTimeline } from '@/routes/contact/timeline/Timeline';
      import { BriefingEntries } from '@/routes/contact/timeline/SponsorBriefing';
      import { captured, reset } from 'capture-props';
      export { briefingItems, weekStart } from '@/routes/contact/timeline/SponsorBriefing';
      export { textItems } from '@/routes/contact/timeline/textSource';
      export { savedMailItem } from '@/routes/contact/timeline/gmailSource';
      export { coreTimeline, mergeTimeline } from '@/lib/timeline';
      export function draw(props, emails = [], since) {
        reset();
        const client = new QueryClient();
        client.setQueryData(['email_log', 'customer', props.customerId, props.notes[0]?.id ?? ''], emails);
        const history = render(<QueryClientProvider client={client}><SponsorTimeline {...props} /></QueryClientProvider>);
        const body = captured && BriefingEntries({ ...captured, since });
        const buttons = [];
        function visit(node) {
          if (Array.isArray(node)) return node.forEach(visit);
          if (!node?.props) return;
          if (node.type === 'button') buttons.push(node.props);
          visit(node.props.children);
        }
        visit(body);
        return { history, buttons, open: render(body) };
      }
    `,
  },
  alias: { '@': resolve('src') },
  platform: 'node', format: 'cjs', jsx: 'automatic', write: false, bundle: true,
  define: { 'import.meta.env': '{}' },
  plugins: [{
    name: 'offline-history',
    setup(b) {
      b.onResolve({ filter: /(^|\/)supabase$/ }, () => ({ path: 'supabase', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const supabase = {};' }));
      b.onResolve({ filter: /^(capture-props|\.\/SponsorBriefing)$/ }, () => ({ path: 'capture', namespace: 'fixture' }));
      b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
        resolveDir: process.cwd(), loader: 'tsx',
        contents: `
          import { SponsorBriefing as Actual } from '@/routes/contact/timeline/SponsorBriefing';
          export let captured = null;
          export function reset() { captured = null; }
          export function SponsorBriefing(props) {
            captured = props;
            return <Actual {...props} />;
          }
        `,
      }));
    },
  }],
});
const mod = {};
new Function('module', 'require', built.outputFiles[0].text)(mod, createRequire(import.meta.url));
const { briefingItems, coreTimeline, draw, mergeTimeline, savedMailItem, textItems, weekStart } = mod.exports;
let count = 0;
function check(actual, expected) {
  assert.deepEqual(actual, expected);
  count++;
}

const scope = { charityId: 'garden', customerId: 'orchard' };
const ids = { charity_id: scope.charityId, customer_id: scope.customerId };
const at = (minute) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
const note = (id, body, minute, extra = {}) => ({
  ...ids, id, body, created_at: at(minute), created_by: 'rae', kind: 'other', contact_id: 'lee', ...extra,
});
const props = {
  ...scope, userId: 'rae', people: [{ id: 'lee', first_name: 'Lee', last_name: 'Sample' }],
  teammates: [], notes: [], calls: [], followUps: [], isAdmin: false, loading: false,
};
const rows = (extra) => coreTimeline({ ...props, emails: [], ...extra });
const brief = (items) => briefingItems(items, scope);
const keys = (items) => brief(items).map((e) => e.key);

const notes = [
  note('one', 'No match approved.', 3),
  note('two', 'Match approved.', 2, { created_by: 'kim' }),
  note('three', 'Older note', 1),
];
const emails = ['bounced', 'delivered'].map((status, i) => ({
  id: 'mail' + i, customer_id: ids.customer_id, subject: 'Same subject', sent_at: at(4),
  status, to_email: 'lee@example.test', sent_by: 'rae', body_html: 'Hidden mail body',
}));
const view = draw({ ...props, notes, newestLast: true }, emails);
check(view.history.includes('Sponsor briefing'), true);
check(view.history.includes('View original'), false);
check(view.history.indexOf('Sponsor briefing') > view.history.indexOf('No match approved.'), true);
check(view.open.includes('Notes may disagree'), true);
check(view.open.includes('“No match approved.”') && view.open.includes('“Match approved.”'), true);
check(/Older note|Hidden mail body|Next ·|Last response/.test(view.open), false);
check(view.open.includes('Lee Sample'), true);
check(view.open.includes('Bounced') && view.open.includes('Delivered'), true);
check(view.buttons.length, 4);
const sourceKeys = ['email_log:mail0', 'email_log:mail1', 'notes:one', 'notes:two'];
for (const [i, button] of view.buttons.entries()) {
  const id = button['aria-controls'];
  check(id.endsWith(sourceKeys[i]), true);
  check(view.history.split('id="' + id + '" tabindex="-1"').length, 2);
  const actions = [];
  globalThis.document = { getElementById(target) {
    check(target, id);
    return { focus: () => actions.push('focus'), scrollIntoView: () => actions.push('scroll') };
  } };
  try { button.onClick(); } finally { delete globalThis.document; }
  check(actions, ['focus', 'scroll']);
}

// Visibility follows the actual History cut, reader and rep picker.
check(draw(props).open, '');
check(draw({ ...props, notes, loading: true }).open, '');
check(draw({ ...props, notes, userId: null }).open, '');
check(draw({ ...props, notes, startBy: 'me' }).open.includes('“Match approved.”'), false);
check(draw({ ...props, notes, startBy: 'me', userId: 'kim' }).open.includes('No match approved.'), false);
check(draw({ ...props, notes, charityId: 'other' }).buttons.length, 0);
check(draw({ ...props, notes, customerId: 'other' }).buttons.length, 0);
const followUps = Array.from({ length: 100 }, (_, i) => ({
  ...ids, id: 'f' + i, created_at: at(10 + i), status: 'done', due_date: '2026-12-03', reason: 'Already in summary',
}));
const sparse = draw({ ...props, notes, followUps });
check(sparse.open, '<p>No notes or exchanges to quote in this view.</p>');
check(sparse.history.includes('No match approved.'), false);
check(keys(rows({ notes: [note('blank', '  ', 0)] })), []);
const hostile = draw({ ...props, notes: [note('long', '<b>Sample</b> ' + '🌿'.repeat(140), 0)] });
check(hostile.open.includes('Only one entry') && hostile.open.includes('confirm permission before texting'), true);
check(hostile.open.includes('&lt;b&gt;Sample&lt;/b&gt;'), true);
check(hostile.open.includes('🌿…”') && !hostile.open.includes('�'), true);

// A folded call cites the one visible line. Its recording, transcript and
// hidden machine summary supply no words, even if available on the row.
const call = {
  ...ids, id: 'c', note_id: 'one', started_at: at(7), direction: 'outbound', status: 'completed',
  transcript: 'Private transcript', summary: 'Private summary',
};
const folded = rows({ calls: [call], notes: notes.slice(0, 1) });
check(keys(folded), ['calls:c']);
check(brief(folded)[0].quote, notes[0].body);
check(brief(folded)[0].label, 'Call note');
const missed = brief(rows({ calls: [{ ...call, status: 'missed', direction: 'inbound', note_id: null }] }))[0];
check([missed.label, missed.outcome, missed.quote], ['Call in', 'Missed: nobody took it', '']);
check(keys(rows({ emails: [{ ...emails[0], charity_id: 'other' }] })), []);
check(JSON.stringify(brief(folded)).includes('Private'), false);
check(keys(rows({ calls: [call], notes: [{ ...notes[0], charity_id: 'other' }] })), []);
const thread = { ...ids, id: 'thread', user_id: 'kim' };
const line = { ...ids, id: 'm', thread_id: 'thread', subject: 'Lunch', snippet: 'Friday?', body_text: 'Private', created_at: at(2) };
check(brief([savedMailItem(line, thread)])[0].quote, 'Lunch Friday?');
check(keys([savedMailItem(line, null), savedMailItem(line, { ...thread, charity_id: 'other' }),
  savedMailItem(line, { ...thread, id: 'different' }), { ...folded[0], source: 'unfiled' }]), []);

// Dated requests for different numbers must coexist without implying consent.
const text = (id, keyword, minute, extra = {}) => ({
  ...ids, id, keyword, body: keyword ?? 'hello', created_at: at(minute), direction: 'inbound',
  status: 'received', other_number: '+12025550133', ...extra,
});
const texts = textItems([
  text('stop', 'stop', 1), text('start', 'start', 2, { other_number: '+12025550134' }),
  text('old', null, 3), text('new', null, 4), text('latest', null, 5),
]);
const busy = brief(mergeTimeline(texts, rows({ notes })));
check(busy.length, 6);
check(busy.slice(-2).map((e) => [e.number, e.outcome, e.warning]), [
  ['(202) 555-0134', 'Asked to get texts again', false], ['(202) 555-0133', 'Asked to stop', true],
]);
const footer = brief(textItems([text('sent', null, 6, { status: 'sent', direction: 'outbound', body: 'Reply STOP to opt out.' })]))[0];
check([footer.outcome, footer.warning], ['Sent', false]);
const refused = brief(textItems([text('blocked', null, 6, { status: 'refused', direction: 'outbound' })]))[0];
check([refused.outcome, refused.quote, refused.warning], ['Not sent after opt-out', '', true]);
check(keys(textItems([text('aside', null, 0, { set_aside_at: at(2) }), text('other', null, 0, { charity_id: 'other' })])), []);
// Catch-up uses the reader's calendar, including the whole chosen day.
// Relative dates straddling DST must still span exactly seven local dates.
check(weekStart(new Date(2026, 2, 9, 0, 5)), '2026-03-03');
check(weekStart(new Date(2026, 10, 2, 23, 55)), '2026-10-27');
check(weekStart(new Date(2027, 0, 3)), '2026-12-28');
const start = new Date(2026, 10, 1);
const dated = [
  note('boundary', 'From midnight', 0, { created_at: start.toISOString() }),
  note('before', 'Earlier day', 0, { created_at: new Date(+start - 1).toISOString() }),
];
const caught = draw({ ...props, notes: [...notes, ...dated] }, emails, start);
check(caught.open.includes('6 entries since') && caught.open.includes('History shown'), true);
check(caught.open.includes('Older note') && caught.open.includes('From midnight'), true);
check(/Earlier day|Hidden mail body/.test(caught.open), false);
check(caught.buttons.map(b => b['aria-controls'].split('notes:').at(-1)).slice(2), ['one', 'two', 'three', 'boundary']);
check(caught.buttons.every(b => caught.history.includes('id="' + b['aria-controls'] + '"')), true);
check(draw({ ...props, notes, startBy: 'me', userId: 'kim' }, [], start).buttons.length, 1);
check(draw({ ...props, notes, followUps }, [], start).open.includes('No matching entries'), true);
check(draw({ ...props, notes, customerId: 'other' }, [], start).buttons.length, 0);
check(draw({ ...props, notes }, [], new Date(2027, 0, 1)).buttons.length, 0);
check(briefingItems([...texts, ...rows({ notes })], scope, start).length, 8);
check(briefingItems([
  savedMailItem({ ...line, charity_id: 'other' }, thread),
  savedMailItem(line, { ...thread, charity_id: 'other' }),
  { ...folded[0], at: 'unknown' },
  { ...folded[0], source: 'unfiled' },
], scope, start), []);
console.log(count + ' checks passed.');
