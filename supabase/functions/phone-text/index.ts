// phone-text (to-do card #7, step 5)
//
// Body: { action: 'send', charity_id, customer_id, contact_id?, body, agreed? }
//
//   Sends one text from the charity's number to a sponsor's person, or to the
//   sponsor's own number when no person is named or has one. Answers
//   { ok: true, text_id, status }.
//
// What is checked, in this order:
//   the caller is signed in, in the app (an agent's token is refused: a text
//   is sent by a person), and is a member of `charity_id`;
//   the charity has a line and the line's `texts_enabled` switch is on;
//   the words are there and no longer than TEXT_MAX_CHARS;
//   the sponsor is this charity's, is not archived, and has a US number;
//   the number has not said STOP: if it has, a row is kept saying the app
//   refused, and nothing is sent;
//   a rep has ticked that this person agreed to be texted (`agreed: true`
//   the first time, remembered after that);
//   the last text to this number was not seconds ago, and the line has not
//   sent its day's worth.
//
// Then the row is made, Twilio is asked, and the row takes Twilio's answer.
// Delivery reports arrive later, at text-webhook.
//
// Nothing from Twilio's account is returned to the caller but an error's
// number, which is Twilio's public code for why a text was refused.
//
// Until the text_messages migration has run, every send is refused with
// `texts-not-ready` and nothing is written.

import { claimOutreach, definitiveRefusal } from '../_shared/outreach_guard.ts';
import { meetingForMessage } from '../_shared/meeting_message.ts';
import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { isOAuthClientToken, requireCharityMember, serviceClient, userClient } from '../_shared/supabase.ts';
import { mainAccount, twilioPost, twilioReason, usNumber } from '../_shared/twilio.ts';
import {
  TEXTS_A_DAY,
  TEXT_GAP_MS,
  TEXT_MAX_CHARS,
  firstTextTail,
  meansOptedOut,
  statusFromTwilio,
  textStatusUrl,
} from '../_shared/texts.ts';

