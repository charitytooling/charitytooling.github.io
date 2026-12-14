import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { personName } from '@/lib/relationships';
import { refusalWords } from '@/lib/sponsorMail';
import { partyLabel, splitName, type UnfiledThread } from '@/lib/unfiledMail';
import { useContacts, useCreateContact, useUpdateContact } from '@/state/contacts';
import { displayName, useCustomers } from '@/state/customers';
import { LiveMailbox, refusalWord, useMailFold } from '@/state/sponsorMail';
import { useFileMail, useSetMailAside, useUnfiledAside, useUnfiledMail, useUnfiledOpened } from '@/state/unfiledMail';
import { MailMessages } from '../contact/MailMessages';
import { useRefusal } from '../contact/MyMail';

// "My mail to file", on the Calls page beside the calls and texts to file.
//
// Mail in the signed-in rep's own Google Mail that the app cannot yet tie to
// a sponsor: conversations from the last thirty days with somebody whose
// address is on no sponsor, at an organization one of the charity's sponsors
// belongs to. A search box finds any one conversation by address or name.
//
// Drawn only for a rep whose own mailbox can be read (the same question "My
// email with this sponsor" asks); for everyone else there is nothing here.
// Unlike the calls and texts above it, this list is the rep's alone: no
// teammate and no admin sees it. It is read live when the rep presses Look
// and kept nowhere. Filing a conversation saves it on the sponsor, as the
// sponsor's page does; "Not a sponsor" keeps Google's id for it and no more.
export function UnfiledMail({ charityId, userId }: { charityId: string | null | undefined; userId: string | null | undefined }) {
  const { state, address, open, scope, toggle } = useMailFold(userId, charityId ?? '');
  if (state !== 'yes' || !charityId) return null;
  return (
    <section className="card space-y-3" aria-labelledby="unfiled-mail-title">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left min-h-[44px]"
        aria-expanded={open}
        onClick={toggle}
      >
        <span>
          <span id="unfiled-mail-title" className="block font-semibold">
            My mail to file
          </span>
          <span className="block text-xs text-ink-500 dark:text-ink-400">
            Mail in your own Google Mail with somebody at a sponsor who is not on file yet. Only you see it.
          </span>
        </span>
        <span className="text-accent text-sm shrink-0">{open ? 'Close' : 'Look'}</span>
      </button>
      {open && <LiveMailbox.Provider key={scope} value={scope}>
        <p className="break-all text-xs">Reading {address}</p>
        <Unfiled charityId={charityId} />
      </LiveMailbox.Provider>}
    </section>
  );
}

type Sponsor = { id: string; name: string };
// What the rep did to a conversation since the list was read.
type Done = { kind: 'filed'; customerId: string } | { kind: 'aside' } | { kind: 'back' };

