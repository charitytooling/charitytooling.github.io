// Tries the unfiled-mail rule (supabase/functions/_shared/unfiled_mail.ts)
// without Google, without a database and without a real mailbox.
//
//   node scripts/unfiled-mail-check.mjs
//
// It bundles the file as it is and runs it over made-up rows: a charity's
// sponsors and their people, and conversations in one invented rep's mailbox.
// Every name, address, domain and id in here is made up.
//
// It proves the rule: which conversations are offered to be filed and which
// are not, what a search may hold, and whose mail a filed conversation keeps.
// What the function does with the rule (who may ask, what is written) is in
// scripts/sponsor-mail-replay.mjs.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'unfiled-mail-check-'));
const file = join(out, 'unfiled-mail.mjs');
await build({
  stdin: {
    contents:
      "export * from './supabase/functions/_shared/unfiled_mail.ts'; export { readMail } from './supabase/functions/_shared/sponsor_mail.ts';",
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
});
const u = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks += 1;
};
const same = (a, b, msg) => {
  assert.deepEqual(a, b, msg);
  checks += 1;
};

// --- Made-up rows ---------------------------------------------------------------

const NOW = Date.parse('2026-12-11T12:00:00Z');
const daysAgo = (n) => new Date(NOW - n * 86_400_000).toISOString();

const REP = 'rep.one@brightside.example';
const OWN = ['brightside.example'];
const HARLOW = 'sponsor-harlow';
const QUIET = 'sponsor-quiet';
const WEBSITE_ONLY = 'sponsor-website-only';
const PERSONAL = 'sponsor-personal-address';
const SOCIAL = 'sponsor-social-page';
const ARCHIVED = 'sponsor-archived';
const SELF = 'sponsor-own-organization';

const sponsors = [
  { id: HARLOW, website: 'https://www.Harlow.example/giving?year=2026', archived_at: null },
  { id: QUIET, website: null, archived_at: null },
  { id: WEBSITE_ONLY, website: 'riverbend.example', archived_at: null },
  { id: PERSONAL, website: null, archived_at: null },
  { id: SOCIAL, website: 'https://www.facebook.com/a-made-up-page', archived_at: null },
  { id: ARCHIVED, website: 'http://oldfund.example', archived_at: '2026-01-01T00:00:00Z' },
  { id: SELF, website: 'https://brightside.example', archived_at: null },
];
const people = [
  { customer_id: HARLOW, email: ' Dana@Harlow.example ' },
  { customer_id: QUIET, email: 'nobody@quiet.example' },
  { customer_id: QUIET, email: 'second@harlow.example' },
  // A sponsor's person with a personal address on a public mail domain.
  { customer_id: PERSONAL, email: 'pat.personal@gmail.com' },
  { customer_id: PERSONAL, email: 'pat.other@yahoo.co.uk' },
  { customer_id: ARCHIVED, email: 'former@oldfund.example' },
  { customer_id: HARLOW, email: null },
  { customer_id: HARLOW, email: 'not an address' },
];
const known = u.knownOf(sponsors, people, OWN);
const rules = { mailbox: REP, own: OWN, known };

// One made-up mail as Gmail's API answers it, read the way the function reads it.
let n = 0;
function mail({ from, to, cc, subject = 'A subject', at }) {
  n += 1;
  return u.readMail(
    {
      id: `m${n}`,
      labelIds: ['INBOX'],
      internalDate: String(Date.parse(at)),
      payload: {
        headers: [
          { name: 'From', value: from },
          { name: 'To', value: to },
          ...(cc ? [{ name: 'Cc', value: cc }] : []),
          { name: 'Subject', value: subject },
        ],
      },
    },
    REP,
  );
}
const offered = (conversation) => u.isCandidate(u.lookAt(conversation, rules), NOW);

// --- A sponsor's website as a mail domain ----------------------------------------

