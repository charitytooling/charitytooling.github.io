import { useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { useApprovedAgents, useTakeBackAgent, type ApprovedAgent } from '@/state/agents';

// Settings, "Agents" (card #15). Each agent the signed-in person approved to
// act as them, with when, and Take back.
//
// Until this, an approval could only be taken back in the Supabase dashboard,
// by the owner. An approved agent holds a sign-in of its person's own (see
// "What approving an agent means" in mcp/README.md), so the person who gave
// it should be able to see it and end it.
//
// Hidden when the person has approved none, and when the server does not
// answer, so nobody who has never met an agent sees a word about them.
export function AgentsSection() {
  const approved = useApprovedAgents();
  const takeBack = useTakeBackAgent();
  const [error, setError] = useState<string | null>(null);
  const [taking, setTaking] = useState<string | null>(null);

  const agents = approved.data?.agents ?? [];
  if (!approved.data?.available || agents.length === 0) return null;

  async function onTakeBack(agent: ApprovedAgent) {
    const ok = await askConfirm(
      `Take back ${agent.name}? Its sign-in as you ends, and it has to ask you again before it can act as you. What it already did stays.`,
      { confirmLabel: 'Take back', danger: true },
    );
    if (!ok) return;
    setError(null);
    setTaking(agent.clientId);
    try {
      await takeBack.mutateAsync(agent.clientId);
    } catch (err) {
      // The server's own words, closed with a full stop if it left one off.
      const why = (err instanceof Error && err.message.trim()) || 'The server did not answer';
      setError(`${agent.name} was not taken back, and can still act as you. ${why.replace(/[.\s]+$/, '')}. Try again in a moment.`);
    } finally {
      setTaking(null);
    }
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Agents</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Agents you approved to act as you. Each can do what your account can, in CharityTooling and CostTooling.
          Take back one you no longer use, or do not recognize.
        </p>
      </div>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {agents.map((a) => (
          <li key={a.clientId} className="py-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium break-words">{a.name}</div>
              <div className="text-xs text-ink-500 dark:text-ink-400 break-words">
                {[approvedOn(a.approvedAt), a.site].filter(Boolean).join(' · ') || 'Approved by you'}
              </div>
            </div>
            <button
              type="button"
              className="text-sm text-red-600 font-medium shrink-0"
              disabled={taking !== null}
              onClick={() => onTakeBack(a)}
            >
              {taking === a.clientId ? 'Taking back...' : 'Take back'}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}

function approvedOn(iso: string | null): string | null {
  if (!iso) return null;
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return null;
  return `Approved ${when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
