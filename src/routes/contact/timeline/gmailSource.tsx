// Saved Gmail on the sponsor's timeline: the mail of the conversations a rep
// saved on a sponsor from their own Google Mail (sponsor_mail_messages, under
// sponsor_mail_threads; both written only by the sponsor-mail function). One
// item per saved mail, so each sorts by its own time and "last tried / last
// answered" reads true. A mail's words are read when its fold is opened.
//
// While the tables do not exist or cannot be read this answers nothing, and
// the Gmail chip stays hidden. It serves a sponsor's page, and the charity's
// Activity page (every sponsor's saved mail since a day).

import { useMemo, useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { teammateLabel } from '@/lib/relationships';
import { refusalWords, type SavedLine, type SavedThread } from '@/lib/sponsorMail';
import type { TimelineItem, TimelineScope } from '@/lib/timeline';
import {
  CHARITY_MAIL_LIMIT,
  refusalWord,
  useCharitySavedMail,
  useSavedMailLines,
  useSavedMailOne,
  useSavedMailThreads,
  useUntagMail,
} from '@/state/sponsorMail';
import { MailMessages } from '../MailMessages';
import type { TimelineCtx, TimelineSource } from './source';

const SOURCE = 'sponsor_mail_messages';

// A saved mail and the conversation it was saved in.
export type SavedMailDetail = { line: SavedLine; thread: SavedThread | null };

// A saved mail as the timeline's item. 'in' and answered when one of the
// sponsor's own addresses sent it; everything else in the conversation (the
// rep's mail, a colleague's who copied the sponsor in) is the charity
// reaching out, and a try.
export function savedMailItem(line: SavedLine, thread: SavedThread | null): TimelineItem<SavedMailDetail> {
  const subject = line.subject?.trim() || '(no subject)';
  return {
    key: `${SOURCE}:${line.id}`,
    source: SOURCE,
    channel: 'gmail',
    at: line.sent_at ?? line.created_at,
    direction: line.from_sponsor ? 'in' : 'out',
    repId: thread?.user_id ?? null,
    contactId: thread?.contact_id ?? null,
    customerId: line.customer_id,
    label: 'Gmail',
    outcome: line.from_sponsor ? 'Received' : 'Sent',
    tone: 'plain',
    attempt: line.from_sponsor ? 'answered' : 'tried',
    typed: false,
    text: line.snippet?.trim() ? `${subject}\n${line.snippet.trim()}` : subject,
    detail: { line, thread },
  };
}

function useItems(scope: TimelineScope) {
  const customerId = scope.kind === 'sponsor' ? scope.customerId : null;
  const since = scope.kind === 'charity' ? scope.since : null;
  const lines = useSavedMailLines(customerId);
  const threads = useSavedMailThreads(customerId);
  const wide = useCharitySavedMail(since ? scope.charityId : null, since);
  const lineRows = since ? wide.data?.lines : lines.data;
  const threadRows = since ? wide.data?.threads : threads.data;
  const items = useMemo(() => {
    const byId = new Map((threadRows ?? []).map((t) => [t.id, t]));
    return (lineRows ?? []).map((l) => savedMailItem(l, byId.get(l.thread_id) ?? null));
  }, [lineRows, threadRows]);
  if (since) return { items, loading: wide.isLoading, cut: (wide.data?.lines.length ?? 0) >= CHARITY_MAIL_LIMIT };
  return { items, loading: !!customerId && (lines.isLoading || threads.isLoading) };
}

// The mail's words, read when asked for, and Take off (the whole saved
// conversation) for the rep who saved it or an admin of the charity.
function Fold({ item, ctx }: { item: TimelineItem<SavedMailDetail>; ctx: TimelineCtx }) {
  const { line, thread } = item.detail;
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const mail = useSavedMailOne(open ? line.id : null);
  const untag = useUntagMail(line.customer_id);
  const mine = !!ctx.userId && thread?.user_id === ctx.userId;
  const rep = ctx.teammates.find((m) => m.user_id === thread?.user_id);
  const repLabel = mine ? 'You' : rep ? teammateLabel(rep) : 'The rep';
  const others = (thread?.mail_count ?? 1) - 1;

  async function onUntag() {
    const ok = await askConfirm(
      others > 0
        ? `Take this conversation off the sponsor? This mail and the ${others === 1 ? 'one other' : `${others} others`} saved with it are deleted here for everyone. Nobody’s mailbox is changed.`
        : 'Take this mail off the sponsor? The saved copy is deleted for everyone. Nobody’s mailbox is changed.',
      { confirmLabel: 'Take off', danger: true },
    );
    if (!ok) return;
    setFailed(null);
    untag.mutate(line.thread_id, { onError: async (err) => setFailed(refusalWords(await refusalWord(err))) });
  }

  return (
    <div className="mt-1 space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
        <span className="mr-auto text-xs text-ink-500 dark:text-ink-400">Saved from {mine ? 'your' : `${repLabel}’s`} Google Mail</span>
        <button type="button" className="text-accent" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide the mail' : 'Read the mail'}
        </button>
        {(mine || ctx.isAdmin) && (
          <button type="button" className="text-accent" disabled={untag.isPending} onClick={onUntag}>
            {untag.isPending ? 'Taking off...' : 'Take off this sponsor'}
          </button>
        )}
      </div>
      {failed && <p className="text-sm text-red-600">{failed}</p>}
      {open && mail.isLoading && <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>}
      {open && (mail.isError || mail.data === null) && <p className="text-sm text-red-600">Could not load the mail.</p>}
      {open && mail.data && <MailMessages mail={[mail.data]} kept repLabel={repLabel} />}
    </div>
  );
}

export const gmailSource: TimelineSource<SavedMailDetail> = {
  source: SOURCE,
  useItems,
  Fold,
};