same(u.websiteDomain('https://www.Harlow.example/giving?year=2026'), 'harlow.example', 'a web address is its domain, without www');
same(u.websiteDomain('riverbend.example'), 'riverbend.example', 'a bare domain is itself');
same(u.websiteDomain('HTTP://Give.Riverbend.example:8080/path#top'), 'give.riverbend.example', 'port, path and case are dropped');
same(u.websiteDomain('https://someone@harlow.example/'), 'harlow.example', 'a name before @ is dropped');
for (const bad of [null, '', 'not a website', 'localhost', 'http://', 'harlow', 'har low.example', 42]) {
  same(u.websiteDomain(bad), null, `not a web address: ${JSON.stringify(bad)}`);
}

// --- Public mail domains -----------------------------------------------------------

for (const d of ['gmail.com', 'Outlook.com', 'yahoo.com', 'yahoo.co.uk', 'hotmail.fr', 'icloud.com', 'aol.com', 'comcast.net', 'facebook.com', 'linkedin.com']) {
  ok(u.isPublicDomain(d), `${d} is a public domain`);
}
for (const d of ['harlow.example', 'riverbend.example', 'yahoo-fund.example', 'mail.gmail.harlow.example']) {
  ok(!u.isPublicDomain(d), `${d} is an organization's own domain`);
}

// --- What the charity has on file ----------------------------------------------------

same(known.addresses.get('dana@harlow.example'), HARLOW, 'an address is on file under its sponsor, cleaned');
same(known.addresses.get('former@oldfund.example'), ARCHIVED, 'an archived sponsor’s address is still on file');
ok(!known.addresses.has('not an address'), 'a row that is not an address is not on file');
same(known.domains.get('harlow.example'), [HARLOW, QUIET], 'a domain names the sponsors that have it, people first');
same(known.domains.get('riverbend.example'), [WEBSITE_ONLY], 'a sponsor’s website gives a domain');
same(known.domains.get('quiet.example'), [QUIET], 'a person’s address gives a domain');
ok(!known.domains.has('gmail.com') && !known.domains.has('yahoo.co.uk'), 'a person’s public mail domain is not a sponsor’s domain');
ok(!known.domains.has('facebook.com'), 'a page on a shared site is not a sponsor’s domain');
ok(!known.domains.has('oldfund.example'), 'an archived sponsor’s domain is not looked for');
ok(!known.domains.has('brightside.example'), 'the rep’s own organization is never a sponsor’s domain');

// --- The rule: which conversations are offered -----------------------------------------

// An address on file is left out: it already shows on that sponsor’s page.
const onFile = [mail({ from: 'Dana Harlow <dana@harlow.example>', to: REP, at: daysAgo(2) })];
ok(!offered(onFile), 'an address on file is left out');
same(u.lookAt(onFile, rules).on_file, HARLOW, 'and the look says which sponsor has it');

// A matching domain, an address nobody has: offered, with the sponsor named.
const matching = [
  mail({ from: REP, to: '"Reyes, Lee" <lee.reyes@harlow.example>', subject: 'Table at the gala', at: daysAgo(6) }),
  mail({ from: 'lee.reyes@harlow.example', to: REP, subject: 'Re: Table at the gala', at: daysAgo(5) }),
];
ok(offered(matching), 'a matching domain is offered');
{
  const seen = u.lookAt(matching, rules);
  same(seen.other, { address: 'lee.reyes@harlow.example', name: 'Reyes, Lee' }, 'the other party is named as the mail names them');
  same(seen.suggest, [HARLOW, QUIET], 'the sponsors with that domain are suggested');
  same([seen.subject, seen.count, seen.last_direction, seen.last_at], ['Table at the gala', 2, 'in', daysAgo(5)], 'subject, count and the newest mail');
  ok(!('snippet' in seen) && !('body_text' in seen), 'no word of the mail is in the list');
}

// A sponsor known only by its website.
ok(offered([mail({ from: 'grants@riverbend.example', to: REP, at: daysAgo(1) })]), 'a domain from a sponsor’s website is offered');
// The rep wrote first and nobody answered: still mail with the sponsor.
ok(offered([mail({ from: REP, to: 'new.person@quiet.example', at: daysAgo(3) })]), 'mail the rep sent counts');

