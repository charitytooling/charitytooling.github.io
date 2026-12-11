// text-webhook (to-do card #7, step 5)
//
// Twilio calls this, with no sign-in. Every message is checked against
// Twilio's signature before anything is read from it or written, the same
// way phone-webhook checks a call's: the address exactly as Twilio was given
// it, the form's fields in name order, HMAC-SHA1 with the auth token of the
// account that holds the number.
//
//   ?step=incoming
//     A text came in to a charity's number. The number's "a message comes
//     in" address at Twilio points here. The text is kept on a row, filed on
//     the sponsor it is from when that can be told, and STOP and START are
//     remembered. Twilio is answered with empty TwiML: the app sends no
//     automatic reply. Twilio answers STOP, START and HELP by itself.
//   ?step=status&text=<our row's id>
//     A delivery report for a text phone-text sent. Reports do not arrive in
//     order, so a report is taken only when it is further along than the row.
//
// Which sponsor a text is from
//   1. The sponsor this charity last texted at that number: a reply.
//   2. Else the one sponsor of this charity that has the number, on a person
//      or as its own.
//   3. Else nobody: the row has no sponsor until a member files it.
//
// A text that comes in is kept whether or not the line's `texts_enabled`
// switch is on: the switch says whether the app may send. Nothing arrives
// here at all until the number's address at Twilio is pointed here.

import { serviceClient } from '../_shared/supabase.ts';
import { mainAccount, signedByTwilio, twiml, usNumber } from '../_shared/twilio.ts';
import { keywordOf, meansOptedOut, statusFromTwilio, statusesBefore, textWebhookBase } from '../_shared/texts.ts';
import { sendPush } from './push.ts';

type Service = ReturnType<typeof serviceClient>;

const ok = () => new Response(null, { status: 204 });
const refuse = (status: number, word: string) => new Response(word, { status });
// Nothing is said back to the person who texted.
const noReply = () => twiml('');

// Lets the answer go back to Twilio while slow work carries on.
function inBackground(work: Promise<unknown>) {
  const guarded = work.catch((err) => console.error('text-webhook background', err));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(guarded);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return refuse(405, 'method-not-allowed');
  const main = mainAccount();
  if (!main) return refuse(503, 'phone-not-configured');

  const here = new URL(req.url);
  const step = here.searchParams.get('step') ?? '';
  // The address as Twilio was given it. Twilio signs that, not whatever
  // address this function happens to be reached at inside the platform.
  const signedUrl = textWebhookBase() + here.search;
  const signature = req.headers.get('x-twilio-signature');
  const raw = await req.text();

  try {
    if (step !== 'incoming' && step !== 'status') return refuse(400, 'unknown-step');
    const fields = [...new URLSearchParams(raw).entries()];
    const f = (name: string) => fields.find(([k]) => k === name)?.[1] ?? '';

    const accountSid = f('AccountSid');
    if (!accountSid || !(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields }))) {
      return refuse(403, 'forbidden');
    }
    const svc = serviceClient();

    if (step === 'incoming') {
      return await onIncoming(svc, accountSid, {
        from: f('From'),
        to: f('To'),
        sid: f('MessageSid') || f('SmsSid'),
        body: f('Body'),
        media: f('NumMedia'),
        segments: f('NumSegments'),
        optOutType: f('OptOutType'),
      });
    }

    const textId = here.searchParams.get('text') ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(textId)) return refuse(400, 'no-text');
    return await onStatus(svc, accountSid, textId, {
      sid: f('MessageSid') || f('SmsSid'),
      status: f('MessageStatus') || f('SmsStatus'),
      errorCode: f('ErrorCode'),
    });
  } catch (err) {
    console.error('text-webhook', step, err);
    return refuse(500, 'error');
  }
});

// --- A text coming in -------------------------------------------------------------

