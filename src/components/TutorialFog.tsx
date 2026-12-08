// While the tutorial is up, the top bar and the tab bar sit under a grey fog,
// so the eye goes to the card and its Next button. The fog clears as the person
// works through the cards: a tab comes clear when its card is shown and stays
// clear, and the last card clears both bars. The fog passes every tap through:
// a fogged tab still turns the tutorial to its own card.

// `tab` is for the fog over one tab: it reaches down through the padding under
// the tabs, so a cleared tab is clear to the bottom edge of the bar.
const WHOLE = 'absolute inset-0';
const TAB = 'absolute inset-x-0 top-0 safe-bottom-reach';

export function TutorialFog({ cleared = false, tab = false, className = '' }: { cleared?: boolean; tab?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={[
        tab ? TAB : WHOLE,
        'pointer-events-none bg-ink-900/40 backdrop-blur-[1.5px] transition-opacity duration-500 motion-reduce:transition-none dark:bg-ink-500/40',
        cleared ? 'opacity-0' : '',
        className,
      ].join(' ')}
    />
  );
}

// A tab carries a fog of its own, so that each can clear by itself. The tab
// sits above the bar's fog, on a patch of the bar's own colour.
export const TAB_OVER_FOG = 'relative z-10';

export function TabPatch() {
  return <span aria-hidden="true" className={`${TAB} -z-10 bg-white dark:bg-ink-900`} />;
}

// For a fogged button in the top bar that has the keyboard's focus, so that it
// can be seen: above the fog, on the bar's own colour.
export const OVER_FOG_ON_FOCUS = 'focus-visible:relative focus-visible:z-10 focus-visible:bg-white dark:focus-visible:bg-ink-900';
