import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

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
    expect(await res.json()).toEqual({ detections: [{ confidence: 'High', card: { name: 'A' } }] });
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
