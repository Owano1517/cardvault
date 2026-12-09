import { useEffect, useMemo, useState } from 'react';
import { useEntryState } from '../lib/entryState';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, LayoutGrid, List, Plus, ArrowUp, ArrowDown, PackageOpen, X, FileDown } from 'lucide-react';
import { useCards } from '../lib/store';
import { SPORTS, STATUSES, pnl } from '../lib/cards';
import { money, date, cardSubtitle, today } from '../lib/format';
import { downloadFile, toCsv } from '../lib/backup';
import { summarize } from '../lib/stats';
import { Delta, EmptyState, GradeBadge, PageHeader, Segmented, Select, StatusBadge, useTitle } from '../components/ui';
import CardArt from '../components/CardArt';

const SORTS = {
  recent: { label: 'Recently added', fn: (a, b) => b.buyDate.localeCompare(a.buyDate) },
  value: { label: 'Highest value', fn: (a, b) => pnl(b).value - pnl(a).value },
  gain: { label: 'Biggest gain', fn: (a, b) => pnl(b).diff - pnl(a).diff },
  loss: { label: 'Biggest loss', fn: (a, b) => pnl(a).diff - pnl(b).diff },
  roi: { label: 'Best ROI %', fn: (a, b) => pnl(b).pct - pnl(a).pct },
  player: { label: 'Player A–Z', fn: (a, b) => a.player.localeCompare(b.player) },
  year: { label: 'Year (newest)', fn: (a, b) => b.year.localeCompare(a.year) },
};

const COLS = [
  { key: 'player', label: 'Card' },
  { key: 'grade', label: 'Grade', cls: 'hidden md:table-cell' },
  { key: 'status', label: 'Status', cls: 'hidden sm:table-cell' },
  { key: 'buyDate', label: 'Bought', cls: 'hidden xl:table-cell', sort: (a, b) => a.buyDate.localeCompare(b.buyDate) },
  { key: 'cost', label: 'Cost', right: true, cls: 'hidden lg:table-cell', sort: (a, b) => a.buyPrice - b.buyPrice },
  { key: 'value', label: 'Value', right: true, sort: (a, b) => pnl(a).value - pnl(b).value },
  { key: 'pnl', label: 'P&L', right: true, sort: (a, b) => pnl(a).diff - pnl(b).diff },
];

const PAGE = 48;

function useParam(params, setParams, key, fallback) {
  const value = params.get(key) ?? fallback;
  const set = (v) => {
    const next = new URLSearchParams(params);
    if (v === fallback || v === '') next.delete(key); else next.set(key, v);
    setParams(next, { replace: true });
  };
  return [value, set];
}

