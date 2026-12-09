import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Trash2, Check, ScanLine, Loader2 } from 'lucide-react';
import { useCards } from '../lib/store';
import { GRADES, SPORTS, STATUSES } from '../lib/cards';
import { money, today } from '../lib/format';
import { Combobox, Delta, Field, Modal, MoneyInput, PageHeader, Segmented, Select, useTitle } from '../components/ui';
import CardArt from '../components/CardArt';
import { parseCardText } from '../lib/scan';
import { IDENTIFY_URL, bestMatch, describeMatch, fetchPicture, fetchPrices, identifyPhoto, matchIds, matchToFields, priceFor } from '../lib/identify';
import CameraScanner from '../components/CameraScanner';
import NotFound from './NotFound';

const SET_SUGGESTIONS = ['Panini Prizm', 'Panini Select', 'Donruss Optic', 'Panini Mosaic', 'Panini Contenders', 'National Treasures', 'Topps Chrome', 'Topps Chrome Update', 'Bowman Chrome', 'Bowman Draft', "Bowman's Best", 'Topps Finest', 'Topps Series 1'];
const PARALLEL_SUGGESTIONS = ['Base', 'Silver', 'Holo', 'Refractor', 'Prism Refractor', 'Hyper', 'Green /99', 'Blue /199', 'Orange /49', 'Gold /10', 'Black 1/1', 'Superfractor 1/1', '1st Bowman Chrome', 'Rookie Ticket Auto'];

// Fields in the order they appear, so a failed save can jump to the first one that needs fixing.
const FIELD_ORDER = ['player', 'year', 'set', 'buyPrice', 'buyDate', 'askingPrice', 'soldPrice', 'soldDate'];

const EMPTY = {
  player: '', year: String(new Date().getFullYear()), set: '', cardNumber: '', parallel: 'Base', sport: 'Basketball',
  condition: 'Raw', rookie: false, auto: false, photo: null,
  buyPrice: null, buyDate: today(), marketValue: null, askingPrice: null, soldPrice: null, soldDate: null,
  status: 'Owned', notes: '', catalogId: null, catalogParallelId: null, priceCheck: null,
};

