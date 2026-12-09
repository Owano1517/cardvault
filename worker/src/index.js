// CardVault scan server (Cloudflare Worker).
// POST /identify with a multipart "image" field -> CardSight AI's card identification.
// The CardSight key lives here as a secret (CARDSIGHT_API_KEY), never in the app.

const CARDSIGHT = 'https://api.cardsight.ai/v1/identify/card';
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = cors(request.headers.get('Origin'), env);
    if (!headers) return json({ error: 'Not allowed' }, 403, {});
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (url.pathname !== '/identify' || request.method !== 'POST') return json({ error: 'Not found' }, 404, headers);
    if (!env.CARDSIGHT_API_KEY) return json({ error: 'The scan server has no CardSight key yet.' }, 500, headers);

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
    let res;
    try {
      res = await fetch(CARDSIGHT, { method: 'POST', headers: { 'X-API-Key': env.CARDSIGHT_API_KEY }, body: form });
    } catch {
      return json({ error: 'Couldn’t reach the card database.' }, 502, headers);
    }
    if (res.status === 429 || res.status === 402) return json({ error: 'Card database limit reached.' }, 429, headers);
    if (!res.ok) return json({ error: `Card database error (${res.status})` }, 502, headers);
    const data = await res.json();
    // Pass on only what the app uses.
    return json({ detections: (data.detections || []).map(({ confidence, card, grading }) => ({ confidence, card, grading })) }, 200, headers);
  },
};
