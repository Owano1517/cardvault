import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import seed from '../data/seed.json';

const KEY = 'cardvault.cards.v1';
const Ctx = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  return seed;
}

export function CardStoreProvider({ children }) {
  const [cards, setCards] = useState(load);
  const [saveError, setSaveError] = useState(null);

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

  const value = useMemo(() => ({ cards, addCard, updateCard, deleteCard, resetDemo, saveError }), [cards, addCard, updateCard, deleteCard, resetDemo, saveError]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCards = () => useContext(Ctx);
