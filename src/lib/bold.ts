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
