import { SPORTS, valueOf } from './cards';
import { today } from './format';

const DAY = 86400000;
const t = (d) => new Date(`${d}T12:00:00`).getTime();

export function summarize(cards) {
  const held = cards.filter((c) => c.status !== 'Sold');
  const sold = cards.filter((c) => c.status === 'Sold');
  const cost = held.reduce((s, c) => s + (c.buyPrice || 0), 0);
  const value = held.reduce((s, c) => s + valueOf(c), 0);
  const realized = sold.reduce((s, c) => s + (c.soldPrice - c.buyPrice), 0);
  const soldCost = sold.reduce((s, c) => s + c.buyPrice, 0);
  const revenue = sold.reduce((s, c) => s + c.soldPrice, 0);
  const wins = sold.filter((c) => c.soldPrice > c.buyPrice).length;
  const holdDays = sold.map((c) => (t(c.soldDate) - t(c.buyDate)) / DAY);
  return {
    count: cards.length,
    heldCount: held.length,
    soldCount: sold.length,
    listedCount: cards.filter((c) => c.status === 'Listed').length,
    gradingCount: cards.filter((c) => c.status === 'Grading').length,
    listedValue: cards.filter((c) => c.status === 'Listed').reduce((s, c) => s + (c.askingPrice || 0), 0),
    cost, value,
    unrealized: value - cost,
    unrealizedPct: cost ? (value - cost) / cost : 0,
    realized, revenue,
    realizedPct: soldCost ? realized / soldCost : 0,
    winRate: sold.length ? wins / sold.length : 0,
    avgHold: holdDays.length ? holdDays.reduce((a, b) => a + b, 0) / holdDays.length : 0,
    totalPnl: realized + (value - cost),
  };
}

/**
 * Weekly portfolio series. A held card's value is interpolated linearly from its buy price
 * to today's market value; a sold card leaves the portfolio and its profit lands in "realized".
 */
export function portfolioSeries(cards) {
  if (!cards.length) return [];
  const now = t(today());
  const first = Math.min(...cards.map((c) => t(c.buyDate)));
  const pts = [];
  for (let d = first; d <= now + DAY * 3; d += DAY * 7) {
    const day = Math.min(d, now);
    let value = 0, cost = 0, realized = 0;
    for (const c of cards) {
      const b = t(c.buyDate);
      if (b > day) continue;
      const end = c.status === 'Sold' ? t(c.soldDate) : now;
      if (c.status === 'Sold' && end <= day) { realized += c.soldPrice - c.buyPrice; continue; }
      const target = valueOf(c);
      const f = end > b ? Math.min(1, (day - b) / (end - b)) : 1;
      value += c.buyPrice + (target - c.buyPrice) * f;
      cost += c.buyPrice;
    }
    pts.push({ t: day, value: Math.round(value), cost: Math.round(cost), realized: Math.round(realized), equity: Math.round(value + realized) });
    if (day === now) break;
  }
  return pts;
}

export function monthlyFlips(cards, months = 12) {
  const now = new Date(`${today()}T12:00:00`);
  const buckets = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-US', { month: 'short' }), profit: 0, revenue: 0, sales: 0 });
  }
  for (const c of cards) {
    if (c.status !== 'Sold' || !c.soldDate) continue;
    const b = buckets.find((x) => x.key === c.soldDate.slice(0, 7));
    if (!b) continue;
    b.profit += c.soldPrice - c.buyPrice;
    b.revenue += c.soldPrice;
    b.sales += 1;
  }
  return buckets;
}

export function allocation(cards) {
  const held = cards.filter((c) => c.status !== 'Sold');
  return SPORTS.map((sport) => {
    const cs = held.filter((c) => c.sport === sport);
    return { name: sport, value: cs.reduce((s, c) => s + valueOf(c), 0), count: cs.length };
  }).filter((x) => x.count);
}
