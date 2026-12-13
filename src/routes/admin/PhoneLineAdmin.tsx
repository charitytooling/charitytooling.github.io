import { useState, type FormEvent } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { prettyNumber } from '@/lib/phone';
import {
  dayWords,
  endWords,
  isAccountId,
  isNumberId,
  lineRefusal,
  lineRefusalWords,
  moveQuestion,
  retireQuestion,
  tidyLineNumber,
  type LineRow,
} from '@/lib/phoneLines';
import { useMyCharities } from '@/state/charities';
import { useAddLine, useMoveLine, useRetireLine, useSetLineSwitch } from '@/state/phoneLines';
import { More } from './More';

// The parts of the Phone line card that change a line (to-do card #7): add
// one, move it to another charity, retire it, and turn Call here or calls
// coming in on and off. A super admin's alone. Each goes through a function
// in the database that asks again who is pressing, so nothing here is the
// fence. Shown only where list_phone_lines() answers, which is where the
// phone_line_admin migration has run.

function Refusal({ words }: { words: string | null }) {
  if (!words) return null;
  return (
    <p className="text-sm text-red-600 dark:text-red-400" role="alert">
      {words}
    </p>
  );
}

// "Add this charity's line": the number and Twilio's two ids, typed by the
// super admin. Closed until asked for, so the card stays short.
export function AddLineForm({ charityId, charityName }: { charityId: string; charityName: string }) {
  const add = useAddLine();
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState('');
  const [account, setAccount] = useState('');
  const [numberId, setNumberId] = useState('');
  const [said, setSaid] = useState<string | null>(null);

  const tidy = tidyLineNumber(number);

  if (!open) {
    return (
      <button type="button" className="btn-primary min-h-[44px] w-full sm:w-auto" onClick={() => setOpen(true)}>
        Add this charity’s line
      </button>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaid(null);
    if (!tidy) return setSaid(lineRefusalWords('bad-number'));
    if (!isAccountId(account)) return setSaid(lineRefusalWords('bad-account'));
    if (numberId.trim() !== '' && !isNumberId(numberId)) return setSaid(lineRefusalWords('bad-number-id'));
    const sure = await askConfirm(
      `Add ${prettyNumber(tidy)} as ${charityName}’s line? Calls its reps place with Call will go out from this number once they have proved a phone. Call here, calls coming in and texts start off, and the recording notice on.`,
      { confirmLabel: 'Add the line' },
    );
    if (!sure) return;
    try {
      await add.mutateAsync({
        charityId,
        number: tidy,
        accountId: account.trim(),
        numberId: numberId.trim() === '' ? null : numberId.trim(),
      });
      setOpen(false);
      setNumber('');
      setAccount('');
      setNumberId('');
    } catch (err) {
      setSaid(lineRefusalWords(lineRefusal(err)));
    }
  };

  const id = (name: string) => `line-${name}-${charityId}`;
  const hint = 'mt-1 text-xs text-ink-500 dark:text-ink-400';

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-ink-100 pt-3 dark:border-ink-800">
      <h3 className="text-sm font-semibold">Add this charity’s line</h3>
      <div>
        <label className="label" htmlFor={id('number')}>
          The number
        </label>
        <input
          id={id('number')}
          className="field min-h-[44px]"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="(555) 201-0100"
        />
        <p className={hint}>{tidy ? `It will be kept as ${tidy}.` : 'All ten digits.'}</p>
      </div>
      <div>
        <label className="label" htmlFor={id('account')}>
          Twilio account id
        </label>
        <input
          id={id('account')}
          className="field min-h-[44px] font-mono text-base sm:text-sm"
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          placeholder="AC and 32 more characters"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
        <More label="How to find it">
          <p>
            At Twilio, open the account that holds the number: the charity’s own sub-account. Its home page shows
            “Account SID”, which starts with AC. It is the sub-account’s id that goes here, not the main
            account’s, unless the number was bought in the main account.
          </p>
          <p>It is not a password. No key or token is asked for here.</p>
        </More>
      </div>
      <div>
        <label className="label" htmlFor={id('number-id')}>
          Twilio number id (may be left empty)
        </label>
        <input
          id={id('number-id')}
          className="field min-h-[44px] font-mono text-base sm:text-sm"
          value={numberId}
          onChange={(e) => setNumberId(e.target.value)}
          placeholder="PN and 32 more characters"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
        <More label="How to find it">
          <p>
            At Twilio, in that account: Phone Numbers, Manage, Active numbers, then the number. Its page shows the
            number’s own SID, which starts with PN. Nothing here uses it yet; it is kept so the number can be found
            at Twilio.
          </p>
        </More>
      </div>
      <p className={hint}>Adding the line changes nothing at Twilio.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary min-h-[44px]" disabled={add.isPending}>
          {add.isPending ? 'Adding...' : 'Add the line'}
        </button>
        <button
          type="button"
          className="btn-ghost min-h-[44px]"
          onClick={() => {
            setOpen(false);
            setSaid(null);
          }}
          disabled={add.isPending}
        >
          Cancel
        </button>
      </div>
      <Refusal words={said} />
    </form>
  );
}

