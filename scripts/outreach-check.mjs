// #35. Exercise the actual button handlers and pickers with fictional hook
// results. No DOM, provider, storage or database. Draft persistence is covered
// separately by outgoing-draft-check.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const state = {};
const mocks = {
  'react-dom': 'export const createPortal = children => children;',
  react: `
    export function useState(value) {
      const i = state.index++;
      if (!(i in state.slots)) state.slots[i] = typeof value === 'function' ? value() : value;
      return [state.slots[i], next => state.slots[i] = typeof next === 'function' ? next(state.slots[i]) : next];
    }
    export const useRef = current => useState({current})[0];
    export const useCallback = fn => fn;
    export const useSyncExternalStore = (_, snapshot) => snapshot();
    export const useLayoutEffect = effect => state.cleanups.push(effect());
    export const useMemo = read => read(), useEffect = () => {};
    export const createContext = initial => ({ initial }), useContext = context => context.initial;
  `,
  '@/auth/AuthProvider': 'export const useAuth = () => ({user: {id:state.user}});',
  '@/state/activeCharity': 'export const useActiveCharity = () => ({activeCharityId:state.charity});',
  '@/state/charities': 'export const useMyCharities = () => ({data:[{id:"lake",name:"Lake Fund",default_tz:"America/Chicago"}]});',
  '@/state/customers': `
    export const useCustomer = () => ({data:state.sponsor}), displayName = c => c.display_name;
    export const sortedContacts = c => c.customer_contacts, primaryContact = c => c.customer_contacts[0];
  `,
  '@/state/relationships': `
    export const useTeammates = () => ({data:state.team});
    export const useFollowUpTime = () => state.withTime, useRelationshipColumns = () => true;
  `,
  '@/state/notes': `
    export const useFollowUps = () => state.tasks;
    export const useSaveOutreachFollowUp = () => ({mutateAsync: async p => {
      if (state.race) return state.race;
      if (p.p_finish) {
        state.updates.push({id:p.p_finish, status:'done'});
        return 'completed';
      }
      state.insert({customer_id:p.p_sponsor, charity_id:p.p_charity, contact_id:p.p_person,
        assigned_to:p.p_rep, due_date:p.p_day, ...(p.p_time ? {due_time:p.p_time} : {}), reason:p.p_reason});
      return 'created';
    }});
  `,
  '@/components/Modal': 'export const Modal = ({children}) => children;',
  '@/lib/supabase': 'export const supabase = {};',
  '@/lib/edgeFunctions': `
    export const edgeFunctions = {sendEmail: args => { state.emailArgs = args; return state.result; }};
    export const functionRefusal = () => state.refusal, mailServiceSaid = () => null;
  `,
  '@tanstack/react-query': `
    export const useMutation = opts => ({mutateAsync: async () => opts.onSuccess(await opts.mutationFn())});
    export const useQuery = () => ({}), useQueryClient = () => ({invalidateQueries() {}});
  `,
  '@/state/fields': 'export const useFieldValues = () => ({values:{}}), useCharityRow = () => ({data:state.sender});',
  '@/state/materials': 'export const useMaterialsTable = () => false, useMaterials = () => ({});',
  '@/state/profile': 'export const useIsCharityAdmin = () => false;',
  '@/state/templates': 'export const useTemplates = () => ({}), renderTemplate = () => ({});',
  '@/state/meetingLink': 'export const useMeetingLink = () => ({data:{url:"https://example.test/room"}});',
  '@/state/texts': `
    export const useTextNumber = () => ({data:state.consent, refetch() {}});
    export const useSendText = () => ({mutateAsync: () => state.result});
  `,
  './MeetingFollowUp': 'export const MeetingFollowUp = () => "Video call date";',
  './MeetingDraft': `
    export const MeetingDraft = () => null, meetingMessage = () => ({}), inviteLine = () => "";
    export const useMeetingDraft = () => ({meeting:state.meeting, blockSend:false, sent() {}});
  `,
  './DraftRecovery': `
    export class Refused extends Error {}
    export const Recipient = ({children}) => children("draft"), DraftChoice = () => null;
    export const useOutgoingDraft = () => ({
      focusAfterChoice: state.restored,
      isCurrent: () => state.live, leave: done => done(), send: dispatch => { state.sent = dispatch().catch(error => { state.failure = error; state.failed = true; }); }
    });
  `,
};
const bundle = await build({
  stdin: { resolveDir: resolve('.'), contents: ['EmailComposer', 'TextComposer', 'NextStep', 'outreach', 'OutreachReview']
    .map(name => "export * from '@/routes/contact/" + name + "';").join('\n') },
  platform: 'node', format: 'cjs', bundle: true, write: false, jsx: 'automatic',
  external: ['react/jsx-runtime', 'react-router-dom'], alias: { '@': resolve('src') },
  plugins: [{ name: 'fixtures', setup(builder) {
    builder.onResolve({ filter: /.*/ }, ({ path }) => path in mocks ? { path, namespace: 'fixture' } : undefined);
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: mocks[path] }));
  } }],
});
const mod = {};
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : ['2031-01-01T06:01Z'])); }
}
new Function('require', 'module', 'state', 'Date', 'navigator', bundle.outputFiles[0].text)(
  createRequire(import.meta.url), mod, state, Clock, { onLine: true });