function GridView({ cards }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
      {cards.map((c) => {
        const p = pnl(c);
        return (
          <Link key={c.id} to={`/card/${c.id}`} className="group rounded-2xl border border-transparent p-2.5 transition hover:border-line hover:bg-ink-850">
            <div className="px-1 pt-1 transition duration-300 group-hover:-translate-y-1"><CardArt uniform card={c} /></div>
            <div className="mt-3.5 px-1">
              <div className="flex items-center justify-between gap-2">
                <div className="truncate text-sm font-semibold">{c.player}</div>
                <StatusDot status={c.status} />
              </div>
              <div className="mt-0.5 truncate text-xs text-muted">{c.year} {c.set}</div>
              <div className="mt-0.5 truncate text-xs text-dim">{cardSubtitle(c)}</div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="num text-sm font-semibold">{money(p.value)}</span>
                <Delta percent={p.pct} />
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

const DOT = { Owned: 'bg-accent', Listed: 'bg-warn', Grading: 'bg-sky-300', Sold: 'bg-gain' };
function StatusDot({ status }) {
  return <span title={status} className={`size-2 shrink-0 rounded-full ${DOT[status]}`}><span className="sr-only">{status}</span></span>;
}

function TableView({ cards, sortKey, sortDir, onSort }) {
  const nav = useNavigate();
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {COLS.map((col) => (
                <th key={col.key} aria-sort={sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined} className={`px-4 py-3.5 font-medium first:pl-5 last:pr-5 ${col.right ? 'text-right' : 'text-left'} ${col.cls || ''}`}>
                  {col.sort ? (
                    <button onClick={() => onSort(col.key)} className={`inline-flex cursor-pointer items-center gap-1 label transition hover:text-muted ${sortKey === col.key ? '!text-fg' : ''}`}>
                      {col.label}
                      {sortKey === col.key && (sortDir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  ) : <span className="label">{col.label}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cards.map((c) => {
              const p = pnl(c);
              return (
                <tr key={c.id} onClick={() => nav(`/card/${c.id}`)} className="cursor-pointer border-b border-line/60 transition last:border-0 hover:bg-ink-800/70">
                  <td className="py-3 pl-5 pr-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-9 shrink-0"><CardArt card={c} /></div>
                      <div className="min-w-0">
                        <Link to={`/card/${c.id}`} onClick={(e) => e.stopPropagation()} className="block truncate font-medium hover:text-accent">{c.player}</Link>
                        <div className="max-w-[280px] truncate text-xs text-muted">{c.year} {c.set} · {cardSubtitle(c)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell"><GradeBadge condition={c.condition} /></td>
                  <td className="hidden px-4 py-3 sm:table-cell"><StatusBadge status={c.status} /></td>
                  <td className="num hidden px-4 py-3 text-muted xl:table-cell">{date(c.buyDate)}</td>
                  <td className="num hidden px-4 py-3 text-right text-muted lg:table-cell">{money(c.buyPrice)}</td>
                  <td className="num px-4 py-3 text-right font-medium">{money(p.value)}<div className="text-[11px] font-normal text-dim">{c.status === 'Sold' ? 'sold' : c.status === 'Listed' ? `ask ${money(c.askingPrice)}` : 'market'}</div></td>
                  <td className="py-3 pl-4 pr-5 text-right"><div className="flex flex-col items-end gap-0.5"><Delta value={p.diff} /><Delta percent={p.pct} /></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Collection() {
  const { cards } = useCards();
  useTitle('Collection');
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useParam(params, setParams, 'q', '');
  const [sport, setSport] = useParam(params, setParams, 'sport', 'All');
  const [status, setStatus] = useParam(params, setParams, 'status', 'All');
  const [grade, setGrade] = useParam(params, setParams, 'grade', 'All');
  const [sort, setSort] = useParam(params, setParams, 'sort', 'recent');
  const [view, setView] = useState(() => { try { return localStorage.getItem('cardvault.view') || 'grid'; } catch { return 'grid'; } });
  // Remembered per history entry, so opening a card and pressing Back keeps your place.
  const [colSort, setColSort] = useEntryState('colSort', null); // { key, dir } for table header sorting
  const [limit, setLimit] = useEntryState('limit', PAGE);
  // New search or filters start again from the first page (but coming Back doesn't).
  const filterKey = [q, sport, status, grade, sort].join('|');
  const [seenFilters, setSeenFilters] = useState(filterKey);
  if (seenFilters !== filterKey) { setSeenFilters(filterKey); setLimit(PAGE); }

  useEffect(() => { try { localStorage.setItem('cardvault.view', view); } catch { /* ignore */ } }, [view]);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    let list = cards.filter((c) => {
      if (sport !== 'All' && c.sport !== sport) return false;
      if (status !== 'All' && c.status !== status) return false;
      if (grade === 'Graded' && c.condition === 'Raw') return false;
      if (grade === 'Raw' && c.condition !== 'Raw') return false;
      if (grade === 'PSA 10' && c.condition !== 'PSA 10') return false;
      if (!terms.length) return true;
      const hay = `${c.player} ${c.year} ${c.set} ${c.parallel} ${c.cardNumber} ${c.condition} ${c.rookie ? 'rc rookie' : ''} ${c.auto ? 'auto' : ''}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    if (colSort) {
      const col = COLS.find((x) => x.key === colSort.key);
      list = [...list].sort((a, b) => (colSort.dir === 'asc' ? 1 : -1) * col.sort(a, b));
    } else list = [...list].sort(SORTS[sort].fn);
    return list;
  }, [cards, q, sport, status, grade, sort, colSort]);

  const s = useMemo(() => summarize(filtered), [filtered]);
  const totalPnl = s.realized + s.unrealized;
  const activeFilters = [sport, status, grade].filter((x) => x !== 'All').length + (q ? 1 : 0);

  // Clears search and filters but keeps the chosen sort order.
  const clearFilters = () => setParams(sort === 'recent' ? {} : { sort }, { replace: true });
  // A leading byte-order mark makes Excel read names like "Dončić" correctly.
  const exportCsv = () => downloadFile(`cardvault-${activeFilters ? 'filtered' : 'collection'}-${today()}.csv`, `\uFEFF${toCsv(filtered)}`, 'text/csv;charset=utf-8');
  const onColSort = (key) => setColSort((cs) => (cs?.key === key ? (cs.dir === 'desc' ? { key, dir: 'asc' } : null) : { key, dir: 'desc' }));

  return (
    <div className="animate-rise">
      <PageHeader title="Collection" subtitle="Every card you own, have listed, or have flipped.">
        {filtered.length > 0 && (
          <button onClick={exportCsv} className="btn-ghost" title="Download the cards shown below as a spreadsheet">
            <FileDown className="size-4" />Export CSV
          </button>
        )}
        <Link to="/add" className="btn-primary"><Plus className="size-4" />Add card</Link>
      </PageHeader>

      <div className="panel mb-6 space-y-4 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
            <input aria-label="Search cards" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player, set, parallel, year…" className="field pl-10" />
            {q && <button onClick={() => setQ('')} className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-dim hover:bg-ink-700 hover:text-fg" aria-label="Clear search"><X className="size-3.5" /></button>}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <Select aria-label="Status" className="sm:w-36" value={status} onChange={setStatus} options={[{ value: 'All', label: 'All statuses' }, ...STATUSES]} />
            <Select aria-label="Grade" className="sm:w-36" value={grade} onChange={setGrade} options={[{ value: 'All', label: 'Any grade' }, 'Graded', 'PSA 10', 'Raw']} />
            <Select aria-label="Sort by" className="col-span-2 sm:w-44" value={colSort ? '' : sort} onChange={(v) => { setColSort(null); setSort(v); }}
              options={[...(colSort ? [{ value: '', label: 'Custom sort' }] : []), ...Object.entries(SORTS).map(([value, { label }]) => ({ value, label }))]} />
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="-mx-1 overflow-x-auto px-1">
            <Segmented size="sm" value={sport} onChange={setSport} options={['All', ...SPORTS]} />
          </div>
          <div className="flex items-center justify-between gap-3">
            {activeFilters > 0 && (
              <button onClick={clearFilters} className="cursor-pointer text-xs font-medium text-muted hover:text-fg">Clear filters</button>
            )}
            <Segmented size="sm" value={view} onChange={setView} options={[
              { value: 'grid', label: <><LayoutGrid className="size-3.5" /><span className="sr-only sm:not-sr-only">Grid</span></> },
              { value: 'table', label: <><List className="size-3.5" /><span className="sr-only sm:not-sr-only">Table</span></> },
            ]} />
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-sm">
        <span className="text-muted"><span className="num font-semibold text-fg">{filtered.length}</span> {filtered.length === 1 ? 'card' : 'cards'}</span>
        <span className="text-muted">Holdings <span className="num font-medium text-fg">{money(s.value)}</span></span>
        <span className="text-muted">Cost <span className="num font-medium text-fg">{money(s.cost)}</span></span>
        <span className="flex items-center gap-1.5 text-muted">Total P&amp;L <Delta value={totalPnl} /></span>
      </div>

      {cards.length === 0 ? (
        <EmptyState icon={PackageOpen} title="Your vault is empty" body="Add a card you own, have listed or have sold to start tracking it."
          action={<Link to="/add" className="btn-primary"><Plus className="size-4" />Add your first card</Link>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={PackageOpen} title="No cards match" body="Try a different search or loosen your filters."
          action={<button onClick={clearFilters} className="btn-ghost">Clear filters</button>} />
      ) : view === 'grid' ? (
        <GridView cards={filtered.slice(0, limit)} />
      ) : (
        <TableView cards={filtered.slice(0, limit)} sortKey={colSort?.key} sortDir={colSort?.dir} onSort={onColSort} />
      )}

      {filtered.length > limit && (
        <div className="mt-8 flex flex-col items-center gap-2">
          <button onClick={() => setLimit((l) => l + PAGE)} className="btn-ghost">Show more</button>
          <span className="text-xs text-dim">Showing {limit} of {filtered.length}</span>
        </div>
      )}
    </div>
  );
}
