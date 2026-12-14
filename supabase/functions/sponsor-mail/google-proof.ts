import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6.3.0';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

// The caller owns the one-use challenge and the charity's allowed email domain.
// Workspace's hosted domain can differ from the email domain for an alias.
export async function verifyMailboxProof(
  credential: string,
  clientId: string,
  nonce: string,
): Promise<string | null> {
  try {
    if (!credential || !clientId.trim() || !nonce.trim()) return null;
    const { payload } = await jwtVerify(credential, googleKeys, {
      algorithms: ['RS256'],
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
      requiredClaims: ['exp', 'iat', 'sub'],
      maxTokenAge: 300,
    });
    if (payload.nonce !== nonce || typeof payload.sub !== 'string' || !payload.sub.trim()) return null;
    if (Array.isArray(payload.aud) && payload.aud.length > 1 && !payload.azp) return null;
    if (payload.azp !== undefined && payload.azp !== clientId) return null;
    if (payload.email_verified !== true || typeof payload.hd !== 'string' || !payload.hd.trim()) return null;
    if (typeof payload.email !== 'string') return null;
    const email = payload.email.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
  } catch {
    // Invalid proofs and unavailable signing keys both leave the mailbox unverified.
    return null;
  }
}
