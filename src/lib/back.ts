/**
 * The phone's back gesture (and the browser's back button) closes the top layer
 * of the app, such as a sheet or the thought flow, instead of leaving the site.
 *
 * Each open layer adds one history entry. Going back calls the top layer's
 * handler; a handler that returns true stays open (the flow stepping back one
 * stage), so its entry is added again. A layer closed with its own button
 * removes its entry quietly.
 */
import { useEffect, useRef } from 'react';

type Handler = () => boolean;

const stack: { id: number; onBack: { current: Handler } }[] = [];
let quiet = 0;
let seq = 0;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (quiet > 0) {
      quiet--;
      return;
    }
    const top = stack[stack.length - 1];
    if (!top) return;
    if (top.onBack.current()) history.pushState({ layer: top.id }, '');
  });
}

export function useBackLayer(active: boolean, onBack: Handler) {
  const handler = useRef(onBack);
  handler.current = onBack;

  useEffect(() => {
    if (!active) return;
    const id = ++seq;
    stack.push({ id, onBack: handler });
    history.pushState({ layer: id }, '');
    return () => {
      const i = stack.findIndex((l) => l.id === id);
      if (i >= 0) stack.splice(i, 1);
      // Closed by its own button: take its history entry back out.
      if ((history.state as { layer?: number } | null)?.layer === id) {
        quiet++;
        history.back();
      }
    };
  }, [active]);
}
