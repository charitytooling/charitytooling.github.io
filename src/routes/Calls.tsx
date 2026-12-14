import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { prettyNumber, type CallIn } from '@/lib/phone';
import { personName } from '@/lib/relationships';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities } from '@/state/charities';
import { useContacts, useUpdateContact } from '@/state/contacts';
import { displayName, useCustomers } from '@/state/customers';
import { useCallsIn, useFileCall, useSetCallAside } from '@/state/phone';
import { byNumber, keywordLine, type TextsFromNumber } from '@/lib/texts';
import { useMyMailState } from '@/state/sponsorMail';
import { useFileText, useSetTextAside, useTextsSetAside, useTextsToFile } from '@/state/texts';
import { CoverageLine, useCoverage } from './calls/Coverage';
import { SharedReview } from './calls/SharedReview';
import { historyLink } from './calls/review';
import { UnfiledMail } from './calls/UnfiledMail';
import { CallDetails } from './contact/CallDetails';

// Only the existing phone queues feed the Calendar banner. The shared
// review and private mailbox each load separately on the Calls page.
type Sponsor = { id: string; display_name: string | null; last_contacted_at?: string | null; archived_at?: string | null };

// The calls' lists, worked out from the calls and the charity's sponsors.
// `setAside` is the calls a member said were no sponsor's: they are kept in
// sight, at the foot of the page, so that a wrong press can be taken back.
export function sortCallsIn(
  calls: CallIn[],
  sponsors: Sponsor[],
): { toReturn: CallIn[]; toFile: CallIn[]; setAside: CallIn[] } {
  const byId = new Map(sponsors.filter((s) => !s.archived_at).map((s) => [s.id, s]));
  calls = calls.filter((c) => c.direction === 'inbound' && (c.status === 'missed' || c.status === 'voicemail'))
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const toFile = calls.filter((c) => !c.customer_id && !c.set_aside_at);
  const setAside = calls.filter((c) => !c.customer_id && !!c.set_aside_at);
  // One line for each sponsor, its newest call, and only while nobody has
  // been in touch since.
  const seen = new Set<string>();
  const toReturn: CallIn[] = [];
  for (const c of calls) {
    if (!c.customer_id || c.set_aside_at || !byId.has(c.customer_id) || seen.has(c.customer_id)) continue;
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
    () => sortCallsIn(calls.data ?? [], sponsors.data ?? []),
    [calls.data, sponsors.data],
  );
  return {
    ...lists, loading: calls.isLoading || (any && sponsors.isLoading), sponsors: sponsors.data ?? [],
    failed: calls.data === null || calls.isError || (any && sponsors.isError),
    retry: () => { void calls.refetch(); if (any) void sponsors.refetch(); },
  };
}

// The numbers whose texts are waiting to be filed.
function useTextNumbersToFile(charityId: string | null | undefined) {
  const texts = useTextsToFile(charityId);
  const groups = useMemo(() => byNumber(texts.data ?? []), [texts.data]);
  return { groups, loading: texts.isLoading, failed: texts.isError || texts.data === null, retry: texts.refetch };
}

function numbersWords(count: number): string {
  return count === 1 ? '1 number' : `${count} numbers`;
}

// One line at the top of the Calendar, only when there is something to do.
export function CallsInBanner({ charityId }: { charityId: string | null | undefined }) {
  const { toReturn, toFile } = useCallsInLists(charityId);
  const { groups: textsToFile } = useTextNumbersToFile(charityId);
  const { user } = useAuth();
  // Asked for the charity in view: each has its own list of mail domains.
  const mail = useMyMailState(charityId ? user?.id : null, charityId ?? '');
  if (toReturn.length === 0 && toFile.length === 0 && textsToFile.length === 0) {
    // No call or text is waiting. A rep whose own mailbox can be read still
    // has a way in to "My mail to file"; whether there is any is not asked
    // here, so Google is not read just because the Calendar was opened.
    if (mail !== 'yes') return null;
    return (
      <Link to="/calls" className="card flex items-center justify-between gap-3 text-sm hover:border-accent">
        <span>
          <span className="font-semibold">My mail to file</span>
          <span className="text-ink-500 dark:text-ink-400"> · your mail with a sponsor that is not on file yet</span>
        </span>
        <span className="text-accent shrink-0">Look</span>
      </Link>
    );
  }
  const parts: string[] = [];
  if (toReturn.length > 0) parts.push(`${toReturn.length} to return`);
  if (toFile.length > 0) parts.push(`${toFile.length} to file`);
  // One entry for each number, however many texts it sent.
  if (textsToFile.length > 0) parts.push(`texts from ${numbersWords(textsToFile.length)} to file`);
  const onlyTexts = toReturn.length === 0 && toFile.length === 0;
  return (
    <Link to="/calls" className="card flex items-center justify-between text-sm hover:border-accent">
      <span>
        <span className="font-semibold">{onlyTexts ? 'Texts that came in' : 'Calls that came in'}</span>
        <span className="text-ink-500 dark:text-ink-400"> · {parts.join(' · ')}</span>
      </span>
      <span className="text-accent">Open</span>
    </Link>
  );
}

