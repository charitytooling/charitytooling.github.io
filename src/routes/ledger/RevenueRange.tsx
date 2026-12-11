import type { CSSProperties } from 'react';
import {
  REVENUE_LAST_PLACE,
  REVENUE_STOPS,
  revenueAtPlace,
  revenuePlace,
  revenueRangeWords,
  revenueStopWords,
} from '@/lib/ledgerView';

// A range of revenue with two handles.
//
// The handles are two of the browser's own sliders laid over one track
// (.range-2 in index.css), so a finger, a mouse and the arrow keys all work as
// they do on any slider, and a screen reader hears each handle's value in
// dollars. The scale is stepped (ledgerView.ts): each step is the next of
// 1, 2.5 and 5 in a power of ten. Each end of the track is "no limit".
export function RevenueRange({
  min,
  max,
  onChange,
}: {
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
}) {
  const lo = revenuePlace(min, 'min');
  const hi = Math.max(revenuePlace(max, 'max'), lo + 1);
  const on = min != null || max != null;

  // The handles never meet or cross: the range is always at least one step.
  function setLo(place: number) {
    onChange(revenueAtPlace(Math.min(place, hi - 1)), max);
  }
  function setHi(place: number) {
    onChange(min, revenueAtPlace(Math.max(place, lo + 1)));
  }

  const style = {
    '--lo': lo / REVENUE_LAST_PLACE,
    '--hi': hi / REVENUE_LAST_PLACE,
  } as CSSProperties;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <div className="text-xs font-medium text-ink-500 dark:text-ink-400">
          Revenue{' '}
          <span className={on ? 'font-semibold text-accent' : ''} aria-live="polite">
            {on ? revenueRangeWords(min, max) : 'any'}
          </span>
        </div>
        {on && (
          <button
            type="button"
            className="text-xs font-medium text-accent"
            onClick={() => onChange(null, null)}
          >
            Any revenue
          </button>
        )}
      </div>
      <div className="range-2" style={style}>
        <div className="range-2-track" aria-hidden="true" />
        <div className="range-2-fill" aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={REVENUE_LAST_PLACE}
          step={1}
          value={lo}
          onChange={(e) => setLo(Number(e.target.value))}
          aria-label="Lowest revenue"
          aria-valuetext={min == null ? 'No lowest' : revenueStopWords(min)}
        />
        <input
          type="range"
          min={0}
          max={REVENUE_LAST_PLACE}
          step={1}
          value={hi}
          onChange={(e) => setHi(Number(e.target.value))}
          aria-label="Highest revenue"
          aria-valuetext={max == null ? 'No highest' : revenueStopWords(max)}
        />
      </div>
      {/* Every third stop is a power of ten: $10k, $100k, $1m and so on. */}
      <div className="range-2-marks" aria-hidden="true">
        {REVENUE_STOPS.map((stop, i) =>
          i % 3 === 0 ? (
            <span key={stop} style={{ '--at': (i + 1) / REVENUE_LAST_PLACE } as CSSProperties}>
              {revenueStopWords(stop)}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
