import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { prettyNumber, type CallIn } from '@/lib/phone';
import { personName } from '@/lib/relationships';
import { useActiveCharity } from '@/state/activeCharity';
import { useContacts, useUpdateContact } from '@/state/contacts';
import { displayName, useCustomers } from '@/state/customers';
import { useCallsIn, useFileCall, useSetCallAside } from '@/state/phone';
import { CallDetails } from './contact/CallDetails';

// Calls that came in to the charity's line and nobody took (card #7, step 2).
//
// Two lists. "Calls to return": a sponsor called, and nobody has been in
// touch with them since. "Calls to file": the number matched no one sponsor,
// so a member says whose it was, or that it was no sponsor's. A third, at the
// foot, holds the calls a member said were no sponsor's, so that a wrong
// press can be taken back.
//
// Nothing is here until the phone_calls_in migration has run and a line
// takes calls: before that the question behind this page is refused or
// answers nothing, and the page says there is nothing to do.

type Sponsor = { id: string; display_name: string | null; last_contacted_at?: string | null };

// The lists, worked out from the calls and the charity's sponsors.
export function sortCallsIn(
  calls: CallIn[],
  sponsors: Sponsor[],
): { toReturn: CallIn[]; toFile: CallIn[]; setAside: CallIn[] } {
  const byId = new Map(sponsors.map((s) => [s.id, s]));
  const toFile = calls.filter((c) => !c.customer_id && !c.set_aside_at);
  // Said to be no sponsor's. Kept in sight so it can be put back.
  const setAside = calls.filter((c) => !c.customer_id && !!c.set_aside_at);
  // One line for each sponsor, its newest call, and only while nobody has
  // been in touch since.
  const seen = new Set<string>();
  const toReturn: CallIn[] = [];
  for (const c of calls) {
    if (!c.customer_id || seen.has(c.customer_id)) continue;
    seen.add(c.customer_id);
    const last = byId.get(c.customer_id)?.last_contacted_at;
    if (!last || new Date(last).getTime() < new Date(c.started_at).getTime()) toReturn.push(c);
  }
  return { toReturn, toFile, setAside };
}

export function useCallsInLists(charityId: string | null | undefined) {
  const calls = useCallsIn(charityId);
  // The sponsors are read only once there is a call to put a name to.
  const any = (calls.data ?? []).length > 0;
  const sponsors = useCustomers(any ? (charityId ?? null) : null);
  const lists = useMemo(
    () => sortCallsIn(calls.data ?? [], (sponsors.data ?? []) as unknown as Sponsor[]),
    [calls.data, sponsors.data],
  );
  return { ...lists, loading: calls.isLoading || (any && sponsors.isLoading), sponsors: sponsors.data ?? [] };
}

// One line at the top of the Calendar, only when there is something to do.
export function CallsInBanner({ charityId }: { charityId: string | null | undefined }) {
  const { toReturn, toFile } = useCallsInLists(charityId);
  if (toReturn.length === 0 && toFile.length === 0) return null;
  const parts: string[] = [];
  if (toReturn.length > 0) parts.push(`${toReturn.length} to return`);
  if (toFile.length > 0) parts.push(`${toFile.length} to file`);
  return (
    <Link to="/calls" className="card flex items-center justify-between text-sm hover:border-accent">
      <span>
        <span className="font-semibold">Calls that came in</span>
        <span className="text-ink-500 dark:text-ink-400"> · {parts.join(' · ')}</span>
      </span>
      <span className="text-accent">Open</span>
    </Link>
  );
}

