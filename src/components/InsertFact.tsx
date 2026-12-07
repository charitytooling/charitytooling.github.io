import type { RefObject } from 'react';
import { fieldToken, fieldsFor, type FieldScope } from '@/lib/fields';
import { useCharityFactsColumns } from '@/state/fields';

// A row of buttons under a text box: tapping one puts that fact's field at
// the cursor, so nobody has to remember a field's name (to-do card #8).
export function InsertFact({
  targetRef,
  value,
  onChange,
  scope,
}: {
  targetRef: RefObject<HTMLTextAreaElement | HTMLInputElement>;
  value: string;
  onChange: (next: string) => void;
  scope: FieldScope;
}) {
  const withFacts = useCharityFactsColumns();

  function insert(key: string) {
    const el = targetRef.current;
    const token = fieldToken(key);
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    onChange(value.slice(0, start) + token + value.slice(end));
    // Put the cursor after what was inserted, once the new text is in.
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div>
      <div className="label">Insert a fact</div>
      <div className="flex flex-wrap gap-1.5">
        {fieldsFor(scope, withFacts).map((f) => (
          <button
            key={f.key}
            type="button"
            title={fieldToken(f.key)}
            className="rounded-full border border-ink-200 bg-white px-2.5 py-1 text-xs text-ink-700 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200"
            // Keep the cursor where it is in the text box.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}
