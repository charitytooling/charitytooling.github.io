import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Modal } from '@/components/Modal';

// Only the sponsor page offers a full-page editor. Other callers (calendar,
// meeting changes, etc.) keep their usual modal and focus trap.
export const MessageSurface = createContext<'page' | 'hidden' | 'modal'>('modal');

export function MessageDialog({ title, children, onClose }: {
  title: string; children: ReactNode; onClose: () => void;
}) {
  const surface = useContext(MessageSurface);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (surface === 'page' && !panel.current?.contains(document.activeElement)) {
      panel.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, [surface]);
  if (surface === 'modal') return <Modal title={title} onClose={onClose}>{children}</Modal>;
  // Keep the actual controls mounted when switching. Neither the shell's
  // footer nor the live call belongs inside a modal focus trap.
  return (
    <div ref={panel} hidden={surface === 'hidden'} className="card" role="dialog"
      aria-label={title} tabIndex={-1} onKeyDown={e => {
        if (e.key === 'Escape' && !e.defaultPrevented && !e.nativeEvent.isComposing &&
            !e.repeat && e.currentTarget.contains(e.target as Node)) onClose();
      }}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{title}</h2>
        <button type="button" className="btn-ghost h-11 w-11 shrink-0 text-xl" aria-label="Close" onClick={onClose}>×</button>
      </div>
      {children}
    </div>
  );
}
