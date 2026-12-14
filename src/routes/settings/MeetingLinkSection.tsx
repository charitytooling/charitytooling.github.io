import { useEffect, useState } from 'react';
import { cleanMeetingLink, meetingLinkLabel, meetingService } from '@/lib/meetingLink';
import { useMeetingLink, useRemoveMeetingLink, useSaveMeetingLink } from '@/state/meetingLink';

// Settings, "Meeting link" (card #7, step 4). A rep saves the one video call
// link they use, once. "Add a meeting link" in the email composer then puts
// it in a message. The link is the rep's own and follows them to every
// charity they work for.
//
// Shown only once the database has the table for it.
export function MeetingLinkSection() {
  const saved = useMeetingLink();
  const save = useSaveMeetingLink();
  const remove = useRemoveMeetingLink();
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from what is saved, once it has arrived.
  useEffect(() => {
    if (loaded || !saved.data) return;
    setText(saved.data.url);
    setLoaded(true);
  }, [saved.data, loaded]);

  if (saved.isLoading) return <p role="status">Checking your meeting link…</p>;
  if (!saved.data?.available) return <p className="card text-sm">Meeting links are currently unavailable.</p>;

  const current = saved.data.url;
  const dirty = text.trim() !== current;
  const busy = save.isPending || remove.isPending;
  const service = current ? meetingService(current) : null;

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = cleanMeetingLink(text);
    if (!cleaned.ok) {
      setError(cleaned.reason);
      return;
    }
    try {
      await save.mutateAsync(cleaned.url);
      setText(cleaned.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the link.');
    }
  }

  async function onRemove() {
    setError(null);
    try {
      await remove.mutateAsync();
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the link.');
    }
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Meeting link</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Your own video call link, the one that always opens your room. When you write an email, "Add a meeting
          link" puts it in the message. Only you can see or change it here.
        </p>
      </div>
      <form data-update-dirty={dirty} onSubmit={onSave} className="space-y-3">
        {/* Not type="url": the browser would refuse an address pasted
            without its "https://" before the app can add it. */}
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="field"
          aria-label="Meeting link"
          placeholder="https://meet.example.com/your-name"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        {current && !dirty && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            {service ? `${service} link. ` : ''}A sponsor reads it as{' '}
            <a href={current} target="_blank" rel="noreferrer" className="text-accent underline break-all">
              {meetingLinkLabel(current)}
            </a>
            . Open it to check it is your room.
          </p>
        )}
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="flex gap-2">
          {current && (
            <button type="button" className="btn-ghost flex-1" disabled={busy} onClick={onRemove}>
              {remove.isPending ? 'Removing...' : 'Remove'}
            </button>
          )}
          <button type="submit" className="btn-primary flex-1" disabled={!dirty || !text.trim() || busy}>
            {save.isPending ? 'Saving...' : current && !dirty ? 'Saved' : 'Save link'}
          </button>
        </div>
      </form>
    </section>
  );
}
