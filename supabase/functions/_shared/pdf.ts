// Minimal donation-receipt PDF generator.
//
// We avoid pulling in @react-pdf/renderer (which has heavy deps in Deno) and
// instead emit a hand-rolled PDF in Helvetica. It prints the charity's
// identifying info (with its phone and website when it has filled them in),
// the donor's, the amount, the day received, the day the
// receipt was issued and the method, and the charity's own disclaimer (which starts out as the statement that no goods
// or services were exchanged), then the charity's own sentence about its
// tax-exempt status when it has written one.
//
// `node scripts/receipt-replay.mjs` renders receipts from made-up records and
// reads them back; run it after any change here.

interface RenderArgs {
  charity: Record<string, unknown>;
  customer: Record<string, unknown>;
  donation: {
    receipt_number: string;
    amount_cents: number;
    method: string;
    received_date: string;
    // The day this receipt was made, as "2026-12-10": see `dayOnClock`.
    issued_date: string;
    reference?: string | null;
    // On an edited receipt: the sentence naming the receipt it replaces, as
    // `replacesNote` in receipt.ts words it. Printed as given.
    replaces_note?: string | null;
  };
}

interface Line {
  text: string;
  size: number;
  bold?: boolean;
}

export async function renderReceiptPdf(args: RenderArgs): Promise<Uint8Array> {
  const pdf = buildPdf(composeLines(args));
  // Every character in the file is plain ASCII: a letter outside it is
  // written as an escape (see `pdfString`). So one character is one byte, and
  // the lengths and offsets counted on the string are the file's.
  return new TextEncoder().encode(pdf);
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

// "100 Example Street, Suite 2, Springfield, TX 75001"
function addressLine(r: Record<string, unknown>): string {
  const stateZip = [str(r.state), str(r.postal_code)].filter(Boolean).join(' ');
  return [str(r.address_line1), str(r.address_line2), str(r.city), stateZip].filter(Boolean).join(', ');
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// "2026-12-10" as a donor reads a date: "December 10, 2026". The day is taken
// from the text itself, never through a clock, so no time zone can move it.
// Anything that is not such a date is printed as it came.
export function plainDate(isoDay: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(isoDay));
  if (!m) return str(isoDay);
  const month = MONTHS[Number(m[2]) - 1];
  const day = Number(m[3]);
  if (!month || day < 1 || day > 31) return str(isoDay);
  return `${month} ${day}, ${m[1]}`;
}

// The day it is on a charity's own clock (`charities.default_tz`), as
// "2026-12-10": the clock its receipt numbers are made from, so a receipt
// made at nine in the evening in Texas is issued that day and not on UTC's
// tomorrow. A zone the runtime does not know is read as the one the database
// falls back to.
const FALLBACK_ZONE = 'America/Chicago';
export function dayOnClock(timeZone: unknown, now: Date = new Date()): string {
  const day = (zone: string): string => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };
  try {
    return day(str(timeZone) || FALLBACK_ZONE);
  } catch {
    return day(FALLBACK_ZONE);
  }
}

// The form's own names for the ways to give (`METHODS` in DonationModal.tsx).
const METHOD_WORDS: Record<string, string> = {
  check: 'Check',
  cash: 'Cash',
  card: 'Card',
  ach: 'ACH / wire',
  stock: 'Stock',
  other: 'Other',
};

// How a gift was made, in plain words: "Check no. 1042", "Cash",
// "ACH / wire, reference 88-A". A method the list lacks is printed as it came.
export function plainMethod(method: string, reference?: string | null): string {
  const words = METHOD_WORDS[str(method)] ?? str(method);
  const ref = str(reference);
  if (!ref) return words;
  return method === 'check' ? `${words} no. ${ref}` : `${words}, reference ${ref}`;
}

function composeLines(args: RenderArgs): Line[] {
  const c = args.charity;
  const d = args.donation;
  const cu = args.customer;
  // The charity's own boxes under Settings, each printed only when filled:
  // "(555) 010-0100 · brightside.example" under the address, and its sentence
  // about its tax-exempt status under the disclaimer.
  const reachAt = [str(c.phone), str(c.website)].filter(Boolean).join(' · ');
  const taxExempt = str(c.receipt_tax_exempt_line);
  const amount = (d.amount_cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const donorName = str(cu.display_name) || `${str(cu.first_name)} ${str(cu.last_name)}`.trim();

  return [
    { text: str(c.name), size: 20, bold: true },
    { text: addressLine(c), size: 10 },
    ...(reachAt ? [{ text: reachAt, size: 10 }] : []),
    { text: c.ein ? `EIN: ${c.ein}` : '', size: 10 },
    { text: '', size: 10 },
    { text: 'Official Donation Receipt', size: 16, bold: true },
    { text: `Receipt #${d.receipt_number}`, size: 12 },
    // Only on an edited receipt. Left out whole, not printed empty: an empty
    // line still takes room on the page.
    ...(str(d.replaces_note) ? [{ text: str(d.replaces_note), size: 12 }] : []),
    { text: `Date received: ${plainDate(d.received_date)}`, size: 12 },
    // The day the gift came in, then the day this receipt was made: an edit
    // or a second send makes a new receipt, with its own day.
    { text: `Date issued: ${plainDate(d.issued_date)}`, size: 12 },
    { text: '', size: 10 },
    { text: 'Donor', size: 12, bold: true },
    { text: donorName, size: 12 },
    { text: addressLine(cu), size: 10 },
    { text: cu.email ? `Email: ${cu.email}` : '', size: 10 },
    { text: '', size: 10 },
    { text: `Amount: ${amount}`, size: 14, bold: true },
    { text: `Method: ${plainMethod(d.method, d.reference)}`, size: 12 },
    { text: '', size: 10 },
    {
      text:
        (c.receipt_disclaimer as string) ??
        'No goods or services were provided in exchange for this contribution.',
      size: 10,
    },
    ...(taxExempt ? [{ text: '', size: 10 }, { text: taxExempt, size: 10 }] : []),
    { text: '', size: 10 },
    { text: c.receipt_signatory_name ? `Acknowledged by ${c.receipt_signatory_name}` : '', size: 10 },
  ];
}

// --- Text: what Helvetica can print, and how wide it is --------------------------

// The fonts are declared with WinAnsiEncoding (Windows-1252): plain ASCII,
// Latin-1 from 0xA0 up, and these characters at 0x80 to 0x9F.
const WIN_ANSI_HIGH: Record<string, number> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88,
  '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93,
  '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b,
  'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

// One character's byte in that encoding, or null when it has none.
function winAnsiCode(ch: string): number | null {
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 0x20 && code <= 0x7e) return code;
  if (code >= 0xa1 && code <= 0xff) return code;
  return WIN_ANSI_HIGH[ch] ?? null;
}