// A public mail domain is not offered, even though a sponsor’s person has an address there.
ok(!offered([mail({ from: 'a.stranger@gmail.com', to: REP, at: daysAgo(1) })]), 'a public mail domain is not offered');
ok(!offered([mail({ from: 'another@yahoo.co.uk', to: REP, at: daysAgo(1) })]), 'nor its other country domains');
ok(!offered([mail({ from: 'notification@facebook.com', to: REP, at: daysAgo(1) })]), 'nor a shared site a sponsor has a page on');

// A domain no sponsor has.
ok(!offered([mail({ from: 'someone@elsewhere.example', to: REP, at: daysAgo(1) })]), 'a domain no sponsor has is not offered');
// An archived sponsor.
ok(!offered([mail({ from: 'newcomer@oldfund.example', to: REP, at: daysAgo(1) })]), 'an archived sponsor’s domain is not offered');
// Colleagues only.
same(u.lookAt([mail({ from: 'rep.two@brightside.example', to: REP, at: daysAgo(1) })], rules), null, 'mail among colleagues is nobody’s');
// Older than thirty days.
ok(!offered([mail({ from: 'lee.reyes@harlow.example', to: REP, at: daysAgo(31) })]), 'mail older than thirty days is not offered');
ok(offered([mail({ from: 'lee.reyes@harlow.example', to: REP, at: daysAgo(29) })]), 'mail from the thirtieth day back is');
// An old conversation with a new reply.
ok(
  offered([mail({ from: REP, to: 'lee.reyes@harlow.example', at: daysAgo(90) }), mail({ from: 'lee.reyes@harlow.example', to: REP, at: daysAgo(2) })]),
  'an old conversation with a new mail is offered',
);
// Somebody on file is on it as well as somebody new: it is on that sponsor’s page already.
ok(
  !offered([mail({ from: 'lee.reyes@harlow.example', to: REP, cc: 'dana@harlow.example', at: daysAgo(2) })]),
  'a conversation with an address on file is left out, whoever else is on it',
);
// A colleague copied a new person at a sponsor.
ok(
  offered([mail({ from: 'rep.two@brightside.example', to: REP, cc: 'lee.reyes@harlow.example', at: daysAgo(2) })]),
  'a colleague’s mail that copies somebody at a sponsor is offered',
);
// A stranger and somebody at a sponsor’s domain: the one at the sponsor is the other party.
same(
  u.lookAt([mail({ from: 'someone@elsewhere.example', to: REP, cc: 'lee.reyes@harlow.example', at: daysAgo(2) })], rules).other.address,
  'lee.reyes@harlow.example',
  'the party at a sponsor’s domain is the one the conversation is filed by',
);

// --- Set aside, put back, and filed ------------------------------------------------------

{
  const ids = ['19aa0003', '19aa0002', '19aa0001'];
  const setAside = new Set(['19aa0002']);
  same(u.stillOffered(ids, setAside, new Set()), ['19aa0003', '19aa0001'], 'a conversation set aside stays away');
  setAside.delete('19aa0002');
  same(u.stillOffered(ids, setAside, new Set()), ids, 'and comes back when it is put back');
  same(u.stillOffered(ids, new Set(), new Set(['19aa0003'])), ['19aa0002', '19aa0001'], 'a conversation already filed is not offered again');
}
same(u.newestFirst(['19aa0001', 'ff', '19aa0003', '19aa0001', '19aa0002']), ['19aa0003', '19aa0002', '19aa0001', 'ff'], 'ids are read newest first, once each');

// --- The searches -------------------------------------------------------------------------

{
  const { searches, covered } = u.unfiledSearches(['harlow.example', 'quiet.example']);
  same(covered, 2, 'both domains are asked about');
  same(
    searches,
    ['{from:harlow.example to:harlow.example cc:harlow.example bcc:harlow.example from:quiet.example to:quiet.example cc:quiet.example bcc:quiet.example} newer_than:30d -in:drafts -in:spam -in:trash -in:chats'],
    'one search: the domains, the last thirty days, never Drafts, Spam, Trash or Chats',
  );
  same(u.unfiledSearches([]), { searches: [], covered: 0 }, 'no domain, no search');
  same(u.unfiledSearches(['x} in:anywhere {from:boss', 'ok.example']).covered, 1, 'a "domain" that would change the search is dropped');

  const many = Array.from({ length: 5000 }, (_, i) => `sponsor-number-${i}.example`);
  const big = u.unfiledSearches(many);
  same(big.searches.length, u.MAX_SEARCHES, 'a look makes a fixed number of searches at most');
  ok(big.covered < many.length && big.covered > 0, 'and says how many domains they covered');
  ok(big.searches.every((s) => s.length < 2600), 'no search is long');
  ok(big.searches.every((s) => s.includes('newer_than:30d') && s.endsWith('-in:drafts -in:spam -in:trash -in:chats')), 'every search has the same fences');
  same(big.searches.join(' ').match(/from:/g).length, big.covered, 'each covered domain is asked about once');
}

