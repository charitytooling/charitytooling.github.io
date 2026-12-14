import { serviceClient, userClient } from '../_shared/supabase.ts';
import { calendarApi, eventsPath } from '../_shared/google_calendar.ts';
import { cleanAddress, GoogleRefusal } from '../_shared/sponsor_mail.ts';
import { meetingStart, durations } from '../_shared/meeting_time.ts';

type Client = ReturnType<typeof userClient>;
type Meeting = {
  id: string; charity_id: string; customer_id: string; contact_id: string | null;
  rep_id: string; calendar_owner: string; event_id: string; guest_email: string | null;
  channel: 'email' | 'text'; starts_at: string; time_zone: string; minutes: number; meet_url: string | null;
};
type CalendarEvent = {
  id: string; status?: string; hangoutLink?: string;
  conferenceData?: { createRequest?: { status?: { statusCode?: string } }; entryPoints?: { entryPointType: string; uri: string }[] };
  extendedProperties?: { private?: { charityMeeting?: string } };
};

const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const fail = (word: string, status = 400): never => { throw new Response(word, { status }); };
const fields = 'id,status,hangoutLink,conferenceData,extendedProperties';
function result(m: Meeting) {
  const { id, charity_id, customer_id, contact_id, rep_id, channel, starts_at, time_zone, minutes, meet_url } = m;
  return { ok: true, meeting: { id, charity_id, customer_id, contact_id, rep_id, channel, starts_at, time_zone, minutes, meet_url } };
}
function times(start: string, minutes: number, timeZone: string) {
  return {
    start: { dateTime: start, timeZone },
    end: { dateTime: new Date(Date.parse(start) + minutes * 60000).toISOString(), timeZone },
  };
}

