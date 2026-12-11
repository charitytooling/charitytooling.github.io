// The Ledger's filters and its sort, free of React and Supabase, so the rules
// can be read and checked on their own (scripts/ledger-view-check.mjs).
//
// Everything here works in the browser over the list the page has already
// loaded: no filter or sort asks the database for anything.

import { assetRevenueTier, type RatioKind } from '@/lib/bmfLookups';
import { compactMoney } from '@/lib/format';
import { FIT_LABEL, FIT_OPTIONS, type Fit } from '@/lib/fit';
import type { LockFilter } from '@/lib/approaches';

// What the filters and the sort read from a sponsor. A row from `customers`
// with its people has all of it.
export type LedgerCustomer = {
  id: string;
  display_name: string | null;
  website: string | null;
  city?: string | null;
  state: string | null;
  ein?: string | null;
  tags: string[] | null;
  fit?: Fit | null;
  fit_note?: string | null;
  filing_revenue: number | null;
  filing_assets: number | null;
  filing_phone?: string | null;
  website_phone?: string | null;
  last_contacted_at: string | null;
  archived_at: string | null;
  created_at: string;
  customer_contacts?:
    | {
        first_name: string | null;
        last_name: string | null;
        title?: string | null;
        email: string | null;
        phone: string | null;
        note: string | null;
      }[]
    | null;
};

// ---- Sort -------------------------------------------------------------------

export type LedgerSort =
  | 'name'
  | 'revenue_high'
  | 'revenue_low'
  | 'ratio_high'
  | 'contact_oldest'
  | 'contact_newest'
  | 'never_first'
  | 'due_soonest'
  | 'newest_added';

export const DEFAULT_SORT: LedgerSort = 'name';

// `label` is the line in the menu. `short` is what fits on the button at phone
// width.
export const LEDGER_SORTS: { value: LedgerSort; label: string; short: string }[] = [
  { value: 'name', label: 'Name, A to Z', short: 'Name' },
  { value: 'revenue_high', label: 'Revenue, highest first', short: 'Rev high' },
  { value: 'revenue_low', label: 'Revenue, lowest first', short: 'Rev low' },
  { value: 'ratio_high', label: 'Assets to revenue, highest first', short: 'Ratio' },
  { value: 'contact_oldest', label: 'Last contacted, oldest first', short: 'Oldest' },
  { value: 'contact_newest', label: 'Last contacted, newest first', short: 'Newest' },
  { value: 'never_first', label: 'Never contacted first', short: 'Never' },
  { value: 'due_soonest', label: 'Follow-up due soonest', short: 'Due' },
  { value: 'newest_added', label: 'Newest added', short: 'Added' },
];

export function isLedgerSort(v: unknown): v is LedgerSort {
  return LEDGER_SORTS.some((s) => s.value === v);
}

export function sortLabel(sort: LedgerSort): { label: string; short: string } {
  return LEDGER_SORTS.find((s) => s.value === sort) ?? LEDGER_SORTS[0];
}

// ---- Filters ----------------------------------------------------------------

// A record's fit as the filter sees it: one of the three verdicts, or 'none'
// for a record nobody has judged yet.
export type FitFilter = Fit | 'none';

export const FIT_FILTER_OPTIONS: { value: FitFilter; label: string }[] = [
  ...FIT_OPTIONS.map((f) => ({ value: f as FitFilter, label: FIT_LABEL[f] })),
  { value: 'none', label: 'Not judged' },
];

// The classes of the assets to revenue figure that a row shows in colour.
export type RatioClass = Exclude<RatioKind, 'assets-only'>;

export const RATIO_OPTIONS: { value: RatioClass; label: string; hint: string }[] = [
  { value: 'endowed', label: 'Endowed', hint: '5× and over' },
  { value: 'reserve-rich', label: 'Reserve-rich', hint: '1.5× to 5×' },
  { value: 'balanced', label: 'Balanced', hint: '0.5× to 1.5×' },
  { value: 'lean', label: 'Lean', hint: 'under 0.5×' },
];

