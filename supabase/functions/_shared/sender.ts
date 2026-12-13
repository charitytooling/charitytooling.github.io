// The name and address an email from a charity goes out under, for the
// functions that send as the charity: send-email (the composer),
// send-payment-instructions and send-card-instructions.
//
// A sender name or address saved empty, or as spaces, counts as not set, so
// the email falls back to the charity's own name and the default address. An
// empty name would make the From line ` <address>`, which the mail service
// can refuse; the Admin form saved an emptied box as "" until card #17's
// tenth fault was mended, so older rows can still hold one.
//
// send-receipt reads the same two columns the same way in receipt.ts
// (`senderOf`), with its own fallback address.

const filled = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function charitySender(
  charity: { name?: unknown; resend_from_name?: unknown; resend_from_email?: unknown },
  fallbackAddress = 'no-reply@charitytooling.com',
): { fromName: string; fromAddr: string; from: string } {
  const fromName = filled(charity.resend_from_name) ?? filled(charity.name) ?? 'CharityTooling';
  const fromAddr = filled(charity.resend_from_email) ?? filled(Deno.env.get('RESEND_DEFAULT_FROM')) ?? fallbackAddress;
  return { fromName, fromAddr, from: `${fromName} <${fromAddr}>` };
}