type AsCaller = ReturnType<typeof userClient>;

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');
    if (action !== 'send') return json({ error: 'unknown-action' }, { status: 400 }, origin);

    if (isOAuthClientToken(req)) return json({ error: 'forbidden' }, { status: 403 }, origin);

    const charityId = str('charity_id');
    const customerId = str('customer_id');
    const contactId = str('contact_id') || null;
    if (!charityId || !customerId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
    const supabase = userClient(req);
    const caller = await requireCharityMember(supabase, charityId);

    const main = mainAccount();
    if (!main) return json({ error: 'phone-not-configured' }, { status: 503 }, origin);
    const service = serviceClient();

    // Refused with an error while the text_messages migration has not run.
    const { data: line, error: lineErr } = await service
      .from('phone_lines')
      .select('id, phone_number, twilio_account_sid, texts_enabled')
      .eq('charity_id', charityId)
      .eq('active', true)
      .maybeSingle();
    if (lineErr) return json({ error: 'texts-not-ready' }, { status: 503 }, origin);
    if (!line) return json({ error: 'no-line' }, { status: 409 }, origin);
    if (line.texts_enabled !== true) return json({ error: 'texts-off' }, { status: 409 }, origin);

    const words = str('body').replace(/\r\n?/g, '\n').trim();
    if (!words) return json({ error: 'empty' }, { status: 400 }, origin);
    if ([...words].length > TEXT_MAX_CHARS) {
      return json({ error: 'too-long', max: TEXT_MAX_CHARS }, { status: 400 }, origin);
    }

    const whom = await whomToText(supabase, charityId, customerId, contactId, origin);
    if (whom instanceof Response) return whom;
    const { contact, other } = whom;
    if (other === line.phone_number) return json({ error: 'same-number' }, { status: 400 }, origin);

    if (body.meeting_id && !await meetingForMessage(supabase, body, {
      charity: charityId, sponsor: customerId, contact: contactId, rep: caller.id,
      channel: 'text', recipient: other, message: words,
    })) return json({ error: 'meeting-changed' }, { status: 409 }, origin);

    const nowIso = () => new Date().toISOString();
    const row = {
      charity_id: charityId,
      line_id: line.id,
      customer_id: customerId,
      contact_id: contact?.id ?? null,
      rep_id: caller.id,
      direction: 'outbound',
      other_number: other,
      twilio_account_sid: line.twilio_account_sid,
    };

    const { data: number, error: numErr } = await service
      .from('text_numbers')
      .select('agreed_at, opted_out_at')
      .eq('charity_id', charityId)
      .eq('phone_number', other)
      .maybeSingle();
    if (numErr) return json({ error: 'texts-not-ready' }, { status: 503 }, origin);

    // The person said STOP. Nothing is sent, and History keeps that a rep
    // tried, so the next rep sees why no text went.
    if (number?.opted_out_at) {
      const { data: kept } = await service
        .from('text_messages')
        .insert({ ...row, status: 'refused', refused_for: 'opted-out', body: words, status_at: nowIso() })
        .select('id')
        .single();
      return json({ error: 'opted-out', text_id: kept?.id ?? null }, { status: 409 }, origin);
    }

    if (!number?.agreed_at) {
      if (body.agreed !== true) return json({ error: 'need-agreement' }, { status: 409 }, origin);
      const { error: agErr } = await service.from('text_numbers').upsert(
        {
          charity_id: charityId,
          phone_number: other,
          agreed_at: nowIso(),
          agreed_by: caller.id,
          updated_at: nowIso(),
        },
        { onConflict: 'charity_id,phone_number' },
      );
      if (agErr) return json({ error: agErr.message }, { status: 500 }, origin);
    }

    // Texts this charity has sent to this number, newest first: whether one
    // went seconds ago, and whether this is the first Twilio ever took.
    const { data: before, error: beforeErr } = await service
      .from('text_messages')
      .select('id, status, created_at, twilio_message_sid')
      .eq('charity_id', charityId)
      .eq('other_number', other)
      .eq('direction', 'outbound')
      .order('created_at', { ascending: false })
      .limit(50);
    if (beforeErr) return json({ error: 'texts-not-ready' }, { status: 503 }, origin);
    const earlier = (before ?? []) as Array<{ status: string; created_at: string; twilio_message_sid: string | null }>;
    const justNow = earlier.find(
      (t) => t.status !== 'refused' && t.status !== 'failed' && Date.now() - new Date(t.created_at).getTime() < TEXT_GAP_MS,
    );
    if (justNow) return json({ error: 'too-soon' }, { status: 429 }, origin);

    const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { data: today, error: todayErr } = await service
      .from('text_messages')
      .select('id')
      .eq('line_id', line.id)
      .eq('direction', 'outbound')
      .not('twilio_message_sid', 'is', null)
      .gte('created_at', dayAgo)
      .limit(TEXTS_A_DAY);
    if (todayErr) return json({ error: 'texts-not-ready' }, { status: 503 }, origin);
    if ((today ?? []).length >= TEXTS_A_DAY) return json({ error: 'too-many' }, { status: 429 }, origin);

    let text = words;
    if (!earlier.some((t) => t.twilio_message_sid)) {
      const { data: charity } = await service.from('charities').select('name').eq('id', charityId).maybeSingle();
      text += firstTextTail(String(charity?.name ?? ''));
    }

    const claim = body.meeting_id ? null : await claimOutreach(charityId, {
      channel: 'text', recipient: other, words,
    }, origin);
    if (claim instanceof Response) return claim;

    const { data: made, error: insErr } = await service
      .from('text_messages')
      .insert({ ...row, status: 'starting', body: text, status_at: nowIso() })
      .select('id')
      .single();
    if (insErr || !made) {
      await claim?.release();
      return json({ error: insErr?.message ?? 'text-not-saved' }, { status: 500 }, origin);
    }

    const sent = await twilioPost(main, line.twilio_account_sid, '/Messages.json', [
      ['To', other],
      ['From', line.phone_number],
      ['Body', text],
      ['StatusCallback', textStatusUrl(made.id)],
    ]);
    if (!sent.ok || typeof sent.data?.sid !== 'string') {
      const code = Number.isInteger(sent.data?.code) ? (sent.data.code as number) : null;
      await service
        .from('text_messages')
        .update({ status: 'failed', error_code: code, last_error: twilioReason(sent), status_at: nowIso() })
        .eq('id', made.id);
      // Twilio knows of a STOP the app never saw: remember it.
      if (meansOptedOut(code)) {
        await service
          .from('text_numbers')
          .update({ opted_out_at: nowIso(), updated_at: nowIso() })
          .eq('charity_id', charityId)
          .eq('phone_number', other);
      }
      if (definitiveRefusal(sent.status)) await claim?.release();
      return json({ error: 'twilio-failed', text_id: made.id, code }, { status: 502 }, origin);
    }

    const segments = Number.parseInt(String(sent.data.num_segments ?? ''), 10);
    await service
      .from('text_messages')
      .update({
        twilio_message_sid: sent.data.sid,
        ...(Number.isFinite(segments) && segments > 0 ? { segments } : {}),
      })
      .eq('id', made.id);
    // A delivery report may already have moved the row further than this.
    const first = statusFromTwilio(String(sent.data.status ?? '')) ?? 'queued';
    const taken = first === 'starting' || first === 'failed' || first === 'undelivered' ? 'queued' : first;
    await service
      .from('text_messages')
      .update({ status: taken, status_at: nowIso() })
      .eq('id', made.id)
      .eq('status', 'starting');

    return json({ ok: true, text_id: made.id, status: taken }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});

// Whom to text: the person asked for, else the primary person. Their own
// number when there is one, else the sponsor's, in the order Call uses. The
// sponsor and the person are read as the caller, so only this charity's own
// records can be reached. Answers a refusal when nobody can be.
async function whomToText(
  supabase: AsCaller,
  charityId: string,
  customerId: string,
  contactId: string | null,
  origin: string | null,
): Promise<{ contact: { id: string; phone: string | null } | null; other: string } | Response> {
  const { data: customer, error: cuErr } = await supabase
    .from('customers')
    .select('id, archived_at, website_phone, filing_phone')
    .eq('id', customerId)
    .eq('charity_id', charityId)
    .maybeSingle();
  if (cuErr) return json({ error: cuErr.message }, { status: 500 }, origin);
  if (!customer) return json({ error: 'customer-not-found' }, { status: 404 }, origin);
  if (customer.archived_at) return json({ error: 'customer-archived' }, { status: 409 }, origin);

  let q = supabase.from('customer_contacts').select('id, phone').eq('customer_id', customerId);
  q = contactId ? q.eq('id', contactId) : q.eq('is_primary', true);
  const r = await q.maybeSingle();
  if (r.error) return json({ error: r.error.message }, { status: 500 }, origin);
  const contact: { id: string; phone: string | null } | null = r.data;
  if (contactId && !contact) return json({ error: 'contact-not-found' }, { status: 404 }, origin);

  const written =
    contact?.phone?.trim() || customer.website_phone?.trim() || customer.filing_phone?.trim() || '';
  if (!written) return json({ error: 'no-number' }, { status: 400 }, origin);
  const other = usNumber(written);
  if (!other) return json({ error: 'not-us-number' }, { status: 400 }, origin);
  return { contact, other };
}