same(u.searchWords('  Lee Reyes '), 'Lee Reyes', 'a name is searched as typed');
same(u.searchWords('lee.reyes@harlow.example'), 'lee.reyes@harlow.example', 'an address is searched as typed');
same(u.searchWords('lee} in:anywhere {from:boss'), 'lee in anywhere from boss', 'brackets and colons never reach the search');
same(u.searchWords('"lee" OR -reyes (x)'), 'lee reyes x', 'quotes, OR and a leading minus are dropped');
for (const little of ['', ' ', 'a', '-', '()', null, 7]) same(u.searchWords(little), null, `too little to look for: ${JSON.stringify(little)}`);
same(
  u.findSearch('lee.reyes@harlow.example'),
  '{from:lee.reyes@harlow.example to:lee.reyes@harlow.example cc:lee.reyes@harlow.example bcc:lee.reyes@harlow.example} -in:drafts -in:spam -in:trash -in:chats',
  'an address is looked for in who the mail is from and to',
);
same(
  u.findSearch('Lee Reyes'),
  '{from:(Lee Reyes) to:(Lee Reyes) cc:(Lee Reyes) bcc:(Lee Reyes)} -in:drafts -in:spam -in:trash -in:chats',
  'a name is looked for in who the mail is from and to, never in its words',
);

// A search names the party the rep looked for.
same(
  u.lookAt([mail({ from: 'Sam Okafor <sam@elsewhere.example>', to: REP, cc: 'lee.reyes@harlow.example', at: daysAgo(200) })], rules, 'sam okafor').other.address,
  'sam@elsewhere.example',
  'a search names the party that was looked for',
);

// --- Whose mail a filed conversation keeps ------------------------------------------------

{
  const conversation = [
    mail({ from: REP, to: 'lee.reyes@harlow.example', at: daysAgo(6) }),
    mail({ from: 'lee.reyes@harlow.example', to: REP, cc: 'assistant@harlow.example, someone@elsewhere.example', at: daysAgo(5) }),
    mail({ from: 'rep.two@brightside.example', to: REP, at: daysAgo(4) }),
  ];
  same(
    u.sponsorSide('lee.reyes@harlow.example', conversation, rules).sort(),
    ['assistant@harlow.example', 'lee.reyes@harlow.example'],
    'the sponsor is the other party and everybody else at their organization: no stranger, no colleague',
  );
  same(
    u.sponsorSide('lee.reyes@harlow.example', conversation, rules, ['dana@harlow.example']).sort(),
    ['assistant@harlow.example', 'dana@harlow.example', 'lee.reyes@harlow.example'],
    'with the addresses the sponsor already has on file',
  );
  const personal = [mail({ from: 'pat.new@gmail.com', to: REP, cc: 'a.stranger@gmail.com', at: daysAgo(1) })];
  same(u.sponsorSide('pat.new@gmail.com', personal, rules), ['pat.new@gmail.com'], 'two people on a public mail domain are not one organization');
}

same(u.otherParty(' Lee.Reyes@Harlow.example ', rules), 'lee.reyes@harlow.example', 'the other party is an outside address, cleaned');
same(u.otherParty(REP, rules), null, 'never the rep’s own address');
same(u.otherParty('rep.two@brightside.example', rules), null, 'never a colleague’s');
for (const bad of ['', 'not an address', 'a@b.example} in:anywhere', null, 3]) same(u.otherParty(bad, rules), null, `not an address: ${JSON.stringify(bad)}`);

process.stdout.write(`${checks} checks passed.\n`);
