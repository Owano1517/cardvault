import { daysBetween, pct, today } from './format';

export const STATUSES = ['Owned', 'Listed', 'Grading', 'Sold'];
export const SPORTS = ['Basketball', 'Football', 'Baseball', 'Hockey', 'Soccer', 'Other'];
export const GRADES = ['Raw', 'PSA 10', 'PSA 9', 'PSA 8', 'BGS 10', 'BGS 9.5', 'BGS 9', 'SGC 10', 'SGC 9.5', 'CGC 10', 'CGC 9.5'];

/** Current value of a card: realized price if sold, otherwise the tracked market value. */
export const valueOf = (c) => (c.status === 'Sold' ? c.soldPrice ?? 0 : c.marketValue ?? c.askingPrice ?? c.buyPrice ?? 0);

export function pnl(c) {
  const v = valueOf(c);
  const diff = v - (c.buyPrice || 0);
  return { value: v, diff, pct: c.buyPrice ? diff / c.buyPrice : 0, realized: c.status === 'Sold' };
}

export const heldDays = (c) => daysBetween(c.buyDate, c.soldDate || today());

export const isGraded = (c) => c.condition && c.condition !== 'Raw';

// Annualizing a short hold turns a quick +80% flip into "+72,000% a year", so only do it
// once a card has been held long enough for the figure to mean something.
const MIN_ANNUALIZE_DAYS = 90;
export function annualized(roi, days) {
  if (days < MIN_ANNUALIZE_DAYS) return `Held under ${MIN_ANNUALIZE_DAYS} days`;
  const a = Math.pow(1 + roi, 365 / days) - 1;
  return a > 9.99 ? 'Over +999% annualized' : `${pct(a, { digits: 0 })} annualized`;
}

// The old built-in demo cards all had ids like "cv-0052". Cards you add get longer, time-based ids.
export const isDemoCard = (c) => /^cv-\d{4}$/.test(c.id);
