import { useState } from 'react';
import { senderLabel, sizeWords, type MailMessage } from '@/lib/sponsorMail';

// How much of a long mail shows before "Show all".
const SHORT = 700;

// The mail of one conversation, oldest first, as plain words. Used for mail
// read live from the rep's own mailbox and for a saved conversation alike.
// `kept` says which it is: a saved mail's attachments were not kept.
// `repLabel` names the rep on mail they sent: "You", or their name.
export function MailMessages({ mail, kept, repLabel }: { mail: MailMessage[]; kept: boolean; repLabel: string }) {
  return (
    <ul className="space-y-2">
      {mail.map((m) => (
        <li key={m.id} className="rounded-lg border border-ink-100 dark:border-ink-800 px-3 py-2">
          <OneMail m={m} kept={kept} repLabel={repLabel} />
        </li>
      ))}
    </ul>
  );
}

export function OneMail({ m, kept, repLabel, showTime = true }: { m: MailMessage; kept: boolean; repLabel: string; showTime?: boolean }) {
  const [all, setAll] = useState(false);
  const words = m.body_text ?? '';
  const long = words.length > SHORT;
  const files = Array.isArray(m.attachments) ? m.attachments : [];
  return (
    <>
      <div className="flex items-start justify-between gap-3 text-xs text-ink-500 dark:text-ink-400">
        <span className="min-w-0 break-words">
          <span className="font-medium text-ink-700 dark:text-ink-200">{m.direction === 'out' ? repLabel : senderLabel(m)}</span>
          {m.to_emails.length > 0 && <> to {m.to_emails.join(', ')}</>}
          {m.cc_emails.length > 0 && <>, cc {m.cc_emails.join(', ')}</>}
        </span>
        {showTime && m.sent_at && <span className="shrink-0">{new Date(m.sent_at).toLocaleString()}</span>}
      </div>
      {words ? (
        <p className="mt-1 text-sm whitespace-pre-wrap break-words">{long && !all ? `${words.slice(0, SHORT)}…` : words}</p>
      ) : (
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">No words in this mail.</p>
      )}
      {long && (
        <button type="button" className="mt-1 text-accent text-sm" onClick={() => setAll((v) => !v)}>
          {all ? 'Show less' : 'Show all'}
        </button>
      )}
      {files.length > 0 && (
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400 break-words">
          {kept ? 'Attached in Gmail (files are not kept here): ' : 'Attached: '}
          {files.map((f) => (f.size != null ? `${f.name} (${sizeWords(f.size)})` : f.name)).join(', ')}
        </p>
      )}
    </>
  );
}
