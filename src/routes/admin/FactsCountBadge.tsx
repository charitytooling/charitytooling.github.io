// A charity's count of facts still empty, as the lists of charities show it
// (to-do card #8). Nothing until the count is known.
export function FactsCountBadge({ empty }: { empty: number | undefined }) {
  if (empty === undefined) return null;
  if (empty === 0) {
    return <span className="shrink-0 text-xs text-green-700 dark:text-green-400">Facts complete</span>;
  }
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-600/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
      {empty} {empty === 1 ? 'fact' : 'facts'} empty
    </span>
  );
}
