import { useState } from 'react';
import {
  FIELD_LABEL,
  SOURCE_LABEL,
  contactPatch,
  contactValue,
  fitValue,
  isScalarField,
  scalarValue,
  sourceHost,
  type ContactPatch,
  type FindingRow,
  type ScalarField,
} from '@/lib/research';
import { usePendingFindings, useReviewFinding } from '@/state/research';
import type { CustomerRow } from '@/state/customers';

// "Suggested" panel on the Update page. Shows facts the research scripts
// found in public sources (the Form 990, the sponsor's own website, a web
// search) that nobody has reviewed yet. Nothing here is on the record until a
// rep accepts it, and a fit suggestion never archives anything.

export type Decide =
  | { decision: 'accept' }
  | { decision: 'edit'; value: string | ContactPatch }
  | { decision: 'reject' };

export function SuggestedPanel({
  customer,
  onApplied,
}: {
  customer: CustomerRow;
  // Called after a website or phone suggestion is saved, so the Update form
  // can drop any stale draft it holds for that field.
  onApplied?: (field: ScalarField) => void;
}) {
  const findings = usePendingFindings(customer.id);
  const review = useReviewFinding(customer);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!findings.data || findings.data.length === 0) return null;

  async function decide(finding: FindingRow, d: Decide) {
    setError(null);
    setBusyId(finding.id);
    try {
      await review.mutateAsync({ finding, ...d });
      if (d.decision !== 'reject' && isScalarField(finding.field)) onApplied?.(finding.field);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SuggestedList
      findings={findings.data}
      current={{
        website: customer.website,
        filing_phone: customer.filing_phone,
        website_phone: customer.website_phone,
      }}
      busyId={busyId}
      error={error}
      onDecide={decide}
    />
  );
}

// Presentational half: takes rows and callbacks, owns no data access.
export function SuggestedList({
  findings,
  current,
  busyId,
  error,
  onDecide,
}: {
  findings: FindingRow[];
  current: Record<ScalarField, string | null>;
  busyId: string | null;
  error: string | null;
  onDecide: (finding: FindingRow, d: Decide) => void;
}) {
  return (
    <section className="card space-y-3" aria-label="Suggested from public sources">
      <div>
        <h2 className="font-semibold">Suggested ({findings.length})</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Found in public sources. Nothing is saved to this record until you accept it.
        </p>
      </div>
      <div className="space-y-3">
        {findings.map((f) => (
          <FindingCard
            key={f.id}
            finding={f}
            currentValue={isScalarField(f.field) ? current[f.field] : null}
            busy={busyId === f.id}
            disabled={busyId != null}
            onDecide={(d) => onDecide(f, d)}
          />
        ))}
      </div>
      {error && <p className="text-sm text-red-600">Could not save: {error}</p>}
    </section>
  );
}

