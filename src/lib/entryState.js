import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const saved = new Map();
const scrollY = new Map();

/**
 * Like useState, but remembered for the current history entry: leave the page and press Back,
 * and the value is what it was (e.g. how many cards "Show more" had revealed).
 */
export function useEntryState(name, initial) {
  const { key } = useLocation();
  const id = `${key}:${name}`;
  const [value, setValue] = useState(() => (saved.has(id) ? saved.get(id) : initial));
  useEffect(() => { saved.set(id, value); }, [id, value]);
  return [value, setValue];
}

/** New pages open at the top; Back and Forward return to where you were on that page. */
export function useScrollRestoration() {
  const { key, pathname } = useLocation();
  const type = useNavigationType();

  // The entry being shown. Updated after each render, so while a click or Back is being handled
  // it still names the page you're leaving.
  const current = useRef(key);
  useEffect(() => { current.current = key; }, [key]);

  // Remember the position as you scroll, and again at the moment you leave (a click or Back),
  // before the next page replaces this one.
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const save = () => scrollY.set(current.current, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('popstate', save, true);
    document.addEventListener('click', save, true);
    return () => {
      window.removeEventListener('scroll', save);
      window.removeEventListener('popstate', save, true);
      document.removeEventListener('click', save, true);
    };
  }, []);

  // Only on page changes: filter and search updates replace the URL but shouldn't jump.
  useEffect(() => {
    if (type !== 'POP') { window.scrollTo(0, 0); return undefined; }
    const y = scrollY.get(key) ?? 0;
    let tries = 0, frame;
    // The page may need a frame or two to render tall enough to scroll that far.
    const go = () => {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) > 1 && ++tries < 30) frame = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(frame);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
}
