// send-email
//
// Body: {
//   customer_id: string,
//   charity_id: string,
//   subject: string,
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
// Refuses with `locked-elsewhere` when the caller holds an open approach at
// this sponsor for another charity (to-do card #6): the note this writes
// would be refused by the database, so the email must not go either.
//
// Refuses with `unfilled-field` when the subject or body still holds a
// fill-in field that was never filled (to-do card #8): `{{charity.ein}}`, or
// the `[[EIN: not filled in yet]]` the app leaves where a fact is empty.

import { insertEmailNote } from '../_shared/email_note.ts';
import { handleOptions, json } from '../_shared/cors.ts';
import { CHARITYTOOLING_FOOTER_HTML } from '../_shared/footer.ts';
import { requireCharityMember, userClient } from '../_shared/supabase.ts';
import { unfilledFields } from '../_shared/unfilled_fields.ts';

interface Body {
  customer_id: string;
  charity_id: string;
  subject: string;
  body_html: string;
  template_id?: string;
  contact_id?: string;
  material_ids?: string[];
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
    if (!body.customer_id || !body.charity_id || !body.subject || !body.body_html) {
      return json({ error: 'missing-fields' }, { status: 400 }, origin);
    }
    const unfilled = unfilledFields(body.subject, body.body_html);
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
      .select('id, display_name, ein')
      .eq('id', body.customer_id)
      .eq('charity_id', body.charity_id)
      .maybeSingle();
    if (cuErr) return json({ error: cuErr.message }, { status: 500 }, origin);
    if (!customer) return json({ error: 'customer-not-found' }, { status: 404 }, origin);

    // Locked in (card #6). If the check itself fails the email goes: only a
    // lock that was found refuses it, the same as a note.
    const einDigits = String(customer.ein ?? '').replace(/\D/g, '');
    if (einDigits) {
      const sig = await supabase.rpc('approach_signals', { p_charity: body.charity_id, p_eins: [einDigits] });
      const mine = !sig.error && Array.isArray(sig.data) ? sig.data.find((r) => r?.mine_charity_id) : null;
      if (mine) {
        return json(
          { error: 'locked-elsewhere', charity_name: mine.mine_charity_name ?? null },
          { status: 409 },
          origin,
        );
      }
    }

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
      return json({ error: 'customer-missing-email' }, { status: 400 }, origin);
    }
    const toEmail = contact.email;

    const fromAddr = charity.resend_from_email ?? Deno.env.get('RESEND_DEFAULT_FROM') ?? 'no-reply@charitytooling.com';
    const fromName = charity.resend_from_name ?? charity.name;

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

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: `${fromName} <${fromAddr}>`,
        to: toEmail,
        subject: body.subject,
        html: body.body_html + CHARITYTOOLING_FOOTER_HTML,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
    });
    const payload = await r.json();

    if (!r.ok) {
      return json({ error: 'resend-failed', detail: payload }, { status: 502 }, origin);
    }

    await supabase.from('email_log').insert({
      charity_id: body.charity_id,
      customer_id: body.customer_id,
      template_id: body.template_id ?? null,
      subject: body.subject,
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
          ? `Email sent: ${body.subject}\nMaterials: ${materialNames.join(', ')}`
          : `Email sent: ${body.subject}`,
      created_by: caller.id,
    });

    await supabase
      .from('customers')
      .update({ last_contacted_at: new Date().toISOString() })
      .eq('id', body.customer_id);

    return json({ ok: true, resend_id: payload.id ?? null, attached: attachments.length }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return err;
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
