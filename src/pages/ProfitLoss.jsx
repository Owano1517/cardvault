import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, Cell, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Search, X, Receipt, Wallet, Trophy, Scale, PackageOpen } from 'lucide-react';
import { money, pct, date, today, isoDay, daysBetween } from '../lib/format';
import { CHART } from '../lib/palette';
import { ChartTooltip, Delta, EmptyState, Kpi, Segmented, Select } from '../components/ui';
import CardArt from '../components/CardArt';

// Everything on this view comes from what you entered: sold price minus buy price, on sold cards only.
const RANGES = { '30D': 30, '90D': 90, YTD: 'ytd', '1Y': 365, ALL: Infinity };
const RANGE_TEXT = { '30D': 'in the last 30 days', '90D': 'in the last 90 days', YTD: 'this year', '1Y': 'in the last year', ALL: 'all time' };
const axisTick = { fill: CHART.axis, fontSize: 11 };
const DAY = 86400000;
const ts = (d) => new Date(`${d}T12:00:00`).getTime();

function rangeStart(range) {
  const v = RANGES[range];
  if (v === Infinity) return null;
  const now = new Date(`${today()}T12:00:00`);
  if (v === 'ytd') return `${now.getFullYear()}-01-01`;
  return isoDay(now.getTime() - v * DAY);
}

// Evenly spaced, unique x-axis ticks: month starts for long spans, every few days for short ones.
function timeTicks(t0, t1) {
  const span = (t1 - t0) / DAY;
  const out = [];
  if (span > 120) {
    const step = Math.max(1, Math.ceil(span / 30 / 6));
    const d = new Date(t0);
    d.setDate(1); d.setHours(12, 0, 0, 0); d.setMonth(d.getMonth() + 1);
    for (; d.getTime() <= t1; d.setMonth(d.getMonth() + step)) out.push(d.getTime());
  } else {
    const step = Math.max(1, Math.ceil(span / 6));
    for (let t = t0 + step * DAY; t <= t1; t += step * DAY) out.push(ts(isoDay(t)));
  }
  return out;
}

const SORTS = {
  newest: { label: 'Newest sale', fn: (a, b) => b.soldDate.localeCompare(a.soldDate) },
  oldest: { label: 'Oldest sale', fn: (a, b) => a.soldDate.localeCompare(b.soldDate) },
  profit: { label: 'Biggest profit', fn: (a, b) => b.net - a.net },
  loss: { label: 'Biggest loss', fn: (a, b) => a.net - b.net },
  roi: { label: 'Best ROI %', fn: (a, b) => b.roi - a.roi },
};