export function CallsPage() {
  const { activeCharityId } = useActiveCharity();
  const { toReturn, toFile, setAside, loading, sponsors } = useCallsInLists(activeCharityId);
  const nameOf = (id: string | null) => {
    const s = sponsors.find((x) => x.id === id);
    return s ? displayName(s) : 'A sponsor';
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Calls that came in</h1>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Calls to the charity&rsquo;s number that nobody took, from the last thirty days.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : toReturn.length === 0 && toFile.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No calls to return and none to file.</p>
      ) : null}

      {toReturn.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Calls to return ({toReturn.length})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            A sponsor called and nobody has been in touch since. A call, an email or a meeting note takes it off
            this list.
          </p>
          <ul className="space-y-2">
            {toReturn.map((call) => (
              <li key={call.id} className="card">
                <div className="flex items-center justify-between gap-2">
                  <Link to={`/contact/${call.customer_id}`} className="font-medium text-accent hover:underline">
                    {nameOf(call.customer_id)}
                  </Link>
                  <span className="text-xs text-ink-500 dark:text-ink-400">
                    {new Date(call.started_at).toLocaleString()}
                  </span>
                </div>
                <CallDetails call={call} repLabel="The rep" otherLabel="the caller" />
                <p className="mt-2 text-xs">
                  <Link to={`/contact/${call.customer_id}`} className="text-accent hover:underline">
                    Open the sponsor to call back
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {toFile.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Calls to file ({toFile.length})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            No sponsor has this number, or more than one does, so nothing was guessed and nobody&rsquo;s phone
            rang. Filing a call can save the number on a person, so the next one files itself.
          </p>
          <ul className="space-y-2">
            {toFile.map((call) => (
              <ToFile key={call.id} call={call} sponsors={sponsors as unknown as Sponsor[]} />
            ))}
          </ul>
        </section>
      )}

      {setAside.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Not from a sponsor ({setAside.length})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Calls someone here said were not from a sponsor. Put one back if that was a mistake, and it
            returns to the calls to file.
          </p>
          <ul className="space-y-2">
            {setAside.map((call) => (
              <SetAside key={call.id} call={call} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// A call set aside, and the way back.
function SetAside({ call }: { call: CallIn }) {
  const back = useSetCallAside();
  return (
    <li className="card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{call.other_number ? prettyNumber(call.other_number) : 'Number withheld'}</span>
        <span className="text-xs text-ink-500 dark:text-ink-400">{new Date(call.started_at).toLocaleString()}</span>
      </div>
      <CallDetails call={call} repLabel="The rep" otherLabel="the caller" />
      <div>
        <button
          type="button"
          className="btn-ghost"
          disabled={back.isPending}
          onClick={() => back.mutate({ callId: call.id, aside: false })}
        >
          Put it back
        </button>
      </div>
      {back.error && <p className="text-sm text-red-600">Could not put it back. Try again.</p>}
    </li>
  );
}

function ToFile({ call, sponsors }: { call: CallIn; sponsors: Sponsor[] }) {
  const [filing, setFiling] = useState(false);
  const aside = useSetCallAside();
  return (
    <li className="card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{call.other_number ? prettyNumber(call.other_number) : 'Number withheld'}</span>
        <span className="text-xs text-ink-500 dark:text-ink-400">{new Date(call.started_at).toLocaleString()}</span>
      </div>
      <CallDetails call={call} repLabel="The rep" otherLabel="the caller" />
      {filing ? (
        <FileIt call={call} sponsors={sponsors} onClose={() => setFiling(false)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => setFiling(true)}>
            File it under a sponsor
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={aside.isPending}
            onClick={() => aside.mutate({ callId: call.id, aside: true })}
          >
            Not a sponsor
          </button>
        </div>
      )}
      {aside.error && <p className="text-sm text-red-600">Could not set it aside. Try again.</p>}
    </li>
  );
}

// Pick the sponsor, then, if wanted, the person, and whether to keep the
// number on them.
function FileIt({ call, sponsors, onClose }: { call: CallIn; sponsors: Sponsor[]; onClose: () => void }) {
  const [text, setText] = useState('');
  const [sponsorId, setSponsorId] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const people = useContacts(sponsorId ?? undefined);
  const file = useFileCall();
  const savePhone = useUpdateContact();

  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (q.length < 2) return [];
    return sponsors.filter((s) => (s.display_name ?? '').toLowerCase().includes(q)).slice(0, 8);
  }, [text, sponsors]);
  const sponsor = sponsors.find((s) => s.id === sponsorId) ?? null;
  const number = call.other_number;

  async function go() {
    if (!sponsorId) return;
    await file.mutateAsync({ callId: call.id, customerId: sponsorId, contactId: personId });
    if (personId && number && keep) {
      // Best effort: the call is filed whether or not the number saves.
      await savePhone
        .mutateAsync({ id: personId, customer_id: sponsorId, patch: { phone: prettyNumber(number) } })
        .catch(() => undefined);
    }
    onClose();
  }

  return (
    <div className="space-y-2 rounded-lg border border-ink-100 dark:border-ink-800 p-3">
      {!sponsor ? (
        <>
          <label className="block text-sm font-medium" htmlFor={`file-${call.id}`}>
            Which sponsor was it?
          </label>
          <input
            id={`file-${call.id}`}
            className="field w-full"
            placeholder="Type part of the sponsor's name"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <ul className="space-y-1">
            {found.map((s) => (
              <li key={s.id}>
                <button type="button" className="text-sm text-accent hover:underline" onClick={() => setSponsorId(s.id)}>
                  {s.display_name}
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
            File under <span className="font-medium">{sponsor.display_name}</span>.{' '}
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => {
                setSponsorId(null);
                setPersonId(null);
              }}
            >
              Change
            </button>
          </p>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Who called?</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name={`who-${call.id}`} checked={personId === null} onChange={() => setPersonId(null)} />
              Nobody in particular
            </label>
            {(people.data ?? []).map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`who-${call.id}`} checked={personId === p.id} onChange={() => setPersonId(p.id)} />
                {personName(p)}
                {p.phone ? <span className="text-xs text-ink-500 dark:text-ink-400">has {p.phone}</span> : null}
              </label>
            ))}
          </fieldset>
          {personId && number && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
              <span>
                Save {prettyNumber(number)} as this person&rsquo;s phone, so their next call files itself.
                {(people.data ?? []).find((p) => p.id === personId)?.phone ? ' It replaces the number they have.' : ''}
              </span>
            </label>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!sponsorId || file.isPending} onClick={() => void go()}>
          {file.isPending ? 'Filing...' : 'File it'}
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
      {file.error && <p className="text-sm text-red-600">Could not file it. Try again.</p>}
    </div>
  );
}
