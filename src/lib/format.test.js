import { afterEach, describe, expect, it, vi } from 'vitest';
import { daysBetween, isoDay, money, pct, plural, today } from './format';

afterEach(() => vi.useRealTimers());

describe('test setup', () => {
  it('runs away from UTC, so local-vs-UTC date bugs are visible', () => {
    expect(new Date(2026, 10, 22).getTimezoneOffset()).not.toBe(0);
  });
});

describe('money', () => {
  it('formats whole dollars without cents', () => {
    expect(money(1234)).toBe('$1,234');
    expect(money(0)).toBe('$0');
  });
  it('shows cents for small amounts that have them', () => {
    expect(money(49.44)).toBe('$49.44');
    expect(money(12.5)).toBe('$12.50');
  });
  it('can force cents', () => {
    expect(money(1234, { cents: true })).toBe('$1,234.00');
  });
  it('uses a real minus sign for negatives', () => {
    expect(money(-145)).toBe('−$145');
  });
  it('adds + or − when sign is requested, and nothing for zero', () => {
    expect(money(4262, { sign: true })).toBe('+$4,262');
    expect(money(-4, { sign: true })).toBe('−$4');
    expect(money(0, { sign: true })).toBe('$0');
  });
  it('compacts only large values', () => {
    expect(money(16500, { compact: true })).toBe('$16.5K');
    expect(money(9500, { compact: true })).toBe('$9,500');
  });
  it('shows a dash for missing values', () => {
    expect(money(null)).toBe('—');
    expect(money(undefined)).toBe('—');
    expect(money(NaN)).toBe('—');
  });
});

describe('pct', () => {
  it('formats with a sign and one decimal by default', () => {
    expect(pct(0.349)).toBe('+34.9%');
    expect(pct(-0.138)).toBe('−13.8%');
    expect(pct(0)).toBe('0.0%');
  });
  it('can drop the sign and decimals', () => {
    expect(pct(0.57, { sign: false, digits: 0 })).toBe('57%');
  });
  it('shows a dash for impossible ratios (e.g. dividing by a $0 cost)', () => {
    expect(pct(Infinity)).toBe('—');
    expect(pct(NaN)).toBe('—');
  });
});

describe('dates', () => {
  it('isoDay uses the local calendar day', () => {
    expect(isoDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(isoDay(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('today() stays on the local date late in the evening (was UTC, so it flipped to tomorrow)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 22, 21, 30)); // 9:30pm Nov 22 local = Nov 23 in UTC
    expect(today()).toBe('2026-11-22');
  });

  it('today() is correct just after midnight', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 23, 0, 5));
    expect(today()).toBe('2026-11-23');
  });

  it('daysBetween counts whole days and never goes negative', () => {
    expect(daysBetween('2026-05-19', '2026-09-22')).toBe(126);
    expect(daysBetween('2026-03-01', '2026-03-01')).toBe(0);
    expect(daysBetween('2026-03-10', '2026-03-01')).toBe(0);
  });
});

describe('plural', () => {
  it('says "1 card" but "0 cards" and "2 cards"', () => {
    expect(plural(1, 'card')).toBe('1 card');
    expect(plural(0, 'card')).toBe('0 cards');
    expect(plural(2, 'card')).toBe('2 cards');
  });
});