const { NextStep, EmailComposer, TextComposer, callOutreach, matchingTask } = mod.exports;
let count = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); count++; }

const alex = { id: 'alex', first_name: 'Alex', email: 'alex@example.test' };
const sponsor = { id: 'fund', charity_id: 'lake', display_name: 'Birch', customer_contacts: [{id:'primary', email:'lee@example.test'}, alex] };
const to = { user: 'rep', charity: 'lake', sponsor: 'fund', person: 'alex', channel: 'email' };
const task = { id: 'one', customer_id: 'fund', charity_id: 'lake', contact_id: 'alex', status: 'open',
  assigned_to: 'other', due_date: '2031-01-03', due_time: '09:00:00', reason: 'Ask about the dinner' };
function reset() {
  Object.assign(state, {
    slots: [], race:null, restored: false, refusal: null, failure: null, user: 'rep', charity: 'lake', team: [{user_id:'rep'}, {user_id:'other', full_name:'Casey Lake'}],
    sponsor, live: true, closed: 0, updates: [], inserts: [], withTime: true, offered: [], failed: false,
    tasks: { data: [], refetch: async () => state.tasks }, insert: row => state.inserts.push(row),
    result: {ok:true, status:'queued'}, meeting: null, consent: null,
  });
}
const onClose = () => state.closed++;
const onSent = target => state.offered.push(target);
const email = () => EmailComposer({customer:sponsor, onClose, onSent});
const sms = () => TextComposer({customerId:'fund', charityId:'lake', contactId:'alex', charityName:'Lake Fund', lineNumber:'+12025550104', number:'+12025550101', who:'Alex', onClose, onSent});
const prompt = (target = to) => () => NextStep({to:target, onClose});

// Walk React elements so events run against the same state on the next draw.
function draw(render = prompt()) {
  state.index = 0;
  state.cleanups = [];
  const controls = [];
  const byId = new Map();
  function visit(el) {
    if (Array.isArray(el)) return el.map(visit).join('');
    if (typeof el !== 'object' || !el) return typeof el === 'string' ? el : '';
    if (typeof el.type === 'function') return visit(el.type(el.props));
    const label = visit(el.props.children);
    if (el.props.id) byId.set(el.props.id, {label, ...el.props});
    if (el.props.onClick || el.props.onChange) controls.push({label, ...el.props});
    return label;
  }
  const text = visit(render());
  const find = name => controls.find(c => c.label === name || c.id === name || c.type === name || c['aria-label'] === name);
  return { text, find, byId, save: controls.find(c => c.label.startsWith('Set for ')) };
}
const change = (control, value) => control.onChange({target:{value, checked:value}});

