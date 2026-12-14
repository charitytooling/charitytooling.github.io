// Exercise discovery and failure reporting without adding a failing suite to the real tree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'runner-test-'));
try {
  const dir = join(root, 'scripts');
  mkdirSync(dir);
  copyFileSync('scripts/run-checks.mjs', join(dir, 'run-checks.mjs'));
  writeFileSync(join(dir, 'a-check.mjs'), 'throw new Error("fictional failure");');
  writeFileSync(join(dir, 'b-replay.mjs'), 'process.exitCode = 2;');
  writeFileSync(join(dir, 'c-check.mjs'), '');
  const run = spawnSync(process.execPath, ['scripts/run-checks.mjs'], {
    cwd: root, encoding: 'utf8', env: { PATH: process.env.PATH, TMPDIR: root },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /fictional failure/);
  assert.match(run.stderr, /Failed suites: a-check.mjs, b-replay.mjs/);
  assert.match(run.stdout, /PASS c-check.mjs/);
  assert.match(run.stdout, /1 of 3 script suites passed/);
  assert.deepEqual(readdirSync(root), ['scripts']);
  console.log('6 checks passed.');
} finally {
  rmSync(root, { recursive: true, force: true });
}