function CumulativeChart({ sales, start }) {
  const data = useMemo(() => {
    const byDay = new Map();
    for (const s of sales) byDay.set(s.soldDate, (byDay.get(s.soldDate) || 0) + s.net);
    const days = [...byDay.keys()].sort();
    const first = start || days[0];
    let run = 0;
    const pts = [{ t: ts(first) - (start ? 0 : DAY), total: 0, day: 0 }];
    for (const d of days) { run += byDay.get(d); pts.push({ t: ts(d), total: Math.round(run * 100) / 100, day: byDay.get(d) }); }
    pts.push({ t: ts(today()), total: Math.round(run * 100) / 100, day: 0 });
    return pts;
  }, [sales, start]);

  const max = Math.max(0, ...data.map((d) => d.total));
  const min = Math.min(0, ...data.map((d) => d.total));
  const zero = max === min ? 1 : max / (max - min); // where y=0 sits in the gradient
  const span = (data.at(-1).t - data[0].t) / DAY;
  const ticks = useMemo(() => timeTicks(data[0].t, data.at(-1).t), [data]);
  const fmtTick = (t) => new Date(t).toLocaleDateString('en-US', span > 120 ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 16, right: 16, bottom: 4, left: 8 }}>
        <defs>
          <linearGradient id="pnlStroke" x1="0" x2="0" y1="0" y2="1">
            <stop offset={zero} stopColor={CHART.gain} />
            <stop offset={zero} stopColor={CHART.loss} />
          </linearGradient>
          <linearGradient id="pnlFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={CHART.gain} stopOpacity={0.28} />
            <stop offset={zero} stopColor={CHART.gain} stopOpacity={0.02} />
            <stop offset={zero} stopColor={CHART.loss} stopOpacity={0.02} />
            <stop offset="1" stopColor={CHART.loss} stopOpacity={0.28} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={ticks} tickFormatter={fmtTick} tick={axisTick} axisLine={false} tickLine={false} minTickGap={48} dy={6} />
        <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={axisTick} axisLine={false} tickLine={false} width={64} orientation="right" />
        <ReferenceLine y={0} stroke={CHART.axis} strokeDasharray="3 3" />
        <Tooltip cursor={{ stroke: CHART.axis, strokeDasharray: '3 3' }}
          content={<ChartTooltip labelFormat={(t) => date(isoDay(t))}
            rows={(p) => {
              const d = p[0].payload;
              return [
                { name: 'Net profit to date', value: money(d.total, { sign: true }), color: d.total >= 0 ? CHART.gain : CHART.loss, className: d.total >= 0 ? 'text-gain' : 'text-loss' },
                ...(d.day ? [{ name: 'That day', value: money(d.day, { sign: true }), color: 'transparent', className: d.day >= 0 ? 'text-gain' : 'text-loss' }] : []),
              ];
            }} />} />
        <Area isAnimationActive={false} type="stepAfter" dataKey="total" stroke="url(#pnlStroke)" strokeWidth={2} fill="url(#pnlFill)" baseValue={0}
          activeDot={{ r: 4, strokeWidth: 2, stroke: CHART.surface, fill: CHART.accent }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function MonthlyBars({ sales, start }) {
  const data = useMemo(() => {
    const first = (start || sales.map((s) => s.soldDate).sort()[0] || today()).slice(0, 7);
    const now = new Date(`${today()}T12:00:00`);
    const buckets = [];
    for (let d = new Date(`${first}-01T12:00:00`); d <= now; d.setMonth(d.getMonth() + 1)) {
      const key = isoDay(d).slice(0, 7);
      buckets.push({ key, label: d.toLocaleDateString('en-US', { month: 'short', ...(d.getMonth() === 0 ? { year: '2-digit' } : {}) }), net: 0, revenue: 0, cost: 0, count: 0 });
    }
    for (const s of sales) {
      const b = buckets.find((x) => x.key === s.soldDate.slice(0, 7));
      if (!b) continue;
      b.net += s.net; b.revenue += s.soldPrice; b.cost += s.buyPrice; b.count += 1;
    }
    return buckets;
  }, [sales, start]);

  return (
    <section className="panel p-6">
      <h2 className="font-semibold">Net profit by month</h2>
      <p className="mt-0.5 text-xs text-muted">Sold price minus buy price, grouped by sale date</p>
      <div className="mt-4 h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} dy={6} interval="preserveStartEnd" minTickGap={8} />
            <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={axisTick} axisLine={false} tickLine={false} width={56} />
            <ReferenceLine y={0} stroke={CHART.axis} />
            <Tooltip cursor={{ fill: 'rgba(124,131,255,0.06)' }}
              content={<ChartTooltip labelFormat={(_, p) => new Date(`${p[0].payload.key}-01T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                rows={(p) => {
                  const d = p[0].payload;
                  return [
                    { name: 'Net profit', value: money(d.net, { sign: true }), color: d.net >= 0 ? CHART.gain : CHART.loss, className: d.net >= 0 ? 'text-gain' : 'text-loss' },
                    { name: 'Sold for', value: money(d.revenue), color: 'transparent' },
                    { name: 'Bought for', value: money(d.cost), color: 'transparent' },
                    { name: 'Cards sold', value: d.count, color: 'transparent' },
                  ];
                }} />} />
            <Bar isAnimationActive={false} dataKey="net" radius={[4, 4, 4, 4]} maxBarSize={28}>
              {data.map((d) => <Cell key={d.key} fill={d.net >= 0 ? CHART.gain : CHART.loss} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Statement({ t, best, worst }) {
  const Row = ({ label, value, strong, cls = '' }) => (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'font-semibold' : ''}`}>
      <dt className={strong ? 'text-fg' : 'text-muted'}>{label}</dt>
      <dd className={`num ${cls}`}>{value}</dd>
    </div>
  );
  const Flip = ({ label, s }) => s && (
    <Link to={`/card/${s.id}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-ink-800">
      <div className="w-8 shrink-0"><CardArt card={s} /></div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-dim">{label}</div>
        <div className="truncate text-sm font-medium">{s.player}</div>
      </div>
      <Delta value={s.net} />
    </Link>
  );
  return (
    <section className="panel flex flex-col p-6">
      <h2 className="font-semibold">Statement</h2>
      <p className="mt-0.5 text-xs text-muted">{t.count} sales in this period</p>
      <dl className="mt-5 space-y-3 text-sm">
        <Row label="Sold for (revenue)" value={money(t.revenue)} />
        <Row label="Bought for (cost)" value={`−${money(t.cost)}`} />
        <div className="h-px bg-line" />
        <Row label="Net profit / loss" value={money(t.net, { sign: true })} strong cls={`text-base ${t.net >= 0 ? 'text-gain' : 'text-loss'}`} />
        <Row label="Return on cost" value={pct(t.cost ? t.net / t.cost : 0)} />
        <Row label="Profit margin" value={pct(t.revenue ? t.net / t.revenue : 0)} />
      </dl>
      <div className="-mx-2 mt-5 space-y-1 border-t border-line pt-4">
        <Flip label="Best flip" s={best} />
        <Flip label="Worst flip" s={worst !== best ? worst : null} />
      </div>
    </section>
  );
}

function Ledger({ sales }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [limit, setLimit] = useState(25);
  const [seen, setSeen] = useState(sales);
  if (seen !== sales) { setSeen(sales); setLimit(25); }
  const rows = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return sales
      .filter((s) => terms.every((term) => `${s.player} ${s.year} ${s.set} ${s.parallel} ${s.condition}`.toLowerCase().includes(term)))
      .sort(SORTS[sort].fn);
  }, [sales, q, sort]);
  const tot = rows.reduce((a, s) => ({ buy: a.buy + s.buyPrice, sold: a.sold + s.soldPrice, net: a.net + s.net }), { buy: 0, sold: 0, net: 0 });

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">Sales ledger</h2>
          <p className="mt-0.5 text-xs text-muted">Every card you’ve sold, at the prices you entered</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
            <input aria-label="Search sales" value={q} onChange={(e) => { setQ(e.target.value); setLimit(25); }} placeholder="Search sales…" className="field pl-10" />
            {q && <button onClick={() => setQ('')} className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-dim hover:bg-ink-700 hover:text-fg" aria-label="Clear search"><X className="size-3.5" /></button>}
          </div>
          <Select aria-label="Sort sales" className="sm:w-44" value={sort} onChange={setSort} options={Object.entries(SORTS).map(([value, { label }]) => ({ value, label }))} />
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">No sales match “{q}”.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line">
                {[['Card', ''], ['Bought', 'hidden lg:table-cell'], ['Sold', 'hidden md:table-cell'], ['Buy price', 'text-right hidden sm:table-cell'], ['Sold price', 'text-right hidden sm:table-cell'], ['Profit / loss', 'text-right']].map(([h, cls]) => (
                  <th key={h} className={`px-4 py-3 text-left first:pl-5 last:pr-5 ${cls}`}><span className="label">{h}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((s) => (
                <tr key={s.id} onClick={() => nav(`/card/${s.id}`)} className="cursor-pointer border-b border-line/60 transition hover:bg-ink-800/70">
                  <td className="py-3 pl-5 pr-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 shrink-0"><CardArt card={s} /></div>
                      <div className="min-w-0">
                        <Link to={`/card/${s.id}`} onClick={(e) => e.stopPropagation()} className="block max-w-[150px] truncate font-medium hover:text-accent sm:max-w-none">{s.player}</Link>
                        <div className="max-w-[150px] truncate text-xs text-muted sm:max-w-[260px]">{s.year} {s.set} · {s.parallel}</div>
                        <div className="num mt-0.5 text-xs text-dim sm:hidden">{money(s.buyPrice)} → {money(s.soldPrice)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="num hidden px-4 py-3 text-muted lg:table-cell">{date(s.buyDate)}</td>
                  <td className="num hidden px-4 py-3 text-muted md:table-cell">{date(s.soldDate)}<div className="text-[11px] text-dim">held {daysBetween(s.buyDate, s.soldDate)}d</div></td>
                  <td className="num hidden px-4 py-3 text-right text-muted sm:table-cell">{money(s.buyPrice)}</td>
                  <td className="num hidden px-4 py-3 text-right sm:table-cell">{money(s.soldPrice)}</td>
                  <td className="py-3 pl-4 pr-5 text-right"><div className="flex flex-col items-end gap-0.5"><Delta value={s.net} /><Delta percent={s.roi} /></div></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-ink-900/60">
                <td className="py-3.5 pl-5 pr-4 font-semibold">Total <span className="font-normal text-muted">· {rows.length} sales</span></td>
                <td className="hidden lg:table-cell" /><td className="hidden md:table-cell" />
                <td className="num hidden px-4 py-3.5 text-right font-medium sm:table-cell">{money(tot.buy)}</td>
                <td className="num hidden px-4 py-3.5 text-right font-medium sm:table-cell">{money(tot.sold)}</td>
                <td className={`num py-3.5 pl-4 pr-5 text-right font-semibold ${tot.net >= 0 ? 'text-gain' : 'text-loss'}`}>{money(tot.net, { sign: true })}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {rows.length > limit && (
        <div className="flex justify-center border-t border-line p-4">
          <button onClick={() => setLimit((l) => l + 25)} className="btn-ghost">Show more <span className="text-dim">({rows.length - limit} left)</span></button>
        </div>
      )}
    </section>
  );
}

export default function ProfitLoss({ cards }) {
  const [range, setRange] = useState('ALL');
  const start = rangeStart(range);

  const allSales = useMemo(() => cards
    .filter((c) => c.status === 'Sold' && c.soldPrice != null && c.soldDate)
    .map((c) => ({ ...c, net: c.soldPrice - (c.buyPrice || 0), roi: c.buyPrice ? (c.soldPrice - c.buyPrice) / c.buyPrice : 0 })), [cards]);
  const sales = useMemo(() => (start ? allSales.filter((s) => s.soldDate >= start) : allSales), [allSales, start]);

  const t = useMemo(() => {
    const revenue = sales.reduce((a, s) => a + s.soldPrice, 0);
    const cost = sales.reduce((a, s) => a + (s.buyPrice || 0), 0);
    const wins = sales.filter((s) => s.net > 0).length;
    const losses = sales.filter((s) => s.net < 0).length;
    return { count: sales.length, revenue, cost, net: revenue - cost, wins, losses };
  }, [sales]);
  const sorted = [...sales].sort((a, b) => b.net - a.net);
  const best = sorted[0], worst = sorted.at(-1);

  if (!allSales.length) {
    return <EmptyState icon={PackageOpen} title="No sales yet" body="When you mark a card as sold, its buy and sold prices show up here as your profit and loss." action={<Link to="/collection" className="btn-ghost">Go to collection</Link>} />;
  }

  return (
    <div className="space-y-6">
      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-5 p-6 pb-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="label">Net profit / loss</div>
            <div className={`num mt-2 text-4xl font-semibold tracking-tight sm:text-[44px] ${t.net >= 0 ? 'text-gain' : 'text-loss'}`}>{money(t.net, { sign: true })}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Delta percent={t.cost ? t.net / t.cost : 0} size="lg" pill />
              <span className="text-dim">return on {money(t.cost)} cost · {t.count} sales {RANGE_TEXT[range]}</span>
            </div>
          </div>
          <Segmented size="sm" value={range} onChange={setRange} options={Object.keys(RANGES)} />
        </div>
        <div className="h-[280px] sm:h-[320px]">
          {sales.length ? <CumulativeChart sales={sales} start={start} /> : <div className="grid h-full place-items-center text-sm text-muted">No sales in this period.</div>}
        </div>
        <p className="px-6 pb-4 text-xs text-dim">Running total of net profit, stepping up or down on each sale date.</p>
      </section>

      {sales.length === 0 ? (
        <EmptyState icon={PackageOpen} title="No sales in this period"
          body={`You haven’t sold any cards ${RANGE_TEXT[range]}. Your most recent sale was on ${date(allSales.map((s) => s.soldDate).sort().at(-1))}.`}
          action={<button onClick={() => setRange('ALL')} className="btn-ghost">Show all time</button>} />
      ) : (<>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Sold for" icon={Receipt} value={money(t.revenue)} sub="Total of your sold prices" />
        <Kpi label="Bought for" icon={Wallet} value={money(t.cost)} sub="What those cards cost you" />
        <Kpi label="Win rate" icon={Trophy} value={pct(t.count ? t.wins / t.count : 0, { sign: false, digits: 0 })} sub={`${t.wins} profitable · ${t.losses} at a loss`} />
        <Kpi label="Avg per sale" icon={Scale} value={<span className={t.net >= 0 ? 'text-gain' : 'text-loss'}>{money(t.count ? t.net / t.count : 0, { sign: true })}</span>} sub={`Avg sale ${money(t.count ? t.revenue / t.count : 0)}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="lg:col-span-2"><MonthlyBars sales={sales} start={start} /></div>
        <Statement t={t} best={best} worst={worst} />
      </div>

      <Ledger sales={sales} />
      </>)}
    </div>
  );
}