function Unfiled({ charityId }: { charityId: string }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const list = useUnfiledMail(charityId, q, true);
  const customers = useCustomers(charityId);
  const sponsors = useMemo<Sponsor[]>(() => (customers.data ?? []).map((c) => ({ id: c.id, name: displayName(c) })), [customers.data]);
  const [done, setDone] = useState<Record<string, Done>>({});
  // Conversations set aside or put back since the list was read.
  const [asideDelta, setAsideDelta] = useState(0);
  const [putBack, setPutBack] = useState(false);
  const refused = useRefusal(list.error);

  // A fresh read is the truth again.
  useEffect(() => {
    setDone({});
    setAsideDelta(0);
    setPutBack(false);
  }, [list.dataUpdatedAt, q]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setQ(text.trim().length >= 2 ? text.trim() : '');
  }
  function mark(id: string, d: Done) {
    const was = done[id];
    setDone((all) => ({ ...all, [id]: d }));
    if (d.kind === 'aside') setAsideDelta((n) => n + 1);
    if (d.kind === 'back' && (was?.kind === 'aside' || !was)) setAsideDelta((n) => n - 1);
  }

  const data = list.data;
  const threads = data?.threads ?? [];
  return (
    <>
      <form className="flex flex-wrap items-end gap-2" onSubmit={onSearch} role="search">
        <label className="min-w-0 flex-1 basis-56 text-sm font-medium" htmlFor="unfiled-mail-search">
          Find one conversation
          <input
            id="unfiled-mail-search"
            className="field mt-1 w-full font-normal"
            placeholder="An address or a name"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button type="submit" className="btn-ghost" disabled={text.trim().length < 2}>
          Search
        </button>
        {q && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setText('');
              setQ('');
            }}
          >
            Back to the list
          </button>
        )}
      </form>

      {list.isLoading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Reading your mailbox. This can take a few seconds...</p>
      ) : list.isError || !data ? (
        <p className="text-sm text-ink-600 dark:text-ink-300">
          {refused ?? 'That did not work.'}{' '}
          <button type="button" className="text-accent underline" onClick={() => list.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            {data.searched
              ? `The newest mail in your mailbox with “${q}”, whoever it is with.`
              : 'From the last thirty days: conversations with somebody whose address is on no sponsor, at an organization one of your sponsors belongs to. Personal mail addresses (Gmail, Outlook, Yahoo and the like) are left out.'}
          </p>
          {threads.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              {data.searched
                ? 'No mail with that address or name in your mailbox.'
                : data.domains === 0
                  ? 'No sponsor has an email address or a website yet, so there is nothing to go by. You can still search for a conversation.'
                  : 'Nothing to file. If you are looking for one conversation, search for it.'}
            </p>
          ) : (
            <ul className="divide-y divide-ink-100 dark:divide-ink-800">
              {threads.map((t) => (
                <Row
                  key={t.thread_id}
                  t={t}
                  charityId={charityId}
                  sponsors={sponsors}
                  canFile={data.can_file}
                  canAside={data.can_set_aside}
                  done={done[t.thread_id]}
                  onDone={(d) => mark(t.thread_id, d)}
                />
              ))}
            </ul>
          )}
          {data.more && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              {data.searched
                ? 'There is more mail than is shown. Type more of the address or the name.'
                : 'There is more mail than one look reads. File or set aside some of these and look again, or search for the one you want.'}
            </p>
          )}
          {!data.searched && data.covered < data.domains && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              This charity has more sponsors than one look covers: {data.covered} of {data.domains} organizations were looked for.
              Search for a conversation that is missing.
            </p>
          )}
          {putBack && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              Put back.{' '}
              <button type="button" className="text-accent underline" onClick={() => list.refetch()}>
                Look again
              </button>{' '}
              to see it in the list.
            </p>
          )}
          {!data.can_file && <p className="text-xs text-ink-500 dark:text-ink-400">Filing is not switched on yet.</p>}
          <SetAside
            charityId={charityId}
            count={data.set_aside + asideDelta}
            onBack={(id) => {
              mark(id, { kind: 'back' });
              // A conversation in the list above shows its buttons again by
              // itself. One that is not comes back with the next look.
              if (!threads.some((t) => t.thread_id === id)) setPutBack(true);
            }}
          />
        </>
      )}
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Only you see this list, read from your own Google Mail just now: no teammate and no admin can. Nothing is kept until
        you file a conversation; a filed conversation goes in that sponsor&rsquo;s History, where everyone in the charity can
        read it.
      </p>
    </>
  );
}

// Who a conversation is with, when, and its subject.
function Heading({ t }: { t: UnfiledThread }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3 text-xs text-ink-500 dark:text-ink-400">
        <span className="min-w-0 break-words">
          <span className="font-medium text-ink-700 dark:text-ink-200">{partyLabel(t.other)}</span>
          {t.others > 0 ? ` and ${t.others} more` : ''}
        </span>
        <span className="shrink-0">{t.last_at ? new Date(t.last_at).toLocaleDateString() : ''}</span>
      </div>
      <p className="text-sm font-medium break-words">{t.subject?.trim() || '(no subject)'}</p>
    </>
  );
}

