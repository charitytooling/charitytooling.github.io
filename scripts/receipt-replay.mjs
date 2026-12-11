// Records gifts and renders their receipts (to-do card #17) without a
// database, without the mail service and without a real email.
//
//   node scripts/receipt-replay.mjs            the PDFs go to a temp folder
//   node scripts/receipt-replay.mjs --out dir  or to a folder of your choosing
//
// It bundles supabase/functions/send-receipt as it is, swaps the Supabase
// client for a small one that keeps its rows in memory and follows the
// database's own rules for a gift (the receipt number made from the charity's
// clock, one number once per charity, the edit stamp), answers the mail
// service's address itself, and then records gifts the way the app does: one
// by check, two in one minute, an edit, a send that fails, a sponsor with no
// email whose receipt waits, and the people who must be refused. Every name, address and number in here is made up.
// So is the logo: scripts/receipt-replay/made-up-logo.jpg is a sun over two
// hills, drawn by scripts/receipt-replay/make-logo.mjs and no organization's mark.
// An edited receipt names the one it replaces; the checks follow that too.
//
// It writes each receipt a donor would be sent as a PDF and prints where, so
// a person can open it and read it line by line.
//
// It proves the function's own logic and what the PDF says. It cannot prove
// the live database's rules, the storage bucket or the mail service: one real
// gift in a sandbox charity does that.

import { build } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.indexOf('--out');
const outDir = outArg > -1 ? resolve(process.argv[outArg + 1]) : join(tmpdir(), 'receipt-replay');

// --- Made-up fixtures ---------------------------------------------------------

const BASE = 'https://project.example.test';
const CHARITY = randomUUID();
const HARD_CHARITY = randomUUID();
const OTHER_CHARITY = randomUUID();
const REP = randomUUID();
const TEAMMATE = randomUUID();
const OUTSIDER = randomUUID();
const SPONSOR = randomUUID();
const HARD_SPONSOR = randomUUID();
const NO_EMAIL_SPONSOR = randomUUID();
const OTHER_SPONSOR = randomUUID();

const STANDARD_DISCLAIMER = 'No goods or services were provided in exchange for this contribution.';
// The hard case: a name and wording with letters outside plain ASCII, and a
// disclaimer longer than one line, in two paragraphs.
const LONG_DISCLAIMER =
  'St. André’s Children’s Fund is a tax-exempt organization under section 501(c)(3) of the Internal Revenue Code. ' +
  'No goods or services were provided in exchange for this contribution – please keep this letter with your tax records, ' +
  'and write to us if any line of it is wrong.\n' +
  'Gifts are put to work where the need is greatest unless you tell us otherwise.';

// The made-up logo: a JPEG of 600 by 240 dots, as the app's upload box would
// make one.
const LOGO = new Uint8Array(readFileSync(join(root, 'scripts/receipt-replay/made-up-logo.jpg')));

// --- A Supabase client that keeps its rows in memory --------------------------

// `logoStore` is how the bucket of logos answers: 'ok', 'throws' (the request
// fails outright) or 'hangs' (it never answers).
const db = { tables: {}, files: new Map(), uploads: [], numbersAsked: 0, clock: new Date('2026-12-10T16:05:30Z'), raceOnce: null, refuseNotes: false, noEditsColumn: false, logoStore: 'ok', logosAsked: [] };
const table = (name) => (db.tables[name] ??= []);

// The function reads the time for the day a receipt is issued. Here "now" is
// the stand-in database's clock, so a check can save a gift late in the
// evening, or on another day, and read what the receipt then says.
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(db.clock.getTime());
    else super(...args);
  }
  static now() {
    return db.clock.getTime();
  }
};

// The database's own rule: a receipt number is used once per charity.
function receiptTaken(charityId, number, exceptId) {
  return table('donations').some((d) => d.charity_id === charityId && d.receipt_number === number && d.id !== exceptId);
}
const UNIQUE = { code: '23505', message: 'duplicate key value violates unique constraint "donations_receipt_unique"' };

class Query {
  constructor(name, userId) {
    this.name = name;
    this.userId = userId;
    this.op = 'select';
    this.filters = [];
    this.returning = false;
    this.one = null;
  }
  select(cols) {
    if (this.op !== 'select') this.returning = true;
    else this.cols = cols;
    return this;
  }
  limit() { return this; }
  insert(rows) {
    this.op = 'insert';
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(patch) {
    this.op = 'update';
    this.patch = patch;
    return this;
  }
  // SQL's rules: a comparison with an empty value is never true.
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  in(c, vs) { this.filters.push((r) => r[c] != null && vs.includes(r[c])); return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  single() { this.one = 'single'; return this; }
  then(resolve, reject) {
    return Promise.resolve(this.run()).then(resolve, reject);
  }
  run() {
    const rows = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    let out = [];
    // A database from before `donations.receipt_overrides`, when a check asks
    // for one: naming the column is an error, as it is there.
    if (this.name === 'donations' && db.noEditsColumn) {
      const named =
        (this.op === 'select' && String(this.cols ?? '').includes('receipt_overrides')) ||
        (this.op === 'insert' && this.rows.some((r) => 'receipt_overrides' in r)) ||
        (this.op === 'update' && 'receipt_overrides' in this.patch);
      if (named) return { data: null, error: { code: '42703', message: 'column donations.receipt_overrides does not exist' } };
    }
    if (this.op === 'insert') {
      // A History note the database turns away, when a check asks for that.
      if (this.name === 'notes' && db.refuseNotes) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "notes"' } };
      for (const r of this.rows) {
        if (this.name === 'donations' && r.receipt_number && receiptTaken(r.charity_id, r.receipt_number)) {
          return { data: null, error: UNIQUE };
        }
        const row = { id: randomUUID(), created_at: db.clock.toISOString(), ...r };
        rows.push(row);
        out.push(row);
      }
    } else if (this.op === 'update') {
      out = rows.filter(match);
      for (const r of out) {
        if (this.name === 'donations' && this.patch.receipt_number && receiptTaken(r.charity_id, this.patch.receipt_number, r.id)) {
          return { data: null, error: UNIQUE };
        }
        // The trigger donations_stamp_edit, as the migration
        // 20261210170000_donation_edit_stamp.sql leaves it: the stamp is set
        // only when the gift itself changes.
        const GIFT = ['amount_cents', 'currency', 'method', 'received_date', 'reference', 'notes', 'receipt_number'];
        const changed = this.name === 'donations' && GIFT.some((k) => k in this.patch && (this.patch[k] ?? null) !== (r[k] ?? null));
        Object.assign(r, this.patch);
        if (changed) Object.assign(r, { edited_at: db.clock.toISOString(), edited_by: this.userId });
      }
    } else {
      out = rows.filter(match);
    }
    const copy = out.map((r) => ({ ...r }));
    if (this.one) {
      if (copy.length > 1) return { data: null, error: { message: 'more than one row' } };
      if (copy.length === 0) {
        return this.one === 'single' ? { data: null, error: { message: 'no row' } } : { data: null, error: null };
      }
      return { data: copy[0], error: null };
    }
    return { data: this.op === 'select' || this.returning ? copy : null, error: null };
  }
}

// private.next_receipt_number: YYMMDDHHMM on the charity's own clock, then
// "-2", "-3" while a gift of that charity already holds the number.
function allocateReceiptNumber(charityId) {
  const charity = table('charities').find((c) => c.id === charityId);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: charity?.default_tz ?? 'America/Chicago',
      year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(db.clock).map((p) => [p.type, p.value]),
  );
  const base = `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}`;
  let candidate = base;
  for (let n = 2; receiptTaken(charityId, candidate); n += 1) candidate = `${base}-${n}`;
  return candidate;
}

function fakeClient(_url, _key, opts) {
  const bearer = opts?.global?.headers?.Authorization ?? '';
  const userId = bearer.startsWith('Bearer user:') ? bearer.slice('Bearer user:'.length) : null;
  return {
    from: (name) => new Query(name, userId),
    rpc: async (fn, args) => {
      if (fn !== 'allocate_receipt_number') return { data: null, error: { message: 'no such function' } };
      db.numbersAsked += 1;
      const number = allocateReceiptNumber(args.c_id);
      // Another save that was handed the same number and wrote its row first.
      if (db.raceOnce) {
        const row = db.raceOnce;
        db.raceOnce = null;
        table('donations').push({ id: randomUUID(), created_at: db.clock.toISOString(), ...row, receipt_number: number });
      }
      return { data: number, error: null };
    },
    auth: {
      getUser: async () =>
        userId ? { data: { user: { id: userId } }, error: null } : { data: { user: null }, error: { message: 'no user' } },
    },
    storage: {
      from: (bucket) => ({
        upload: async (path, bytes, o) => {
          const key = `${bucket}/${path}`;
          if (db.files.has(key) && !o?.upsert) return { data: null, error: { message: 'The resource already exists' } };
          db.files.set(key, bytes);
          db.uploads.push({ key, bytes });
          return { data: { path }, error: null };
        },
        download: async (path) => {
          const key = `${bucket}/${path}`;
          db.logosAsked.push(key);
          if (db.logoStore === 'throws') throw new Error('storage is not answering');
          if (db.logoStore === 'hangs') return new Promise(() => {});
          const bytes = db.files.get(key);
          if (!bytes) return { data: null, error: { message: 'Object not found' } };
          return { data: new Blob([bytes]), error: null };
        },
      }),
    },
  };
}

// --- The mail service, answered here --------------------------------------------

const mail = { sent: [], fail: false };
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  if (url !== 'https://api.resend.com/emails') throw new Error(`unexpected request: ${init.method ?? 'GET'} ${url}`);
  assert.equal(init.headers?.Authorization, 'Bearer mail-key-made-up');
  if (mail.fail) {
    return new Response(JSON.stringify({ statusCode: 403, message: 'The example.test domain is not verified.' }), { status: 403 });
  }
  mail.sent.push(JSON.parse(init.body));
  return new Response(JSON.stringify({ id: randomUUID() }), { status: 200, headers: { 'content-type': 'application/json' } });
};

// --- Load the function as it is -------------------------------------------------

