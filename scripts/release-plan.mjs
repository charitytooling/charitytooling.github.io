// Read-only deployment inventory. Only report what changed, never deploy it.
// Compare committed trees, so a local uncommitted edit cannot affect a PR report.
import { execFileSync } from 'node:child_process';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const prefix = 'supabase/functions/';
const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 });
const hash = (name) => git('rev-parse', '--verify', '--end-of-options', name + '^{commit}').toString().trim();

// Read tracked sources in one git process, without evaluating any imported code.
function sourcesAt(commit) {
  const names = git('ls-tree', '-r', '-z', commit, '--', prefix).toString().split('\0')
    .map((line) => /^100\d+ blob ([a-f0-9]+)\t(.+\.[cm]?[jt]sx?)$/.exec(line)).filter(Boolean);
  const blobs = execFileSync('git', ['cat-file', '--batch'], {
    input: names.map(([, id]) => id + '\n').join(''), maxBuffer: 32 * 1024 * 1024,
  });
  const files = new Map();
  let i = 0;
  for (const [, id, path] of names) {
    const end = blobs.indexOf(10, i);
    const [found, type, size] = blobs.toString('utf8', i, end).split(' ');
    if (found !== id || type !== 'blob') throw new Error('Could not inspect function sources');
    i = end + 1 + Number(size);
    files.set(path, blobs.toString('utf8', end + 1, i));
    i++;
  }
  return files;
}

export function inventory(changes, files) {
  const functions = new Set();
  const review = new Set();
  const dependencies = new Map();
  for (const [path, code] of files) {
    for (const { fileName } of ts.preProcessFile(code, true, true).importedFiles) {
      if (!fileName.startsWith('.')) continue;
      const dep = posix.join(posix.dirname(path), fileName);
      if (!dependencies.has(dep)) dependencies.set(dep, new Set());
      dependencies.get(dep).add(path);
    }
  }
  const traced = new Set();
  function visit(path) {
    if (traced.has(path)) return;
    traced.add(path);
    const directory = path.slice(prefix.length).split('/')[0];
    if (directory !== '_shared') {
      if (files.has(prefix + directory + '/index.ts')) functions.add(directory);
      else review.add(path);
    }
    for (const parent of dependencies.get(path) ?? []) visit(parent);
  }
  const migrations = [];
  const areas = new Set();
  for (const [status, path] of changes) {
    if (path.startsWith('supabase/migrations/')) {
      if (status === 'A' && path.endsWith('.sql')) migrations.push(posix.basename(path));
      else review.add(path);
    } else if (path.startsWith(prefix)) {
      visit(path);
      if (status === 'D' || (path.startsWith(prefix + '_shared/') && !dependencies.has(path))) review.add(path);
    } else if (path.startsWith('supabase/')) review.add(path);
    if (/^(src\/|public\/|index\.html$|vite\.config\.|tsconfig\.|tailwind\.|postcss\.|package(-lock)?\.json$)/.test(path)) areas.add('Web app');
    if (path.startsWith('mcp/') && !path.startsWith('mcp/test/') && !path.endsWith('.md')) areas.add('Agent worker');
    if (path.startsWith('.github/')) areas.add('GitHub configuration');
  }
  return { functions: [...functions].sort(), migrations: migrations.sort(), review: [...review].sort(), areas: [...areas].sort() };
}

export function report(plan) {
  const names = (items) => items.map((s) => '\x60' + s.replace(/[^a-zA-Z0-9._/-]/g, '?') + '\x60').join(', ') || 'None detected';
  return [
    '## Release review',
    'Based on committed paths and relative imports, including shared function code. Check runtime configuration and provider switches separately.',
    '',
    '- **Project areas** — ' + (plan.areas.join(', ') || 'No app or worker changes detected'),
    '- **New migrations in filename order** — ' + names(plan.migrations),
    '- **Edge functions to review** — ' + names(plan.functions),
    '- **Manual review for configuration, deletions or unmapped changes** — ' + names(plan.review),
    '',
    'A merge to main publishes the web app. Database changes, functions, the worker and live checks each need their own release step. This report performs no deployments.',
  ].join('\n');
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base = 'origin/main', head = 'HEAD'] = process.argv.slice(2);
  const commit = hash(head);
  const paths = git('diff', '--no-renames', '--name-status', '-z', hash(base) + '...' + commit, '--').toString().split('\0');
  const changes = [];
  for (let i = 0; i < paths.length - 1; i += 2) changes.push([paths[i], paths[i + 1]]);
  console.log(report(inventory(changes, sourcesAt(commit))));
}
