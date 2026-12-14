// Each check owns a process. Several suites replace globals like fetch and Deno.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const suites = readdirSync(join(root, 'scripts'), { withFileTypes: true })
  .filter((entry) => entry.isFile() && /-(check|replay)\.mjs$/.test(entry.name))
  .map((entry) => entry.name)
  .sort();
if (!suites.length) throw new Error('No script checks found');

const failed = [];
const scratch = mkdtempSync(join(tmpdir(), 'charity-checks-'));
try {
  for (const file of suites) {
    const args = [join('scripts', file)];
    if (file === 'receipt-replay.mjs') args.push('--out', join(scratch, 'receipts'));
    // Keep optional live URLs, local credentials and output paths out of the checks.
    const result = spawnSync(process.execPath, args, {
      cwd: root,
      env: {
        PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
        TMPDIR: scratch, TEMP: scratch, TMP: scratch, TZ: 'America/Chicago', LANG: 'en_US.UTF-8',
      },
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 4 * 1024 * 1024,
    });
    if (result.status === 0 && !result.error) {
      const counts = result.stdout.match(/\d+ (?:checks pass(?:ed)?|passed, 0 failed)/g);
      console.log('PASS', file, counts?.at(-1) ?? '');
    } else {
      failed.push(file);
      console.error('FAIL', file, result.error?.message ?? result.signal ?? 'exit ' + result.status);
      console.error(result.stdout, result.stderr);
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log(`\n${suites.length - failed.length} of ${suites.length} script suites passed.`);
if (failed.length) {
  console.error('Failed suites:', failed.join(', '));
  process.exitCode = 1;
}
