import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./pipeline-preview.html', import.meta.url), 'utf8');
assert.doesNotMatch(html, /<script[^>]+src|<link|https?:|\b(?:fetch|import|sessionStorage|localStorage|indexedDB|XMLHttpRequest|WebSocket)\b/i);

// Exercise the very same model the preview renders, without a server or packages.
const script = html.match(/<script>([\s\S]+?)<\/script>/)[1];
const { samples, summarize, changeStage, changeGift, report, money } = runInNewContext(
  script + '\n;({ samples, summarize, changeStage, changeGift, report, money })', {}
);
const [first, second] = samples();
const [maple, clear, oak, newLead] = first.rows;
assert.equal(summarize(maple).due, 75000);
assert.equal(summarize(clear).due, 0);
assert.equal(summarize(clear).possible, 60000);
assert.equal(summarize(oak).received, 10000);
assert.equal(summarize(newLead).stalled, false);
assert.equal(summarize(clear).stalled, true);
assert.equal(summarize(second.rows[1]).stalled, true, '14 days is stalled');
assert.equal(summarize({ ...clear, last:'2026-11-30' }).stalled, false);
assert.equal(money(101), '$1.01');
assert.equal(money(50000), '$500');
assert.equal(report([]).conversion, 0);

function checkTotals(rows, received, due, possible, donors, conversion, stalled) {
  const result = report(rows);
  assert.deepEqual({ ...result }, { count:rows.length, received, due, possible, donors, conversion, stalled, forecast:received + due });
  const ledger = rows.flatMap(r => r.gifts).reduce((sum, gift) => sum + gift.gross - gift.refunded, 0);
  assert.equal(result.received, ledger);
  assert.equal(result.forecast, ledger + due);
}
function refused(row, change, reason) {
  const before = JSON.stringify(row);
  assert.throws(change, reason);
  assert.equal(JSON.stringify(row), before);
}
checkTotals(first.rows, 35000, 75000, 60000, 2, 50, 1);
checkTotals(second.rows, 15000, 35000, 30000, 1, 50, 1);
checkTotals(first.rows.filter(r => r.channel === 'Email'), 10000, 0, 60000, 1, 50, 1);

// Neither new estimates, closed outcomes nor partial gifts imply a pledge.
for (const stage of ['Prospect', 'Contacted', 'Interested', 'Proposal']) {
  changeStage(clear, stage, '600.50', false);
  checkTotals([clear], 0, 0, 60050, 0, 0, 1);
}
changeGift(clear, 'add', '100.51');
checkTotals([clear], 10051, 0, 49999, 1, 100, 1);
refused(clear, () => changeStage(clear, 'Committed', '600', false), /Confirm/);
refused(clear, () => changeStage(clear, 'Donated', '600', true), /gift/);
for (const stage of ['Declined', 'Not a fit', 'Revisit later']) {
  changeStage(clear, stage, '600', false);
  assert.equal(summarize(clear).stage, stage);
  checkTotals([clear], 10051, 0, 0, 1, 100, 0);
}
changeStage(clear, 'Committed', '600.5', true);
checkTotals([clear], 10051, 49999, 0, 1, 100, 1);
changeStage(clear, 'Interested', '', false);
checkTotals([clear], 10051, 0, 0, 1, 100, 0);

