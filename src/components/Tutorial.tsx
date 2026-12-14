// The tutorial: a walk through the tabs for a person who has just been let in.
//
// It fills the space between the top bar and the tab bar. Each card plays a
// short example of its tab being used, with a title and one line under it.
// The two bars sit under a grey fog while it is up. The tab the card is about
// is lit, and its fog clears and stays clear, so the bars come clear as the
// person works through the cards and the way through reads at a glance: the
// card, then Next (see BottomNav and TutorialFog).
//
// The two bars answer a tap while it is up, without opening anything: a tab
// turns the walk to its own card, the Settings gear shows admins how to find
// their team, and the rest of the top bar brings up a line
// saying how to leave. A bar that did nothing read as a broken app.
//
// The examples are drawn here from made-up rows. They are not the charity's
// records: a new charity's list is empty, and a walk must not open, change or
// time anything real. The animation classes (tut-*) are in src/index.css; each
// piece rests in its finished state, so with motion turned off the end of the
// example shows instead.
//
// When it shows by itself, and how that is remembered: src/state/tutorial.ts.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { useIsAnyCharityAdmin } from '@/state/profile';
import {
  closeTutorial,
  goToTutorialStep,
  isTutorialDue,
  openTutorial,
  tutorialCards,
  useTutorialNudge,
  useTutorialStep,
  type TutorialCard,
  type TutorialTab,
} from '@/state/tutorial';
import { ContactIcon, DetailsIcon, LedgerIcon, SearchIcon, UpdateIcon } from './BottomNav';
import { CalendarIcon, SettingsIcon } from './TopBar';

// How long an example runs before it plays again from the top.
const LOOP_MS = 7000;

export function Tutorial() {
  const { user } = useAuth();
  const userId = user?.id;
  const step = useTutorialStep();

  // A person this device has just seen let in: show the walk without being asked.
  useEffect(() => {
    if (isTutorialDue(userId)) openTutorial();
  }, [userId]);

  if (step === null) return null;
  return <Walk step={step} userId={userId} />;
}

