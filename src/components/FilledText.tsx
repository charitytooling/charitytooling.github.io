import { Link } from 'react-router-dom';
import { listWords, type Filled } from '@/lib/fields';

// Wording with its fields filled in (to-do card #8). A value reads as plain
// text. A gap, where a fact is still empty, reads in amber so nobody takes it
// for part of the sentence.
export function FilledText({ filled }: { filled: Filled }) {
  return (
    <>
      {filled.pieces.map((p, i) =>
        p.kind === 'gap' ? (
          <span
            key={i}
            className="rounded border border-amber-600/40 bg-amber-500/10 px-1 font-semibold text-amber-700 dark:text-amber-400"
          >
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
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
  const n = filled.missing.length;
  return (
    <div className="rounded-lg border border-amber-600/40 bg-amber-500/10 p-2.5 text-xs text-ink-700 dark:text-ink-200">
      <div className="text-[13px] font-semibold text-amber-700 dark:text-amber-400">{title}</div>
      {n > 0 && (
        <p>
          {listWords(filled.missing)} {n === 1 ? 'is' : 'are'} not filled in yet.{advice ? ` ${advice}` : ''}{' '}
          {isAdmin ? (
            <Link to={`/admin/charities/${charityId}`} className="font-semibold text-accent underline">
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
