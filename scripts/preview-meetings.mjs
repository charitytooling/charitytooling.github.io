// One-command, local-only preview of the real app with fictional records.
// No .env file is needed. The preview has its own output and no service worker.
import { build } from 'vite';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT || 49325);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a local port.');
const url = 'http://127.0.0.1:' + port;
Object.assign(process.env, {
  PORT: String(port), HOST: '127.0.0.1', DIST: 'dist/meetings-preview-' + port,
  VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: 'standin', VITE_VAPID_PUBLIC_KEY: '',
  MEETINGS: '1', ORGS: '500', LEDGER: '20', NOTES: '4', QUIET: '1',
});
await build({
  mode: 'standin', envFile: false,
  resolve: { alias: { '@twilio/voice-sdk': fileURLToPath(new URL('./standin-voice.mjs', import.meta.url)) } },
  plugins: [{
    name: 'silent-practice-call',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/src/state/talk.ts')) return;
      // Never ask for mic permission, even during a manual walkthrough.
      const mic = 'await pickMicrophone()';
      if (!code.includes(mic)) throw new Error('Review the preview microphone stand-in before practicing calls.');
      return code.replace(mic, "{ deviceId: null, label: 'Practice call · no audio' }");
    },
  }, {
    name: 'local-mailbox-chooser',
    enforce: 'pre',
    load(id) {
      if (id.endsWith('/src/lib/googleMailboxButton.ts')) return 'export { loadMailboxButton } from "/scripts/standin-google-button.mjs";';
    },
  }],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('standin'),
    'import.meta.env.VITE_VAPID_PUBLIC_KEY': JSON.stringify(''),
  },
  build: { outDir: process.env.DIST, sourcemap: false }, logLevel: 'error',
});
if (!process.argv.includes('--build-only')) await import('./standin-backend.mjs');
