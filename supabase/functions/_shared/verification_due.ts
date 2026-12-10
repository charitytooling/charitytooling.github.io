// The verification line in the activity digest (to-do card #16, step 3).
//
// Card #16 keeps a record of each charity's check against the 95% standard
// (public.charity_verifications). This turns that record into the few lines a
// super admin needs to read: which charities have a check due, overdue, under
// the line, or not made at all.
//
// The rule is the app's own, `verificationStatus` in src/lib/verification.ts:
// a sandbox charity is never due; then never checked, below 95%, overdue, and
// due within DUE_SOON_DAYS. A charity whose latest check passed and is not
// due soon gets no line. It flags and does not lock: nothing here, and
// nothing that reads this, turns a charity's access off.
//
// Nothing in this file reads a database or the clock, so it can be tried
// without either.

export const DUE_SOON_DAYS = 30;

export interface CheckRow {
  charity_id: string;
  checked_on: string; // YYYY-MM-DD
  created_at: string;
  next_due_on: string; // YYYY-MM-DD
  meets_standard: boolean;
}

export interface CharityForCheck {
  id: string;
  name: string;
  is_sandbox?: boolean | null;
}

export interface DueLine {
  name: string;
  kind: 'below' | 'overdue' | 'due' | 'never';
  text: string;
}

function daysBetween(fromYmd: string, toYmd: string): number {
  return Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86_400_000);
}

function dayText(ymd: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium' }).format(
    new Date(`${ymd}T00:00:00Z`),
  );
}

// The lines, worst first: below 95%, overdue (longest first), due (soonest
// first), never checked; by name within each.
export function verificationDueLines(
  charities: CharityForCheck[],
  checks: CheckRow[],
  todayYmd: string,
): DueLine[] {
  // The latest check of each charity: the latest day, and of two made the
  // same day, the one written last.
  const latest = new Map<string, CheckRow>();
  for (const r of checks) {
    const best = latest.get(r.charity_id);
    if (
      !best ||
      r.checked_on > best.checked_on ||
      (r.checked_on === best.checked_on && r.created_at > best.created_at)
    ) {
      latest.set(r.charity_id, r);
    }
  }

  const ranked: { line: DueLine; rank: number; days: number }[] = [];
  for (const c of charities) {
    if (c.is_sandbox === true) continue;
    const row = latest.get(c.id);
    if (!row) {
      ranked.push({ rank: 3, days: 0, line: { name: c.name, kind: 'never', text: 'never checked' } });
      continue;
    }
    if (!row.meets_standard) {
      ranked.push({
        rank: 0,
        days: 0,
        line: { name: c.name, kind: 'below', text: `the latest check, on ${dayText(row.checked_on)}, came out below 95%` },
      });
      continue;
    }
    const days = daysBetween(todayYmd, row.next_due_on);
    if (days < 0) {
      ranked.push({
        rank: 1,
        days,
        line: { name: c.name, kind: 'overdue', text: `check overdue since ${dayText(row.next_due_on)}` },
      });
    } else if (days <= DUE_SOON_DAYS) {
      const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `on ${dayText(row.next_due_on)}`;
      ranked.push({ rank: 2, days, line: { name: c.name, kind: 'due', text: `check due ${when}` } });
    }
  }
  ranked.sort((a, b) => a.rank - b.rank || a.days - b.days || a.line.name.localeCompare(b.line.name));
  return ranked.map((r) => r.line);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// The block that goes under the digest's tables. Empty when there is nothing
// to say, so a digest with no check due reads as it always has.
export function renderVerificationDueHtml(lines: DueLine[]): string {
  if (lines.length === 0) return '';
  const items = lines
    .map((l) => {
      const colour = l.kind === 'below' || l.kind === 'overdue' ? '#b91c1c' : '#b45309';
      return `<li style="margin:0 0 4px"><strong>${escapeHtml(l.name)}</strong>: <span style="color:${colour}">${escapeHtml(l.text)}</span></li>`;
    })
    .join('');
  return `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;max-width:640px;margin:0 auto">
    <h3 style="margin:24px 0 8px;font-size:15px">Verification</h3>
    <ul style="margin:0;padding:0 0 0 18px;font-size:14px;line-height:1.4">${items}</ul>
    <p style="margin:8px 0 0;font-size:12px;color:#94a3b8">The check against the 95% standard is recorded on each charity's page, under Admin. This list flags; it turns no one's access off.</p>
  </div>`;
}
