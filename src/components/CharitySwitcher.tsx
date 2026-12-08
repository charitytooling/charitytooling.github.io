import { useMyCharities } from '@/state/charities';
import { useActiveCharity } from '@/state/activeCharity';

export function CharitySwitcher() {
  const { data: charities, isLoading } = useMyCharities();
  const { activeCharityId, setActiveCharityId } = useActiveCharity();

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

  return (
    <select
      className="bg-transparent text-sm font-semibold focus:outline-none truncate max-w-[200px]"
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
