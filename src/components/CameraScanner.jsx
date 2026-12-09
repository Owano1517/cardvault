import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, ImagePlus, RectangleHorizontal, RectangleVertical, RotateCcw, X } from 'lucide-react';

const SIDES = { front: 'Front', back: 'Back' };
const CARD = 2.5 / 3.5; // width / height of a standard card

/**
 * Full-screen camera with a card-shaped guide. Captures the front, then the back, and calls
 * onDone({ front, back }) with JPEG blobs cropped to the guide (back may be null if skipped).
 * Falls back to picking photos if the camera can't be opened.
 */
export default function CameraScanner({ onDone, onCancel }) {
  const video = useRef(null);
  const stage = useRef(null);
  const fileInput = useRef(null);
  const [side, setSide] = useState('front');
  const [shots, setShots] = useState({ front: null, back: null });
  const [preview, setPreview] = useState(null); // { blob, url } waiting for "Use photo"
  const [landscape, setLandscape] = useState(false);
  const [camera, setCamera] = useState('starting'); // starting | live | failed
  const [frame, setFrame] = useState(null);

  // Open the back camera.
  useEffect(() => {
    let stream;
    let cancelled = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera api');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play().catch(() => {});
        setCamera('live');
      } catch {
        if (!cancelled) setCamera('failed');
      }
    })();
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  // Size the card guide to fit the screen.
  useLayoutEffect(() => {
    const fit = () => {
      const el = stage.current;
      if (!el) return;
      const { width: w, height: h } = el.getBoundingClientRect();
      const ratio = landscape ? 1 / CARD : CARD;
      let fw = w * 0.86;
      let fh = fw / ratio;
      if (fh > h * 0.78) { fh = h * 0.78; fw = fh * ratio; }
      setFrame({ x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [landscape]);

  // Close on Escape, and stop the page behind from scrolling.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCancel();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); };
  }, [onCancel]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview.url), [preview]);

  // Crop what's inside the guide (plus a little margin) out of the full-resolution video frame.
  const capture = () => {
    const v = video.current;
    const el = stage.current;
    if (!v?.videoWidth || !frame || !el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    const scale = Math.max(w / v.videoWidth, h / v.videoHeight); // the video is shown "cover"
    const ox = (w - v.videoWidth * scale) / 2;
    const oy = (h - v.videoHeight * scale) / 2;
    const m = 0.06;
    const sx = Math.max(0, (frame.x - frame.w * m - ox) / scale);
    const sy = Math.max(0, (frame.y - frame.h * m - oy) / scale);
    const sw = Math.min(v.videoWidth - sx, (frame.w * (1 + 2 * m)) / scale);
    const sh = Math.min(v.videoHeight - sy, (frame.h * (1 + 2 * m)) / scale);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    canvas.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && setPreview({ blob, url: URL.createObjectURL(blob) }), 'image/jpeg', 0.9);
  };

  const accept = (blob) => {
    const next = { ...shots, [side]: blob };
    setShots(next);
    setPreview(null);
    if (side === 'front') setSide('back');
    else onDone(next);
  };

  const onPick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) setPreview({ blob: f, url: URL.createObjectURL(f) });
  };

  // Rendered at the top of the page so no parent's animation or overflow can box it in.
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={`Scan the ${side} of the card`}>
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)]">
        <button type="button" onClick={onCancel} className="grid size-10 place-items-center rounded-full bg-white/10" aria-label="Close scanner"><X className="size-5" /></button>
        <div className="flex items-center gap-2 text-sm">
          {Object.keys(SIDES).map((s, i) => (
            <span key={s} className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${side === s ? 'bg-white text-black' : shots[s] ? 'bg-white/20' : 'bg-white/10 text-white/60'}`}>
              {shots[s] && side !== s ? <Check className="size-3.5" /> : <span className="text-xs">{i + 1}</span>}{SIDES[s]}
            </span>
          ))}
        </div>
        <button type="button" onClick={() => setLandscape((l) => !l)} className="grid size-10 place-items-center rounded-full bg-white/10"
          aria-label={landscape ? 'Use a tall card guide' : 'Use a wide card guide'} title="Turn the guide for sideways cards">
          {landscape ? <RectangleVertical className="size-5" /> : <RectangleHorizontal className="size-5" />}
        </button>
      </div>

      <div ref={stage} className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${preview ? 'invisible' : ''}`} />
        {preview && <img src={preview.url} alt={`${SIDES[side]} of the card`} className="absolute inset-0 size-full object-contain" />}
        {!preview && frame && camera === 'live' && (
          <div className="pointer-events-none absolute rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
            style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }} />
        )}
        {!preview && camera === 'starting' && <p className="absolute inset-0 grid place-items-center text-sm text-white/70">Opening camera…</p>}
        {!preview && camera === 'failed' && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <div>
              <p className="font-medium">Couldn’t open the camera</p>
              <p className="mt-1 text-sm text-white/70">Allow camera access for this site in your browser settings, or pick a photo instead.</p>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-4">
        <p className="mb-4 text-center text-sm text-white/80">
          {preview ? 'Is the text sharp and free of glare?'
            : side === 'front' ? 'Line up the front of the card inside the frame'
              : 'Now flip it over and line up the back'}
        </p>
        {preview ? (
          <div className="flex justify-center gap-3">
            <button type="button" onClick={() => setPreview(null)} className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm"><RotateCcw className="size-4" />Retake</button>
            <button type="button" onClick={() => accept(preview.blob)} className="flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black">
              <Check className="size-4" />{side === 'front' ? 'Use photo, scan back' : 'Use photo'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 items-center">
            <button type="button" onClick={() => fileInput.current?.click()} className="flex flex-col items-center gap-1 justify-self-start text-xs text-white/80">
              <ImagePlus className="size-6" />Pick photo
            </button>
            <button type="button" onClick={capture} disabled={camera !== 'live'} aria-label={`Take photo of the ${side}`}
              className="grid size-[72px] place-items-center justify-self-center rounded-full border-4 border-white disabled:opacity-40">
              <span className="grid size-14 place-items-center rounded-full bg-white text-black"><Camera className="size-6" /></span>
            </button>
            {side === 'back' ? (
              <button type="button" onClick={() => onDone({ ...shots, back: null })} className="justify-self-end text-xs text-white/80">Skip back</button>
            ) : <span />}
          </div>
        )}
        <input ref={fileInput} type="file" accept="image/*" className="hidden" aria-label={`Photo of the ${side} of the card`} onChange={onPick} />
      </div>
    </div>,
    document.body,
  );
}
