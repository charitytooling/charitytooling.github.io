import type { ReactNode } from 'react';

// The ways to reach a sponsor, on their page (card #7): Call, Call here, Text
// and Email, each a button that says its name and, under it, what the press
// does. On a phone the picture sits over the name, three lines in all, since
// the buttons are narrow there. From a tablet's width up the picture sits
// beside the name, so the button is two lines. Recording a donation is not
// one of these and sits apart.

// The look of one of the buttons. The height is held so "Calling..." in place
// of its lines does not make the row jump.
export const REACH_BUTTON =
  'btn-primary min-h-[4.5rem] flex-col gap-0.5 px-1 py-2 text-center leading-tight sm:min-h-[3.5rem]';

export function ReachLabel({ icon, label, sub }: { icon: ReactNode; label: string; sub: string }) {
  return (
    <>
      <span className="flex flex-col items-center justify-center gap-1 whitespace-nowrap text-sm font-semibold sm:flex-row sm:gap-1.5">
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
        {label}
      </span>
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
  className: 'h-5 w-5 sm:h-4 sm:w-4',
} as const;

export function PhoneIcon() {
  return (
    <svg {...STROKE}>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

export function NoteIcon() {
  return (
    <svg {...STROKE}>
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
      <path d="m13.5 6.5 4 4" />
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

export function MessageIcon() {
  return (
    <svg {...STROKE}>
      <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1" />
    </svg>
  );
}
