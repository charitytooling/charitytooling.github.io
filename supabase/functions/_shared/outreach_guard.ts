import { json } from './cors.ts';
import { serviceClient } from './supabase.ts';

type Message =
  | { channel: 'email'; recipient: string; subject: string; html: string;
      attachments: { filename: string; content: string }[] }
  | { channel: 'text'; recipient: string; words: string };

async function digest(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Use the resolved destination across reps, devices and duplicate contacts.
// Ignore template IDs, link metadata, attachment order and the first-SMS tail.
async function fingerprint(message: Message): Promise<string> {
  if (message.channel === 'text') {
    return digest(JSON.stringify(['text', message.recipient, message.words]));
  }
  const files: string[] = [];
  for (const { filename, content } of message.attachments) {
    files.push(JSON.stringify([filename, await digest(content)]));
  }
  return digest(JSON.stringify([
    'email', message.recipient.trim().toLowerCase(), message.subject, message.html, files.sort(),
  ]));
}

// Only call after authorization, recipient resolution and send checks.
// Keep the claim on success or an uncertain outcome, including a lost reply.
export async function claimOutreach(charityId: string, message: Message, origin: string | null) {
  try {
    const service = serviceClient();
    const key = await fingerprint(message);
    const attempt = crypto.randomUUID();
    const { data, error } = await service.rpc('claim_outreach', {
      p_charity_id: charityId, p_fingerprint: key, p_attempt_id: attempt,
    });
    if (error || typeof data !== 'boolean') throw new Error('Claim unavailable');
    if (!data) {
      return json({
        error: 'duplicate-outreach',
        detail: 'This message may already be on its way. Check History first. Wait a minute before trying again.',
      }, { status: 409 }, origin);
    }
    return {
      async release() {
        // A late refusal must never clear a newer attempt. If cleanup fails,
        // let the claim expire and preserve the original refusal for the rep.
        try {
          await service.from('outreach_claims').delete()
            .eq('charity_id', charityId).eq('fingerprint', key).eq('attempt_id', attempt);
        } catch { /* expires automatically */ }
      },
    };
  } catch {
    return json({
      error: 'outreach-check-unavailable',
      detail: 'We could not check for a duplicate. This attempt was stopped. Check History before trying again.',
    }, { status: 503 }, origin);
  }
}

// Release only on explicit rejection. Keep timeouts, conflicts and unknown errors.
export function definitiveRefusal(status: number): boolean {
  return [400, 401, 403, 404, 413, 422, 429].includes(status);
}