function resizeImage(file, max = 800) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        // WebP is much smaller than JPEG at the same quality; browsers that can't write it fall back to JPEG.
        const webp = canvas.toDataURL('image/webp', 0.8);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function Section({ title, desc, children }) {
  return (
    <section className="panel relative p-6 focus-within:z-10">
      <h2 className="font-semibold">{title}</h2>
      {desc && <p className="mt-0.5 text-xs text-muted">{desc}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${checked ? 'border-accent/50 bg-accent/10 text-fg' : 'border-line bg-ink-900 text-muted hover:text-fg'}`}>
      <span className={`grid size-4 place-items-center rounded-[5px] border transition ${checked ? 'border-accent bg-accent' : 'border-line-strong'}`}>
        {checked && <Check className="size-3 text-white" strokeWidth={3} />}
      </span>
      {label}
    </button>
  );
}

const FIELD_NAMES = { player: 'Player', year: 'Year', set: 'Set', cardNumber: 'Card #', parallel: 'Parallel', condition: 'Grade', sport: 'Sport', rookie: 'Rookie', auto: 'Auto', marketValue: 'Market value', photo: 'Photo' };

export function PriceLine({ price, missing }) {
  if (!price) return missing ? <p className="mt-2 text-xs text-muted">{missing}</p> : null;
  return (
    <p className="mt-2">
      <span className="text-muted">Average sale{price.grade !== 'Raw' ? ` (${price.grade})` : ' (raw)'}: </span>
      <span className="font-semibold tabular-nums">{money(price.average)}</span>
      <span className="block text-xs text-muted">
        {price.count} sold on eBay in the last {price.days === 90 ? '90 days' : 'year'} · median {money(price.median)} · range {money(price.low)}–{money(price.high)}
      </span>
    </p>
  );
}

function ScanPanel({ scan, onOpen }) {
  const working = scan.status === 'working';
  const pct = Math.round((scan.progress || 0) * 100);
  const busy = scan.stage === 'matching' ? 'Looking up card…' : scan.stage === 'reading' ? `Reading… ${pct}%` : 'Getting ready…';
  return (
    <section className="panel p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><ScanLine className="size-4 text-accent" />Scan a card</h2>
          <p className="mt-0.5 text-xs text-muted">Scan the front, then the back, and we’ll look the card up and fill in the details. Works on slabs too.</p>
        </div>
        <button type="button" disabled={working} onClick={onOpen} className="btn-primary shrink-0">
          {working ? <Loader2 className="size-4 animate-spin" /> : <ScanLine className="size-4" />}
          {working ? busy : scan.status === 'done' ? 'Scan again' : 'Scan card'}
        </button>
      </div>
      <div aria-live="polite">
        {working && scan.stage === 'loading' && <p className="mt-4 text-xs text-dim">The first scan downloads the card reader (a few MB). After that it starts right away.</p>}
        {scan.status === 'done' && scan.match && (
          <div className="mt-4 flex gap-4 rounded-xl border border-gain/30 bg-gain/10 p-4 text-sm">
            {scan.picture && <img src={scan.picture} alt="" className="h-28 w-auto shrink-0 rounded-md object-contain shadow" />}
            <div className="min-w-0">
              <p>Found <span className="font-medium">{scan.match}</span> in the card database{scan.confidence === 'Medium' ? ' (a likely match: double-check it)' : ''}.</p>
              <PriceLine price={scan.price} missing={scan.priceNote} />
            </div>
          </div>
        )}
        {scan.status === 'done' && (scan.filled.length ? (
          <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm">
            Filled <span className="font-medium">{scan.filled.map((k) => FIELD_NAMES[k]).join(', ')}</span>. Check them before saving.
          </p>
        ) : (
          <p className="mt-3 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">
            {scan.found ? 'What we found matched what you’d already entered, so nothing changed.' : 'Couldn’t pick out any card details. Try again with good light, the card filling the frame and no glare.'}
          </p>
        ))}
        {scan.status === 'done' && !scan.match && scan.lookup && (
          <p className="mt-3 text-xs text-dim">{scan.lookup}</p>
        )}
        {scan.status === 'error' && <p className="mt-4 rounded-xl border border-loss/30 bg-loss/10 px-4 py-3 text-sm text-loss">{scan.message}</p>}
        {scan.status === 'done' && scan.text?.trim() && (
          <details className="mt-3 text-xs text-dim">
            <summary className="cursor-pointer hover:text-muted">See the text we read</summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-ink-900 p-3 font-mono text-[11px] text-muted">{scan.text.trim()}</pre>
          </details>
        )}
      </div>
    </section>
  );
}

export default function CardForm() {
  const { id } = useParams();
  const { cards, addCard, updateCard } = useCards();
  const existing = id ? cards.find((c) => c.id === id) : null;
  const nav = useNavigate();
  useTitle(id ? (existing ? `Edit ${existing.player}` : 'Card not found') : 'Add card');
  // Go back if we came from inside the app; if the form was opened directly, don't leave the app.
  const goBack = () => (window.history.state?.idx > 0 ? nav(-1) : nav(existing ? `/card/${existing.id}` : '/collection', { replace: true }));
  const fileRef = useRef(null);
  const formRef = useRef(null);
  const [initial] = useState(() => ({ ...EMPTY, ...(existing || {}) }));
  const [form, setForm] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [photoError, setPhotoError] = useState(null);
  const [dragging, setDragging] = useState(false);

  const [scan, setScan] = useState({ status: 'idle', filled: [] });
  const [scanning, setScanning] = useState(false);
  const scanPhoto = useRef(null); // the photo a scan put in, which a database picture may replace
  const formNow = useRef(form);
  formNow.current = form;
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setScan((sc) => (sc.filled.includes(k) ? { ...sc, filled: sc.filled.filter((x) => x !== k) } : sc)); // edited by hand: no longer "scanned"
  };
  const setInput = (k) => (e) => set(k)(e.target.value);

  const errors = useMemo(() => {
    const e = {};
    if (!form.player.trim()) e.player = 'Player is required';
    if (!form.year.trim()) e.year = 'Year is required';
    if (!form.set.trim()) e.set = 'Set is required';
    if (!(form.buyPrice >= 0) || form.buyPrice === null) e.buyPrice = 'Enter what you paid';
    if (!form.buyDate) e.buyDate = 'Required';
    else if (form.buyDate > today()) e.buyDate = 'Can’t be in the future';
    if (form.status === 'Listed' && !(form.askingPrice > 0)) e.askingPrice = 'Set an asking price';
    if (form.status === 'Sold' && !(form.soldPrice > 0)) e.soldPrice = 'Enter the sale price';
    if (form.status === 'Sold' && !form.soldDate) e.soldDate = 'Required';
    if (form.status === 'Sold' && form.soldDate && form.buyDate && form.soldDate < form.buyDate) e.soldDate = 'Can’t be before purchase';
    if (form.status === 'Sold' && form.soldDate > today()) e.soldDate = 'Can’t be in the future';
    return e;
  }, [form]);

  // Leaving with unsaved changes (Cancel, any link in the app, reloading or closing the tab) asks first.
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const [leaving, setLeaving] = useState(null); // where to go if the changes are discarded
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    const onClick = (e) => {
      const a = e.target.closest?.('a[href]');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
      const url = new URL(a.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation(); // runs before the router's own click handling, so the link doesn't navigate
      // The router adds the app's base path (e.g. /cardvault) itself, so leave it off here.
      const base = import.meta.env.BASE_URL.replace(/\/$/, '');
      const path = base && url.pathname.startsWith(`${base}/`) ? url.pathname.slice(base.length) : url.pathname;
      setLeaving(path + url.search);
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
  const discard = () => { const to = leaving; setLeaving(null); to === 'back' ? goBack() : nav(to); };

  if (id && !existing) return <NotFound title="Card not found" />;

  // Looks the card up in the card database (front first, then the back if the front wasn't a sure
  // match) while the on-phone reader reads both sides; a database match wins over what was read.
  // Fills only fields that are still empty or at their defaults, so a scan never overwrites what you typed.
  const onScan = async ({ front, back }) => {
    setScanning(false);
    setScan({ status: 'working', stage: IDENTIFY_URL ? 'matching' : 'loading', progress: 0, filled: [] });
    if (!form.photo) resizeImage(front).then((p) => setForm((f) => { if (f.photo) return f; scanPhoto.current = p; return { ...f, photo: p }; })).catch(() => {});
    const progress = (p) => setScan((sc) => (sc.status === 'working' && sc.stage !== 'matching' ? { ...sc, ...p } : sc));

    const lookup = (async () => {
      if (!IDENTIFY_URL) return { match: null };
      try {
        let match = bestMatch(await identifyPhoto(front));
        if (back && match?.confidence !== 'High') {
          const fromBack = bestMatch(await identifyPhoto(back));
          if (fromBack && (!match || fromBack.confidence === 'High')) match = fromBack;
        }
        if (!match) return { match, note: 'Not found in the card database, so we filled in what we could read.' };
        const { catalogId, parallelId } = matchIds(match);
        if (!catalogId) return { match }; // matched the set but not the exact card: no prices or picture
        const [prices, picture] = await Promise.all([
          fetchPrices(catalogId, parallelId).catch(() => null),
          fetchPicture(catalogId).then((b) => (b ? resizeImage(b) : null)).catch(() => null),
        ]);
        return { match, catalogId, parallelId, prices, picture };
      } catch (err) {
        return { match: null, note: navigator.onLine === false ? 'You’re offline, so we couldn’t check the card database.' : `Couldn’t check the card database (${err.message.replace(/\.$/, '')}), so we filled in what we could read.` };
      }
    })();
    const reading = (async () => {
      const { readCardText } = await import('../lib/ocr');
      const texts = [];
      for (const photo of [front, back].filter(Boolean)) texts.push((await readCardText(photo, progress)).text);
      return texts.join('\n');
    })();

    try {
      const [{ match, note, catalogId, parallelId, prices, picture }, text] = await Promise.all([lookup, reading.catch(() => '')]);
      const fromDb = matchToFields(match);
      const read = parseCardText(text, { knownPlayers: [...new Set(cards.map((c) => c.player))], knownSets: [...new Set([...cards.map((c) => c.set), ...SET_SUGGESTIONS])] });
      const found = { ...read, ...fromDb };
      const now = formNow.current; // the form as it is now, after the wait
      const changes = Object.fromEntries(Object.entries(found).filter(([k, v]) => (now[k] === EMPTY[k] || now[k] === '' || now[k] == null) && v !== now[k]));
      // The database's picture replaces the scanned photo (but not one you added yourself).
      if (picture && (!now.photo || now.photo === scanPhoto.current)) changes.photo = picture;
      const price = priceFor(prices, changes.condition || now.condition);
      if (price && now.marketValue == null) changes.marketValue = Math.round(price.average * 100) / 100;
      if (catalogId) Object.assign(changes, { catalogId, catalogParallelId: parallelId, priceCheck: price ? { ...price, checked: today() } : null });
      const filled = Object.keys(changes).filter((k) => FIELD_NAMES[k]);
      setForm((f) => ({ ...f, ...changes }));
      setScan({ status: 'done', filled, found: Object.keys(found).length > 0, text,
        match: match ? describeMatch(fromDb) : null, confidence: match?.confidence, lookup: note, picture, price,
        priceNote: catalogId && !price ? (prices ? 'No recent eBay sales found for this card' + ((changes.condition || now.condition) !== 'Raw' ? ' at this grade.' : '.') : 'Couldn’t get sale prices right now.') : null });
    } catch (err) {
      setScan({ status: 'error', filled: [], message: navigator.onLine === false
        ? 'You’re offline. The first scan needs an internet connection.'
        : `Couldn’t read those photos${err?.message ? ` (${err.message})` : ''}. Try again, or fill the fields in by hand.` });
    }
  };
  const scanned = (k) => scan.filled.includes(k);
  const label = (k, text) => (scanned(k) ? <span className="flex items-center gap-1.5">{text}<span className="rounded bg-accent/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-accent">Scanned</span></span> : text);

  const onPhoto = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setPhotoError('Please choose an image file.');
    try { set('photo')(await resizeImage(file)); setPhotoError(null); } catch { setPhotoError('Could not read that image.'); }
  };

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    const first = FIELD_ORDER.find((k) => errors[k]);
    if (first) return formRef.current?.querySelector(`[name="${first}"]`)?.focus();
    const card = {
      ...form,
      player: form.player.trim(), set: form.set.trim(), year: form.year.trim(), cardNumber: form.cardNumber.trim(),
      numbered: /\/\d+|1\/1/.test(form.parallel),
      marketValue: form.status === 'Sold' ? form.soldPrice : form.marketValue ?? form.askingPrice ?? form.buyPrice,
      askingPrice: form.status === 'Listed' || form.status === 'Sold' ? form.askingPrice : null,
      soldPrice: form.status === 'Sold' ? form.soldPrice : null,
      soldDate: form.status === 'Sold' ? form.soldDate : null,
    };
    // Don't leave the form in history: an edit returns to the page you came from (the card), and a new
    // card replaces the form, so Back goes to where you were before rather than into the form again.
    if (existing) { updateCard(existing.id, card); goBack(); }
    else nav(`/card/${addCard(card)}`, { replace: true });
  };

  const err = (k) => touched && errors[k] && <span className="mt-1.5 block text-xs text-loss">{errors[k]}</span>;
  const errCls = (k) => (touched && errors[k] ? '!border-loss/60' : '');
  const bad = (k) => ({ name: k, 'aria-invalid': touched && !!errors[k] });
  const value = form.status === 'Sold' ? form.soldPrice : form.marketValue ?? form.askingPrice;
  const diff = value != null && form.buyPrice != null ? value - form.buyPrice : null;

  return (
    <div className="animate-rise">
      <Link to={existing ? `/card/${existing.id}` : '/collection'} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg"><ArrowLeft className="size-4" />{existing ? 'Back to card' : 'Collection'}</Link>
      <PageHeader title={existing ? 'Edit card' : 'Add a card'} subtitle={existing ? `${existing.year} ${existing.set} ${existing.player}` : 'Log a new pickup. Cost, comps and status drive your P&L.'} />

      <form ref={formRef} onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          {!existing && <ScanPanel scan={scan} onOpen={() => setScanning(true)} />}
          {scanning && <CameraScanner onDone={onScan} onCancel={() => setScanning(false)} />}
          <Section title="Card" desc="What exactly is it? Be specific — parallels and numbering drive value.">
            <div className="grid gap-4 sm:grid-cols-6">
              <Field label={label('player', 'Player')} className="sm:col-span-4"><input {...bad('player')} className={`field ${errCls('player')}`} value={form.player} onChange={setInput('player')} placeholder="e.g. Victor Wembanyama" autoFocus={!existing} />{err('player')}</Field>
              <Field label={label('year', 'Year / season')} className="sm:col-span-2"><input {...bad('year')} className={`field ${errCls('year')}`} value={form.year} onChange={setInput('year')} placeholder="2023-24" />{err('year')}</Field>
              <Field label={label('set', 'Set')} className="sm:col-span-4">
                <Combobox {...bad('set')} className={errCls('set')} value={form.set} onChange={set('set')} options={SET_SUGGESTIONS} placeholder="Panini Prizm" />{err('set')}
              </Field>
              <Field label={label('cardNumber', 'Card #')} className="sm:col-span-2"><input className="field" value={form.cardNumber} onChange={setInput('cardNumber')} placeholder="275" /></Field>
              <Field label={label('parallel', 'Parallel')} className="sm:col-span-3">
                <Combobox value={form.parallel} onChange={set('parallel')} options={PARALLEL_SUGGESTIONS} placeholder="Silver" />
              </Field>
              <Field label={label('condition', 'Condition / grade')} className="sm:col-span-3"><Select value={form.condition} onChange={set('condition')} options={GRADES} /></Field>
            </div>
            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="overflow-x-auto"><Segmented value={form.sport} onChange={set('sport')} options={SPORTS} /></div>
              <div className="flex gap-2">
                <Toggle checked={form.rookie} onChange={set('rookie')} label="Rookie" />
                <Toggle checked={form.auto} onChange={set('auto')} label="Auto" />
              </div>
            </div>
          </Section>

          <Section title="Purchase" desc="Your cost basis. Include fees and shipping if you want true P&L.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Buy price"><MoneyInput {...bad('buyPrice')} value={form.buyPrice} onChange={set('buyPrice')} placeholder="0.00" className={`field num pl-7 ${errCls('buyPrice')}`} />{err('buyPrice')}</Field>
              <Field label="Buy date"><input type="date" {...bad('buyDate')} className={`field ${errCls('buyDate')}`} value={form.buyDate || ''} max={today()} onChange={setInput('buyDate')} />{err('buyDate')}</Field>
              <Field label={label('marketValue', 'Current market value')} hint={scanned('marketValue') && form.priceCheck ? `Average of ${form.priceCheck.count} eBay sales` : 'From recent sold comps'}><MoneyInput value={form.marketValue} onChange={set('marketValue')} placeholder="Optional" /></Field>
            </div>
          </Section>

          <Section title="Status" desc="Where is this card in your flip cycle?">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STATUSES.map((s) => (
                <button key={s} type="button" aria-pressed={form.status === s} onClick={() => set('status')(s)}
                  className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-medium transition ${form.status === s ? 'border-accent/60 bg-accent/10 text-fg ring-4 ring-accent/10' : 'border-line bg-ink-900 text-muted hover:border-line-strong hover:text-fg'}`}>
                  {s}
                </button>
              ))}
            </div>
            {(form.status === 'Listed' || form.status === 'Sold') && (
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <Field label="Asking price"><MoneyInput {...bad('askingPrice')} value={form.askingPrice} onChange={set('askingPrice')} placeholder="0.00" className={`field num pl-7 ${errCls('askingPrice')}`} />{err('askingPrice')}</Field>
                {form.status === 'Sold' && (
                  <>
                    <Field label="Sold price"><MoneyInput {...bad('soldPrice')} value={form.soldPrice} onChange={set('soldPrice')} placeholder="0.00" className={`field num pl-7 ${errCls('soldPrice')}`} />{err('soldPrice')}</Field>
                    <Field label="Sold date"><input type="date" {...bad('soldDate')} className={`field ${errCls('soldDate')}`} value={form.soldDate || ''} max={today()} onChange={setInput('soldDate')} />{err('soldDate')}</Field>
                  </>
                )}
              </div>
            )}
          </Section>

          <Section title="Photo & notes">
            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); onPhoto(e.dataTransfer.files?.[0]); }}
                className={`relative flex aspect-[5/7] w-full max-w-[200px] flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed text-center transition ${dragging ? 'border-accent bg-accent/10' : 'border-line-strong bg-ink-900 hover:border-accent/50'}`}>
                {form.photo ? (
                  <>
                    <img src={form.photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <button type="button" onClick={() => set('photo')(null)} className="absolute right-2 top-2 grid size-8 cursor-pointer place-items-center rounded-lg bg-ink-950/80 text-muted backdrop-blur hover:text-loss" aria-label="Remove photo"><Trash2 className="size-4" /></button>
                  </>
                ) : (
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 px-4">
                    <ImagePlus className="size-6 text-dim" />
                    <span className="text-sm font-medium">Upload photo</span>
                    <span className="text-xs text-dim">Drag & drop or click</span>
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
              </div>
              <Field label="Notes">
                <textarea className="field min-h-[140px] resize-y sm:min-h-[180px]" value={form.notes} onChange={setInput('notes')} placeholder="Centering, where you bought it, comps, cert number…" />
                {photoError && <span className="mt-1.5 block text-xs text-loss">{photoError}</span>}
              </Field>
            </div>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-10 lg:self-start">
          <div className="panel p-6">
            <div className="label mb-4">Live preview</div>
            <div className="mx-auto max-w-[240px]"><CardArt card={{ ...form, numbered: /\/\d+|1\/1/.test(form.parallel) }} /></div>
            <div className="mt-6 space-y-2.5 border-t border-line pt-5 text-sm">
              <div className="flex justify-between"><span className="text-muted">Cost</span><span className="num">{money(form.buyPrice)}</span></div>
              <div className="flex justify-between"><span className="text-muted">{form.status === 'Sold' ? 'Sold' : 'Value'}</span><span className="num">{money(value)}</span></div>
              <div className="flex items-center justify-between"><span className="text-muted">P&amp;L</span>{diff != null ? <Delta value={diff} percent={form.buyPrice ? diff / form.buyPrice : null} /> : <span className="text-dim">—</span>}</div>
            </div>
            <div className="mt-6 flex flex-col gap-2">
              <button type="submit" className="btn-primary w-full">{existing ? 'Save changes' : 'Add to vault'}</button>
              <button type="button" onClick={() => (dirty ? setLeaving('back') : goBack())} className="btn-ghost w-full">Cancel</button>
            </div>
            {touched && Object.keys(errors).length > 0 && <p className="mt-3 text-center text-xs text-loss">Fix {Object.keys(errors).length} field{Object.keys(errors).length > 1 ? 's' : ''} above to continue.</p>}
          </div>
        </aside>
      </form>

      <Modal open={leaving != null} onClose={() => setLeaving(null)} title="Discard changes?"
        footer={<>
          <button onClick={() => setLeaving(null)} className="btn-ghost">Keep editing</button>
          <button onClick={discard} className="btn-danger">Discard</button>
        </>}>
        <p className="text-sm text-muted">{existing ? 'Your edits to this card haven’t been saved.' : 'This card hasn’t been added to your vault yet.'} If you leave now, what you’ve entered will be lost.</p>
      </Modal>
    </div>
  );
}