export type ContactFilter =
  | 'all'
  | 'never'
  | 'contacted'
  | 'recent30'
  | 'over90'
  | 'over180'
  | 'over365';

export const CONTACT_OPTIONS: { value: ContactFilter; label: string; chip: string }[] = [
  { value: 'all', label: 'Any', chip: '' },
  { value: 'never', label: 'Never', chip: 'Never contacted' },
  { value: 'contacted', label: 'Contacted', chip: 'Contacted' },
  { value: 'recent30', label: 'In the last 30 days', chip: 'Contacted in the last 30 days' },
  { value: 'over90', label: 'Over 90 days ago', chip: 'Last contact over 90 days ago' },
  { value: 'over180', label: 'Over 6 months ago', chip: 'Last contact over 6 months ago' },
  { value: 'over365', label: 'Over a year ago', chip: 'Last contact over a year ago' },
];

export type FollowUpFilter = 'all' | 'open' | 'overdue' | 'none';

export const FOLLOW_UP_OPTIONS: { value: FollowUpFilter; label: string; chip: string }[] = [
  { value: 'all', label: 'Any', chip: '' },
  { value: 'open', label: 'Has one open', chip: 'Open follow-up' },
  { value: 'overdue', label: 'Overdue', chip: 'Overdue follow-up' },
  { value: 'none', label: 'None open', chip: 'No open follow-up' },
];

export type ReachFilter = 'all' | 'phone' | 'email' | 'neither';

export const REACH_OPTIONS: { value: ReachFilter; label: string; chip: string }[] = [
  { value: 'all', label: 'Any', chip: '' },
  { value: 'phone', label: 'Has a phone', chip: 'Has a phone' },
  { value: 'email', label: 'Has an email', chip: 'Has an email' },
  { value: 'neither', label: 'No phone or email', chip: 'No phone or email' },
];

export const LOCK_OPTIONS: { value: LockFilter; label: string; chip: string }[] = [
  { value: 'all', label: 'All', chip: '' },
  { value: 'mine', label: 'Me', chip: 'Account man: me' },
  { value: 'teammate', label: 'A teammate', chip: 'Account man: a teammate' },
  { value: 'nobody', label: 'Nobody', chip: 'Account man: nobody' },
];

export type LedgerFilters = {
  tags: string[];
  states: string[];
  fit: FitFilter[];
  // Revenue on the latest filing, in dollars. Null is no limit on that side.
  revenueMin: number | null;
  revenueMax: number | null;
  ratio: RatioClass[];
  contact: ContactFilter;
  followUp: FollowUpFilter;
  reach: ReachFilter;
  // Card #6: who is approaching the sponsor.
  lock: LockFilter;
};

export const NO_FILTERS: LedgerFilters = {
  tags: [],
  states: [],
  fit: [],
  revenueMin: null,
  revenueMax: null,
  ratio: [],
  contact: 'all',
  followUp: 'all',
  reach: 'all',
  lock: 'all',
};

// ---- The revenue range ------------------------------------------------------

// The figures run from thousands to billions, so the slider moves in steps of
// 1, 2.5 and 5 in each power of ten and not along a straight line: a straight
// line from $0 to $10b would put every sponsor under $100m in its first
// hundredth.
export const REVENUE_STOPS: number[] = (() => {
  const out: number[] = [];
  for (let p = 10_000; p < 10_000_000_000; p *= 10) out.push(p, p * 2.5, p * 5);
  out.push(10_000_000_000);
  return out;
})();

// The slider's places: 0 is "no lowest", 1 to REVENUE_STOPS.length are the
// stops, and the last is "no highest".
export const REVENUE_LAST_PLACE = REVENUE_STOPS.length + 1;

// The place on the slider for a lowest or highest revenue, and back.
export function revenuePlace(value: number | null, side: 'min' | 'max'): number {
  if (value == null) return side === 'min' ? 0 : REVENUE_LAST_PLACE;
  let best = 0;
  for (let i = 0; i < REVENUE_STOPS.length; i++) {
    if (Math.abs(REVENUE_STOPS[i] - value) < Math.abs(REVENUE_STOPS[best] - value)) best = i;
  }
  return best + 1;
}

