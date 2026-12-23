'use client';

import { useEffect, useRef, useState } from 'react';
import { names, ordinal, plural } from './tokens';
import type { Room } from './types';

export interface Move {
  /** Places gained, or lost when below zero. */
  places: number;
  solved: number;
}
interface Moves {
  /** New for every update, so the same sentence twice still shows as new. */
  id: number;
  by: Map<string, Move>;
  news: string;
}

const SHOWN_MS = 5000;

/** Compares each update with the one before it: who gained points, who moved, and one sentence that explains it. */
export function useMoves(room: Room): Moves | null {
  const before = useRef<Map<string, { place: number; solved: number; tokens: number }>>(undefined);
  const [moves, setMoves] = useState<Moves | null>(null);

  useEffect(() => {
    const old = before.current;
    before.current = new Map(room.players.map((p, place) => [p.id, { place, solved: p.solved, tokens: p.tokens }]));
    // Someone joined or left, so places shifted without anybody earning it.
    if (!old || old.size !== room.players.length || room.players.some((p) => !old.has(p.id))) return;
    const changes = room.players.map((p, place) => {
      const was = old.get(p.id)!;
      return { p, places: was.place - place, solved: p.solved - was.solved, tokens: p.tokens - was.tokens };
    });
    const solvers = changes.filter((c) => c.solved > 0);
    const askers = changes.filter((c) => c.tokens > 0);
    const one = solvers[0] ?? askers[0];
    if (!one) return;
    const goes = one.places > 0 ? ` and climbs to ${ordinal(one.p.rank)}` : one.places < 0 ? ` and drops to ${ordinal(one.p.rank)}` : '';
    const list = solvers.length ? solvers : askers;
    const who = list.length > 3 ? `${list.length} players` : names(list.map((c) => c.p.name));
    const did = solvers.length ? 'solved it' : 'asked';
    setMoves({
      id: room.now,
      by: new Map(changes.filter((c) => c.places || c.solved > 0).map((c) => [c.p.id, { places: c.places, solved: c.solved }])),
      news: list.length > 1 ? `${who} ${did}` : solvers.length ? `${who} solved it with ${plural(one.p.round.tokens, 'token')}${goes}` : `${who} spent ${plural(one.tokens, 'token')}${goes}`,
    });
  }, [room.players, room.now]);

  useEffect(() => {
    if (!moves) return;
    const timer = setTimeout(() => setMoves(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [moves]);

  return moves;
}
