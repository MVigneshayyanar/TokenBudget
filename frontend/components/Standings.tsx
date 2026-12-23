'use client';

import { useLayoutEffect, useRef } from 'react';
import { plural } from '@/lib/tokens';
import type { PlayerState, Room } from '@/lib/types';
import { Avatar } from './Avatar';

function roundNote(p: PlayerState, playing: boolean) {
  if (!p.online) return 'Offline';
  if (p.round.solved) return `Solved in ${plural(p.round.tokens, 'token')}`;
  if (p.round.attempts) return plural(p.round.attempts, 'try', 'tries');
  return playing ? 'Thinking' : 'No questions';
}

export function Standings({ room, me, title }: { room: Room; me: string | null; title: string }) {
  const list = useRef<HTMLTableSectionElement>(null);
  const tops = useRef(new Map<string, number>());

  // Slides rows to their new place when the order changes.
  useLayoutEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const row of list.current?.children ?? []) {
      const el = row as HTMLElement;
      const id = el.dataset.id!;
      const before = tops.current.get(id);
      const now = el.offsetTop;
      if (before !== undefined && before !== now && !still) {
        el.animate([{ transform: `translateY(${before - now}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      tops.current.set(id, now);
    }
  }, [room.players]);

  return (
    <section className="standings">
      <h2>{title}</h2>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Rank</span></th><th scope="col">Player</th><th scope="col">Solved</th><th scope="col">Tokens</th></tr>
        </thead>
        <tbody ref={list}>
          {room.players.map((p) => (
            <tr key={p.id} data-id={p.id} className={`${p.id === me ? 'me' : ''} ${p.round.solved ? 'done' : ''} ${p.online ? '' : 'away'}`}>
              <td className="rank">{p.rank}</td>
              <td>
                <span className="who">
                  <Avatar avatar={p.avatar} size={36} />
                  <span><b>{p.name}{p.id === me && ' (you)'}</b><small>{roundNote(p, room.status === 'playing')}</small></span>
                </span>
              </td>
              <td className="num"><b>{p.solved}</b></td>
              <td className="num">{p.tokens}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">Most solved wins. A tie goes to fewer tokens.</p>
    </section>
  );
}
