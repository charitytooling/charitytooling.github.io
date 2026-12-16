import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['src/lib/messageMacros.ts'], bundle: true, platform: 'node', format: 'esm',
  write: false, alias: { '@': resolve('src') },
});
const { expandMacro, addMacros, invalidMacro, macroKey, readMacros, writeMacros } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const intro = 'Hi {{contact.first_name}}, I’m {{rep.name}} with {{charity.name}}.';
const values = { 'contact.first_name': 'Alex', 'rep.name': 'Jordan', 'charity.name': 'Reading Group' };
assert.deepEqual(expandMacro(intro, values), { text: 'Hi Alex, I’m Jordan with Reading Group.', problem: null });
assert.match(expandMacro(intro, { ...values, 'contact.first_name': 'Lee' }).text, /^Hi Lee,/);
assert.match(expandMacro(intro, {}).problem, /First name.*Your name.*Charity name/);
assert.ok(expandMacro('{{charity.story_2}}', {}).problem);
assert.ok(expandMacro('{{charity.name}}', { 'charity.name': '{{rep.name}}' }).problem);
for (const field of ['contact.note', 'contact.email', 'rep.signature', 'charity.ach', 'unknown']) {
  assert.ok(invalidMacro('{{' + field + '}}'));
}
assert.ok(invalidMacro('Hi {{contact.first_name}'));
assert.ok(invalidMacro('Hi contact.first_name}}'));
assert.equal(addMacros('Start\n\nJordan', ['One','Two'], 'email', 'Jordan'), 'Start\n\nOne\n\nTwo\n\nJordan');
assert.equal(addMacros('\n\nJordan', ['Hello'], 'email', 'Jordan'), 'Hello\n\nJordan');
assert.equal(addMacros('Hi Jordan', ['Hello'], 'email', 'Jordan'), 'Hi Jordan\n\nHello');
assert.equal(addMacros('Before ', ['Two','One'], 'text'), 'Before Two One');
assert.equal(addMacros('Keep ', [], 'text'), 'Keep ');

const store = new Map();
globalThis.window = { localStorage: {
  getItem: key => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
  removeItem: key => store.delete(key),
} };
const key = macroKey('rep1', 'charity1');
const initial = [{ id: 'a', name: 'Introduction', text: intro }];
writeMacros(key, [], initial);
assert.deepEqual(readMacros(key), initial);
assert.ok(!store.get(key).includes('Alex'));
assert.deepEqual(readMacros(macroKey('rep2', 'charity1')), []);
assert.deepEqual(readMacros(macroKey('rep1', 'charity2')), []);
const updated = [{ ...initial[0], text: 'Changed' }];
writeMacros(key, initial, updated);
assert.throws(() => writeMacros(key, initial, []), /another tab/);
assert.deepEqual(readMacros(key), updated);
writeMacros(key, updated, []);
assert.equal(store.size, 0);
store.set(key, '[{}]');
assert.throws(() => writeMacros(key, [], initial), /Invalid macro/);
assert.equal(store.get(key), '[{}]');
store.clear();
window.localStorage.setItem = () => { throw Error('Quota exceeded'); };
assert.throws(() => writeMacros(key, [], initial), /Quota/);
assert.deepEqual(readMacros(key), []);
console.log('Macro fields, insertion and storage checks passed.');