for (const value of ['', '0', '-1', '0.001', 'NaN', '1e2', '10000000', 'Infinity', '<img>']) {
  refused(newLead, () => changeGift(newLead, 'add', value), /Enter/);
  refused(newLead, () => changeStage(newLead, 'Committed', value, true), /Enter/);
}
refused(newLead, () => changeGift(newLead, 'refund', '1', 0), /Choose/);
refused(maple, () => changeGift(maple, 'refund', '250.01', 0), /exceeds/);
changeGift(maple, 'add', '250');
checkTotals([maple], 50000, 50000, 0, 1, 100, 0);
changeGift(maple, 'add', '500');
checkTotals([maple], 100000, 0, 0, 1, 100, 0);
assert.equal(summarize(maple).stage, 'Donated');
changeGift(maple, 'correct', '525.01', 2);
assert.equal(maple.gifts.length, 3);
checkTotals([maple], 102501, 0, 0, 1, 100, 0);
changeGift(maple, 'refund', '25.02', 2);
checkTotals([maple], 99999, 1, 0, 1, 100, 0);
assert.equal(summarize(maple).stage, 'Committed');
refused(maple, () => changeGift(maple, 'correct', '25.01', 2), /prior refunds/);
refused(maple, () => changeGift(maple, 'refund', '500', 2), /exceeds/);
changeGift(maple, 'correct', '25.02', 2);
checkTotals([maple], 50000, 50000, 0, 1, 100, 0);
changeGift(oak, 'refund', '50', 0);
changeGift(oak, 'refund', '50', 1);
checkTotals([oak], 0, 0, 0, 0, 0, 0);
assert.equal(summarize(oak).stage, 'Interested');
checkTotals(second.rows, 15000, 35000, 30000, 1, 50, 1);
checkTotals(samples()[0].rows, 35000, 75000, 60000, 2, 50, 1);

// Minimal document for the real event handlers. Only IDs in the HTML exist.
let focused;
const controls = Object.fromEntries([...html.matchAll(/ id="([\w-]+)"/g)].map(([, id]) =>
  [id, { focus() { focused = id; } }]));
runInNewContext(script, { document:{ getElementById:id => controls[id] } });
const { leads, charity, action, stage, amount, confirmed, editor, reset, totals, ledger, error, channels } = controls;
const choose = (field, value) => { field.value = value; field.onchange(); };
const open = row => leads.onclick({ target:{ closest:() => ({ dataset:{ row } }) } });
function submit(value) {
  amount.value = value;
  let prevented = false;
  editor.onsubmit({ preventDefault() { prevented = true; } });
  assert.ok(prevented);
}
const initial = totals.innerHTML;
assert.match(initial, /\$1,100 forecast/);
assert.match(leads.innerHTML, /No past contact/);
assert.match(channels.innerHTML, /Email · 50%/);
assert.match(action.innerHTML, /Refund gift 1/);
choose(action, 'add');
submit('250');
assert.match(totals.innerHTML, /\$1,100 forecast/);
assert.match(ledger.innerHTML, /Gift 2/);
assert.match(controls.balance.innerHTML, /\$500 due/);
choose(action, 'refund:1');
submit('251');
assert.match(error.textContent, /exceeds/);
assert.equal(focused, 'amount');
submit('250');
assert.equal(error.hidden, true);
assert.doesNotMatch(action.innerHTML, /Refund gift 2/);
choose(action, 'correct:0');
submit('200');
assert.match(ledger.innerHTML, /Corrected from \$250 to \$200/);
open(1);
assert.equal(focused, 'sponsor');
choose(stage, 'Committed');
assert.equal(controls.consent.hidden, false);
assert.equal(amount.value, '');
submit('600');
assert.equal(focused, 'confirmed');
assert.match(totals.innerHTML, /\$1,100 forecast/);
confirmed.checked = true;
submit('600');
assert.match(totals.innerHTML, /\$1,700 forecast/);
assert.match(controls.balance.innerHTML, /\$600 due/);
assert.equal(confirmed.checked, false);
choose(action, 'add');
amount.value = '123.45';
charity.selectedIndex = 1;
charity.onchange();
assert.equal(amount.value, '300.00');
assert.equal(action.value, 'stage');
assert.doesNotMatch(leads.innerHTML, /Clear Lake/);
assert.match(ledger.innerHTML, /No gifts yet/);
assert.match(totals.innerHTML, /\$500 forecast/);
choose(action, 'add');
submit('20');
assert.match(totals.innerHTML, /\$520 forecast/);
charity.selectedIndex = 0;
charity.onchange();
assert.match(totals.innerHTML, /\$1,700 forecast/);
assert.match(controls.balance.innerHTML, /\$800 due/);
reset.onclick();
assert.equal(totals.innerHTML, initial);
charity.selectedIndex = 1;
charity.onchange();
assert.match(totals.innerHTML, /\$500 forecast/);
reset.onclick();
assert.equal(charity.selectedIndex, 0);
console.log('Pipeline checks passed for stage changes, ledger reconciliation, forecasts, controls, isolation and reset.');
