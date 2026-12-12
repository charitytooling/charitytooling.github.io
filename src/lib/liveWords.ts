// Live words (card #7): what is said on a call, as Twilio hears it while the
// call is going on. The phone-webhook function keeps one row for each
// finished phrase (the phone_live_words migration); the call screen reads
// them and shows them under whoever said them.
//
// They are for reading along. The record is the transcript in History, which
// is written from the recording after the call; when it is filed the rows
// are deleted. They stay only where no transcript came.

// A phrase as a member reads it.
export type LiveWord = {
  id: number;
  call_id: string;
  seq: number;
  side: 'rep' | 'other';
  words: string;
  said_at: string;
};

export const LIVE_WORD_COLUMNS = 'id, call_id, seq, side, words, said_at';

// What one side said before the other spoke.
export type LiveTurn = { key: number; who: 'rep' | 'other'; text: string };

// The rows as they came back, with anything that is not a phrase left out.
export function tidyLiveWords(rows: unknown): LiveWord[] {
  if (!Array.isArray(rows)) return [];
  const out: LiveWord[] = [];
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    const x = r as Record<string, unknown>;
    const id = typeof x.id === 'string' ? Number(x.id) : x.id;
    if (typeof id !== 'number' || !Number.isFinite(id)) continue;
    if (x.side !== 'rep' && x.side !== 'other') continue;
    if (typeof x.words !== 'string' || !x.words.trim()) continue;
    out.push({
      id,
      call_id: typeof x.call_id === 'string' ? x.call_id : '',
      seq: typeof x.seq === 'number' ? x.seq : 0,
      side: x.side,
      words: x.words.trim(),
      said_at: typeof x.said_at === 'string' ? x.said_at : '',
    });
  }
  return out;
}

// The phrases the screen has, with the ones just read added: each once, in
// the order they were kept. Nothing new gives back the list it was handed, so
// a screen that asks every second does not draw again for nothing.
export function mergeLiveWords(have: LiveWord[], more: LiveWord[]): LiveWord[] {
  const seen = new Set(have.map((w) => w.id));
  const fresh = more.filter((w) => !seen.has(w.id) && (seen.add(w.id), true));
  if (fresh.length === 0) return have;
  return [...have, ...fresh].sort((a, b) => a.id - b.id);
}

// The last phrase the screen has, to ask for the ones after it.
export function lastLiveId(rows: LiveWord[]): number {
  let last = 0;
  for (const w of rows) if (w.id > last) last = w.id;
  return last;
}

// The phrases as turns, in the order they were said: Twilio's own time for
// each, and the order they arrived in where two share a time or have none.
// Phrases one side says in a row are one turn.
export function liveTurns(rows: LiveWord[]): LiveTurn[] {
  const when = (w: LiveWord) => {
    const t = Date.parse(w.said_at);
    return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
  };
  const sorted = [...rows].sort((a, b) => when(a) - when(b) || a.id - b.id);
  const turns: LiveTurn[] = [];
  for (const w of sorted) {
    const last = turns[turns.length - 1];
    if (last && last.who === w.side) last.text += ' ' + w.words;
    else turns.push({ key: w.id, who: w.side, text: w.words });
  }
  return turns;
}

// Whether a scrolling part is at its foot, give or take a line or two: the
// reader is following the newest words, so the part should keep to its foot
// when words arrive or its own height changes. Scrolled further up than
// that, the reader is reading back, and the part is left where it is.
export const FOOT_SLACK_PX = 48;
export function nearFoot(scrollHeight: number, scrollTop: number, clientHeight: number): boolean {
  return scrollHeight - scrollTop - clientHeight < FOOT_SLACK_PX;
}

// The question the Phone line card asks before the switch is turned.
export function liveSwitchQuestion(next: boolean): string {
  return next
    ? 'Turn live words on for this line? On every call going out, Twilio will listen to both sides and send the words to the app as they are said, and the rep on the call will see them on the call screen. Twilio charges for it by the minute, on top of the transcript, and using it is agreeing to Twilio’s AI/ML addendum for this line’s account. A call going on now is not changed.'
    : 'Turn live words off for this line? Calls placed from now on show no words while they go on. The transcript still comes to History afterwards. A call going on now keeps its words.';
}