function Row({
  t,
  charityId,
  sponsors,
  canFile,
  canAside,
  done,
  onDone,
}: {
  t: UnfiledThread;
  charityId: string;
  sponsors: Sponsor[];
  canFile: boolean;
  canAside: boolean;
  done: Done | undefined;
  onDone: (d: Done) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filing, setFiling] = useState(false);
  const aside = useSetMailAside(charityId);
  const refused = useRefusal(aside.error);
  const nameOf = (id: string) => sponsors.find((s) => s.id === id)?.name ?? 'a sponsor';

  const filedUnder = done?.kind === 'filed' ? done.customerId : t.filed;
  const isAside = done ? done.kind === 'aside' : t.aside;

  return (
    <li className="py-3 space-y-2">
      <button type="button" className="block w-full text-left min-h-[44px]" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Heading t={t} />
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {t.count === 1 ? '1 mail' : `${t.count} mails`} · <span className="text-accent">{open ? 'Hide the mail' : 'Read the mail'}</span>
        </p>
      </button>
      {open && <Opened charityId={charityId} t={t} />}

      {filedUnder ? (
        <p className="text-sm">
          Filed under{' '}
          <Link to={`/contact/${filedUnder}`} className="text-accent hover:underline">
            {nameOf(filedUnder)}
          </Link>
          . It is in that sponsor&rsquo;s History.
        </p>
      ) : isAside ? (
        <p className="text-sm">
          Set aside as not a sponsor.{' '}
          <button
            type="button"
            className="text-accent underline"
            disabled={aside.isPending}
            onClick={() => aside.mutate({ threadId: t.thread_id, back: true }, { onSuccess: () => onDone({ kind: 'back' }) })}
          >
            Put it back
          </button>
        </p>
      ) : t.on_file ? (
        <p className="text-sm">
          Somebody on this conversation is already on file for{' '}
          <Link to={`/contact/${t.on_file}`} className="text-accent hover:underline">
            {nameOf(t.on_file)}
          </Link>
          . Open the sponsor and save it under &ldquo;My email with this sponsor&rdquo;.
        </p>
      ) : filing ? (
        <FileMail
          t={t}
          charityId={charityId}
          sponsors={sponsors}
          onFiled={(customerId) => {
            setFiling(false);
            onDone({ kind: 'filed', customerId });
          }}
          onClose={() => setFiling(false)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {canFile && (
            <button type="button" className="btn-primary" onClick={() => setFiling(true)}>
              File it under a sponsor
            </button>
          )}
          {canAside && (
            <button
              type="button"
              className="btn-ghost"
              disabled={aside.isPending}
              onClick={() => aside.mutate({ threadId: t.thread_id, back: false }, { onSuccess: () => onDone({ kind: 'aside' }) })}
            >
              Not a sponsor
            </button>
          )}
        </div>
      )}
      {aside.isError && <p className="text-sm text-red-600">{refused ?? 'That did not work. Try again.'}</p>}
    </li>
  );
}

// The conversation's words, read when the rep opens it and kept nowhere.
function Opened({ charityId, t }: { charityId: string; t: UnfiledThread }) {
  const opened = useUnfiledOpened(charityId, t.thread_id, t.other.address);
  const refused = useRefusal(opened.error);
  if (opened.isLoading) return <p className="text-sm text-ink-400 dark:text-ink-500">Reading...</p>;
  if (opened.isError || !opened.data) return <p className="text-sm text-ink-600 dark:text-ink-300">{refused ?? 'That did not work.'}</p>;
  const leftOut = opened.data.left_out;
  return (
    <div className="space-y-2">
      <MailMessages mail={opened.data.mail} kept={false} repLabel="You" />
      {leftOut > 0 && (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {leftOut === 1
            ? 'One more mail in this conversation is not shown and would not be filed: nobody at their organization is on it.'
            : `${leftOut} more mails in this conversation are not shown and would not be filed: nobody at their organization is on them.`}
        </p>
      )}
    </div>
  );
}

// Pick the sponsor, then say who the other party is there: a new person, one
// already on the sponsor, or nobody in particular. Adding the address is
// offered, never needed: it is what makes their later mail show on the
// sponsor's page without being filed by hand.
function FileMail({
  t,
  charityId,
  sponsors,
  onFiled,
  onClose,
}: {
  t: UnfiledThread;
  charityId: string;
  sponsors: Sponsor[];
  onFiled: (customerId: string) => void;
  onClose: () => void;
}) {
  const address = t.other.address;
  const suggested = useMemo(() => sponsors.filter((s) => t.suggest.includes(s.id)), [sponsors, t.suggest]);
  const [text, setText] = useState('');
  const [sponsorId, setSponsorId] = useState<string | null>(null);
  // 'new', 'none', or the id of a person already on the sponsor.
  const [who, setWho] = useState<string>('new');
  const split = useMemo(() => splitName(t.other.name), [t.other.name]);
  const [first, setFirst] = useState(split.first);
  const [last, setLast] = useState(split.last);
  const [keep, setKeep] = useState(true);
  // The person this form has added already, when filing then failed.
  const [added, setAdded] = useState<{ id: string; sponsorId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const people = useContacts(sponsorId ?? undefined);
  const create = useCreateContact();
  const update = useUpdateContact();
  const file = useFileMail(charityId);

  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (q.length < 2) return [];
    return sponsors.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 8);
  }, [text, sponsors]);
  const sponsor = sponsors.find((s) => s.id === sponsorId) ?? null;
  const picked = who !== 'new' && who !== 'none' ? (people.data ?? []).find((p) => p.id === who) : undefined;
  const id = t.thread_id;

  async function go() {
    if (!sponsorId || busy) return;
    setBusy(true);
    setFailed(null);
    try {
      let contactId: string | null = null;
      if (who === 'new') {
        contactId = added?.sponsorId === sponsorId ? added.id : null;
        if (!contactId) {
          try {
            const row = await create.mutateAsync({
              customer_id: sponsorId,
              first_name: first.trim() || null,
              last_name: last.trim() || null,
              email: address,
            });
            contactId = row.id;
            setAdded({ id: row.id, sponsorId });
          } catch {
            setFailed('Could not add the person, so nothing was filed. Try again, or choose “Nobody in particular”.');
            return;
          }
        }
      } else if (who !== 'none') {
        contactId = who;
        // Best effort: it is filed whether or not the address saves.
        if (keep) await update.mutateAsync({ id: who, customer_id: sponsorId, patch: { email: address } }).catch(() => undefined);
      }
      try {
        await file.mutateAsync({ customerId: sponsorId, threadId: t.thread_id, other: address, contactId });
      } catch (err) {
        const words = refusalWords(await refusalWord(err));
        setFailed(who === 'new' ? `The person was added, but the conversation was not filed. ${words}` : words);
        return;
      }
      onFiled(sponsorId);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-ink-100 dark:border-ink-800 p-3">
      {!sponsor ? (
        <>
          {suggested.length > 0 && (
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {suggested.length === 1 ? 'This sponsor has' : 'These sponsors have'} {address.slice(address.lastIndexOf('@') + 1)}:
              </p>
              <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                {suggested.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="flex min-h-[44px] w-full items-center break-words py-2 text-left text-sm text-accent hover:underline"
                      onClick={() => setSponsorId(s.id)}
                    >
                      {s.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <label className="block text-sm font-medium" htmlFor={`file-mail-${id}`}>
            {suggested.length > 0 ? 'Or another sponsor' : 'Which sponsor is it with?'}
          </label>
          <input
            id={`file-mail-${id}`}
            className="field w-full"
            placeholder="Type part of the sponsor's name"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus={suggested.length === 0}
          />
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {found.map((s) => (
              <li key={s.id}>
                <button
                      type="button"
                      className="flex min-h-[44px] w-full items-center break-words py-2 text-left text-sm text-accent hover:underline"
                      onClick={() => setSponsorId(s.id)}
                    >
                  {s.name}
                </button>
              </li>
            ))}
          </ul>
          {text.trim().length >= 2 && found.length === 0 && (
            <p className="text-xs text-ink-500 dark:text-ink-400">No sponsor of this charity has that in its name.</p>
          )}
        </>
      ) : (
        <>
          <p className="text-sm">
            File under <span className="font-medium">{sponsor.name}</span>.{' '}
            {/* One word in a sentence: it carries an unseen press area of 44 px,
                as "Change" does in the calls' filing panel. */}
            <button
              type="button"
              className="relative rounded text-accent hover:underline after:absolute after:-inset-3 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              onClick={() => {
                setSponsorId(null);
                setWho('new');
              }}
            >
              Change
            </button>
          </p>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium break-words">Who is {address}?</legend>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" className="mt-1" name={`who-mail-${id}`} checked={who === 'new'} onChange={() => setWho('new')} />
              <span>A new person on this sponsor</span>
            </label>
            {who === 'new' && (
              <div className="ml-6 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label className="min-w-0 flex-1 basis-40 text-xs text-ink-500 dark:text-ink-400">
                    First name
                    <input className="field mt-1 w-full" value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="off" />
                  </label>
                  <label className="min-w-0 flex-1 basis-40 text-xs text-ink-500 dark:text-ink-400">
                    Last name
                    <input className="field mt-1 w-full" value={last} onChange={(e) => setLast(e.target.value)} autoComplete="off" />
                  </label>
                </div>
                <p className="text-xs text-ink-500 dark:text-ink-400 break-words">
                  Added with {address}, so their mail shows on this sponsor&rsquo;s page from now on.
                </p>
              </div>
            )}
            {(people.data ?? []).map((p) => (
              <label key={p.id} className="flex items-start gap-2 text-sm">
                <input type="radio" className="mt-1" name={`who-mail-${id}`} checked={who === p.id} onChange={() => setWho(p.id)} />
                <span className="min-w-0 break-words">
                  {personName(p)}
                  {p.email && personName(p) !== p.email.trim() ? <span className="text-xs text-ink-500 dark:text-ink-400"> has {p.email}</span> : null}
                </span>
              </label>
            ))}
            {picked && (
              <label className="ml-6 flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
                <span className="min-w-0 break-words">
                  Save {address} as this person&rsquo;s email, so their mail shows on this sponsor&rsquo;s page from now on.
                  {picked.email ? ' It replaces the address they have.' : ''}
                </span>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" className="mt-1" name={`who-mail-${id}`} checked={who === 'none'} onChange={() => setWho('none')} />
              <span>Nobody in particular. Only file this conversation.</span>
            </label>
          </fieldset>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Everyone in the charity will be able to read this conversation in the sponsor&rsquo;s History. Your mailbox is not
            changed.
          </p>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!sponsorId || busy} onClick={() => void go()}>
          {busy ? 'Filing...' : 'File it'}
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
      {failed && <p className="text-sm text-red-600">{failed}</p>}
    </div>
  );
}

// What the rep set aside as "Not a sponsor", with the way back. Read live,
// and only when asked for.
function SetAside({ charityId, count, onBack }: { charityId: string; count: number; onBack: (threadId: string) => void }) {
  const [open, setOpen] = useState(false);
  const list = useUnfiledAside(charityId, open && count > 0);
  const back = useSetMailAside(charityId);
  const refused = useRefusal(list.error ?? back.error);
  if (count <= 0) return null;
  const threads = list.data?.threads ?? [];
  return (
    <div className="space-y-2 border-t border-ink-100 dark:border-ink-800 pt-3">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left min-h-[44px]"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-sm font-medium">Mail not from a sponsor ({count})</span>
        <span className="text-accent text-sm shrink-0">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Conversations you said were not a sponsor&rsquo;s. Put one back if that was a mistake, and it is offered again.
          </p>
          {list.isLoading ? (
            <p className="text-sm text-ink-400 dark:text-ink-500">Reading your mailbox...</p>
          ) : list.isError ? (
            <p className="text-sm text-ink-600 dark:text-ink-300">{refused ?? 'That did not work.'}</p>
          ) : (
            <ul className="divide-y divide-ink-100 dark:divide-ink-800">
              {threads.map((t) => (
                <li key={t.thread_id} className="py-2 space-y-1">
                  <Heading t={t} />
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={back.isPending}
                    onClick={() => back.mutate({ threadId: t.thread_id, back: true }, { onSuccess: () => onBack(t.thread_id) })}
                  >
                    Put it back
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!list.isLoading && !list.isError && threads.length < count && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              {threads.length === 0 ? 'None of them is in your mailbox any more.' : 'Only the newest that are still in your mailbox are shown.'}
            </p>
          )}
          {back.isError && <p className="text-sm text-red-600">{refused ?? 'Could not put it back. Try again.'}</p>}
        </>
      )}
    </div>
  );
}
