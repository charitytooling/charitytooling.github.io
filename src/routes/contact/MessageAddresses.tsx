import type { ReactNode } from 'react';

// Both composers show the actual route, including when restoring a draft.
// The charity's sending identity is independent of a rep's connected inbox.
export function MessageAddresses({ to, from, id, change, children }: {
  to: string; from: string; id: string; change?: ReactNode; children?: ReactNode;
}) {
  return (
    <div className="space-y-2 rounded-xl bg-ink-50 px-3 py-2.5 text-sm dark:bg-ink-800/70 [overflow-wrap:anywhere]">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5">
        <dt className="text-xs font-medium text-ink-600 dark:text-ink-400">To</dt>
        <dd className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span id={id} className="font-medium">{to}</span>
          {change}
        </dd>
        <dt className="text-xs font-medium text-ink-600 dark:text-ink-400">From</dt>
        <dd data-part="message-sender">{from}</dd>
      </dl>
      {children && <p className="text-xs text-ink-600 dark:text-ink-300">{children}</p>}
    </div>
  );
}
