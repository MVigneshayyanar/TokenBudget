'use client';

import { useState } from 'react';
import { messageOf } from '@/lib/api';
import { plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Chips } from './Chips';
import { Standings } from './Standings';
import { useCountdown } from './useCountdown';

export function Reveal({ room, me, clockOffset, act }: { room: Room; me: string | null; clockOffset: number; act: RoomActions['act'] }) {
  const left = useCountdown(room.nextAt, clockOffset);
  const [error, setError] = useState<string | null>(null);
  const past = room.history.at(-1);
  const mine = room.players.find((p) => p.id === me)?.round;
  const last = room.currentRound >= room.rounds;
  if (!past) return null;
  return (
    <div className="play">
      <section className="round">
        <header className="round-bar">
          <p>Round {past.number} of {room.rounds}<span>{room.category}</span></p>
          <p className="next-in">{last ? 'Final table' : 'Next round'} in {left}s</p>
        </header>
        <h1 className="target after">{past.answer}</h1>
        {past.best ? (
          <div className="best">
            <p>Shortest winning question, by {past.best.name}</p>
            <Chips text={past.best.prompt} />
            <b className="cost">{plural(past.best.tokens, 'token')}</b>
          </div>
        ) : <p className="notice">Nobody solved this one.</p>}
        <p className="system-question"><span>The system’s question</span>{past.question}</p>
        {mine && (
          <p className="mine">
            {mine.solved ? `You solved it for ${plural(mine.tokens, 'token')}.`
              : mine.attempts ? `You spent ${plural(mine.tokens, 'token')} and didn’t solve it.`
              : 'You didn’t ask anything this round.'}
          </p>
        )}
        {me === room.ownerId && (
          <button className="btn primary" onClick={() => act('POST', '/next').catch((e) => setError(messageOf(e)))}>
            {last ? 'Show final table' : 'Start next round'}
          </button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <aside><Standings room={room} me={me} title="Live points" /></aside>
    </div>
  );
}
