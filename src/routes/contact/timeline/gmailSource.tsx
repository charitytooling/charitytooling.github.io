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
import { OneMail } from '../MailMessages';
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

// Read the body only on demand. Only the rep who saved the conversation
// or an admin can remove it from the sponsor’s shared History.
function Fold({ item, ctx, open }: { item: TimelineItem<SavedMailDetail>; ctx: TimelineCtx; open: boolean }) {
  const { line, thread } = item.detail;
  const [failed, setFailed] = useState<string | null>(null);
  const mail = useSavedMailOne(open ? line.id : null);
  const untag = useUntagMail(line.customer_id);
  const mine = !!ctx.userId && thread?.user_id === ctx.userId;
  const rep = ctx.teammates.find((m) => m.user_id === thread?.user_id);
  const repLabel = mine ? 'You' : rep ? teammateLabel(rep) : 'The rep';
  const count = thread?.mail_count;

  async function onUntag() {
    const ok = await askConfirm(
      count && count > 1
        ? `Remove all ${count} emails in this conversation from History for everyone? The originals stay in Gmail.`
        : 'Remove this conversation from History for everyone? The original stays in Gmail.',
      { confirmLabel: 'Remove', danger: true },
    );
    if (!ok) return;
    setFailed(null);
    untag.mutate(line.thread_id, { onError: async (err) => setFailed(refusalWords(await refusalWord(err))) });
  }

  return (
    <div className="mt-2 text-sm [overflow-wrap:anywhere]">
      <p className={`font-semibold ${open ? '' : 'line-clamp-2'}`}>{line.subject?.trim() || '(no subject)'}</p>
      {(!open || !mail.data) && line.snippet?.trim() && (
        <p className={`mt-0.5 leading-relaxed text-ink-700 dark:text-ink-200 ${open ? '' : 'line-clamp-3'}`}>{line.snippet.trim()}</p>
      )}
      {open && (
        <div className="mt-1.5 space-y-2">
          {mail.isLoading ? <p role="status" className="text-xs">Loading email…</p>
            : mail.isError || !mail.data ? <p role="alert" className="text-red-700 dark:text-red-300">Couldn’t load this email.</p>
            : <OneMail m={mail.data} kept repLabel={repLabel} showTime={false} />}
          <div className="flex flex-wrap items-center justify-end gap-x-3 border-t border-ink-200 text-xs dark:border-ink-700">
            <span className="mr-auto py-2 text-ink-600 dark:text-ink-400">Saved by {mine ? 'you' : rep ? repLabel : 'a teammate'}</span>
            {(mine || ctx.isAdmin) && (
              <button type="button" className="min-h-11 font-medium text-red-700 hover:underline dark:text-red-300"
                disabled={untag.isPending} onClick={onUntag}>
                {untag.isPending ? 'Removing…' : 'Remove from History'}
              </button>
            )}
          </div>
          {failed && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{failed}</p>}
        </div>
      )}
    </div>
  );
}

export const gmailSource: TimelineSource<SavedMailDetail> = {
  source: SOURCE,
  useItems,
  Fold,
};