// A line as the page can print it. Odd spaces become a space and odd hyphens a
// hyphen; a letter the font lacks keeps its base letter where it has one
// ("ā" prints as "a") and is a "?" where it has none.
function printable(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    if (winAnsiCode(ch) != null) out += ch;
    else if (/\s/.test(ch)) out += ' ';
    else if (/[‐-‒−]/.test(ch)) out += '-';
    else {
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      out += base.length === 1 && winAnsiCode(base) != null ? base : /^[̀-ͯ​-‍﻿]$/.test(ch) ? '' : '?';
    }
  }
  return out;
}

// A PDF string in ASCII only: the three characters with a meaning of their
// own are escaped, and anything past "~" is written as its octal byte.
function pdfString(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = winAnsiCode(ch) ?? 0x3f;
    if (ch === '\\' || ch === '(' || ch === ')') out += `\\${ch}`;
    else if (code <= 0x7e) out += ch;
    else out += `\\${code.toString(8).padStart(3, '0')}`;
  }
  return out;
}

// Adobe's widths for Helvetica and Helvetica-Bold, " " to "~", in thousandths
// of the font size. A PDF reader has these built in; they are here only so a
// long line can be broken where it would leave the page.
const WIDTHS = {
  regular: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556,
    556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667,
    556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556,
    556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722,
    500, 500, 500, 334, 260, 334, 584,
  ],
  bold: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556,
    556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722,
    611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556,
    611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778,
    556, 556, 500, 389, 280, 389, 584,
  ],
};

// How wide a printable line is, in points. An accented letter is as wide as
// its base letter; any other character past "~" is counted as the widest
// there is, so a line is broken early and never late.
function widthOf(text: string, size: number, bold: boolean): number {
  const table = bold ? WIDTHS.bold : WIDTHS.regular;
  let w = 0;
  for (const ch of text) {
    const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const code = base.length === 1 ? base.charCodeAt(0) : 0;
    w += code >= 0x20 && code <= 0x7e ? table[code - 0x20] : 1000;
  }
  return (w * size) / 1000;
}

// Breaks a line into as many as it takes to fit `max` points: at a line break
// the writer typed, then between words, then inside a word that is longer
// than a whole line by itself.
function wrap(line: Line, max: number): string[] {
  const fits = (t: string) => widthOf(t, line.size, !!line.bold) <= max;
  const out: string[] = [];
  for (const paragraph of line.text.split(/\r?\n/)) {
    let current = '';
    for (const word of printable(paragraph).split(' ').filter(Boolean)) {
      const joined = current ? `${current} ${word}` : word;
      if (fits(joined)) {
        current = joined;
        continue;
      }
      if (current) out.push(current);
      current = '';
      for (const ch of word) {
        if (current && !fits(current + ch)) {
          out.push(current);
          current = '';
        }
        current += ch;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

// --- The file ----------------------------------------------------------------------

function buildPdf(lines: Line[]): string {
  // Coordinates are in points (72 per inch). Page is US Letter (612 x 792).
  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 54;

  // One list of drawing commands per page. A receipt is one page unless the
  // charity's wording is very long.
  const pages: string[][] = [[]];
  let y = pageHeight - margin;
  for (const ln of lines) {
    const pieces = wrap(ln, pageWidth - 2 * margin);
    if (pieces.length === 0) {
      y -= ln.size * 0.6;
      continue;
    }
    for (const piece of pieces) {
      if (y < margin) {
        pages.push([]);
        y = pageHeight - margin;
      }
      const page = pages[pages.length - 1];
      page.push(`${ln.bold ? '/F2' : '/F1'} ${ln.size} Tf`);
      // Two decimals: a sum of tenths is otherwise written as 636.8000000000001.
      page.push(`1 0 0 1 ${margin} ${Math.round(y * 100) / 100} Tm`);
      page.push(`(${pdfString(piece)}) Tj`);
      y -= ln.size * 1.4;
    }
  }

  // Objects 1 to 4 are the catalog, the page list and the two fonts; then each
  // page takes two, itself and its text.
  const pageObject = (i: number) => 5 + i * 2;
  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObject(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  );
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((commands, i) => {
    const content = ['BT', ...commands, 'ET'].join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageObject(i) + 1} 0 R >>`,
    );
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  const header = '%PDF-1.4\n';
  const offsets: number[] = [];
  let body = '';
  let cursor = header.length;
  objects.forEach((obj, i) => {
    offsets.push(cursor);
    const entry = `${i + 1} 0 obj\n${obj}\nendobj\n`;
    body += entry;
    cursor += entry.length;
  });
  const xrefOffset = header.length + body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return header + body + xref + trailer;
}
