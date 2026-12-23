'use client';

import { useRef } from 'react';
import { plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import { useFlight } from '@/lib/useFlight';
import { useMoves } from '@/lib/useMoves';
import { Podium, STEPS } from './Podium';
import { RoundBar } from './Round';
import { PointsTable, roundNote } from './Standings';
import { clock, useCountdown } from './useCountdown';

/** What a presenting owner sees while the others play: the points, live. Stays mounted from round to round. */
export function Stage({ room, clockOffset }: { room: Room; clockOffset: number }) {
  const board = useRef<HTMLDivElement>(null);
  const moves = useMoves(room);
  useFlight(board, room.players);
  const playing = room.status === 'playing' && room.round !== null;
  const left = useCountdown(playing ? room.round!.endsAt : room.nextAt, clockOffset);
  const past = room.history.at(-1);
  const answer = playing ? room.round!.answer : past?.answer;
  const rest = room.players.slice(STEPS);
  const note = (p: Room['players'][number]) => roundNote(p, playing);
  const solved = room.players.filter((p) => p.round.solved).length;
  const quiet = playing
    ? `${solved} of ${plural(room.players.length, 'player')} solved this round`
    : past?.best ? `Shortest question: ${plural(past.best.tokens, 'token')}, by ${past.best.name}` : 'Nobody solved this one';

  return (
    <div className={`duo play stage${rest.length ? '' : ' solo'}`} ref={board} style={{ '--rows': rest.length } as React.CSSProperties}>
      <section className="panel round">
        <RoundBar left={`Round ${room.currentRound} of ${room.rounds}`} category={room.category}>
          {playing
            ? <span className={`timer${left <= 10 ? ' low' : ''}`} role="timer" aria-label="Time left">{clock(left)}</span>
            : <span className="next-in">{room.currentRound >= room.rounds ? 'Results' : 'Next'} in {left}s</span>}
        </RoundBar>
        <div className="time-track" aria-hidden="true"><span style={{ transform: `scaleX(${playing ? Math.min(1, left / room.roundSeconds) : 0})` }} /></div>
        <h1 className={`stage-answer${(answer?.length ?? 0) > 16 ? ' long' : ''}`} title={answer}><span className="hint">Answer</span> {answer}</h1>
        <p className={`news${moves ? ' fresh' : ''}`} role="status"><span key={moves?.id ?? 'quiet'}>{moves?.news ?? quiet}</span></p>
        <Podium players={room.players} me={null} note={note} moves={moves?.by} />
      </section>
      {rest.length > 0 && (
        <section className="panel standings">
          <header className="panel-head"><h2>Everyone else</h2></header>
          <PointsTable players={rest} me={null} label="Everyone else" note={note} moves={moves?.by} />
        </section>
      )}
    </div>
  );
}
