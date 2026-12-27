'use client';

import Link from 'next/link';
import { plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import { PdfButton, RoundList } from './Finished';
import { Avatar } from './Avatar';

const numbers = (room: Room) => Array.from({ length: room.rounds }, (_, i) => i + 1);

/** Takes the place of the points table when one person plays. */
export function SoloProgress({ room }: { room: Room }) {
  const tokens = room.players[0]?.tokens ?? 0;
  return (
    <section className="panel standings">
      <header className="panel-head"><h2>Today’s solo game</h2></header>
      <div className="scroll" tabIndex={0} role="region" aria-label="Today’s solo game">
        <table className="progress">
          <thead><tr><th scope="col"><span className="sr-only">Round</span></th><th scope="col">Answer</th><th scope="col">{plural(tokens, 'token')}</th></tr></thead>
          <tbody>
            {numbers(room).map((n) => {
              const past = room.history.find((r) => r.number === n);
              const now = room.round?.number === n;
              const solved = past ? past.solvedBy > 0 : now && Boolean(room.players[0]?.round.solved);
              return (
                <tr key={n} className={now ? 'me' : solved ? 'done' : ''}>
                  <td className="rank">{n}</td>
                  <td>{past?.answer ?? (now ? room.round!.answer : <span className="hint">Hidden</span>)}</td>
                  <td className="num">{solved ? <b className="good-text">Solved</b> : past ? <b className="error">Missed</b> : now ? 'Now' : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SoloFinished({ room }: { room: Room }) {
  const me = room.players[0];
  if (!me) return null;
  return (
    <div className="finished">
      <section className="winner solo">
        <Avatar avatar={me.avatar} size={96} />
        <h1>{room.solo?.lost ? `Out in round ${room.currentRound}` : `All ${room.rounds} solved`}</h1>
        <p className="solo-steps" role="img" aria-label={`${me.solved} of ${room.rounds} solved`}>
          {numbers(room).map((n) => {
            const past = room.history.find((r) => r.number === n);
            return <span key={n} className={past ? (past.solvedBy ? 'yes' : 'no') : ''}>{past ? (past.solvedBy ? '✓' : '✕') : n}</span>;
          })}
        </p>
        <p>{plural(me.tokens, 'token')} spent. Five new answers tomorrow.</p>
        <div className="pair">
          <PdfButton room={room} />
          <Link className="btn" href="/create">Play with friends</Link>
        </div>
      </section>
      <div className="duo even solo"><RoundList room={room} /></div>
    </div>
  );
}
