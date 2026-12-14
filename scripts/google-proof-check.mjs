// Run the actual Edge Function helper against a temporary key pair and fake Google endpoint.
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { build } from 'esbuild';
import { SignJWT } from 'jose';

const { outputFiles } = await build({
  entryPoints: ['supabase/functions/sponsor-mail/google-proof.ts'],
  alias: { 'npm:jose@6.3.0': 'jose' },
  format: 'esm', platform: 'node', bundle: true, write: false,
});
const { verifyMailboxProof } = await import('data:text/javascript;base64,' +
  Buffer.from(outputFiles[0].contents).toString('base64'));

const keyPair = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const { privateKey, publicKey } = keyPair();
const publicJwk = { ...publicKey.export({ format: 'jwk' }), kid: 'fixture' };
const client = 'mail.test.invalid';
const nonce = 'fixture-challenge';
const now = Math.floor(Date.now() / 1000);
const original = {
  iss: 'https://accounts.google.com', aud: client, sub: 'fixture-user', nonce,
  iat: now - 1, exp: now + 900, hd: 'workspace.example',
  email: ' Rep@Charity.Example ', email_verified: true,
};
const sign = (overrides = {}, key = privateKey, alg = 'RS256') =>
  new SignJWT({ ...original, ...overrides }).setProtectedHeader({ alg, kid: 'fixture' }).sign(key);

const requests = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  requests.push(String(url));
  if (requests.length === 1) return new Response(null, { status: 503 });
  return Response.json({ keys: [publicJwk] });
};
let checks = 0;
async function check(label, token, expected = null, audience = client, challenge = nonce) {
  assert.equal(await verifyMailboxProof(token, audience, challenge), expected, label);
  checks++;
}
try {
  const valid = await sign();
  await check('unavailable signing keys', valid);
  await check('normalized alias', valid, 'rep@charity.example');
  await check('other supported issuer', await sign({ iss: 'accounts.google.com', azp: client }), 'rep@charity.example');
  await check('blank client', valid, null, '');
  await check('blank challenge', valid, null, client, '');
  await check('malformed credential', 'invalid');
  await check('untrusted signature', await sign({}, keyPair().privateKey));
  await check('other algorithm with trusted key', await sign({}, privateKey, 'RS512'));
  for (const [label, changes] of Object.entries({
    issuer: { iss: 'https://example.invalid' }, audience: { aud: 'other-client' },
    ambiguousAudience: { aud: [client, 'other-client'] },
    presenter: { azp: 'other-client' }, missingNonce: { nonce: undefined }, challenge: { nonce: 'other' },
    expired: { exp: now - 10 }, missingExpiry: { exp: undefined }, stale: { iat: now - 301 },
    future: { iat: now + 120 }, missingIssuedAt: { iat: undefined },
    missingSubject: { sub: undefined }, emptySubject: { sub: ' ' }, numericSubject: { sub: 1 },
    missingWorkspace: { hd: undefined }, blankWorkspace: { hd: ' ' }, invalidWorkspace: { hd: 1 },
    personal: { email: 'rep@example.org', hd: undefined }, unverified: { email_verified: false },
    stringVerified: { email_verified: 'true' }, missingEmail: { email: undefined },
    malformedEmail: { email: 'not a mailbox' },
  })) await check(label, await sign(changes));
  assert.deepEqual(requests, Array(2).fill('https://www.googleapis.com/oauth2/v3/certs'));
  console.log(`${checks + 1} checks passed`);
} finally {
  globalThis.fetch = originalFetch;
}
