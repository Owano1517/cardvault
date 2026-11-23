import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { money, pct } from '../lib/format';

const STATUS_STYLE = {
  Owned: 'bg-accent/12 text-accent ring-accent/25',
  Listed: 'bg-warn/10 text-warn ring-warn/25',
  Grading: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
  Sold: 'bg-gain/10 text-gain ring-gain/25',
};

export function StatusBadge({ status, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[status] || ''} ${className}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function GradeBadge({ condition }) {
  const raw = !condition || condition === 'Raw';
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${raw ? 'bg-ink-700 text-muted' : 'bg-fg/90 text-ink-950'}`}>
      {condition || 'Raw'}
    </span>
  );
}

export function Delta({ value, percent, size = 'sm', pill = false }) {
  const v = value ?? percent;
  const up = v > 0, down = v < 0;
  const color = up ? 'text-gain' : down ? 'text-loss' : 'text-muted';
  const bg = pill ? (up ? 'bg-gain/10' : down ? 'bg-loss/10' : 'bg-ink-700') : '';
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`num inline-flex items-center gap-0.5 font-medium ${color} ${bg} ${pill ? 'rounded-lg px-2 py-0.5' : ''} ${size === 'lg' ? 'text-sm' : 'text-xs'}`}>
      {(up || down) && <Icon className={size === 'lg' ? 'size-4' : 'size-3.5'} strokeWidth={2.4} />}
      {value != null && money(value, { sign: true })}
      {percent != null && <span className={value != null ? 'opacity-80 ml-1' : ''}>{value != null ? `(${pct(percent)})` : pct(percent)}</span>}
    </span>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Sets the browser tab title for the current page. */
export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} · CardVault` : 'CardVault'; }, [title]);
}

export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, children, footer }) {
  const titleId = useId();
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // While open: Escape closes, Tab stays inside the dialog, the page behind doesn't scroll,
  // and focus goes back to whatever opened the dialog when it closes.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    const el = box.current;
    if (!el.contains(document.activeElement)) (el.querySelector('[autofocus]') || el.querySelector(FOCUSABLE) || el).focus();
    const onKey = (e) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab') return;
      const items = [...el.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={onClose} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="panel animate-rise relative w-full max-w-md bg-ink-850 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-ink-700 hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-dim">{hint}</span>}
    </label>
  );
}

export function MoneyInput({ value, onChange, ...rest }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-dim">$</span>
      <input type="number" inputMode="decimal" min="0" step="0.01" className="field num pl-7" value={value ?? ''}
        // Scrolling the page with the pointer over a focused number box would silently change the price.
        onWheel={(e) => e.currentTarget.blur()}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} {...rest} />
    </div>
  );
}

export function Select({ value, onChange, options, className = '', ...rest }) {
  return (
    <div className={`relative ${className}`}>
      <select className="field cursor-pointer appearance-none pr-9" value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
      <svg className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-dim" viewBox="0 0 20 20" fill="currentColor"><path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" /></svg>
    </div>
  );
}

export function Segmented({ value, onChange, options, size = 'md' }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-ink-900 p-1">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const label = typeof o === 'string' ? o : o.label;
        const active = v === value;
        return (
          <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={active}
            className={`flex items-center gap-1.5 rounded-lg font-medium transition cursor-pointer ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} ${active ? 'bg-ink-700 text-fg shadow-sm' : 'text-muted hover:text-fg'}`}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function ChartTooltip({ active, payload, label, labelFormat, rows }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line-strong bg-ink-900/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 text-dim">{labelFormat ? labelFormat(label, payload) : label}</div>
      {(rows ? rows(payload) : payload.map((p) => ({ name: p.name, value: money(p.value), color: p.color }))).map((r) => (
        <div key={r.name} className="flex items-center justify-between gap-6 py-0.5">
          <span className="flex items-center gap-2 text-muted"><span className="size-2 rounded-full" style={{ background: r.color }} />{r.name}</span>
          <span className={`num font-medium ${r.className || 'text-fg'}`}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-16 text-center">
      {Icon && <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-ink-700 text-muted"><Icon className="size-5" /></div>}
      <h3 className="font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Text input with a styled suggestion list (replaces native <datalist>). */
export function Combobox({ value, onChange, options, className = '', ...rest }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const q = (value || '').toLowerCase();
  const matches = options.filter((o) => o.toLowerCase().includes(q) && o.toLowerCase() !== q).slice(0, 8);
  const show = open && matches.length > 0;
  const choose = (o) => { onChange(o); setOpen(false); };
  return (
    <div className="relative">
      <input {...rest} value={value} autoComplete="off" className={`field ${className}`}
        role="combobox" aria-expanded={show} aria-autocomplete="list" aria-controls={listId}
        aria-activedescendant={show ? `${listId}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % matches.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + matches.length) % matches.length); }
          else if (e.key === 'Enter') { e.preventDefault(); choose(matches[active]); }
          else if (e.key === 'Escape') setOpen(false);
        }} />
      {show && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-64 overflow-auto rounded-xl border border-line-strong bg-ink-850 p-1 shadow-2xl">
          {matches.map((o, i) => (
            <li key={o} id={`${listId}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); choose(o); }} onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-ink-700 text-fg' : 'text-muted'}`}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Kpi({ label, value, sub, icon: Icon }) {
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {Icon && <Icon className="size-4 text-dim" />}
      </div>
      <div className="num mt-3 text-[22px] font-semibold tracking-tight">{value}</div>
      <div className="mt-1.5 text-xs text-muted">{sub}</div>
    </div>
  );
}