export function CallsPage() {
  const { activeCharityId } = useActiveCharity();
  const { user } = useAuth();
  const charities = useMyCharities();
  const charity = charities.data?.find((c) => c.id === activeCharityId);
  if (charities.isLoading) return <p role="status">Loading…</p>;
  if (charities.isError) return <button type="button" className="btn-ghost" onClick={() => charities.refetch()}>Retry loading charities</button>;
  if (!charity || !user) return <p>Choose a charity to see the shared inbox.</p>;
  return <InboxPage key={charity.id + ':' + user.id} activeCharityId={charity.id} zone={charity.default_tz} userId={user.id} />;
}

function InboxPage({ activeCharityId, zone, userId }: { activeCharityId: string; zone: string; userId: string }) {
  const coverage = useCoverage(activeCharityId, userId, zone);
  const calls = useCallsInLists(activeCharityId);
  const { toReturn, toFile, setAside, loading: callsLoading, sponsors: callSponsors } = calls;
  const texts = useTextNumbersToFile(activeCharityId);
  const { groups: textsToFile, loading: textsLoading } = texts;
  const aside = useTextNumbersSetAside(activeCharityId);
  const textsSetAside = aside.groups;
  // The sponsors are read for a text to file even when no call came in.
  const textSponsors = useCustomers(textsToFile.length > 0 ? (activeCharityId ?? null) : null);
  const sponsors = callSponsors.length > 0 ? callSponsors : (textSponsors.data ?? []);
  const loading = callsLoading || textsLoading || textSponsors.isLoading;
  const failed = calls.failed || texts.failed || aside.failed || textSponsors.isError;
  const nameOf = (id: string | null) => {
    const s = sponsors.find((x) => x.id === id);
    return s ? displayName(s) : 'A sponsor';
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Shared inbox</h1>
        <p className="text-sm text-ink-500 dark:text-ink-400">Team activity from the last 30 days.</p>
      </div>

      <SharedReview charity={activeCharityId} coverage={coverage} />

      {failed ? (
        <p role="alert" className="text-sm">
          Couldn’t load all calls and filing lists.{' '}
          <button type="button" className="btn-ghost" onClick={() => {
            calls.retry();
            void texts.retry();
            if (textSponsors.isError) void textSponsors.refetch();
            if (aside.failed) void aside.retry();
          }}>Retry</button>
        </p>
      ) : loading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : toReturn.length === 0 && toFile.length === 0 && textsToFile.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No calls to return and nothing to file on the charity’s line.</p>
      ) : null}

      {toReturn.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Calls to return ({toReturn.length})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            No later contact is logged for these calls. Check History before calling back.
          </p>
          <ul className="space-y-2">
            {toReturn.map((call) => (
              <li key={call.id} className="card">
                <div className="flex items-center justify-between gap-2">
                  <Link to={historyLink(call.customer_id!, 'calls:' + call.id)} className="font-medium text-accent hover:underline">
                    {nameOf(call.customer_id)}
                  </Link>
                  <span className="text-xs text-ink-500 dark:text-ink-400">
                    {whenWords(call.started_at)}
                  </span>
                </div>
                <CoverageLine coverage={coverage} customer={call.customer_id!} contact={call.contact_id} />
                <CallDetails call={call} repLabel="The rep" otherLabel="the caller" />
                <p className="mt-2 text-xs">
                  <Link to={historyLink(call.customer_id!, 'calls:' + call.id)} className="text-accent hover:underline">
                    Review call in History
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
              <ToFile key={call.id} call={call} sponsors={sponsors} />
            ))}
          </ul>
        </section>
      )}

      {textsToFile.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Texts to file (from {numbersWords(textsToFile.length)})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Texts to the charity&rsquo;s number from a number no sponsor has, or more than one does, from the
            last thirty days. Filing one files every text from that number, and can save the number on a
            person, so the next one files itself.
          </p>
          <ul className="space-y-2">
            {textsToFile.map((group) => (
              <TextToFile key={group.key} group={group} sponsors={sponsors} />
            ))}
          </ul>
        </section>
      )}

      {setAside.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Calls not from a sponsor ({setAside.length})</h2>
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

      {textsSetAside.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Texts not from a sponsor (from {numbersWords(textsSetAside.length)})</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Texts someone here said were not from a sponsor. Put a number back if that was a mistake, and every
            text from it returns to the texts to file.
          </p>
          <ul className="space-y-2">
            {textsSetAside.map((group) => (
              <TextSetAside key={group.key} group={group} />
            ))}
          </ul>
        </section>
      )}

      <UnfiledMail charityId={activeCharityId} userId={userId} />
    </div>
  );
}

