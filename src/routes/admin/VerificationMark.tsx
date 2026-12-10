import type { VerificationStatus } from '@/lib/verification';

const TONES: Record<VerificationStatus['tone'], string> = {
  good: 'border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-400',
  warn: 'border-amber-600/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  bad: 'border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-400',
  quiet: 'border-ink-200 bg-ink-100 text-ink-600 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300',
};

// Where a charity's verification stands, as one mark (to-do card #16):
// verified until a day, due, overdue, below 95%, never checked, or a sandbox.
// It flags and does not lock.
export function VerificationMark({ status }: { status: VerificationStatus | undefined }) {
  if (!status) return null;
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONES[status.tone]}`}
    >
      {status.label}
    </span>
  );
}
