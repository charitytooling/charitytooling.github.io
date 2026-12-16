import { useState } from 'react';
import { FIT_LABEL, FIT_OPTIONS, fitDetail, hasFitColumns, type Fit } from '@/lib/fit';
import {
  FIELD_LABEL,
  FIT_FROM_SUGGESTION,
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

// For a fit suggestion, `edit` carries the rep's own verdict (a Fit) after
// they disagreed with the suggested one.
export type Decide =
  | { decision: 'accept' }
  | { decision: 'edit'; value: string | ContactPatch }
  | { decision: 'reject' };

// The fit already on the record, or null while the record has no fit columns
// (the customer_fit migration is not applied yet).
export type CurrentFit = Pick<CustomerRow, 'fit' | 'fit_scope' | 'fit_note'> | null;

export function SuggestedPanel({
  customer,
  onApplied,
}: {
  customer: CustomerRow;
  // Called after a website, phone or fit suggestion is saved, so the Update
  // form can drop any stale draft it holds for that part of the record.
  onApplied?: (field: ScalarField | 'fit') => void;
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
      if (d.decision !== 'reject' && (isScalarField(finding.field) || finding.field === 'fit')) {
        onApplied?.(finding.field);
      }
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
      currentFit={
        hasFitColumns(customer)
          ? { fit: customer.fit, fit_scope: customer.fit_scope, fit_note: customer.fit_note }
          : null
      }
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
  currentFit,
  busyId,
  error,
  onDecide,
}: {
  findings: FindingRow[];
  current: Record<ScalarField, string | null>;
  currentFit: CurrentFit;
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
            currentFit={currentFit}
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
  currentFit,
  busy,
  disabled,
  onDecide,
}: {
  finding: FindingRow;
  currentValue: string | null;
  currentFit: CurrentFit;
  busy: boolean;
  disabled: boolean;
  onDecide: (d: Decide) => void;
}) {
  const [editing, setEditing] = useState(false);
  // Fit only: the rep disagreed and is being asked what the verdict is.
  const [asking, setAsking] = useState(false);
  const isFit = finding.field === 'fit';
  // The record can hold a fit once the customer_fit migration is applied.
  const savesFit = isFit && currentFit != null;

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
      ) : asking ? (
        <>
          <FindingValue finding={finding} currentValue={currentValue} currentFit={currentFit} />
          <FitAsk
            suggested={FIT_FROM_SUGGESTION[fitValue(finding.proposed_value).suggestion]}
            busy={busy}
            disabled={disabled}
            onPick={(fit) => onDecide({ decision: 'edit', value: fit })}
            onSkip={() => onDecide({ decision: 'reject' })}
            onBack={() => setAsking(false)}
          />
        </>
      ) : (
        <>
          <FindingValue finding={finding} currentValue={currentValue} currentFit={currentFit} />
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
              onClick={() => (savesFit ? setAsking(true) : onDecide({ decision: 'reject' }))}
            >
              {isFit ? 'Disagree' : 'Reject'}
            </button>
          </div>
          {isFit && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              {savesFit
                ? 'Agreeing saves this to the record as its fit. Archiving stays your call.'
                : 'This only records whether you agree. Archiving stays your call.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// Shown after Disagree on a fit suggestion: the rep says what the verdict is
// instead. The opposite of the suggestion is offered first; "unsure" has no
// opposite, so neither choice is singled out. Skip saves nothing to the
// record.
function FitAsk({
  suggested,
  busy,
  disabled,
  onPick,
  onSkip,
  onBack,
}: {
  suggested: Fit;
  busy: boolean;
  disabled: boolean;
  onPick: (fit: Fit) => void;
  onSkip: () => void;
  onBack: () => void;
}) {
  const opposite: Fit | null = suggested === 'fit' ? 'not_fit' : suggested === 'not_fit' ? 'fit' : null;
  const others = FIT_OPTIONS.filter((f) => f !== suggested).sort(
    (a, b) => Number(b === opposite) - Number(a === opposite),
  );
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink-800 dark:text-ink-100">
        {busy ? 'Saving...' : 'What is it, then?'}
      </p>
      <div className="flex gap-2">
        {others.map((f) => (
          <button
            key={f}
            type="button"
            className={`${f === opposite ? 'btn-primary' : 'btn-ghost'} flex-1 py-2 text-sm`}
            disabled={disabled}
            onClick={() => onPick(f)}
          >
            {FIT_LABEL[f]}
          </button>
        ))}
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" disabled={disabled} onClick={onSkip}>
          Skip
        </button>
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Your pick is saved to the record as its fit. Skip saves nothing. Archiving stays your call.{' '}
        <button type="button" className="underline hover:text-accent" disabled={disabled} onClick={onBack}>
          Back
        </button>
      </p>
    </div>
  );
}

function FindingValue({
  finding,
  currentValue,
  currentFit,
}: {
  finding: FindingRow;
  currentValue: string | null;
  currentFit: CurrentFit;
}) {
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
  const onRecord = currentFit?.fit
    ? [FIT_LABEL[currentFit.fit], fitDetail(currentFit)].filter(Boolean).join(' · ')
    : null;
  return (
    <div className="space-y-0.5">
      <div className="text-base text-ink-800 dark:text-ink-100">{verdict}</div>
      {[fit.scope, fit.restriction, fit.note].filter(Boolean).map((line, i) => (
        <div key={i} className="text-sm text-ink-700 dark:text-ink-200 break-words">
          {line}
        </div>
      ))}
      {onRecord && (
        <div className="text-xs text-ink-500 dark:text-ink-400 break-words">
          On the record now: {onRecord}
        </div>
      )}
    </div>
  );
}

function Source({ finding }: { finding: FindingRow }) {
  const host = sourceHost(finding.source_url);
  return (
    <div className="text-xs text-ink-500 dark:text-ink-400 space-y-1">
      {(finding.model === 'research-agent' || finding.model === 'staff-page-reader') &&
        <p className="font-medium text-accent dark:text-blue-300">
          {finding.model === 'research-agent' ? 'Agent suggestion' : 'Staff page suggestion'}
          {finding.fetched_at && ' · ' + new Date(finding.fetched_at).toLocaleDateString()}
        </p>}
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
