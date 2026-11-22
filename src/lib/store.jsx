import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import seed from '../data/seed.json';

const KEY = 'cardvault.cards.v1';
const Ctx = createContext(null);

const isCardList = (d) => Array.isArray(d) && d.every((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.player === 'string');

// Saved cards, or the demo data. If what's saved can't be read, it's copied aside (never silently overwritten).
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return { cards: seed }; }
  if (!raw) return { cards: seed };
  try {
    const data = JSON.parse(raw);
    if (isCardList(data)) return { cards: data };
  } catch { /* handled below */ }
  try { localStorage.setItem(`${KEY}.unreadable`, raw); } catch { /* ignore */ }
  return { cards: seed, notice: 'Your saved cards couldn’t be read, so the demo data was loaded instead. A copy of the unreadable data was kept in this browser.' };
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

  const addCard = useCallback((card) => {
    const id = `cv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setCards((cs) => [{ ...card, id }, ...cs]);
    return id;
  }, []);
  const updateCard = useCallback((id, patch) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))), []);
  const deleteCard = useCallback((id) => setCards((cs) => cs.filter((c) => c.id !== id)), []);
  const resetDemo = useCallback(() => setCards(seed), []);

  const value = useMemo(() => ({ cards, addCard, updateCard, deleteCard, resetDemo, saveError, loadNotice, dismissNotice }), [cards, addCard, updateCard, deleteCard, resetDemo, saveError, loadNotice, dismissNotice]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCards = () => useContext(Ctx);
