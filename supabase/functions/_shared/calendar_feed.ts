// A rep's open follow-ups as an iCalendar file (card #4, question 7). Pure: no
// database, no Deno APIs, so what a phone's calendar is sent can be read and
// checked on its own (`node scripts/calendar-feed-check.mjs`).
//
// What goes in is deliberately little, because anyone holding the address can
// read it: the day (and the time, when there is one), the person's name, the
// sponsor's name, the reason, and a link back to the sponsor's page. No phone
// number, no email address, no job title, no notes.

export interface FeedFollowUp {
  id: string;
  // 'YYYY-MM-DD'.
  due_date: string;
  // 'HH:MM' or 'HH:MM:SS' in the charity's time zone. Null, or missing on a
  // database from before follow-ups had a time, means the whole day.
  due_time?: string | null;
  reason: string | null;
  customer_id: string;
  // Already as text. Either can be missing.
  person: string | null;
  sponsor: string | null;
}

export interface FeedOptions {
  charityName: string;
  // IANA name, `charities.default_tz`. A follow-up's time is read in it.
  tz: string;
  // When the file is made. Stamped on every event.
  now: Date;
  // Where the app lives, no trailing slash.
  appBase: string;
  rows: FeedFollowUp[];
}

// How long a follow-up with a time takes up on the calendar.
const TIMED_MINUTES = 30;

// The secret part of a feed's address: 64 characters, 0-9 and a-f.
const TOKEN_RE = /^[0-9a-f]{64}$/;

// The secret from an address, or null when the address carries none of the
// right shape. Two spellings are read: `.../calendar-feed/<secret>.ics`,
// which is what Settings hands out, and `...?t=<secret>`.
export function tokenFromUrl(url: URL): string | null {
  const fromQuery = url.searchParams.get('t');
  if (fromQuery !== null) return TOKEN_RE.test(fromQuery) ? fromQuery : null;
  const last = url.pathname.split('/').filter(Boolean).pop() ?? '';
  const bare = last.replace(/\.ics$/i, '');
  return TOKEN_RE.test(bare) ? bare : null;
}

// The whole file for one rep in one charity.
export function buildCalendar(o: FeedOptions): string {
  const stamp = utcStamp(o.now);
  const lines = [
    ...head(`Follow-ups, ${o.charityName}`, 'Your open follow-ups in CharityTooling. A change in the app shows here when this calendar next refreshes.'),
  ];
  const sorted = [...o.rows].sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0));
  for (const r of sorted) {
    const when = eventTimes(r, o.tz);
    if (!when) continue; // a date the database should never hold
    const link = `${o.appBase}/#/contact/${r.customer_id}`;
    const who = [clean(r.person), clean(r.sponsor)].filter(Boolean).join(' at ') || 'a sponsor';
    const reason = clean(r.reason);
    lines.push(
      'BEGIN:VEVENT',
      // The same follow-up always carries the same id, so one that is moved
      // to another day moves on the phone too instead of appearing twice.
      `UID:follow-up-${r.id}@charitytooling.com`,
      `DTSTAMP:${stamp}`,
      ...when,
      `SUMMARY:${text(`Follow up: ${who}`)}`,
      `DESCRIPTION:${text(`${reason ? `${reason}\n\n` : ''}Open in CharityTooling: ${link}`)}`,
      `URL:${link}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// What an address answers with when it is not, or no longer, anybody's feed:
// replaced, turned off, or its owner no longer works at the charity. A
// calendar with nothing in it, so a phone still subscribed to the address
// drops the follow-ups it was holding.
export function emptyCalendar(): string {
  const lines = [
    ...head('CharityTooling follow-ups (switched off)', 'This calendar address is switched off. Settings in CharityTooling has the one in use.'),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

function head(name: string, description: string): string[] {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CharityTooling//Follow-ups//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `NAME:${text(name)}`,
    `X-WR-CALNAME:${text(name)}`,
    `DESCRIPTION:${text(description)}`,
    `X-WR-CALDESC:${text(description)}`,
    // A hint, which a calendar is free to ignore. Apple's asks how often to
    // refresh when the rep subscribes; Google's refreshes when it likes.
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
}

// The DTSTART and DTEND lines, or null when the date cannot be read.
function eventTimes(r: FeedFollowUp, tz: string): string[] | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.due_date);
  if (!d) return null;
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const t = r.due_time ? /^(\d{2}):(\d{2})/.exec(r.due_time) : null;

  if (!t) {
    // The whole day. The end of an all-day event is the day after. It does
    // not mark the rep as busy.
    const next = new Date(Date.UTC(y, m - 1, day + 1));
    return [
      `DTSTART;VALUE=DATE:${d[1]}${d[2]}${d[3]}`,
      `DTEND;VALUE=DATE:${ymdCompact(next)}`,
      'TRANSP:TRANSPARENT',
    ];
  }

  const [hh, mm] = [Number(t[1]), Number(t[2])];
  const start = zonedToUtc(y, m, day, hh, mm, tz);
  if (!start) {
    // A time zone this runtime does not know. Sent as a "floating" time: the
    // same clock time wherever the phone is.
    const wall = new Date(Date.UTC(y, m - 1, day, hh, mm));
    const end = new Date(wall.getTime() + TIMED_MINUTES * 60_000);
    return [`DTSTART:${utcStamp(wall).slice(0, -1)}`, `DTEND:${utcStamp(end).slice(0, -1)}`];
  }
  const end = new Date(start.getTime() + TIMED_MINUTES * 60_000);
  return [`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`];
}

// The instant at which clocks in `tz` read the given date and time. Null when
// the zone's name is not one the runtime knows.
export function zonedToUtc(y: number, m: number, d: number, hh: number, mm: number, tz: string): Date | null {
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  try {
    // Two passes: the zone's offset at the first guess, then at the corrected
    // instant, which settles a time on the day the clocks change.
    const first = wall - offsetAt(wall, tz);
    return new Date(wall - offsetAt(first, tz));
  } catch {
    return null;
  }
}

// How far ahead of UTC the zone's clocks are at an instant, in milliseconds.
function offsetAt(ms: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(dtf.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

const two = (n: number) => String(n).padStart(2, '0');

function ymdCompact(d: Date): string {
  return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}`;
}

// 'YYYYMMDDTHHMMSSZ'.
function utcStamp(d: Date): string {
  return `${ymdCompact(d)}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`;
}

// Trimmed, with the characters a calendar file cannot carry taken out. Line
// breaks and tabs are kept.
function clean(s: string | null | undefined): string {
  // deno-lint-ignore no-control-regex
  return (s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

// A text value as the format wants it written.
function text(s: string): string {
  return clean(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

// No line longer than 75 bytes: a longer one continues on the next line after
// a space. A character of more than one byte is never cut in half.
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    // A continuation line starts with a space, which counts toward its 75.
    if (bytes + n > 75) {
      out.push(cur);
      cur = ' ';
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}
