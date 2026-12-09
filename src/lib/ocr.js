// Reads the text on a card photo, entirely in the browser: the photo never leaves the device.
// The reading engine (tesseract.js, a few MB) downloads the first time someone scans, then the
// browser keeps it, so the app itself stays small.

let workerPromise = null;
let reportProgress = null; // the scan in progress gets the engine's progress updates

function getWorker() {
  if (!workerPromise) {
    workerPromise = import('tesseract.js')
      .then(({ createWorker }) => createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') reportProgress?.({ stage: 'reading', progress: m.progress });
          else reportProgress?.({ stage: 'loading', progress: m.progress });
        },
      }))
      .catch((err) => { workerPromise = null; throw err; });
  }
  return workerPromise;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not open that photo.')); };
    img.src = url;
  });
}

/** Grayscale, contrast-stretched copy of the photo, turned by `turns` quarter turns. */
function prepare(img, turns) {
  const long = 2000; // big enough for small print, quick enough on a phone
  const scale = Math.min(2, long / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const sideways = turns % 2 === 1;
  const canvas = document.createElement('canvas');
  canvas.width = sideways ? h : w;
  canvas.height = sideways ? w : h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < px.length; i += 4) {
    const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    px[i] = g;
    if (g < lo) lo = g;
    if (g > hi) hi = g;
  }
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < px.length; i += 4) {
    const g = ((px[i] - lo) * 255) / range;
    px[i] = px[i + 1] = px[i + 2] = g;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

const score = ({ text, confidence }) => (confidence || 0) * Math.min(1, (text.match(/[A-Za-z]{3,}/g) || []).length / 12);

// Two layout modes, because each misses things the other catches on a busy card: "auto page" (3)
// reads text in blocks such as a name bar; "sparse text" (11) finds lone bits like RC or 07/10.
// (tesseract.js's own default treats the photo as one paragraph, which drops big lettering and
// merges a slab label's columns.)
const MODES = ['3', '11'];

async function readBothWays(worker, canvas) {
  const lines = [];
  const seen = new Set();
  let confidence = 0;
  for (const mode of MODES) {
    await worker.setParameters({ tessedit_pageseg_mode: mode });
    const { data } = await worker.recognize(canvas);
    confidence = Math.max(confidence, data.confidence || 0);
    for (const raw of (data.text || '').split('\n')) {
      const line = raw.trim();
      const key = line.toUpperCase().replace(/\s+/g, ' ');
      if (line && !seen.has(key)) { seen.add(key); lines.push(line); }
    }
  }
  return { text: lines.join('\n'), confidence };
}

/**
 * Returns { text, confidence } for the clearest reading of the photo. If the photo reads poorly
 * (often a sideways card back), it also tries it turned a quarter turn each way.
 */
export async function readCardText(file, onProgress) {
  reportProgress = onProgress;
  const img = await loadImage(file);
  const worker = await getWorker();
  let best = null;
  for (const turns of [0, 1, 3]) {
    const result = await readBothWays(worker, prepare(img, turns));
    if (!best || score(result) > score(best)) best = result;
    if (turns === 0 && best.confidence >= 65 && score(best) >= 25) break; // upright and readable: done
  }
  return best;
}
