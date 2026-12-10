import type { ReactNode } from 'react';

// The ways to reach a sponsor, on their page (card #7): Call, Call here and
// Email, each a button with a picture, a name, and a line under it that says
// what the press does. Recording a donation is not one of them and sits apart.

// The look of one of the buttons. The height is held so "Calling..." in place
// of the three lines does not make the row jump.
export const REACH_BUTTON = 'btn-primary min-h-[4.5rem] flex-col gap-0 px-1.5 py-2 text-center leading-tight';

export function ReachLabel({ icon, label, sub }: { icon: ReactNode; label: string; sub: string }) {
  return (
    <>
      <span className="h-5 w-5" aria-hidden="true">
        {icon}
      </span>
      <span className="mt-1 text-sm font-semibold">{label}</span>
      <span className="text-[11px] font-normal opacity-90">{sub}</span>
    </>
  );
}

// A small heading over a group of buttons.
export function GroupLabel({ children }: { children: string }) {
  return <p className="text-xs font-medium text-ink-500 dark:text-ink-400">{children}</p>;
}

const STROKE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'h-5 w-5',
} as const;

export function PhoneIcon() {
  return (
    <svg {...STROKE}>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

export function MicIcon() {
  return (
    <svg {...STROKE}>
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
    </svg>
  );
}

export function MailIcon() {
  return (
    <svg {...STROKE}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}
