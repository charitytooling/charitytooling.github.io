// #44. Exercise the route table and loader without a browser, then check a
// disposable production build, including the generated Workbox precache.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { PassThrough } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToPipeableStream, renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { build as buildApp } from 'vite';

const state = { session: null, access: 'member', charity: 'lake', location: { search: '' } };
const mocks = {
  './components/Layout': 'export { Outlet as Layout } from "react-router-dom";',
  './state/sponsorMail': 'export function useMailSession() {}',
  './AuthProvider': 'export const useAuth = () => state;',
  '@/lib/supabase': 'export const supabase = {};',
  '@/state/profile': 'export const useProfile = () => ({ data: {} });',
  '@/state/accessRequests': 'export const useAccessState = () => ({ data: { state: state.access } }), readAccessHint = () => null;',
  '@/state/activeCharity': 'export const remembersCharity = () => true;',
  '@/state/charities': 'export const useMyCharities = () => ({ data: [] });',
  './lib/mailboxConnect': 'export const cameBackFromConnect = () => state.connect;',
};

// Keep App, RequireAuth, SignIn and React Router. Replace page bodies with
// the selected export, current charity and location. No data hooks run.
const bundle = await build({
  stdin: { resolveDir: resolve('src'), contents: `
    export { default as App } from './App';
    export { deferredPage } from './deferredPage';
  ` },
  bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
  external: ['react', 'react-router-dom'], alias: { '@': resolve('src') },
  plugins: [{ name: 'fictional-pages', setup(b) {
    b.onResolve({ filter: /.*/ }, ({ path }) =>
      path in mocks || path.startsWith('./routes/') ? { path, namespace: 'fixture' } : undefined);
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => {
      if (path in mocks) return { contents: mocks[path] };
      const page = path.split('/').pop();
      const names = page === 'TextTerms' ? ['TextTermsPage', 'TextSignUpPage', 'TextPrivacyPage']
        : [page === 'StripeCallback' ? page : page + 'Page'];
      return { contents: `
        import { useLocation } from 'react-router-dom';
        function draw(name) {
          const { pathname, search } = useLocation();
          return [name, state.charity, pathname + search].join(' ');
        }
        ${names.map(name => `export function ${name}() { return draw('${name}'); }`).join('\n')}
        ${page === 'Today' ? 'export default TodayPage;' : ''}
      ` };
    });
  } }],
});
const require = createRequire(import.meta.url);
const router = { ...require('react-router-dom'), Navigate: ({ to, replace }) => (replace ? 'replace ' : 'push ') + to };
const mod = {};
new Function('require', 'module', 'state', 'window', bundle.outputFiles[0].text)(
  name => name === 'react-router-dom' ? router : require(name), mod, state, state,
);
const { App, deferredPage } = mod.exports;
const visit = location => createElement(StaticRouter, { location }, createElement(App));
function settled(element) {
  return new Promise((resolve, reject) => {
    const out = new PassThrough();
    let html = '';
    out.setEncoding('utf8');
    out.on('data', part => { html += part; });
    out.on('end', () => resolve(html));
    const stream = renderToPipeableStream(element, {
      onAllReady: () => stream.pipe(out), onError: reject,
    });
  });
}

const deep = '/admin/charities/lake?section=people';
const login = '/sign-in?redirect=' + encodeURIComponent(deep);
assert.equal(renderToString(visit(deep)), 'replace ' + login);
assert.match(await settled(visit('/texts/sample/privacy')), /TextPrivacyPage lake \/texts\/sample\/privacy/);
state.session = { user: { id: 'jordan' } };
assert.equal(renderToString(visit(login)), 'replace ' + deep);
state.access = 'off';
assert.equal(renderToString(visit(deep)), 'replace /access');
state.access = 'member';
assert.match(renderToString(visit(deep)), /role="status"[^>]*>Loading .*Admin/);
assert.ok((await settled(visit(deep))).includes('AdminPage lake ' + deep));
for (const [path, page] of [
  ['/ledger', 'LedgerPage'], ['/contact/sample?view=history', 'SponsorWorkspacePage'],
  ['/search', 'SearchPage'], ['/update?id=sample', 'SponsorWorkspacePage'],
  ['/charities/lake/stripe/callback?error=cancelled', 'StripeCallback'],
]) {
  assert.equal(renderToString(visit(path)), page + ' lake ' + path);
}
state.charity = 'hill';
assert.ok(renderToString(visit(deep)).includes('AdminPage hill ' + deep));
assert.match(await settled(visit('/today')), /TodayPage hill/);
assert.match(await settled(visit('/ledger/import-daf?d=sample')), /ImportDafPage hill \/ledger\/import-daf\?d=sample/);
state.session = null;
assert.equal(renderToString(visit(deep)), 'replace ' + login);
state.location.search = '?error=access_denied';
assert.match(renderToString(visit('/sign-in')), /Google sign-in was cancelled/);
assert.equal(renderToString(visit('/unexpected')), 'replace /sign-in');
state.session = { user: { id: 'casey' } };
state.connect = true;
assert.equal(renderToString(visit('/unexpected')), 'replace /settings');

let attempts = 0;
const interrupted = deferredPage('Reports', async () => {
  if (++attempts === 1) throw new Error('offline');
  return () => 'Ready';
});
assert.match(await settled(createElement(interrupted)), /role="alert".*Reports.*Try again/s);
assert.match(await settled(createElement(interrupted)), /Ready/);
assert.match(renderToString(createElement(interrupted)), /Ready/);
assert.equal(attempts, 2);

mkdirSync('dist', { recursive: true });
const outDir = mkdtempSync('dist/startup-');
try {
  await buildApp({ envFile: false, logLevel: 'error', build: { outDir, manifest: true } });
  const read = file => readFileSync(join(outDir, file), 'utf8');
  const manifest = JSON.parse(read('.vite/manifest.json'));
  const sw = read('sw.js');
  const html = read('index.html');
  const entry = manifest['index.html'];
  const initial = new Set(['index.html']);
  for (const id of initial) {
    for (const dep of manifest[id].imports ?? []) initial.add(dep);
  }
  for (const page of ['Admin', 'Metrics', 'ImportDaf', 'Settings', 'Me', 'Activity', 'Today',
    'Calls', 'Calendar', 'Terms', 'Privacy', 'TextTerms']) {
    const id = 'src/routes/' + page + '.tsx';
    assert.ok(entry.dynamicImports.includes(id) && !initial.has(id), page + ' must load on demand');
    assert.ok(!html.includes(manifest[id].file), page + ' must not preload');
  }
  const scripts = Object.values(manifest).filter(item => item.file.endsWith('.js'));
  for (const { file } of scripts) assert.ok(sw.includes(JSON.stringify(file)), 'Missing precache entry for ' + file);
  const files = [...initial].map(id => read(manifest[id].file));
  const kb = size => (size / 1000).toFixed(3);
  console.log('Initial JS', kb(files.reduce((n, file) => n + Buffer.byteLength(file), 0)), 'kB,',
    kb(files.reduce((n, file) => n + gzipSync(file).length, 0)), 'kB gzip.');
  console.log('Startup routes, recovery and precache passed for', scripts.length, 'scripts.');
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
