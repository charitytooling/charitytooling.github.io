import { useState } from 'react';
import { feedAddress, shortAddress, webcalLink } from '@/lib/calendarFeed';
import { useActiveCharity } from '@/state/activeCharity';
import { useCalendarFeed, useNewCalendarFeed, useRemoveCalendarFeed } from '@/state/calendarFeed';
import { useMyCharities } from '@/state/charities';
import { askConfirm } from '@/components/ConfirmDialog';

// Settings, "Phone calendar" (card #4, question 7). A rep makes a secret
// address and subscribes their phone's own calendar to it. The calendar then
// shows their open follow-ups at the charity they are working in: what the
// Calendar tab shows under Mine.
//
// Anyone holding the address can read those follow-ups, so the card says so,
// shows the address shortened, and offers Replace and Turn off.
//
// Shown only once the database has the table for it, and only to someone who
// is a member of the charity: a follow-up cannot belong to anyone else.
export function CalendarFeedSection() {
  const { activeCharityId } = useActiveCharity();
  const charities = useMyCharities();
  const charity = charities.data?.find((c) => c.id === activeCharityId) ?? null;
  const feed = useCalendarFeed(activeCharityId);
  const make = useNewCalendarFeed(activeCharityId);
  const remove = useRemoveCalendarFeed(activeCharityId);
  const [copied, setCopied] = useState(false);
  const [showWhole, setShowWhole] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (feed.isLoading || charities.isLoading) return <p role="status">Checking your calendar…</p>;
  if (!feed.data?.available || !charity || charity.role === 'super_admin') {
    return <p className="card text-sm">A personal follow-up calendar is unavailable for this charity.</p>;
  }

  const address = feed.data.token ? feedAddress(import.meta.env.VITE_SUPABASE_URL, feed.data.token) : null;
  const busy = make.isPending || remove.isPending;

  async function onMake(replacing: boolean) {
    if (
      replacing &&
      !(await askConfirm(
        'Replace the address? The old one stops working at once. A calendar subscribed to it goes empty until you add the new one.',
        { confirmLabel: 'Replace', danger: true },
      ))
    ) {
      return;
    }
    setError(null);
    setCopied(false);
    try {
      await make.mutateAsync();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not make the address.');
    }
  }

  async function onTurnOff() {
    if (!(await askConfirm('Turn the address off? A calendar subscribed to it goes empty.', { confirmLabel: 'Turn off', danger: true }))) return;
    setError(null);
    try {
      await remove.mutateAsync();
      setShowWhole(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not turn the address off.');
    }
  }

  async function onCopy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard is blocked: show the whole address so it can be
      // selected by hand.
      setShowWhole(true);
    }
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Phone calendar</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          See your open follow-ups at {charity.name} in your phone's own calendar, beside everything else in your
          day. Each one shows on its day with the person, the sponsor and the reason. Marking it done here takes it
          off there.
        </p>
      </div>

      {!address ? (
        <>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            It works through a private address that your calendar reads. Anyone who has the address can read those
            follow-ups, so keep it to yourself.
          </p>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => onMake(false)}>
            {make.isPending ? 'Making...' : 'Make my calendar address'}
          </button>
        </>
      ) : (
        <>
          <div>
            <div className="label">Your address</div>
            <p className="rounded-lg border border-ink-100 p-3 font-mono text-xs break-all dark:border-ink-800">
              {showWhole ? address : shortAddress(address)}
            </p>
            <button
              type="button"
              className="mt-1 text-xs font-medium text-accent hover:underline"
              onClick={() => setShowWhole((v) => !v)}
            >
              {showWhole ? 'Hide the whole address' : 'Show the whole address'}
            </button>
          </div>
          <a className="btn-primary w-full" href={webcalLink(address)}>
            Add to my calendar
          </a>
          <button type="button" className="btn-ghost w-full" onClick={onCopy}>
            {copied ? 'Copied' : 'Copy address'}
          </button>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            "Add to my calendar" opens the calendar on an iPhone, iPad or Mac. For Google Calendar, copy the address,
            then on a computer choose Other calendars, +, From URL. Paste the address and choose Add calendar.
            Meetings scheduled here with Google Meet already appear on your own Google calendar.
            Changes to other follow-ups show when the subscription next
            refreshes: Apple's asks how often, Google's can take a day.
          </p>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Anyone who has this address can read these follow-ups. If it gets out, replace it: the old address stops
            working.
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1" disabled={busy} onClick={() => onMake(true)}>
              {make.isPending ? 'Replacing...' : 'Replace'}
            </button>
            <button type="button" className="btn-ghost flex-1" disabled={busy} onClick={onTurnOff}>
              {remove.isPending ? 'Turning off...' : 'Turn off'}
            </button>
          </div>
        </>
      )}
      {error && <p className="text-red-600 text-sm">{error}</p>}
    </section>
  );
}