let handler = null;
const env = { SUPABASE_URL: BASE, SUPABASE_ANON_KEY: 'anon-key', RESEND_API_KEY: 'mail-key-made-up' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.__fakeSupabase = { createClient: fakeClient };

const work = mkdtempSync(join(tmpdir(), 'receipt-replay-build-'));
const bundle = join(work, 'send-receipt.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/send-receipt/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundle,
  logLevel: 'silent',
  plugins: [{
    name: 'stand-ins',
    setup(b) {
      b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'supabase', namespace: 'fake' }));
      b.onResolve({ filter: /^npm:web-push/ }, () => ({ path: 'web-push', namespace: 'fake' }));
      b.onLoad({ filter: /^supabase$/, namespace: 'fake' }, () => ({
        contents: 'export const createClient = (...a) => globalThis.__fakeSupabase.createClient(...a);',
      }));
      // No push keys are set here, so the function never reaches this.
      b.onLoad({ filter: /^web-push$/, namespace: 'fake' }, () => ({
        contents: 'export default { setVapidDetails() {}, sendNotification() { throw new Error("no push in the replay"); } };',
      }));
    },
  }],
});
await import(pathToFileURL(bundle).href);
rmSync(work, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

async function save(body, { user = REP } = {}) {
  const res = await handler(new Request('http://inside.local/send-receipt', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer user:${user}` },
    body: JSON.stringify(body),
  }));
  const text = await res.text();
  let parsed = {};
  try { parsed = JSON.parse(text); } catch { parsed = { error: text }; }
  return { status: res.status, body: parsed };
}

const gift = (over = {}) => ({
  charity_id: CHARITY,
  customer_id: SPONSOR,
  amount_cents: 25000,
  method: 'check',
  received_date: '2026-12-10',
  reference: '1042',
  ...over,
});

const gifts = (charityId = CHARITY) => table('donations').filter((d) => d.charity_id === charityId);
// The sponsor's History, oldest first, as the lines a person reads.
const history = (customerId = SPONSOR) => table('notes').filter((n) => n.customer_id === customerId).map((n) => n.body);
const stored = (charityId, donationId) => db.files.get(`receipts/${charityId}/${donationId}.pdf`);

// Asks for the receipt a save would send, without saving.
const preview = (body, opts) => save({ preview: body }, opts);
// Everything a save or a send leaves behind, to see that a preview left nothing.
// (A table that was only read stands here as an empty list; it is left out.)
const everything = () =>
  JSON.stringify([
    Object.entries(db.tables).filter(([, rows]) => rows.length).sort(([a], [b]) => a.localeCompare(b)),
    [...db.files.keys()],
    db.uploads.length,
    db.numbersAsked,
    mail.sent.length,
  ]);
const pdfOf = (answer) => new Uint8Array(Buffer.from(answer.pdf_base64, 'base64'));

// Gives a charity a logo the way the app does: the file in the bucket, in
// the charity's own folder, and its path on the charity's row.
function giveLogo(bytes = LOGO, { charity = CHARITY, folder = charity, file = true } = {}) {
  const path = `${folder}/logo-made-up.jpg`;
  if (file) db.files.set(`receipt-logos/${path}`, bytes);
  table('charities').find((c) => c.id === charity).receipt_logo_path = path;
  return path;
}

// The logo as a PDF carries it: where it is drawn on the page, and the
// picture itself. Null when the file has none.
function logoIn(pdf) {
  const drawn = [...pdf.raw.matchAll(/\nq\n([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm\n\/Im1 Do\nQ\n/g)];
  const named = [...pdf.raw.matchAll(/\/XObject << \/Im1 (\d+) 0 R >>/g)];
  if (!drawn.length && !named.length) return null;
  assert.equal(drawn.length, 1, 'the logo is drawn once');
  assert.equal(named.length, 1, 'and one page names it');
  const [width, height, x, y] = drawn[0].slice(1).map(Number);
  const at = pdf.raw.indexOf(`\n${named[0][1]} 0 obj\n`);
  assert.ok(at > -1, 'the picture is an object of the file');
  const head = /^\n\d+ 0 obj\n<< \/Type \/XObject \/Subtype \/Image \/Width (\d+) \/Height (\d+) \/ColorSpace \/(\w+) \/BitsPerComponent 8 \/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(pdf.raw.slice(at, at + 300));
  assert.ok(head, 'the picture says what it is');
  const start = at + head[0].length;
  const length = Number(head[4]);
  assert.ok(pdf.raw.slice(start + length).startsWith('\nendstream\nendobj\n'), 'the picture is as long as the file says');
  // The page that draws it is the first.
  assert.ok(pdf.raw.indexOf('/Im1 Do') < (pdf.raw.indexOf('\n8 0 obj\n') > -1 && pdf.pages > 1 ? pdf.raw.indexOf('\n8 0 obj\n') : Infinity), 'the first page draws it');
  return {
    width, height, x, y,
    dots: [Number(head[1]), Number(head[2])],
    colours: head[3],
    bytes: Buffer.from(pdf.raw.slice(start, start + length), 'latin1'),
  };
}

function reset() {
  db.tables = {};
  db.files = new Map();
  db.uploads = [];
  db.numbersAsked = 0;
  db.noEditsColumn = false;
  db.raceOnce = null;
  db.refuseNotes = false;
  db.logoStore = 'ok';
  db.logosAsked = [];
  db.clock = new Date('2026-12-10T16:05:30Z'); // 10:05 in the morning in Texas
  mail.sent = [];
  mail.fail = false;
  table('profiles').push({ id: REP, is_super_admin: false }, { id: TEAMMATE, is_super_admin: false }, { id: OUTSIDER, is_super_admin: false });
  table('charities').push(
    {
      id: CHARITY, name: 'Brightside Fund', ein: '12-3456789',
      address_line1: '100 Example Street', city: 'Springfield', state: 'TX', postal_code: '75001',
      default_tz: 'America/Chicago', resend_from_email: null, resend_from_name: null,
      receipt_signatory_name: 'Jordan Sample, Treasurer', receipt_disclaimer: STANDARD_DISCLAIMER,
    },
    {
      id: HARD_CHARITY, name: 'St. André’s Children’s Fund – North Texas', ein: '98-7654321',
      address_line1: '2400 Made-Up Parkway, Suite 310', city: 'Springfield', state: 'TX', postal_code: '75002',
      default_tz: 'America/Chicago', resend_from_email: null, resend_from_name: '',
      receipt_signatory_name: 'Renée Sample', receipt_disclaimer: LONG_DISCLAIMER,
    },
    { id: OTHER_CHARITY, name: 'Elsewhere Trust', default_tz: 'America/Chicago', receipt_disclaimer: STANDARD_DISCLAIMER },
  );
  table('charity_members').push(
    { charity_id: CHARITY, user_id: REP, role: 'rep' },
    { charity_id: CHARITY, user_id: TEAMMATE, role: 'admin' },
    { charity_id: HARD_CHARITY, user_id: REP, role: 'rep' },
    { charity_id: OTHER_CHARITY, user_id: OUTSIDER, role: 'rep' },
  );
  table('customers').push(
    { id: SPONSOR, charity_id: CHARITY, display_name: 'Harlow Community Foundation', address_line1: '7 Sample Avenue', city: 'Riverton', state: 'TX', postal_code: '75010' },
    { id: HARD_SPONSOR, charity_id: HARD_CHARITY, display_name: 'Peña & Søren Family Office (“The Office”)', address_line1: '12 Placeholder Road', address_line2: 'Floor 4', city: 'Riverton', state: 'TX', postal_code: '75010' },
    { id: NO_EMAIL_SPONSOR, charity_id: CHARITY, display_name: 'Quiet Street Hardware' },
    { id: OTHER_SPONSOR, charity_id: OTHER_CHARITY, display_name: 'Far Field Supply' },
  );
  table('customer_contacts').push(
    { id: randomUUID(), customer_id: SPONSOR, first_name: 'Avery', last_name: 'Example', email: 'avery@harlow.example', phone: '(555) 301-0177', is_primary: true },
    { id: randomUUID(), customer_id: HARD_SPONSOR, first_name: 'Zoë', last_name: 'Peña', email: 'zoe@office.example', phone: null, is_primary: true },
    { id: randomUUID(), customer_id: NO_EMAIL_SPONSOR, first_name: 'Sam', last_name: 'Placeholder', email: null, phone: '(555) 301-0188', is_primary: true },
    { id: randomUUID(), customer_id: OTHER_SPONSOR, first_name: 'Pat', last_name: 'Nobody', email: 'pat@farfield.example', phone: null, is_primary: true },
  );
}

// --- Reading a PDF back, with nothing but this file -------------------------------

// Windows-1252, the encoding the receipt's fonts are declared with: the bytes
// 0x80 to 0x9F are these characters, and the rest are Latin-1.
const CP1252_HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const cp1252 = (byte) => (byte >= 0x80 && byte <= 0x9f ? CP1252_HIGH[byte - 0x80] : String.fromCharCode(byte));

// The widths of Times, Times Bold and Times Italic, from " " to "ÿ" in that
// encoding, in thousandths of the font size, as Ghostscript's copies of the
// fonts give them (its Helvetica widths are Adobe's, number for number):
// enough to know whether a line of the receipt is centred and fits inside
// the border.
const TIMES =
  '250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 ' +
  '921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 ' +
  '333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541 0 ' +
  '500 0 333 500 444 1000 500 500 333 1000 556 333 889 0 611 0 0 333 333 444 444 350 500 1000 333 980 389 333 722 0 444 722 ' +
  '250 333 500 500 500 500 200 500 333 760 276 500 564 333 760 333 400 564 300 300 333 500 453 250 333 300 310 500 750 750 750 444 ' +
  '722 722 722 722 722 722 889 667 611 611 611 611 333 333 333 333 722 722 722 722 722 722 722 564 722 722 722 722 722 722 556 500 ' +
  '444 444 444 444 444 444 667 444 444 444 444 444 278 278 278 278 500 500 500 500 500 500 500 564 500 500 500 500 500 500 500 500';
const TIMES_BOLD =
  '250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 570 570 570 500 ' +
  '930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 ' +
  '333 500 556 444 556 444 333 500 556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520 0 ' +
  '500 0 333 500 500 1000 500 500 333 1000 556 333 1000 0 667 0 0 333 333 500 500 350 500 1000 333 1000 389 333 722 0 444 722 ' +
  '250 333 500 500 500 500 220 500 333 747 300 500 570 333 747 333 400 570 300 300 333 556 540 250 333 300 330 500 750 750 750 500 ' +
  '722 722 722 722 722 722 1000 722 667 667 667 667 389 389 389 389 722 722 778 778 778 778 778 570 778 722 722 722 722 722 611 556 ' +
  '500 500 500 500 500 500 722 444 444 444 444 444 278 278 278 278 500 556 500 500 500 500 500 570 500 556 556 556 556 500 556 500';
const TIMES_ITALIC =
  '250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 675 675 675 500 ' +
  '920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 ' +
  '333 500 500 444 500 444 278 500 500 278 278 444 278 722 500 500 500 500 389 389 278 500 444 667 444 444 389 400 275 400 541 0 ' +
  '500 0 333 500 556 889 500 500 333 1000 500 333 944 0 556 0 0 333 333 556 556 350 500 889 333 980 389 333 667 0 389 556 ' +
  '250 389 500 500 500 500 275 500 333 760 276 500 675 333 760 333 400 675 300 300 333 500 523 250 333 300 310 500 750 750 750 500 ' +
  '611 611 611 611 611 611 889 667 611 611 611 611 333 333 333 333 722 667 722 722 722 722 722 675 722 722 722 722 722 556 611 500 ' +
  '500 500 500 500 500 500 667 444 444 444 444 444 278 278 278 278 500 500 500 500 500 500 500 675 500 500 500 500 500 444 500 444';
const WIDTHS = { F1: TIMES.split(' ').map(Number), F2: TIMES_BOLD.split(' ').map(Number), F3: TIMES_ITALIC.split(' ').map(Number) };
const byteOf = (ch) => {
  const high = CP1252_HIGH.indexOf(ch);
  return high > -1 ? 0x80 + high : ch.charCodeAt(0);
};
// A line's width in points. `tracking` is the extra room after each letter.
function widthOf(text, font, size, tracking = 0) {
  let w = 0;
  for (const ch of text) {
    const code = byteOf(ch);
    assert.ok(code >= 32 && code <= 255 && WIDTHS[font][code - 32] > 0, `"${ch}" is not a letter the font has`);
    w += WIDTHS[font][code - 32];
  }
  return (w * size) / 1000 + tracking * Math.max(0, [...text].length - 1);
}

// Checks the file's own bookkeeping byte by byte, then reads the text out of
// it: every line as { text, font, size, tracking, x, y, page }.
function readPdf(bytes) {
  const raw = Buffer.from(bytes).toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.'), 'it starts as a PDF');
  assert.ok(raw.trimEnd().endsWith('%%EOF'), 'it ends as a PDF');
  const startxref = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(raw)?.[1]);
  assert.equal(raw.slice(startxref, startxref + 4), 'xref', 'startxref points at the table of contents');
  const offsets = [...raw.slice(startxref).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
  assert.ok(offsets.length >= 6, 'the table lists the objects');
  offsets.forEach((off, i) => {
    assert.ok(raw.slice(off).startsWith(`${i + 1} 0 obj`), `object ${i + 1} is where the table says`);
  });
  const lines = [];
  let page = 0;
  for (const m of raw.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
    page += 1;
    const start = m.index + m[0].length;
    const length = Number(m[1]);
    assert.ok(raw.slice(start + length).startsWith('\nendstream'), `page ${page}'s text is as long as the file says`);
    let font = null;
    let size = null;
    let tracking = 0;
    let at = null;
    for (const op of raw.slice(start, start + length).split('\n')) {
      let f;
      if ((f = /^\/(F\d) ([\d.]+) Tf$/.exec(op))) [font, size] = [f[1], Number(f[2])];
      else if ((f = /^([\d.-]+) Tc$/.exec(op))) tracking = Number(f[1]);
      else if ((f = /^1 0 0 1 ([\d.-]+) ([\d.-]+) Tm$/.exec(op))) at = [Number(f[1]), Number(f[2])];
      else if ((f = /^\((.*)\) Tj$/.exec(op))) {
        const text = f[1].replace(/\\(\d{3}|.)/g, (_, e) => (e.length === 3 ? String.fromCharCode(parseInt(e, 8)) : e));
        lines.push({ text: [...text].map((c) => cp1252(c.charCodeAt(0))).join(''), font, size, tracking, x: at[0], y: at[1], page });
      }
    }
  }
  return { raw, lines, pages: page, text: lines.map((l) => l.text) };
}

// What is printed under one of the receipt's three small headings.
const under = (pdf, heading) => pdf.text[pdf.text.indexOf(heading) + 1];

const written = [];
function keep(name, bytes) {
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, name);
  writeFileSync(file, bytes);
  written.push(file);
}

let passed = 0;
const failed = [];
async function check(name, run) {
  reset();
  try {
    await run();
    passed += 1;
    console.log(`ok    ${name}`);
  } catch (err) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${String(err?.message ?? err).split('\n').join('\n      ')}`);
  }
}

// --- The checks -------------------------------------------------------------------

await check('a gift by check is saved, numbered from the charity’s clock, stored and emailed to the primary person', async () => {
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.receipt_number, '2612101005', '16:05 UTC is 10:05 in Texas');
  const rows = gifts();
  assert.equal(rows.length, 1);
  assert.deepEqual(
    { amount: rows[0].amount_cents, method: rows[0].method, date: rows[0].received_date, ref: rows[0].reference, by: rows[0].created_by, number: rows[0].receipt_number },
    { amount: 25000, method: 'check', date: '2026-12-10', ref: '1042', by: REP, number: '2612101005' },
  );
  assert.equal(rows[0].receipt_storage_path, `${CHARITY}/${rows[0].id}.pdf`);
  assert.ok(rows[0].receipt_sent_at, 'the row says the receipt went');
  assert.equal(rows[0].edited_at ?? null, null, 'a gift that was only saved is not marked as edited');
  assert.equal(mail.sent.length, 1);
  const email = mail.sent[0];
  assert.equal(email.to, 'avery@harlow.example');
  assert.equal(email.from, 'Brightside Fund <receipts@charitytooling.com>', 'no sender of its own: the default one, under the charity’s name');
  assert.equal(email.subject, 'Donation receipt #2612101005 from Brightside Fund');
  assert.match(email.html, /receipt #2612101005 for \$250\.00 is attached/);
  assert.match(email.html, /Date received: December 10, 2026<br\/>Method: Check no\. 1042/, 'the email says the day and the method in plain words');
  assert.equal(email.attachments[0].filename, 'receipt-2612101005.pdf');
  const attached = Buffer.from(email.attachments[0].content, 'base64');
  assert.deepEqual(attached, Buffer.from(stored(CHARITY, rows[0].id)), 'the PDF in the email is the PDF in storage');
  assert.equal(table('email_log').length, 1);
  assert.equal(table('email_log')[0].to_email, 'avery@harlow.example');
  // The log keeps the mail service's id and the words as they went, so
  // History can show the receipt's email and what became of it.
  assert.match(table('email_log')[0].resend_id, /^[0-9a-f-]{36}$/);
  assert.equal(table('email_log')[0].body_html, email.html);
  assert.equal(table('email_log')[0].status, 'sent');
  keep('receipt-plain.pdf', attached);
});

await check('the receipt reads right on every line', async () => {
  const r = await save(gift());
  const pdf = readPdf(stored(CHARITY, r.body.donation_id));
  assert.deepEqual(pdf.text, [
    'Brightside Fund',
    '100 Example Street, Springfield, TX 75001',
    'EIN 12-3456789',
    'OFFICIAL DONATION RECEIPT',
    'No. 2612101005',
    'Received with thanks from',
    'Harlow Community Foundation',
    '7 Sample Avenue, Riverton, TX 75010',
    'avery@harlow.example',
    'the sum of',
    '$250.00',
    'DATE RECEIVED',
    'December 10, 2026',
    'DATE ISSUED',
    'December 10, 2026',
    'METHOD',
    'Check no. 1042',
    STANDARD_DISCLAIMER,
    'Jordan Sample, Treasurer',
    'Acknowledged for Brightside Fund',
  ]);
  assert.equal(pdf.pages, 1);
  assert.ok(!/\d\.\d{3,} Tm/.test(pdf.raw), 'positions are written to two decimals, not 636.8000000000001');
  // The look: the charity and the donor in bold, the asides in italic, the
  // amount the largest thing on the page, and a border and four rules drawn.
  const line = (t) => pdf.lines.find((l) => l.text === t);
  assert.deepEqual([line('Brightside Fund').font, line('Harlow Community Foundation').font, line('$250.00').font], ['F2', 'F2', 'F2']);
  assert.deepEqual([line('Received with thanks from').font, line('the sum of').font, line('Acknowledged for Brightside Fund').font], ['F3', 'F3', 'F3']);
  assert.equal(Math.max(...pdf.lines.map((l) => l.size)), line('$250.00').size);
  assert.equal((pdf.raw.match(/ re\nS\n/g) ?? []).length, 2, 'the border is two boxes');
  assert.equal((pdf.raw.match(/ l\nS\n/g) ?? []).length, 4, 'four rules: under the charity, either side of the columns, over the signatory');
  for (const name of ['Times-Roman', 'Times-Bold', 'Times-Italic']) assert.ok(pdf.raw.includes(`/BaseFont /${name} `), name);
  // Everything is centred: down the middle, or in one of the three columns.
  for (const l of pdf.lines) {
    const middle = l.x + widthOf(l.text, l.font, l.size, l.tracking) / 2;
    assert.ok([306, 159.75, 452.25].some((c) => Math.abs(middle - c) < 0.02), `"${l.text}" is centred on ${middle.toFixed(2)}`);
  }
});

await check('a charity’s phone, website and tax-exempt line print on its receipt, and a reply goes to its reply-to address', async () => {
  Object.assign(table('charities').find((c) => c.id === CHARITY), {
    phone: ' (555) 010-0100 ',
    website: 'brightside.example',
    receipt_tax_exempt_line: 'Brightside Fund is a 501(c)(3) tax-exempt organization. Gifts are deductible as the law allows.',
    receipt_reply_to_email: ' giving@brightside.example ',
  });
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const pdf = readPdf(stored(CHARITY, r.body.donation_id));
  assert.deepEqual(pdf.text, [
    'Brightside Fund',
    '100 Example Street, Springfield, TX 75001',
    '(555) 010-0100 · brightside.example · EIN 12-3456789',
    'OFFICIAL DONATION RECEIPT',
    'No. 2612101005',
    'Received with thanks from',
    'Harlow Community Foundation',
    '7 Sample Avenue, Riverton, TX 75010',
    'avery@harlow.example',
    'the sum of',
    '$250.00',
    'DATE RECEIVED',
    'December 10, 2026',
    'DATE ISSUED',
    'December 10, 2026',
    'METHOD',
    'Check no. 1042',
    STANDARD_DISCLAIMER,
    'Brightside Fund is a 501(c)(3) tax-exempt organization. Gifts are deductible as the law allows.',
    'Jordan Sample, Treasurer',
    'Acknowledged for Brightside Fund',
  ]);
  assert.equal(pdf.pages, 1);
  assert.equal(mail.sent[0].reply_to, 'giving@brightside.example');
  assert.equal(mail.sent[0].from, 'Brightside Fund <receipts@charitytooling.com>', 'the sender is as before');
  keep('receipt-with-charity-lines.pdf', stored(CHARITY, r.body.donation_id));

  // Only one of the two under the address: no stray dot.
  reset();
  Object.assign(table('charities').find((c) => c.id === CHARITY), { phone: null, website: 'brightside.example' });
  const web = await save(gift());
  const webPdf = readPdf(stored(CHARITY, web.body.donation_id));
  assert.equal(webPdf.text[2], 'brightside.example · EIN 12-3456789');
});

await check('a charity that has filled in none of them: no new line on the receipt and no reply-to on the email', async () => {
  // Before the migration the row has no such columns; after it, empty ones.
  const before = await save(gift());
  const plain = readPdf(stored(CHARITY, before.body.donation_id)).text;
  assert.ok(!('reply_to' in mail.sent[0]), 'no reply-to is sent at all');
  reset();
  Object.assign(table('charities').find((c) => c.id === CHARITY), {
    phone: null, website: '', receipt_tax_exempt_line: '  ', receipt_reply_to_email: null,
  });
  const after = await save(gift());
  assert.deepEqual(readPdf(stored(CHARITY, after.body.donation_id)).text, plain);
  assert.ok(!('reply_to' in mail.sent[0]));
});

await check('a reply-to that is not an address is left out, and the receipt still goes', async () => {
  for (const typed of ['the office', 'giving@brightside', 'a@b.example, c@d.example', 'Giving <giving@brightside.example>']) {
    reset();
    table('charities').find((c) => c.id === CHARITY).receipt_reply_to_email = typed;
    const r = await save(gift());
    assert.equal(r.status, 200, `${typed}: ${JSON.stringify(r.body)}`);
    assert.equal(mail.sent.length, 1, typed);
    assert.ok(!('reply_to' in mail.sent[0]), typed);
  }
});

await check('the day and the method are in plain words, whatever the method', async () => {
  const wire = await save(gift({ method: 'ach', reference: '88-A', received_date: '2026-01-05' }));
  const pdf = readPdf(stored(CHARITY, wire.body.donation_id));
  assert.equal(under(pdf, 'DATE RECEIVED'), 'January 5, 2026', pdf.text.join(' | '));
  assert.equal(under(pdf, 'METHOD'), 'ACH / wire, reference 88-A', pdf.text.join(' | '));
  assert.match(mail.sent[0].html, /Date received: January 5, 2026<br\/>Method: ACH \/ wire, reference 88-A/);
  reset();
  const stock = await save(gift({ method: 'stock', reference: undefined, received_date: '2026-02-28' }));
  const second = readPdf(stored(CHARITY, stock.body.donation_id));
  assert.deepEqual([under(second, 'DATE RECEIVED'), under(second, 'METHOD')], ['February 28, 2026', 'Stock'], second.text.join(' | '));
});

await check('the day issued is its own line: the day the receipt was made, on the charity’s own clock', async () => {
  // Half past nine in the evening in Texas, which is already the 11th by UTC,
  // for a check that came in two days before.
  db.clock = new Date('2026-12-11T03:30:00Z');
  const a = await save(gift({ received_date: '2026-12-08' }));
  assert.equal(a.body.receipt_number, '2612102130', JSON.stringify(a.body));
  const first = readPdf(stored(CHARITY, a.body.donation_id));
  assert.equal(under(first, 'DATE RECEIVED'), 'December 8, 2026', first.text.join(' | '));
  assert.equal(under(first, 'DATE ISSUED'), 'December 10, 2026', 'the 10th where the charity is, though UTC says the 11th');
  keep('receipt-issued-later.pdf', stored(CHARITY, a.body.donation_id));
  // An edit two days on makes a new receipt: its own day issued, the same day received.
  db.clock = new Date('2026-12-12T18:00:00Z');
  const b = await save(gift({ received_date: '2026-12-08', donation_id: a.body.donation_id, amount_cents: 26000 }));
  const second = readPdf(stored(CHARITY, b.body.donation_id));
  assert.equal(under(second, 'DATE RECEIVED'), 'December 8, 2026', second.text.join(' | '));
  assert.equal(under(second, 'DATE ISSUED'), 'December 12, 2026', second.text.join(' | '));
  assert.equal(second.text.filter((t) => t === 'DATE ISSUED').length, 1);
});

await check('the day issued follows the charity’s time zone, and Texas time when it has none', async () => {
  // The same moment, 16:05 UTC on the 10th, is already the 11th in Auckland.
  table('charities').find((c) => c.id === CHARITY).default_tz = 'Pacific/Auckland';
  const far = await save(gift());
  assert.equal(far.body.receipt_number, '2612110505', JSON.stringify(far.body));
  assert.equal(under(readPdf(stored(CHARITY, far.body.donation_id)), 'DATE ISSUED'), 'December 11, 2026');
  // No zone: the database numbers the receipt on Texas time, and the day
  // issued agrees with it. (A zone the database does not know never gets this
  // far: it refuses to hand out a number.)
  reset();
  db.clock = new Date('2026-12-11T03:30:00Z');
  table('charities').find((c) => c.id === CHARITY).default_tz = null;
  const none = await save(gift());
  assert.equal(none.body.receipt_number, '2612102130', JSON.stringify(none.body));
  assert.equal(under(readPdf(stored(CHARITY, none.body.donation_id)), 'DATE ISSUED'), 'December 10, 2026');
});

await check('letters outside plain ASCII come out as themselves, and the file is still sound', async () => {
  const r = await save(gift({ charity_id: HARD_CHARITY, customer_id: HARD_SPONSOR, amount_cents: 123456, reference: undefined, method: 'cash' }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const bytes = stored(HARD_CHARITY, r.body.donation_id);
  keep('receipt-long-wording.pdf', bytes);
  const pdf = readPdf(bytes);
  assert.equal(pdf.text[0], 'St. André’s Children’s Fund – North Texas');
  assert.ok(pdf.text.includes('Peña & Søren Family Office (“The Office”)'), pdf.text.join(' | '));
  assert.ok(pdf.text.includes('Renée Sample') && pdf.text.includes('Acknowledged for St. André’s Children’s Fund – North Texas'), pdf.text.join(' | '));
  assert.ok(pdf.text.includes('$1,234.56'));
  assert.equal(under(pdf, 'METHOD'), 'Cash', 'a method with no reference is its plain name');
});

await check('a long disclaimer wraps inside the border, paragraph by paragraph, and loses no word', async () => {
  const r = await save(gift({ charity_id: HARD_CHARITY, customer_id: HARD_SPONSOR }));
  const pdf = readPdf(stored(HARD_CHARITY, r.body.donation_id));
  // The border's inner rule is 37.5 points in from each edge of the page.
  for (const l of pdf.lines) {
    const right = l.x + widthOf(l.text, l.font, l.size, l.tracking);
    assert.ok(l.x >= 67 && right <= 545, `"${l.text.slice(0, 40)}..." runs from ${l.x.toFixed(0)} to ${right.toFixed(0)} of 612 points, too near the border`);
    assert.ok(l.y >= 58 && l.y <= 720, 'no line is above or below the border');
  }
  assert.equal(pdf.pages, 1);
  const [first, second] = LONG_DISCLAIMER.split('\n');
  const all = pdf.text.join(' ');
  assert.ok(all.includes(first), 'the first paragraph is whole');
  assert.ok(all.includes(second), 'the second paragraph is whole');
  assert.ok(pdf.text.some((t) => t.startsWith('Gifts are put to work')), 'the second paragraph starts its own line');
});

await check('wording too long for one page runs on to a second, inside its own border, and the signatory closes it', async () => {
  const paragraphs = Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1}. ${LONG_DISCLAIMER.split('\n')[0]}`);
  table('charities').find((c) => c.id === CHARITY).receipt_disclaimer = paragraphs.join('\n');
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const bytes = stored(CHARITY, r.body.donation_id);
  const pdf = readPdf(bytes);
  assert.equal(pdf.pages, 2);
  assert.equal((pdf.raw.match(/ re\nS\n/g) ?? []).length, 4, 'each page has its border');
  for (const l of pdf.lines) {
    const right = l.x + widthOf(l.text, l.font, l.size, l.tracking);
    assert.ok(l.x >= 67 && right <= 545 && l.y >= 58 && l.y <= 720, `"${l.text.slice(0, 40)}..." is inside the border`);
  }
  const all = pdf.text.join(' ');
  for (const paragraph of paragraphs) assert.ok(all.includes(paragraph), `${paragraph.slice(0, 13)} is whole`);
  const last = pdf.lines[pdf.lines.length - 1];
  assert.deepEqual([last.text, last.page], ['Acknowledged for Brightside Fund', 2]);
  keep('receipt-two-pages.pdf', bytes);
});