function Walk({ step, userId }: { step: number; userId: string | undefined }) {
  const isAdmin = useIsAnyCharityAdmin();
  const cards = tutorialCards(isAdmin);
  const at = Math.min(step, cards.length - 1);
  const card = cards[at];
  const last = at === cards.length - 1;
  const gap = useShellGap(card.tab);
  const nextRef = useRef<HTMLButtonElement>(null);

  const close = () => closeTutorial(userId);
  const next = () => (last ? close() : goToTutorialStep(at + 1));
  const back = () => goToTutorialStep(at - 1);

  // Replay the example for as long as the card is up.
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setLoop((n) => n + 1), LOOP_MS);
    return () => window.clearInterval(t);
  }, [card.id]);

  // The page behind the walk is out of reach while it is up, and so is the
  // part of the top bar the walk has no card for (`data-walk-hold`): no taps,
  // no keyboard focus, and the page does not scroll. The page is held by turning
  // away the swipe or the wheel itself. `overflow: hidden` on the page would do
  // it too, but in the app installed on an iPhone that lifts the tab bar off
  // the bottom of the screen for as long as it is set.
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shell = Array.from(document.querySelectorAll<HTMLElement>('[data-walk-hold]'));
    shell.forEach((el) => el.setAttribute('inert', ''));
    const hold = (e: TouchEvent | WheelEvent) => {
      // Two fingers, a trackpad pinch or Ctrl+wheel: the browser's zoom, left alone.
      if (e.ctrlKey || ('touches' in e && e.touches.length > 1)) return;
      // The walk's own box scrolls when the screen is too short for a card.
      const box = boxRef.current;
      if (box && box.scrollHeight > box.clientHeight && e.target instanceof Node && box.contains(e.target)) return;
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchmove', hold, { passive: false });
    document.addEventListener('wheel', hold, { passive: false });
    nextRef.current?.focus();
    return () => {
      shell.forEach((el) => el.removeAttribute('inert'));
      document.removeEventListener('touchmove', hold);
      document.removeEventListener('wheel', hold);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeTutorial(userId);
      else if (e.key === 'ArrowRight' && !last) goToTutorialStep(at + 1);
      else if (e.key === 'ArrowLeft') goToTutorialStep(at - 1);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [userId, at, last]);

  // A tap on a held part of the top bar: say how to leave, for a few seconds.
  const nudge = useTutorialNudge();
  const answered = useRef(nudge);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (nudge === answered.current) return;
    answered.current = nudge;
    setHint(true);
    const t = window.setTimeout(() => setHint(false), 4000);
    return () => window.clearTimeout(t);
  }, [nudge]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial"
      className="fixed inset-x-0 z-[25] bg-ink-50 dark:bg-ink-950"
      style={{ top: gap.top, bottom: gap.bottom }}
    >
      <div ref={boxRef} className="flex h-full overflow-y-auto overscroll-contain">
        {/* A column on a phone held upright. On a phone held sideways (`flat`)
            there is no height for that, so the example takes the left and the
            words and buttons the right. */}
        <div className="mx-auto my-auto flex h-full max-h-[42rem] min-h-[22rem] w-full max-w-md flex-col px-4 pb-4 pt-2 flat:grid flat:min-h-[9.5rem] flat:max-w-3xl flat:grid-cols-[minmax(0,1fr)_17rem] flat:grid-rows-[auto_minmax(0,1fr)_auto] flat:gap-x-4 flat:pb-2 flat:pt-1">
          <div className="flex items-center justify-between text-xs text-ink-500 dark:text-ink-400 flat:col-start-2 flat:row-start-1">
            {/* The first and last cards are lists, not examples of a screen. */}
            <span
              className={`rounded-full bg-ink-100 px-2.5 py-0.5 font-semibold uppercase tracking-wide text-ink-700 dark:bg-ink-800 dark:text-ink-200 ${card.id === 'welcome' || last ? 'invisible' : ''}`}
            >
              Example
            </span>
            <span>
              {at + 1} of {cards.length}
            </span>
            {/* The negative margins give a finger-sized target without making the row taller. */}
            <button
              type="button"
              className={`-my-2 -mr-3 px-3 py-3 text-sm ${last ? 'invisible' : ''} ${hint ? 'font-semibold text-accent' : ''}`}
              onClick={close}
              disabled={last}
            >
              Skip
            </button>
          </div>

          <Stage rem={SCENE_REM[card.id]}>
            <Scene key={`${card.id}-${loop}`} id={card.id} />
          </Stage>

          <div aria-live="polite" className="flat:col-start-2 flat:row-start-2 flat:self-center">
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="text-sm text-ink-500 dark:text-ink-400">{card.body}</p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 flat:col-start-2 flat:row-start-3 flat:mt-2">
            <div className="flex gap-1.5" aria-hidden="true">
              {cards.map((c, n) => (
                <span
                  key={c.id}
                  className={`h-1.5 w-1.5 rounded-full ${n === at ? 'bg-accent' : 'bg-ink-300 dark:bg-ink-700'}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {at > 0 && (
                <button type="button" className="btn-ghost py-2.5" onClick={back}>
                  Back
                </button>
              )}
              <button ref={nextRef} type="button" className="btn-primary px-5 py-2.5" onClick={next}>
                {last ? 'Done' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div role="status" className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center px-4 flat:top-2">
        {hint && (
          <span className="tut-in rounded-full bg-ink-900 px-3.5 py-2 text-center text-xs font-medium text-white shadow-lg dark:bg-ink-100 dark:text-ink-900">
            {last ? 'Press Done to start using the app.' : 'Press Skip to leave the tutorial and use the app.'}
          </span>
        )}
      </div>

      {gap.marker !== null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -translate-x-1/2 border-8 border-b-0 border-transparent border-t-accent transition-[left] duration-200"
          style={{ left: gap.marker }}
        />
      )}
    </div>
  );
}

// The walk sits between the top bar and the tab bar, whatever their height on
// this device (safe areas, the "No charity selected" strip).
function useShellGap(tab: TutorialTab | null) {
  const [gap, setGap] = useState({ top: 0, bottom: 0, marker: null as number | null });
  useLayoutEffect(() => {
    const top = document.querySelector<HTMLElement>('[data-shell="top"]');
    const nav = document.querySelector<HTMLElement>('[data-shell="nav"]');
    const button = tab && nav?.querySelector<HTMLElement>(`[data-tutorial-tab="${tab}"]`);
    const measure = () => {
      const t = top ? Math.max(0, Math.round(top.getBoundingClientRect().bottom)) : 0;
      const b = nav ? Math.max(0, Math.round(window.innerHeight - nav.getBoundingClientRect().top)) : 0;
      // The footer can give Messages extra room, so measure the actual button.
      const rect = button?.getBoundingClientRect();
      const marker = rect?.width ? rect.left + rect.width / 2 : null;
      setGap((g) => (g.top === t && g.bottom === b && g.marker === marker ? g : { top: t, bottom: b, marker }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (top) ro.observe(top);
    if (nav) ro.observe(nav);
    if (button) ro.observe(button);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [tab]);
  return gap;
}

// ---- The examples -----------------------------------------------------------

// How tall each example is at its tallest, in rem. The stage draws the example
// in a box of that height, shrinks the box to fit when the screen is short (a
// small phone with the browser's bars showing) so the end of an example is
// never cut off, and centres it when the screen is tall. An example that grows
// needs its number here raised to match.
const SCENE_REM: Record<TutorialCard['id'], number> = {
  welcome: 21,
  ledger: 17,
  search: 15.5,
  update: 17.5,
  contact: 20.5,
  details: 14,
  admin: 18.5,
  finish: 12,
};

function Stage({ rem, children }: { rem: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: rem * 16 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const room = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const height = rem * parseFloat(getComputedStyle(document.documentElement).fontSize);
      // 0.4 is only reached on a phone held sideways in a browser with its bars showing.
      const scale = Math.min(1, Math.max(0.4, room / height));
      setFit((f) => (f.scale === scale && f.height === height ? f : { scale, height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rem]);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="tut-stage relative my-2 flex min-h-0 flex-1 select-none flex-col justify-center overflow-hidden rounded-2xl border border-dashed border-ink-300 p-3 text-sm dark:border-ink-700 flat:col-start-1 flat:row-span-3 flat:row-start-1 flat:my-1 flat:p-2"
    >
      <div className="shrink-0" style={{ height: fit.height * fit.scale }}>
        <div
          style={{
            height: fit.height,
            width: `${100 / fit.scale}%`,
            transform: `scale(${fit.scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

// `d` is when a piece starts, in seconds from the top of the loop.
const at = (d: number, vars: Record<string, string> = {}) => ({ '--d': `${d}s`, ...vars }) as CSSProperties;

const ITEM = 'relative rounded-2xl border border-ink-100 bg-white px-3.5 py-2.5 dark:border-ink-800 dark:bg-ink-900';
const FIELD = 'min-h-[2.75rem] rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 dark:border-ink-700 dark:bg-ink-900';
const SUB = 'text-xs text-ink-500 dark:text-ink-400';
const LABEL = 'mb-1 mt-2.5 text-xs font-semibold text-ink-500 dark:text-ink-400';
const BADGE = 'inline-block rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent dark:bg-accent/20';
const CHIP = 'flex items-center rounded-xl bg-ink-100 px-3 text-xs font-medium text-ink-700 dark:bg-ink-800 dark:text-ink-200';
const BTN = 'relative flex-1 rounded-xl py-2.5 text-center font-medium';
const BTN_PLAIN = `${BTN} bg-ink-100 text-ink-800 dark:bg-ink-800 dark:text-ink-100`;
// An example's own main button is drawn soft, so the walk's Next (or Done) is
// the only solid blue button on the screen.
const BTN_MAIN = `${BTN} bg-accent/10 text-accent ring-1 ring-inset ring-accent/40 dark:bg-accent/20`;

function Typed({ text, d, t }: { text: string; d: number; t: number }) {
  return (
    <span className="tut-type" style={at(d, { '--t': `${t}s`, '--w': `${text.length + 1}ch` })}>
      {text}
    </span>
  );
}

function Finger({ d, hold, className = '' }: { d: number; hold?: boolean; className?: string }) {
  return <i className={`tut-finger ${hold ? 'tut-hold' : 'tut-tap'} ${className}`} style={at(d)} />;
}

function Row({ name, sub, className = '', style, children }: { name: string; sub: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`${ITEM} ${className}`} style={style}>
      <div className="font-semibold">{name}</div>
      <div className={SUB}>{sub}</div>
      {children}
    </div>
  );
}

function Point({ icon: Icon, title, sub, d, n }: { icon: (p: React.SVGProps<SVGSVGElement>) => JSX.Element; title: string; sub: string; d: number; n?: number }) {
  return (
    <div className="tut-lit flex items-center gap-3 rounded-2xl bg-accent/10 px-3 py-2.5 text-accent dark:bg-accent/20" style={at(d)}>
      <Icon className="h-6 w-6 shrink-0" />
      <div className="min-w-0">
        <div className="font-semibold text-ink-900 dark:text-ink-100">{title}</div>
        <div className={SUB}>{sub}</div>
      </div>
      {n !== undefined && <span className="ml-auto text-xs font-semibold">{n}</span>}
    </div>
  );
}

function Scene({ id }: { id: TutorialCard['id'] }) {
  switch (id) {
    // Show each job with the same icon and name as its tab.
    case 'welcome':
      return (
        <div className="flex h-full flex-col justify-center gap-2">
          <Point icon={SearchIcon} title="Find organizations" sub="Search" d={0.4} n={1} />
          <Point icon={LedgerIcon} title="Keep them on your list" sub="Ledger" d={1.3} n={2} />
          <Point icon={UpdateIcon} title="Fill in the details" sub="Update" d={2.2} n={3} />
          <Point icon={ContactIcon} title="Start a conversation" sub="Messages" d={3.1} n={4} />
          <Point icon={DetailsIcon} title="Check follow-ups" sub="Details" d={4} n={5} />
        </div>
      );

    // A search narrows the list to one row, and a tap opens it.
    case 'ledger':
      return (
        <>
          <div className="mb-2.5 flex gap-2">
            <div className={`${FIELD} flex-1`}>
              <Typed text="har" d={0.7} t={0.7} />
            </div>
            <div className={CHIP}>Filters</div>
          </div>
          <Row name="Harlow Family Foundation" sub="Follow-up due Friday" className="tut-ring mb-2" style={at(3.2)}>
            <Finger d={2.5} />
          </Row>
          <Row name="Northgate Community Trust" sub="Never contacted" className="tut-gone" style={at(1.5)} />
          <Row name="Marlowe & Finch Giving Fund" sub="Last contact 3 days ago" className="tut-gone" style={at(1.5)} />
          <div className="tut-in mt-1.5 text-right text-xs font-semibold text-accent" style={at(3.5)}>
            Opens the record ›
          </div>
        </>
      );

    // A result is swiped to the right and comes back in the ledger's green.
    case 'search':
      return (
        <>
          <div className="mb-2.5 flex gap-2">
            <div className={`${FIELD} flex-1`}>family fund</div>
            <div className={CHIP}>Filters</div>
          </div>
          <Row name="Brightwater Family Fund" sub="Springfield · $4.2M revenue" className="mb-2" />
          <div className="relative mb-2 overflow-hidden rounded-2xl bg-accent">
            <div className="absolute inset-0 flex items-center pl-3 text-xs font-semibold text-white">＋ Add to ledger</div>
            {/* As on the Search page itself: no badge, the row takes the
                ledger's soft green as it is let go. The words are `relative`
                to stay above the green. */}
            <div className={`${ITEM} tut-swipe`} style={at(1)}>
              <span
                aria-hidden="true"
                className="tut-fade pointer-events-none absolute inset-0 rounded-2xl bg-emerald-500/[0.30] dark:bg-emerald-500/[0.35]"
                style={at(2.2)}
              />
              <div className="relative font-semibold">Tolliver Family Fund</div>
              <div className="relative text-xs text-ink-600 dark:text-ink-300">Riverton · $1.8M revenue</div>
              <Finger d={0.8} hold className="tut-finger-left" />
            </div>
          </div>
          <Row name="Ashgrove Family Fund" sub="Fairview · $950K revenue" />
        </>
      );

    // A missing phone number is typed in, the record gets more complete, Next.
    case 'update':
      return (
        <>
          <div className={ITEM}>
            <div className="font-semibold">Northgate Community Trust</div>
            <div className="my-1.5 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
              <i className="tut-grow block h-full rounded-full bg-accent" style={at(2.6)} />
            </div>
            <div className={`grid ${SUB}`}>
              <span className="tut-swapout col-start-1 row-start-1" style={at(2.6)}>
                60% complete
              </span>
              <span className="tut-in col-start-1 row-start-1" style={at(2.7)}>
                80% complete
              </span>
            </div>
          </div>
          <div className={LABEL}>Contact person</div>
          <div className={FIELD}>Dana Whitfield</div>
          <div className={LABEL}>Phone</div>
          <div className={FIELD}>
            <Typed text="(555) 010-0142" d={0.8} t={1.4} />
          </div>
          <div className={`tut-pulse mt-3 ${BTN_MAIN}`} style={at(4.1)}>
            Next
            <Finger d={3.7} />
          </div>
        </>
      );

    // The call script and the FAQ are ringed, where they sit on the page. Then
    // call, type a note, and the note lands in History with a follow-up.
    case 'contact':
      return (
        <>
          <div className="text-base font-semibold">Harlow Family Foundation</div>
          <div className={SUB}>Dana Whitfield · (555) 010-0142</div>
          <div className="mt-2.5 flex gap-2">
            <div className={`tut-ring ${BTN_PLAIN}`} style={at(0.4)}>
              Call script
            </div>
            <div className={`tut-ring ${BTN_PLAIN}`} style={at(0.8)}>
              FAQ
            </div>
          </div>
          <div className="mb-2.5 mt-2 flex gap-2">
            <div className={`tut-pulse ${BTN_PLAIN}`} style={at(2)}>
              Call
              <Finger d={1.6} className="!right-1.5" />
            </div>
            <div className={BTN_PLAIN}>Email</div>
            <div className={BTN_MAIN}>Donation</div>
          </div>
          <div className={LABEL}>Log a note</div>
          <div className={FIELD}>
            <Typed text="Left a voicemail" d={2.8} t={1.3} />
          </div>
          <div className={LABEL}>History</div>
          <div className={`tut-in ${ITEM}`} style={at(4.4)}>
            <div className={SUB}>Today</div>
            <div>Left a voicemail</div>
            <span className="tut-in mt-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" style={at(5.1)}>
              Follow-up Friday
            </span>
          </div>
        </>
      );

    case 'details':
      return (
        <div className="flex h-full flex-col justify-center gap-2">
          <div className="text-base font-semibold">Harlow Family Foundation</div>
          <Row name="Dana Whitfield" sub="Primary contact · (555) 010-0142" className="tut-ring" style={at(0.4)} />
          <Row name="Follow-up Friday" sub="Call Dana about the fundraiser" className="tut-ring" style={at(2)} />
        </div>
      );

    // An email is typed, Invite is tapped, the person shows up as invited.
    case 'admin':
      return (
        <>
          <div className={`${LABEL} !mt-0`}>Invite a new member</div>
          <div className="mb-3 flex gap-2">
            <div className={`${FIELD} flex-1`}>
              <Typed text="jo@example.org" d={0.6} t={1.4} />
            </div>
            <div className={`tut-pulse ${BTN_MAIN} flex-none px-4`} style={at(2.7)}>
              Invite
              <Finger d={2.3} className="!right-3" />
            </div>
          </div>
          <div className={LABEL}>Members</div>
          <Row name="Pat Lee" sub="Admin" className="mb-2" />
          <Row name="Sam Ortiz" sub="Rep" className="mb-2" />
          <div className={`tut-in ${ITEM}`} style={at(3.2)}>
            <div className="font-semibold">jo@example.org</div>
            <span className={BADGE}>Invited</span>
          </div>
        </>
      );

    // Three places to know before starting.
    case 'finish':
      return (
        <div className="flex h-full flex-col justify-center gap-2">
          <Point icon={LedgerIcon} title="Start in the Ledger" sub="Tap any row to open it" d={0.4} />
          <Point icon={CalendarIcon} title="Calendar, at the top" sub="Your follow-ups that are due" d={1.4} />
          <Point icon={SettingsIcon} title="Settings, at the top" sub="Show this tutorial again" d={2.4} />
        </div>
      );
  }
}
