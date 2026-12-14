import { useEffect, useRef, useState } from 'react';
import { mailboxLink } from '@/lib/mailboxVisit';
import { releaseTopHold } from '@/lib/scrollToTop';
import { Link } from 'react-router-dom';
import { askConfirm } from '@/components/ConfirmDialog';
import { refusalWords, senderLabel, sharingNotice, type MailThread } from '@/lib/sponsorMail';
import { LiveMailbox, refusalWord, useMailFold, useMyMailList, useMyMailOpened, useSaveMail, useUntagMail } from '@/state/sponsorMail';
import { MailMessages } from './MailMessages';

// "My email with this sponsor": the signed-in rep's own Google Mail to and
// from this sponsor's people, read live. Drawn only for a rep whose
// organization's Google Workspace has been set up for it; for everyone else
// there is nothing here at all, and no error. A rep on such a Workspace who
// signed in some other way than with Google is told to sign in with Google.
//
// Only the rep sees this list. Nothing is kept until they save a
// conversation, which puts it in the sponsor's History for the whole charity.
export function MyMail({ charityId, customerId, userId, active, reveal }: {
  charityId: string; customerId: string; userId: string | null; active: boolean; reveal: boolean;
}) {
  const { state, address, domains, open, scope, toggle } = useMailFold(userId, charityId, customerId);
  const card = useRef<HTMLElement>(null);
  const shown = useRef(false);
  useEffect(() => {
    if (!reveal || shown.current || !card.current) return;
    // Show the card without opening or fetching private conversations.
    shown.current = true;
    releaseTopHold();
    card.current.focus({ preventScroll: true });
    card.current.scrollIntoView({ block: 'start' });
  }, [reveal, state]);
  // 'off': they turned mail reading off for themself in Settings.
  if (state === 'no' || state === 'off') return null;
  if (state === 'connect') {
    // This charity reads mail on domains of its own, and none of this
    // person's Google mailboxes is on one. They can connect one in Settings.
    return (
      <section ref={card} tabIndex={-1} aria-label="My email with this sponsor" className="card space-y-1 scroll-under-tall-top-bar">
        <h2 className="font-semibold">My email with this sponsor</h2>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Choose or verify your mailbox{domains.length > 0 ? ` on ${domains.join(' or ')}` : ''} to see your Google Mail with this sponsor.
        </p>
        {active && userId ? (
          <Link {...mailboxLink({ userId, charityId, customerId }, 'settings')}
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline dark:text-blue-300">
            Open Google mailboxes in Settings
          </Link>
        ) : (
          <p className="text-sm">Select this sponsor’s charity to manage its mailbox.</p>
        )}
      </section>
    );
  }
  if (state === 'sign-in') {
    // Their mailbox could be read, but not by this session: an admin's
    // sign-in link or a password does not prove whose mailbox it is.
    return (
      <section ref={card} tabIndex={-1} aria-label="My email with this sponsor" className="card space-y-1 scroll-under-tall-top-bar">
        <h2 className="font-semibold">My email with this sponsor</h2>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          To see your own Google Mail with this sponsor here, sign out and sign in again with the Google button.
        </p>
      </section>
    );
  }
  return (
    <section ref={card} tabIndex={-1} aria-label="My email with this sponsor" className="card space-y-3 scroll-under-tall-top-bar">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left min-h-[44px]"
        aria-expanded={open}
        onClick={toggle}
      >
        <h2 className="font-semibold">My email with this sponsor</h2>
        <span className="text-accent text-sm shrink-0">{open ? 'Close' : 'Look'}</span>
      </button>
      {open && address && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-sm text-ink-500 [overflow-wrap:anywhere] dark:text-ink-400">{address}</p>
          {active && userId && (
            <Link {...mailboxLink({ userId, charityId, customerId }, 'settings')}
              className="inline-flex min-h-11 items-center text-sm font-medium text-accent dark:text-blue-300">
              Manage inboxes
            </Link>
          )}
        </div>
      )}
      {open && <LiveMailbox.Provider key={scope} value={scope}>
        <Conversations charityId={charityId} customerId={customerId} />
      </LiveMailbox.Provider>}
    </section>
  );
}

// A refusal's one word, read from the function's answer, as a sentence.
export function useRefusal(err: unknown): string | null {
  const [words, setWords] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!err) {
      setWords(null);
      return;
    }
    refusalWord(err).then((w) => {
      if (live) setWords(refusalWords(w));
    });
    return () => {
      live = false;
    };
  }, [err]);
  return words;
}

