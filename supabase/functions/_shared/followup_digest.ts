// The morning follow-up reminder, one per rep (card #4, step 5). Pure: no
// database, no push, no Deno APIs, so the wording can be read and checked on
// its own.

export interface DueFollowUp {
  // 'YYYY-MM-DD'. Every row passed in is open and due today or earlier.
  due_date: string;
  // The rep it belongs to; null when it belongs to nobody.
  assigned_to: string | null;
  // The person to follow up with and their sponsor, already as text. Either
  // can be missing.
  person: string | null;
  sponsor: string | null;
}

export interface DigestText {
  title: string;
  body: string;
}

const plural = (n: number) => `${n} follow-up${n === 1 ? '' : 's'}`;

// What one rep is told at 8am, or null when there is nothing to tell them.
//
// The count is the rep's own: what is due today and what is overdue, said
// apart. The body names the first one, oldest first, so the push is useful
// without opening the app. A follow-up that belongs to nobody is mentioned
// to everyone, since nobody else will be told about it.
export function followUpDigestFor(
  userId: string,
  rows: DueFollowUp[],
  todayYmd: string,
  charityName: string,
): DigestText | null {
  const mine = rows
    .filter((r) => r.assigned_to === userId)
    .sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0));
  const orphans = rows.filter((r) => r.assigned_to === null).length;
  if (mine.length === 0 && orphans === 0) return null;

  const today = mine.filter((r) => r.due_date === todayYmd).length;
  const overdue = mine.length - today;

  if (mine.length === 0) {
    return {
      title: `${plural(orphans)} due, ${orphans === 1 ? 'belonging' : 'all belonging'} to nobody`,
      body: `${charityName}: open Calendar, Everyone, to take ${orphans === 1 ? 'it' : 'one'}.`,
    };
  }

  const title =
    today > 0 && overdue > 0
      ? `${plural(today)} due today, ${overdue} overdue`
      : today > 0
        ? `${plural(today)} due today`
        : `${plural(overdue)} overdue`;

  const first = mine[0];
  const who = [first.person, first.sponsor].filter(Boolean).join(' at ');
  const parts = [who ? `First: ${who}.` : `${charityName}: tap to start your day.`];
  if (orphans > 0) parts.push(`${orphans} more belong${orphans === 1 ? 's' : ''} to nobody.`);
  return { title, body: parts.join(' ') };
}

// Before follow-ups had owners: one count for the whole charity, sent to
// every member who asked for it. Still used when the database has no
// assigned_to column.
export function charityWideDigest(count: number, charityName: string): DigestText {
  return {
    title: `${plural(count)} due today`,
    body: `${charityName}: tap to start your day.`,
  };
}
