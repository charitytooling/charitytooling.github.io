// send-email
//
// Body: {
//   customer_id: string,
//   charity_id: string,
//   subject: string,  // for replies, omit this and supply both fields below
//   reply_to_message_id?: string, // saved sponsor_mail_messages row, not a mail header
//   reply_subject?: string,
//   body_html: string,
//   template_id?: string,
//   contact_id?: string,  // when omitted, falls back to the primary contact
//   material_ids?: string[]  // library materials: files are attached, links
//                            // already in the body are named in the note
// }
//
// Auth: caller must be a member of `charity_id`.
// Action: renders the template (Mustache vars filled by caller for now),
// sends through Resend, writes email_log + a synthetic note.
//
// Refuses with `unfilled-field` when the subject or body still holds a
// fill-in field that was never filled (to-do card #8): `{{charity.ein}}`, or
// the `[[EIN: not filled in yet]]` the app leaves where a fact is empty.

import { claimOutreach, definitiveRefusal } from '../_shared/outreach_guard.ts';
import { meetingForMessage } from '../_shared/meeting_message.ts';
import { meetingWhen } from '../_shared/meeting_time.ts';
import { replyMessageId, replySubject } from '../_shared/emailReply.ts';
import { insertEmailNote } from '../_shared/email_note.ts';
import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { CHARITYTOOLING_FOOTER_HTML } from '../_shared/footer.ts';
import { charitySender } from '../_shared/sender.ts';
import { requireCharityMember, serviceClient, userClient } from '../_shared/supabase.ts';
import { unfilledFields } from '../_shared/unfilled_fields.ts';

interface Body {
  customer_id: string;
  charity_id: string;
  subject: string;
  reply_to_message_id?: string;
  reply_subject?: string;
  body_html: string;
  template_id?: string;
  contact_id?: string;
  material_ids?: string[];
  meeting_id?: string;
  meeting_start?: string;
  meeting_minutes?: number;
  meeting_recipient?: string;
}

// One email carries at most this much in files, before encoding.
const MAX_ATTACH_BYTES = 15 * 1024 * 1024;
const MAX_MATERIALS = 10;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