async function onIncoming(
  svc: Service,
  accountSid: string,
  msg: { from: string; to: string; sid: string; body: string; media: string; segments: string; optOutType: string },
): Promise<Response> {
  if (!/^(SM|MM)[0-9a-fA-F]{32}$/.test(msg.sid)) return refuse(400, 'no-message');

  // The line the text was sent to. The account must be the one that holds
  // it: a signed message from some other Twilio account is not this line's.
  const { data: line } = await svc
    .from('phone_lines')
    .select('id, charity_id, phone_number, twilio_account_sid')
    .eq('phone_number', msg.to)
    .eq('active', true)
    .maybeSingle();
  if (!line || line.twilio_account_sid !== accountSid) return noReply();

  // Twilio may send the same text twice.
  const { data: had } = await svc.from('text_messages').select('id').eq('twilio_message_sid', msg.sid).maybeSingle();
  if (had) return noReply();

  // A US number in the one shape the app keeps. Anything else is kept as
  // Twilio wrote it and matches no sponsor.
  const from = usNumber(msg.from);
  const other = from ?? (/^\+[1-9][0-9]{7,14}$/.test(msg.from) ? msg.from : null);

  const { data: number } = other
    ? await svc
        .from('text_numbers')
        .select('opted_out_at')
        .eq('charity_id', line.charity_id)
        .eq('phone_number', other)
        .maybeSingle()
    : { data: null };

  let keyword = keywordOf(msg.body, msg.optOutType);
  // "Yes" opts a person back in only when they had opted out. Otherwise it
  // is an ordinary answer to a question.
  if (keyword === 'start' && !number?.opted_out_at && !msg.optOutType) keyword = null;

  const whose = from ? await whoseNumber(svc, line.charity_id, from) : { customerId: null, contactId: null, repId: null };

  const media = Number.parseInt(msg.media, 10);
  const segments = Number.parseInt(msg.segments, 10);
  const nowIso = new Date().toISOString();
  const { data: made, error: insErr } = await svc
    .from('text_messages')
    .insert({
      charity_id: line.charity_id,
      line_id: line.id,
      customer_id: whose.customerId,
      contact_id: whose.contactId,
      rep_id: null,
      direction: 'inbound',
      status: 'received',
      other_number: other,
      body: msg.body.slice(0, 1600),
      media_count: Number.isFinite(media) && media > 0 ? media : 0,
      ...(Number.isFinite(segments) && segments > 0 ? { segments } : {}),
      keyword,
      twilio_account_sid: accountSid,
      twilio_message_sid: msg.sid,
      status_at: nowIso,
    })
    .select('id')
    .single();
  if (insErr || !made) {
    // The same text arriving twice at the same moment: the first one is kept.
    const { data: twin } = await svc.from('text_messages').select('id').eq('twilio_message_sid', msg.sid).maybeSingle();
    if (twin) return noReply();
    throw new Error(insErr?.message ?? 'text-not-saved');
  }

  if (other && (keyword === 'stop' || keyword === 'start')) {
    const mark =
      keyword === 'stop'
        ? { opted_out_at: nowIso, updated_at: nowIso }
        : { opted_out_at: null, opted_in_at: nowIso, updated_at: nowIso };
    const { error: upErr } = await svc
      .from('text_numbers')
      .upsert({ charity_id: line.charity_id, phone_number: other, ...mark }, { onConflict: 'charity_id,phone_number' });
    if (upErr) throw new Error(upErr.message);
  }

  // A reply from a sponsor is worth a push. A reserved word, or a text from
  // a number nobody knows, is not: it waits to be read.
  if (whose.customerId && !keyword) {
    inBackground(pushReply(svc, line.charity_id, whose.customerId, whose.repId));
  }
  return noReply();
}

