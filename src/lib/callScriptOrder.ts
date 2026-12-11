// Moving a call script item up or down one place.
//
// The order is each item's `sort_order`. A move swaps two items' numbers, so
// two rows are written. Where the numbers do not already run upwards with no
// two the same (items made before the numbers were spaced out can share
// one), a swap would move nothing, so the whole list is numbered afresh in
// tens and every row whose number changes is written.

export interface Ordered {
  id: string;
  sort_order: number;
}

export interface Move<T extends Ordered> {
  // The list in its new order, each item with the number it will have.
  next: T[];
  // The rows to write.
  changes: Ordered[];
}

export function moveItem<T extends Ordered>(items: T[], index: number, dir: -1 | 1): Move<T> | null {
  const other = index + dir;
  if (index < 0 || index >= items.length || other < 0 || other >= items.length) return null;
  const order = items.slice();
  [order[index], order[other]] = [order[other], order[index]];
  const numbers = items.map((it) => it.sort_order);
  const runsUp = numbers.every((n, i) => i === 0 || n > numbers[i - 1]);
  const next = order.map((it, i) => ({ ...it, sort_order: runsUp ? numbers[i] : (i + 1) * 10 }));
  const changes = next
    .filter((it, i) => it.sort_order !== order[i].sort_order)
    .map((it) => ({ id: it.id, sort_order: it.sort_order }));
  return { next, changes };
}