export function revenueAtPlace(place: number): number | null {
  if (place <= 0 || place >= REVENUE_LAST_PLACE) return null;
  return REVENUE_STOPS[place - 1];
}

// A stop in words: "$10k", "$2.5m", "$1b". The rows' own figures keep a
// decimal place ("$1.0m"); a round stop reads better without it.
export function revenueStopWords(value: number): string {
  return compactMoney(value).replace(/\.0(?=\D|$)/, '');
}

// The chosen range in words: "$1m to $50m", "$1m and over", "Up to $50m".
export function revenueRangeWords(min: number | null, max: number | null): string {
  if (min == null && max == null) return 'Any revenue';
  if (min == null) return `Up to ${revenueStopWords(max!)}`;
  if (max == null) return `${revenueStopWords(min)} and over`;
  return `${revenueStopWords(min)} to ${revenueStopWords(max)}`;
}

// ---- A sponsor as the filters and the sort read it --------------------------

export type LedgerRow<C extends LedgerCustomer> = {
  customer: C;
  // Its place in the list as loaded, which is by name. Every sort falls back
  // to it, so sponsors that tie stay in name order.
  place: number;
  revenue: number | null;
  ratio: number | null;
  ratioKind: RatioKind | null;
  contactedMs: number | null;
  addedMs: number;
  hasPhone: boolean;
  hasEmail: boolean;
  // Everything the search box looks through, in lower case.
  haystack: string;
  // The digits of every phone number, so "512 555" finds "(512) 555-0142".
  phoneDigits: string;
};

function has(s: string | null | undefined): boolean {
  return !!s && s.trim() !== '';
}

