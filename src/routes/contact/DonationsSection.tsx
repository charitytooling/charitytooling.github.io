import { useState } from 'react';
import {
  formatCents,
  useDeleteDonation,
  useDonations,
  useReceiptUrl,
  type DonationRow,
} from '@/state/donations';
import { DonationModal } from './DonationModal';
import type { CustomerRow } from '@/state/customers';
import { askConfirm } from '@/components/ConfirmDialog';

export function DonationsSection({ customer }: { customer: CustomerRow }) {
  const donations = useDonations(customer.id);
  const [editing, setEditing] = useState<DonationRow | null>(null);
  const delMut = useDeleteDonation();
  const signed = useReceiptUrl();

  const rows = donations.data ?? [];
  if (donations.isLoading) {
    return (
      <section className="card">
        <h2 className="font-semibold">Donations</h2>
        <p className="text-ink-400 dark:text-ink-500 text-sm mt-2">Loading...</p>
      </section>
    );
  }
  if (rows.length === 0) return null;

  const total = rows.reduce((sum, r) => sum + r.amount_cents, 0);

  async function openReceipt(path: string) {
    // The tab is opened now, inside the tap, and sent to the PDF once its
    // address is back. A window opened after the wait is a pop-up to a
    // browser, and a pop-up blocker would leave the PDF link doing nothing.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const url = await signed.mutateAsync(path);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch (err) {
      tab?.close();
      alert((err as Error).message);
    }
  }

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Donations</h2>
        <span className="text-sm text-ink-500 dark:text-ink-400">{formatCents(total)} total</span>
      </div>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {rows.map((d) => (
          <li key={d.id} className="py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-medium">{formatCents(d.amount_cents, d.currency)}</div>
              <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
                {d.received_date} - {d.method}
                {d.receipt_number && ` - #${d.receipt_number}`}
                {wasEdited(d) && ' - edited'}
                {!d.receipt_sent_at && ' - receipt not sent'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {d.receipt_storage_path && (
                <button
                  type="button"
                  className="text-xs text-accent"
                  onClick={() => openReceipt(d.receipt_storage_path!)}
                  disabled={signed.isPending}
                >
                  PDF
                </button>
              )}
              <button type="button" className="text-xs text-ink-600 dark:text-ink-300" onClick={() => setEditing(d)}>
                Edit
              </button>
              <button
                type="button"
                className="text-xs text-red-600"
                onClick={async () => {
                  if (await askConfirm('Delete this donation? The audit log keeps a record.', { confirmLabel: 'Delete', danger: true })) delMut.mutate(d.id);
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <DonationModal
          customer={customer}
          existing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

// Whether a gift was changed after it was first saved. Until the migration
// 20261210170000_donation_edit_stamp.sql is run, the database stamps
// `edited_at` on the save's own closing write, a second or two after the row
// is made, so a stamp inside the first minute is not counted as an edit.
function wasEdited(d: DonationRow): boolean {
  if (!d.edited_at) return false;
  return new Date(d.edited_at).getTime() - new Date(d.created_at).getTime() > 60_000;
}
