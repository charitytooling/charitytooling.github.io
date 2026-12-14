// Both the form and the function use the charity's clock. A spring-forward
// gap or a repeated autumn hour is a choice for the rep, never a silent shift.
export const durations = [15, 30, 45, 60, 90, 120];

export function localParts(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value;
  return { day: [value('year'), value('month'), value('day')].join('-'), time: value('hour') + ':' + value('minute') };
}

export function meetingStart(day: string, time: string, zone: string): string | null {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const wall = Date.parse(day + 'T' + time + ':00Z');
  if (!Number.isFinite(wall)) return null;
  const matches = new Set<string>();
  // Sample either side of any clock change, then round-trip each candidate.
  for (const test of [wall - 86400000, wall + 86400000]) {
    const p = localParts(new Date(test), zone);
    const delta = Date.parse(p.day + 'T' + p.time + ':00Z') - test;
    const candidate = new Date(wall - delta);
    const check = localParts(candidate, zone);
    if (check.day === day && check.time === time) matches.add(candidate.toISOString());
  }
  return matches.size === 1 ? [...matches][0] : null;
}

// Intervals are half-open. Back-to-back calls are fine.
export function meetingOverlap(start: string, minutes: number, other: { starts_at: string; minutes: number }) {
  const a = Date.parse(start);
  const b = Date.parse(other.starts_at);
  return a < b + other.minutes * 60000 && b < a + minutes * 60000;
}

export function meetingWhen(start: string, zone: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZoneName: 'short', timeZone: zone,
  }).format(new Date(start));
}
