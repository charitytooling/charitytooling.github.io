import { useRef, useState } from 'react';
import {
  MAX_FILE_BYTES,
  MAX_TITLE,
  cleanLink,
  fileRefusal,
  formatBytes,
  linkAccessLine,
  materialKindLine,
  titleFromFileName,
  type Material,
} from '@/lib/materials';
import {
  materialFileUrl,
  useAddLinkMaterial,
  useMaterials,
  useMaterialsTable,
  useRecheckLink,
  useRemoveMaterial,
  useUploadMaterial,
} from '@/state/materials';

// The charity's library (card #7, step 3): the links and files a rep can add
// to an email in one tap. Admins keep it; every member can use it.
export function MaterialsSection({ charityId }: { charityId: string }) {
  const hasMaterials = useMaterialsTable();
  const materials = useMaterials(charityId, hasMaterials);
  const [adding, setAdding] = useState<'link' | 'file' | null>(null);

  // Nothing to show until the database has the table.
  if (!hasMaterials) return null;

  const rows = materials.data ?? [];

  return (
    <section id="charity-materials" className="card space-y-3 scroll-under-tall-top-bar">
      <div>
        <h2 className="font-semibold">Materials ({rows.length})</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Links and files your reps can add to an email in one tap. A link is pasted once and stays current. A file is
          attached to the email.
        </p>
      </div>
      {materials.isLoading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : materials.error ? (
        <p className="text-sm text-red-600">{(materials.error as Error).message}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          The library is empty. Add a link to a Google Doc, or upload a one page PDF.
        </p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {rows.map((m) => (
            <MaterialItem key={m.id} material={m} />
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          aria-expanded={adding === 'link'}
          className="btn-ghost flex-1 py-2 text-sm"
          onClick={() => setAdding((v) => (v === 'link' ? null : 'link'))}
        >
          Add a link
        </button>
        <button
          type="button"
          aria-expanded={adding === 'file'}
          className="btn-ghost flex-1 py-2 text-sm"
          onClick={() => setAdding((v) => (v === 'file' ? null : 'file'))}
        >
          Upload a file
        </button>
      </div>
      {adding === 'link' && <AddLinkForm charityId={charityId} onDone={() => setAdding(null)} />}
      {adding === 'file' && <AddFileForm charityId={charityId} onDone={() => setAdding(null)} />}
    </section>
  );
}

function MaterialItem({ material: m }: { material: Material }) {
  const [confirming, setConfirming] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const recheck = useRecheckLink();
  const remove = useRemoveMaterial();
  const access = linkAccessLine(m);
  const busy = recheck.isPending || remove.isPending;

  async function open() {
    setOpenError(null);
    try {
      const url = m.kind === 'link' ? m.url! : await materialFileUrl(m);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : 'Could not open it.');
    }
  }

  return (
    <li className="py-3 space-y-2">
      <div className="min-w-0">
        <div className="font-medium break-words">{m.title}</div>
        <div className="text-xs text-ink-500 dark:text-ink-400">
          {materialKindLine(m)}
          {access && (
            <>
              {' · '}
              <span className={access.tone === 'ok' ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                {access.text}
              </span>
            </>
          )}
          {m.kind === 'link' && !access && ' · not checked'}
        </div>
        {m.kind === 'link' && m.link_access === 'sign_in' && (
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            A sponsor would be asked to sign in. In the document, press Share, set General access to Anyone with the
            link, then press Check again.
          </p>
        )}
      </div>
      {confirming ? (
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => setConfirming(false)} disabled={busy}>
            Keep it
          </button>
          <button
            type="button"
            className="btn flex-1 py-2 text-sm bg-red-600 text-white disabled:opacity-50"
            onClick={() => remove.mutate(m)}
            disabled={busy}
          >
            {remove.isPending ? 'Removing...' : 'Remove from the library'}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            className="bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1"
            onClick={open}
          >
            Open
          </button>
          {m.kind === 'link' && (
            <button
              type="button"
              className="bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1 disabled:opacity-50"
              onClick={() => recheck.mutate(m)}
              disabled={busy}
            >
              {recheck.isPending ? 'Checking...' : 'Check again'}
            </button>
          )}
          <button
            type="button"
            className="bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1 text-red-600"
            onClick={() => {
              remove.reset();
              setConfirming(true);
            }}
          >
            Remove
          </button>
        </div>
      )}
      {(openError || recheck.error || remove.error) && (
        <p className="text-sm text-red-600">
          {openError ?? ((recheck.error ?? remove.error) as Error).message}
        </p>
      )}
    </li>
  );
}

function AddLinkForm({ charityId, onDone }: { charityId: string; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const add = useAddLinkMaterial();

  async function save() {
    setProblem(null);
    const cleaned = cleanLink(link);
    if (!cleaned.ok) {
      setProblem(cleaned.reason);
      return;
    }
    try {
      await add.mutateAsync({ charityId, title, url: cleaned.url });
      onDone();
    } catch {
      // Shown below from the mutation's own error.
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
      <div>
        <label className="label" htmlFor="material-link-title">Title</label>
        <input
          id="material-link-title"
          className="field"
          maxLength={MAX_TITLE}
          placeholder="Impact report"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="material-link-url">Link</label>
        <input
          id="material-link-url"
          className="field"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="https://docs.google.com/..."
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          For a Google Doc: press Share, set General access to Anyone with the link, then Copy link.
        </p>
      </div>
      {(problem || add.error) && <p className="text-sm text-red-600">{problem ?? (add.error as Error).message}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={onDone} disabled={add.isPending}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary flex-1 py-2 text-sm"
          onClick={save}
          disabled={add.isPending || !title.trim() || !link.trim()}
        >
          {add.isPending ? 'Checking the link...' : 'Add the link'}
        </button>
      </div>
    </div>
  );
}

function AddFileForm({ charityId, onDone }: { charityId: string; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadMaterial();

  function pick(next: File | null) {
    upload.reset();
    if (!next) {
      setFile(null);
      return;
    }
    const refusal = fileRefusal(next);
    setProblem(refusal);
    if (refusal) {
      setFile(null);
      if (input.current) input.current.value = '';
      return;
    }
    setFile(next);
    if (!title.trim()) setTitle(titleFromFileName(next.name));
  }

  async function save() {
    if (!file) return;
    try {
      await upload.mutateAsync({ charityId, title, file });
      onDone();
    } catch {
      // Shown below from the mutation's own error.
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
      <div>
        <label className="label" htmlFor="material-file">File</label>
        <input
          id="material-file"
          ref={input}
          type="file"
          className="block w-full text-sm"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          Up to {formatBytes(MAX_FILE_BYTES)}. A PDF reads the same on every device.
          {file ? ` Picked: ${file.name}, ${formatBytes(file.size)}.` : ''}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="material-file-title">Title</label>
        <input
          id="material-file-title"
          className="field"
          maxLength={MAX_TITLE}
          placeholder="One page summary"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      {(problem || upload.error) && <p className="text-sm text-red-600">{problem ?? (upload.error as Error).message}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={onDone} disabled={upload.isPending}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary flex-1 py-2 text-sm"
          onClick={save}
          disabled={upload.isPending || !file || !title.trim()}
        >
          {upload.isPending ? 'Uploading...' : 'Add the file'}
        </button>
      </div>
    </div>
  );
}
