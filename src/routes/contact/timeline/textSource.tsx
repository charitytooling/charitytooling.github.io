// Texts on the sponsor's timeline (to-do card #7, step 5): the charity's
// text messages with one sponsor, answered as timeline items. The timeline
// draws each one's line (Text, who, when, how it ended) and its words; the
// fold under it adds the number and, when a text did not go, why.
//
// A text is shown from its own row in `text_messages`: it writes no note.
// While that table does not exist, or the read is refused, this answers
// nothing and the Texts chip stays hidden.

import { prettyNumber } from '@/lib/phone';
import { didNotGo, keywordLine, statusLine, type TextMessage } from '@/lib/texts';
import type { TimelineItem, TimelineTone } from '@/lib/timeline';
import { usePhoneLine, usePhoneTables } from '@/state/phone';
import { useCustomerTexts, useLineTexts } from '@/state/texts';
import type { TimelineSource } from './source';

// How a text ended, in a rep's words, for the timeline's line.
export function textOutcome(t: Pick<TextMessage, 'direction' | 'status' | 'keyword'>): {
  outcome: string | null;
  tone: TimelineTone;
  attempt: 'tried' | 'answered' | null;
} {
  if (t.direction === 'inbound') {
    // The sponsor wrote, and was heard, whatever they wrote.
    if (t.keyword === 'stop') return { outcome: 'Asked to stop', tone: 'bad', attempt: 'answered' };
    if (t.keyword === 'start') return { outcome: 'Asked to get texts again', tone: 'good', attempt: 'answered' };
    if (t.keyword === 'help') return { outcome: 'Asked for help', tone: 'plain', attempt: 'answered' };
    return { outcome: null, tone: 'plain', attempt: 'answered' };
  }
  switch (t.status) {
    case 'delivered':
      return { outcome: 'Delivered', tone: 'good', attempt: 'tried' };
    case 'sent':
      return { outcome: 'Sent', tone: 'plain', attempt: 'tried' };
    case 'undelivered':
      // It left the line and did not arrive: a try, as a bounced email is.
      return { outcome: 'Not delivered', tone: 'bad', attempt: 'tried' };
    case 'failed':
    case 'refused':
      // It never left, so it is no try at the sponsor.
      return { outcome: 'Not sent', tone: 'bad', attempt: null };
    default:
      return { outcome: 'Sending', tone: 'plain', attempt: 'tried' };
  }
}

export function textItems(texts: TextMessage[]): TimelineItem<TextMessage>[] {
  return texts.map((t) => {
    const o = textOutcome(t);
    const out = t.direction === 'outbound';
    return {
      key: `text_messages:${t.id}`,
      source: 'text_messages',
      channel: 'text',
      at: t.created_at,
      direction: out ? 'out' : 'in',
      repId: t.rep_id,
      contactId: t.contact_id,
      customerId: t.customer_id,
      label: out ? 'Text' : 'Text in',
      outcome: o.outcome,
      tone: o.tone,
      attempt: o.attempt,
      typed: false,
      text: t.body.trim() || null,
      detail: t,
    };
  });
}

// Typed as the timeline's list of sources is (`TimelineSource<unknown>`): a
// source whose fold asks for its own row's type is not accepted there. Every
// item this source answers carries a TextMessage, so the fold reads it as one.
export const textSource: TimelineSource<unknown> = {
  source: 'text_messages',
  useItems(scope) {
    // Only a sponsor's page is served for now. The hooks are still called,
    // with nothing to ask, so their order never changes.
    const customerId = scope.kind === 'sponsor' ? scope.customerId : null;
    const hasTables = usePhoneTables();
    const line = usePhoneLine(scope.charityId, hasTables && !!customerId);
    const textsOn = useLineTexts(line.data?.id);
    const texts = useCustomerTexts(customerId, hasTables, textsOn);
    if (!customerId) return { items: [], loading: false };
    return { items: textItems(texts.data ?? []), loading: hasTables && texts.isLoading };
  },
  Fold({ item }) {
    const t = item.detail as TextMessage;
    const out = t.direction === 'outbound';
    const reserved = keywordLine(t.keyword);
    // "Delivered" and "Sending" are said by the line itself. The fold speaks
    // up when there is more to say: the carrier has not confirmed it yet, or
    // why it did not go.
    const more = out && (t.status === 'sent' || didNotGo(t)) ? statusLine(t) : '';
    return (
      <div className="mt-1 space-y-1 text-xs text-ink-500 dark:text-ink-400">
        <p>
          {out ? 'To ' : 'From '}
          {prettyNumber(t.other_number) || 'an unknown number'}, {out ? 'from' : 'to'} the charity&rsquo;s number.
        </p>
        {t.media_count > 0 && (
          <p>
            {t.media_count === 1 ? '1 picture or file came with it.' : `${t.media_count} pictures or files came with it.`} They are
            not kept.
          </p>
        )}
        {more && <p className={didNotGo(t) ? 'font-medium text-red-600 dark:text-red-400' : undefined}>{more}</p>}
        {reserved && <p className="font-medium text-amber-700 dark:text-amber-300">{reserved}</p>}
      </div>
    );
  },
};
