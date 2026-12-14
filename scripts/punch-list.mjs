// The card is the source of truth. Rebuild only the bounded table in the
// existing index. Keep the original historical notes and retirement record.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const phases = ['Stabilize', 'Complete existing work', 'Simplify the daily routine', 'Assist the rep', 'Scale'];
const start = '<!-- punch-list:start -->';
const end = '<!-- punch-list:end -->';
const fields = ['number','name','status','group','summary','next','size','blocker','phase','stage','title'];
const stages = ['Planned', 'Building', 'Tested locally', 'Merged', 'Deployed', 'Verified', 'Live checks', 'Tracking'];
const groups = ['open', 'building', 'review', 'gated', 'parked'];

// The original cards use plain values containing punctuation and folded
// summaries. Parse the documented one-key-per-line format without rewriting it.
export function cardFrom(path, raw) {
  const fail = (why) => { throw new Error(path + ' — ' + why); };
  const block = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(raw.replace(/\r\n/g, '\n'));
  if (!block) fail('Missing card header');
  const card = { path };
  let last;
  for (const line of block[1].split('\n')) {
    if (!line.trim()) continue;
    if (/^\s/.test(line) && last) {
      card[last] += ' ' + line.trim();
      continue;
    }
    const match = /^([a-z]+):\s*(.*)$/.exec(line);
    if (!match || !fields.includes(match[1])) fail('Unknown header line ' + line.slice(0, 36));
    const [, key, value] = match;
    if (Object.hasOwn(card, key)) fail('Duplicate field ' + key);
    last = key;
    card[key] = value === '>' ? '' : value.trim().replace(/^"(.*)"$/, '$1');
  }
  for (const key of fields) if (!card[key]?.trim()) fail('Missing ' + key);
  if (!/^[1-9]\d*$/.test(card.number)) fail('Invalid card number');
  if (!/^[1-5]$/.test(card.phase)) fail('Invalid phase');
  if (!/^[SML]\b/.test(card.size)) fail('Invalid size');
  if (!groups.includes(card.group) || !stages.includes(card.stage)) fail('Invalid group or stage');
  if (card.group === 'review' && !['Merged', 'Deployed', 'Verified'].includes(card.stage)) fail('Review requires a merged revision');
  if (card.group === 'gated' && /^none\b/i.test(card.blocker)) fail('Name the blocker');
  return card;
}

export function readCards(dir = 'to-dos') {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md') files.push(entry.name);
    if (entry.isDirectory() && readdirSync(dir + '/' + entry.name).includes('README.md')) files.push(entry.name + '/README.md');
  }
  return files.flatMap((path) => {
    const raw = readFileSync(dir + '/' + path, 'utf8');
    if (path.startsWith('handoff-') && !raw.startsWith('---')) return [];
    return [cardFrom(path, raw)];
  });
}

export function indexed(text, cards) {
  if (text.split(start).length !== 2 || text.split(end).length !== 2 || text.indexOf(start) >= text.indexOf(end)) {
    throw new Error('The punch list requires one pair of index markers.');
  }
  const retired = text.match(/^Retired,.*$/m)?.[0] ?? '';
  const numbers = new Set(Array.from(retired.matchAll(/#(\d+),/g), (m) => Number(m[1])));
  for (const { number } of cards) {
    if (numbers.has(+number)) throw new Error('Duplicate or retired number #' + number);
    numbers.add(+number);
  }
  // A contiguous sequence alone misses a deleted card at the end of the list.
  const previous = text.slice(text.indexOf(start), text.indexOf(end));
  for (const [, number] of previous.matchAll(/^\| \[#(\d+) /gm)) {
    if (!numbers.has(+number)) throw new Error('Missing card #' + number + '. Keep the number in the retirement record.');
  }
  if (numbers.size !== Math.max(...numbers)) throw new Error('Missing card number. Keep the number in the retirement record.');
  const lines = [start, '', '## Cards', '', cards.length + ' active cards · ' +
    groups.map((g) => cards.filter((c) => c.group === g).length + ' ' + g).join(' · ')];
  const cell = (s) => s.replace(/\|/g, '\\|');
  for (const [index, phase] of phases.entries()) {
    const list = cards.filter((c) => +c.phase === index + 1).sort((a,b) => +a.number - +b.number);
    if (!list.length) continue;
    lines.push('', '### Phase ' + (index + 1) + ' · ' + phase, '', '| Card | Group | Progress | Next action |', '|---|---|---|---|');
    for (const c of list) {
      lines.push('| [#' + c.number + ' ' + cell(c.title) + '](' + c.path + ') | ' + c.group + ' | ' + c.stage + ' | ' + cell(c.next) + ' |');
    }
  }
  lines.push('', end);
  return text.slice(0, text.indexOf(start)) + lines.join('\n') + text.slice(text.indexOf(end) + end.length);
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cards = readCards();
  const path = 'to-dos/README.md';
  const original = readFileSync(path, 'utf8');
  const next = indexed(original, cards);
  if (process.argv.includes('--write') && original !== next) writeFileSync(path, next);
  else if (original !== next) throw new Error('Index out of date. Run npm run punch-list');
  console.log(cards.length + ' active cards indexed.');
}
