import { daysBetween, today } from './format';

export const STATUSES = ['Owned', 'Listed', 'Grading', 'Sold'];
export const SPORTS = ['Basketball', 'Football', 'Baseball'];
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
