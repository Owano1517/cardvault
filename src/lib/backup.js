import { pnl } from './cards';

/** True when `d` looks like a list of saved cards (what the app stores and what a backup holds). */
export const isCardList = (d) => Array.isArray(d) && d.every((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.player === 'string');

/** The vault as a backup file: everything, photos included, so it can be restored exactly. */
export function backupJson(cards, now = new Date()) {
  return JSON.stringify({ app: 'CardVault', version: 1, exportedAt: now.toISOString(), cards }, null, 2);
}

/** Reads a backup file's text. Returns { cards, exportedAt } or throws an Error with a message for the user. */
export function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('That file isn’t a CardVault backup (it isn’t valid JSON).'); }
  const cards = Array.isArray(data) ? data : data?.cards;
  if (!isCardList(cards)) throw new Error('That file isn’t a CardVault backup (no card list found).');
  if (new Set(cards.map((c) => c.id)).size !== cards.length) throw new Error('That backup has duplicate cards in it, so it wasn’t restored.');
  return { cards, exportedAt: Array.isArray(data) ? null : data.exportedAt ?? null };
}

const CSV_COLUMNS = [
  ['Player', (c) => c.player],
  ['Year', (c) => c.year],
  ['Set', (c) => c.set],
  ['Card #', (c) => c.cardNumber],
  ['Parallel', (c) => c.parallel],
  ['Sport', (c) => c.sport],
  ['Condition', (c) => c.condition],
  ['Status', (c) => c.status],
  ['Rookie', (c) => (c.rookie ? 'Yes' : 'No')],
  ['Auto', (c) => (c.auto ? 'Yes' : 'No')],
  ['Buy price', (c) => c.buyPrice],
  ['Buy date', (c) => c.buyDate],
  ['Market value', (c) => (c.status === 'Sold' ? null : c.marketValue)],
  ['Asking price', (c) => (c.status === 'Listed' ? c.askingPrice : null)],
  ['Sold price', (c) => (c.status === 'Sold' ? c.soldPrice : null)],
  ['Sold date', (c) => (c.status === 'Sold' ? c.soldDate : null)],
  ['Profit', (c) => Math.round(pnl(c).diff * 100) / 100],
  ['Profit type', (c) => (c.status === 'Sold' ? 'Realized' : 'Unrealized')],
  ['Notes', (c) => c.notes],
];

function cell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  let s = String(v);
  // Text starting with = + - @ would run as a formula in Excel or Sheets; a leading ' keeps it as text.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Cards as a spreadsheet (CSV) with one row per card. */
export function toCsv(cards) {
  return [CSV_COLUMNS.map(([h]) => h), ...cards.map((c) => CSV_COLUMNS.map(([, get]) => get(c)))]
    .map((row) => row.map(cell).join(','))
    .join('\r\n');
}

/** Saves text as a file through the browser's normal download. */
export function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
