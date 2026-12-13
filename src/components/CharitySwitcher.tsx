import { useEffect, useState } from 'react';
import { useMyCharities } from '@/state/charities';
import { useActiveCharity } from '@/state/activeCharity';
import { useCharityMail } from '@/state/sponsorMail';
import { CharityMenu } from './CharityMenu';

// A screen worked with a mouse or a trackpad, which is to say a computer. A
// phone or a tablet answers no, whatever its width, and so does the app
// installed on one.
const MOUSE = '(hover: hover) and (pointer: fine)';

function useHasMouse(): boolean {
  const [has, setHas] = useState(() => window.matchMedia?.(MOUSE).matches ?? false);
  useEffect(() => {
    const media = window.matchMedia?.(MOUSE);
    if (!media) return;
    const keep = () => setHas(media.matches);
    keep();
    media.addEventListener('change', keep);
    return () => media.removeEventListener('change', keep);
  }, []);
  return has;
}

export function CharitySwitcher() {
  const { data: charities, isLoading } = useMyCharities();
  const { activeCharityId, setActiveCharityId } = useActiveCharity();
  const hasMouse = useHasMouse();
  // For each charity with mail domains of its own: which of this person's
  // Google mailboxes it reads, or that one can be connected. Empty for
  // everyone else, and the menu then looks as it always did.
  const mail = useCharityMail(charities?.map((c) => c.id) ?? [], activeCharityId);

  // Every screen reads the active charity when it starts and keeps its own
  // copy, and the top bar, the bottom tabs and the visit timer never start
  // again on their own. Without a fresh start the page in view goes on
  // showing, and writing to, the charity just left. So save the choice and
  // start the app again on it.
  function switchTo(id: string | null) {
    if (id === activeCharityId) return;
    setActiveCharityId(id);
    // A sponsor's page belongs to the charity being left: go to that tab's
    // own start instead. replaceState, so the router does not redraw the old
    // charity on the way out.
    const url = new URL(window.location.href);
    if (/^#\/contact\/./.test(url.hash)) url.hash = '#/contact';
    else if (/^#\/update\?/.test(url.hash)) url.hash = '#/update';
    window.history.replaceState(null, '', url);
    window.location.reload();
  }

  if (isLoading) {
    return <div className="text-sm text-ink-400 dark:text-ink-500 truncate">Loading...</div>;
  }

  if (!charities || charities.length === 0) {
    return <div className="text-sm text-ink-500 dark:text-ink-400 truncate">No charity yet</div>;
  }

  if (charities.length === 1) {
    return <div className="text-sm font-semibold truncate">{charities[0].name}</div>;
  }

  // On a computer, a menu of our own (CharityMenu.tsx). By touch, the
  // system's own menu below, which a phone draws well and a thumb knows.
  // Both go through switchTo.
  if (hasMouse) {
    const items = charities.map((c) => ({ id: c.id, name: c.name, tag: c.is_sandbox ? 'Sandbox' : undefined, note: mail.get(c.id) }));
    return <CharityMenu charities={items} activeId={activeCharityId} onPick={switchTo} />;
  }

  // `min-w-0`: the picker gives way to the icons on its right. A select does
  // not shrink below its own width without it, and at 375 px, once the top
  // bar had a third icon, it ran 17 px under the first of them.
  return (
    <select
      className="bg-transparent text-base sm:text-sm font-semibold focus:outline-none truncate min-w-0 max-w-[200px]"
      value={activeCharityId ?? ''}
      onChange={(e) => switchTo(e.target.value || null)}
      aria-label="Active charity"
    >
      {charities.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
