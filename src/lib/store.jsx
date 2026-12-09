import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isCardList } from './backup';
import { isDemoCard } from './cards';

const KEY = 'cardvault.cards.v1';
const DEMO_REMOVED = 'cardvault.demoRemoved';
const Ctx = createContext(null);

// Earlier versions filled new vaults with demo cards. Take them out once, keeping any cards the
// user added and a copy of what was there before.
function removeDemo(cards, raw) {
  if (localStorage.getItem(DEMO_REMOVED)) return { cards };
  const kept = cards.filter((c) => !isDemoCard(c));
  const removed = cards.length - kept.length;
  if (removed) {
    localStorage.setItem(`${KEY}.demo-backup`, raw);
    localStorage.setItem(KEY, JSON.stringify(kept)); // saved now, so a second load sees the result
  }
  localStorage.setItem(DEMO_REMOVED, '1');
  if (!removed) return { cards };
  return { cards: kept, notice: `The ${removed} sample cards were removed${kept.length ? `; your ${kept.length} ${kept.length === 1 ? 'card was' : 'cards were'} kept` : ''}. Add your own cards to get started.` };
}

// Saved cards, or an empty vault. If what's saved can't be read, it's copied aside (never silently overwritten).
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return { cards: [] }; }
  if (!raw) {
    try { localStorage.setItem(DEMO_REMOVED, '1'); } catch { /* ignore */ }
    return { cards: [] };
  }
  try {
    const data = JSON.parse(raw);
    if (isCardList(data)) {
      try { return removeDemo(data, raw); } catch { return { cards: data }; }
    }
  } catch { /* handled below */ }
  try { localStorage.setItem(`${KEY}.unreadable`, raw); } catch { /* ignore */ }
  return { cards: [], notice: 'Your saved cards couldn’t be read, so the app started with an empty vault. A copy of the unreadable data was kept in this browser.' };
}

export function CardStoreProvider({ children }) {
  const [initial] = useState(load);
  const [cards, setCards] = useState(initial.cards);
  const [saveError, setSaveError] = useState(null);
  const [loadNotice, setLoadNotice] = useState(initial.notice ?? null);
  const dismissNotice = useCallback(() => setLoadNotice(null), []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cards));
      setSaveError(null);
    } catch {
      setSaveError('Storage is full — try removing some photos.');
    }
  }, [cards]);

  // Another tab saved changes: show them here too, instead of overwriting them on this tab's next save.
  // (Writing back the same text doesn't fire another event, so the tabs don't ping-pong.)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY || e.newValue == null) return;
      try {
        const data = JSON.parse(e.newValue);
        if (isCardList(data)) setCards(data);
      } catch { /* ignore a write we can't read */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addCard = useCallback((card) => {
    const id = `cv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setCards((cs) => [{ ...card, id }, ...cs]);
    return id;
  }, []);
  const updateCard = useCallback((id, patch) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))), []);
  const deleteCard = useCallback((id) => setCards((cs) => cs.filter((c) => c.id !== id)), []);
  const replaceCards = useCallback((next) => setCards(next), []);

  const value = useMemo(() => ({ cards, addCard, updateCard, deleteCard, replaceCards, saveError, loadNotice, dismissNotice }), [cards, addCard, updateCard, deleteCard, replaceCards, saveError, loadNotice, dismissNotice]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCards = () => useContext(Ctx);
