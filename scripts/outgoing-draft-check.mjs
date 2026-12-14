// Offline checks for the same storage and recipient rules as both editors.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';

const js = await build({
  entryPoints: ['src/routes/contact/outgoingDraft.ts'],
  alias: { '@': resolve('src') },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  logLevel: 'silent',
});
const { draftKey, matchesDestination, readDraft, saveDraft, clearDraft, cleanDrafts } = await import(
  'data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64')
);

const entries = new Map();
globalThis.sessionStorage = {
  get length() {
    return entries.size;
  },
  key: (i) => [...entries.keys()][i],
  getItem: (k) => entries.get(k) ?? null,
  setItem: (k, v) => entries.set(k, v),
  removeItem: (k) => entries.delete(k),
};
let count = 0;
function check(actual, expected) {
  assert.deepEqual(actual, expected);
  count++;
}
const email = {
  user: 'rep',
  charity: 'one',
  sponsor: 'fund',
  person: 'alex',
  channel: 'email',
  address: 'alex@example.test',
};
const sms = { ...email, channel: 'text', address: '+12025550120' };
const key = await draftKey(email);
const textKey = await draftKey(sms);
check(key.includes(email.address), false);
check(textKey.includes(sms.address), false);
const words = { subject: 'Spring event', body: 'Thanks, Alex!' };
check(saveDraft(key, { ...words, agreed: true, mail: 'private', meeting: 'id', attachments: ['file'] }, false), true);
check(Object.keys(readDraft(key)).sort(), ['body', 'checking', 'expires', 'subject']);
check(readDraft(key).body, words.body);
const replyKey = await draftKey({ ...email, replyToMessageId: 'saved-message-a' });
check(replyKey.includes('saved-message-a'), false);
check(readDraft(replyKey), null);
check(saveDraft(replyKey, { subject: 'Re: Spring event', body: 'Reply to Alex' }, true), true);
check(readDraft(await draftKey({ ...email, replyToMessageId: 'saved-message-b' })), null);
check(readDraft(replyKey).checking, true);
check(readDraft(key).body, words.body);
clearDraft(replyKey);
for (const different of [
  { user: 'other' },
  { charity: 'two' },
  { sponsor: 'other' },
  { person: 'lee' },
  { person: null },
  { channel: 'text' },
  { address: 'new@example.test' },
])
  check(readDraft(await draftKey({ ...email, ...different })), null);
saveDraft(textKey, { subject: '', body: 'Text' }, true);
check(readDraft(await draftKey({ ...sms, person: 'lee' })), null);
check(readDraft(await draftKey({ ...sms, address: '+12025550121' })), null);
check(readDraft(textKey).checking, true);
clearDraft(textKey);
check(readDraft(textKey), null);
check(readDraft(key).checking, false);

const alex = { id: 'alex', is_primary: false, email: email.address, phone: '(202) 555-0120' };
const lee = { ...alex, id: 'lee', is_primary: true };
const sponsor = { id: 'fund', charity_id: 'one', website_phone: sms.address, customer_contacts: [lee, alex] };
for (const dest of [email, sms]) {
  check(matchesDestination(dest, sponsor), true);
  check(matchesDestination(dest, { ...sponsor, archived_at: 'today' }), false);
  check(matchesDestination(dest, { ...sponsor, charity_id: 'two' }), false);
  check(matchesDestination(dest, { ...sponsor, id: 'other' }), false);
  check(matchesDestination(dest, { ...sponsor, customer_contacts: [lee] }), false);
  check(
    matchesDestination(dest, {
      ...sponsor,
      customer_contacts: [{ ...alex, phone: '2025550121', email: 'new@example.test' }],
    }),
    false,
  );
}
check(matchesDestination({ ...sms, person: null }, sponsor), false);
check(matchesDestination({ ...sms, person: null }, { ...sponsor, customer_contacts: [] }), true);
check(matchesDestination({ ...email, person: null }, { ...sponsor, customer_contacts: [] }), false);

for (const bad of [
  '{',
  '{}',
  JSON.stringify({ ...readDraft(key), expires: 1 }),
  JSON.stringify({ ...readDraft(key), checking: 'false' }),
  JSON.stringify({ ...readDraft(key), mail: 'private' }),
]) {
  entries.set(textKey, bad);
  check(readDraft(textKey), null);
  check(entries.has(textKey), false);
}
const other = await draftKey({ ...email, user: 'other' });
entries.set('unrelated', 'keep');
entries.set('pendingMeet.rep.test', 'pending');
saveDraft(other, words, false);
cleanDrafts('rep');
check(entries.has(other), false);
check(entries.has(key), true);
cleanDrafts();
check([...entries], [['unrelated', 'keep']]);

saveDraft(key, words, false);
sessionStorage.setItem = () => {
  throw new Error('Full');
};
check(saveDraft(key, words, true), false);
check(readDraft(key), null);
delete globalThis.sessionStorage;
check(saveDraft(key, words, false), false);
check(readDraft(key), null);
cleanDrafts();
console.log(count + ' checks passed.');
