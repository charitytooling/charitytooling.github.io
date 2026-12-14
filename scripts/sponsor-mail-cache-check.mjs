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
        import { LiveMailbox, useMailFold, useMyMailList, useMyMailOpened } from './src/state/sponsorMail';
        import { useUnfiledMail, useUnfiledOpened, useUnfiledAside } from './src/state/unfiledMail';
        export { clearMailSession, refreshMail } from './src/state/sponsorMail';
        export const qc = new QueryClient();
        function Live({ charity }) {
          const results = [
            useMyMailList(charity, 'sponsor', true), useMyMailOpened(charity, 'sponsor', 'thread'),
            useUnfiledMail(charity, 'query', true), useUnfiledOpened(charity, 'thread', 'other'),
            useUnfiledAside(charity, true),
          ];
          return results.map(r => r.data ? 'cached' : 'empty').join(' ');
        }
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
  const { qc, show, clearMailSession, refreshMail } = (await import(pathToFileURL(file).href)).default;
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
  console.log('10 checks passed.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