// #43. Inspect the actual rendered fields and the description of each
// disabled action. The count itself must stay out of the live region.
function feedback(render, action) {
  const { find, byId } = draw(render);
  const button = find(action);
  const status = byId.get(button['aria-describedby']);
  check(status.role, 'status');
  check(status.label.length > 0, button.disabled);
  return status.label;
}
reset();
state.sender = { name: 'Lake Fund', resend_from_name: 'Lake Fund', resend_from_email: '  team@lake.example  ' };
check(draw(email).text.includes('Lake Fund · team@lake.example'), true);
state.sender = { name: 'Lake Fund', resend_from_name: 'Outreach', resend_from_email: ' ' };
check(draw(email).text.includes('Lake Fund · Outreach · Default sending address'), true);
check(draw(email).find('outgoing-subject').autoFocus, false);
check(feedback(email, 'Send'), 'Add a subject and message to send.');
change(draw(email).find('outgoing-to'), 'alex');
const recipient = draw(email).find('outgoing-subject')['aria-describedby'];
check(draw(email).byId.get(recipient).label, alex.email);
change(draw(email).find('outgoing-body'), 'Thank you');
check(draw(email).find('Preview email')['aria-controls'], 'outgoing-body');
check(feedback(email, 'Send'), 'Add a subject to send.');
change(draw(email).find('outgoing-subject'), '{{charity.name}}');
check(draw(email).find('outgoing-subject')['aria-invalid'], true);
check(feedback(email, 'Send'), 'Fill in the marked details before sending.');
change(draw(email).find('outgoing-subject'), 'Book fair');
check(feedback(email, 'Send'), '');
state.restored = true;
check(draw(email).find('outgoing-subject').autoFocus, true);

// Replies are tied to the original sender and subject, even for a non-primary person.
const parent = { messageId: 'saved-message', email: alex.email, subject: 'Re: Spring event' };
const reply = () => EmailComposer({ customer: sponsor, initialContactId: alex.id, reply: parent, onClose, onSent });
reset();
check(draw(() => EmailComposer({ customer: sponsor, initialContactId: 'primary', reply: parent, onClose })).text.includes('Check People'), true);
for (const error of [null, 'reply-unavailable', 'missing-fields']) {
  reset();
  check(draw(reply).find('outgoing-to'), undefined);
  check(draw(reply).byId.get('outgoing-address').label, alex.email);
  check(draw(reply).byId.get('outgoing-subject').readOnly, true);
  check(draw(reply).byId.get('outgoing-subject').value, parent.subject);
  check(draw(reply).find('Discard draft'), undefined);
  check(feedback(reply, 'Send reply'), 'Add a message to send.');
  change(draw(reply).find('outgoing-body'), 'Count me in');
  if (error) {
    state.refusal = { error };
    state.result = Promise.reject(new Error('Refusal'));
  }
  draw(reply).find('Send reply').onClick();
  await state.sent;
  check(state.emailArgs.contact_id, alex.id);
  check(state.emailArgs.reply_to_message_id, parent.messageId);
  check(state.emailArgs.reply_subject, parent.subject);
  check('subject' in state.emailArgs, false);
  check(state.closed, error ? 0 : 1);
  if (error) {
    check(state.failure.message.includes('was not sent'), true);
    check(draw(reply).find('outgoing-body').value, 'Count me in');
  }
}

reset();
check(draw(sms).find('text-words').autoFocus, false);
check(draw(sms).byId.get('text-limit').role, undefined);
change(draw(sms).find('text-words'), 'a'.repeat(481));
check(feedback(sms, 'Send text'), 'Shorten your text to 480 characters.');
check(draw(sms).find('text-words')['aria-invalid'], true);
change(draw(sms).find('text-words'), 'a'.repeat(480));
check(feedback(sms, 'Send text'), 'Confirm permission to send this text.');
change(draw(sms).find('checkbox'), true);
check(feedback(sms, 'Send text'), '');
state.restored = true;
check(draw(sms).find('text-words').autoFocus, true);

