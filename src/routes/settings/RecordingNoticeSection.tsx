import { useState } from 'react';
import { useLineNotice, usePhoneLine, usePhoneTables, useSetLineNotice } from '@/state/phone';
import { useIsCharityAdmin } from '@/state/profile';

// Settings, "Recording notice" (card #7). When the other side picks up a
// call made through the app, the charity's line says the call is recorded
// before the two sides are joined. An admin of the charity can switch that
// off here, and back on. Calls are recorded either way.
//
// Whether a charity may record without saying so depends on where the
// people it calls are, so the choice is the charity's, it starts on, and the
// screen says what switching it off means.
//
// Editable by an admin of a charity that has a line, once the database has the
// switch. Everyone else sees nothing: the line behaves as its admins set it.
export function RecordingNoticeSection({ charityId, charityName }: { charityId: string; charityName: string }) {
  const hasTables = usePhoneTables();
  const isAdmin = useIsCharityAdmin(charityId);
  const line = usePhoneLine(charityId, hasTables && isAdmin);
  const notice = useLineNotice(isAdmin ? line.data?.id : null);
  const set = useSetLineNotice();
  const [error, setError] = useState<string | null>(null);

  if (!isAdmin) return null;
  if (hasTables && line.isLoading) return <p role="status">Checking the charity’s phone line…</p>;
  if (line.isError) return <p role="alert">Couldn’t check the phone line for {charityName}.</p>;
  if (hasTables && line.isSuccess && !line.data) {
    return <p className="card text-sm">{charityName} needs an active phone line before you can set a recording notice.</p>;
  }
  if (!hasTables || !line.data || !notice.known) {
    return <p role="status" className="card text-sm">The recording notice is currently unavailable for {charityName}.</p>;
  }

  const lineId = line.data.id;

  async function turn(on: boolean) {
    setError(null);
    try {
      await set.mutateAsync({ lineId, on });
    } catch {
      setError('That could not be saved. Try again.');
    }
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Recording notice</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          For every call made through the app for {charityName}. Turning off the announcement does not stop recording.
        </p>
      </div>
      <label className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium">Tell the other person the call is recorded</div>
          <div className="text-xs text-ink-500 dark:text-ink-400">
            {notice.on
              ? `When they pick up they hear "This call from ${charityName} is recorded", and then you are joined.`
              : 'Nothing is said when they pick up. You are joined at once, and the call is still recorded.'}
          </div>
        </div>
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0"
          checked={notice.on}
          disabled={set.isPending}
          onChange={(e) => void turn(e.target.checked)}
        />
      </label>
      {!notice.on && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Some states require everyone on a call to agree before it is recorded, and that can depend on where the
          person you call is. With this off, telling them is up to whoever makes the call.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
