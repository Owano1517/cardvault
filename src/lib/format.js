const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdCompact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });

export function money(v, { cents, compact, sign } = {}) {
  if (v == null || Number.isNaN(v)) return '—';
  const abs = Math.abs(v);
  const f = compact && abs >= 10000 ? usdCompact : cents || (abs < 100 && abs % 1 !== 0) ? usd2 : usd0;
  const s = f.format(abs);
  if (sign) return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}`;
  return v < 0 ? `−${s}` : s;
}

export function pct(v, { sign = true, digits = 1 } = {}) {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = `${Math.abs(v * 100).toFixed(digits)}%`;
  return sign ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}` : s;
}

export function date(d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!d) return '—';
  return new Date(`${d}T12:00:00`).toLocaleDateString('en-US', opts);
}

/** A Date (or timestamp) as YYYY-MM-DD in the user's local time zone. */
export const isoDay = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const today = () => isoDay(Date.now());

export const daysBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000));

export const tone = (v) => (v > 0 ? 'text-gain' : v < 0 ? 'text-loss' : 'text-muted');

/** "1 card", "3 cards". */
export const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;

export const cardTitle = (c) => `${c.year} ${c.set} ${c.player}`;
export const cardSubtitle = (c) => [c.parallel, c.cardNumber && `#${c.cardNumber}`].filter(Boolean).join(' · ');