// When a call or a text came, to the minute, as History writes it. The
// seconds told nobody anything.
function whenWords(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// A call set aside, and the way back.
function SetAside({ call }: { call: CallIn }) {
  const back = useSetCallAside();
  return (
    <li className="card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{call.other_number ? prettyNumber(call.other_number) : 'Number withheld'}</span>
        <span className="text-xs text-ink-500 dark:text-ink-400">{whenWords(call.started_at)}</span>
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

// How many of a number's texts show before "Show all".
const TEXTS_SHOWN = 3;

// The numbers whose texts a member set aside. The question is asked only once
// the texts to file have been answered: where the table does not exist that
// one is refused, and this one is never sent.
function useTextNumbersSetAside(charityId: string | null | undefined) {
  const toFile = useTextsToFile(charityId);
  const aside = useTextsSetAside(charityId, Array.isArray(toFile.data));
  const groups = useMemo(() => byNumber(aside.data ?? []), [aside.data]);
  return { groups, failed: aside.isError || aside.data === null, retry: aside.refetch };
}

// The top of a number's entry: the number, when its newest text came, and the
// texts themselves, the newest few until "Show all".
function TextsOfNumber({ group }: { group: TextsFromNumber }) {
  const [all, setAll] = useState(false);
  const newest = group.texts[0];
  const shown = all ? group.texts : group.texts.slice(0, TEXTS_SHOWN);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{group.number ? prettyNumber(group.number) : 'Number withheld'}</span>
        <span className="text-xs text-ink-500 dark:text-ink-400">{whenWords(newest.created_at)}</span>
      </div>
      <ul className="space-y-2">
        {shown.map((t) => (
          <li key={t.id} className="rounded-lg bg-ink-50 px-3 py-2 text-sm dark:bg-ink-800">
            <p className="whitespace-pre-wrap break-words">{t.body || (t.media_count > 0 ? '' : '(no words)')}</p>
            {t.media_count > 0 && (
              <p className="text-ink-500 dark:text-ink-400">
                ({t.media_count === 1 ? '1 picture or file came with it' : `${t.media_count} pictures or files came with it`}. They are
                not kept.)
              </p>
            )}
            {t.keyword && <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">{keywordLine(t.keyword)}</p>}
            {group.texts.length > 1 && (
              <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">{whenWords(t.created_at)}</p>
            )}
          </li>
        ))}
      </ul>
      {group.texts.length > TEXTS_SHOWN && (
        <button type="button" className="min-h-[44px] text-sm text-accent hover:underline" onClick={() => setAll((v) => !v)}>
          {all ? 'Show the newest only' : `Show all ${group.texts.length} texts from this number`}
        </button>
      )}
    </>
  );
}

// A number's texts set aside, and the way back. The database takes back every
// unfiled text from the number, as it set them aside.
function TextSetAside({ group }: { group: TextsFromNumber }) {
  const back = useSetTextAside();
  return (
    <li className="card space-y-2">
      <TextsOfNumber group={group} />
      <div>
        <button
          type="button"
          className="btn-ghost"
          disabled={back.isPending}
          onClick={() => back.mutate({ textId: group.texts[0].id, aside: false })}
        >
          Put it back
        </button>
      </div>
      {back.error && <p className="text-sm text-red-600">Could not put it back. Try again.</p>}
    </li>
  );
}

// One number's texts that nobody could put on a sponsor.
function TextToFile({ group, sponsors }: { group: TextsFromNumber; sponsors: Sponsor[] }) {
  const [filing, setFiling] = useState(false);
  const aside = useSetTextAside();
  const file = useFileText();
  const newest = group.texts[0];
  return (
    <li className="card space-y-2">
      <TextsOfNumber group={group} />
      {filing ? (
        <FileIt
          id={newest.id}
          number={group.number}
          what="text"
          pending={file.isPending}
          failed={!!file.error}
          onFile={(customerId, contactId) => file.mutateAsync({ textId: newest.id, customerId, contactId })}
          sponsors={sponsors}
          onClose={() => setFiling(false)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => setFiling(true)}>
            File it under a sponsor
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={aside.isPending}
            onClick={() => aside.mutate({ textId: newest.id, aside: true })}
          >
            Not a sponsor
          </button>
        </div>
      )}
      {aside.error && <p className="text-sm text-red-600">Could not set it aside. Try again.</p>}
    </li>
  );
}

function ToFile({ call, sponsors }: { call: CallIn; sponsors: Sponsor[] }) {
  const [filing, setFiling] = useState(false);
  const aside = useSetCallAside();
  const file = useFileCall();
  return (
    <li className="card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{call.other_number ? prettyNumber(call.other_number) : 'Number withheld'}</span>
        <span className="text-xs text-ink-500 dark:text-ink-400">{whenWords(call.started_at)}</span>
      </div>
      <CallDetails call={call} repLabel="The rep" otherLabel="the caller" />
      {filing ? (
        <FileIt
          id={call.id}
          number={call.other_number}
          what="call"
          pending={file.isPending}
          failed={!!file.error}
          onFile={(customerId, contactId) => file.mutateAsync({ callId: call.id, customerId, contactId })}
          sponsors={sponsors}
          onClose={() => setFiling(false)}
        />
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
// number on them. For a call that came in, or for a number's texts.
function FileIt({
  id,
  number,
  what,
  pending,
  failed,
  onFile,
  sponsors,
  onClose,
}: {
  // The call's or the text's id: it only keeps this form's fields apart.
  id: string;
  number: string | null;
  what: 'call' | 'text';
  pending: boolean;
  failed: boolean;
  onFile: (customerId: string, contactId: string | null) => Promise<unknown>;
  sponsors: Sponsor[];
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [sponsorId, setSponsorId] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const people = useContacts(sponsorId ?? undefined);
  const savePhone = useUpdateContact();

  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (q.length < 2) return [];
    return sponsors.filter((s) => (s.display_name ?? '').toLowerCase().includes(q)).slice(0, 8);
  }, [text, sponsors]);
  const sponsor = sponsors.find((s) => s.id === sponsorId) ?? null;

  async function go() {
    if (!sponsorId) return;
    try {
      await onFile(sponsorId, personId);
    } catch {
      // The line under the buttons says it did not file.
      return;
    }
    if (personId && number && keep) {
      // Best effort: it is filed whether or not the number saves.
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
          <label className="block text-sm font-medium" htmlFor={`file-${id}`}>
            Which sponsor was it?
          </label>
          <input
            id={`file-${id}`}
            className="field w-full"
            placeholder="Type part of the sponsor's name"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          {/* Each name is a row a thumb can press, 44 px at least, with a line
              between rows so the names stay apart. They were 20 px tall. */}
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {found.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="flex min-h-[44px] w-full items-center break-words py-2 text-left text-sm text-accent hover:underline"
                  onClick={() => setSponsorId(s.id)}
                >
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
            {/* One word in a sentence, 20 px tall: it carries an unseen press
                area of 44 px (its own ::after), so the sentence is not broken.
                The app's ring, a shadow, follows the word; the browser's own
                would go round the unseen area. */}
            <button
              type="button"
              className="relative rounded text-accent hover:underline after:absolute after:-inset-3 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              onClick={() => {
                setSponsorId(null);
                setPersonId(null);
              }}
            >
              Change
            </button>
          </p>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">{what === 'text' ? 'Who texted?' : 'Who called?'}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name={`who-${id}`} checked={personId === null} onChange={() => setPersonId(null)} />
              Nobody in particular
            </label>
            {(people.data ?? []).map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`who-${id}`} checked={personId === p.id} onChange={() => setPersonId(p.id)} />
                {personName(p)}
                {p.phone ? <span className="text-xs text-ink-500 dark:text-ink-400">has {p.phone}</span> : null}
              </label>
            ))}
          </fieldset>
          {personId && number && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
              <span>
                Save {prettyNumber(number)} as this person&rsquo;s phone, so their next {what} files itself.
                {(people.data ?? []).find((p) => p.id === personId)?.phone ? ' It replaces the number they have.' : ''}
              </span>
            </label>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!sponsorId || pending} onClick={() => void go()}>
          {pending ? 'Filing...' : 'File it'}
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
      {failed && <p className="text-sm text-red-600">Could not file it. Try again.</p>}
    </div>
  );
}
