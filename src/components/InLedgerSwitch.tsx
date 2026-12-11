// The one green that says "in your ledger": washed across a row, and filling
// the In ledger switch above the list, so the switch is also the key to the
// rows. See-through, so the page shows under it in both themes, and strong
// enough to be seen at a glance (the person asked for it much stronger than
// the first 10% and 15%). At this strength a row's usual greys and coloured
// words are too dim over it, so an in-ledger row draws each one step darker
// on the light page and one step lighter on the dark one: the ON_WASH classes
// in Search.tsx, and `onLedgerWash` in metricBands.ts for DAF Metrics. With
// those, every word on a green row is 5.2 to 1 or better.
export const LEDGER_WASH = 'bg-emerald-500/[0.30] dark:bg-emerald-500/[0.35]';

// The switch above the list, and the key to the rows' green: pressed, it is
// filled with that green and rows already in the ledger are drawn in it; not
// pressed, it is an outline with no tick and they are left out. The pill is
// the Ledger page's Show archived pill, in green. Search and DAF Metrics both
// use it.
export function InLedgerSwitch({
  on,
  count,
  onToggle,
  noun = 'results',
  countNote = 'loaded',
}: {
  on: boolean;
  // How many of the rows are in the ledger; null while the list is loading.
  count: number | null;
  onToggle: () => void;
  // What the list holds, in the plural: "results" on Search, "sponsors" on
  // DAF Metrics.
  noun?: string;
  // What the number counts, for a screen reader: "loaded" on Search, where
  // only part of the list has come from the server.
  countNote?: string;
}) {
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      aria-label={`Show ${noun} in ledger${count != null ? `, ${count.toLocaleString()} ${countNote}` : ''}`}
      title={
        on
          ? `${Noun} already in your ledger are shown in this green. Press to hide them.`
          : `${Noun} already in your ledger are hidden. Press to show them.`
      }
      className={[
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors sm:ml-auto',
        on
          ? `border-emerald-600/60 text-emerald-900 hover:border-emerald-600 dark:border-emerald-400/60 dark:text-emerald-100 dark:hover:border-emerald-400 ${LEDGER_WASH}`
          : 'border-ink-300 text-ink-700 hover:bg-ink-100 dark:border-ink-600 dark:text-ink-200 dark:hover:bg-ink-800',
      ].join(' ')}
    >
      {/* Pressed, it reads "✓ In ledger", the words the pill on each row used
          to carry. Not pressed, the tick goes with the green. */}
      {on && <span aria-hidden="true">✓</span>}
      In ledger
      {count != null && <span className="tabular-nums opacity-70">{count.toLocaleString()}</span>}
    </button>
  );
}
