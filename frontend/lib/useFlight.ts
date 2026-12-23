'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerState } from './types';

const EASE = 'cubic-bezier(.3,.9,.3,1)';

/**
 * Flies players to their new place when the order changes, also between the podium and the list below it.
 * Every player is an element with data-id somewhere inside the board, and its avatar marks where it is.
 */
export function useFlight(board: RefObject<HTMLElement | null>, players: PlayerState[]) {
  const seen = useRef(new Map<string, { place: number; x: number; y: number; podium: boolean }>());

  useLayoutEffect(() => {
    const root = board.current;
    if (!root) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const origin = root.getBoundingClientRect();
    const now: typeof seen.current = new Map();
    players.forEach((p, place) => {
      const el = root.querySelector<HTMLElement>(`[data-id="${p.id}"]`);
      const face = el?.querySelector('.avatar');
      if (!el || !face) return;
      const was = seen.current.get(p.id);
      const moved = was !== undefined && was.place !== place;
      if (moved) el.getAnimations().forEach((a) => a.cancel());
      const box = face.getBoundingClientRect();
      const at = { place, x: box.left + box.width / 2 - origin.left, y: box.top + box.height / 2 - origin.top, podium: el.matches('.podium li') };
      now.set(p.id, at);
      if (!moved || still) return;
      const x = at.podium ? was.x - at.x : 0;
      // Steps grow on their own, so a swap on the podium only travels sideways.
      const y = at.podium && was.podium ? 0 : was.y - at.y;
      const up = place < was.place;
      const zIndex = up ? 3 : 1;
      el.animate([
        { transform: `translate(${x}px, ${y}px)`, zIndex },
        { transform: `translate(${x * 0.35}px, ${y * 0.35}px) scale(${up ? 1.1 : 0.92})`, zIndex, offset: 0.45 },
        { transform: 'none', zIndex },
      ], { duration: 900, easing: EASE });
    });
    seen.current = now;
  }, [board, players]);
}