await check('a charity whose sender name was saved empty still sends under its own name', async () => {
  await save(gift({ charity_id: HARD_CHARITY, customer_id: HARD_SPONSOR }));
  assert.equal(mail.sent[0].from, 'St. André’s Children’s Fund – North Texas <receipts@charitytooling.com>');
});

await check('two gifts saved in the same minute get two numbers', async () => {
  const a = await save(gift());
  db.clock = new Date(db.clock.getTime() + 20_000);
  const b = await save(gift({ amount_cents: 5000, reference: '1043' }));
  assert.equal(a.body.receipt_number, '2612101005');
  assert.equal(b.body.receipt_number, '2612101005-2');
  assert.equal(gifts().length, 2);
  assert.equal(mail.sent.length, 2);
});

await check('two saves handed the same number at the same moment: the later one takes the next number', async () => {
  // The number is handed out in one request and the row is written in the
  // next, so two people saving at once can both be handed "2612101005".
  db.raceOnce = { charity_id: CHARITY, customer_id: SPONSOR, amount_cents: 100, method: 'cash', received_date: '2026-12-10' };
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.receipt_number, '2612101005-2');
  assert.equal(new Set(gifts().map((d) => d.receipt_number)).size, 2);
});

await check('an edit keeps the gift, gives it a new number, replaces the stored PDF and emails again', async () => {
  const a = await save(gift());
  const before = Buffer.from(stored(CHARITY, a.body.donation_id));
  db.clock = new Date('2026-12-10T16:20:00Z');
  const b = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }), { user: TEAMMATE });
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.equal(b.body.donation_id, a.body.donation_id);
  assert.equal(b.body.receipt_number, '2612101020');
  const rows = gifts();
  assert.equal(rows.length, 1, 'still one gift');
  assert.equal(rows[0].amount_cents, 30000);
  assert.equal(rows[0].created_by, REP, 'who recorded it does not change');
  assert.equal(rows[0].edited_by, TEAMMATE);
  const after = readPdf(stored(CHARITY, a.body.donation_id));
  assert.ok(after.text.includes('No. 2612101020') && after.text.includes('$300.00'));
  // The new receipt names the one it replaces, in the PDF and in the email.
  // The first receipt, which replaced nothing, said no such thing.
  assert.equal(after.text[after.text.indexOf('No. 2612101020') + 1], 'This replaces receipt #2612101005.', after.text.join(' | '));
  assert.match(mail.sent[1].html, /receipt #2612101020 for \$300\.00 is attached\. This replaces receipt #2612101005\.<\/p>/);
  assert.ok(!readPdf(before).text.some((t) => /replaces/i.test(t)), 'a first receipt replaces nothing');
  assert.ok(!/replaces/i.test(mail.sent[0].html));
  // What an edit leaves behind: the first PDF is gone from storage, and no
  // gift holds the first number any more. Only the donor's first email has them.
  assert.equal(db.uploads.filter((u) => u.key.endsWith(`${a.body.donation_id}.pdf`)).length, 2, 'the same path, written twice');
  assert.notDeepEqual(Buffer.from(stored(CHARITY, a.body.donation_id)), before);
  assert.ok(!gifts().some((d) => d.receipt_number === '2612101005'));
  assert.equal(mail.sent.length, 2);
  assert.equal(mail.sent[1].attachments[0].filename, 'receipt-2612101020.pdf');
  keep('receipt-after-edit.pdf', stored(CHARITY, a.body.donation_id));
});

