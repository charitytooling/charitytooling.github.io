import type { ReactNode } from 'react';
import {
  CONTACT_OPTIONS,
  FIT_FILTER_OPTIONS,
  FOLLOW_UP_OPTIONS,
  LOCK_OPTIONS,
  RATIO_OPTIONS,
  REACH_OPTIONS,
  type FilterChip,
  type LedgerFilters,
} from '@/lib/ledgerView';
import { RevenueRange } from './RevenueRange';

// How many states get a chip of their own. The rest are in the picker.
const STATE_CHIPS = 8;

// The Ledger's filters, opened by the Filters button. Every change redraws
// the list at once: there is nothing to apply.
export function FilterPanel({
  filters,
  onChange,
  tagOptions,
  states,
  canFilterFit,
  hasApproaches,
  activeCount,
  shownCount,
  onClear,
  onDone,
}: {
  filters: LedgerFilters;
  onChange: (update: (f: LedgerFilters) => LedgerFilters) => void;
  tagOptions: string[];
  // The states that have sponsors, most sponsors first.
  states: { state: string; count: number }[];
  canFilterFit: boolean;
  hasApproaches: boolean;
  activeCount: number;
  shownCount: number;
  onClear: () => void;
  onDone: () => void;
}) {
  function toggle<K extends 'tags' | 'states' | 'fit' | 'ratio'>(key: K, value: LedgerFilters[K][number]) {
    onChange((f) => {
      const list = f[key] as string[];
      const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
      return { ...f, [key]: next };
    });
  }

  return (
    <div className="mx-auto mt-2 max-w-3xl space-y-3 rounded-xl border border-ink-100 bg-white p-3 dark:border-ink-800 dark:bg-ink-900">
      {tagOptions.length > 0 && (
        <FilterGroup label="Tags">
          <div className="flex flex-wrap gap-1.5">
            {tagOptions.map((t) => (
              <Chip key={t} active={filters.tags.includes(t)} onClick={() => toggle('tags', t)}>
                {t}
              </Chip>
            ))}
          </div>
        </FilterGroup>
      )}

      {states.length > 0 && (
        <StatePicker states={states} chosen={filters.states} onToggle={(s) => toggle('states', s)} />
      )}

      <RevenueRange
        min={filters.revenueMin}
        max={filters.revenueMax}
        onChange={(min, max) => onChange((f) => ({ ...f, revenueMin: min, revenueMax: max }))}
      />

      <FilterGroup label="Assets to revenue">
        <div className="flex flex-wrap gap-1.5">
          {RATIO_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              active={filters.ratio.includes(o.value)}
              onClick={() => toggle('ratio', o.value)}
            >
              {o.label} <span className="opacity-60">{o.hint}</span>
            </Chip>
          ))}
        </div>
      </FilterGroup>

      {canFilterFit && (
        <FilterGroup label="Fit">
          <div className="flex flex-wrap gap-1.5">
            {FIT_FILTER_OPTIONS.map((o) => (
              <Chip key={o.value} active={filters.fit.includes(o.value)} onClick={() => toggle('fit', o.value)}>
                {o.label}
              </Chip>
            ))}
          </div>
        </FilterGroup>
      )}

      <FilterGroup label="Last contact">
        <Segmented
          options={CONTACT_OPTIONS}
          value={filters.contact}
          onChange={(v) => onChange((f) => ({ ...f, contact: v }))}
        />
      </FilterGroup>

      <FilterGroup label="Follow-up">
        <Segmented
          options={FOLLOW_UP_OPTIONS}
          value={filters.followUp}
          onChange={(v) => onChange((f) => ({ ...f, followUp: v }))}
        />
      </FilterGroup>

      <FilterGroup label="Phone and email">
        <Segmented
          options={REACH_OPTIONS}
          value={filters.reach}
          onChange={(v) => onChange((f) => ({ ...f, reach: v }))}
        />
      </FilterGroup>

      {hasApproaches && (
        <FilterGroup label="Account man">
          <Segmented
            options={LOCK_OPTIONS}
            value={filters.lock}
            onChange={(v) => onChange((f) => ({ ...f, lock: v }))}
          />
        </FilterGroup>
      )}

      {/* On a phone the panel is taller than the screen, so the way out is at
          its foot as well as on the Filters button above it. */}
      <div className="flex items-center justify-between gap-3 pt-1">
        {activeCount > 0 ? (
          <button type="button" className="text-xs font-medium text-accent" onClick={onClear}>
            Clear all filters
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
          onClick={onDone}
        >
          Show {shownCount.toLocaleString()}
        </button>
      </div>
    </div>
  );
}

