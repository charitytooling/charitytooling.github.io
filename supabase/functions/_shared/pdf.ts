// The donation receipt, as a one-page PDF drawn by hand.
//
// We avoid pulling in @react-pdf/renderer (which has heavy deps in Deno) and
// write the file ourselves. It uses only what every PDF reader has built in:
// Times in three faces, straight rules and filled colour. Nothing is embedded
// but the charity's logo, when it has one.
//
// The look is the one the owner chose from three mock-ups on 2026-12-10
// (to-dos/first-donation-and-receipt/mock-up.html, "Classic"): everything
// centred inside a ruled border, like a certificate. Top to bottom:
//
//   the charity's logo, when it has uploaded one under Settings
//   the charity's name, its address, then its phone, website and EIN
//   OFFICIAL DONATION RECEIPT, the receipt's number, and on an edited
//     receipt the sentence naming the one it replaces
//   "Received with thanks from", the donor, their address and email
//   "the sum of" and the amount, large
//   three columns between two rules: the day received, the day this receipt
//     was issued, and the method
//   the charity's own disclaimer (which starts out as the statement that no
//     goods or services were exchanged), then its own sentence about its
//     tax-exempt status when it has written one
//   a signature rule, the signatory, and "Acknowledged for" the charity
//
// A line is left out whole when the charity or the sponsor has nothing for
// it. Wording too long for the page runs on to a second one.
//
// A charity with no logo gets the page it got before there were logos, byte
// for byte. A logo that cannot be used (see `readLogo`) is left out, and the
// receipt is that same page: a logo never holds a receipt up.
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
  // What to print for the donor on this one receipt, in place of the
  // sponsor's own name and address. Empty or absent leaves the record's.
  donor?: { name?: string | null; address?: string | null };
  // The charity's logo: the bytes of the file in the receipt-logos bucket.
  // Absent, empty or not a picture this page can carry: no logo is drawn.
  logo?: Uint8Array | null;
}

// The donor's name and address as a receipt prints them from the records,
// before any edit for one receipt.
export function donorAsPrinted(customer: Record<string, unknown>): { name: string; address: string } {
  return {
    name: str(customer.display_name) || `${str(customer.first_name)} ${str(customer.last_name)}`.trim(),
    address: addressLine(customer),
  };
}

export async function renderReceiptPdf(args: RenderArgs): Promise<Uint8Array> {
  const logo = readLogo(args.logo);
  if (logo) {
    try {
      // The logo's own bytes sit in the file as they are, each one written
      // as the character with that number. So one character is still one
      // byte, and the lengths and offsets counted on the string are the
      // file's.
      const pdf = buildPdf(drawReceipt(args, logo), logo);
      const bytes = new Uint8Array(pdf.length);
      for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i);
      return bytes;
    } catch (err) {
      // Never a reason to send no receipt: it goes without the logo.
      console.error('receipt logo: left out,', err instanceof Error ? err.message : err);
    }
  }
  const pdf = buildPdf(drawReceipt(args, null), null);
  // Every character in the file is plain ASCII: a letter outside it is
  // written as an escape (see `pdfString`). So one character is one byte, and
  // the lengths and offsets counted on the string are the file's.
  return new TextEncoder().encode(pdf);
}

// --- The logo ----------------------------------------------------------------------

// The largest file a logo may be: the receipt-logos bucket's own limit.
export const LOGO_MAX_BYTES = 524288;
// The most dots a logo may have each way. The app's upload box makes one of
// at most 800 by 240; this is wider so a file put there another way can
// still be used.
const LOGO_MAX_DOTS = 2000;
// The logo is drawn inside a box this large, in points, centred, with its
// top edge at LOGO_TOP: at most 2.8 inches wide and 0.83 inches high.
const LOGO_WIDTH = 200;
const LOGO_HEIGHT = 60;
const LOGO_TOP = 738;

interface Logo {
  bytes: Uint8Array;
  // In dots.
  width: number;
  height: number;
  gray: boolean;
}

