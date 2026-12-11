// Bold in wording that is read on a screen: a call script step, a FAQ
// question or answer.
//
// Words between a pair of `**` read bold, as they already do in an email
// (`markdownToEmailHtml`). Nothing else from markdown is read here.
//
// The rule, in full:
// - A marker is exactly two stars. One star, or three or more in a row, are
//   words as typed.
// - Markers pair up in order: the first with the second, the third with the
//   fourth. One left over is shown as typed.
// - A pair has something between it. Around nothing, or around spaces only,
//   the first is shown as typed and the second may open a pair of its own.
// - A pair sits in one paragraph. A blank line in the wording ends the
//   search, and the marker before it is shown as typed.
// - Stars are read in the wording as it was typed, never inside a fact's
//   value. A fill-in between a pair is bold with the rest, and a pair may
//   sit before or after one.
//
// This works on the pieces `fillFields` returns, so the fill-ins are filled
// first and no star in a value can open or close anything. One thing follows
// from that: a pair around nothing but an optional fact that is empty comes
// out as four stars, since nothing is left between them.

import type { FilledPiece } from '@/lib/fields';

export interface BoldPiece extends FilledPiece {
  bold: boolean;
}

// A run of stars; only a run of exactly two is a marker. Written without a
// look-behind, which Safari before 16.4 cannot read: one in this file would
// stop the whole app from loading on an older iPhone.
const STARS = /\*+/g;
const BLANK_LINE = /\n[ \t\r]*\n/;

type Part = { marker: true } | { marker: false; kind: FilledPiece['kind']; text: string };

function parts(pieces: FilledPiece[]): Part[] {
  const out: Part[] = [];
  for (const p of pieces) {
    if (p.kind !== 'text') {
      out.push({ marker: false, kind: p.kind, text: p.text });
      continue;
    }
    let at = 0;
    for (const m of p.text.matchAll(STARS)) {
      if (m[0].length !== 2) continue;
      if (m.index > at) out.push({ marker: false, kind: 'text', text: p.text.slice(at, m.index) });
      out.push({ marker: true });
      at = m.index + 2;
    }
    if (at < p.text.length) out.push({ marker: false, kind: 'text', text: p.text.slice(at) });
  }
  return out;
}

export function boldPieces(pieces: FilledPiece[]): BoldPiece[] {
  const list = parts(pieces);

  // Which markers make a pair: `pairOf[i]` is the index of the other one.
  const pairOf = new Map<number, number>();
  let open: number | null = null;
  let between = false;
  list.forEach((part, i) => {
    if (part.marker) {
      if (open !== null && between) {
        pairOf.set(open, i);
        pairOf.set(i, open);
        open = null;
      } else {
        open = i;
      }
      between = false;
      return;
    }
    if (open === null) return;
    if (part.kind === 'text' && BLANK_LINE.test(part.text)) {
      open = null;
      between = false;
    } else if (part.text.trim()) {
      between = true;
    }
  });

  const out: BoldPiece[] = [];
  const push = (kind: FilledPiece['kind'], text: string, bold: boolean) => {
    const last = out[out.length - 1];
    if (kind === 'text' && last?.kind === 'text' && last.bold === bold) last.text += text;
    else out.push({ kind, text, bold });
  };
  let bold = false;
  list.forEach((part, i) => {
    if (!part.marker) push(part.kind, part.text, bold);
    else if (pairOf.has(i)) bold = !bold;
    else push('text', '**', bold);
  });
  return out;
}

// The same wording with the paired markers taken out: what a search reads.
export function withoutBold(pieces: FilledPiece[]): string {
  return boldPieces(pieces)
    .map((p) => p.text)
    .join('');
}

// What the Bold button does to a box's wording. `start` and `end` are the
// selection; the answer is the new wording and where the selection goes.
//
// - Words selected: they are wrapped in a pair. Spaces at either end of the
//   selection stay outside the pair. A selection that runs over a blank line
//   gets a pair for each paragraph, since a pair does not cross one.
// - A marker that touches the selection is taken out in place of a second
//   one being put beside it, since four stars in a row are not a pair. So
//   pressed again on the same words the pair comes off, bold words beside
//   the selection are joined with it, and words selected at one end of a
//   bold run come out of it.
// - Markers inside the selection go: the whole selection is one bold run.
//   A selection that is exactly one pair and its words loses the pair.
// - Nothing selected: four stars go in at the cursor, which is left between
//   them. Pressed again there, with nothing typed, they come out.
export interface BoxEdit {
  value: string;
  start: number;
  end: number;
}

const PARAGRAPHS = /(\n[ \t\r]*\n)/;

function withoutMarkers(text: string): string {
  return text.replace(STARS, (run) => (run.length === 2 ? '' : run));
}

export function toggleBold(value: string, start: number, end: number): BoxEdit {
  const a = Math.max(0, Math.min(start, end, value.length));
  const b = Math.min(value.length, Math.max(start, end, 0));
  const lead = value.slice(a, b).length - value.slice(a, b).trimStart().length;
  const s = a + lead;
  const e = a + value.slice(a, b).trimEnd().length;

  // Nothing selected, or spaces only.
  if (e <= s) {
    const at = b;
    if (value.slice(at - 2, at) === '**' && value.slice(at, at + 2) === '**') {
      return { value: value.slice(0, at - 2) + value.slice(at + 2), start: at - 2, end: at - 2 };
    }
    return { value: `${value.slice(0, at)}****${value.slice(at)}`, start: at + 2, end: at + 2 };
  }

  const words = value.slice(s, e);
  // Exactly one pair and its words.
  const inner = words.slice(2, -2);
  if (words.length > 4 && words.startsWith('**') && words.endsWith('**') && !inner.includes('**')) {
    return { value: value.slice(0, s) + inner + value.slice(e), start: s, end: s + inner.length };
  }

  let before = value.slice(0, s);
  let after = value.slice(e);
  const touchesBefore = /(^|[^*])\*\*$/.test(before);
  const touchesAfter = /^\*\*([^*]|$)/.test(after);
  if (touchesBefore) before = before.slice(0, -2);
  if (touchesAfter) after = after.slice(2);

  const parts = withoutMarkers(words).split(PARAGRAPHS);
  const texts = parts.flatMap((part, i) => (i % 2 === 0 && part.trim() ? [i] : []));
  const first = texts[0];
  const last = texts[texts.length - 1];
  const middle = parts
    .map((part, i) => {
      if (!texts.includes(i)) return part;
      const [, front, text, back] = /^(\s*)([\s\S]*?)(\s*)$/.exec(part)!;
      const open = i === first && touchesBefore ? '' : '**';
      const close = i === last && touchesAfter ? '' : '**';
      return `${front}${open}${text}${close}${back}`;
    })
    .join('');
  const next = before + middle + after;
  // One run: the selection stays on the words, so a second press undoes the
  // first. Several paragraphs: it covers them all.
  if (parts.length === 1 && texts.length === 1) {
    const at = before.length + (touchesBefore ? 0 : 2);
    return { value: next, start: at, end: at + parts[0].length };
  }
  return { value: next, start: before.length, end: before.length + middle.length };
}
