// A short row at the top of a long admin page: the thing people come to the
// page for most, as a button, and jumps to the page's sections.
//
// Adding a user was one press away on both admin pages, but below the first
// screen on each, with nothing on the first screen that said so: the Users
// section is the last thing on Admin, and a charity's Members card sits under
// its settings, facts, verification and phone cards.

import type { ReactNode } from 'react';

// The site uses a hash router, so a plain "#users" link is read as a route
// that does not exist and the page never moves. Scroll by hand. Each target
// carries `scroll-under-tall-top-bar`, so its heading lands under the top bar and not
// behind it.
export function jumpTo(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  if (!el) return null;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  return el;
}

const SMALL = '!px-3 !py-2.5 !text-sm';

export function JumpRow({
  action,
  jumps,
}: {
  action?: ReactNode;
  jumps: { id: string; label: string }[];
}) {
  return (
    <nav aria-label="On this page" className="flex flex-wrap items-center gap-2">
      {action}
      {jumps.map((j) => (
        <button key={j.id} type="button" className={`btn-ghost ${SMALL}`} onClick={() => jumpTo(j.id)}>
          {j.label}
        </button>
      ))}
    </nav>
  );
}

// The row's one main button, sized to sit beside the jumps.
export function JumpAction({
  disabled,
  onClick,
  children,
}: {
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`btn-primary ${SMALL}`} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
