import { useState, type ReactNode } from 'react';
import { useAddOrgToLedger } from '@/state/orgs';
import type { ContactDraft, LedgerOrgInput } from '@/lib/customerHelpers';

// The foot of an organization's window: "In this charity's ledger" when it is
// there, and otherwise the Add to ledger button with its optional primary
// contact. One piece, so the Search window and the DAF Metrics sponsor window
// add in the same way and say the same thing.
export function AddToLedgerPanel({
  org,
  charityId,
  inLedger,
  children,
}: {
  // What to add. Null while it is not ready (still loading, or a name is
  // still needed): the button waits.
  org: LedgerOrgInput | null;
  charityId: string | null;
  inLedger: boolean;
  // Anything the window needs to say or ask above the button.
  children?: ReactNode;
}) {
  const add = useAddOrgToLedger(charityId);
  const [showContact, setShowContact] = useState(false);
  const [contact, setContact] = useState<ContactDraft>({});
  const isIn = inLedger || add.isSuccess;
  const setField = (k: keyof ContactDraft, v: string) =>
    setContact((c) => ({ ...c, [k]: v || null }));

  return (
    <div className="pt-2 border-t border-ink-100 dark:border-ink-800">
      {isIn ? (
        <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
          ✓ In this charity&apos;s ledger
        </p>
      ) : (
        <div className="space-y-3">
          {children}
          <button
            type="button"
            className="text-xs text-ink-500 dark:text-ink-400"
            onClick={() => setShowContact((v) => !v)}
          >
            {showContact ? '− Hide contact fields' : '+ Add a primary contact (optional)'}
          </button>
          {showContact && (
            <div className="grid grid-cols-2 gap-2">
              <input className="field" placeholder="First name" value={contact.first_name ?? ''} onChange={(e) => setField('first_name', e.target.value)} />
              <input className="field" placeholder="Last name" value={contact.last_name ?? ''} onChange={(e) => setField('last_name', e.target.value)} />
              <input className="field col-span-2" type="email" placeholder="Email" value={contact.email ?? ''} onChange={(e) => setField('email', e.target.value)} />
              <input className="field col-span-2" type="tel" placeholder="Phone" value={contact.phone ?? ''} onChange={(e) => setField('phone', e.target.value)} />
            </div>
          )}
          {add.error && <p className="text-sm text-red-600">{(add.error as Error).message}</p>}
          <button
            type="button"
            className="btn w-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-500 dark:disabled:bg-ink-800"
            disabled={!charityId || !org || add.isPending}
            onClick={() => {
              if (!org) return;
              add.mutate({ org, contact: showContact ? contact : undefined });
            }}
          >
            {add.isPending ? 'Adding…' : 'Add to ledger'}
          </button>
          {!charityId && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              Pick a charity in the top bar first.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
