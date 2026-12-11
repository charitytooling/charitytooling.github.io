import { isMissedIn, type Call } from '@/lib/phone';
import { CallDetails } from './CallDetails';

// The calls this sponsor made to the charity's line that nobody took (card
// #7, step 2), at the top of History. A missed call or a voicemail writes no
// note, so it opens no approach and is no contact: it is shown from the
// call's own row. A call that was taken has a note like any other call.
export function CallsIn({ calls, otherLabel }: { calls: Call[]; otherLabel: string }) {
  const missed = calls.filter((c) => isMissedIn(c) && !c.note_id);
  if (missed.length === 0) return null;
  return (
    <ul className="mb-2 divide-y divide-ink-100 dark:divide-ink-800 rounded-lg border border-ink-100 dark:border-ink-800 px-3">
      {missed.map((call) => (
        <li key={call.id} className="py-3">
          <div className="flex items-center justify-between text-xs text-ink-500 dark:text-ink-400 mb-1">
            <span className="font-medium uppercase tracking-wide">
              {call.status === 'voicemail' ? 'Voicemail' : 'Missed call'}
            </span>
            <span>{new Date(call.started_at).toLocaleString()}</span>
          </div>
          <p className="text-sm">
            {call.status === 'voicemail'
              ? 'They called the charity\u2019s line and left a message.'
              : 'They called the charity\u2019s line and nobody took it.'}
          </p>
          <CallDetails call={call} repLabel="The rep" otherLabel={otherLabel} />
        </li>
      ))}
    </ul>
  );
}