// The calendar, guest, sponsor and time zone are resolved on the server.
// The rep supplies a stable request id, never Google's event id.
export async function schedule(
  db: Client, rep: string, address: string, token: string, body: Record<string, unknown>,
) {
  const { action, charity_id: charity, meeting_id: id, customer_id: customer, contact_id: contact, channel } = body;
  if (!uuid(charity) || !uuid(id)) return fail('invalid-meeting');
  const member = await db.from('charity_members').select('deactivated_at')
    .eq('user_id', rep).eq('charity_id', charity).maybeSingle();
  if (member.error || !member.data || member.data.deactivated_at) return fail('forbidden', 403);
  const service = serviceClient();
  const own = () => service.from('meetings').select('*').eq('id', id)
    .eq('rep_id', rep).eq('charity_id', charity).eq('calendar_owner', address).maybeSingle();
  const found = await own();
  if (found.error) return fail('not-ready', 503);
  let row: Meeting | null = found.data;
  if (!row && (action !== 'make' || body.recover_only === true)) return fail('meeting-not-found', 404);

  const base = eventsPath(address);
  const eventPath = (m: Meeting) => base + '/' + m.event_id;
  const updates = (m: Meeting) => m.channel === 'email' ? 'all' : 'none';
  async function remove(m: Meeting) {
    try {
      await calendarApi(token, eventPath(m) + '?sendUpdates=' + updates(m), { method: 'DELETE' });
    } catch (e) {
      if (!(e instanceof GoogleRefusal && e.kind === 'not-found')) throw e;
    }
    const removed = await service.from('meetings').delete().eq('id', m.id).eq('rep_id', rep).eq('event_id', m.event_id);
    if (removed.error) fail('retry-cancel', 503);
    return { ok: true };
  }
  if (row && action === 'cancel') {
    // A pending request might not have a confirmed start yet. For a confirmed
    // event check the time shown in the confirmation before deleting.
    if (body.previous !== undefined &&
        (Date.parse(String(body.previous)) !== Date.parse(row.starts_at) || body.previous_minutes !== row.minutes)) {
      return fail('changed', 409);
    }
    return remove(row);
  }

  const org = await db.from('charities').select('name,default_tz').eq('id', charity).maybeSingle();
  if (org.error || !org.data) return fail('forbidden', 403);
  const zone = row?.time_zone ?? org.data.default_tz;
  const minutes = Number(body.minutes);
  const start = meetingStart(String(body.day), String(body.time), zone);
  if (!start || !durations.includes(minutes)) return fail('invalid-time');

  if (row && action === 'move') {
    if (!row.meet_url || Date.parse(start) <= Date.now()) return fail('invalid-time');
    if (Date.parse(row.starts_at) === Date.parse(start) && row.minutes === minutes) return result(row);
    if (Date.parse(String(body.previous)) !== Date.parse(row.starts_at) || body.previous_minutes !== row.minutes) return fail('changed', 409);
    const patch = (when: string, length: number) =>
      calendarApi(token, eventPath(row!) + '?sendUpdates=' + updates(row!) + '&fields=id', {
        method: 'PATCH', body: times(when, length, zone),
      });
    await patch(start, minutes);
    const saved = await service.from('meetings').update({ starts_at: start, minutes })
      .eq('id', id).eq('rep_id', rep).eq('starts_at', row.starts_at).eq('minutes', row.minutes).select('*').maybeSingle();
    if (!saved.data || saved.error) {
      // A response can be lost after commit. Reconcile with the row that won.
      const latest = await own();
      if (latest.error || !latest.data) return fail('check-calendar', 503);
      if (Date.parse(latest.data.starts_at) !== Date.parse(start) || latest.data.minutes !== minutes) {
        await patch(latest.data.starts_at, latest.data.minutes).catch(() => fail('check-calendar', 503));
        return fail('changed', 409);
      }
      return result(latest.data);
    }
    return result(saved.data);
  }

  if (action !== 'make' || !uuid(customer) || (channel !== 'email' && channel !== 'text') ||
      (contact != null && !uuid(contact))) return fail('invalid-meeting');
  const sponsor = await db.from('customers').select('id,display_name,archived_at')
    .eq('id', customer).eq('charity_id', charity).maybeSingle();
  if (sponsor.error || !sponsor.data || sponsor.data.archived_at) return fail('sponsor-unavailable');
  const person = contact ? (await db.from('customer_contacts').select('first_name,last_name,email')
    .eq('id', contact).eq('customer_id', customer).eq('charity_id', charity).maybeSingle()).data : null;
  if (contact && !person) return fail('contact-unavailable');
  const guest = channel === 'email' ? cleanAddress(person?.email) : null;
  if (channel === 'email' && (!guest || guest !== cleanAddress(body.guest_email))) return fail('contact-changed');
  if (channel === 'text' && body.guest_email) return fail('no-email-for-text');
  if (!row) {
    if (Date.parse(start) <= Date.now()) return fail('invalid-time');
    const saved = await service.from('meetings').insert({
      id, customer_id: customer, charity_id: charity, contact_id: contact ?? null,
      rep_id: rep, calendar_owner: address, channel, guest_email: guest,
      starts_at: start, minutes, time_zone: zone,
    }).select('*').maybeSingle();
    if (saved.error || !saved.data) return fail('retry-meeting', 409);
    row = saved.data as Meeting;
  }
  if (row.customer_id !== customer || row.contact_id !== (contact ?? null) || row.channel !== channel ||
      row.guest_email !== guest || Date.parse(row.starts_at) !== Date.parse(start) || row.minutes !== minutes) {
    return fail('changed', 409);
  }
  if (row.meet_url) return result(row);

  const name = [person?.first_name, person?.last_name].filter(Boolean).join(' ') || sponsor.data.display_name || 'sponsor';
  const read = () => calendarApi<CalendarEvent>(token, eventPath(row!) + '?fields=' + fields);
  let event: CalendarEvent;
  try {
    event = await calendarApi<CalendarEvent>(token, base + '?conferenceDataVersion=1&sendUpdates=' + updates(row) + '&fields=' + fields, {
      method: 'POST',
      body: {
        id: row.event_id, summary: 'Call with ' + name + ' about ' + org.data.name,
        ...times(start, minutes, zone),
        extendedProperties: { private: { charityMeeting: id } },
        conferenceData: { createRequest: { requestId: row.event_id, conferenceSolutionKey: { type: 'hangoutsMeet' } } },
        ...(guest ? { attendees: [{ email: guest }] } : {}),
      },
    });
  } catch (err) {
    // Retry of a lost response. Do not insert a second event or email a second invitation.
    if (err instanceof GoogleRefusal && err.status === 409) event = await read();
    else if (err instanceof GoogleRefusal && [400, 401, 403, 404].includes(err.status)) {
      await service.from('meetings').delete().eq('id', id).eq('rep_id', rep).is('meet_url', null);
      return fail('google-refused', 422);
    } else return fail('retry-meeting', 503);
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    if (event.id !== row.event_id || event.extendedProperties?.private?.charityMeeting !== id) return fail('check-calendar', 409);
    const link = event.hangoutLink ?? event.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri;
    if (link && /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link) && event.status !== 'cancelled') {
      const saved = await service.from('meetings').update({ meet_url: link })
        .eq('id', id).eq('rep_id', rep).eq('event_id', row.event_id).select('*').maybeSingle();
      if (saved.error || !saved.data) return fail('retry-meeting', 503);
      return result(saved.data);
    }
    if (event.conferenceData?.createRequest?.status?.statusCode === 'failure' || event.status === 'cancelled') {
      await remove(row);
      return fail('conference-failed', 422);
    }
    if (attempt < 4) {
      await new Promise((done) => setTimeout(done, 350 * (attempt + 1)));
      event = await read();
    }
  }
  // Leave the reservation in place. The rep may retry or cancel, including
  // when Google is still preparing the conference after this request ends.
  return fail('retry-meeting', 503);
}
