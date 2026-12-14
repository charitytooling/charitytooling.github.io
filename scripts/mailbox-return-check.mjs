// Run the same link props through an in-memory React Router. No live mail or database.
import assert from 'node:assert/strict';
import { createMemoryRouter } from 'react-router-dom';
import { build } from 'esbuild';

const built = await build({
  stdin: { contents: "export * from './src/lib/mailboxVisit'; export { sharingNotice } from './src/lib/sponsorMail';",
    resolveDir: process.cwd() },
  bundle: true, format: 'esm', write: false,
});
const source = Buffer.from(built.outputFiles[0].contents).toString('base64');
const { mailboxLink, mailboxVisit, matchesMailboxSponsor, sharingNotice } = await import('data:text/javascript;base64,' + source);

const visit = { userId: 'rep-one', charityId: 'east', customerId: 'sponsor-1' };
const sponsor = { id: visit.customerId, charity_id: visit.charityId, archived_at: null };
const router = createMemoryRouter([{ path: '*' }], { initialEntries: ['/contact/sponsor-1?details=1'] });
const read = (rep = 'rep-one', charity = 'east') =>
  mailboxVisit(router.state.location.state, router.state.historyAction, rep, charity);
async function follow(link) {
  await router.navigate(link.to, { state: link.state, replace: link.replace });
}
let checks = 0;
function same(actual, expected) {
  assert.deepEqual(actual, expected);
  checks++;
}
try {
  same(read(), null);
  await follow(mailboxLink(visit, 'settings'));
  same(router.state.location.pathname, '/settings');
  same(router.state.location.search, '?section=inboxes');
  same(read(), visit);
  same(read('rep-two'), null);
  same(read(null), null);
  same(read('rep-one', 'west'), null);
  same(read('rep-one', null), null);
  same(matchesMailboxSponsor(read(), null), false);
  same(matchesMailboxSponsor(read(), { ...sponsor, archived_at: '2026-01-01' }), false);
  same(matchesMailboxSponsor(read(), { ...sponsor, charity_id: 'west' }), false);
  same(matchesMailboxSponsor(read(), { ...sponsor, id: 'sponsor-2' }), false);
  same(matchesMailboxSponsor(read(), sponsor), true);

  for (const customerId of ['', null, 5, '..', '/settings', 'https://example.test', 'x?details=1', 'x#fragment']) {
    same(mailboxVisit({ mailboxVisit: { ...visit, customerId } }, 'PUSH', 'rep-one', 'east'), null);
  }
  const untrusted = { mailboxVisit: { ...visit, returnTo: 'https://example.test' } };
  const safe = mailboxVisit(untrusted, 'PUSH', 'rep-one', 'east');
  same(safe, visit);
  await follow(mailboxLink(safe, 'sponsor'));
  same(router.state.historyAction, 'REPLACE');
  same(router.state.location.pathname, '/contact/sponsor-1');
  same(matchesMailboxSponsor(read(), sponsor), true);
  same(matchesMailboxSponsor(read('rep-two'), sponsor), false);
  same(matchesMailboxSponsor(read('rep-one', 'west'), sponsor), false);
  // The return replaces Settings, so Back cannot loop. Forward is an
  // ordinary visit, as is reloading an entry that still has router state.
  await router.navigate(-1);
  same(router.state.location.pathname, '/contact/sponsor-1');
  same(read(), null);
  await router.navigate(1);
  same(read(), null);
  await router.navigate('/settings');
  same(read(), null);
  const saved = { saved_id: 'first', added: 2 };
  same(sharingNotice('first', saved), 'Shared 2 messages in History.');
  same(sharingNotice(null, saved), '');
  same(sharingNotice(null, saved, 1), 'No longer shared in History. Your mailbox is unchanged.');
  same(sharingNotice('second', saved), '');
  same(sharingNotice('second', { saved_id:'second', added:1 }), 'Shared 1 message in History.');
  same(sharingNotice('second', { saved_id:'second', added:0 }), 'No new messages to share.');
  console.log('mailbox-return: ' + checks + ' checks passed');
} finally {
  router.dispose();
}
