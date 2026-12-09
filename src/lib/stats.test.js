import { afterEach, describe, expect, it, vi } from 'vitest';
import { annualized, isDemoCard, pnl, valueOf } from './cards';
import seed from '../data/seed.json';
import { allocation, monthlyFlips, portfolioSeries, summarize } from './stats';

afterEach(() => vi.useRealTimers());

const card = (over) => ({ id: Math.random().toString(36).slice(2), player: 'P', sport: 'Football', status: 'Owned', buyPrice: 100, buyDate: '2026-01-01', ...over });

describe('valueOf / pnl', () => {
  it('values a sold card at its sold price', () => {
    expect(valueOf(card({ status: 'Sold', soldPrice: 140, marketValue: 999 }))).toBe(140);
  });
  it('values a held card at market value, then asking price, then cost', () => {
    expect(valueOf(card({ marketValue: 120, askingPrice: 150 }))).toBe(120);
    expect(valueOf(card({ askingPrice: 150 }))).toBe(150);
    expect(valueOf(card({}))).toBe(100);
  });
  it('reports gain, percentage and whether it is realized', () => {
    expect(pnl(card({ marketValue: 125 }))).toEqual({ value: 125, diff: 25, pct: 0.25, realized: false });
    expect(pnl(card({ status: 'Sold', soldPrice: 80 }))).toMatchObject({ diff: -20, realized: true });
  });
  it('does not divide by a $0 cost', () => {
    expect(pnl(card({ buyPrice: 0, marketValue: 10 })).pct).toBe(0);
  });
});

describe('isDemoCard', () => {
  it('recognizes every old demo card', () => {
    expect(seed.every(isDemoCard)).toBe(true);
  });
  it('never matches a card the user added (ids are time-based)', () => {
    const id = `cv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // same as addCard
    expect(isDemoCard({ id })).toBe(false);
    expect(isDemoCard({ id: 'cv-0' + Date.now().toString(36) })).toBe(false);
  });
});

describe('annualized ROI label', () => {
  it('does not annualize short holds (a +81% flip in 33 days showed as +72,437%)', () => {
    expect(annualized(0.814, 33)).toBe('Held under 90 days');
  });
  it('annualizes longer holds', () => {
    expect(annualized(0.762, 543)).toBe('+46% annualized');
    expect(annualized(-0.2, 365)).toBe('−20% annualized');
  });
  it('caps absurd figures', () => {
    expect(annualized(5, 90)).toBe('Over +999% annualized');
  });
});

describe('summarize', () => {
  const cards = [
    card({ marketValue: 150 }),                                                    // held, +50
    card({ status: 'Listed', marketValue: 80, askingPrice: 120 }),                 // held, -20
    card({ status: 'Sold', soldPrice: 130, soldDate: '2026-01-31' }),              // +30 over 30 days
    card({ status: 'Sold', soldPrice: 90, soldDate: '2026-03-02', buyPrice: 100 }), // -10 over 60 days
  ];
  const s = summarize(cards);

  it('splits held and sold cards', () => {
    expect(s).toMatchObject({ count: 4, heldCount: 2, soldCount: 2, listedCount: 1, listedValue: 120 });
  });
  it('computes unrealized P&L on held cards only', () => {
    expect(s).toMatchObject({ cost: 200, value: 230, unrealized: 30 });
    expect(s.unrealizedPct).toBeCloseTo(0.15);
  });
  it('computes realized P&L, revenue, win rate and average hold on sold cards', () => {
    expect(s).toMatchObject({ realized: 20, revenue: 220, winRate: 0.5, totalPnl: 50 });
    expect(s.realizedPct).toBeCloseTo(0.1);
    expect(s.avgHold).toBeCloseTo(45, 0);
  });
  it('is all zeros for an empty vault instead of NaN', () => {
    const e = summarize([]);
    for (const k of ['cost', 'value', 'unrealized', 'unrealizedPct', 'realized', 'realizedPct', 'winRate', 'avgHold', 'totalPnl']) expect(e[k]).toBe(0);
  });
});

describe('monthlyFlips', () => {
  it('gives 12 months ending this month', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 22, 12));
    const m = monthlyFlips([]);
    expect(m).toHaveLength(12);
    expect(m[0].key).toBe('2025-12');
    expect(m.at(-1).key).toBe('2026-11');
  });
  it('still ends on this month on the 1st (it used to slip back a month)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 1, 9));
    expect(monthlyFlips([]).at(-1).key).toBe('2026-11');
  });
  it('adds each sale to its month', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 22, 12));
    const m = monthlyFlips([card({ status: 'Sold', soldPrice: 130, soldDate: '2026-11-03' }), card({ status: 'Sold', soldPrice: 60, soldDate: '2026-11-20' })]);
    expect(m.at(-1)).toMatchObject({ profit: -10, revenue: 190, sales: 2 });
  });
});

describe('portfolioSeries', () => {
  it('moves a sold card from holdings into realized profit after it sells', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 3, 1, 12));
    const pts = portfolioSeries([card({ status: 'Sold', buyDate: '2026-01-01', soldPrice: 160, soldDate: '2026-02-01' })]);
    expect(pts[0]).toMatchObject({ cost: 100, realized: 0 });
    expect(pts.at(-1)).toMatchObject({ cost: 0, value: 0, realized: 60, equity: 60 });
  });
  it('ends at today with held cards at their market value', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 3, 1, 12));
    const pts = portfolioSeries([card({ buyDate: '2026-01-01', marketValue: 250 })]);
    expect(pts.at(-1)).toMatchObject({ value: 250, cost: 100 });
  });
  it('is empty with no cards', () => {
    expect(portfolioSeries([])).toEqual([]);
  });
});

describe('allocation', () => {
  it('sums held market value by sport and skips sports with no cards', () => {
    const a = allocation([card({ marketValue: 50 }), card({ marketValue: 70 }), card({ sport: 'Baseball', status: 'Sold', soldPrice: 9, soldDate: '2026-02-01' })]);
    expect(a).toEqual([{ name: 'Football', value: 120, count: 2 }]);
  });
});
