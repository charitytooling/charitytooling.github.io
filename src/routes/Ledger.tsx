import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { useWindowVirtualizer, type VirtualItem } from '@tanstack/react-virtual';
import { useActiveCharity } from '@/state/activeCharity';
import {
  displayName,
  primaryContact,
  useCustomers,
  useDeleteCustomer,
  type CustomerRow,
} from '@/state/customers';
import { useIsSuperAdmin } from '@/state/profile';
import {
  useArchiveNotes,
  useOpenFollowUpsByCustomer,
  type ArchiveNote,
} from '@/state/notes';
import { useLongPress } from '@/lib/useLongPress';
import { compactMoney } from '@/lib/format';
import { assetRevenueTier } from '@/lib/bmfLookups';
import { Modal } from '@/components/Modal';
import { FitPill } from '@/components/FitField';
import { hasFitColumns } from '@/lib/fit';
import { useAuth } from '@/auth/AuthProvider';
import { useTeammates } from '@/state/relationships';
import { useApproachSignals, useApproachesTable, useCharityApproaches } from '@/state/approaches';
import {
  approachView,
  ledgerLockLine,
  matchesLockFilter,
  normEin,
  type Approach,
  type ApproachView,
} from '@/lib/approaches';
import {
  DEFAULT_SORT,
  NO_FILTERS,
  activeFilterChips,
  filterLedgerRows,
  isLedgerSort,
  sortLedgerRows,
  stateCounts,
  toLedgerRows,
  type FilterChip,
  type LedgerFilters,
  type LedgerSort,
} from '@/lib/ledgerView';
import { toYmd } from '@/lib/relationships';
import { AddCustomerModal } from './ledger/AddCustomerModal';
import { CsvImportModal } from './ledger/CsvImportModal';
import { ActiveFilterChips, FilterPanel } from './ledger/FilterPanel';
import { SortMenu } from './ledger/SortMenu';
import { scrollAppToTop, useScrollToTopAfterDraw } from '@/lib/scrollToTop';

const NO_APPROACHES: Approach[] = [];

// Row heights as last measured, kept while the Ledger is off screen. A rep who
// opens a sponsor and comes back lands on the same row. Without these, every
// row above is guessed at one height and the list comes back a few rows off.
let keptRowHeights: VirtualItem[] = [];

// How far down the page the Ledger was, for each entry in the browser's
// history (the router gives every entry a key), kept the same way. On Back the
// list starts there itself, before it is first painted. Left to itself, iPhone
// Safari drew the Ledger at its top and only jumped to the place about half a
// second later. The browser's own putting-back still follows and lands on the
// same spot, so where nothing is kept (after a reload) Back is as it was.
const keptScroll = new Map<string, number>();

// The list as the rep left it, kept the same way and for the same reason: the
// search, the filters and the archived view, for each charity, while the app
// stays open. A rep who filters to forty sponsors, opens one and comes back is
// on the same forty and the same row. Before this the filters were gone on
// the way back and the row under the old scroll was another sponsor. It is
// not kept past a reload: a list that opens filtered a day later reads as
// sponsors gone missing.
type KeptView = {
  search: string;
  filters: LedgerFilters;
  showArchived: boolean;
  showFilters: boolean;
};
const keptViews = new Map<string, KeptView>();

// The sort is remembered per device, like the theme and the Calendar's Mine
// or Everyone: a rep who works the list by revenue wants it that way tomorrow,
// and the Sort button always says which sort is on.
const SORT_KEY = 'ct.ledger.sort';

function readSort(): LedgerSort {
  try {
    const kept = localStorage.getItem(SORT_KEY);
    return isLedgerSort(kept) ? kept : DEFAULT_SORT;
  } catch {
    return DEFAULT_SORT;
  }
}

// One list for each charity. Changing charity in the top bar starts the page
// afresh, so one charity's tags and filters are never left on another's list.
export function LedgerPage() {
  const { activeCharityId } = useActiveCharity();
  return <LedgerList key={activeCharityId ?? 'none'} activeCharityId={activeCharityId} />;
}

