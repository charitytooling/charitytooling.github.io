// Render the real hooks against one React Query cache. No browser, auth server
// or Gmail connection. The same sponsor and thread IDs deliberately recur.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const dir = mkdtempSync(join(tmpdir(), 'mail-cache-'));
try {
  const file = join(dir, 'hooks.cjs');
  await build({
    tsconfig: 'tsconfig.app.json',
    stdin: {
      resolveDir: process.cwd(), loader: 'tsx',
      contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { LiveMailbox, useSponsorMailFold, useMailFold, useMyMailList, useMyMailOpened } from './src/state/sponsorMail';
        import { useUnfiledMail, useUnfiledOpened, useUnfiledAside } from './src/state/unfiledMail';
        export { sponsorConversations } from './src/lib/sponsorMail';
        export { clearMailSession, refreshMail } from './src/state/sponsorMail';
        export const qc = new QueryClient();
        function Live({ charity }) {
          const results = [
            useMyMailList(charity, 'sponsor', [{ id: null, address: 'one@demo.example' }])[0].query, useMyMailOpened(charity, 'sponsor', 'thread'),
            useUnfiledMail(charity, 'query', true), useUnfiledOpened(charity, 'thread', 'other'),
            useUnfiledAside(charity, true),
          ];
          return results.map(r => r.data ? 'cached' : 'empty').join(' ');
        }
        function Panel({ user, charity }) {
          const { state, inboxes } = useSponsorMailFold(user, charity, 'sponsor');
          return [state, ...inboxes.map(i => i.address)].join('|');
        }
        export const panel = (user, charity) => renderToStaticMarkup(
          <QueryClientProvider client={qc}><Panel user={user} charity={charity} /></QueryClientProvider>
        );
        function TwoInboxes({ inboxes }) {
          const lists = useMyMailList('east', 'sponsor', inboxes);
          const first = useMyMailOpened('east', 'sponsor', 'same-id', inboxes[0].id);
          const second = useMyMailOpened('east', 'sponsor', 'same-id', inboxes[1].id);
          return [lists[0].query, lists[1].query, first, second].map(q => q.data?.label ?? '-').join('|');
        }
        export const showBoth = inboxes => renderToStaticMarkup(
          <QueryClientProvider client={qc}><LiveMailbox.Provider value="both">
            <TwoInboxes inboxes={inboxes} />
          </LiveMailbox.Provider></QueryClientProvider>
        );
        function View({ user, charity }) {
          const { state, scope } = useMailFold(user, charity);
          return state === 'yes' ? <LiveMailbox.Provider value={scope}><Live charity={charity} /></LiveMailbox.Provider> : state;
        }
        export const show = (user, charity) => renderToStaticMarkup(
          <QueryClientProvider client={qc}><View user={user} charity={charity} /></QueryClientProvider>
        );
      `,
    },
    bundle: true, platform: 'node', format: 'cjs', outfile: file,
    plugins: [{
      name: 'no-provider',
      setup(b) {
        b.onLoad({ filter: /lib[/\\]supabase\.ts$/ }, () => ({ contents: 'export const supabase = {};' }));
      },
    }],
  });
  const { qc, show, clearMailSession, refreshMail, sponsorConversations, showBoth, panel } = (await import(pathToFileURL(file).href)).default;
  const boxes = [{ id: 'a', address: 'first@demo.example' }, { id: 'b', address: 'second@demo.example' }];
  const verified = boxes.map(box => ({ ...box, until: '2099-01-01T00:00:00Z' }));
  const setting = extra => qc.setQueryData(['mailbox_setting', 'rep', 'east'], {
    selected: boxes[0].address, enabled: true, signed_in: true, domains: ['demo.example'],
    inboxes: verified, sponsor_inboxes: verified, ...extra,
  });
  setting({});
  assert.equal(panel('rep', 'east'), 'yes|first@demo.example|second@demo.example');
  assert.equal(panel('teammate', 'east'), 'no');
  assert.equal(panel('rep', 'west'), 'no');
  setting({ sponsor_inboxes: [{ ...verified[0], until: '2001-01-01' }, verified[1]] });
  assert.equal(panel('rep', 'east'), 'yes|second@demo.example');
  setting({ reading_off: true });
  assert.equal(panel('rep', 'east'), 'off');
  setting({ signed_in: false });
  assert.equal(panel('rep', 'east'), 'sign-in');
  setting({ sponsor_inboxes: [] });
  assert.equal(panel('rep', 'east'), 'connect');
  qc.clear();
  const row = (thread_id, last_at) => ({ thread_id, last_at });
  const pages = [
    { inbox: boxes[1], page: { can_save: false, threads: [row('same-id', '2026-01-03T03:00:00Z'), row('old', null)] } },
    { inbox: boxes[0], page: { can_save: true, threads: [row('same-id', '2026-01-03T02:30:00-06:00')] } },
    { inbox: boxes[1], page: { can_save: false, threads: [row('same-id', '2026-01-03T03:00:00Z'), row('older', '2026-01-02')] } },
  ];
  const sorted = sponsorConversations(pages);
  assert.deepEqual(sorted.map(r => [r.inbox.id, r.thread.thread_id, r.canSave]), [
    ['a', 'same-id', true], ['b', 'same-id', false], ['b', 'older', false], ['b', 'old', false],
  ]);
  assert.equal(new Set(sorted.map(r => r.key)).size, 4);
  assert.equal(showBoth(boxes), '-|-|-|-');
  qc.setQueryData(['sponsor_mail_list', 'sponsor', 'east', 'both', 'a', ''], { label: 'first' });
  qc.setQueryData(['sponsor_mail_open', 'sponsor', 'same-id', 'east', 'both', 'b'], { label: 'second' });
  assert.equal(showBoth(boxes), 'first|-|-|second');
  assert.equal(showBoth([...boxes].reverse()), '-|first|second|-');
  await refreshMail(qc);
  assert.equal(showBoth(boxes), '-|-|-|-');
  qc.clear();
  const status = (user, charity, address, until) => qc.setQueryData(
    ['sponsor_mail_status', user, charity], { state: 'yes', address, until, domains: [] });
  const live = () => qc.getQueryCache().getAll().filter(({ queryKey: [key] }) =>
    ['sponsor_mail_list', 'sponsor_mail_open', 'unfiled_mail'].includes(key));
  const empty = 'empty empty empty empty empty';
  const first = 'one@demo.example';
  status('a', 'east', first);
  assert.equal(show('a', 'east'), empty);
  assert.equal(live().length, 5);
  for (const query of live()) qc.setQueryData(query.queryKey, { pages: [], pageParams: [] });
  assert.equal(show('a', 'east'), 'cached cached cached cached cached');
  status('a', 'west', first);
  assert.equal(show('a', 'west'), empty);
  status('b', 'east', first);
  assert.equal(show('b', 'east'), empty);
  status('a', 'east', 'two@demo.example');
  assert.equal(show('a', 'east'), empty);
  status('a', 'east', first, '2000-01-01T00:00:00Z');
  assert.equal(show('a', 'east'), 'connect');
  qc.setQueryData(['sponsor_mail_saved', 'sponsor'], 'history');
  qc.setQueryData(['mailbox_setting', 'a', 'east'], first);
  qc.setQueryData(['google_mailboxes', 'a'], [first]);
  qc.setQueryData(['other_feature'], 'keep');
  await refreshMail(qc);
  assert.equal(live().length, 0);
  assert.equal(qc.getQueryData(['sponsor_mail_saved', 'sponsor']), 'history');
  let finish;
  const late = qc.fetchQuery({
    queryKey: ['sponsor_mail_open', 'sponsor', 'thread'],
    queryFn: () => new Promise(resolve => { finish = resolve; }),
  }).catch(() => {});
  clearMailSession(qc);
  finish('late mail');
  await late;
  assert.deepEqual(qc.getQueryCache().getAll().map(q => q.queryKey), [['other_feature']]);
  qc.clear();
  console.log('23 checks passed.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
