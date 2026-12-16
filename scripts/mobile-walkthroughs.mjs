// Each run owns a disposable loopback server. Never reset an existing preview.
import { fork, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const script = name => fileURLToPath(new URL(name + '.mjs', import.meta.url));
const probe = createServer();
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
const PORT = String(probe.address().port);
probe.close();
await once(probe, 'close');

const env = { ...process.env, PORT };
const preview = fork(script('preview-meetings'), [], { env });
const ready = new Promise((resolve, reject) => {
  preview.once('error', reject);
  preview.once('exit', code => reject(new Error('Preview stopped before startup (' + code + ')')));
  preview.once('message', msg => msg === 'preview-ready' ? resolve() : reject(new Error('Unexpected preview response')));
});

async function exercise(name, engine) {
  const file = name + '-walkthrough';
  console.log(file, engine);
  const child = spawn(process.execPath, [script(file)], { stdio: 'inherit', env: { ...env, BROWSER: engine } });
  const [code] = await once(child, 'exit');
  if (code !== 0) throw new Error(file + ' failed on ' + engine);
}

try {
  await ready;
  for (const engine of ['chromium', 'webkit']) {
    for (const name of ['tutorial', 'getting-started', 'inbox', 'today', 'prepared', 'contact-footer', 'draft', 'macro', 'mailbox', 'settings', 'charity-settings']) {
      await exercise(name, engine);
    }
  }
} finally {
  preview.kill();
}