for (const editor of [email, sms]) {
  for (const scenario of ['success', 'no confirmation', 'duplicate-outreach', 'outreach-check-unavailable', 'switched', 'meeting', 'pasted', 'saved link', 'failed text']) {
    if ((scenario === 'saved link' && editor !== email) || (scenario === 'failed text' && editor !== sms)) continue;
    reset();
    if (scenario === 'no confirmation') state.result = null;
    if (['duplicate-outreach', 'outreach-check-unavailable'].includes(scenario)) {
      state.refusal = {error: scenario};
      state.result = Promise.reject(new Error('Edge Function returned a non-2xx status code'));
    }
    if (scenario === 'failed text') state.result.status = 'failed';
    if (scenario === 'switched') state.live = false;
    if (scenario === 'meeting') state.meeting = {id:'meet'};
    const body = scenario === 'pasted' ? 'https://meet.google.com/abc-defg-hij' :
      scenario === 'saved link' ? 'https://example.test/room' : 'Thank you';
    if (editor === email) {
      change(draw(email).find('outgoing-to'), 'alex');
      change(draw(email).find('outgoing-subject'), 'Dinner');
      change(draw(email).find('outgoing-body'), body);
    } else {
      change(draw(sms).find('text-words'), body);
      check(draw(sms).find('Send text').disabled, true);
      change(draw(sms).find('checkbox'), true);
    }
    const send = draw(editor).find(editor === email ? 'Send' : 'Send text');
    check(send.disabled, false);
    send.onClick();
    await state.sent;
    check(state.failed, !!state.refusal || scenario === 'no confirmation');
    if (state.refusal) {
      check(state.failure instanceof mod.exports.OutreachReview, true);
      check(state.failure.message.includes('Check History'), true);
      check(state.failure.message.includes(scenario === 'duplicate-outreach' ? 'one minute' : 'stopped'), true);
      check(state.closed, 0);
    }
    check(state.offered, scenario === 'success' ? [{...to, channel:editor === email ? 'email' : 'text'}] : []);
    if (scenario === 'saved link') check(draw(email).text.includes('Video call date'), true);
  }
}
reset();
state.consent = {opted_out_at:'2030-12-01'};
check(draw(sms).find('Send text'), undefined);

const call = { rep_id:'rep', charity_id:'lake', customer_id:'fund', contact_id:'alex', direction:'outbound',
  status:'completed', answered_at:'2031-01-01T05:59Z', ended_at:'2031-01-01T06:01Z' };
const wrap = callOutreach(call, 'fund', 'lake');
check(wrap, {...to, channel:'call'});
for (const patch of [{direction:'inbound'}, {rep_id:null}, {answered_at:null}, {charity_id:'hill'}, {customer_id:'other'},
  ...['answered','failed','no_answer','busy','canceled','rep_missed'].map(status => ({status}))])
  check(callOutreach({...call,...patch}, 'fund', 'lake'), null);

for (const patch of [{status:'done'}, {contact_id:'primary'}, {contact_id:null}, {customer_id:'other'}, {charity_id:'other'}])
  check(matchingTask(to, [{...task,...patch}]), undefined);
check(matchingTask(to, [{...task,due_time:null}, task]), task);
for (const patch of [{}, {assigned_to:null}, {status:'snoozed'}, {assigned_to:'rep',google_meeting_id:'meet'}]) {
  reset();
  state.tasks.data = [{...task,...patch}];
  const page = draw(prompt({...to,channel:'note'}));
  check(page.text.includes('Ask about the dinner'), true);
  if (patch.google_meeting_id) check(page.text.includes('Google Meet'), true);
  if (!('assigned_to' in patch)) check(page.text.includes('Casey'), true);
  check(page.find('Mark mine done'), undefined);
  check(page.find('Tomorrow'), undefined);
  page.find('Close').onClick();
  check([state.closed,state.inserts,state.updates], [1,[],[]]);
}
reset();
state.tasks.data = [{...task,assigned_to:'rep'}];
await draw(prompt({...to,channel:'note'})).find('Mark mine done').onClick();
check(state.updates, [{id:'one',status:'done'}]);