function LedgerList({ activeCharityId }: { activeCharityId: string | null }) {
  const kept = activeCharityId ? keptViews.get(activeCharityId) : undefined;
  const [search, setSearch] = useState(kept?.search ?? '');
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showArchived, setShowArchived] = useState(kept?.showArchived ?? false);
  const [showFilters, setShowFilters] = useState(kept?.showFilters ?? false);
  const toTopAfterDraw = useScrollToTopAfterDraw();
  const [filters, setFilters] = useState<LedgerFilters>(kept?.filters ?? NO_FILTERS);
  const [sort, setSortState] = useState<LedgerSort>(readSort);
  useEffect(() => {
    if (!activeCharityId) return;
    keptViews.set(activeCharityId, { search, filters, showArchived, showFilters });
  }, [activeCharityId, search, filters, showArchived, showFilters]);

  function setSort(next: LedgerSort) {
    setSortState(next);
    toTopAfterDraw();
    try {
      localStorage.setItem(SORT_KEY, next);
    } catch {
      // Private browsing: the choice lasts for this visit only.
    }
  }
  const isSuper = useIsSuperAdmin();
  const [pendingDelete, setPendingDelete] = useState<CustomerRow | null>(null);
  // useMutation regenerates the closure on each render, so passing the pending
  // id (or an empty sentinel when nothing is queued) keeps the hook order
  // stable while still targeting the right customer when fired.
  const del = useDeleteCustomer(pendingDelete?.id ?? '');
  const { data: customers, isLoading } = useCustomers(activeCharityId, {
    includeArchived: showArchived,
  });
  const { data: followUpDue } = useOpenFollowUpsByCustomer(activeCharityId);

  // Card #6: who is approaching each sponsor, once the database can say.
  const { user } = useAuth();
  const myId = user?.id ?? null;
  const hasApproaches = useApproachesTable();
  const { data: approaches } = useCharityApproaches(activeCharityId, hasApproaches);
  const { data: signals } = useApproachSignals(activeCharityId, hasApproaches);
  const teammates = useTeammates(hasApproaches ? activeCharityId : null).data ?? [];
  const approachesByCustomer = useMemo(() => {
    const m = new Map<string, Approach[]>();
    for (const a of approaches ?? []) {
      const list = m.get(a.customer_id);
      if (list) list.push(a);
      else m.set(a.customer_id, [a]);
    }
    return m;
  }, [approaches]);
  const viewFor = useMemo(() => {
    return (c: CustomerRow): ApproachView =>
      approachView(
        approachesByCustomer.get(c.id) ?? NO_APPROACHES,
        signals?.get(normEin(c.ein) ?? '') ?? null,
        myId,
      );
  }, [approachesByCustomer, signals, myId]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await del.mutateAsync();
      setPendingDelete(null);
    } catch {
      // Surface the error in-modal via del.error; keep the modal open so the
      // user can retry or cancel.
    }
  }

  function closeDeleteModal() {
    if (del.isPending) return;
    setPendingDelete(null);
    del.reset();
  }

  // The sponsors this view is about. "Viewing archived" is an archived-only
  // view, not active and archived, and the count line counts against it.
  const inView = useMemo(() => {
    const all = customers ?? [];
    return showArchived ? all.filter((c) => c.archived_at != null) : all;
  }, [customers, showArchived]);

  // Filter options are built from the loaded set, so only the tags and states
  // actually present are offered.
  const tagOptions = useMemo(() => {
    const s = new Set<string>();
    for (const c of inView) for (const t of c.tags ?? []) s.add(t);
    // A tag that is filtered on keeps its chip, so it can always be taken off.
    for (const t of filters.tags) s.add(t);
    return [...s].sort();
  }, [inView, filters.tags]);
  const stateOptions = useMemo(() => stateCounts(inView), [inView]);

  // The Fit filter is offered once the records can hold a fit (the
  // customer_fit migration).
  const canFilterFit = !!customers?.length && hasFitColumns(customers[0]);

  const chips = useMemo(() => activeFilterChips(filters, { hasApproaches }), [filters, hasApproaches]);
  const activeFilterCount = chips.length;

  // What the filters, the search and the sort read from each sponsor, worked
  // out once for the loaded list and not on every keystroke.
  const rows = useMemo(() => toLedgerRows(inView), [inView]);

  const filteredRows = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return filterLedgerRows(rows, {
      filters,
      search,
      followUpDue,
      matchesLock: hasApproaches ? (c, lock) => matchesLockFilter(viewFor(c), lock) : null,
      nowMs: Date.now(),
      startOfTodayMs: startOfToday.getTime(),
    });
  }, [rows, search, filters, followUpDue, hasApproaches, viewFor]);

  const filtered = useMemo(
    () => sortLedgerRows(filteredRows, sort, followUpDue).map((r) => r.customer),
    [filteredRows, sort, followUpDue],
  );

  // A filter changed from the panel leaves the page where it is: on a phone
  // the panel is taller than the screen, and going to the top would pull it
  // out from under the finger. Taking a chip off beside the count goes to the
  // top, where the new list starts.
  function changeFilters(update: (f: LedgerFilters) => LedgerFilters) {
    setFilters(update);
  }
  function removeChip(chip: FilterChip) {
    setFilters(chip.remove);
    toTopAfterDraw();
  }
  function clearFilters() {
    setFilters(NO_FILTERS);
    if (!showFilters) toTopAfterDraw();
  }

  // Archived customers carry an "archive note" — the comment left when they were
  // archived. Fetch those for the archived view so each row can show it below.
  const archived = useMemo(
    () => (showArchived ? inView.map((c) => ({ id: c.id, archived_at: c.archived_at })) : []),
    [inView, showArchived],
  );
  const { data: archiveNotes } = useArchiveNotes(activeCharityId, archived);

  const todayYmd = toYmd(new Date());
  // Only the rows near the screen are drawn, and they are placed against the
  // page's own scroll, because the page is what moves: the shell (Layout.tsx)
  // grows with its content, so neither <main> nor the box below ever scrolls.
  // Until card #18 the rows were placed against that box. It is as tall as the
  // whole list, so every row counted as on screen and the whole ledger was
  // drawn. Search.tsx does the same.
  const listRef = useRef<HTMLDivElement>(null);
  const [listTop, setListTop] = useState(0);
  // Where the list starts on the page. The filters above it open and close,
  // so it is read again after every draw.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
    setListTop((was) => (was === top ? was : top));
  });
  // A row's height is remembered under the sponsor's id, not its place in the
  // list, so it still holds after a search or a filter moves the row. The list
  // can ask about a row that a filter has just taken away, hence the fallback.
  const rowKey = useCallback((i: number) => filtered[i]?.id ?? i, [filtered]);
  // Back or Forward into the Ledger: where this entry of the history was left
  // (keptScroll, above). Only when the rows are here on the very first draw,
  // which they are while the app stays open: the list is given the place to
  // start from, and a list that started empty would be sent to a place its
  // short page does not have. Worked out once, for the first draw.
  const entryKey = useLocation().key;
  // Back and Forward alone. An address typed over the page's own (a new entry
  // in the history, with the app still open) reaches here looking the same: the
  // router calls it a POP and gives it the key "default", which is also the
  // key of the entry the app was first opened on, so it took that entry's kept
  // place and the Ledger opened partway down. The router numbers every entry
  // it has seen (`idx` in the entry's state); a typed address has no state.
  const seenEntry = (window.history.state as { idx?: number } | null)?.idx != null;
  const reachedByPop = useNavigationType() === 'POP';
  const cameBack = reachedByPop && seenEntry;
  // And a typed address opens the Ledger at its top. The page does not load
  // again for it, so without this the Ledger stood wherever the last page had
  // been left: 584 down, from a sponsor's page scrolled that far. Worked out
  // once, as the place to start from is.
  const [byAddress] = useState(() => reachedByPop && !seenEntry);
  useLayoutEffect(() => {
    if (byAddress) scrollAppToTop();
  }, [byAddress]);
  // The list itself must be told so too. Given no place to start from, it
  // reads the page's scroll as it is first drawn, which is still the scroll of
  // the page being left, and puts that back as it attaches, after the send to
  // the top above: so the Ledger by a typed address stood 574 down, from a
  // sponsor's page scrolled that far (seen on an iPhone on 2026-12-11, after
  // pull request 248). Given 0 it starts at the top and moves the page there.
  // The same goes for the Ledger opened by a link (the tab bar, from a
  // sponsor's page scrolled down): the shell sends the page to its top, and
  // the list, still holding the old figure, was seen to put it back a moment
  // later at computer width. So every way in but Back and Forward starts at 0.
  // Back, Forward and a reload: the kept place if there is one, else wherever
  // the browser has put the page.
  const [startAt] = useState<number | undefined>(() =>
    cameBack ? (filtered.length > 0 ? keptScroll.get(entryKey) : undefined) : 0,
  );
  const rowVirtualizer = useWindowVirtualizer({
    count: filtered.length,
    estimateSize: () => 72,
    overscan: 6,
    scrollMargin: listTop,
    getItemKey: rowKey,
    initialMeasurementsCache: keptRowHeights,
    // Given a place, the list draws the rows that belong there and moves the
    // page to it as it first attaches, before the first paint. Given none, it
    // starts from wherever the page is, as it always did.
    ...(startAt === undefined ? {} : { initialOffset: startAt }),
  });
  // If the page could not go that far (the list is shorter than it was), the
  // list would go on drawing rows for a place the page is not at until the
  // next scroll. A scroll event makes it read the page's real place.
  useEffect(() => {
    if (startAt === undefined) return;
    const frame = requestAnimationFrame(() => {
      if (Math.abs(window.scrollY - startAt) > 1) window.dispatchEvent(new Event('scroll'));
    });
    return () => cancelAnimationFrame(frame);
  }, [startAt]);
  // Keep the place as the page moves. Only while there are rows: a list drawn
  // before its charity is known is empty and at the top, and must not wipe
  // what is kept. A layout effect, so it stops listening the moment the
  // Ledger goes: the page shrinking under the next screen is not the Ledger
  // being scrolled.
  const hasRows = filtered.length > 0;
  useLayoutEffect(() => {
    if (!hasRows) return;
    const keep = () => keptScroll.set(entryKey, window.scrollY);
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, [entryKey, hasRows]);
  useEffect(
    () => () => {
      // An empty list has no heights to keep, and must not wipe the ones kept:
      // a list drawn before its charity is known is empty, and is thrown away
      // for the charity's own (the key on LedgerList) a moment later.
      const heights = rowVirtualizer.takeSnapshot();
      if (heights.length > 0) keptRowHeights = heights;
    },
    [rowVirtualizer],
  );

  return (
    <div className="flex flex-col h-full">
      {/* The search box and its controls stay under the top bar while the list
          scrolls, but not while the filters are open, so that panel can always
          be scrolled to its end. Whatever changes the list from here (typing,
          the sort, opening the filters, taking a filter's chip off, the
          archived view) goes back to the top first, where the new list
          starts. Search.tsx does the same. The header is placed either way
          (sticky or relative), so it and the Sort menu that drops out of it
          stay above the rows. */}
      <div
        data-sticky-header
        className={[
          showFilters ? 'relative' : 'sticky-under-top-bar',
          'z-10 bg-ink-50/90 dark:bg-ink-950/90 backdrop-blur px-4 pt-4 pb-2 border-b border-ink-100 dark:border-ink-800',
        ].join(' ')}
      >
        <h1 className="mx-auto mb-2 max-w-3xl text-lg font-semibold">Saved Sponsors</h1>
        <div className="mx-auto max-w-3xl flex items-center gap-2">
          <input
            type="search"
            aria-label="Search saved sponsors"
            inputMode="search"
            placeholder="Search by name, email, phone..."
            className="field min-w-0 flex-1"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              toTopAfterDraw();
            }}
          />
          <button
            type="button"
            onClick={() => {
              if (!showFilters) toTopAfterDraw();
              setShowFilters(!showFilters);
            }}
            disabled={!activeCharityId}
            aria-expanded={showFilters}
            className={[
              'btn shrink-0 px-3 py-3 text-sm',
              activeFilterCount > 0 || showFilters
                ? 'bg-accent/10 text-accent'
                : 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
            ].join(' ')}
          >
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
          <SortMenu value={sort} onChange={setSort} disabled={!activeCharityId} />
        </div>
        {showFilters && (
          <FilterPanel
            filters={filters}
            onChange={changeFilters}
            tagOptions={tagOptions}
            states={stateOptions}
            canFilterFit={canFilterFit}
            hasApproaches={hasApproaches}
            activeCount={activeFilterCount}
            shownCount={filtered.length}
            onClear={clearFilters}
            onDone={() => {
              toTopAfterDraw();
              setShowFilters(false);
            }}
          />
        )}
        <div className="mx-auto max-w-3xl flex items-center justify-between mt-2 text-xs text-ink-500 dark:text-ink-400">
          <span>
            {isLoading
              ? 'Loading...'
              : `${filtered.length.toLocaleString()} of ${inView.length.toLocaleString()}`}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowArchived((v) => !v);
                toTopAfterDraw();
              }}
              disabled={!activeCharityId}
              aria-pressed={showArchived}
              className={[
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                showArchived
                  ? 'bg-accent text-white shadow-sm'
                  : 'border border-ink-300 text-ink-700 hover:bg-ink-100 dark:border-ink-600 dark:text-ink-200 dark:hover:bg-ink-800',
                !activeCharityId ? 'cursor-not-allowed opacity-50' : '',
              ].join(' ')}
            >
              <ArchiveIcon className="h-3.5 w-3.5" />
              {showArchived ? `Viewing archived (${archived.length})` : 'Show archived'}
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="text-accent hover:underline"
              disabled={!activeCharityId}
            >
              Import CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="text-accent hover:underline"
              disabled={!activeCharityId}
            >
              + Add
            </button>
          </div>
        </div>
        {!showFilters && (
          <ActiveFilterChips chips={chips} onRemove={removeChip} onClear={clearFilters} />
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-2">
        {!activeCharityId ? (
          <div className="mx-auto max-w-3xl text-ink-500 dark:text-ink-400 text-sm mt-6">
            Pick or create a charity from the top bar to view its saved sponsors.
          </div>
        ) : filtered.length === 0 && !isLoading ? (
          <div className="mx-auto max-w-3xl text-ink-500 dark:text-ink-400 text-sm mt-6">
            No sponsors match. Try a different search, or use the Add / Import buttons above.
            {activeFilterCount > 0 && (
              <>
                {' '}
                <button type="button" className="font-medium text-accent" onClick={clearFilters}>
                  Clear all filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div
            ref={listRef}
            className="mx-auto max-w-3xl relative"
            style={{ height: rowVirtualizer.getTotalSize() }}
          >
            {rowVirtualizer.getVirtualItems().map((vi) => {
              const c = filtered[vi.index];
              return (
                <div
                  key={c.id}
                  data-index={vi.index}
                  ref={rowVirtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    // A row's start is counted from the top of the page.
                    transform: `translateY(${vi.start - listTop}px)`,
                  }}
                >
                  <CustomerRowItem
                    customer={c}
                    archiveNote={archiveNotes?.get(c.id)}
                    followUpDueMs={followUpDue?.get(c.id)}
                    lock={
                      hasApproaches && c.archived_at == null
                        ? ledgerLockLine(
                            viewFor(c),
                            approachesByCustomer.get(c.id) ?? NO_APPROACHES,
                            myId,
                            teammates,
                            todayYmd,
                          )
                        : null
                    }
                    archivedView={showArchived}
                    canDelete={isSuper}
                    isDeleting={del.isPending && pendingDelete?.id === c.id}
                    onRequestDelete={setPendingDelete}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showAdd && activeCharityId && (
        <AddCustomerModal charityId={activeCharityId} onClose={() => setShowAdd(false)} />
      )}
      {showImport && activeCharityId && (
        <CsvImportModal charityId={activeCharityId} onClose={() => setShowImport(false)} />
      )}
      {pendingDelete && (
        <Modal title="Permanently delete sponsor" onClose={closeDeleteModal}>
          <div className="space-y-3">
            <p className="text-sm text-ink-700 dark:text-ink-200">
              Permanently delete{' '}
              <span className="font-semibold">{displayName(pendingDelete)}</span>? This cannot be
              undone. All notes, follow-ups, and donations for this sponsor will also be deleted.
            </p>
            {del.error && (
              <p className="text-red-600 text-sm">{(del.error as Error).message}</p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                className="btn-ghost flex-1"
                onClick={closeDeleteModal}
                disabled={del.isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn flex-1 bg-red-600 text-white hover:bg-red-700 disabled:bg-ink-200 disabled:text-ink-500 disabled:cursor-not-allowed dark:disabled:bg-ink-800"
                onClick={() => void confirmDelete()}
                disabled={del.isPending}
              >
                {del.isPending ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CustomerRowItem({
  customer,
  archiveNote,
  followUpDueMs,
  lock,
  archivedView,
  canDelete,
  isDeleting,
  onRequestDelete,
}: {
  customer: CustomerRow;
  archiveNote?: ArchiveNote;
  followUpDueMs?: number;
  // Who is approaching the sponsor (card #6). Null when there is nothing to
  // say: nobody ever has.
  lock: ReturnType<typeof ledgerLockLine>;
  archivedView?: boolean;
  canDelete: boolean;
  isDeleting: boolean;
  onRequestDelete: (customer: CustomerRow) => void;
}) {
  const isArchived = customer.archived_at != null;
  const primary = primaryContact(customer);
  const tier = assetRevenueTier(customer.filing_revenue, customer.filing_assets);
  const due = followUpDueMs != null ? dueInfo(followUpDueMs) : null;

  const longPress = useLongPress({
    enabled: canDelete && !isDeleting,
    onLongPress: () => onRequestDelete(customer),
  });

  return (
    <div
      className={[
        'border-b border-ink-100 dark:border-ink-800',
        isDeleting ? 'opacity-40 pointer-events-none' : '',
      ].join(' ')}
    >
      <div
        {...longPress}
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
        className={[
          'flex items-center justify-between gap-3 py-3',
          isArchived && !archivedView ? 'opacity-60' : '',
        ].join(' ')}
      >
        <Link
          to={`/contact/${customer.id}`}
          className="min-w-0 flex-1 active:bg-ink-100/60 dark:active:bg-ink-800/60 -my-3 py-3"
        >
          {/* A long name wraps onto a second line and is not cut short: two
              sponsors can share their first thirty letters. The list measures
              each row, so a taller one pushes the rest down. The pills follow
              the last word, so the name has the whole width to itself. */}
          <div className="min-w-0 break-words">
            <span className="font-medium">{displayName(customer)}</span>
            {customer.fit && (
              <>
                {' '}
                <span className="ml-1 inline-block align-middle">
                  <FitPill fit={customer.fit} />
                </span>
              </>
            )}
            {isArchived && !archivedView && (
              <>
                {' '}
                <span className="ml-1 inline-block align-middle text-[10px] uppercase tracking-wide bg-ink-100 dark:bg-ink-800 text-ink-500 dark:text-ink-400 px-2 py-0.5 rounded-full">
                  Archived
                </span>
              </>
            )}
          </div>
          <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
            {[primary?.email, primary?.phone].filter(Boolean).join(' - ')}
          </div>
          {lock && (
            <div className="mt-1 flex items-center gap-1.5 min-w-0 text-[11px]">
              <span className={`shrink-0 rounded-full px-2 py-0.5 font-semibold ${LOCK_TONE[lock.tone]}`}>
                {lock.chip}
              </span>
              <span className="truncate text-ink-500 dark:text-ink-400">{lock.text}</span>
            </div>
          )}
        </Link>
        <div className="shrink-0 text-right leading-tight">
          <div className="text-sm font-semibold tabular-nums">
            {customer.filing_revenue != null ? compactMoney(customer.filing_revenue) : '—'}
          </div>
          {tier && <div className={`text-[10px] font-medium ${tier.textClass}`}>{tier.caption}</div>}
          {due ? (
            <div className={`text-[11px] font-medium ${due.cls}`}>{due.label}</div>
          ) : (
            <div className="text-[11px] text-ink-400 dark:text-ink-500">
              {lastContactLabel(customer.last_contacted_at)}
            </div>
          )}
        </div>
      </div>
      {isArchived && archiveNote && (
        <div className="mb-3 rounded-md bg-ink-100/70 px-2.5 py-1.5 text-xs text-ink-600 dark:bg-ink-800/50 dark:text-ink-300">
          <span className="font-medium text-ink-500 dark:text-ink-400">
            Archive note
            {archiveNote.authorEmail ? ` · ${archiveNote.authorEmail.split('@')[0]}` : ''}:
          </span>{' '}
          <span className="whitespace-pre-wrap break-words">{archiveNote.body}</span>
        </div>
      )}
    </div>
  );
}

const LOCK_TONE: Record<NonNullable<ReturnType<typeof ledgerLockLine>>['tone'], string> = {
  mine: 'bg-accent text-white',
  held: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  open: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  blocked: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  quiet: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
};

function ArchiveIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

// Relative "last contacted" label, e.g. "Never" / "Today" / "5d ago" / "3w ago".
function lastContactLabel(iso: string | null): string {
  if (!iso) return 'Never';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (d <= 0) return 'Today';
  if (d < 7) return `${d}d ago`;
  if (d < 31) return `${Math.floor(d / 7)}w ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
}

// Earliest open follow-up due, colored by urgency.
function dueInfo(dueMs: number): { label: string; cls: string } {
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const days = Math.round((dueMs - startToday.getTime()) / 86_400_000);
  if (days < 0) return { label: 'Overdue', cls: 'text-red-600 dark:text-red-400' };
  if (days === 0) return { label: 'Due today', cls: 'text-amber-600 dark:text-amber-400' };
  if (days < 7) return { label: `Due ${days}d`, cls: 'text-amber-600 dark:text-amber-400' };
  if (days < 31) return { label: `Due ${Math.floor(days / 7)}w`, cls: 'text-accent' };
  return { label: `Due ${Math.floor(days / 30)}mo`, cls: 'text-ink-500 dark:text-ink-400' };
}