await check('an edit of a card gift keeps its link to the payment', async () => {
  const a = await save(gift({ method: 'card' }));
  table('donations')[0].stripe_payment_intent_id = 'pi_made_up_0001';
  await save(gift({ method: 'card', donation_id: a.body.donation_id, amount_cents: 26000 }));
  assert.equal(gifts()[0].stripe_payment_intent_id, 'pi_made_up_0001');
});

await check('an edit of a gift that is gone, or is another charity’s, is refused and nothing is sent', async () => {
  const gone = await save(gift({ donation_id: randomUUID() }));
  assert.equal(gone.status, 404, JSON.stringify(gone.body));
  assert.equal(gone.body.error, 'donation-not-found');
  table('donations').push({ id: randomUUID(), charity_id: HARD_CHARITY, customer_id: HARD_SPONSOR, amount_cents: 700, method: 'cash', received_date: '2026-12-01', receipt_number: '2612010900' });
  const theirs = table('donations')[0];
  const crossed = await save(gift({ donation_id: theirs.id }));
  assert.equal(crossed.status, 404, JSON.stringify(crossed.body));
  assert.equal(theirs.amount_cents, 700, 'the other charity’s gift is as it was');
  assert.equal(theirs.receipt_number, '2612010900');
  assert.equal(mail.sent.length, 0);
  assert.equal(db.files.size, 0);
});

