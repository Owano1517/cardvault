// CardVault scan server (Cloudflare Worker). Keeps the CardSight AI key (CARDSIGHT_API_KEY) off the phone.
//   POST /identify      multipart "image"  -> which card it is (plus its sport)
//   GET  /price/:id     ?parallel=<id>     -> recent eBay auction sales, summed up: average, median, count
//   GET  /image/:id                         -> the card's catalog picture
// Prices, pictures and the sport list are cached, so asking again doesn't use up CardSight calls.

const API = 'https://api.cardsight.ai/v1';
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const ID = /^[A-Za-z0-9-]{6,64}$/;
const DAY = 86400;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

class Upstream extends Error {
  constructor(status, detail = '') { super(`Card database error (${status})${detail ? `: ${detail}` : ''}`); this.status = status; }
}

// CardSight's own reason for a refusal, kept short.
async function reason(res) {
  const body = await res.json().catch(() => null);
  const msg = body?.message || body?.error?.message || body?.error || body?.messages?.[0]?.message || '';
  return typeof msg === 'string' ? msg.slice(0, 200) : '';
}

// Calls CardSight, keeping successful answers in Cloudflare's cache for `ttl` seconds.
async function cardsight(env, path, { ttl = 0, raw = false } = {}) {
  const cache = ttl ? globalThis.caches?.default : null;
  const key = new Request(`https://cache.cardvault/${path}`);
  const hit = cache && (await cache.match(key));
  const res = hit || (await fetch(`${API}/${path}`, { headers: { 'X-API-Key': env.CARDSIGHT_API_KEY } }));
  if (!res.ok) throw new Upstream(res.status, await reason(res));
  if (cache && !hit) await cache.put(key, new Response(res.clone().body, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/json', 'Cache-Control': `max-age=${ttl}` } }));
  return raw ? res : res.json();
}

const OUR_SPORTS = ['Baseball', 'Basketball', 'Football', 'Hockey', 'Soccer'];
const OTHER = /pok[eé]mon|magic|one piece|marvel|disney|mma|ufc|wrestling|racing|golf|tennis|boxing|lorcana|yu-?gi-?oh|star wars/i;

export function sportFor(segment) {
  const name = `${segment?.name || ''} ${segment?.shortname || ''}`;
  const ours = OUR_SPORTS.find((s) => new RegExp(`\\b${s}\\b`, 'i').test(name));
  return ours || (OTHER.test(name) ? 'Other' : null);
}

async function sportsById(env) {
  try {
    const data = await cardsight(env, 'catalog/segments?take=100', { ttl: 7 * DAY });
    return new Map((data.segments || []).map((s) => [s.id, sportFor(s)]));
  } catch {
    return new Map(); // the sport is a nice-to-have; never fail a scan over it
  }
}

// Recent sales -> one summary. Uses the last 90 days when there are at least 3 sales, otherwise the whole year.
export function summarize(records, now = Date.now()) {
  const sales = (records || [])
    .filter((r) => r.price > 0 && (!r.listing_type || r.listing_type === 'auction'))
    .map((r) => ({ price: r.price, time: r.date ? Date.parse(r.date) : NaN }))
    .sort((a, b) => (b.time || 0) - (a.time || 0));
  if (!sales.length) return null;
  const recent = sales.filter((s) => now - s.time <= 90 * DAY * 1000);
  const used = recent.length >= 3 ? recent : sales;
  const prices = used.map((s) => s.price).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  const round = (n) => Math.round(n * 100) / 100;
  return {
    average: round(prices.reduce((a, b) => a + b, 0) / prices.length),
    median: round(prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2),
    low: prices[0],
    high: prices[prices.length - 1],
    count: prices.length,
    days: used === recent ? 90 : 365,
    lastSale: Number.isFinite(sales[0].time) ? new Date(sales[0].time).toISOString().slice(0, 10) : null,
  };
}

const COMPANY = { PSA: 'PSA', BGS: 'BGS', BECKETT: 'BGS', SGC: 'SGC', CGC: 'CGC', CSG: 'CGC' };

export function pricingSummary(data) {
  const graded = {};
  for (const company of data?.graded || []) {
    const name = COMPANY[String(company.company_name || '').toUpperCase().replace(/[^A-Z]/g, '')];
    if (!name) continue;
    for (const g of company.grades || []) {
      const s = summarize(g.records);
      if (s && g.grade_value != null) graded[`${name} ${Number(g.grade_value)}`] = s;
    }
  }
  return { raw: summarize(data?.raw?.records), graded, currency: 'USD', source: 'eBay sold auctions' };
}

async function identify(request, env, headers) {
  let image;
  try {
    image = (await request.formData()).get('image');
  } catch {
    return json({ error: 'Send the photo as form data.' }, 400, headers);
  }
  if (!image || typeof image === 'string') return json({ error: 'No photo was sent.' }, 400, headers);
  if (image.size > MAX_BYTES) return json({ error: 'That photo is too large.' }, 413, headers);
  if (image.type && !TYPES.includes(image.type)) return json({ error: 'That file isn’t a photo.' }, 415, headers);

  const form = new FormData();
  form.append('image', image, 'card.jpg');
  const res = await fetch(`${API}/identify/card`, { method: 'POST', headers: { 'X-API-Key': env.CARDSIGHT_API_KEY }, body: form });
  if (!res.ok) throw new Upstream(res.status, await reason(res));
  const data = await res.json();
  const detections = data.detections || [];
  const sports = detections.some((d) => d.card?.segmentId) ? await sportsById(env) : new Map();
  return json({
    detections: detections.map(({ confidence, card, grading }) => ({ confidence, card, grading, sport: sports.get(card?.segmentId) || null })),
  }, 200, headers);
}

async function price(id, url, env, headers) {
  const parallel = url.searchParams.get('parallel');
  const q = new URLSearchParams({ period: '1y', listing_type: 'auction', limit: '100', parallel_id: parallel && ID.test(parallel) ? parallel : 'null' });
  const data = await cardsight(env, `pricing/${id}?${q}`, { ttl: DAY / 2 });
  return json(pricingSummary(data), 200, { ...headers, 'Cache-Control': 'max-age=3600' });
}

async function picture(id, env, headers) {
  const res = await cardsight(env, `images/cards/${id}?format=raw`, { ttl: 30 * DAY, raw: true });
  return new Response(res.body, { status: 200, headers: { ...headers, 'Content-Type': res.headers.get('Content-Type') || 'image/jpeg', 'Cache-Control': `max-age=${7 * DAY}` } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = cors(request.headers.get('Origin'), env);
    if (!headers) return json({ error: 'Not allowed' }, 403, {});
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (!env.CARDSIGHT_API_KEY) return json({ error: 'The scan server has no CardSight key yet.' }, 500, headers);

    const [, route, id] = url.pathname.split('/');
    try {
      if (route === 'identify' && request.method === 'POST' && !id) return await identify(request, env, headers);
      if (request.method === 'GET' && id && ID.test(id)) {
        if (route === 'price') return await price(id, url, env, headers);
        if (route === 'image') return await picture(id, env, headers);
      }
      return json({ error: 'Not found' }, 404, headers);
    } catch (err) {
      if (!(err instanceof Upstream)) return json({ error: 'Couldn’t reach the card database.' }, 502, headers);
      if (err.status === 429 || err.status === 402) return json({ error: 'Card database limit reached.' }, 429, headers);
      if (err.status === 404) return json({ error: 'Not found in the card database.' }, 404, headers);
      return json({ error: err.message }, 502, headers);
    }
  },
};
