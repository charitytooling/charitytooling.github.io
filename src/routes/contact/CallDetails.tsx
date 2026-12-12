import { useState } from 'react';
import { callFacts, clock, type Call } from '@/lib/phone';
import { useCallNoticeOff, useCallTranscript, useRecordingUrl } from '@/state/phone';
import { useKeptLiveWords } from '@/state/liveWords';
import { liveTurns } from '@/lib/liveWords';
import { LiveTurns } from '@/components/LiveWords';

// What a call note in History carries when the call went through the app
// (card #7): how long it was and how it ended, and two folds, the transcript
// and the recording. Each fold reads its part only when it is opened.
//
// A call that was answered and has no transcript may still have its live
// words (the phone_live_words migration keeps them where no transcript was
// filed). Then a third fold shows those, marked as what they are.
export function CallDetails({
  call,
  repLabel,
  otherLabel,
  showFacts = true,
}: {
  call: Call;
  // What to call each side in the transcript.
  repLabel: string;
  otherLabel: string;
  // False where the line above already says how the call ended.
  showFacts?: boolean;
}) {
  const [open, setOpen] = useState<'transcript' | 'recording' | 'live' | null>(null);
  const facts = showFacts ? callFacts(call) : '';
  const hasTranscript = call.transcript_status === 'ready';
  const hasAudio = call.recording_status === 'stored' && !!call.recording_path;
  // Asked only for a call somebody answered that ended with no transcript.
  const mayHaveLive =
    !!call.answered_at && !!call.ended_at && (call.transcript_status === 'failed' || call.transcript_status === 'none');
  const kept = useKeptLiveWords(call.id, mayHaveLive);
  const liveRows = mayHaveLive ? (kept.data ?? []) : [];
  const hasLive = liveRows.length > 0;

  return (
    <div className="mt-1 space-y-1.5">
      {facts && <p className="text-xs text-ink-500 dark:text-ink-400">{facts}</p>}
      {call.summary && <p className="text-sm whitespace-pre-wrap">{call.summary}</p>}

      {(hasTranscript || hasAudio || hasLive || call.transcript_status === 'pending' || call.recording_status === 'pending') && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          {hasTranscript ? (
            <button
              type="button"
              className="text-accent hover:underline"
              aria-expanded={open === 'transcript'}
              onClick={() => setOpen(open === 'transcript' ? null : 'transcript')}
            >
              {open === 'transcript' ? 'Hide the transcript' : 'Read the transcript'}
            </button>
          ) : call.transcript_status === 'pending' ? (
            <span className="text-ink-500 dark:text-ink-400">The transcript is being written.</span>
          ) : hasLive ? (
            <button
              type="button"
              className="text-accent hover:underline"
              aria-expanded={open === 'live'}
              onClick={() => setOpen(open === 'live' ? null : 'live')}
            >
              {open === 'live' ? 'Hide the live words' : 'Read the live words'}
            </button>
          ) : null}
          {hasAudio ? (
            <button
              type="button"
              className="text-accent hover:underline"
              aria-expanded={open === 'recording'}
              onClick={() => setOpen(open === 'recording' ? null : 'recording')}
            >
              {open === 'recording' ? 'Hide the recording' : 'Play the recording'}
            </button>
          ) : call.recording_status === 'pending' ? (
            <span className="text-ink-500 dark:text-ink-400">The recording is being saved.</span>
          ) : null}
        </div>
      )}
      {call.transcript_status === 'failed' && call.status === 'completed' && (
        <p className="text-xs text-ink-500 dark:text-ink-400">No transcript could be written for this call.</p>
      )}
      {call.recording_status === 'failed' && (
        <p className="text-xs text-ink-500 dark:text-ink-400">The recording could not be saved.</p>
      )}

      {open === 'transcript' && <Transcript call={call} repLabel={repLabel} otherLabel={otherLabel} />}
      {open === 'live' && hasLive && (
        <div className="rounded-lg border border-ink-100 dark:border-ink-800 p-3 space-y-3">
          <p className="text-xs text-ink-600 dark:text-ink-300">
            <span className="font-medium">Live words, not a transcript.</span> These are the words as they were heard
            during the call. They carry no times, and some will be wrong or out of turn.
          </p>
          <LiveTurns turns={liveTurns(liveRows)} repLabel={repLabel} otherLabel={otherLabel} />
        </div>
      )}
      {open === 'recording' && hasAudio && <Recording path={call.recording_path!} />}
    </div>
  );
}

function Transcript({ call, repLabel, otherLabel }: { call: Call; repLabel: string; otherLabel: string }) {
  const turns = useCallTranscript(call.id, true);
  // No notice on record: either the charity had it switched off, or it was missed.
  const noticeOff = useCallNoticeOff(call.id, !call.notice_played_at);
  return (
    <div className="rounded-lg border border-ink-100 dark:border-ink-800 p-3 space-y-3">
      {call.notice_played_at ? (
        <p className="text-xs text-ink-600 dark:text-ink-300">
          <span className="font-medium">Recorded with notice.</span> The line played the recording notice to{' '}
          {otherLabel} before the call connected.
        </p>
      ) : noticeOff ? (
        <p className="text-xs text-ink-600 dark:text-ink-300">
          <span className="font-medium">Recorded without a notice.</span> The charity had its recording notice
          switched off when this call was made.
        </p>
      ) : (
        <p className="text-xs text-red-600">There is no record that the recording notice was played on this call.</p>
      )}
      {turns.isLoading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : turns.error ? (
        <p className="text-sm text-red-600">Could not load the transcript.</p>
      ) : (turns.data ?? []).length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">Nothing was said that could be written down.</p>
      ) : (
        <ol className="space-y-2">
          {(turns.data ?? []).map((t, i) => (
            <li key={i}>
              <div className="text-xs text-ink-500 dark:text-ink-400">
                <span className="font-medium text-ink-700 dark:text-ink-200">
                  {t.who === 'rep' ? repLabel : otherLabel}
                </span>{' '}
                {clock(t.at)}
              </div>
              <p className="text-sm whitespace-pre-wrap">{t.text}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Recording({ path }: { path: string }) {
  const url = useRecordingUrl(path, true);
  if (url.isLoading) return <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>;
  if (url.error || !url.data) return <p className="text-sm text-red-600">Could not load the recording.</p>;
  return (
    // The rep is on one side and the sponsor on the other.
    <audio className="w-full" controls preload="none" src={url.data}>
      Your browser cannot play this recording.
    </audio>
  );
}
