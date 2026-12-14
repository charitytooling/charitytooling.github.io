import { Link } from 'react-router-dom';
import { boldPieces } from '@/lib/bold';
import { REP_NAME_LABEL, listWords, type Filled } from '@/lib/fields';

// Wording with its fields filled in (to-do card #8). A value reads as plain
// text. A gap, where a fact is still empty, reads in amber so nobody takes it
// for part of the sentence. Words between a pair of `**` read bold: the rule
// is in `@/lib/bold`.
export function FilledText({ filled }: { filled: Filled }) {
  return (
    <>
      {boldPieces(filled.pieces).map((p, i) => {
        const piece =
          p.kind === 'gap' ? (
            <span
              key={i}
              className="rounded border border-amber-600/40 bg-amber-500/10 px-1 font-semibold text-amber-700 dark:text-amber-400"
            >
              {p.text}
            </span>
          ) : (
            <span key={i}>{p.text}</span>
          );
        return p.bold ? <strong key={i}>{piece}</strong> : piece;
      })}
    </>
  );
}

// One line under a box whose wording is drawn by `FilledText`.
export function BoldHint() {
  return (
    <p className="text-xs text-ink-500 dark:text-ink-400">
      Two stars on each side make words bold: **like this** reads as <strong>like this</strong>.
    </p>
  );
}

export function hasGaps(filled: Filled): boolean {
  return filled.missing.length > 0 || filled.unknown.length > 0;
}

// The small tag on a question or step that cannot be read out yet.
export function NeedsFactTag() {
  return (
    <span className="ml-2 inline-block whitespace-nowrap rounded-full border border-amber-600/40 bg-amber-500/10 px-2 py-0.5 align-middle text-[11px] font-semibold text-amber-700 dark:text-amber-400">
      needs a fact
    </span>
  );
}

// What to do about the gaps, under the wording that has them.
export function GapNote({
  filled,
  charityId,
  isAdmin,
  title,
  advice,
}: {
  filled: Filled;
  charityId: string;
  isAdmin: boolean;
  title: string;
  // What the reader does meanwhile, e.g. what to say on the call.
  advice?: string;
}) {
  if (!hasGaps(filled)) return null;
  // The reader's own name is theirs to save, in Settings. Every other gap
  // here is a fact of the charity's.
  const ownName = filled.missing.includes(REP_NAME_LABEL);
  const facts = filled.missing.filter((label) => label !== REP_NAME_LABEL);
  const n = facts.length;
  return (
    <div className="rounded-lg border border-amber-600/40 bg-amber-500/10 p-2.5 text-xs text-ink-700 dark:text-ink-200">
      <div className="text-[13px] font-semibold text-amber-700 dark:text-amber-400">{title}</div>
      {ownName && (
        <p>
          Your name is not filled in yet.{n === 0 && advice ? ` ${advice}` : ''}{' '}
          <Link to="/settings?section=profile" className="font-semibold text-accent underline">
            Save it in Profile &amp; sign-in.
          </Link>
        </p>
      )}
      {n > 0 && (
        <p>
          {listWords(facts)} {n === 1 ? 'is' : 'are'} not filled in yet.{advice ? ` ${advice}` : ''}{' '}
          {isAdmin ? (
            <Link to={`/admin/charities/${charityId}?section=facts`} className="font-semibold text-accent underline">
              Fill it in on the charity's page.
            </Link>
          ) : (
            "An admin fills it in on the charity's page."
          )}
        </p>
      )}
      {filled.unknown.length > 0 && (
        <p>
          {listWords(filled.unknown.map((k) => `{{${k}}}`))}{' '}
          {filled.unknown.length === 1 ? 'is not a field' : 'are not fields'} here. Edit the wording to fix the name.
        </p>
      )}
    </div>
  );
}
