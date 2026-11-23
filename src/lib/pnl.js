// Profit & Loss math for the Dashboard's P&L view. Pure functions, so they can be tested directly.
// Everything comes from what was entered: sold price minus buy price, on sold cards only.
import { isoDay, today } from './format';

export const DAY = 86400000;
export const RANGES = { '30D': 30, '90D': 90, YTD: 'ytd', '1Y': 365, ALL: Infinity };

/** Noon local time on a YYYY-MM-DD day, so day arithmetic never crosses midnight. */
export const ts = (d) => new Date(`${d}T12:00:00`).getTime();

/** First day (YYYY-MM-DD) included in a range, or null for all time. */
export function rangeStart(range, now = today()) {
  const v = RANGES[range];
  if (v === Infinity) return null;
  if (v === 'ytd') return `${now.slice(0, 4)}-01-01`;
  return isoDay(ts(now) - v * DAY);
}

/** Sold cards with a sold price and date, plus their net profit and ROI. */
export function toSales(cards) {
  return cards
    .filter((c) => c.status === 'Sold' && c.soldPrice != null && c.soldDate)
    .map((c) => ({ ...c, net: c.soldPrice - (c.buyPrice || 0), roi: c.buyPrice ? (c.soldPrice - c.buyPrice) / c.buyPrice : 0 }));
}

/** Sales on or after `start` (all sales when start is null). */
export const salesFrom = (sales, start) => (start ? sales.filter((s) => s.soldDate >= start) : sales);

export function totals(sales) {
  const revenue = sales.reduce((a, s) => a + s.soldPrice, 0);
  const cost = sales.reduce((a, s) => a + (s.buyPrice || 0), 0);
  return {
    count: sales.length,
    revenue,
    cost,
    net: revenue - cost,
    wins: sales.filter((s) => s.net > 0).length,
    losses: sales.filter((s) => s.net < 0).length,
  };
}

/** Running total of net profit: a point per sale day, starting at 0 and ending today. */
export function cumulative(sales, start, now = today()) {
  const byDay = new Map();
  for (const s of sales) byDay.set(s.soldDate, (byDay.get(s.soldDate) || 0) + s.net);
  const days = [...byDay.keys()].sort();
  const first = start || days[0];
  let run = 0;
  const pts = [{ t: ts(first) - (start ? 0 : DAY), total: 0, day: 0 }];
  for (const d of days) { run += byDay.get(d); pts.push({ t: ts(d), total: Math.round(run * 100) / 100, day: byDay.get(d) }); }
  pts.push({ t: ts(now), total: Math.round(run * 100) / 100, day: 0 });
  return pts;
}

/** One bucket per calendar month from the range start (or first sale) through this month. */
export function monthlyBuckets(sales, start, now = today()) {
  const first = (start || sales.map((s) => s.soldDate).sort()[0] || now).slice(0, 7);
  const end = new Date(`${now}T12:00:00`);
  const buckets = [];
  for (let d = new Date(`${first}-01T12:00:00`); d <= end; d.setMonth(d.getMonth() + 1)) {
    buckets.push({ key: isoDay(d).slice(0, 7), month: d.getMonth(), net: 0, revenue: 0, cost: 0, count: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const s of sales) {
    const b = byKey.get(s.soldDate.slice(0, 7));
    if (!b) continue;
    b.net += s.net; b.revenue += s.soldPrice; b.cost += s.buyPrice || 0; b.count += 1;
  }
  return buckets;
}

/** Evenly spaced, unique x-axis ticks: month starts for long spans, every few days for short ones. */
export function timeTicks(t0, t1) {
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