// Call here, or calls coming in, on or off for the line. The words before
// each button, and the steps while it is off, are the card's own.
export function LineSwitchButton({
  lineId,
  which,
  on,
}: {
  lineId: string;
  which: 'talk' | 'inbound';
  on: boolean;
}) {
  const set = useSetLineSwitch(which);
  const [said, setSaid] = useState<string | null>(null);
  const name = which === 'talk' ? 'Call here' : 'calls coming in';

  async function turn() {
    setSaid(null);
    const next = !on;
    const question =
      which === 'talk'
        ? next
          ? 'Turn Call here on for this line? Its reps will see a Call here button after a reload. Until the account’s API key is saved as a function secret, a press answers that Call here is not switched on.'
          : 'Turn Call here off for this line? Its reps will see Call alone. A call going on now is not cut off.'
        : next
          ? 'Turn calls coming in on for this line? A call to the number will ring the rep locked in with that sponsor, or the charity’s admins, and take a message when nobody picks up. Until the number’s two addresses are set at Twilio, nothing changes for a caller.'
          : 'Turn calls coming in off for this line? Every call to the number will be turned away. Calls already on the Calls page stay.';
    const sure = await askConfirm(question, { confirmLabel: `Turn ${name} ${next ? 'on' : 'off'}` });
    if (!sure) return;
    try {
      await set.mutateAsync({ lineId, on: next });
    } catch (err) {
      setSaid(lineRefusalWords(lineRefusal(err)));
    }
  }

  return (
    <>
      <button type="button" className="btn-ghost min-h-[44px] w-full sm:w-auto" onClick={turn} disabled={set.isPending}>
        {set.isPending ? 'Saving...' : `Turn ${name} ${on ? 'off' : 'on'}`}
      </button>
      <Refusal words={said} />
    </>
  );
}

// "Move this line to another charity" and "Retire this line", for a charity
// that has a line. `lines` is every line there is, so the picker offers only
// a charity that has none.
export function MoveOrRetire({ line, lines }: { line: LineRow; lines: LineRow[] }) {
  const charities = useMyCharities();
  const move = useMoveLine();
  const retire = useRetireLine();
  const [to, setTo] = useState('');
  const [said, setSaid] = useState<string | null>(null);
  const busy = move.isPending || retire.isPending;

  const taken = new Set(lines.filter((l) => l.active).map((l) => l.charity_id));
  const free = (charities.data ?? []).filter((c) => c.id !== line.charity_id && !taken.has(c.id));
  const picked = free.find((c) => c.id === to) ?? null;

  async function doMove() {
    setSaid(null);
    if (!picked) return;
    const sure = await askConfirm(moveQuestion(line, line.charity_name, picked), { confirmLabel: 'Move the line' });
    if (!sure) return;
    try {
      await move.mutateAsync({ lineId: line.id, toCharityId: picked.id });
      setTo('');
    } catch (err) {
      setSaid(lineRefusalWords(lineRefusal(err)));
    }
  }

  async function doRetire() {
    setSaid(null);
    const sure = await askConfirm(retireQuestion(line, line.charity_name), { confirmLabel: 'Retire the line', danger: true });
    if (!sure) return;
    try {
      await retire.mutateAsync({ lineId: line.id });
    } catch (err) {
      setSaid(lineRefusalWords(lineRefusal(err)));
    }
  }

  const selectId = `line-move-${line.id}`;

  return (
    <div className="space-y-3 border-t border-ink-100 pt-3 dark:border-ink-800">
      <div className="space-y-2">
        <label className="label" htmlFor={selectId}>
          Move this line to another charity
        </label>
        {charities.isLoading ? (
          <p className="text-sm text-ink-500 dark:text-ink-400">Loading the charities...</p>
        ) : free.length === 0 ? (
          <p className="text-sm text-ink-500 dark:text-ink-400">
            Every other charity has a line of its own, so there is nowhere to move this one.
          </p>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id={selectId}
              className="field min-h-[44px] sm:flex-1"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              disabled={busy}
            >
              <option value="">Choose a charity</option>
              {free.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.is_sandbox ? `${c.name} (sandbox)` : c.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn-primary min-h-[44px]" onClick={doMove} disabled={busy || !picked}>
              {move.isPending ? 'Moving...' : 'Move the line'}
            </button>
          </div>
        )}
        <p className="text-xs text-ink-500 dark:text-ink-400">
          What is already in this charity’s History stays here. On the other charity the line starts with Call
          here, calls coming in and texts off, and the recording notice on.
        </p>
      </div>
      <div className="space-y-2">
        <button
          type="button"
          className="btn min-h-[44px] w-full border border-red-600/50 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950/40 sm:w-auto"
          onClick={doRetire}
          disabled={busy}
        >
          {retire.isPending ? 'Retiring...' : 'Retire this line'}
        </button>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Retiring keeps the line’s record and everything filed on it. Nothing is deleted, here or at Twilio.
        </p>
      </div>
      <Refusal words={said} />
    </div>
  );
}

// Who added the line and when, and where it came from if it was moved here.
export function LineRecord({ line, lines }: { line: LineRow; lines: LineRow[] }) {
  const from = line.moved_from ? lines.find((l) => l.id === line.moved_from) : null;
  return (
    <p className="text-xs text-ink-500 dark:text-ink-400">
      {from ? `Moved here from ${from.charity_name}` : 'Added'} on {dayWords(line.created_at)}
      {line.added_by_name ? ` by ${line.added_by_name}` : ''}. Twilio account ending {line.account_tail}.
    </p>
  );
}

// The charity's retired lines, newest first: each stays on record with the
// calls and texts that were filed on it.
export function EarlierLines({ rows }: { rows: LineRow[] }) {
  if (rows.length === 0) return null;
  const sorted = [...rows].sort((a, b) => (b.retired_at ?? b.created_at).localeCompare(a.retired_at ?? a.created_at));
  return (
    <div className="space-y-1 border-t border-ink-100 pt-2 dark:border-ink-800">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">Earlier lines</h3>
      <ul className="space-y-1 text-sm">
        {sorted.map((l) => (
          <li key={l.id}>
            {prettyNumber(l.phone_number)}:{' '}
            <span className="text-ink-500 dark:text-ink-400">{endWords(l)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