// A logo this page can carry, or null. It is a JPEG, since a PDF holds a
// JPEG's own bytes with nothing to unpack: of ordinary make (baseline or
// progressive, eight bits, grey or three colours), whole from its first
// marker to its last, no larger than the bucket allows and no more than
// LOGO_MAX_DOTS each way. Anything else is no logo: a PNG, a JPEG cut short,
// a four-colour (CMYK) one, a file that is not a picture at all.
export function readLogo(bytes: Uint8Array | null | undefined): Logo | null {
  try {
    if (!(bytes instanceof Uint8Array) || bytes.length < 16 || bytes.length > LOGO_MAX_BYTES) return null;
    const end = bytes.length;
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    if (bytes[end - 2] !== 0xff || bytes[end - 1] !== 0xd9) return null;
    // Marker by marker, to the one that says how large the picture is.
    let i = 2;
    while (i + 3 < end) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1];
      if (marker === 0xff) {
        i += 1;
        continue;
      }
      // The picture's own data, or the end, before any size was given; or a
      // marker that has no place here.
      if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xda)) return null;
      const length = (bytes[i + 2] << 8) | bytes[i + 3];
      if (length < 2) return null;
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (!isFrame) {
        i += 2 + length;
        continue;
      }
      // Baseline, extended and progressive: what every PDF reader draws.
      if (marker > 0xc2 || i + 9 >= end) return null;
      const bits = bytes[i + 4];
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      const colours = bytes[i + 9];
      if (bits !== 8 || (colours !== 1 && colours !== 3)) return null;
      if (width < 1 || height < 1 || width > LOGO_MAX_DOTS || height > LOGO_MAX_DOTS) return null;
      return { bytes, width, height, gray: colours === 1 };
    }
    return null;
  } catch {
    return null;
  }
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

// --- The page ----------------------------------------------------------------------

// Coordinates are in points (72 per inch), from the bottom left. US Letter.
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MIDDLE = PAGE_WIDTH / 2;
// The widest a centred line may be, and the lowest a line may sit: both keep
// clear of the border.
const COLUMN = 477;
const FLOOR = 62;
// Where the first line of a page starts from.
const TOP = 722;
// The signature rule sits here on a receipt of ordinary length, and lower
// when the wording above it runs past.
const SIGNATURE_RULE = 141;

type Face = 'roman' | 'bold' | 'italic';
type Ink = readonly [number, number, number];
const INK: Ink = [0.11, 0.1, 0.09];
const SOFT: Ink = [0.29, 0.27, 0.25];
const FAINT: Ink = [0.42, 0.4, 0.36];

interface Style {
  face: Face;
  size: number;
  ink?: Ink;
  // Extra room after each letter, as a share of the size: for the small
  // capital headings.
  tracking?: number;
}

const FONT: Record<Face, string> = { roman: 'F1', bold: 'F2', italic: 'F3' };

// Two decimals: a sum of tenths is otherwise written as 636.8000000000001.
const pt = (v: number): string => String(Math.round(v * 100) / 100);

// One receipt's pages, each a list of drawing commands, filled from the top
// down. `y` is the baseline of the last line written.
class Sheet {
  pages: string[][] = [];
  y = TOP;

  constructor() {
    this.newPage();
  }

  private get page(): string[] {
    return this.pages[this.pages.length - 1];
  }

  // A fresh page with its border: a heavy rule and a fine one inside it.
  newPage(): void {
    this.pages.push([
      `${INK.join(' ')} RG`,
      '1.5 w',
      '31.5 31.5 549 729 re',
      'S',
      '0.75 w',
      '37.5 37.5 537 717 re',
      'S',
    ]);
    this.y = TOP;
  }

  // Moves on to a new page when `height` more would run into the border.
  room(height: number): void {
    if (this.y - height < FLOOR) this.newPage();
  }

  // One line that already fits, centred on `cx` with its baseline at `y`.
  put(piece: string, style: Style, cx: number, y: number): void {
    const x = cx - widthOf(piece, style) / 2;
    this.page.push(
      'BT',
      `/${FONT[style.face]} ${style.size} Tf`,
      `${(style.ink ?? INK).join(' ')} rg`,
      `${pt((style.tracking ?? 0) * style.size)} Tc`,
      `1 0 0 1 ${pt(x)} ${pt(y)} Tm`,
      `(${pdfString(piece)}) Tj`,
      'ET',
    );
  }

  // Text down the middle of the page, broken to fit. The first line sits
  // `lead` below whatever came before; the lines after it `leading` apart.
  centred(text: string, style: Style, lead: number, leading = style.size * 1.3): void {
    wrap(text, style, COLUMN).forEach((piece, i) => {
      const step = i === 0 ? lead : leading;
      this.room(step);
      this.y -= step;
      this.put(piece, style, MIDDLE, this.y);
    });
  }

