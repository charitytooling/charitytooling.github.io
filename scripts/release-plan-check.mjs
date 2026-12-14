import assert from 'node:assert/strict';
import { inventory, report } from './release-plan.mjs';

const root = 'supabase/functions/';
const shared = root + '_shared/';
const files = new Map([
  [root + 'send-receipt/index.ts', "import { issue } from '../_shared/receipt.ts'"],
  [root + 'stripe-webhook/index.ts', "export * from '../_shared/receipt.ts'"],
  [shared + 'receipt.ts', "import { pdf } from './pdf.ts'; import type { Receipt } from './types.ts'"],
  [shared + 'pdf.ts', "import { header } from './receipt.ts'"],
  [root + 'other/index.ts', "import 'npm:other'"],
]);
const plan = (...paths) => inventory(paths.map((p) => ['M', p]), files);
assert.deepEqual(plan(shared + 'pdf.ts').functions, ['send-receipt', 'stripe-webhook']);
assert.deepEqual(plan(shared + 'types.ts').functions, ['send-receipt', 'stripe-webhook']);
assert.deepEqual(plan(root + 'other/index.ts').functions, ['other']);
assert.deepEqual(plan(root + 'gone/index.ts').review, [root + 'gone/index.ts']);
assert.deepEqual(plan('mcp/README.md', 'to-dos/README.md').areas, []);
assert.deepEqual(plan('mcp/src/index.ts', 'src/App.tsx').areas, ['Agent worker', 'Web app']);
assert.deepEqual(plan(shared + 'unused.ts').review, [shared + 'unused.ts']);
const changes = inventory([
  ['A', 'supabase/migrations/02.sql'], ['A', 'supabase/migrations/01.sql'],
  ['M', 'supabase/migrations/00.sql'], ['M', 'supabase/config.toml'],
  ['D', root + 'old/index.ts'],
], files);
assert.deepEqual(changes.migrations, ['01.sql', '02.sql']);
assert.deepEqual(changes.review, ['supabase/config.toml', root + 'old/index.ts', 'supabase/migrations/00.sql']);
assert.ok(!report(plan(shared + '<b>\n.md')).includes('<b>'));
assert.deepEqual(plan('mcp/test/e2e.test.mjs', 'mcp/test/mock-supabase.mjs').areas, []);
assert.deepEqual(plan('mcp/test/e2e.test.mjs', 'mcp/wrangler.jsonc').areas, ['Agent worker']);
console.log('12 checks passed.');
