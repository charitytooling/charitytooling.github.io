import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { askConfirm } from '@/components/ConfirmDialog';
import { logoJpegFrom, LOGO_PICK_TYPES } from '@/lib/logoImage';

// The charity's logo for its donation receipts (to-do card #17), under
// Settings on the charity's admin page, so only an admin of the charity is
// shown it.
//
// It is drawn only once `charities.receipt_logo_path` exists (the
// receipt_logo migration): before that the row has no such key and
// SettingsCard leaves this out.
//
// A logo is saved the moment it is chosen and removed the moment that is
// confirmed; neither waits for the form's Save. The picture picked is turned
// into one small JPEG first (`logoJpegFrom`). It is kept in the private
// `receipt-logos` bucket under the charity's own id, and the charity's row
// holds its path. A new logo is a new file: the row is pointed at it, and
// then the old file is removed, so a receipt made in between finds one or
// the other and never a path with no file.

const BUCKET = 'receipt-logos';

export function ReceiptLogoBox({ charityId, path }: { charityId: string; path: string | null }) {
  const qc = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);

  // A link to the logo that works for an hour, to show it here.
  const shown = useQuery({
    queryKey: ['receipt-logo', path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  // Points the charity's row at `next` (or at nothing). The row is asked for
  // back, since a change the database's rules turn away is not an error: it
  // changes no row.
  const point = async (next: string | null) => {
    const { data, error } = await supabase
      .from('charities')
      .update({ receipt_logo_path: next })
      .eq('id', charityId)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Only an admin of this charity can change its logo.');
  };

  const save = useMutation({
    mutationFn: async (file: File) => {
      const jpeg = await logoJpegFrom(file);
      const next = `${charityId}/${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from(BUCKET).upload(next, jpeg, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw up.error;
      try {
        await point(next);
      } catch (err) {
        // The row did not take it, so the file would be an orphan. Take it back.
        await supabase.storage.from(BUCKET).remove([next]);
        throw err;
      }
      // The old file, last. One left behind by a failure here is only unused space.
      if (path) await supabase.storage.from(BUCKET).remove([path]);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['charity', charityId] }),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!path) return;
      // The row first: a row that names a file that is gone prints no logo
      // either, but says it has one.
      await point(null);
      await supabase.storage.from(BUCKET).remove([path]);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['charity', charityId] }),
  });

  const busy = save.isPending || remove.isPending;
  const error = (save.error ?? remove.error) as Error | null;

  return (
    <div className="border-t border-ink-200 dark:border-ink-800 pt-4">
      <p className="label">Logo on receipts</p>
      {path ? (
        // On white, as it is printed, whatever the app's own colours are.
        <div className="mt-1 flex h-24 items-center justify-center rounded-lg border border-ink-200 bg-white p-3 dark:border-ink-700">
          {shown.data ? (
            <img src={shown.data} alt="The charity's logo, as a receipt prints it" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-sm text-ink-500">{shown.error ? 'The logo could not be shown.' : 'Loading...'}</span>
          )}
        </div>
      ) : (
        <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">None. A receipt prints the charity&apos;s name with no logo above it.</p>
      )}
      <input
        ref={picker}
        type="file"
        accept={LOGO_PICK_TYPES.join(',')}
        className="hidden"
        aria-label="Choose a picture for the logo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Emptied, so picking the same file again is still a change.
          e.target.value = '';
          if (!file) return;
          remove.reset();
          save.mutate(file);
        }}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => picker.current?.click()}>
          {save.isPending ? 'Saving...' : path ? 'Replace logo' : 'Choose a picture'}
        </button>
        {path && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={async () => {
              const yes = await askConfirm('Remove the logo? Receipts made from now on print without it.', {
                confirmLabel: 'Remove',
                danger: true,
              });
              if (!yes) return;
              save.reset();
              remove.mutate();
            }}
          >
            {remove.isPending ? 'Removing...' : 'Remove logo'}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">The logo was not changed. {error.message}</p>}
      <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
        Printed at the top of a receipt, above the charity&apos;s name. Choose a PNG or a JPEG; a wide one of 800 dots
        or more prints sharpest. It is saved as soon as it is chosen, without Save. Receipts already sent keep the
        look they had.
      </p>
    </div>
  );
}
