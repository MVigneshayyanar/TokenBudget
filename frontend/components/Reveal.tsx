'use client';

import { useState } from 'react';
import { messageOf } from '@/lib/api';
import { pieces, plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Chips } from './Chips';
import { RoundBar } from './Round';
import { SoloProgress } from './Solo';
import { Standings } from './Standings';
import { useCountdown } from './useCountdown';

export function Reveal({ room, me, clockOffset, act }: { room: Room; me: string | null; clockOffset: number; act: RoomActions['act'] }) {
  const left = useCountdown(room.nextAt, clockOffset);
  const [error, setError] = useState<string | null>(null);
  const past = room.history.at(-1);
  const mine = room.players.find((p) => p.id === me)?.round;
  const last = room.currentRound >= room.rounds || Boolean(room.solo?.lost);
  if (!past) return null;
  return (
    <div className="duo play" style={{ '--rows': room.solo ? room.rounds : room.players.length } as React.CSSProperties}>
      <section className="panel round">
        <RoundBar left={`Round ${past.number} of ${room.rounds}`} category={room.category}>
          <span className="next-in">{last ? 'Results' : 'Next'} in {left}s</span>
        </RoundBar>
        <div className="target-zone">
          <p className="hint">The answer was</p>
          <h1 className={`target${past.answer.length > 16 ? ' long' : ''}`}>{past.answer}</h1>
        </div>
        {past.best ? (
          <div className="best">
            <p className="hint">{room.solo ? 'Your winning question' : `Shortest winning question, by ${past.best.name}`}</p>
            <div>{pieces(past.best.prompt).length > 8 ? <p className="best-long">{past.best.prompt}</p> : <Chips text={past.best.prompt} />}<b>{plural(past.best.tokens, 'token')}</b></div>
          </div>
        ) : <p className="notice">{room.solo ? 'You missed this one, so today’s game is over.' : 'Nobody solved this one.'}</p>}
        <div className="system-question">
          <span className="hint">The system asked: </span>
          {past.question}
        </div>
        <div className="submit">
          <p className={error ? 'error' : mine?.solved ? 'good-text' : 'hint'} role={error ? 'alert' : undefined}>
            {error ?? (!mine ? '' : mine.solved ? `You solved it for ${plural(mine.tokens, 'token')}.`
              : mine.attempts ? `You spent ${plural(mine.tokens, 'token')} and didn’t solve it.`
              : 'You didn’t ask anything this round.')}
          </p>
          {me === room.ownerId && (
            <button className="btn primary" onClick={() => act('POST', '/next').catch((e) => setError(messageOf(e)))}>
              {room.solo ? (last ? 'See your result' : 'Next answer') : last ? 'Show final table' : 'Start next round'}
            </button>
          )}
        </div>
      </section>
      {room.solo ? <SoloProgress room={room} /> : <Standings room={room} me={me} title="Live points" />}
    </div>
  );
}
