import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useScrollRestoration } from '../lib/entryState';
import { LayoutDashboard, Layers, PlusCircle, Menu, X, RotateCcw, Download, Upload } from 'lucide-react';
import { useCards } from '../lib/store';
import { summarize } from '../lib/stats';
import { date, isoDay, money, today } from '../lib/format';
import { backupJson, downloadFile, parseBackup } from '../lib/backup';
import { Delta, FOCUSABLE, Modal } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/collection', label: 'Collection', icon: Layers },
  { to: '/add', label: 'Add Card', icon: PlusCircle },
];

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-8 place-items-center rounded-[10px] bg-gradient-to-br from-accent to-accent-strong shadow-[0_6px_20px_-6px_rgb(124_131_255/0.7)]">
        <svg viewBox="0 0 32 32" className="size-5"><rect x="9" y="6" width="14" height="20" rx="2.5" fill="none" stroke="white" strokeWidth="2.4" /><path d="M12.5 19.5l3-4 2.5 2.5 2.5-4.5" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
      <span className="text-[17px] font-semibold tracking-tight">Card<span className="text-accent">Vault</span></span>
    </div>
  );
}

function NavItems({ onNavigate }) {
  return (
    <nav className="space-y-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-ink-700/70 text-fg' : 'text-muted hover:bg-ink-800 hover:text-fg'}`}>
          {({ isActive }) => (
            <>
              {isActive && <span className="absolute -left-4 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />}
              <Icon className={`size-[18px] ${isActive ? 'text-accent' : 'text-dim group-hover:text-muted'}`} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarFooter() {
  const { cards, resetDemo, replaceCards } = useCards();
  const [confirming, setConfirming] = useState(false);
  const [restore, setRestore] = useState(null); // { cards, exportedAt } or { error }
  const fileInput = useRef(null);
  const s = summarize(cards);

  const backup = () => downloadFile(`cardvault-backup-${today()}.json`, backupJson(cards), 'application/json');
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still works
    if (!file) return;
    try { setRestore(parseBackup(await file.text())); } catch (err) { setRestore({ error: err.message }); }
  };
  const small = 'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs text-dim transition hover:bg-ink-800 hover:text-muted';

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-ink-900/70 p-4">
        <div className="label">Total P&amp;L</div>
        <div className="num mt-1.5 text-lg font-semibold">{money(s.totalPnl, { sign: true })}</div>
        <div className="mt-1"><Delta percent={(s.totalPnl) / Math.max(1, s.cost + (s.revenue - s.realized))} /></div>
        <div className="mt-3 h-px bg-line" />
        <div className="mt-3 flex justify-between text-xs text-muted"><span>Cards held</span><span className="num text-fg">{s.heldCount}</span></div>
        <div className="mt-1.5 flex justify-between text-xs text-muted"><span>Active listings</span><span className="num text-fg">{s.listedCount}</span></div>
      </div>
      <div>
        <div className="flex gap-1">
          <button onClick={backup} className={small} title="Download every card, photos included, as a file"><Download className="size-3.5" />Back up</button>
          <button onClick={() => fileInput.current?.click()} className={small} title="Load cards from a backup file"><Upload className="size-3.5" />Restore</button>
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onFile} aria-label="Restore from backup file" />
        <button onClick={() => setConfirming(true)}
          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-dim transition hover:bg-ink-800 hover:text-muted">
          <RotateCcw className="size-3.5" /> Reset demo data
        </button>
      </div>
      <Modal open={confirming} onClose={() => setConfirming(false)} title="Reset demo data?"
        footer={<>
          <button onClick={() => setConfirming(false)} className="btn-ghost">Cancel</button>
          <button onClick={() => { resetDemo(); setConfirming(false); }} className="btn-danger">Reset</button>
        </>}>
        <p className="text-sm text-muted">This replaces your vault with the original demo cards. Any cards you’ve added, edited or sold will be lost.</p>
        <button onClick={backup} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-accent hover:text-fg"><Download className="size-4" />Download a backup first</button>
      </Modal>
      <Modal open={!!restore} onClose={() => setRestore(null)} title={restore?.error ? 'Couldn’t restore' : 'Restore from backup?'}
        footer={restore?.error
          ? <button onClick={() => setRestore(null)} className="btn-primary">OK</button>
          : <>
            <button onClick={() => setRestore(null)} className="btn-ghost">Cancel</button>
            <button onClick={() => { replaceCards(restore.cards); setRestore(null); }} className="btn-danger">Replace my vault</button>
          </>}>
        {restore?.error
          ? <p className="text-sm text-muted">{restore.error}</p>
          : restore && <>
            <p className="text-sm text-muted">
              The backup has <span className="num text-fg">{restore.cards.length}</span> {restore.cards.length === 1 ? 'card' : 'cards'}{restore.exportedAt && !Number.isNaN(Date.parse(restore.exportedAt)) ? <>, saved {date(isoDay(restore.exportedAt))}</> : ''}.
              It replaces the <span className="num text-fg">{cards.length}</span> {cards.length === 1 ? 'card' : 'cards'} in your vault now.
            </p>
            <button onClick={backup} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-accent hover:text-fg"><Download className="size-4" />Download a backup of my current vault first</button>
          </>}
      </Modal>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { saveError, loadNotice, dismissNotice } = useCards();
  const menuBtn = useRef(null);
  const drawer = useRef(null);
  useEffect(() => { setOpen(false); }, [pathname]);
  useScrollRestoration();

  // Phone menu: focus moves in when it opens, Escape closes it, the page behind doesn't scroll,
  // and focus returns to the menu button. When closed it's `inert`, so Tab skips it.
  useEffect(() => {
    if (!open) return;
    drawer.current?.querySelector(FOCUSABLE)?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (menuBtn.current?.offsetParent) menuBtn.current.focus();
    };
  }, [open]);

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-ink-900/80 px-4 py-6 backdrop-blur-xl lg:flex">
        <div className="px-2"><Logo /></div>
        <div className="label mt-10 mb-3 px-3">Menu</div>
        <NavItems />
        <div className="mt-auto"><SidebarFooter /></div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-ink-950/80 px-4 backdrop-blur-xl lg:hidden">
        <Logo />
        <button ref={menuBtn} onClick={() => setOpen(true)} aria-expanded={open} className="grid size-10 cursor-pointer place-items-center rounded-xl border border-line bg-ink-850 text-muted" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      <div inert={!open} className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`}>
        <div className={`absolute inset-0 bg-ink-950/70 backdrop-blur-sm transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={() => setOpen(false)} />
        <aside ref={drawer} role="dialog" aria-modal="true" aria-label="Menu" className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-line bg-ink-900 px-4 py-5 transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between px-2">
            <Logo />
            <button onClick={() => setOpen(false)} className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted hover:bg-ink-800" aria-label="Close menu"><X className="size-5" /></button>
          </div>
          <div className="label mt-8 mb-3 px-3">Menu</div>
          <NavItems onNavigate={() => setOpen(false)} />
          <div className="mt-auto"><SidebarFooter /></div>
        </aside>
      </div>

      <main className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        {loadNotice && (
          <div role="alert" className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">
            <span>{loadNotice}</span>
            <button onClick={dismissNotice} className="shrink-0 cursor-pointer font-medium hover:underline">Dismiss</button>
          </div>
        )}
        {saveError && <div role="alert" className="mb-6 rounded-xl border border-loss/30 bg-loss/10 px-4 py-3 text-sm text-loss">{saveError}</div>}
        <Suspense fallback={<div className="grid h-64 place-items-center text-sm text-dim">Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
