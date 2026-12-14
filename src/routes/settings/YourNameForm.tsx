import { useEffect, useState } from 'react';
import { FULL_NAME_MAX, useProfile, useUpdateFullName } from '@/state/profile';

// Settings, Account, "Your name". The name a person's emails, scripts and
// signature read as "Your name" (`{{rep.name}}`), and the one teammates see
// on the member lists. Until now no screen wrote it, so it was empty for
// anyone who did not sign in with Google, and every wording that used it
// showed a gap.
export function YourNameForm() {
  const profile = useProfile();
  const save = useUpdateFullName();
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);

  // Start from what is saved, once it has arrived.
  useEffect(() => {
    if (loaded || !profile.data) return;
    setText(profile.data.full_name ?? '');
    setLoaded(true);
  }, [profile.data, loaded]);

  // No profile row to write to: show nothing rather than a box that cannot save.
  if (!profile.data) return null;

  const current = (profile.data.full_name ?? '').trim();
  const dirty = text.trim().replace(/\s+/g, ' ') !== current;

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const saved = await save.mutateAsync(text);
      setText(saved ?? '');
    } catch {
      // The reason shows under the box, from save.error.
    }
  }

  return (
    <form data-update-dirty={dirty} onSubmit={onSave} className="space-y-3">
      <div>
        <label className="label" htmlFor="your-name">Your name</label>
        <input
          id="your-name"
          type="text"
          autoComplete="name"
          autoCapitalize="words"
          maxLength={FULL_NAME_MAX}
          className="field"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            save.reset();
          }}
        />
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          As a sponsor should read it. It fills "Your name" in an email, a call script and your signature, and it is
          how your teammates see you.
        </p>
      </div>
      {save.error && <p className="text-red-600 text-sm">{(save.error as Error).message}</p>}
      <button type="submit" className="btn-primary w-full" disabled={!dirty || save.isPending}>
        {save.isPending ? 'Saving...' : save.isSuccess && !dirty ? 'Saved' : 'Save name'}
      </button>
    </form>
  );
}