  // A rule across the middle, `drop` below whatever came before.
  rule(width: number, drop: number): void {
    this.room(drop);
    this.y -= drop;
    this.page.push('0.75 w', `${pt(MIDDLE - width / 2)} ${pt(this.y)} m`, `${pt(MIDDLE + width / 2)} ${pt(this.y)} l`, 'S');
  }

  ruleAt(width: number, y: number): void {
    this.page.push('0.75 w', `${pt(MIDDLE - width / 2)} ${pt(y)} m`, `${pt(MIDDLE + width / 2)} ${pt(y)} l`, 'S');
  }

  // The logo at the head of the first page, centred, as large as its box
  // allows and never larger than one dot to the point, so a small picture is
  // not blown up into a blur. What follows starts under it.
  logo(logo: Logo): void {
    const scale = Math.min(1, LOGO_WIDTH / logo.width, LOGO_HEIGHT / logo.height);
    const width = logo.width * scale;
    const height = logo.height * scale;
    this.page.push('q', `${pt(width)} 0 0 ${pt(height)} ${pt(MIDDLE - width / 2)} ${pt(LOGO_TOP - height)} cm`, '/Im1 Do', 'Q');
    this.y = Math.round((LOGO_TOP - height) * 100) / 100 - 3;
  }
}

const NAME: Style = { face: 'bold', size: 22.5 };
const FINE: Style = { face: 'roman', size: 9, ink: SOFT };
const HEADING: Style = { face: 'roman', size: 9.75, tracking: 0.28 };
const BODY: Style = { face: 'roman', size: 10.5 };
const ASIDE: Style = { face: 'italic', size: 10.5 };
const NOTE: Style = { face: 'italic', size: 9, ink: FAINT };
const DONOR: Style = { face: 'bold', size: 16.5 };
const AMOUNT: Style = { face: 'bold', size: 33 };
const LABEL: Style = { face: 'roman', size: 7.5, ink: FAINT, tracking: 0.16 };
const SMALL: Style = { face: 'roman', size: 8.6, ink: SOFT };
const SMALL_ASIDE: Style = { face: 'italic', size: 8.25, ink: FAINT };

