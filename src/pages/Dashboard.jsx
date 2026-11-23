import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Area, ComposedChart, Bar, BarChart, Cell, CartesianGrid, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, TrendingUp, TrendingDown, ChevronRight, Timer, Target, Tag, Hourglass, Layers } from 'lucide-react';
import { useCards } from '../lib/store';
import { allocation, monthlyFlips, portfolioSeries, summarize } from '../lib/stats';
import { pnl } from '../lib/cards';
import { money, pct, date, isoDay, cardSubtitle } from '../lib/format';
import { CHART, SPORT_COLOR } from '../lib/palette';
import { ChartTooltip, Delta, EmptyState, Kpi, PageHeader, Segmented, useTitle } from '../components/ui';
import CardArt from '../components/CardArt';
import ProfitLoss from './ProfitLoss';

const RANGES = { '3M': 91, '6M': 182, '1Y': 365, ALL: Infinity };
const axisTick = { fill: CHART.axis, fontSize: 11 };

function PortfolioHero({ cards, s }) {
  const [range, setRange] = useState('1Y');
  const all = useMemo(() => portfolioSeries(cards), [cards]);
  const data = useMemo(() => {
    const cutoff = Date.now() - RANGES[range] * 86400000;
    return all.filter((p) => p.t >= cutoff);
  }, [all, range]);
  // Range change in total P&L (unrealized + realized), so new purchases don't read as "returns".
  const pnlAt = (p) => (p ? p.value - p.cost + p.realized : 0);
  const change = pnlAt(data.at(-1)) - pnlAt(data[0]);
  const base = data.at(-1)?.cost || 1;
  const ticks = useMemo(() => {
    if (!data.length) return [];
    const first = new Date(data[0].t), last = data.at(-1).t;
    const span = (last - first) / 86400000;
    const step = span > 500 ? 3 : span > 200 ? 2 : 1;
    const out = [];
    for (let d = new Date(first.getFullYear(), first.getMonth() + 1, 1); d.getTime() <= last; d.setMonth(d.getMonth() + step)) out.push(d.getTime());
    return out;
  }, [data]);
  const fmtTick = (t) => new Date(t).toLocaleDateString('en-US', range === 'ALL' || range === '1Y' ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-5 p-6 pb-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="label">Portfolio value</div>
          <div className="num mt-2 text-4xl font-semibold tracking-tight sm:text-[44px]">{money(s.value)}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <Delta value={change} percent={change / base} size="lg" pill />
            <span className="text-dim">P&amp;L {range === 'ALL' ? 'all time' : `past ${range}`}</span>
          </div>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <Segmented size="sm" value={range} onChange={setRange} options={Object.keys(RANGES)} />
          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-accent" />Market value</span>
            <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-dim" />Cost basis</span>
          </div>
        </div>
      </div>
      <div className="h-[280px] sm:h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 16, right: 16, bottom: 4, left: 8 }}>
            <defs>
              <linearGradient id="valFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.32} />
                <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="0" />
            <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={ticks} tickFormatter={fmtTick} tick={axisTick} axisLine={false} tickLine={false} minTickGap={24} dy={6} />
            <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={axisTick} axisLine={false} tickLine={false} width={64} orientation="right" domain={['auto', 'auto']} />
            <Tooltip cursor={{ stroke: CHART.axis, strokeDasharray: '3 3' }}
              content={<ChartTooltip labelFormat={(t) => date(isoDay(t))}
                rows={(p) => {
                  const d = p[0].payload;
                  return [
                    { name: 'Market value', value: money(d.value), color: CHART.accent },
                    { name: 'Cost basis', value: money(d.cost), color: CHART.cost },
                    { name: 'Unrealized', value: money(d.value - d.cost, { sign: true }), color: 'transparent', className: d.value >= d.cost ? 'text-gain' : 'text-loss' },
                  ];
                }} />} />
            <Area isAnimationActive={false} type="monotone" dataKey="value" name="Market value" stroke={CHART.accent} strokeWidth={2} fill="url(#valFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: CHART.surface }} />
            <Line isAnimationActive={false} type="monotone" dataKey="cost" name="Cost basis" stroke={CHART.cost} strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function FlipProfit({ cards }) {
  const data = useMemo(() => monthlyFlips(cards, 12), [cards]);
  const total = data.reduce((a, b) => a + b.profit, 0);
  const sales = data.reduce((a, b) => a + b.sales, 0);
  return (
    <section className="panel p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Flip profit</h2>
          <p className="mt-0.5 text-xs text-muted">Realized P&amp;L by month · last 12 months</p>
        </div>
        <div className="text-right">
          <div className={`num text-lg font-semibold ${total >= 0 ? 'text-gain' : 'text-loss'}`}>{money(total, { sign: true })}</div>
          <div className="text-xs text-muted">{sales} sales</div>
        </div>
      </div>
      <div className="mt-4 h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} dy={6} interval="preserveStartEnd" />
            <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={axisTick} axisLine={false} tickLine={false} width={56} />
            <ReferenceLine y={0} stroke={CHART.axis} />
            <Tooltip cursor={{ fill: 'rgba(124,131,255,0.06)' }}
              content={<ChartTooltip rows={(p) => {
                const d = p[0].payload;
                return [
                  { name: 'Profit', value: money(d.profit, { sign: true }), color: d.profit >= 0 ? CHART.gain : CHART.loss, className: d.profit >= 0 ? 'text-gain' : 'text-loss' },
                  { name: 'Revenue', value: money(d.revenue), color: 'transparent' },
                  { name: 'Cards sold', value: d.sales, color: 'transparent' },
                ];
              }} />} />
            <Bar isAnimationActive={false} dataKey="profit" radius={[4, 4, 4, 4]} maxBarSize={28}>
              {data.map((d) => <Cell key={d.key} fill={d.profit >= 0 ? CHART.gain : CHART.loss} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Allocation({ cards }) {
  const data = useMemo(() => allocation(cards), [cards]);
  const total = data.reduce((a, b) => a + b.value, 0);
  const [hover, setHover] = useState(null);
  const active = hover != null ? data[hover] : null;
  return (
    <section className="panel p-6">
      <h2 className="font-semibold">Allocation</h2>
      <p className="mt-0.5 text-xs text-muted">Market value of holdings by sport</p>
      <div className="relative mx-auto mt-4 h-[180px] max-w-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="100%" paddingAngle={2} stroke={CHART.surface} strokeWidth={2} cornerRadius={4}
              onMouseEnter={(_, i) => setHover(i)} onMouseLeave={() => setHover(null)}>
              {data.map((d, i) => <Cell key={d.name} fill={SPORT_COLOR[d.name]} opacity={hover == null || hover === i ? 1 : 0.35} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="num text-lg font-semibold">{money(active ? active.value : total, { compact: true })}</div>
            <div className="text-[11px] text-muted">{active ? `${active.name} · ${pct(active.value / total, { sign: false, digits: 0 })}` : 'Total'}</div>
          </div>
        </div>
      </div>
      <ul className="mt-6 space-y-3">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-3 text-sm" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="size-2.5 rounded-full" style={{ background: SPORT_COLOR[d.name] }} />
            <span className="flex-1 text-muted">{d.name}<span className="ml-1.5 text-dim">· {d.count}</span></span>
            <span className="num font-medium">{money(d.value)}</span>
            <span className="num w-11 text-right text-xs text-muted">{pct(d.value / total, { sign: false, digits: 0 })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CardRow({ c, right }) {
  return (
    <Link to={`/card/${c.id}`} className="group flex items-center gap-3.5 rounded-xl px-2 py-2.5 transition hover:bg-ink-800">
      <div className="w-9 shrink-0"><CardArt card={c} /></div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium group-hover:text-fg">{c.player}</div>
        <div className="truncate text-xs text-muted">{c.year} {c.set} · {cardSubtitle(c)}</div>
      </div>
      <div className="shrink-0 text-right">{right}</div>
    </Link>
  );
}

function Movers({ cards }) {
  const [mode, setMode] = useState('gainers');
  const list = useMemo(() => {
    const held = cards.filter((c) => c.status !== 'Sold').map((c) => ({ c, p: pnl(c) }))
      .filter(({ p }) => (mode === 'gainers' ? p.diff > 0 : p.diff < 0));
    held.sort((a, b) => (mode === 'gainers' ? b.p.diff - a.p.diff : a.p.diff - b.p.diff));
    return held.slice(0, 6);
  }, [cards, mode]);
  return (
    <section className="panel p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Top movers</h2>
          <p className="mt-0.5 text-xs text-muted">Unrealized change vs. cost</p>
        </div>
        <Segmented size="sm" value={mode} onChange={setMode} options={[
          { value: 'gainers', label: <><TrendingUp className="size-3.5" />Gainers</> },
          { value: 'losers', label: <><TrendingDown className="size-3.5" />Losers</> },
        ]} />
      </div>
      <div className="-mx-2">
        {list.map(({ c, p }) => (
          <CardRow key={c.id} c={c} right={<><div className="num text-sm font-medium">{money(p.value)}</div><Delta value={p.diff} percent={p.pct} /></>} />
        ))}
        {!list.length && <p className="px-2 py-8 text-center text-sm text-muted">{mode === 'gainers' ? 'None of the cards you hold are worth more than you paid yet.' : 'None of the cards you hold are worth less than you paid.'}</p>}
      </div>
    </section>
  );
}

function RecentSales({ cards }) {
  const list = useMemo(() => cards.filter((c) => c.status === 'Sold').sort((a, b) => b.soldDate.localeCompare(a.soldDate)).slice(0, 6), [cards]);
  return (
    <section className="panel p-6">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Recent sales</h2>
          <p className="mt-0.5 text-xs text-muted">Latest closed flips</p>
        </div>
        <Link to="/collection?status=Sold" className="flex items-center gap-1 text-xs font-medium text-accent hover:text-fg">View all <ChevronRight className="size-3.5" /></Link>
      </div>
      <div className="-mx-2">
        {list.map((c) => {
          const p = pnl(c);
          return <CardRow key={c.id} c={c} right={<><div className="num text-sm font-medium">{money(c.soldPrice)}</div><div className="flex items-center justify-end gap-2"><span className="text-[11px] text-dim">{date(c.soldDate, { month: 'short', day: 'numeric' })}</span><Delta percent={p.pct} /></div></>} />;
        })}
        {!list.length && <p className="px-2 py-8 text-center text-sm text-muted">No sales yet. Use <span className="text-fg">Mark sold</span> on a card when it sells.</p>}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { cards, resetDemo } = useCards();
  const s = useMemo(() => summarize(cards), [cards]);
  const greeting = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'pnl' ? 'pnl' : 'portfolio';
  useTitle(view === 'pnl' ? 'Profit & Loss' : 'Dashboard');
  const setView = (v) => setParams(v === 'pnl' ? { view: 'pnl' } : {}, { replace: true });

  if (!cards.length) {
    return (
      <div className="animate-rise space-y-6">
        <PageHeader title="Dashboard" subtitle={`${greeting} · your vault is empty`} />
        <EmptyState icon={Layers} title="Start your vault"
          body="Add the first card you own or flipped. Your portfolio value, profit and loss, and charts fill in as you add cards."
          action={<div className="flex flex-wrap justify-center gap-2">
            <Link to="/add" className="btn-primary"><Plus className="size-4" />Add your first card</Link>
            <button onClick={resetDemo} className="btn-ghost">Explore with demo data</button>
          </div>} />
      </div>
    );
  }

  return (
    <div className="animate-rise space-y-6">
      <PageHeader title="Dashboard" subtitle={view === 'pnl' ? `${greeting} · profit and loss from the cards you've sold` : `${greeting} · ${s.heldCount} cards held across ${s.count} tracked`}>
        <Link to="/add" className="btn-primary"><Plus className="size-4" />Add card</Link>
      </PageHeader>

      <div className="-mt-2">
        <Segmented value={view} onChange={setView} options={[{ value: 'portfolio', label: 'Portfolio' }, { value: 'pnl', label: 'Profit & Loss' }]} />
      </div>

      {view === 'pnl' ? <ProfitLoss cards={cards} /> : <>
      <PortfolioHero cards={cards} s={s} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Unrealized P&L" icon={Hourglass} value={<span className={s.unrealized >= 0 ? 'text-gain' : 'text-loss'}>{money(s.unrealized, { sign: true })}</span>} sub={<>{pct(s.unrealizedPct)} on {money(s.cost)} cost basis</>} />
        <Kpi label="Realized P&L" icon={Target} value={<span className={s.realized >= 0 ? 'text-gain' : 'text-loss'}>{money(s.realized, { sign: true })}</span>} sub={<>{pct(s.realizedPct)} ROI · {money(s.revenue, { compact: true })} sales</>} />
        <Kpi label="Win rate" icon={Timer} value={pct(s.winRate, { sign: false, digits: 0 })} sub={<>{s.soldCount} flips · avg hold {Math.round(s.avgHold)} days</>} />
        <Kpi label="Active listings" icon={Tag} value={money(s.listedValue)} sub={<>{s.listedCount} listed · {s.gradingCount} at grading</>} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="lg:col-span-2"><FlipProfit cards={cards} /></div>
        <Allocation cards={cards} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Movers cards={cards} />
        <RecentSales cards={cards} />
      </div>
      </>}
    </div>
  );
}