await check('when the email is refused, the answer says why and which gift was saved, and a second try makes no second gift', async () => {
  mail.fail = true;
  const a = await save(gift());
  assert.equal(a.status, 502, JSON.stringify(a.body));
  assert.equal(a.body.error, 'receipt-not-sent');
  assert.match(a.body.reason, /domain is not verified/);
  assert.equal(gifts().length, 1, 'the gift itself is saved');
  assert.equal(a.body.donation_id, gifts()[0].id);
  assert.equal(a.body.receipt_number, '2612101005');
  assert.equal(gifts()[0].receipt_sent_at ?? null, null, 'and is not marked as sent');
  assert.equal(table('email_log').length, 0);
  // The app tries again with the gift it was told about.
  mail.fail = false;
  const b = await save(gift({ donation_id: a.body.donation_id }));
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.equal(gifts().length, 1, 'still one gift');
  assert.ok(gifts()[0].receipt_sent_at);
  assert.equal(mail.sent.length, 1);
  // The first number reached nobody, so the receipt that does go replaces nothing.
  assert.equal(b.body.receipt_number, '2612101005-2', 'the second try is numbered afresh');
  assert.ok(!readPdf(stored(CHARITY, a.body.donation_id)).text.some((t) => /replaces/i.test(t)), 'the PDF names no earlier receipt');
  assert.ok(!/replaces/i.test(mail.sent[0].html), 'and neither does the email');
});

await check('an edit whose email is refused, then goes: the donor is told it replaces a receipt, and not by a number they never got', async () => {
  const a = await save(gift());
  assert.equal(a.body.receipt_number, '2612101005');
  // The edit is saved under a new number, and its email is refused.
  db.clock = new Date('2026-12-10T16:20:00Z');
  mail.fail = true;
  const b = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(b.status, 502, JSON.stringify(b.body));
  assert.equal(b.body.receipt_number, '2612101020');
  // The form sends again for the same gift.
  db.clock = new Date('2026-12-10T16:25:00Z');
  mail.fail = false;
  const c = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.receipt_number, '2612101025');
  const pdf = readPdf(stored(CHARITY, a.body.donation_id));
  assert.equal(pdf.text[pdf.text.indexOf('No. 2612101025') + 1], 'This replaces the receipt sent earlier for this gift.', pdf.text.join(' | '));
  assert.ok(!pdf.text.join(' ').includes('2612101020'), 'the number nobody was sent is not named');
  assert.equal(mail.sent.length, 2);
  assert.match(mail.sent[1].html, /is attached\. This replaces the receipt sent earlier for this gift\.<\/p>/);
  assert.ok(!mail.sent[1].html.includes('2612101020'));
  keep('receipt-after-failed-edit.pdf', stored(CHARITY, a.body.donation_id));
  // The next edit is of a receipt that did go, so it is named again.
  db.clock = new Date('2026-12-10T16:40:00Z');
  const d = await save(gift({ donation_id: a.body.donation_id, amount_cents: 31000 }));
  assert.ok(readPdf(stored(CHARITY, d.body.donation_id)).text.includes('This replaces receipt #2612101025.'));
});

await check('a charity that wrote its own receipt email: an edited receipt still says what it replaces, first', async () => {
  const own = table('charities').find((c) => c.id === CHARITY);
  own.cash_subject_template = 'Thank you from {{charity_name}}';
  own.cash_body_template_md = 'Dear {{contact_first_name}},\n\nThank you for your gift of {{amount}}.\n\n{{data_block}}';
  const a = await save(gift());
  assert.equal(mail.sent[0].subject, 'Thank you from Brightside Fund');
  assert.match(mail.sent[0].html, /^<p style="margin:0 0 8px">Dear Avery,<\/p>/, 'a first receipt is the charity’s words alone');
  assert.ok(!/replaces/i.test(mail.sent[0].html));
  db.clock = new Date('2026-12-10T16:20:00Z');
  await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.match(mail.sent[1].html, /^<p style="margin:0 0 8px">This replaces receipt #2612101005\.<\/p>\n<p style="margin:0 0 8px">Dear Avery,<\/p>/);
  assert.equal((mail.sent[1].html.match(/replaces/gi) ?? []).length, 1, 'said once');
});

await check('a sponsor whose primary person has no email: the gift is saved, and its receipt waits', async () => {
  const r = await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000 }));
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error, 'receipt-not-sent', 'the answer a copy of the app from before this change already keeps the gift on');
  assert.equal(r.body.cause, 'no-email');
  assert.match(r.body.reason, /no email address, so the receipt waits/);
  const rows = gifts();
  assert.equal(rows.length, 1, 'the gift is saved');
  assert.equal(r.body.donation_id, rows[0].id);
  assert.equal(r.body.receipt_number, '2612101005');
  assert.deepEqual(
    { amount: rows[0].amount_cents, method: rows[0].method, date: rows[0].received_date, by: rows[0].created_by, sponsor: rows[0].customer_id },
    { amount: 3000, method: 'check', date: '2026-12-10', by: REP, sponsor: NO_EMAIL_SPONSOR },
  );
  assert.equal(rows[0].receipt_sent_at ?? null, null, 'it is not marked as sent');
  assert.equal(rows[0].receipt_storage_path ?? null, null, 'and has no PDF');
  assert.equal(rows[0].edited_at ?? null, null, 'and does not read "edited"');
  assert.equal(db.files.size, 0, 'no receipt is made');
  assert.equal(mail.sent.length, 0);
  assert.equal(table('email_log').length, 0);
});