for (const patch of [{user:'other'}, {charity:'hill'}, {team:[]}, {sponsor:{...sponsor,archived_at:'today'}},
  {sponsor:{...sponsor,customer_contacts:[]}}, {sponsor:{...sponsor,charity_id:'hill'}}]) {
  reset();
  Object.assign(state, patch);
  check(draw().text, '');
}
reset();
state.tasks.error = new Error();
check(draw().find('Follow up'), undefined);
reset();
draw().find('No follow-up').onClick();
check([state.closed,state.inserts,state.updates], [1,[],[]]);

for (const [choice, due] of [['Tomorrow','2031-01-02'], ['3 days','2031-01-04'], ['1 week','2031-01-08'], ['Pick a date','2031-02-01']]) {
  reset();
  const page = () => draw(prompt(wrap));
  page().find('Follow up').onClick();
  check(page().find('Set follow-up').disabled, true);
  page().find(choice).onClick();
  if (choice === 'Pick a date') change(page().find('Date'), due);
  page().find('Add a time').onClick();
  change(page().find('Time'), '14:30');
  change(page().find('Why'), ' Dinner ');
  check(state.inserts, []);
  const button = page().save;
  await Promise.all([button.onClick(), button.onClick()]);
  check(state.inserts, [{customer_id:'fund',charity_id:'lake',contact_id:'alex',assigned_to:'rep',due_date:due,due_time:'14:30',reason:'Dinner'}]);
  check(state.closed, 1);
}

reset();
state.withTime = false;
const frontDesk = prompt({...to,channel:'text',person:null});
draw(frontDesk).find('Follow up').onClick();
check(draw(frontDesk).find('Add a time'), undefined);
draw(frontDesk).find('Tomorrow').onClick();
await draw(frontDesk).save.onClick();
check(state.inserts, [{customer_id:'fund',charity_id:'lake',contact_id:null,assigned_to:'rep',due_date:'2031-01-02',reason:null}]);

reset();
state.tasks.data = [{...task, assigned_to:'rep'}];
state.tasks.refetch = async () => ({data:[task]});
await draw(prompt({...to,channel:'note'})).find('Mark mine done').onClick();
check(state.updates, []);

for (const scenario of ['conflict','unmounted','lookup error','lost reply']) {
  reset();
  draw().find('Follow up').onClick();
  draw().find('Tomorrow').onClick();
  if (scenario === 'conflict') state.tasks.refetch = async () => ({data:[task]});
  if (scenario === 'lookup error') state.tasks.refetch = async () => { throw Error(); };
  if (scenario === 'lost reply') state.insert = row => { state.inserts.push(row); throw Error(); };
  const saving = draw().save.onClick();
  if (scenario === 'unmounted') state.cleanups.forEach(cleanup => cleanup?.());
  await saving;
  if (scenario === 'lost reply') {
    check(draw().text.includes('Couldn’t confirm'), true);
    state.tasks.refetch = async () => ({data:[task]});
    await draw().save.onClick();
  }
  check(state.inserts.length, scenario === 'lost reply' ? 1 : 0);
  check(state.closed, 0);
}
// A second rep won the race after the client rechecked. Leave the prompt
// open and refresh the original task, even if the server response is late.
for (const [race, words] of [['existing','No second reminder'], ['changed','Review it in Details']]) {
  reset();
  let reads = 0;
  state.tasks.refetch = async () => { reads++; return state.tasks; };
  state.race = race;
  draw().find('Follow up').onClick();
  draw().find('Tomorrow').onClick();
  await draw().save.onClick();
  check(draw().text.includes(words), true);
  check([reads,state.closed,state.inserts,state.updates], [2,0,[],[]]);
}
console.log(count + ' checks passed');
