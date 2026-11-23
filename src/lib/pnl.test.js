import { describe, expect, it } from 'vitest';
import seed from '../data/seed.json';
import { isoDay } from './format';
import { cumulative, DAY, monthlyBuckets, rangeStart, salesFrom, timeTicks, toSales, totals, ts } from './pnl';
import { summarize } from './stats';

const card = (over) => ({ id: Math.random().toString(36).slice(2), player: 'P', status: 'Owned', buyPrice: 100, buyDate: '2026-01-01', ...over });
const sold = (buyPrice, soldPrice, soldDate, over) => card({ status: 'Sold', buyPrice, soldPrice, soldDate, ...over });

describe('rangeStart', () => {
  const now = '2026-11-22';
  it('counts back from today for day ranges', () => {
    expect(rangeStart('30D', now)).toBe('2026-10-23');
    expect(rangeStart('90D', now)).toBe('2026-08-24');
    expect(rangeStart('1Y', now)).toBe('2025-11-22');
  });
  it('starts YTD on January 1 of the current year', () => {
    expect(rangeStart('YTD', now)).toBe('2026-01-01');
    expect(rangeStart('YTD', '2027-01-01')).toBe('2027-01-01');
  });
  it('has no start for all time', () => {
    expect(rangeStart('ALL', now)).toBeNull();
  });
  it('is not thrown off by daylight saving changes', () => {
    // Nov 1 2026 is the US fall-back date; 30 days before Nov 20 is still Oct 21.
    expect(rangeStart('30D', '2026-11-20')).toBe('2026-10-21');
  });
});

describe('toSales', () => {
  it('keeps only sold cards that have a price and date', () => {
    const sales = toSales([
      sold(100, 150, '2026-03-01'),
      card({ status: 'Owned' }),
      card({ status: 'Listed', askingPrice: 200 }),
      sold(100, null, '2026-03-01'),
      sold(100, 150, null),
    ]);
    expect(sales).toHaveLength(1);
  });
  it('computes net profit and ROI from what was entered', () => {
    const [s] = toSales([sold(80, 100, '2026-03-01')]);
    expect(s.net).toBe(20);
    expect(s.roi).toBeCloseTo(0.25);
  });
  it('treats a missing buy price as $0 and avoids dividing by zero', () => {
    const [s] = toSales([sold(null, 50, '2026-03-01')]);
    expect(s.net).toBe(50);
    expect(s.roi).toBe(0);
  });
});

describe('totals', () => {
  it('adds up revenue, cost, net, wins and losses', () => {
    const t = totals(toSales([sold(100, 150, '2026-01-10'), sold(50, 40, '2026-02-10'), sold(30, 30, '2026-03-10')]));
    expect(t).toEqual({ count: 3, revenue: 220, cost: 180, net: 40, wins: 1, losses: 1 });
  });
  it('is all zeros with no sales', () => {
    expect(totals([])).toEqual({ count: 0, revenue: 0, cost: 0, net: 0, wins: 0, losses: 0 });
  });
});

describe('salesFrom', () => {
  const sales = toSales([sold(1, 2, '2026-01-31'), sold(1, 2, '2026-02-01'), sold(1, 2, '2026-03-15')]);
  it('includes sales on the start day itself', () => {
    expect(salesFrom(sales, '2026-02-01').map((s) => s.soldDate)).toEqual(['2026-02-01', '2026-03-15']);
  });
  it('returns everything when there is no start', () => {
    expect(salesFrom(sales, null)).toHaveLength(3);
  });
});

describe('cumulative', () => {
  const now = '2026-04-01';
  const sales = toSales([sold(100, 150, '2026-02-10'), sold(50, 40, '2026-02-10'), sold(10, 30, '2026-03-05')]);

  it('starts at zero, steps on each sale day and ends today at the final total', () => {
    const pts = cumulative(sales, null, now);
    expect(pts.map((p) => p.total)).toEqual([0, 40, 60, 60]);
    expect(pts.at(-1).t).toBe(ts(now));
  });
  it('combines several sales on the same day into one step', () => {
    const pts = cumulative(sales, null, now);
    expect(pts[1]).toMatchObject({ t: ts('2026-02-10'), day: 40 });
  });
  it('starts the day before the first sale for all time, or on the range start', () => {
    expect(cumulative(sales, null, now)[0].t).toBe(ts('2026-02-10') - DAY);
    expect(cumulative(sales, '2026-01-01', now)[0].t).toBe(ts('2026-01-01'));
  });
  it('rounds to cents so floating-point noise never shows', () => {
    const pts = cumulative(toSales([sold(0.1, 0.3, '2026-02-01'), sold(0, 0.1, '2026-02-02')]), null, now);
    expect(pts.at(-1).total).toBe(0.3);
  });
});

describe('monthlyBuckets', () => {
  it('has a bucket for every month through this month, including empty ones', () => {
    const b = monthlyBuckets(toSales([sold(10, 20, '2026-01-15')]), null, '2026-04-10');
    expect(b.map((x) => x.key)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04']);
    expect(b[1]).toMatchObject({ net: 0, count: 0 });
  });
  it('groups by sale month and crosses the year boundary', () => {
    const b = monthlyBuckets(toSales([sold(10, 20, '2025-12-31'), sold(10, 5, '2026-01-01'), sold(10, 30, '2026-01-20')]), null, '2026-01-25');
    expect(b.map((x) => [x.key, x.net, x.count])).toEqual([['2025-12', 10, 1], ['2026-01', 15, 2]]);
  });
  it('starts at the range start when there is one', () => {
    expect(monthlyBuckets([], '2026-10-23', '2026-11-22').map((x) => x.key)).toEqual(['2026-10', '2026-11']);
  });
  it('counts a missing buy price as $0 cost', () => {
    expect(monthlyBuckets(toSales([sold(null, 20, '2026-01-15')]), null, '2026-01-20')[0].cost).toBe(0);
  });
});

describe('timeTicks', () => {
  const span = (from, to) => timeTicks(ts(from), ts(to));

  it('gives a handful of unique, increasing ticks inside the range (90D chart was unreadable)', () => {
    const ticks = span('2026-08-24', '2026-11-22');
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.length).toBeLessThanOrEqual(7);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
    expect(ticks.every((t) => t > ts('2026-08-24') && t <= ts('2026-11-22'))).toBe(true);
  });
  it('uses month starts for long ranges', () => {
    const ticks = span('2024-10-24', '2026-11-22');
    expect(ticks.every((t) => isoDay(t).endsWith('-01'))).toBe(true);
    expect(ticks.length).toBeLessThanOrEqual(7);
  });
  it('lands on whole days across a daylight-saving change', () => {
    span('2026-10-15', '2026-11-22').forEach((t) => expect(new Date(t).getHours()).toBe(12));
  });
});

describe('demo data', () => {
  it('P&L all-time net matches the Dashboard realized P&L', () => {
    const net = totals(toSales(seed)).net;
    expect(net).toBeCloseTo(summarize(seed).realized, 2);
  });
  it('every sale is dated on or after its purchase', () => {
    expect(toSales(seed).filter((s) => s.soldDate < s.buyDate)).toEqual([]);
  });
});
