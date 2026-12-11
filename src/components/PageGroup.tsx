import type { ReactNode } from 'react';

// One part of a long page: a small heading, a line about it where that helps,
// and its cards. A page with a dozen cards in one column reads as a pile; a
// few named parts let a person find the card they came for. With an id, a
// jump at the top of the page can land on it.
export function PageGroup({
  id,
  title,
  about,
  children,
}: {
  id?: string;
  title: string;
  about?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="space-y-4 scroll-under-tall-top-bar">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">{title}</h2>
        {about && <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">{about}</p>}
      </div>
      {children}
    </div>
  );
}