function ms(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

// Worked out once for the loaded list, not on every keystroke.
export function toLedgerRows<C extends LedgerCustomer>(customers: readonly C[]): LedgerRow<C>[] {
  return customers.map((c, place) => {
    const contacts = c.customer_contacts ?? [];
    const tier = assetRevenueTier(c.filing_revenue, c.filing_assets);
    const phones = [c.filing_phone, c.website_phone, ...contacts.map((p) => p.phone)].filter(has) as string[];
    const parts: (string | null | undefined)[] = [
      c.display_name,
      c.website,
      c.city,
      c.ein,
      c.fit_note,
      ...(c.tags ?? []),
      ...phones,
    ];
    for (const p of contacts) parts.push(p.first_name, p.last_name, p.title, p.email, p.note);
    return {
      customer: c,
      place,
      revenue: typeof c.filing_revenue === 'number' ? c.filing_revenue : null,
      ratio: tier?.ratio ?? null,
      ratioKind: tier?.kind ?? null,
      contactedMs: ms(c.last_contacted_at),
      addedMs: ms(c.created_at) ?? 0,
      hasPhone: phones.length > 0,
      hasEmail: contacts.some((p) => has(p.email)),
      haystack: parts.filter(Boolean).join(' ').toLowerCase(),
      phoneDigits: phones.map((p) => p.replace(/\D/g, '')).join(' '),
    };
  });
}

// ---- Filtering --------------------------------------------------------------

const DAY_MS = 86_400_000;

export type FilterContext<C extends LedgerCustomer> = {
  filters: LedgerFilters;
  search: string;
  // Each sponsor's earliest open follow-up, as a time. Undefined while it loads.
  followUpDue: ReadonlyMap<string, number> | undefined;
  // Whether a sponsor passes the Account man filter. Null when the database
  // has no approaches yet, and the filter is then left out.
  matchesLock: ((c: C, lock: LockFilter) => boolean) | null;
  nowMs: number;
  // Midnight this morning, local time: a follow-up due before it is overdue.
  startOfTodayMs: number;
};

export function filterLedgerRows<C extends LedgerCustomer>(
  rows: readonly LedgerRow<C>[],
  ctx: FilterContext<C>,
): LedgerRow<C>[] {
  const f = ctx.filters;
  const tags = f.tags.length ? new Set(f.tags) : null;
  const states = f.states.length ? new Set(f.states) : null;
  const fit = f.fit.length ? new Set<FitFilter>(f.fit) : null;
  const ratio = f.ratio.length ? new Set<RatioKind>(f.ratio) : null;
  const ranged = f.revenueMin != null || f.revenueMax != null;
  const q = ctx.search.trim().toLowerCase();
  // A search that is a phone number, however it is typed, is matched on its
  // digits too.
  const qDigits = /^[\d\s().+-]+$/.test(q) ? q.replace(/\D/g, '') : '';
  const due = ctx.followUpDue;
  const lock = ctx.matchesLock && f.lock !== 'all' ? ctx.matchesLock : null;

  return rows.filter((r) => {
    const c = r.customer;
    if (tags && !(c.tags ?? []).some((t) => tags.has(t))) return false;
    if (states && !(c.state != null && states.has(c.state))) return false;
    if (fit && !fit.has(c.fit ?? 'none')) return false;
    if (ranged) {
      // A sponsor with no revenue on file cannot be said to be in the range.
      if (r.revenue == null) return false;
      if (f.revenueMin != null && r.revenue < f.revenueMin) return false;
      if (f.revenueMax != null && r.revenue > f.revenueMax) return false;
    }
    if (ratio && !(r.ratioKind != null && ratio.has(r.ratioKind))) return false;

    if (f.contact !== 'all') {
      const t = r.contactedMs;
      if (f.contact === 'never') {
        if (t != null) return false;
      } else {
        if (t == null) return false;
        const age = ctx.nowMs - t;
        if (f.contact === 'recent30' && age > 30 * DAY_MS) return false;
        if (f.contact === 'over90' && age <= 90 * DAY_MS) return false;
        if (f.contact === 'over180' && age <= 180 * DAY_MS) return false;
        if (f.contact === 'over365' && age <= 365 * DAY_MS) return false;
      }
    }

    if (f.followUp !== 'all') {
      const d = due?.get(c.id);
      if (f.followUp === 'open' && d == null) return false;
      if (f.followUp === 'none' && d != null) return false;
      if (f.followUp === 'overdue' && !(d != null && d < ctx.startOfTodayMs)) return false;
    }

    if (f.reach === 'phone' && !r.hasPhone) return false;
    if (f.reach === 'email' && !r.hasEmail) return false;
    if (f.reach === 'neither' && (r.hasPhone || r.hasEmail)) return false;

    if (lock && !lock(c, f.lock)) return false;

    if (q) {
      const byText = r.haystack.includes(q);
      const byDigits = qDigits.length >= 3 && r.phoneDigits.includes(qDigits);
      if (!byText && !byDigits) return false;
    }
    return true;
  });
}

// ---- Sorting ----------------------------------------------------------------

// A sponsor with nothing to sort on (no revenue on file, never contacted, no
// follow-up) goes after every sponsor that has it, whichever way the sort
// runs, and those stay in name order.
function byNumber<C extends LedgerCustomer>(
  value: (r: LedgerRow<C>) => number | null,
  dir: 1 | -1,
): (a: LedgerRow<C>, b: LedgerRow<C>) => number {
  return (a, b) => {
    const x = value(a);
    const y = value(b);
    if (x == null || y == null) {
      if (x == null && y == null) return a.place - b.place;
      return x == null ? 1 : -1;
    }
    if (x !== y) return x < y ? -dir : dir;
    return a.place - b.place;
  };
}

export function sortLedgerRows<C extends LedgerCustomer>(
  rows: readonly LedgerRow<C>[],
  sort: LedgerSort,
  followUpDue?: ReadonlyMap<string, number>,
): LedgerRow<C>[] {
  const list = [...rows];
  switch (sort) {
    case 'name':
      return list.sort((a, b) => a.place - b.place);
    case 'revenue_high':
      return list.sort(byNumber((r) => r.revenue, -1));
    case 'revenue_low':
      return list.sort(byNumber((r) => r.revenue, 1));
    case 'ratio_high':
      return list.sort(byNumber((r) => r.ratio, -1));
    case 'contact_oldest':
      return list.sort(byNumber((r) => r.contactedMs, 1));
    case 'contact_newest':
      return list.sort(byNumber((r) => r.contactedMs, -1));
    case 'never_first':
      // Never contacted, by name, and then the longest since contact.
      return list.sort((a, b) => {
        const an = a.contactedMs == null;
        const bn = b.contactedMs == null;
        if (an !== bn) return an ? -1 : 1;
        if (an) return a.place - b.place;
        return a.contactedMs! - b.contactedMs! || a.place - b.place;
      });
    case 'due_soonest':
      return list.sort(byNumber((r) => followUpDue?.get(r.customer.id) ?? null, 1));
    case 'newest_added':
      return list.sort((a, b) => b.addedMs - a.addedMs || a.place - b.place);
  }
}

// ---- The filters that are on, as chips --------------------------------------

export type FilterChip = {
  key: string;
  label: string;
  // The filters with this one taken off.
  remove: (f: LedgerFilters) => LedgerFilters;
};

export function activeFilterChips(
  f: LedgerFilters,
  opts: { hasApproaches: boolean },
): FilterChip[] {
  const chips: FilterChip[] = [];
  for (const t of f.tags) {
    chips.push({ key: `tag:${t}`, label: t, remove: (x) => ({ ...x, tags: x.tags.filter((v) => v !== t) }) });
  }
  for (const s of f.states) {
    chips.push({ key: `state:${s}`, label: s, remove: (x) => ({ ...x, states: x.states.filter((v) => v !== s) }) });
  }
  if (f.revenueMin != null || f.revenueMax != null) {
    chips.push({
      key: 'revenue',
      label: revenueRangeWords(f.revenueMin, f.revenueMax),
      remove: (x) => ({ ...x, revenueMin: null, revenueMax: null }),
    });
  }
  for (const r of f.ratio) {
    chips.push({
      key: `ratio:${r}`,
      label: RATIO_OPTIONS.find((o) => o.value === r)?.label ?? r,
      remove: (x) => ({ ...x, ratio: x.ratio.filter((v) => v !== r) }),
    });
  }
  for (const v of f.fit) {
    chips.push({
      key: `fit:${v}`,
      label: FIT_FILTER_OPTIONS.find((o) => o.value === v)?.label ?? v,
      remove: (x) => ({ ...x, fit: x.fit.filter((y) => y !== v) }),
    });
  }
  if (f.contact !== 'all') {
    chips.push({
      key: 'contact',
      label: CONTACT_OPTIONS.find((o) => o.value === f.contact)?.chip ?? f.contact,
      remove: (x) => ({ ...x, contact: 'all' }),
    });
  }
  if (f.followUp !== 'all') {
    chips.push({
      key: 'followUp',
      label: FOLLOW_UP_OPTIONS.find((o) => o.value === f.followUp)?.chip ?? f.followUp,
      remove: (x) => ({ ...x, followUp: 'all' }),
    });
  }
  if (f.reach !== 'all') {
    chips.push({
      key: 'reach',
      label: REACH_OPTIONS.find((o) => o.value === f.reach)?.chip ?? f.reach,
      remove: (x) => ({ ...x, reach: 'all' }),
    });
  }
  if (opts.hasApproaches && f.lock !== 'all') {
    chips.push({
      key: 'lock',
      label: LOCK_OPTIONS.find((o) => o.value === f.lock)?.chip ?? f.lock,
      remove: (x) => ({ ...x, lock: 'all' }),
    });
  }
  return chips;
}

// ---- The states, most sponsors first ----------------------------------------

export function stateCounts(customers: readonly LedgerCustomer[]): { state: string; count: number }[] {
  const m = new Map<string, number>();
  for (const c of customers) if (c.state) m.set(c.state, (m.get(c.state) ?? 0) + 1);
  return [...m.entries()]
    .map(([state, count]) => ({ state, count }))
    .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
}