function Conversations({ charityId, customerId }: { charityId: string; customerId: string }) {
  const list = useMyMailList(charityId, customerId, true);
  const [openId, setOpenId] = useState<string | null>(null);
  const refused = useRefusal(list.error);
  const pages = list.data?.pages ?? [];
  const threads = pages.flatMap((p) => p.threads);
  const first = pages[0];
  const canSave = pages.some((p) => p.can_save);

  if (list.isLoading) return <p className="text-sm text-ink-400 dark:text-ink-500">Reading your mailbox...</p>;
  if (list.isError) {
    return (
      <p className="text-sm text-ink-600 dark:text-ink-300">
        {refused ?? 'That did not work.'}{' '}
        <button type="button" className="text-accent underline" onClick={() => list.refetch()}>
          Try again
        </button>
      </p>
    );
  }
  return (
    <>
      {first && first.addresses === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Nobody on this sponsor has an email address yet, so there is nothing to look for.
        </p>
      ) : threads.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No mail with this sponsor in your mailbox.</p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {threads.map((t) => (
            <li key={t.thread_id} className="py-2">
              <ThreadRow
                thread={t}
                open={openId === t.thread_id}
                onToggle={() => setOpenId((id) => (id === t.thread_id ? null : t.thread_id))}
                charityId={charityId}
                customerId={customerId}
                canSave={canSave}
              />
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <button type="button" className="btn-ghost" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
          {list.isFetchingNextPage ? 'Reading...' : 'Older mail'}
        </button>
      )}
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Only you see this list, read from your own Google Mail just now. Nothing is kept until you save a conversation; a saved
        conversation goes in this sponsor&rsquo;s History, where everyone in the charity can read it.
      </p>
    </>
  );
}

function ThreadRow({
  thread: t,
  open,
  onToggle,
  charityId,
  customerId,
  canSave,
}: {
  thread: MailThread;
  open: boolean;
  onToggle: () => void;
  charityId: string;
  customerId: string;
  canSave: boolean;
}) {
  const who = t.last_direction === 'out' ? 'You' : senderLabel({ from_name: t.last_from_name, from_email: t.last_from_email });
  return (
    <>
      <button type="button" className="block w-full text-left min-h-[44px]" aria-expanded={open} onClick={onToggle}>
        <div className="flex items-center justify-between gap-3 text-xs text-ink-500 dark:text-ink-400">
          <span className="min-w-0 truncate">
            {who}
            {t.count > 1 ? ` · ${t.count} mails` : ''}
            {t.saved_id && (
              <span className="ml-2 rounded-full bg-ink-100 dark:bg-ink-800 px-2 py-0.5 text-[11px]">Saved</span>
            )}
          </span>
          <span className="shrink-0">{t.last_at ? new Date(t.last_at).toLocaleDateString() : ''}</span>
        </div>
        <p className="text-sm font-medium break-words">{t.subject?.trim() || '(no subject)'}</p>
        {!open && t.snippet && <p className="text-sm text-ink-500 dark:text-ink-400 line-clamp-2 break-words">{t.snippet}</p>}
      </button>
      {open && <Opened thread={t} charityId={charityId} customerId={customerId} canSave={canSave} />}
    </>
  );
}

function Opened({ thread: t, charityId, customerId, canSave }: { thread: MailThread; charityId: string; customerId: string; canSave: boolean }) {
  const opened = useMyMailOpened(charityId, customerId, t.thread_id);
  const save = useSaveMail(charityId, customerId);
  const untag = useUntagMail(customerId);
  const refused = useRefusal(opened.error ?? save.error ?? untag.error);
  const busy = save.isPending || untag.isPending;

  async function onSave() {
    if (!t.saved_id) {
      const ok = await askConfirm(
        'Save this conversation on the sponsor? Everyone in the charity will be able to read it in History. Your mailbox is not changed.',
        { confirmLabel: 'Save' },
      );
      if (!ok) return;
    }
    untag.reset();
    save.mutate(t.thread_id);
  }
  async function onUntag() {
    if (!t.saved_id) return;
    const ok = await askConfirm(
      'Take this conversation off the sponsor? The saved copy is deleted for everyone. Your mailbox is not changed.',
      { confirmLabel: 'Take off', danger: true },
    );
    if (ok) {
      save.reset();
      untag.mutate(t.saved_id);
    }
  }

  if (opened.isLoading) return <p className="mt-2 text-sm text-ink-400 dark:text-ink-500">Reading...</p>;
  if (opened.isError || !opened.data) return <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">{refused ?? 'That did not work.'}</p>;
  const leftOut = opened.data.left_out;
  return (
    <div className="mt-2 space-y-2">
      <MailMessages mail={opened.data.mail} kept={false} repLabel="You" />
      {leftOut > 0 && (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {leftOut === 1
            ? 'One more mail in this conversation is not shown: the sponsor is not on it.'
            : `${leftOut} more mails in this conversation are not shown: the sponsor is not on them.`}
        </p>
      )}
      {canSave && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={t.saved_id ? 'btn-ghost' : 'btn-primary'} disabled={busy} onClick={onSave}>
            {save.isPending ? 'Saving...' : t.saved_id ? 'Bring in newer mail' : 'Save to this sponsor'}
          </button>
          {t.saved_id && (
            <button type="button" className="btn-ghost" disabled={busy} onClick={onUntag}>
              {untag.isPending ? 'Taking off...' : 'Take off'}
            </button>
          )}
          <span role="status" className="text-xs text-ink-600 dark:text-ink-300">
            {!busy && sharingNotice(t.saved_id, save.data, untag.data?.removed)}
          </span>
        </div>
      )}
      {(save.isError || untag.isError) && <p className="text-sm text-red-600">{refused ?? 'That did not work.'}</p>}
    </div>
  );
}
