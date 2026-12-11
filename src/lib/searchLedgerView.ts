// The Search page's "In ledger" switch: which of the loaded results are drawn,
// and what the count line says about the rest.
//
// The list comes from the server a page at a time, out of several hundred
// thousand organizations, and the server does not know the switch. So the
// rows already in the charity's ledger are taken out here, in the browser,
// from what has loaded. Kept free of React so it can be checked on its own:
//
//   node scripts/search-ledger-view-check.mjs

export interface LedgerView<T> {
  // The rows to draw, in the order they came.
  visible: T[];
  // How many of the loaded rows are in the ledger, drawn or not.
  inLedger: number;
  // How many of the loaded rows are not drawn.
  hidden: number;
}

// `showInLedger` is the switch. `stayed` holds the rows added to the ledger
// while the switch was off: they stay where they are, in the ledger's green,
// so a row does not vanish under the finger that swiped it. They go with the
// others the next time the switch is turned or the search changes.
export function ledgerView<T extends { ein: string }>(
  rows: readonly T[],
  isInLedger: (ein: string) => boolean,
  showInLedger: boolean,
  stayed: ReadonlySet<string>,
): LedgerView<T> {
  const visible: T[] = [];
  let inLedger = 0;
  let hidden = 0;
  for (const row of rows) {
    if (!isInLedger(row.ein)) {
      visible.push(row);
      continue;
    }
    inLedger++;
    if (showInLedger || stayed.has(row.ein)) visible.push(row);
    else hidden++;
  }
  return { visible, inLedger, hidden };
}

// The line under the search box. `shown` is what is drawn, so it stays true
// when rows are hidden, and the hidden ones are counted beside it.
export function shownLine(shown: number, total: number, hidden: number): string {
  const base = `${shown.toLocaleString()} of ${total.toLocaleString()} shown`;
  return hidden > 0 ? `${base} · ${hidden.toLocaleString()} in ledger hidden` : base;
}

// The switch is remembered on this device, like the swipe tip's dismissal.
// On unless it was turned off.
export const SHOW_IN_LEDGER_KEY = 'search.showInLedger';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

// Reading `localStorage` can itself throw where storage is switched off.
function deviceStore(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readShowInLedger(storage: Store | null = deviceStore()): boolean {
  try {
    return storage?.getItem(SHOW_IN_LEDGER_KEY) !== '0';
  } catch {
    return true;
  }
}

export function writeShowInLedger(show: boolean, storage: Store | null = deviceStore()): void {
  try {
    storage?.setItem(SHOW_IN_LEDGER_KEY, show ? '1' : '0');
  } catch {
    // private mode / storage disabled: the switch is on again next load
  }
}
