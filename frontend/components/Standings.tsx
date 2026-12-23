'use client';

import { useLayoutEffect, useRef, type Ref } from 'react';
import { plural } from '@/lib/tokens';
import type { PlayerState, Room } from '@/lib/types';
import type { Move } from '@/lib/useMoves';
import { Count, Face } from './Podium';

export function roundNote(p: PlayerState, playing: boolean) {
  if (!p.online) return 'Offline';
  if (p.round.solved) return <>Solved<span className="extra"> in {plural(p.round.tokens, 'token')}</span></>;
  if (p.round.attempts) return plural(p.round.attempts, 'try', 'tries');
  return playing ? 'Thinking' : 'No questions';
}

export function Standings({ room, me, title }: { room: Room; me: string | null; title: string }) {
  const list = useRef<HTMLTableSectionElement>(null);
  const places = useRef(new Map<string, number>());

  // Slides rows to their new place when the order changes.
  useLayoutEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    [...(list.current?.children ?? [])].forEach((row, place) => {
      const el = row as HTMLElement;
      const before = places.current.get(el.dataset.id!);
      if (before !== undefined && before !== place && !still) {
        const from = (before - place) * el.offsetHeight;
        el.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      places.current.set(el.dataset.id!, place);
    });
  }, [room.players]);

  return (
    <section className="panel standings">
      <header className="panel-head"><h2>{title}</h2></header>
      <PointsTable players={room.players} me={me} label={title} body={list} note={(p) => roundNote(p, room.status === 'playing')} />
    </section>
  );
}

export function PointsTable({ players, me, label, note, rounds, moves, body }: {
  players: PlayerState[]; me: string | null; label: string; note: (p: PlayerState) => React.ReactNode;
  /** Shows points as "2/5" when given. */
  rounds?: number;
  moves?: Map<string, Move>;
  body?: Ref<HTMLTableSectionElement>;
}) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Rank</span></th><th scope="col">Player</th><th scope="col">Solved</th><th scope="col">Tokens</th></tr>
        </thead>
        <tbody ref={body}>
          {players.map((p) => (
            <tr key={p.id} data-id={p.id} className={`${p.id === me ? 'me' : ''} ${p.round.solved && !rounds ? 'done' : ''} ${p.online ? '' : 'away'}`}>
              <td className="rank">{p.rank}</td>
              <td>
                <span className="who">
                  <Face player={p} size={32} move={moves?.get(p.id)} />
                  <span><b title={p.name}>{p.name}</b><small>{p.id === me && <span className="extra">You. </span>}{note(p)}</small></span>
                </span>
              </td>
              <td className="num"><b><Count value={p.solved} /></b>{rounds && `/${rounds}`}</td>
              <td className="num"><Count value={p.tokens} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