await check('a receipt that waited goes once the person has an address: one gift, one receipt, replacing nothing', async () => {
  const a = await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000 }));
  assert.equal(a.status, 409, JSON.stringify(a.body));
  // Pressed again with still no address: the same answer, and still one gift.
  const again = await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000, donation_id: a.body.donation_id }));
  assert.equal(again.status, 409, JSON.stringify(again.body));
  assert.equal(again.body.donation_id, a.body.donation_id);
  assert.equal(gifts().length, 1);
  assert.equal(mail.sent.length, 0);
  // Two days on, somebody adds an address and sends the receipt from the gift.
  table('customer_contacts').find((p) => p.customer_id === NO_EMAIL_SPONSOR).email = 'sam@quietstreet.example';
  db.clock = new Date('2026-12-12T18:00:00Z');
  const b = await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000, donation_id: a.body.donation_id }), { user: TEAMMATE });
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.equal(b.body.donation_id, a.body.donation_id);
  assert.equal(b.body.receipt_number, '2612121200');
  const rows = gifts();
  assert.equal(rows.length, 1, 'still one gift');
  assert.ok(rows[0].receipt_sent_at, 'now marked as sent');
  assert.equal(rows[0].created_by, REP, 'recorded by the person who first saved it');
  assert.equal(mail.sent.length, 1);
  assert.equal(mail.sent[0].to, 'sam@quietstreet.example');
  const bytes = stored(CHARITY, a.body.donation_id);
  keep('receipt-that-waited.pdf', bytes);
  const pdf = readPdf(bytes);
  assert.ok(pdf.text.includes('No. 2612121200'), pdf.text.join(' | '));
  assert.deepEqual([under(pdf, 'DATE RECEIVED'), under(pdf, 'DATE ISSUED')], ['December 10, 2026', 'December 12, 2026'], 'received the day it came, issued the day the receipt went');
  assert.ok(pdf.text.includes('Quiet Street Hardware') && pdf.text.includes('sam@quietstreet.example'));
  assert.ok(pdf.text.includes('$30.00'));
  assert.ok(!pdf.text.some((t) => /replaces/i.test(t)), 'no receipt went before, so none is replaced');
  assert.ok(!/replaces/i.test(mail.sent[0].html));
});

await check('an edit of a gift whose person has since lost their address: the edit is saved, and its receipt waits', async () => {
  const a = await save(gift());
  assert.equal(a.status, 200, JSON.stringify(a.body));
  table('customer_contacts').find((p) => p.customer_id === SPONSOR).email = '  ';
  db.clock = new Date('2026-12-10T16:20:00Z');
  const b = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(b.status, 409, JSON.stringify(b.body));
  assert.equal(b.body.cause, 'no-email');
  assert.equal(gifts().length, 1);
  assert.equal(gifts()[0].amount_cents, 30000, 'the edit itself is saved');
  assert.equal(mail.sent.length, 1, 'only the first receipt has gone');
  // With an address again, the receipt goes. The donor holds the first one,
  // and the number the edit was given reached nobody.
  table('customer_contacts').find((p) => p.customer_id === SPONSOR).email = 'avery@harlow.example';
  db.clock = new Date('2026-12-10T16:30:00Z');
  const c = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(c.status, 200, JSON.stringify(c.body));
  const pdf = readPdf(stored(CHARITY, a.body.donation_id));
  assert.ok(pdf.text.includes('This replaces the receipt sent earlier for this gift.'), pdf.text.join(' | '));
  assert.ok(!pdf.text.join(' ').includes('2612101020'));
});

await check('a gift leaves one line in the sponsor’s History, as a note nothing counts as contact', async () => {
  const before = JSON.stringify(table('customers'));
  const r = await save(gift({ amount_cents: 3000 }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(history(), ['Gift of $30 by check, receipt #2612101005 sent.']);
  const note = table('notes')[0];
  assert.deepEqual(
    { charity: note.charity_id, sponsor: note.customer_id, kind: note.kind, by: note.created_by, person: note.contact_id ?? null },
    { charity: CHARITY, sponsor: SPONSOR, kind: 'other', by: REP, person: null },
    'kind "other", by the person who saved it, with no person of the sponsor on it',
  );
  // The database opens an approach, and the app stamps "last contacted" and
  // "last spoke", only for a call, an email or a meeting.
  assert.ok(!['call', 'email', 'meeting'].includes(note.kind));
  assert.equal(JSON.stringify(table('customers')), before, 'the sponsor’s own row is not touched: "Never contacted" stays');
  assert.equal((table('approaches') ?? []).length, 0);
});

await check('History says each time a receipt goes, and what it replaces', async () => {
  const a = await save(gift({ amount_cents: 123456, method: 'cash', reference: undefined }));
  db.clock = new Date('2026-12-10T16:20:00Z');
  await save(gift({ amount_cents: 30050, method: 'ach', reference: '88-A', donation_id: a.body.donation_id }), { user: TEAMMATE });
  assert.deepEqual(history(), [
    'Gift of $1,234.56 in cash, receipt #2612101005 sent.',
    'Receipt #2612101020 sent for the gift of $300.50 by ACH / wire. This replaces receipt #2612101005.',
  ]);
  assert.deepEqual(table('notes').map((n) => n.created_by), [REP, TEAMMATE], 'each line is by the person who pressed the button');
  reset();
  await save(gift({ amount_cents: 5000, method: 'other', reference: undefined }));
  assert.deepEqual(history(), ['Gift of $50, receipt #2612101005 sent.'], 'a gift made some other way names no way');
});

await check('History for a gift whose receipt waits: one line when it is saved, one when the receipt goes, none for a try that fails', async () => {
  const a = await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000 }));
  assert.equal(a.status, 409, JSON.stringify(a.body));
  assert.deepEqual(history(NO_EMAIL_SPONSOR), ['Gift of $30 by check, receipt not sent.']);
  await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000, donation_id: a.body.donation_id }));
  assert.equal(history(NO_EMAIL_SPONSOR).length, 1, 'pressed again with still no address: no second line');
  table('customer_contacts').find((p) => p.customer_id === NO_EMAIL_SPONSOR).email = 'sam@quietstreet.example';
  db.clock = new Date('2026-12-12T18:00:00Z');
  await save(gift({ customer_id: NO_EMAIL_SPONSOR, amount_cents: 3000, donation_id: a.body.donation_id }));
  assert.deepEqual(history(NO_EMAIL_SPONSOR), [
    'Gift of $30 by check, receipt not sent.',
    'Receipt #2612121200 sent for the gift of $30 by check.',
  ]);
  // The same when the mail service refuses the first send.
  reset();
  mail.fail = true;
  const b = await save(gift());
  assert.equal(b.status, 502, JSON.stringify(b.body));
  assert.deepEqual(history(), ['Gift of $250 by check, receipt not sent.']);
  mail.fail = false;
  await save(gift({ donation_id: b.body.donation_id }));
  assert.deepEqual(history(), ['Gift of $250 by check, receipt not sent.', 'Receipt #2612101005-2 sent for the gift of $250 by check.']);
});

await check('a History line the database refuses does not hold up the gift or its receipt', async () => {
  db.refuseNotes = true;
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(gifts().length, 1);
  assert.ok(gifts()[0].receipt_sent_at);
  assert.equal(mail.sent.length, 1);
  assert.equal(history().length, 0);
});

await check('a member of another charity is refused, and nothing is written', async () => {
  const r = await save(gift(), { user: OUTSIDER });
  assert.equal(r.status, 403);
  assert.equal(r.body.error, 'forbidden');
  assert.equal(gifts().length, 0);
  assert.equal(mail.sent.length, 0);
});

await check('a sponsor of another charity cannot be given a gift in this one', async () => {
  const r = await save(gift({ customer_id: OTHER_SPONSOR }));
  assert.equal(r.status, 404, JSON.stringify(r.body));
  assert.equal(r.body.error, 'customer-not-found');
  assert.equal(gifts().length, 0);
  assert.equal(mail.sent.length, 0);
});

await check('a body with a field missing is refused before anything is read', async () => {
  const r = await save({ charity_id: CHARITY, customer_id: SPONSOR, method: 'check', received_date: '2026-12-10' });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'missing-fields');
});

await check('a preview hands back the receipt a save would send, and writes nothing', async () => {
  table('charities').find((c) => c.id === CHARITY).receipt_reply_to_email = 'giving@brightside.example';
  const before = everything();
  const p = await preview(gift({ notes: 'Not for the receipt.' }));
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.deepEqual([p.body.ok, p.body.preview, p.body.would_send, p.body.reason, p.body.replaces_note], [true, true, true, null, null]);
  assert.equal(everything(), before, 'no gift, no number asked for, no file, no email, no line in History');
  const shown = pdfOf(p.body);
  keep('receipt-preview.pdf', shown);
  // The same gift, saved: its receipt and its email are the preview's, but
  // for the number, which is made when the gift is saved.
  const r = await save(gift());
  assert.equal(r.body.receipt_number, '2612101005', JSON.stringify(r.body));
  const numbered = (t) => t.replaceAll('(given when sent)', '2612101005');
  const sent = readPdf(stored(CHARITY, r.body.donation_id));
  const seen = readPdf(shown);
  assert.ok(seen.text.includes('No. (given when sent)'), seen.text.join(' | '));
  assert.deepEqual(seen.text.map(numbered), sent.text);
  assert.deepEqual(
    seen.lines.filter((l) => !l.text.startsWith('No. ')).map((l) => [l.font, l.size, l.x, l.y]),
    sent.lines.filter((l) => !l.text.startsWith('No. ')).map((l) => [l.font, l.size, l.x, l.y]),
    'every other line sits where it will',
  );
  const email = mail.sent[0];
  assert.deepEqual(
    [p.body.email.from, p.body.email.to, p.body.email.reply_to, numbered(p.body.email.subject), numbered(p.body.email.html)],
    [email.from, email.to, email.reply_to, email.subject, email.html],
  );
});

