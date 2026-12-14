import { useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { formatWholeUSD } from '@/lib/format';
import { daysBetweenYmd, toYmd } from '@/lib/relationships';
import {
  STANDARD_PERCENT,
  addOneYear,
  basisText,
  dayText,
  meetsStandard,
  parseDollars,
  percentText,
  refusalText,
  verificationStatus,
  type VerificationBasis,
  type VerificationRow,
} from '@/lib/verification';
import { useAddVerification, useCharityVerifications, useCheckerNames, useVerificationsTable } from '@/state/verifications';
import type { Database } from '@/lib/database.types';
import { VerificationMark } from './VerificationMark';

type CharityRow = Database['public']['Tables']['charities']['Row'];

// Verification (to-do card #16): the record behind the 95% promise. Each
// check that was made of this charity, against its Form 990 or, for a charity
// too new to have filed, its books and a signed attestation.
//
// A super admin sees the latest check, the earlier ones and a form for a new
// one. A member of the charity sees the latest check, read-only, once there
// is one. The database holds both rules, and a check is never edited.
//
// It flags and does not lock: nothing here turns anyone's access off.
//
// Hidden until the charity_verifications table exists.
export function VerificationCard({ charity, isSuper }: { charity: CharityRow; isSuper: boolean }) {
  const hasTable = useVerificationsTable();
  const checks = useCharityVerifications(charity.id);
  const [adding, setAdding] = useState(false);
  const rows = checks.data ?? [];
  const names = useCheckerNames(
    rows.map((r) => r.checked_by).filter((id): id is string => !!id),
    isSuper,
  );

  if (!hasTable) return isSuper ? <p role="status">Charity verification is currently unavailable.</p> : null;
  // A member has nothing to read until the first check is recorded.
  if (!isSuper && rows.length === 0) return null;

  const isSandbox = charity.is_sandbox === true;
  const latest = rows[0] ?? null;
  const earlier = rows.slice(1);
  const status = verificationStatus(latest, isSandbox, toYmd(new Date()));
  const checker = (r: VerificationRow) => (r.checked_by ? names.data?.get(r.checked_by) : undefined);

  return (
    <section className="card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Verification</h2>
        {checks.isSuccess && <VerificationMark status={status} />}
      </div>

      <p className="text-sm text-ink-500 dark:text-ink-400">
        {isSuper
          ? `The check behind the ${STANDARD_PERCENT}% standard: program services expenses divided by total functional expenses. A check is recorded once and never edited. It flags a charity and does not lock it.`
          : `CharityTooling checks each charity against its ${STANDARD_PERCENT}% standard: program services expenses divided by total functional expenses. This is the latest check on record for this charity. Only CharityTooling records one.`}
        {isSuper && isSandbox && ' This charity is a sandbox, so a check here is never due.'}
      </p>

      {checks.isLoading && <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>}
      {checks.isError && <p className="text-sm text-red-600">Could not read the checks. Reload to try again.</p>}

      {checks.isSuccess && !latest && (
        <p className="text-sm text-ink-700 dark:text-ink-200">No check is on record for this charity.</p>
      )}

      {latest && <CheckFacts row={latest} checker={checker(latest)} showChecker={isSuper} headline />}

      {isSuper && checks.isSuccess && !adding && (
        <button type="button" className="btn-primary w-full" onClick={() => setAdding(true)}>
          Record a check
        </button>
      )}
      {isSuper && adding && (
        <NewCheckForm charityId={charity.id} isSandbox={isSandbox} onDone={() => setAdding(false)} />
      )}

      {isSuper && earlier.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            Earlier checks ({earlier.length})
          </h3>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {earlier.map((r) => (
              <li key={r.id} className="py-2">
                <details>
                  <summary className="cursor-pointer text-sm">
                    <span className="font-medium">{dayText(r.checked_on)}</span>
                    <span className="text-ink-500 dark:text-ink-400"> · </span>
                    <span className={r.meets_standard ? 'font-medium' : 'font-semibold text-red-600 dark:text-red-400'}>
                      {percentText(r.program_expenses, r.total_expenses)}
                    </span>
                  </summary>
                  <div className="mt-2">
                    <CheckFacts row={r} checker={checker(r)} showChecker />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function linkHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return 'the link';
  }
}

// One check, read out. The ratio is worked out from the two figures here the
// same way the database works it out; whether it passes is the database's.
function CheckFacts({
  row,
  checker,
  showChecker,
  headline,
}: {
  row: VerificationRow;
  checker: string | undefined;
  showChecker: boolean;
  headline?: boolean;
}) {
  const pass = row.meets_standard;
  return (
    <div className="space-y-3">
      {headline && (
        <div>
          <div
            className={`text-3xl font-bold tracking-tight ${
              pass ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {percentText(row.program_expenses, row.total_expenses)}
          </div>
          <div className="text-sm text-ink-700 dark:text-ink-200">
            {pass ? `Meets the ${STANDARD_PERCENT}% standard` : `Below the ${STANDARD_PERCENT}% standard`}
          </div>
        </div>
      )}
      <dl className="space-y-1.5 text-sm">
        <Fact label="Basis">{basisText(row)}</Fact>
        <Fact label="Program services expenses">{formatWholeUSD(row.program_expenses)}</Fact>
        <Fact label="Total functional expenses">{formatWholeUSD(row.total_expenses)}</Fact>
        {row.source_url && (
          <Fact label="Figures read from">
            <a href={row.source_url} target="_blank" rel="noreferrer" className="text-accent underline break-all">
              {linkHost(row.source_url)}
            </a>
          </Fact>
        )}
        {row.attested_on && <Fact label="Attestation signed">{dayText(row.attested_on)}</Fact>}
        <Fact label="Checked">
          {dayText(row.checked_on)}
          {showChecker ? (checker ? ` by ${checker}` : '') : ' by CharityTooling'}
        </Fact>
        <Fact label="Next check due">{dayText(row.next_due_on)}</Fact>
        {row.note && (
          <Fact label="Note">
            <span className="whitespace-pre-wrap">{row.note}</span>
          </Fact>
        )}
      </dl>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-ink-500 dark:text-ink-400">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-ink-800 dark:text-ink-100">{children}</dd>
    </div>
  );
}

const DOLLARS_HELP = 'Whole dollars, as the filing prints them: no cents.';
const DOLLARS_WRONG = 'That is not a whole number of dollars.';

// The form for a new check. It checks what the table checks, so a refusal
// from the database is the exception; the database is still the rule.
function NewCheckForm({
  charityId,
  isSandbox,
  onDone,
}: {
  charityId: string;
  isSandbox: boolean;
  onDone: () => void;
}) {
  const today = toYmd(new Date());
  const thisYear = Number(today.slice(0, 4));
  const add = useAddVerification();

  const [basis, setBasis] = useState<VerificationBasis>('form_990');
  const [year, setYear] = useState(String(thisYear - 1));
  const [program, setProgram] = useState('');
  const [total, setTotal] = useState('');
  const [url, setUrl] = useState('');
  const [attestedOn, setAttestedOn] = useState('');
  const [checkedOn, setCheckedOn] = useState(today);
  // The next check is a year after this one until the person says otherwise.
  const [nextDue, setNextDue] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const nextDueOn = nextDue ?? (checkedOn ? addOneYear(checkedOn) : '');
  const programN = parseDollars(program);
  const totalN = parseDollars(total);
  const yearN = /^\d{4}$/.test(year.trim()) ? Number(year.trim()) : null;
  const link = url.trim();

  // Each box's own complaint, said only once something is typed in it.
  const programWrong =
    program.trim() && programN === null
      ? DOLLARS_WRONG
      : programN !== null && totalN !== null && programN > totalN
        ? 'Program services expenses cannot be above the total.'
        : null;
  const totalWrong =
    total.trim() && totalN === null ? DOLLARS_WRONG : totalN === 0 ? 'The total must be above zero.' : null;
  const yearWrong =
    year.trim() && (yearN === null || yearN < 2000)
      ? 'A year, as four digits.'
      : yearN !== null && checkedOn && yearN > Number(checkedOn.slice(0, 4))
        ? 'The year cannot be after the year of the check.'
        : null;
  const linkWrong = link && !/^https:\/\/\S+$/i.test(link) ? 'The link must start with https:// and hold no space.' : null;
  const checkedWrong = checkedOn && checkedOn > today ? 'A check cannot be dated in the future.' : null;
  const attestedWrong =
    basis === 'books' && attestedOn && checkedOn && attestedOn > checkedOn
      ? 'The attestation is signed on or before the day of the check.'
      : null;
  const dueDays = checkedOn && nextDueOn ? daysBetweenYmd(checkedOn, nextDueOn) : null;
  const dueWrong =
    dueDays !== null && dueDays <= 0
      ? 'The next check must be after this one.'
      : dueDays !== null && dueDays > 731
        ? 'The next check must be within two years of this one.'
        : null;

  const complete =
    programN !== null &&
    totalN !== null &&
    totalN > 0 &&
    programN <= totalN &&
    yearN !== null &&
    !!checkedOn &&
    !!nextDueOn &&
    (basis === 'form_990' ? !!link : !!attestedOn) &&
    !programWrong && !totalWrong && !yearWrong && !linkWrong && !checkedWrong && !attestedWrong && !dueWrong;

  const showRatio = programN !== null && totalN !== null && totalN > 0 && programN <= totalN;
  const pass = showRatio && meetsStandard(programN, totalN);

  async function save() {
    if (!complete || programN === null || totalN === null || yearN === null) return;
    const ok = await askConfirm(
      `Record this check at ${percentText(programN, totalN)}? A check is never edited afterwards. A mistake is answered by recording a new check.`,
      { confirmLabel: 'Record' },
    );
    if (!ok) return;
    try {
      await add.mutateAsync({
        charity_id: charityId,
        basis,
        filing_year: yearN,
        program_expenses: programN,
        total_expenses: totalN,
        source_url: link || null,
        attested_on: basis === 'books' ? attestedOn : null,
        note: note.trim() || null,
        checked_on: checkedOn,
        next_due_on: nextDueOn,
      });
      onDone();
    } catch {
      // Shown below, from add.error.
    }
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-ink-200 dark:border-ink-700 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h3 className="font-semibold">Record a check</h3>
      {isSandbox && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          A sandbox charity: use made-up figures, and say in the note that this is a test.
        </p>
      )}

      <fieldset className="space-y-2">
        <legend className="label">Basis</legend>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="verification-basis"
            className="mt-1"
            checked={basis === 'form_990'}
            onChange={() => {
              setBasis('form_990');
              setYear(String(thisYear - 1));
            }}
          />
          <span>Form 990, the most recent one filed</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="verification-basis"
            className="mt-1"
            checked={basis === 'books'}
            onChange={() => {
              setBasis('books');
              setYear(String(thisYear));
            }}
          />
          <span>Books and a signed attestation, for a charity too new to have filed</span>
        </label>
      </fieldset>

      <div>
        <label className="label" htmlFor="verification-year">
          {basis === 'form_990' ? 'Tax year of the filing' : 'Year the books cover'}
        </label>
        <input
          id="verification-year"
          className="field"
          inputMode="numeric"
          maxLength={4}
          value={year}
          onChange={(e) => setYear(e.target.value)}
        />
        {yearWrong && <Wrong>{yearWrong}</Wrong>}
      </div>

      <div>
        <label className="label" htmlFor="verification-program">Program services expenses</label>
        <input
          id="verification-program"
          className="field"
          inputMode="numeric"
          placeholder="$"
          value={program}
          onChange={(e) => setProgram(e.target.value)}
        />
        <Hint>
          {basis === 'form_990' ? 'Form 990, Part IX, line 25, column (B). ' : 'From the books. '}
          {DOLLARS_HELP}
        </Hint>
        {programWrong && <Wrong>{programWrong}</Wrong>}
      </div>

      <div>
        <label className="label" htmlFor="verification-total">Total functional expenses</label>
        <input
          id="verification-total"
          className="field"
          inputMode="numeric"
          placeholder="$"
          value={total}
          onChange={(e) => setTotal(e.target.value)}
        />
        <Hint>{basis === 'form_990' ? 'Form 990, Part IX, line 25, column (A).' : 'From the books, the same period.'}</Hint>
        {totalWrong && <Wrong>{totalWrong}</Wrong>}
      </div>

      {showRatio && (
        <div
          className={`rounded-xl border px-3 py-2 ${
            pass
              ? 'border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-400'
              : 'border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-400'
          }`}
          aria-live="polite"
        >
          <div className="text-2xl font-bold tracking-tight">{percentText(programN, totalN)}</div>
          <div className="text-sm">
            {pass
              ? `Meets the ${STANDARD_PERCENT}% standard.`
              : `Below the ${STANDARD_PERCENT}% standard. It can still be recorded: the record flags the charity and does not lock it.`}
          </div>
        </div>
      )}

      <div>
        <label className="label" htmlFor="verification-link">
          Link the figures were read from
          {basis === 'books' && <span className="font-normal"> (optional)</span>}
        </label>
        <input
          id="verification-link"
          className="field"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="https://"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        {linkWrong && <Wrong>{linkWrong}</Wrong>}
      </div>

      {basis === 'books' && (
        <div>
          <label className="label" htmlFor="verification-attested">Attestation signed on</label>
          <input
            id="verification-attested"
            className="field"
            type="date"
            max={checkedOn || today}
            value={attestedOn}
            onChange={(e) => setAttestedOn(e.target.value)}
          />
          <Hint>The charity's signed statement that its first Form 990 will land at {STANDARD_PERCENT}% or above.</Hint>
          {attestedWrong && <Wrong>{attestedWrong}</Wrong>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="verification-checked">Checked on</label>
          <input
            id="verification-checked"
            className="field"
            type="date"
            max={today}
            value={checkedOn}
            onChange={(e) => setCheckedOn(e.target.value)}
          />
          {checkedWrong && <Wrong>{checkedWrong}</Wrong>}
        </div>
        <div>
          <label className="label" htmlFor="verification-due">Next check due</label>
          <input
            id="verification-due"
            className="field"
            type="date"
            value={nextDueOn}
            onChange={(e) => setNextDue(e.target.value)}
          />
          {dueWrong && <Wrong>{dueWrong}</Wrong>}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="verification-note">
          Note <span className="font-normal">(optional)</span>
        </label>
        <textarea
          id="verification-note"
          className="field"
          rows={2}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Hint>The charity's own members can read the whole check, this note included.</Hint>
      </div>

      {add.error && <p className="text-sm text-red-600">{refusalText((add.error as Error).message)}</p>}

      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={onDone} disabled={add.isPending}>
          Cancel
        </button>
        <button type="submit" className="btn-primary flex-1" disabled={!complete || add.isPending}>
          {add.isPending ? 'Recording...' : 'Record'}
        </button>
      </div>
    </form>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">{children}</p>;
}

function Wrong({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-red-600 dark:text-red-400">{children}</p>;
}
