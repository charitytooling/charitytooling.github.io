import type { ReactNode } from 'react';

// Help that is there when it is wanted and out of the way when it is not:
// a short name to press ("How to find it", "What to do at Twilio first"),
// with the words behind it. Closed to start. The browser's own disclosure,
// so it opens with a tap, a click, Enter or Space, and a reader says
// whether it is open.
export function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-accent hover:underline sm:min-h-0">
        {label}
      </summary>
      <div className="mt-1 space-y-2 text-ink-700 dark:text-ink-200">{children}</div>
    </details>
  );
}