function drawReceipt(args: RenderArgs, logo: Logo | null): string[][] {
  const c = args.charity;
  const d = args.donation;
  const cu = args.customer;
  const amount = (d.amount_cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const onRecord = donorAsPrinted(cu);
  const donorName = str(args.donor?.name) || onRecord.name;
  const donorAddress = str(args.donor?.address) || onRecord.address;
  // The charity's own boxes under Settings, each printed only when filled.
  const reachAt = [str(c.phone), str(c.website), str(c.ein) ? `EIN ${str(c.ein)}` : ''].filter(Boolean).join(' · ');
  const disclaimer =
    typeof c.receipt_disclaimer === 'string'
      ? c.receipt_disclaimer
      : 'No goods or services were provided in exchange for this contribution.';
  const taxExempt = str(c.receipt_tax_exempt_line);
  const signatory = str(c.receipt_signatory_name);

  const sheet = new Sheet();

  // The charity: its logo when it has one, then its name.
  if (logo) sheet.logo(logo);
  sheet.centred(str(c.name), NAME, 27, 26);
  let lead = 20.3;
  for (const line of [addressLine(c), reachAt].filter(Boolean)) {
    sheet.centred(line, FINE, lead, 12.75);
    lead = 12.75;
  }
  sheet.rule(210, 21.4);

  // What this is, and its number.
  sheet.centred('OFFICIAL DONATION RECEIPT', HEADING, 23.9);
  sheet.centred(`No. ${d.receipt_number}`, BODY, 20.2);
  // Only on an edited receipt.
  if (str(d.replaces_note)) sheet.centred(str(d.replaces_note), NOTE, 15.1, 11.5);

  // The donor.
  sheet.centred('Received with thanks from', ASIDE, str(d.replaces_note) ? 41.9 : 57);
  sheet.centred(donorName, DONOR, 24.9, 19.8);
  lead = 18.4;
  for (const line of [donorAddress, str(cu.email)].filter(Boolean)) {
    sheet.centred(line, FINE, lead, 12.75);
    lead = 12.75;
  }

  // The gift.
  sheet.centred('the sum of', ASIDE, 37);
  sheet.centred(amount, AMOUNT, 35.5);

  // Three columns between two rules. A long method breaks inside its own
  // column, and the lower rule waits for the longest of the three.
  const columns = [
    { label: 'DATE RECEIVED', value: plainDate(d.received_date) },
    // The day the gift came in, then the day this receipt was made: an edit
    // or a second send makes a new receipt, with its own day.
    { label: 'DATE ISSUED', value: plainDate(d.issued_date) },
    { label: 'METHOD', value: plainMethod(d.method, d.reference) },
  ].map((col) => ({ label: col.label, lines: wrap(col.value, BODY, 135) }));
  const deepest = Math.max(1, ...columns.map((col) => col.lines.length));
  sheet.room(32.9 + 20.5 + 15.2 + (deepest - 1) * 13 + 18.2);
  sheet.rule(435, 32.9);
  const labelAt = sheet.y - 20.5;
  columns.forEach((col, i) => {
    const cx = MIDDLE + (i - 1) * 146.25;
    sheet.put(col.label, LABEL, cx, labelAt);
    col.lines.forEach((piece, n) => sheet.put(piece, BODY, cx, labelAt - 15.2 - n * 13));
  });
  sheet.y = labelAt - 15.2 - (deepest - 1) * 13;
  sheet.rule(435, 18.2);

  // The charity's own words: each paragraph it typed, then its tax-exempt line.
  lead = 35.9;
  for (const paragraph of [...disclaimer.split(/\r?\n/), taxExempt].map((t) => t.trim()).filter(Boolean)) {
    sheet.centred(paragraph, SMALL, lead, 12);
    lead = 24;
  }

  // Who acknowledges it: at its own place low on the page, or under the
  // wording when that has run past.
  if (signatory) {
    sheet.room(36 + 15.6 + 12.9);
    const ruleAt = Math.min(SIGNATURE_RULE, sheet.y - 36);
    sheet.ruleAt(180, ruleAt);
    sheet.y = ruleAt;
    sheet.centred(signatory, BODY, 15.6, 13);
    sheet.centred(`Acknowledged for ${str(c.name)}`, SMALL_ASIDE, 12.9, 10.5);
  }

  return sheet.pages;
}

// --- Text: what the fonts can print, and how wide it is ---------------------------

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

// Adobe's widths for Times, Times Bold and Times Italic, from " " to "ÿ" in
// the encoding above, in thousandths of the font size. A PDF reader has these
// built in; they are here so a line can be centred, and broken where it would
// leave the page. Read out of Ghostscript's copies of the fonts, whose
// Helvetica widths matched the ones this file used to carry.
const WIDTHS: Record<Face, number[]> = {
  roman: [
    250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500,
    500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722,
    611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444,
    500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722,
    500, 500, 444, 480, 200, 480, 541, 0, 500, 0, 333, 500, 444, 1000, 500, 500, 333, 1000, 556, 333, 889, 0,
    611, 0, 0, 333, 333, 444, 444, 350, 500, 1000, 333, 980, 389, 333, 722, 0, 444, 722, 250, 333, 500, 500,
    500, 500, 200, 500, 333, 760, 276, 500, 564, 333, 760, 333, 400, 564, 300, 300, 333, 500, 453, 250, 333, 300,
    310, 500, 750, 750, 750, 444, 722, 722, 722, 722, 722, 722, 889, 667, 611, 611, 611, 611, 333, 333, 333, 333,
    722, 722, 722, 722, 722, 722, 722, 564, 722, 722, 722, 722, 722, 722, 556, 500, 444, 444, 444, 444, 444, 444,
    667, 444, 444, 444, 444, 444, 278, 278, 278, 278, 500, 500, 500, 500, 500, 500, 500, 564, 500, 500, 500, 500,
    500, 500, 500, 500,
  ],
  bold: [
    250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500,
    500, 500, 500, 500, 333, 333, 570, 570, 570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778,
    667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500, 333, 500,
    556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722,
    500, 500, 444, 394, 220, 394, 520, 0, 500, 0, 333, 500, 500, 1000, 500, 500, 333, 1000, 556, 333, 1000, 0,
    667, 0, 0, 333, 333, 500, 500, 350, 500, 1000, 333, 1000, 389, 333, 722, 0, 444, 722, 250, 333, 500, 500,
    500, 500, 220, 500, 333, 747, 300, 500, 570, 333, 747, 333, 400, 570, 300, 300, 333, 556, 540, 250, 333, 300,
    330, 500, 750, 750, 750, 500, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 389, 389, 389, 389,
    722, 722, 778, 778, 778, 778, 778, 570, 778, 722, 722, 722, 722, 722, 611, 556, 500, 500, 500, 500, 500, 500,
    722, 444, 444, 444, 444, 444, 278, 278, 278, 278, 500, 556, 500, 500, 500, 500, 500, 570, 500, 556, 556, 556,
    556, 500, 556, 500,
  ],
  italic: [
    250, 333, 420, 500, 500, 833, 778, 214, 333, 333, 500, 675, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500,
    500, 500, 500, 500, 333, 333, 675, 675, 675, 500, 920, 611, 611, 667, 722, 611, 611, 722, 722, 333, 444, 667,
    556, 833, 667, 722, 611, 722, 611, 500, 556, 722, 611, 833, 611, 556, 556, 389, 278, 389, 422, 500, 333, 500,
    500, 444, 500, 444, 278, 500, 500, 278, 278, 444, 278, 722, 500, 500, 500, 500, 389, 389, 278, 500, 444, 667,
    444, 444, 389, 400, 275, 400, 541, 0, 500, 0, 333, 500, 556, 889, 500, 500, 333, 1000, 500, 333, 944, 0,
    556, 0, 0, 333, 333, 556, 556, 350, 500, 889, 333, 980, 389, 333, 667, 0, 389, 556, 250, 389, 500, 500,
    500, 500, 275, 500, 333, 760, 276, 500, 675, 333, 760, 333, 400, 675, 300, 300, 333, 500, 523, 250, 333, 300,
    310, 500, 750, 750, 750, 500, 611, 611, 611, 611, 611, 611, 889, 667, 611, 611, 611, 611, 333, 333, 333, 333,
    722, 667, 722, 722, 722, 722, 722, 675, 722, 722, 722, 722, 722, 556, 611, 500, 500, 500, 500, 500, 500, 500,
    667, 444, 444, 444, 444, 444, 278, 278, 278, 278, 500, 500, 500, 500, 500, 500, 500, 675, 500, 500, 500, 500,
    500, 444, 500, 444,
  ],
};

// How wide a printable line is, in points.
function widthOf(text: string, style: Style): number {
  const table = WIDTHS[style.face];
  let w = 0;
  let letters = 0;
  for (const ch of text) {
    w += table[(winAnsiCode(ch) ?? 0x3f) - 0x20];
    letters += 1;
  }
  return (w * style.size) / 1000 + (style.tracking ?? 0) * style.size * Math.max(0, letters - 1);
}

// Breaks text into as many lines as it takes to fit `max` points: at a line
// break the writer typed, then between words, then inside a word that is
// longer than a whole line by itself.
function wrap(text: string, style: Style, max: number): string[] {
  const fits = (t: string) => widthOf(t, style) <= max;
  const out: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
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

// A file's bytes as text, one character to the byte.
function bytesAsText(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
}

function buildPdf(pages: string[][], logo: Logo | null): string {
  // Objects 1 to 5 are the catalog, the page list and the three fonts; then
  // each page takes two, itself and what is drawn on it. The logo, when there
  // is one, is the last object, so every other one keeps its number.
  const logoObject = 6 + pages.length * 2;
  const pageObject = (i: number) => 6 + i * 2;
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObject(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  );
  objects.push(font('Times-Roman'), font('Times-Bold'), font('Times-Italic'));
  pages.forEach((commands, i) => {
    const content = commands.join('\n');
    // Only the first page draws the logo, so only it names it.
    const pictures = logo && i === 0 ? ` /XObject << /Im1 ${logoObject} 0 R >>` : '';
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${pictures} >> /Contents ${pageObject(i) + 1} 0 R >>`,
    );
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  if (logo) {
    // The JPEG as it is: a PDF reader unpacks it itself (DCTDecode).
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} ` +
        `/ColorSpace /${logo.gray ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode ` +
        `/Length ${logo.bytes.length} >>\nstream\n${bytesAsText(logo.bytes)}\nendstream`,
    );
  }

  // A file that carries a picture says so on its second line, with four
  // bytes no text has, so nothing that handles it takes it for text.
  const header = logo ? '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n' : '%PDF-1.4\n';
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