// The filters that are on, each a chip that takes its filter off. Shown beside
// the count while the panel is closed. One row that slides sideways, so the
// header under the top bar never grows past one more line.
export function ActiveFilterChips({
  chips,
  onRemove,
  onClear,
}: {
  chips: FilterChip[];
  onRemove: (chip: FilterChip) => void;
  onClear: () => void;
}) {
  if (chips.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Filters that are on"
      className="no-scrollbar mx-auto mt-2 flex max-w-3xl items-center gap-1.5 overflow-x-auto"
    >
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onRemove(chip)}
          aria-label={`Remove filter: ${chip.label}`}
          title="Remove this filter"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/10 py-1 pl-2.5 pr-2 text-xs font-medium text-accent hover:bg-accent/20"
        >
          <span className="max-w-[14rem] truncate">{chip.label}</span>
          <svg
            className="h-3 w-3 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={onClear}
          className="shrink-0 px-1 text-xs font-medium text-ink-500 hover:text-accent dark:text-ink-400"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

// State, kept light: the states with the most sponsors each get a chip, one
// tap as before, and the rest are in a picker beside them. A state that is
// chosen always has a chip, wherever it came from.
function StatePicker({
  states,
  chosen,
  onToggle,
}: {
  states: { state: string; count: number }[];
  chosen: string[];
  onToggle: (state: string) => void;
}) {
  // A couple over the limit are simply shown: a picker holding two states
  // would be more work than the two chips.
  const all = states.length <= STATE_CHIPS + 2;
  const top = all ? states : states.slice(0, STATE_CHIPS);
  const topSet = new Set(top.map((s) => s.state));
  const counts = new Map(states.map((s) => [s.state, s.count]));
  // Chosen from the picker, or kept from another view of the list.
  const extra = chosen.filter((s) => !topSet.has(s));
  const rest = states
    .filter((s) => !topSet.has(s.state) && !chosen.includes(s.state))
    .sort((a, b) => a.state.localeCompare(b.state));

  return (
    <FilterGroup label={all ? 'State' : 'State, most sponsors first'}>
      <div className="flex flex-wrap items-center gap-1.5">
        {top.map((s) => (
          <Chip key={s.state} active={chosen.includes(s.state)} onClick={() => onToggle(s.state)}>
            {s.state} <span className="opacity-60">{s.count.toLocaleString()}</span>
          </Chip>
        ))}
        {extra.map((s) => (
          <Chip key={s} active onClick={() => onToggle(s)}>
            {s} <span className="opacity-60">{(counts.get(s) ?? 0).toLocaleString()}</span>
          </Chip>
        ))}
        {rest.length > 0 && (
          <select
            aria-label="More states"
            value=""
            onChange={(e) => {
              if (e.target.value) onToggle(e.target.value);
            }}
            className="rounded-full border-0 bg-ink-100 px-2.5 py-1.5 text-xs text-ink-700 dark:bg-ink-800 dark:text-ink-200"
          >
            <option value="">{rest.length} more…</option>
            {rest.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state} ({s.count.toLocaleString()})
              </option>
            ))}
          </select>
        )}
      </div>
    </FilterGroup>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-ink-500 dark:text-ink-400">{label}</div>
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={[
        'rounded-full px-2.5 py-1.5 text-xs',
        active
          ? 'bg-accent text-white'
          : 'bg-ink-100 text-ink-700 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-200 dark:hover:bg-ink-700',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: V }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={[
            'rounded-lg px-2.5 py-1.5 text-xs',
            value === o.value
              ? 'bg-accent text-white'
              : 'bg-ink-100 text-ink-700 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-200 dark:hover:bg-ink-700',
          ].join(' ')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
