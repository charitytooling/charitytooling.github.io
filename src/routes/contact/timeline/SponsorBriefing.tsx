import { useEffect, useRef, useState } from 'react';
import { prettyNumber } from '@/lib/phone';
import { parseYmd, personName, toYmd } from '@/lib/relationships';
import type { TextMessage } from '@/lib/texts';
import type { CallDetail, EmailDetail, NoteDetail, TimelineItem } from '@/lib/timeline';
import type { NoteRow } from '@/state/notes';
import type { SavedMailDetail } from './gmailSource';
import type { TimelineCtx } from './source';

type Scope = { charityId: string; customerId: string };
type Kind = 'note' | 'exchange' | 'stop' | 'start';

// Only the lines already drawn by History, newest first. Validate the source
// of folded words too. Never open a fold or read a body from the backing row.
function classify(item: TimelineItem, { charityId, customerId }: Scope): Kind | null {
  if (item.customerId !== customerId) return null;
  const here = (row: { customer_id: string | null; charity_id: string }) =>
    row.customer_id === customerId && row.charity_id === charityId;
  switch (item.source) {
    case 'notes':
      return here((item.detail as NoteDetail<NoteRow>).note) && item.text?.trim() ? 'note' : null;
    case 'calls': {
      const { call, note } = item.detail as CallDetail<NoteRow>;
      if (!here(call) || (note && !here(note))) return null;
      return item.text?.trim() ? 'note' : 'exchange';
    }
    case 'email_log': {
      // The sponsor email log selects customer_id, without charity_id.
      const { email, note } = item.detail as EmailDetail<NoteRow>;
      if (email.customer_id !== customerId || (note && !here(note))) return null;
      if ('charity_id' in email && email.charity_id !== charityId) return null;
      return 'exchange';
    }
    case 'sponsor_mail_messages': {
      const { line, thread } = item.detail as SavedMailDetail;
      if ('charity_id' in line && line.charity_id !== charityId) return null;
      return thread && here(thread) && line.thread_id === thread.id && line.customer_id === customerId ? 'exchange' : null;
    }
    case 'text_messages': {
      const text = item.detail as TextMessage;
      if (!here(text) || text.set_aside_at) return null;
      if (text.status === 'refused') return 'stop';
      if (text.direction === 'inbound' && (text.keyword === 'stop' || text.keyword === 'start')) return text.keyword;
      return 'exchange';
    }
    default:
      // Follow-ups belong to the conversation summary. New sources opt in.
      return null;
  }
}

function excerpt(text: string | null) {
  const words = text?.trim().replace(/\s+/g, ' ') ?? '';
  const limit = 120;
  if (words.length <= limit) return words;
  const chars = Array.from(words);
  return chars.length > limit ? chars.slice(0, limit).join('') + '…' : words;
}

// Keep room for conflicting notes even in a run of messages. A text
// preference is a dated event, never permission for this or another number.
// A date switches from highlights to every eligible entry in the visible
// range. History groups by device-local calendar day, including across DST.
export function briefingItems(visible: TimelineItem[], scope: Scope, since?: Date) {
  const remaining = { note: 2, exchange: 2, stop: 1, start: 1 };
  const entries = [];
  for (const item of visible) {
    const kind = classify(item, scope);
    if (!kind) continue;
    if (since) {
      if (!(Date.parse(item.at) >= since.getTime())) continue;
    } else {
      if (!remaining[kind]) continue;
      remaining[kind]--;
    }
    const preference = kind === 'stop' || kind === 'start';
    const refused = kind === 'stop' && item.direction === 'out';
    entries.push({
      key: item.key,
      at: item.at,
      contactId: item.contactId,
      number: preference ? prettyNumber((item.detail as TextMessage).other_number) : '',
      label: kind === 'note' && item.channel === 'call'
        ? item.direction === 'in' ? 'Incoming call note' : 'Call note'
        : item.label,
      outcome: refused ? 'Not sent after opt-out' : item.outcome,
      warning: kind === 'stop' || item.tone === 'bad',
      quote: refused ? '' : excerpt(item.text),
    });
  }
  return entries;
}

type Props = { visible: TimelineItem[]; scope: Scope; prefix: string; people: TimelineCtx['people'] };

export function SponsorBriefing(props: Props) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  // At the foot of History the composer can cover the new lines. Move only
  // on opening, after the excerpts have added their height to the page.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'start' });
  }, [open]);

  return (
    <details
      ref={panel}
      className="scroll-under-tall-top-bar text-xs [overflow-wrap:anywhere]"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer py-3 font-medium text-accent">Sponsor briefing</summary>
      {open && <BriefingPanel {...props} />}
    </details>
  );
}

export function weekStart(today: Date) {
  const first = new Date(today);
  first.setDate(first.getDate() - 6);
  return toYmd(first);
}

// Keep the choice inside the open panel. No visit log, extra reads or
// persistent filter when a different rep, sponsor or charity opens History.
function BriefingPanel(props: Props) {
  const [date, setDate] = useState('');
  const today = new Date();
  const latest = toYmd(today);
  const invalid = date > latest;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-x-3">
        <label className="min-w-0 max-w-full font-medium">
          Catch up since
          <input
            className="field mt-1 min-h-11 px-2 py-2"
            type="date"
            max={latest}
            value={date}
            aria-invalid={invalid}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="min-h-11 font-medium text-accent underline"
          onClick={() => setDate(date ? '' : weekStart(today))}
        >
          {date ? 'Highlights' : 'Last 7 days'}
        </button>
      </div>
      {invalid
        ? <p role="alert">Choose today or an earlier date.</p>
        : <BriefingEntries {...props} since={date ? parseYmd(date) : undefined} />}
    </div>
  );
}

export function BriefingEntries({ visible, scope, prefix, people, since }: Props & { since?: Date }) {
  const entries = briefingItems(visible, scope, since);
  if (!entries.length && !since) return <p>No notes or exchanges to quote in this view.</p>;

  return (
    <>
      <p role="status" className="text-ink-600 dark:text-ink-300">
        {since ? (
          <>
            {entries.length === 0 ? 'No matching entries' : entries.length === 1 ? '1 entry' : `${entries.length} entries`}
            {' '}since {since.toLocaleDateString(undefined, { dateStyle: 'medium' })}, in your local time.
            {' '}Only notes and exchanges in the History shown are included.
          </>
        ) : entries.length === 1 ? 'Only one entry to show from this view.' : 'Selected from the History shown. Notes may disagree.'}
        {entries.length > 0 && ' Verify promises in the originals and confirm permission before texting.'}
      </p>
      <ul className="divide-y divide-ink-200 dark:divide-ink-700">
        {entries.map(({ key, at, label, outcome, quote, warning, contactId, number }) => {
          const person = contactId && people.find((p) => p.id === contactId);
          const target = prefix + key;
          return (
            <li key={key}>
              <button
                type="button"
                aria-controls={target}
                className="block min-h-11 w-full py-2 text-left hover:bg-ink-50 dark:hover:bg-ink-800"
                onClick={() => {
                  const source = document.getElementById(target);
                  source?.focus({ preventScroll: true });
                  source?.scrollIntoView({ block: 'center' });
                }}
              >
                <span className="font-medium">{label}</span>
                {person && <> · {personName(person)}</>}
                {number && <> · {number}</>}
                {outcome && <span className={warning ? 'font-medium text-red-700 dark:text-red-400' : ''}> · {outcome}</span>}
                {' · '}<time dateTime={at}>{new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                {' · '}<span className="text-accent underline">View original</span>
                {quote && <span className="mt-0.5 block text-sm">“{quote}”</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
