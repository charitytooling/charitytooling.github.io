import { useState, type ReactNode } from 'react';
import { MailIcon, MessageIcon } from './ReachOut';

type Panel = 'note' | 'call';
type Message = { open: () => void; off?: string };

// Only note and call have inline panels. Ignore old email/text tab preferences:
// returning to a sponsor must never open a message without a deliberate press.
function lastPanel(foldable: boolean): Panel | null {
  try {
    const id = localStorage.getItem('ct.composer.tab');
    if (foldable && (localStorage.getItem('ct.composer.open') !== '1' || (id !== 'note' && id !== 'call'))) return null;
    return id === 'call' ? 'call' : 'note';
  } catch {
    return foldable ? null : 'note';
  }
}

export function Composer({ email, text, panels, title, foldable = false, foldCount = 0 }: {
  email: Message;
  text?: Message;
  panels: { id: Panel; label: string; icon: ReactNode; panel: ReactNode }[];
  title?: string;
  foldable?: boolean;
  foldCount?: number;
}) {
  const [active, setActive] = useState<Panel | null>(() => lastPanel(foldable));
  const [folds, setFolds] = useState(foldCount);
  if (folds !== foldCount) {
    setFolds(foldCount);
    if (foldable) setActive(null);
  }

  function toggle(id: Panel) {
    const next = foldable && active === id ? null : id;
    setActive(next);
    try {
      localStorage.setItem('ct.composer.tab', id);
      if (foldable) localStorage.setItem('ct.composer.open', next ? '1' : '0');
    } catch { /* This visit still works without storage. */ }
  }

  const button = 'inline-flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 text-xs font-semibold leading-tight transition-colors sm:flex-row sm:gap-2 sm:px-2 sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
  const secondary = 'border border-ink-200 bg-white text-ink-700 hover:bg-ink-50 dark:border-ink-600 dark:bg-ink-800 dark:text-ink-100 dark:hover:bg-ink-700';
  const disabled = 'disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500 dark:disabled:bg-ink-800 dark:disabled:text-ink-400';

  return (
    <section className="card space-y-2 !p-2 sm:!p-3" data-block="composer" aria-label="Contact sponsor or add a note">
      {title && <p data-part="title" className="truncate px-1 text-xs font-medium text-ink-600 dark:text-ink-300">{title}</p>}
      <div className={text ? 'grid grid-cols-[1.2fr_1.1fr_1.1fr_0.8fr] gap-1 sm:gap-2' : 'grid grid-cols-3 gap-2'}>
        <button id="composer-email" type="button" aria-haspopup="dialog" disabled={!!email.off}
          aria-describedby={email.off ? 'email-unavailable' : undefined} onClick={email.open}
          className={`${button} ${disabled} bg-accent text-white hover:bg-accent-hover`}>
          <span aria-hidden="true"><MailIcon /></span>New email
        </button>
        {text && (
          <button id="composer-text" type="button" aria-haspopup="dialog" disabled={!!text.off}
            aria-describedby={text.off ? (text.off === email.off ? 'email-unavailable' : 'text-unavailable') : undefined} onClick={text.open}
            className={`${button} ${disabled} ${email.off ? 'bg-accent text-white hover:bg-accent-hover' : 'border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900'}`}>
            <span aria-hidden="true"><MessageIcon /></span>New text
          </button>
        )}
        {panels.map(({ id, icon, label }) => (
          <button key={id} type="button" id={`composer-${id}`} aria-expanded={active === id}
            aria-controls={`composer-panel-${id}`} onClick={() => toggle(id)}
            className={`${button} ${active === id ? 'bg-ink-200 text-ink-900 dark:bg-ink-600 dark:text-white' : secondary}`}>
            <span aria-hidden="true">{icon}</span>{label}
            {active === id && foldable && (
              <svg aria-hidden="true" viewBox="0 0 16 16" className="hidden h-4 w-4 sm:block" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m4 6 4 4 4-4" />
              </svg>
            )}
          </button>
        ))}
      </div>
      {email.off && <p id="email-unavailable" className="text-xs text-ink-600 dark:text-ink-300">{email.off}</p>}
      {text?.off && text.off !== email.off && <p id="text-unavailable" className="text-xs text-ink-600 dark:text-ink-300">{text.off}</p>}
      {/* Keep both mounted so a note in progress survives opening a message or the call controls. */}
      {panels.map(({ id, panel }) => (
        <div key={id} id={`composer-panel-${id}`} role="region" aria-labelledby={`composer-${id}`} hidden={active !== id}>
          {panel}
        </div>
      ))}
    </section>
  );
}