// A link as it reads inside the HTML body, where `&` is written `&amp;`.
function asInHtml(url: string): string {
  return url.replace(/&/g, '&amp;');
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const body = (await req.json()) as Partial<Body>;
    // A reply has its own subject field so an older deployment cannot silently
    // send it as a new conversation. Never take header values from the caller.
    const replying = 'reply_to_message_id' in body || 'reply_subject' in body;
    const unavailable = () => json({ error: 'reply-unavailable' }, { status: 409 }, origin);
    if (replying && (
      'subject' in body || !body.contact_id || typeof body.reply_subject !== 'string' || !body.reply_subject ||
      typeof body.reply_to_message_id !== 'string' ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.reply_to_message_id)
    )) return unavailable();
    const subject = replying ? body.reply_subject : body.subject;
    if (!body.customer_id || !body.charity_id || typeof subject !== 'string' || !subject || !body.body_html) {
      return json({ error: 'missing-fields' }, { status: 400 }, origin);
    }
    const unfilled = unfilledFields(subject, body.body_html);
    if (unfilled.length > 0) {
      return json({ error: 'unfilled-field', fields: unfilled }, { status: 400 }, origin);
    }

    const supabase = userClient(req);
    const caller = await requireCharityMember(supabase, body.charity_id);

    const { data: charity, error: chErr } = await supabase
      .from('charities')
      .select('id, name, resend_from_email, resend_from_name')
      .eq('id', body.charity_id)
      .maybeSingle();
    if (chErr) return json({ error: chErr.message }, { status: 500 }, origin);
    if (!charity) return json({ error: 'charity-not-found' }, { status: 404 }, origin);

    const { data: customer, error: cuErr } = await supabase
      .from('customers')
      .select('id, display_name')
      .eq('id', body.customer_id)
      .eq('charity_id', body.charity_id)
      .maybeSingle();
    if (cuErr) return json({ error: cuErr.message }, { status: 500 }, origin);
    if (!customer) return json({ error: 'customer-not-found' }, { status: 404 }, origin);

    // Resolve the recipient: prefer the explicitly-passed contact_id, fall
    // back to the customer's primary contact. Either way the contact must
    // belong to the same customer (avoids leaking emails across rows).
    let contact: { id: string; email: string | null } | null = null;
    if (body.contact_id) {
      const r = await supabase
        .from('customer_contacts')
        .select('id, email')
        .eq('id', body.contact_id)
        .eq('customer_id', body.customer_id)
        .maybeSingle();
      if (r.error) return json({ error: r.error.message }, { status: 500 }, origin);
      contact = r.data;
    } else {
      const r = await supabase
        .from('customer_contacts')
        .select('id, email')
        .eq('customer_id', body.customer_id)
        .eq('is_primary', true)
        .maybeSingle();
      if (r.error) return json({ error: r.error.message }, { status: 500 }, origin);
      contact = r.data;
    }
    if (!contact?.email) {
      if (replying) return unavailable();
      return json({ error: 'customer-missing-email' }, { status: 400 }, origin);
    }
    const toEmail = contact.email;
    let headers: { 'In-Reply-To': string; References: string } | undefined;
    if (replying) {
      // Read the saved message and its current person in one query as the
      // caller. A removed conversation or changed recipient stops the send.
      const { data: parent, error } = await supabase
        .from('sponsor_mail_messages')
        .select('subject, from_email, rfc_message_id, thread:sponsor_mail_threads!inner(contact_id)')
        .eq('id', body.reply_to_message_id)
        .eq('charity_id', body.charity_id)
        .eq('customer_id', body.customer_id)
        .eq('direction', 'in')
        .eq('from_sponsor', true)
        .eq('thread.charity_id', body.charity_id)
        .eq('thread.customer_id', body.customer_id)
        .eq('thread.contact_id', contact.id)
        .maybeSingle();
      const messageId = replyMessageId(parent?.rfc_message_id);
      if (error || !parent || !messageId || replySubject(parent.subject) !== subject ||
        !parent.from_email || parent.from_email.trim().toLowerCase() !== toEmail.trim().toLowerCase()) {
        return unavailable();
      }
      headers = { 'In-Reply-To': messageId, References: messageId };
    }

    // A meeting belongs to this sender and guest. Name the time from the
    // confirmed row, never from free text in the message.
    let meetingNote = '';
    if (body.meeting_id) {
      const meeting = await meetingForMessage(serviceClient(), body, {
        charity: body.charity_id, sponsor: body.customer_id, contact: contact.id,
        rep: caller.id, channel: 'email', recipient: toEmail, message: body.body_html,
      });
      if (!meeting) {
        return json({ error: 'meeting-changed' }, { status: 409 }, origin);
      }
      meetingNote = '\nGoogle Meet scheduled for ' + meetingWhen(meeting.starts_at, meeting.time_zone);
    }

    // An empty sender name counts as not set (card #17's tenth fault).
    const { from } = charitySender(charity);

    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (!resendKey) return json({ error: 'resend-not-configured' }, { status: 500 }, origin);

    // Library materials. Read as the caller, so only this charity's own
    // library can be reached. Nothing is sent unless every file was read.
    const attachments: { filename: string; content: string }[] = [];
    const materialNames: string[] = [];
    const materialIds = Array.isArray(body.material_ids)
      ? [...new Set(body.material_ids.filter((x): x is string => typeof x === 'string'))]
      : [];
    if (materialIds.length > MAX_MATERIALS) {
      return json({ error: 'too-many-materials' }, { status: 400 }, origin);
    }
    if (materialIds.length > 0) {
      const { data: mats, error: mErr } = await supabase
        .from('materials')
        .select('id, title, kind, url, storage_path, file_name, size_bytes')
        .eq('charity_id', body.charity_id)
        .in('id', materialIds);
      if (mErr) return json({ error: 'material-unavailable', detail: mErr.message }, { status: 500 }, origin);
      // An id that is not in this charity's library, or one removed since
      // the composer was opened.
      if ((mats ?? []).length < materialIds.length) {
        return json({ error: 'material-unavailable' }, { status: 400 }, origin);
      }
      const files = (mats ?? []).filter((m) => m.kind === 'file');
      const declared = files.reduce((sum, m) => sum + Number(m.size_bytes ?? 0), 0);
      if (declared > MAX_ATTACH_BYTES) return json({ error: 'attachments-too-large' }, { status: 400 }, origin);
      let read = 0;
      for (const m of files) {
        const dl = await supabase.storage.from('materials').download(m.storage_path);
        if (dl.error || !dl.data) return json({ error: 'material-unavailable' }, { status: 500 }, origin);
        const bytes = new Uint8Array(await dl.data.arrayBuffer());
        read += bytes.length;
        if (read > MAX_ATTACH_BYTES) return json({ error: 'attachments-too-large' }, { status: 400 }, origin);
        attachments.push({ filename: m.file_name ?? 'file', content: toBase64(bytes) });
        materialNames.push(`${m.title} (attached)`);
      }
      for (const m of (mats ?? []).filter((x) => x.kind === 'link')) {
        if (m.url && body.body_html.includes(asInHtml(m.url))) materialNames.push(`${m.title} (link)`);
      }
    }

    const claim = body.meeting_id ? null : await claimOutreach(charity.id, {
      channel: 'email', recipient: toEmail, subject, html: body.body_html, attachments,
    }, origin);
    if (claim instanceof Response) return claim;

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: toEmail,
        subject,
        headers,
        html: body.body_html + CHARITYTOOLING_FOOTER_HTML,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
    });
    const payload = await r.json();

    if (!r.ok) {
      if (definitiveRefusal(r.status)) await claim?.release();
      return json({ error: 'resend-failed', detail: payload }, { status: 502 }, origin);
    }

    await supabase.from('email_log').insert({
      charity_id: body.charity_id,
      customer_id: body.customer_id,
      template_id: body.template_id ?? null,
      subject,
      body_html: body.body_html,
      to_email: toEmail,
      resend_id: payload.id ?? null,
      status: 'sent',
      sent_by: caller.id,
    });

    await insertEmailNote(supabase, {
      charity_id: body.charity_id,
      customer_id: body.customer_id,
      contact_id: contact.id,
      body:
        materialNames.length > 0
          ? `Email sent: ${subject}${meetingNote}\nMaterials: ${materialNames.join(', ')}`
          : `Email sent: ${subject}${meetingNote}`,
      created_by: caller.id,
    });

    await supabase
      .from('customers')
      .update({ last_contacted_at: new Date().toISOString() })
      .eq('id', body.customer_id);

    return json({ ok: true, resend_id: payload.id ?? null, attached: attachments.length }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
