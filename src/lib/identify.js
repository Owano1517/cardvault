import { GRADES } from './cards';

// Address of the small CardVault server that holds the CardSight key (see worker/). Empty = not set up yet.
export const IDENTIFY_URL = (import.meta.env.VITE_CARD_API_URL || '').replace(/\/$/, '');

/** Sends one photo to the card database. Returns CardSight's response, or throws. */
export async function identifyPhoto(blob, { signal } = {}) {
  const body = new FormData();
  body.append('image', blob, 'card.jpg');
  let res;
  try {
    res = await fetch(`${IDENTIFY_URL}/identify`, { method: 'POST', body, signal });
  } catch {
    throw new Error('it couldn’t be reached');
  }
  const data = await res.json().catch(() => null);
  if (res.status === 429) throw Object.assign(new Error('this month’s free lookups may be used up'), { code: 'limit' });
  if (!res.ok || !data) throw new Error(data?.error || `error ${res.status}`);
  return data;
}

const RANK = { High: 3, Medium: 2, Low: 1 };

/** The most confident detection that names a card, or null. Low-confidence guesses are ignored. */
export function bestMatch(response) {
  const found = (response?.detections || [])
    .filter((d) => d?.card?.name && RANK[d.confidence] >= 2)
    .sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || Number(!!b.card.id) - Number(!!a.card.id));
  return found[0] || null;
}

const COMPANY = { PSA: 'PSA', BGS: 'BGS', BECKETT: 'BGS', SGC: 'SGC', CGC: 'CGC', CSG: 'CGC' };

function gradeOf(grading) {
  const company = COMPANY[String(grading?.company?.name || '').toUpperCase().replace(/[^A-Z]/g, '')];
  const value = grading?.grade?.value;
  if (!company || value == null) return null;
  const label = `${company} ${Number(value)}`;
  return GRADES.includes(label) ? label : null;
}

const flat = (x) => (x == null ? '' : typeof x === 'string' ? x : JSON.stringify(x));

/** Turns a CardSight detection into CardVault form fields. Only fields it actually knows are returned. */
export function matchToFields(detection) {
  const card = detection?.card;
  if (!card?.name) return {};
  const out = { player: card.name.trim() };
  if (detection.sport) out.sport = detection.sport;
  if (card.year) out.year = String(card.year).trim();
  const maker = (card.manufacturer || '').trim();
  const release = (card.releaseName || '').trim();
  const set = release.toLowerCase().startsWith(maker.toLowerCase()) ? release : [maker, release].filter(Boolean).join(' ');
  if (set) out.set = set;
  if (card.number) out.cardNumber = String(card.number).replace(/^#/, '').trim();

  const parallel = (card.parallelSuggestions || []).find((p) => p.confidence === 'High');
  const numbered = parallel?.numberedTo || card.numberedTo;
  const name = parallel?.name || (card.setName && !/^base( set)?$/i.test(card.setName) ? card.setName : '');
  if (name || numbered) out.parallel = [name, numbered ? `/${numbered}` : ''].filter(Boolean).join(' ');

  const grade = gradeOf(detection.grading);
  if (grade) out.condition = grade;

  const tags = `${flat(card.attributes)} ${flat(card.description)} ${flat(card.setName)}`;
  if (/\bRC\b|rookie/i.test(tags)) out.rookie = true;
  if (/\bauto(graph)?s?\b|signature/i.test(tags)) out.auto = true;
  return out;
}

/** A one-line name for the matched card, for the "we found…" message. */
export function describeMatch(f) {
  return [f.year, f.set, f.player, f.cardNumber && `#${f.cardNumber}`, f.parallel && f.parallel !== 'Base' && f.parallel].filter(Boolean).join(' ');
}

/** CardSight's ids for the match: the card, and its parallel when that's a sure thing. */
export function matchIds(detection) {
  const parallel = (detection?.card?.parallelSuggestions || []).find((p) => p.confidence === 'High');
  return { catalogId: detection?.card?.id || null, parallelId: parallel?.id || null };
}

async function get(path) {
  let res;
  try {
    res = await fetch(`${IDENTIFY_URL}${path}`);
  } catch {
    throw new Error('it couldn’t be reached');
  }
  if (!res.ok) throw Object.assign(new Error((await res.json().catch(() => null))?.error || `error ${res.status}`), { status: res.status });
  return res;
}

/** Recent sold-auction prices for a card: { raw, graded: { 'PSA 10': {...} } }, each { average, median, count, days, lastSale }. */
export async function fetchPrices(catalogId, parallelId) {
  return (await get(`/price/${encodeURIComponent(catalogId)}${parallelId ? `?parallel=${encodeURIComponent(parallelId)}` : ''}`)).json();
}

/** The card's official picture as a Blob, or null if the database has none. */
export async function fetchPicture(catalogId) {
  try {
    return await (await get(`/image/${encodeURIComponent(catalogId)}`)).blob();
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

/** Picks the sales summary that fits the card's grade: that grade's sales if there are any, else raw sales. */
export function priceFor(prices, condition) {
  if (!prices) return null;
  const graded = condition && condition !== 'Raw' ? prices.graded?.[condition] : null;
  if (graded) return { ...graded, grade: condition };
  if (condition && condition !== 'Raw') return null; // raw prices would mislead for a slabbed card
  return prices.raw ? { ...prices.raw, grade: 'Raw' } : null;
}
