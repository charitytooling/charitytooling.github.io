import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2 [overflow-wrap:anywhere]">
      <h2 className="px-1 text-sm font-semibold text-ink-600 dark:text-ink-300">{title}</h2>
      <div className="card !p-0 divide-y divide-ink-100 dark:divide-ink-800">
        {children}
      </div>
    </section>
  );
}

export function SettingsLink({ to, label, hint, icon, badge, state }: {
  to: string; label: string; hint?: string; icon?: ReactNode; badge?: ReactNode; state?: unknown;
}) {
  return (
    <Link to={to} state={state}
      className="flex min-h-12 items-center gap-3 px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-ink-50 dark:hover:bg-ink-800 focus-visible:ring-inset">
      {icon && <span aria-hidden="true" className="shrink-0 text-accent dark:text-blue-300">{icon}</span>}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="block font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-ink-600 dark:text-ink-300">{hint}</span>}
      </span>
      {badge}
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-ink-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 5 5 5-5 5" />
      </svg>
    </Link>
  );
}

// Only load a task on its first visit, then retain its form if the user
// returns to the menu to check a related setting before saving.
export function SettingsTask({ active, children }: { active: boolean; children: ReactNode }) {
  const [visited, setVisited] = useState(active);
  useEffect(() => {
    if (active) setVisited(true);
  }, [active]);
  if (!active && !visited) return null;
  return <div hidden={!active} className="space-y-4">{children}</div>;
}
