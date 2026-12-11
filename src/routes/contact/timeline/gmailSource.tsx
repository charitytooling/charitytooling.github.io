// Saved Gmail conversations on the sponsor's timeline: the conversations a
// rep saved on a sponsor from their own Google Mail (sponsor_mail_threads,
// written only by the sponsor-mail function). One item per conversation, at
// its newest mail; its mail is read and drawn when the fold is opened.
//
// While the tables do not exist or cannot be read this answers nothing, and
// the Gmail chip stays hidden.

import { useMemo, useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { teammateLabel } from '@/lib/relationships';
import { refusalWords, type SavedThread } from '@/lib/sponsorMail';
import type { TimelineItem, TimelineScope } from '@/lib/timeline';
import { refusalWord, useSavedMail, useSavedMailThreads, useSavedMailThreadsSince, useUntagMail } from '@/state/sponsorMail';
import { MailMessages } from '../MailMessages';
import type { TimelineCtx, TimelineSource } from './source';

const SOURCE = 'sponsor_mail_threads';

// A saved conversation as the timeline's item. 'out' when the rep wrote last,
// 'in' when the sponsor's side did. It counts as answered once anyone but the
// rep has written in it; until then the rep has tried.
export function savedMailItem(t: SavedThread): TimelineItem<SavedThread> {
  const mails = t.mail_count === 1 ? '1 mail' : `${t.mail_count} mails`;
  return {
    key: `${SOURCE}:${t.id}`,
    source: SOURCE,
    channel: 'gmail',
    at: t.last_mail_at ?? t.saved_at,
    direction: t.last_direction,
    repId: t.user_id,
    contactId: t.contact_id,
    customerId: t.customer_id,
    label: 'Gmail',
    outcome: t.in_count > 0 ? `${mails}, they replied` : mails,
    tone: 'plain',
    attempt: t.in_count > 0 ? 'answered' : 'tried',
    typed: false,
    text: t.subject?.trim() || '(no subject)',
    detail: t,
  };
}

function useItems(scope: TimelineScope) {
  const sponsor = useSavedMailThreads(scope.kind === 'sponsor' ? scope.customerId : null);
  const charity = useSavedMailThreadsSince(
    scope.kind === 'charity' ? scope.charityId : null,
    scope.kind === 'charity' ? scope.since : null,
    scope.kind === 'charity' ? scope.repId : null,
  );
  const q = scope.kind === 'sponsor' ? sponsor : charity;
  const items = useMemo(() => (q.data ?? []).map(savedMailItem), [q.data]);
  return { items, loading: q.isLoading };
}

// The conversation's mail, read when asked for, and Take off for the rep who
// saved it or an admin of the charity.
function Fold({ item, ctx }: { item: TimelineItem<SavedThread>; ctx: TimelineCtx }) {
  const t = item.detail;
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const mail = useSavedMail(open ? t.id : null);
  const untag = useUntagMail(t.customer_id);
  const mine = !!ctx.userId && t.user_id === ctx.userId;
  const rep = ctx.teammates.find((m) => m.user_id === t.user_id);
  const repLabel = mine ? 'You' : rep ? teammateLabel(rep) : 'The rep';

  async function onUntag() {
    const ok = await askConfirm(
      'Take this conversation off the sponsor? The saved copy is deleted for everyone. Nobody’s mailbox is changed.',
      { confirmLabel: 'Take off', danger: true },
    );
    if (!ok) return;
    setFailed(null);
    untag.mutate(t.id, { onError: async (err) => setFailed(refusalWords(await refusalWord(err))) });
  }

  return (
    <div className="mt-1 space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="text-accent" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide the mail' : 'Read the mail'}
        </button>
        {(mine || ctx.isAdmin) && (
          <button type="button" className="text-accent" disabled={untag.isPending} onClick={onUntag}>
            {untag.isPending ? 'Taking off...' : 'Take off'}
          </button>
        )}
        <span className="text-xs text-ink-500 dark:text-ink-400">Saved from {mine ? 'your' : `${repLabel}’s`} Google Mail</span>
      </div>
      {failed && <p className="text-sm text-red-600">{failed}</p>}
      {open && mail.isLoading && <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>}
      {open && mail.isError && <p className="text-sm text-red-600">Could not load the mail.</p>}
      {open && mail.data && <MailMessages mail={mail.data} kept repLabel={repLabel} />}
    </div>
  );
}

export const gmailSource: TimelineSource<SavedThread> = {
  source: SOURCE,
  useItems,
  Fold,
};
