'use client';

import { useEffect, useRef, useState } from 'react';
import { ordinal, plural } from '@/lib/tokens';
import type { PlayerState } from '@/lib/types';
import type { Move } from '@/lib/useMoves';
import { Avatar } from './Avatar';

export const STEPS = 3;

/** The first three on steps, tallest in the middle. Ties stand level, and a step stays low until its first solved round. */
export function Podium({ players, me, note, moves, entrance }: {
  players: PlayerState[]; me: string | null; note: (p: PlayerState) => React.ReactNode; moves?: Map<string, Move>; entrance?: boolean;
}) {
  const top = players.slice(0, STEPS);
  return (
    <ol className={`podium${entrance ? ' entrance' : ''}`} style={{ '--n': top.length } as React.CSSProperties}>
      {top.map((p, i) => (
        <li key={p.id} data-id={p.id} style={{ gridColumn: top.length === STEPS ? [2, 1, 3][i] : i + 1 }}
          className={`r${p.solved ? p.rank : 0}${p.round.solved ? ' done' : ''}${p.online ? '' : ' away'}`}>
          <Face player={p} size={96} move={moves?.get(p.id)} />
          <b className="podium-name" title={p.name}>{p.name}</b>
          <small>{p.id === me && 'You. '}{note(p)}</small>
          <div className="step">
            {p.solved > 0 && <span className="place"><span aria-hidden="true">{p.rank}</span><span className="sr-only">{ordinal(p.rank)} place</span></span>}
            <b><Count value={p.solved} /> solved</b>
            <span><Count value={p.tokens} /> {plural(p.tokens, 'token').split(' ')[1]}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** An avatar that shows how far the player just moved, and the round they just won. */
export function Face({ player, size, move }: { player: PlayerState; size: number; move?: Move }) {
  return (
    <span className="face">
      <Avatar avatar={player.avatar} size={size} />
      {move && move.places !== 0 && (
        <span className={`move ${move.places > 0 ? 'up' : 'down'}`}>
          <span aria-hidden="true">{move.places > 0 ? '▲' : '▼'}</span>
          <span className="sr-only">{move.places > 0 ? 'Up ' : 'Down '}</span>
          {Math.abs(move.places)}
        </span>
      )}
      {move && move.solved > 0 && <span className="gain" aria-hidden="true">+{move.solved}</span>}
    </span>
  );
}

/** Counts from the old number to the new one. */
export function Count({ value, grouped }: { value: number; grouped?: boolean }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const length = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 800;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const part = length ? Math.min(1, Math.max(0, (time - began) / length)) : 1;
      current.current = Math.round(from + (value - from) * part);
      setShown(current.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{grouped ? shown.toLocaleString('en') : shown}</>;
}
