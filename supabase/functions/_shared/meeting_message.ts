import type { userClient } from './supabase.ts';

// A draft can stay open while someone changes the contact or moves the
// meeting in a second window. Check again before sending or recording consent.
export async function meetingForMessage(
  db: ReturnType<typeof userClient>,
  draft: { meeting_id?: unknown; meeting_start?: unknown; meeting_minutes?: unknown; meeting_recipient?: unknown },
  target: { charity: string; sponsor: string; contact: string | null; rep: string; channel: 'email' | 'text';
    recipient: string; message: string },
) {
  if (typeof draft.meeting_id !== 'string' || typeof draft.meeting_start !== 'string' ||
      typeof draft.meeting_recipient !== 'string' ||
      target.recipient.trim().toLowerCase() !== draft.meeting_recipient.trim().toLowerCase()) return null;
  const query = db.from('meetings').select('contact_id,starts_at,time_zone,minutes,meet_url')
    .eq('id', draft.meeting_id).eq('charity_id', target.charity).eq('customer_id', target.sponsor)
    .eq('rep_id', target.rep).eq('channel', target.channel);
  // Only the email sender uses a service client, after checking membership
  // and resolving the contact as the caller. The original guest stays private.
  if (target.channel === 'email') query.eq('guest_email', target.recipient.trim().toLowerCase());
  const { data: m, error } = await query.maybeSingle();
  if (error || !m?.meet_url || m.contact_id !== target.contact || !target.message.includes(m.meet_url) ||
      Date.parse(m.starts_at) !== Date.parse(draft.meeting_start) || m.minutes !== draft.meeting_minutes) return null;
  return m;
}
