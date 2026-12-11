import { Link, Navigate } from 'react-router-dom';
import { prettyNumber } from '@/lib/phone';
import { dayWords, endWords, switchWord, type LineRow } from '@/lib/phoneLines';
import { useMyCharities } from '@/state/charities';
import { useAllLines } from '@/state/phoneLines';
import { useIsSuperAdmin } from '@/state/profile';

// Every phone line and the charity that holds it, for a super admin (to-do
// card #7): where each number's calls and texts are filed, at a glance. A
// line is added, moved or retired on its charity's own admin page, which
// each row links to. Read through list_phone_lines(), which answers a super
// admin alone.
export function PhoneLines() {
  const isSuper = useIsSuperAdmin();
  const all = useAllLines(isSuper);
  const charities = useMyCharities();

  if (!isSuper) return <Navigate to="/admin" replace />;

  const lines = all.data ?? null;
  const live = (lines ?? []).filter((l) => l.active);
  const retired = (lines ?? [])
    .filter((l) => !l.active)
    .sort((a, b) => (b.retired_at ?? b.created_at).localeCompare(a.retired_at ?? a.created_at));
  const holding = new Set(live.map((l) => l.charity_id));
  const without = (charities.data ?? []).filter((c) => !holding.has(c.id));

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Phone lines</h1>
          <p className="text-ink-500 dark:text-ink-400 text-sm">
            Each number and the charity it belongs to. Calls and texts to a number are filed under that charity.
          </p>
        </div>
        <Link to="/admin" className="text-ink-500 dark:text-ink-400 text-sm">
          Back
        </Link>
      </header>

      {all.isLoading ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : !lines ? (
        <div className="card">
          <p className="text-sm text-ink-500 dark:text-ink-400">
            The list of lines could not be read. It is here once the database has been brought up to date.
          </p>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Lines in use
            </h2>
            {live.length === 0 ? (
              <div className="card">
                <p className="text-sm text-ink-500 dark:text-ink-400">No charity has a line.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {live.map((l) => (
                  <li key={l.id}>
                    <LiveLine line={l} from={l.moved_from ? (lines.find((x) => x.id === l.moved_from) ?? null) : null} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {without.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Charities with no line
              </h2>
              <div className="card">
                <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                  {without.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/admin/charities/${c.id}`}
                        className="flex min-h-[44px] items-center justify-between gap-2 text-sm hover:text-accent"
                      >
                        <span className="min-w-0 break-words">
                          {c.name}
                          {c.is_sandbox && <SandboxTag />}
                        </span>
                        <span className="shrink-0 text-ink-400 dark:text-ink-500">›</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {retired.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Retired lines
              </h2>
              <div className="card">
                <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                  {retired.map((l) => (
                    <li key={l.id} className="py-2 text-sm">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium">{prettyNumber(l.phone_number)}</span>
                        <Link to={`/admin/charities/${l.charity_id}`} className="text-accent hover:underline">
                          {l.charity_name}
                        </Link>
                        {l.charity_is_sandbox && <SandboxTag />}
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400">
                        {endWords(l)}. What was filed on it stays with {l.charity_name}.
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function SandboxTag() {
  return (
    <span className="ml-2 rounded-full bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300">
      sandbox
    </span>
  );
}

function LiveLine({ line, from }: { line: LineRow; from: LineRow | null }) {
  return (
    <Link
      to={`/admin/charities/${line.charity_id}`}
      className="card flex items-center justify-between gap-3 hover:border-accent/40 transition"
    >
      <div className="min-w-0 space-y-1">
        <div className="font-semibold">{prettyNumber(line.phone_number)}</div>
        <div className="text-sm break-words">
          {line.charity_name}
          {line.charity_is_sandbox && <SandboxTag />}
        </div>
        <dl className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-500 dark:text-ink-400">
          <Switch name="Call here" on={line.talk_enabled} />
          <Switch name="Calls coming in" on={line.inbound_enabled} />
          <Switch name="Texts" on={line.texts_enabled} />
          <Switch name="Recording notice" on={line.notice_enabled} />
        </dl>
        <div className="text-xs text-ink-500 dark:text-ink-400">
          {from ? `Moved from ${from.charity_name}` : 'Added'} on {dayWords(line.created_at)}
          {line.added_by_name ? ` by ${line.added_by_name}` : ''}. Twilio account ending {line.account_tail}.
        </div>
      </div>
      <span className="shrink-0 text-ink-400 dark:text-ink-500">›</span>
    </Link>
  );
}

// One switch as words, never colour alone.
function Switch({ name, on }: { name: string; on: boolean | null }) {
  return (
    <div className="flex gap-1">
      <dt>{name}:</dt>
      <dd className={on ? 'font-semibold text-ink-800 dark:text-ink-100' : ''}>{switchWord(on)}</dd>
    </div>
  );
}
