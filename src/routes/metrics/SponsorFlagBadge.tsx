import type { SponsorFlag, SponsorFlagKind } from '@/lib/sponsorFlags';

// Solid, so a badge reads the same on a plain row and over the ledger's green.
export const FLAG_TONE: Record<SponsorFlagKind, string> = {
  closed: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  gap: 'bg-ink-200 text-ink-700 dark:bg-ink-700 dark:text-ink-100',
  unconfirmed: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
};

// "Closed 2023", "Unconfirmed": beside a sponsor's name in the table.
export function SponsorFlagBadge({ flag }: { flag: SponsorFlag }) {
  return (
    <span
      title={flag.detail}
      className={`shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${FLAG_TONE[flag.kind]}`}
    >
      {flag.label}
    </span>
  );
}