// Which sponsor a number belongs to. The sponsor this charity last texted at
// it, if any; else the one sponsor that has it. Phones are typed by hand in
// many shapes, so the database is asked for anything with these ten digits in
// this order and each answer is then read as a number. (The second half is
// phone-webhook's rule for a call coming in.)
async function whoseNumber(
  svc: Service,
  charityId: string,
  from: string,
): Promise<{ customerId: string | null; contactId: string | null; repId: string | null }> {
  const { data: last } = await svc
    .from('text_messages')
    .select('customer_id, contact_id, rep_id, created_at')
    .eq('charity_id', charityId)
    .eq('other_number', from)
    .eq('direction', 'outbound')
    .not('customer_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(1);
  const sentTo = ((last ?? []) as Array<{ customer_id: string; contact_id: string | null; rep_id: string | null }>)[0];
  if (sentTo) return { customerId: sentTo.customer_id, contactId: sentTo.contact_id, repId: sentTo.rep_id };

  const pattern = `%${from.slice(2).split('').join('%')}%`;
  const [people, bySite, byFiling] = await Promise.all([
    svc.from('customer_contacts').select('id, customer_id, phone').eq('charity_id', charityId).ilike('phone', pattern).limit(200),
    svc.from('customers').select('id, website_phone, archived_at').eq('charity_id', charityId).ilike('website_phone', pattern).limit(200),
    svc.from('customers').select('id, filing_phone, archived_at').eq('charity_id', charityId).ilike('filing_phone', pattern).limit(200),
  ]);
  const sponsors = new Set<string>();
  for (const c of (bySite.data ?? []) as Array<{ id: string; website_phone: string | null; archived_at: string | null }>) {
    if (!c.archived_at && usNumber(c.website_phone) === from) sponsors.add(c.id);
  }
  for (const c of (byFiling.data ?? []) as Array<{ id: string; filing_phone: string | null; archived_at: string | null }>) {
    if (!c.archived_at && usNumber(c.filing_phone) === from) sponsors.add(c.id);
  }
  const theirs = ((people.data ?? []) as Array<{ id: string; customer_id: string; phone: string | null }>).filter(
    (p) => usNumber(p.phone) === from,
  );
  if (theirs.length > 0) {
    // A person's sponsor counts only while it is not archived.
    const ids = [...new Set(theirs.map((p) => p.customer_id))];
    const { data: live } = await svc.from('customers').select('id, archived_at').eq('charity_id', charityId).in('id', ids);
    const open = new Set(((live ?? []) as Array<{ id: string; archived_at: string | null }>).filter((c) => !c.archived_at).map((c) => c.id));
    for (const p of theirs) if (open.has(p.customer_id)) sponsors.add(p.customer_id);
  }
  if (sponsors.size !== 1) return { customerId: null, contactId: null, repId: null };
  const customerId = [...sponsors][0];
  const who = theirs.filter((p) => p.customer_id === customerId);
  return { customerId, contactId: who.length === 1 ? who[0].id : null, repId: null };
}

// A push for a reply: to the rep who last texted that number, else the rep
// who is locked in with the sponsor, else the charity's admins. It names the
// sponsor and never the number or the words.
async function pushReply(svc: Service, charityId: string, customerId: string, repId: string | null): Promise<void> {
  let to: string[] = repId ? [repId] : [];
  if (to.length === 0) {
    const { data: open } = await svc
      .from('approaches')
      .select('rep_id, opened_at')
      .eq('charity_id', charityId)
      .eq('customer_id', customerId)
      .is('closed_at', null)
      .not('rep_id', 'is', null)
      .order('opened_at', { ascending: false })
      .limit(1);
    const locked = ((open ?? []) as Array<{ rep_id: string | null }>)[0]?.rep_id;
    if (locked) to = [locked];
  }
  if (to.length === 0) {
    const { data: admins } = await svc.from('charity_members').select('user_id').eq('charity_id', charityId).eq('role', 'admin');
    to = ((admins ?? []) as Array<{ user_id: string }>).map((m) => m.user_id);
  }
  const { data: sponsor } = await svc.from('customers').select('display_name').eq('id', customerId).maybeSingle();
  await sendPush(svc, to, {
    title: 'New text',
    body: `${String(sponsor?.display_name ?? 'A sponsor').slice(0, 80)} sent a text.`,
    url: `/contact/${customerId}`,
  });
}

// --- A delivery report --------------------------------------------------------------

async function onStatus(
  svc: Service,
  accountSid: string,
  textId: string,
  report: { sid: string; status: string; errorCode: string },
): Promise<Response> {
  const { data: text } = await svc
    .from('text_messages')
    .select('id, charity_id, direction, status, other_number, twilio_account_sid, twilio_message_sid')
    .eq('id', textId)
    .maybeSingle();
  if (!text || text.direction !== 'outbound') return refuse(404, 'no-text');
  if (text.twilio_account_sid !== accountSid) return refuse(403, 'forbidden');
  // A report for some other message, sent to this row's address.
  if (text.twilio_message_sid && report.sid && text.twilio_message_sid !== report.sid) return refuse(409, 'other-message');

  const next = statusFromTwilio(report.status);
  if (!next) return ok();
  const nowIso = new Date().toISOString();
  const code = Number.parseInt(report.errorCode, 10);
  const failed = next === 'failed' || next === 'undelivered';

  // Taken only from a status that comes before it: a late "sent" does not
  // undo "delivered", and the same report twice changes nothing.
  const { data: moved } = await svc
    .from('text_messages')
    .update({
      status: next,
      status_at: nowIso,
      ...(next === 'sent' ? { sent_at: nowIso } : {}),
      ...(next === 'delivered' ? { delivered_at: nowIso } : {}),
      ...(failed && Number.isFinite(code) ? { error_code: code, last_error: `twilio ${report.status} ${code}` } : {}),
    })
    .eq('id', textId)
    .in('status', statusesBefore(next))
    .select('id');

  // The report reached us before phone-text had saved Twilio's id.
  if (!text.twilio_message_sid && /^(SM|MM)[0-9a-fA-F]{32}$/.test(report.sid)) {
    await svc.from('text_messages').update({ twilio_message_sid: report.sid }).eq('id', textId).is('twilio_message_sid', null);
  }

  // Twilio refused it because the person has said STOP to this line.
  if ((moved ?? []).length > 0 && failed && meansOptedOut(code) && text.other_number) {
    await svc
      .from('text_numbers')
      .upsert(
        { charity_id: text.charity_id, phone_number: text.other_number, opted_out_at: nowIso, updated_at: nowIso },
        { onConflict: 'charity_id,phone_number' },
      );
  }
  return ok();
}