await check('a preview of an edit says what it would replace, and leaves the gift as it was', async () => {
  const a = await save(gift());
  const before = everything();
  db.clock = new Date('2026-12-10T16:20:00Z');
  const p = await preview(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.equal(p.body.replaces_note, 'This replaces receipt #2612101005.');
  const seen = readPdf(pdfOf(p.body));
  assert.equal(seen.text[seen.text.indexOf('No. (given when sent)') + 1], 'This replaces receipt #2612101005.', seen.text.join(' | '));
  assert.ok(seen.text.includes('$300.00'));
  assert.match(p.body.email.html, /This replaces receipt #2612101005\./);
  assert.equal(everything(), before, 'the gift keeps its amount and its number, and nothing more is sent');
  assert.equal(gifts()[0].amount_cents, 25000);
});

await check('a preview for a sponsor whose person has no email says the receipt would wait, and saves nothing', async () => {
  const before = everything();
  const p = await preview(gift({ customer_id: NO_EMAIL_SPONSOR }));
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.deepEqual([p.body.would_send, p.body.pdf_base64, p.body.email], [false, null, null]);
  assert.match(p.body.reason, /no email address\. The gift will be saved, and its receipt will wait/);
  assert.equal(everything(), before);
});

await check('a preview is refused for the reasons a save is', async () => {
  const before = everything();
  const outsider = await preview(gift(), { user: OUTSIDER });
  assert.equal(outsider.status, 403, JSON.stringify(outsider.body));
  assert.ok(!outsider.body.pdf_base64, 'a member of another charity is shown nothing');
  const elsewhere = await preview(gift({ customer_id: OTHER_SPONSOR }));
  assert.deepEqual([elsewhere.status, elsewhere.body.error], [404, 'customer-not-found']);
  const gone = await preview(gift({ donation_id: randomUUID() }));
  assert.deepEqual([gone.status, gone.body.error], [404, 'donation-not-found']);
  const short = await preview({ charity_id: CHARITY, customer_id: SPONSOR, method: 'check', received_date: '2026-12-10' });
  assert.deepEqual([short.status, short.body.error], [400, 'missing-fields']);
  assert.equal(everything(), before);
});

// --- One receipt's edits ----------------------------------------------------------

const EDITS = {
  donor_name: 'The Harlow Family',
  donor_address: 'PO Box 12, Riverton, TX 75010',
  to_email: 'books@harlow.example',
  email_subject: 'Thank you: receipt (given when sent)',
  email_note: 'Avery, thank you for coming by.\nSee you in spring.',
};

await check('a preview with edits shows them on the receipt and its email, says what the boxes start from, and writes nothing', async () => {
  const before = everything();
  const plain = await preview(gift());
  assert.deepEqual([plain.body.edits, plain.body.overrides], [true, null]);
  assert.deepEqual(plain.body.defaults, {
    donor_name: 'Harlow Community Foundation',
    donor_address: '7 Sample Avenue, Riverton, TX 75010',
    to_email: 'avery@harlow.example',
    email_subject: 'Donation receipt #(given when sent) from Brightside Fund',
  });
  const p = await preview(gift({ overrides: EDITS }));
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.deepEqual(p.body.overrides, EDITS);
  assert.deepEqual(p.body.defaults, plain.body.defaults, 'the boxes start from the records, whatever is typed');
  const seen = readPdf(pdfOf(p.body));
  keep('receipt-preview-edited.pdf', pdfOf(p.body));
  const at = seen.text.indexOf('Received with thanks from');
  assert.deepEqual(seen.text.slice(at + 1, at + 4), ['The Harlow Family', 'PO Box 12, Riverton, TX 75010', 'avery@harlow.example'], seen.text.join(' | '));
  assert.ok(!seen.text.includes('Harlow Community Foundation') && !seen.text.includes('7 Sample Avenue, Riverton, TX 75010'));
  assert.equal(p.body.email.to, 'books@harlow.example');
  assert.equal(p.body.email.subject, 'Thank you: receipt (given when sent)');
  assert.ok(p.body.email.html.startsWith('<p style="margin:0 0 12px">Avery, thank you for coming by.<br/>See you in spring.</p>'), p.body.email.html.slice(0, 120));
  assert.ok(p.body.email.html.includes(plain.body.email.html.trim()), 'the message itself is whole, under the note');
  assert.equal(everything(), before);
});

await check('a gift saved with edits: its receipt and email carry them, the gift keeps them, and the sponsor’s record does not change', async () => {
  const sponsorBefore = JSON.stringify([table('customers'), table('customer_contacts')]);
  const r = await save(gift({ overrides: EDITS }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(gifts()[0].receipt_overrides, EDITS);
  const pdf = readPdf(stored(CHARITY, r.body.donation_id));
  assert.ok(pdf.text.includes('The Harlow Family') && pdf.text.includes('PO Box 12, Riverton, TX 75010'), pdf.text.join(' | '));
  keep('receipt-edited.pdf', stored(CHARITY, r.body.donation_id));
  const email = mail.sent[0];
  assert.equal(email.to, 'books@harlow.example');
  assert.equal(email.subject, 'Thank you: receipt 2612101005', 'the number goes where its stand-in was');
  assert.ok(email.html.startsWith('<p style="margin:0 0 12px">Avery, thank you for coming by.<br/>See you in spring.</p>'));
  assert.equal(table('email_log')[0].to_email, 'books@harlow.example');
  assert.equal(JSON.stringify([table('customers'), table('customer_contacts')]), sponsorBefore);
  // The preview a moment before was this receipt, but for the number.
  reset();
  const p = await preview(gift({ overrides: EDITS }));
  const numbered = (t) => t.replaceAll('(given when sent)', '2612101005');
  assert.deepEqual(readPdf(pdfOf(p.body)).text.map(numbered), pdf.text);
  assert.deepEqual([numbered(p.body.email.subject), numbered(p.body.email.html)], [email.subject, email.html]);
});

await check('a gift’s edits are kept by a save that sends none, replaced by one that sends some, and cleared by one that sends them empty', async () => {
  const a = await save(gift({ overrides: EDITS }));
  // A copy of the app from before edits, or a card payment: no `overrides`.
  db.clock = new Date('2026-12-10T16:20:00Z');
  const b = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.deepEqual(gifts()[0].receipt_overrides, EDITS);
  assert.ok(readPdf(stored(CHARITY, a.body.donation_id)).text.includes('The Harlow Family'));
  assert.equal(mail.sent[1].to, 'books@harlow.example');
  // A preview of that gift starts from what it keeps.
  const p = await preview(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.deepEqual(p.body.overrides, EDITS);
  // New edits replace the kept ones whole.
  db.clock = new Date('2026-12-10T16:25:00Z');
  await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000, overrides: { donor_name: 'Harlow Trust' } }));
  assert.deepEqual(gifts()[0].receipt_overrides, { donor_name: 'Harlow Trust' });
  assert.equal(mail.sent[2].to, 'avery@harlow.example');
  // Sent empty, they are cleared, and the receipt is the records' again.
  db.clock = new Date('2026-12-10T16:30:00Z');
  await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000, overrides: { donor_name: '  ' } }));
  assert.equal(gifts()[0].receipt_overrides, null);
  assert.ok(readPdf(stored(CHARITY, a.body.donation_id)).text.includes('Harlow Community Foundation'));
  assert.equal(gifts().length, 1);
});

