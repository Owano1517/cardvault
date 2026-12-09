import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { pricingSummary, sportFor, summarize } from './index';

const env = { CARDSIGHT_API_KEY: 'test-key', ALLOWED_ORIGINS: 'https://owano1517.github.io' };
const ORIGIN = 'https://owano1517.github.io';
const post = (body, origin = ORIGIN) => new Request('https://scan.example/identify', { method: 'POST', headers: { Origin: origin }, body });
const photo = () => { const f = new FormData(); f.append('image', new Blob(['x'], { type: 'image/jpeg' }), 'card.jpg'); return f; };

afterEach(() => vi.unstubAllGlobals());

describe('scan server', () => {
  it('forwards the photo with the key and returns only the detections', async () => {
    const fetchMock = vi.fn(async () => Response.json({ success: true, requestId: 'r', detections: [{ confidence: 'High', card: { name: 'A' }, zIndex: 0 }] }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await worker.fetch(post(photo()), env);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(await res.json()).toEqual({ detections: [{ confidence: 'High', card: { name: 'A' }, sport: null }] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.cardsight.ai/v1/identify/card');
    expect(init.headers['X-API-Key']).toBe('test-key');
    expect(init.body.get('image')).toBeTruthy();
  });
  it('refuses other sites without calling CardSight', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    expect((await worker.fetch(post(photo(), 'https://evil.example'), env)).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('answers the browser’s preflight', async () => {
    const res = await worker.fetch(new Request('https://scan.example/identify', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env);
    expect(res.status).toBe(204);
  });
  it('rejects a request with no photo, and reports the monthly limit', async () => {
    expect((await worker.fetch(post(new FormData()), env)).status).toBe(400);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    expect((await worker.fetch(post(photo()), env)).status).toBe(429);
  });
});

const get = (path) => new Request(`https://scan.example${path}`, { headers: { Origin: ORIGIN } });

describe('sports', () => {
  it('names the sport of a match from its segment', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => (String(url).includes('segments')
      ? Response.json({ segments: [{ id: 's1', name: 'Soccer', shortname: 'soccer' }] })
      : Response.json({ detections: [{ confidence: 'High', card: { name: 'Jude Bellingham', segmentId: 's1' } }] }))));
    const res = await worker.fetch(post(photo()), env);
    expect((await res.json()).detections[0].sport).toBe('Soccer');
  });
  it('maps segment names to CardVault sports', () => {
    expect(sportFor({ name: 'Hockey' })).toBe('Hockey');
    expect(sportFor({ name: 'Pokémon' })).toBe('Other');
    expect(sportFor({ name: 'Magic: The Gathering', shortname: 'magic' })).toBe('Other');
    expect(sportFor({ name: 'Mystery' })).toBeNull();
  });
});

describe('prices', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');
  const sale = (price, daysAgo, listing_type = 'auction') => ({ price, listing_type, date: new Date(now - daysAgo * 864e5).toISOString() });
  it('averages recent sold auctions, ignoring Buy It Now asks', () => {
    expect(summarize([sale(10, 5), sale(20, 10), sale(30, 20), sale(999, 3, 'fixed'), sale(500, 200)], now))
      .toEqual({ average: 20, median: 20, low: 10, high: 30, count: 3, days: 90, lastSale: '2026-12-04' });
  });
  it('uses the whole year when there are few recent sales', () => {
    expect(summarize([sale(10, 5), sale(30, 200)], now)).toMatchObject({ average: 20, count: 2, days: 365 });
    expect(summarize([], now)).toBeNull();
  });
  it('groups graded sales by company and grade', () => {
    const s = pricingSummary({ raw: { records: [] }, graded: [{ company_name: 'PSA', grades: [{ grade_value: '10', records: [{ price: 100, listing_type: 'auction' }] }] }, { company_name: 'Beckett', grades: [{ grade_value: '9.5', records: [{ price: 50 }] }] }] });
    expect(s.raw).toBeNull();
    expect(Object.keys(s.graded)).toEqual(['PSA 10', 'BGS 9.5']);
    expect(s.graded['PSA 10'].average).toBe(100);
  });
  it('asks CardSight for a year of base-card auctions, or the matched parallel', async () => {
    const fetchMock = vi.fn(async () => Response.json({ raw: { records: [] }, graded: [] }));
    vi.stubGlobal('fetch', fetchMock);
    expect((await worker.fetch(get('/price/card-123'), env)).status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.cardsight.ai/v1/pricing/card-123?period=1y&listing_type=auction&limit=100&parallel_id=null');
    await worker.fetch(get('/price/card-123?parallel=par-456'), env);
    expect(fetchMock.mock.calls[1][0]).toContain('parallel_id=par-456');
  });
});

describe('pictures', () => {
  it('passes the catalog picture through, and 404s when there is none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('JPEG', { headers: { 'Content-Type': 'image/jpeg' } })));
    const res = await worker.fetch(get('/image/card-123'), env);
    expect(res.headers.get('Content-Type')).toBe('image/jpeg');
    expect(await res.text()).toBe('JPEG');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    expect((await worker.fetch(get('/image/card-123'), env)).status).toBe(404);
  });
  it('rejects odd ids', async () => {
    expect((await worker.fetch(get('/image/../secret'), env)).status).toBe(404);
  });
});
