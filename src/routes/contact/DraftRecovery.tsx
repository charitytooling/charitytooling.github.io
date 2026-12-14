import { OutreachReview } from './OutreachReview';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { MessageDialog } from './MessageDialog';
import { supabase } from '@/lib/supabase';
import {
  cleanDrafts,
  clearDraft,
  draftKey,
  matchesDestination,
  readDraft,
  saveDraft,
  type Destination,
  type Sponsor,
  type Words,
} from './outgoingDraft';

// Signing out normally happens on another route. Listen for the lifetime
// of the app, even after the last composer unmounts.
if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
      cleanDrafts(session?.user.id);
    }
  });
}

const sending = new Set<string>();
const changed = 'Couldn’t verify this recipient. Refresh the sponsor and check their contact details before sending.';
const uncertain = 'This message may already have gone out. Check History before sending again.';

// A known rejection such as a missing field is safe to fix immediately.
export class Refused extends Error {}

async function verify(to: Destination) {
  const { data, error } = await supabase
    .from('customers')
    .select('id, charity_id, archived_at, website_phone, filing_phone, customer_contacts(id, is_primary, email, phone)')
    .eq('id', to.sponsor)
    .eq('charity_id', to.charity)
    .single()
    .overrideTypes<Sponsor, { merge: false }>();
  if (error || !data || !matchesDestination(to, data)) throw new Error(changed);
}

// Mount a fresh editor for each destination. Verify the uncached row before
// offering any saved words, including when reopening from a stale link.
export function Recipient({
  to,
  onClose,
  children,
}: {
  to: Destination;
  onClose: () => void;
  children: (key: string) => ReactNode;
}) {
  const [key, setKey] = useState<string>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([draftKey(to), verify(to)])
      .then(([id]) => {
        if (!live) return;
        if (sending.has(id)) setError('Still sending. Check History before opening another message.');
        else setKey(id);
      })
      .catch(() => {
        if (live) setError(changed);
      });
    return () => {
      live = false;
    };
  }, []); // Parent key includes the complete destination.
  if (key) return children(key);
  return (
    <MessageDialog title="Check recipient" onClose={onClose}>
      <p role="status" className="text-sm">
        {error || 'Checking contact details…'}
      </p>
    </MessageDialog>
  );
}

export function useOutgoingDraft(key: string, to: Destination, words: Words, enabled: boolean, dirty: boolean) {
  const [offer, setOffer] = useState(() => (enabled ? readDraft(key) : null));
  // Only focus a writing field when a draft choice gives way to the editor.
  // On first open, let the rep review the recipient before opening the keyboard.
  const focusAfterChoice = useRef(!!offer).current;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');
  const review = !!reviewMessage;
  const [warning, setWarning] = useState('');
  const live = useRef(false);
  const finished = useRef(false);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!enabled || offer || busy || finished.current) return;
    if (!dirty && !review) clearDraft(key);
    else setFailed(!saveDraft(key, words, review));
  }, [key, enabled, offer, busy, dirty, review, words.subject, words.body]);

  async function leave(done: () => void) {
    if (busy) return;
    if (
      enabled &&
      dirty &&
      failed &&
      !(await askConfirm('This draft couldn’t be saved. Discard it?', {
        confirmLabel: 'Discard draft',
        cancelLabel: 'Keep editing',
        danger: true,
      }))
    )
      return;
    if (live.current) done();
  }

  // A synchronous guard also covers a double press before React paints.
  // Persist uncertainty before dispatch, never infer failure from a lost reply.
  async function send(dispatch: () => Promise<void>) {
    if (sending.has(key) || finished.current || offer || review || !navigator.onLine) {
      if (!navigator.onLine) setWarning('Reconnect before sending.');
      return;
    }
    sending.add(key);
    setBusy(true);
    setWarning('');
    try {
      await verify(to);
      if (!live.current || !navigator.onLine) throw new Error(changed);
      if (enabled) saveDraft(key, words, true);
      try {
        await dispatch();
        finished.current = true;
        if (enabled) clearDraft(key);
      } catch (error) {
        if (!(error instanceof Refused)) {
          setReviewMessage(error instanceof OutreachReview ? error.message : uncertain);
        }
      }
    } catch {
      setWarning(changed);
    } finally {
      sending.delete(key);
      setBusy(false);
    }
  }

  async function choose(restore?: (words: Words) => void) {
    if (!restore) {
      clearDraft(key);
      setOffer(null);
      setWarning('');
      return;
    }
    setBusy(true);
    try {
      await verify(to);
      if (!live.current) return;
      const saved = readDraft(key);
      if (!saved || saved.expires !== offer?.expires || sending.has(key)) {
        setWarning('This draft changed or expired. Close this window and reopen it to check.');
        return;
      }
      restore({ subject: saved.subject, body: saved.body });
      setOffer(null);
      setWarning('');
    } catch {
      setWarning(changed);
    } finally {
      setBusy(false);
    }
  }

  const notice = (
    <>
      {warning && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {warning}
        </p>
      )}
      {review && (
        <div className="block text-sm">
          <span role="alert">{reviewMessage}</span>
          <button type="button" className="btn-ghost w-full" onClick={() => setReviewMessage('')}>
            I checked · Resume editing
          </button>
        </div>
      )}
      {enabled && dirty && (
        <p className="text-sm text-ink-600 dark:text-ink-300" role="status">
          {failed
            ? 'Couldn’t save this draft. Keep this window open.'
            : 'Draft saved in this tab for up to 24 hours. Signing out clears it.'}
          {!failed && to.channel === 'email' && ' Only the subject and message are saved.'}
        </p>
      )}
    </>
  );

  return {
    offer,
    focusAfterChoice,
    choose,
    busy,
    send,
    notice,
    review,
    failed,
    leave,
    warning,
    discard: () => {
      if (live.current) clearDraft(key);
    },
    isCurrent: () => live.current,
  };
}

export function DraftChoice({
  draft,
  restore,
  email = false,
}: {
  draft: ReturnType<typeof useOutgoingDraft>;
  email?: boolean;
  restore: (words: Words) => void;
}) {
  const saved = draft.offer!;
  const [checked, setChecked] = useState(false);
  const warning = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    // Verification disabled the action that had focus. Make the refusal
    // visible even when the two buttons are below the fold.
    if (!draft.busy && draft.warning && document.activeElement === document.body) warning.current?.focus();
  }, [draft.busy, draft.warning]);
  return (
    <section aria-label="Unfinished message" className="space-y-2 text-sm">
      <p className="font-semibold">Resume your draft for this recipient?</p>
      {saved.checking && (
        <>
          <p role="alert">{uncertain}</p>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I checked and
            still need this draft
          </label>
        </>
      )}
      <p>Review the message before sending.{email && ' Add any files or donation options again.'}</p>
      {draft.warning && <p ref={warning} tabIndex={-1} role="alert" className="text-red-700 dark:text-red-300">{draft.warning}</p>}
      <button
        type="button"
        className="btn-primary w-full"
        disabled={draft.busy || (saved.checking && !checked)}
        onClick={() => void draft.choose(restore)}
      >
        {draft.busy ? 'Checking recipient…' : 'Restore draft'}
      </button>
      <button type="button" className="btn-ghost w-full" disabled={draft.busy} onClick={() => void draft.choose()}>
        Discard draft
      </button>
    </section>
  );
}
