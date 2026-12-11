import { sponsorFlags, type SponsorFlag, type SponsorFlagKind, type StatusRow } from '@/lib/sponsorFlags';

// What the DAF data says about a sponsor besides its figures, drawn the same
// way wherever a sponsor is shown: the DAF Metrics table and its sponsor
// window, and a DAF sponsor's window on Search. `sponsorFlags.ts` reads the
// words; a sponsor with no status loaded draws nothing here.

// Solid, so a badge reads the same on a plain row and over the ledger's green.
export const FLAG_TONE: Record<SponsorFlagKind, string> = {
  closed: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  gap: 'bg-ink-200 text-ink-700 dark:bg-ink-700 dark:text-ink-100',
  unconfirmed: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
};

// "Closed 2023", "Unconfirmed": beside a sponsor's name in a table, or, a
// size up, among the badges at the top of a window.
export function SponsorFlagBadge({ flag, size = 'row' }: { flag: SponsorFlag; size?: 'row' | 'window' }) {
  return (
    <span
      title={flag.detail}
      className={[
        'shrink-0 whitespace-nowrap rounded-full font-semibold',
        size === 'row' ? 'px-1.5 py-0.5 text-[10px] leading-none' : 'px-2 py-0.5 text-[11px]',
        FLAG_TONE[flag.kind],
      ].join(' ')}
    >
      {flag.label}
    </span>
  );
}

// In a sponsor's window, above its figures and well above Add to ledger: a
// plain sentence for each flag, then the data's own words. Nothing at all for
// a sponsor with no status.
export function SponsorStatusNote({ row }: { row: StatusRow | null | undefined }) {
  if (!row) return null;
  const flags = sponsorFlags(row);
  const words = [row.operating_status, row.vetted_status].filter(
    (v): v is string => !!v && v.trim() !== '',
  );
  if (flags.length === 0 && words.length === 0) return null;
  return (
    <div className="space-y-2">
      {flags.map((f) => (
        <p key={f.kind} className={`rounded-lg px-3 py-2 text-xs font-medium ${FLAG_TONE[f.kind]}`}>
          {f.detail}
        </p>
      ))}
      {words.length > 0 && (
        <p className="text-xs text-ink-500 dark:text-ink-400">Status in the data: {words.join(' · ')}</p>
      )}
    </div>
  );
}