function FindingCard({
  finding,
  currentValue,
  busy,
  disabled,
  onDecide,
}: {
  finding: FindingRow;
  currentValue: string | null;
  busy: boolean;
  disabled: boolean;
  onDecide: (d: Decide) => void;
}) {
  const [editing, setEditing] = useState(false);
  const isFit = finding.field === 'fit';

  return (
    <div className="border border-ink-100 dark:border-ink-800 rounded-lg p-3 space-y-2 bg-ink-50 dark:bg-ink-950/30">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-accent/10 text-accent">
          {FIELD_LABEL[finding.field]}
        </span>
        {finding.confidence && (
          <span className="text-xs text-ink-400 dark:text-ink-500 ml-auto">
            {finding.confidence} confidence
          </span>
        )}
      </div>

      {editing ? (
        <EditForm
          finding={finding}
          busy={busy}
          onCancel={() => setEditing(false)}
          onSave={(value) => onDecide({ decision: 'edit', value })}
        />
      ) : (
        <>
          <FindingValue finding={finding} currentValue={currentValue} />
          <Source finding={finding} />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              className="btn-primary flex-1 py-2 text-sm"
              disabled={disabled}
              onClick={() => onDecide({ decision: 'accept' })}
            >
              {busy ? 'Saving...' : isFit ? 'Agree' : 'Accept'}
            </button>
            {!isFit && (
              <button
                type="button"
                className="btn-ghost flex-1 py-2 text-sm"
                disabled={disabled}
                onClick={() => setEditing(true)}
              >
                Edit
              </button>
            )}
            <button
              type="button"
              className="btn-ghost flex-1 py-2 text-sm"
              disabled={disabled}
              onClick={() => onDecide({ decision: 'reject' })}
            >
              {isFit ? 'Disagree' : 'Reject'}
            </button>
          </div>
          {isFit && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              This only records whether you agree. Archiving stays your call.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function FindingValue({ finding, currentValue }: { finding: FindingRow; currentValue: string | null }) {
  if (isScalarField(finding.field)) {
    const proposed = scalarValue(finding.proposed_value);
    const differs = !!currentValue && currentValue.trim() !== proposed;
    return (
      <div>
        <div className="text-base text-ink-800 dark:text-ink-100 break-words">{proposed}</div>
        {differs && (
          <div className="text-xs text-ink-500 dark:text-ink-400 break-words">
            On the record now: {currentValue}
          </div>
        )}
      </div>
    );
  }
  if (finding.field === 'contact') {
    const c = contactValue(finding.proposed_value);
    return (
      <div className="space-y-0.5">
        <div className="text-base text-ink-800 dark:text-ink-100 break-words">
          {c.name ?? '(no name)'}
          {c.title && <span className="text-ink-500 dark:text-ink-400"> - {c.title}</span>}
        </div>
        {(c.email || c.phone) && (
          <div className="text-sm text-ink-700 dark:text-ink-200 break-words">
            {[c.email, c.phone].filter(Boolean).join(' - ')}
          </div>
        )}
        {c.background && (
          <div className="text-xs text-ink-500 dark:text-ink-400 break-words">{c.background}</div>
        )}
      </div>
    );
  }
  const fit = fitValue(finding.proposed_value);
  const verdict =
    fit.suggestion === 'keep' ? 'Looks like a fit' : fit.suggestion === 'archive' ? 'Looks like not a fit' : 'Unclear';
  return (
    <div className="space-y-0.5">
      <div className="text-base text-ink-800 dark:text-ink-100">{verdict}</div>
      {[fit.scope, fit.restriction, fit.note].filter(Boolean).map((line, i) => (
        <div key={i} className="text-sm text-ink-700 dark:text-ink-200 break-words">
          {line}
        </div>
      ))}
    </div>
  );
}

function Source({ finding }: { finding: FindingRow }) {
  const host = sourceHost(finding.source_url);
  return (
    <div className="text-xs text-ink-500 dark:text-ink-400 space-y-1">
      {finding.evidence && (
        <blockquote className="border-l-2 border-ink-200 dark:border-ink-700 pl-2 italic break-words">
          {finding.evidence}
        </blockquote>
      )}
      <div>
        Source: {SOURCE_LABEL[finding.source_kind]}
        {host && finding.source_url && (
          <>
            {' - '}
            <a
              href={finding.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-accent"
            >
              {host}
            </a>
          </>
        )}
      </div>
    </div>
  );
}

function EditForm({
  finding,
  busy,
  onCancel,
  onSave,
}: {
  finding: FindingRow;
  busy: boolean;
  onCancel: () => void;
  onSave: (value: string | ContactPatch) => void;
}) {
  const scalar = isScalarField(finding.field);
  const [text, setText] = useState(scalar ? scalarValue(finding.proposed_value) : '');
  const [person, setPerson] = useState<ContactPatch>(() =>
    contactPatch(contactValue(finding.proposed_value), finding.source_url),
  );

  function setPersonField(key: keyof ContactPatch, value: string) {
    setPerson((p) => ({ ...p, [key]: value || null }));
  }

  const id = `suggest-${finding.id}`;
  const canSave = scalar
    ? text.trim().length > 0
    : [person.first_name, person.last_name, person.email, person.phone].some((x) => x && x.trim());

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSave(scalar ? text : person);
      }}
    >
      {scalar ? (
        <div>
          <label className="label" htmlFor={id}>{FIELD_LABEL[finding.field]}</label>
          <input
            id={id}
            className="field"
            type={finding.field === 'website' ? 'url' : 'tel'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor={`${id}-first`}>First name</label>
              <input
                id={`${id}-first`}
                className="field"
                value={person.first_name ?? ''}
                onChange={(e) => setPersonField('first_name', e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor={`${id}-last`}>Last name</label>
              <input
                id={`${id}-last`}
                className="field"
                value={person.last_name ?? ''}
                onChange={(e) => setPersonField('last_name', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-email`}>Email</label>
            <input
              id={`${id}-email`}
              className="field"
              type="email"
              value={person.email ?? ''}
              onChange={(e) => setPersonField('email', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor={`${id}-phone`}>Direct phone</label>
            <input
              id={`${id}-phone`}
              className="field"
              type="tel"
              value={person.phone ?? ''}
              onChange={(e) => setPersonField('phone', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor={`${id}-note`}>Note</label>
            <textarea
              id={`${id}-note`}
              className="field h-20"
              value={person.note ?? ''}
              onChange={(e) => setPersonField('note', e.target.value)}
            />
          </div>
        </>
      )}
      <Source finding={finding} />
      <div className="flex gap-2 pt-1">
        <button type="submit" className="btn-primary flex-1 py-2 text-sm" disabled={busy || !canSave}>
          {busy ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