await check('a sponsor whose person has no email: a receipt sent to an address typed for it goes, and the person’s record stays empty', async () => {
  const p = await preview(gift({ customer_id: NO_EMAIL_SPONSOR, overrides: { to_email: 'office@quietstreet.example' } }));
  assert.deepEqual([p.body.would_send, p.body.email.to, p.body.defaults.to_email], [true, 'office@quietstreet.example', '']);
  const r = await save(gift({ customer_id: NO_EMAIL_SPONSOR, overrides: { to_email: 'office@quietstreet.example' } }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(mail.sent[0].to, 'office@quietstreet.example');
  assert.ok(gifts()[0].receipt_sent_at);
  const pdf = readPdf(stored(CHARITY, r.body.donation_id));
  assert.ok(!pdf.text.some((t) => t.includes('@')), 'the page prints the donor’s own address, and they have none');
  assert.ok(!table('customer_contacts').find((c) => c.customer_id === NO_EMAIL_SPONSOR)?.email);
});

await check('an edit that is not an address is refused, for a preview and for a save, and nothing is written', async () => {
  const before = everything();
  const p = await preview(gift({ overrides: { to_email: 'not an address' } }));
  assert.deepEqual([p.status, p.body.error], [400, 'receipt-edit-not-an-address']);
  const r = await save(gift({ overrides: { to_email: 'two@x.example, three@x.example' } }));
  assert.deepEqual([r.status, r.body.error], [400, 'receipt-edit-not-an-address']);
  assert.equal(everything(), before);
});

await check('edits are only the boxes there are: anything else sent is dropped, and a long one is cut', async () => {
  const r = await save(gift({ overrides: { donor_name: 'x'.repeat(500), amount_cents: 1, html: '<b>no</b>', email_note: 7 } }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(gifts()[0].receipt_overrides, { donor_name: 'x'.repeat(200) });
  assert.equal(gifts()[0].amount_cents, 25000);
});

await check('a database from before edits: a preview says they cannot be made, and gifts save, edit and send as before', async () => {
  db.noEditsColumn = true;
  const p = await preview(gift());
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.deepEqual([p.body.edits, p.body.would_send], [false, true]);
  const a = await save(gift());
  assert.equal(a.status, 200, JSON.stringify(a.body));
  db.clock = new Date('2026-12-10T16:20:00Z');
  const b = await save(gift({ donation_id: a.body.donation_id, amount_cents: 30000 }));
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.equal(mail.sent.length, 2);
  assert.ok(!('receipt_overrides' in gifts()[0]));
});

// --- The charity's logo -----------------------------------------------------------

// What a receipt says, whatever is drawn above it: the lines, and how each is set.
const said = (pdf) => pdf.lines.map((l) => [l.text, l.font, l.size, l.tracking, l.x, l.page]);

await check('a charity with a logo: it is drawn above the charity’s name, and the receipt says what it said', async () => {
  const charity = table('charities').find((c) => c.id === CHARITY);
  Object.assign(charity, { phone: '(555) 010-0100', website: 'brightside.example', receipt_tax_exempt_line: 'Brightside Fund is a 501(c)(3) tax-exempt organization.' });
  const plain = readPdf(pdfOf((await preview(gift())).body));
  assert.equal(logoIn(plain), null, 'no logo, no picture');
  giveLogo();
  const before = everything();
  const p = await preview(gift());
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.equal(everything(), before, 'a preview with a logo writes nothing either');
  const pdf = readPdf(pdfOf(p.body));
  keep('receipt-with-logo.pdf', pdfOf(p.body));

  // What matters is word for word what it was: the charity's details, the
  // donor, the amount, the days, the method, the disclaimer, the tax-exempt
  // line and the signatory, each in the same face, size and place across.
  assert.deepEqual(said(pdf), said(plain));
  for (const t of ['Brightside Fund', '(555) 010-0100 · brightside.example · EIN 12-3456789', '$250.00', 'Check no. 1042', STANDARD_DISCLAIMER, 'Brightside Fund is a 501(c)(3) tax-exempt organization.', 'Jordan Sample, Treasurer']) {
    assert.ok(pdf.text.includes(t), `"${t}" is on it`);
  }
  assert.equal(pdf.pages, 1);

  // The picture: the logo's own bytes, whole, at 150 by 60 points (a quarter
  // of a point to the dot), centred, under the border and clear of the name.
  const logo = logoIn(pdf);
  assert.deepEqual([logo.dots, logo.colours], [[600, 240], 'DeviceRGB']);
  assert.deepEqual(logo.bytes, Buffer.from(LOGO), 'the picture in the file is the logo, byte for byte');
  assert.deepEqual([logo.width, logo.height, logo.x, logo.y], [150, 60, 231, 678]);
  assert.equal(logo.x + logo.width / 2, 306, 'it is centred');
  assert.ok(logo.y + logo.height <= 754.5 - 12, 'it is clear of the border');
  const name = pdf.lines[0];
  assert.equal(name.text, 'Brightside Fund');
  assert.ok(logo.y - (name.y + name.size * 0.7) >= 10, 'and of the name under it');

  // Everything from the name to the wording moves down by the same 47
  // points; the signatory stays at the foot of the page, where it was.
  const moved = pdf.lines.map((l, i) => Math.round((plain.lines[i].y - l.y) * 100) / 100);
  assert.deepEqual(moved, [...Array(pdf.lines.length - 2).fill(47), 0, 0]);
  assert.ok(pdf.lines.every((l) => l.y >= 58 && l.y <= 720));
  assert.equal((pdf.raw.match(/ re\nS\n/g) ?? []).length, 2, 'the border is as it was');
  assert.equal((pdf.raw.match(/ l\nS\n/g) ?? []).length, 4, 'and the four rules');

  // Saved and sent: the receipt in storage and in the email carries it too.
  const r = await save(gift());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const sent = stored(CHARITY, r.body.donation_id);
  assert.deepEqual(Buffer.from(mail.sent[0].attachments[0].content, 'base64'), Buffer.from(sent), 'the PDF in the email is the PDF in storage');
  assert.deepEqual(logoIn(readPdf(sent)).bytes, Buffer.from(LOGO));
  assert.deepEqual(readPdf(sent).text, pdf.text.map((t) => t.replaceAll('(given when sent)', r.body.receipt_number)));
});

await check('a charity with no logo, and a database from before logos: the receipt is the one it was, byte for byte', async () => {
  // The charity's row as it is before the migration: no such column.
  const charity = table('charities').find((c) => c.id === CHARITY);
  assert.ok(!('receipt_logo_path' in charity));
  const was = pdfOf((await preview(gift())).body);
  assert.deepEqual(db.logosAsked, [], 'no file is asked for');
  // After it, with the column empty.
  for (const empty of [null, '', '   ']) {
    charity.receipt_logo_path = empty;
    assert.deepEqual(pdfOf((await preview(gift())).body), was, `with ${JSON.stringify(empty)} in the column`);
  }
  assert.deepEqual(db.logosAsked, [], 'and still none is asked for');
  // A file with no picture in it is plain text from end to end, as it was.
  assert.ok(was.every((b) => b < 0x80), 'every byte is plain ASCII');
  assert.ok(Buffer.from(was).toString('latin1').startsWith('%PDF-1.4\n1 0 obj'));
});

await check('a logo that cannot be used never holds a receipt up: the receipt goes as it would with none', async () => {
  const was = pdfOf((await preview(gift())).body);
  const frame = Buffer.from(LOGO).indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > -1);
  // A comment of 65,533 bytes, nine times over: a sound JPEG of more than 512 KB.
  const comment = Buffer.concat([Buffer.from([0xff, 0xfe, 0xff, 0xff]), Buffer.alloc(65533, 0x20)]);
  const cases = {
    'the file is gone': () => giveLogo(LOGO, { file: false }),
    'the file is a PNG': () => giveLogo(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...LOGO.slice(8)])),
    'the file is a JPEG cut short': () => giveLogo(LOGO.slice(0, LOGO.length - 200)),
    'the file is a JPEG of more than 512 KB': () => giveLogo(new Uint8Array(Buffer.concat([Buffer.from(LOGO.slice(0, 2)), ...Array(9).fill(comment), Buffer.from(LOGO.slice(2))]))),
    'the file is a four-colour JPEG': () => giveLogo(Uint8Array.from(LOGO, (b, i) => (i === frame + 9 ? 4 : b))),
    'the file is a JPEG of 4,000 dots across': () => giveLogo(Uint8Array.from(LOGO, (b, i) => (i === frame + 7 ? 0x0f : i === frame + 8 ? 0xa0 : b))),
    'the file is empty': () => giveLogo(new Uint8Array(0)),
    'the path is in another charity’s folder': () => giveLogo(LOGO, { folder: OTHER_CHARITY }),
    'the path is no folder at all': () => { giveLogo(); table('charities').find((c) => c.id === CHARITY).receipt_logo_path = 'logo-made-up.jpg'; },
    'storage does not answer': () => { giveLogo(); db.logoStore = 'throws'; },
    'storage never answers': () => { giveLogo(); db.logoStore = 'hangs'; },
  };
  // The four seconds a receipt waits for its logo pass at once here.
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...rest) => realTimeout(fn, ms >= 1000 ? 5 : ms, ...rest);
  try {
    for (const [name, arrange] of Object.entries(cases)) {
      reset();
      arrange();
      const p = await preview(gift());
      assert.equal(p.status, 200, `${name}: ${JSON.stringify(p.body).slice(0, 200)}`);
      assert.deepEqual(pdfOf(p.body), was, `${name}: the receipt is the one with no logo, byte for byte`);
      const r = await save(gift());
      assert.equal(r.status, 200, `${name}: ${JSON.stringify(r.body)}`);
      assert.equal(mail.sent.length, 1, `${name}: the receipt is sent`);
      assert.equal(logoIn(readPdf(stored(CHARITY, r.body.donation_id))), null, `${name}: with no picture`);
    }
  } finally {
    globalThis.setTimeout = realTimeout;
  }
  // The folder that is not the charity's own is never asked for.
  reset();
  giveLogo(LOGO, { folder: OTHER_CHARITY });
  await preview(gift());
  assert.deepEqual(db.logosAsked, []);
});

await check('a logo on a receipt with long wording, and on one of two pages: drawn once, on the first, and no line lost', async () => {
  giveLogo(LOGO, { charity: HARD_CHARITY });
  const hard = gift({ charity_id: HARD_CHARITY, customer_id: HARD_SPONSOR });
  const long = readPdf(pdfOf((await preview(hard)).body));
  assert.equal(long.pages, 1);
  assert.ok(logoIn(long));
  keep('receipt-with-logo-long-wording.pdf', Buffer.from(long.raw, 'latin1'));
  table('charities').find((c) => c.id === HARD_CHARITY).receipt_logo_path = null;
  assert.deepEqual(said(long), said(readPdf(pdfOf((await preview(hard)).body))));

  const paragraphs = Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1}. ${LONG_DISCLAIMER.split('\n')[0]}`);
  table('charities').find((c) => c.id === CHARITY).receipt_disclaimer = paragraphs.join('\n');
  const without = readPdf(pdfOf((await preview(gift())).body));
  giveLogo();
  const bytes = pdfOf((await preview(gift())).body);
  const pdf = readPdf(bytes);
  keep('receipt-with-logo-two-pages.pdf', bytes);
  assert.equal(pdf.pages, 2);
  assert.ok(logoIn(pdf));
  assert.deepEqual(pdf.text.join(' '), without.text.join(' '), 'word for word what it says with no logo');
  for (const l of pdf.lines) {
    const right = l.x + widthOf(l.text, l.font, l.size, l.tracking);
    assert.ok(l.x >= 67 && right <= 545 && l.y >= 58 && l.y <= 720, `"${l.text.slice(0, 40)}..." is inside the border`);
  }
  const last = pdf.lines[pdf.lines.length - 1];
  assert.deepEqual([last.text, last.page], ['Acknowledged for Brightside Fund', 2]);
});

await check('a small logo is drawn at its own size, not blown up, and a tall one fits its box', async () => {
  // The same picture, said to be 100 by 40 dots, then 240 by 600: only the
  // size written in the file changes, which is all the page reads.
  const frame = Buffer.from(LOGO).indexOf(Buffer.from([0xff, 0xc0]));
  const sized = (w, h) => Uint8Array.from(LOGO, (b, i) => (
    i === frame + 5 ? h >> 8 : i === frame + 6 ? h & 0xff : i === frame + 7 ? w >> 8 : i === frame + 8 ? w & 0xff : b
  ));
  giveLogo(sized(100, 40));
  const small = logoIn(readPdf(pdfOf((await preview(gift())).body)));
  assert.deepEqual([small.width, small.height, small.x, small.y], [100, 40, 256, 698]);
  giveLogo(sized(240, 600));
  const tall = logoIn(readPdf(pdfOf((await preview(gift())).body)));
  assert.deepEqual([tall.width, tall.height, tall.x, tall.y], [24, 60, 294, 678]);
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (written.length) {
  console.log('\nReceipts written, to open and read:');
  for (const f of written) console.log(`  ${f}`);
}
if (failed.length) process.exit(1);
