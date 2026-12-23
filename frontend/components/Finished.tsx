'use client';

import { useState } from 'react';
import { messageOf } from '@/lib/api';
import { plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Avatar } from './Avatar';
import { Chips } from './Chips';

const names = (list: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(list);

export function Finished({ room, me, act }: { room: Room; me: string | null; act: RoomActions['act'] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const winners = room.players[0]?.solved ? room.players.filter((p) => p.rank === 1) : [];
  const isOwner = me === room.ownerId;

  async function run(work: () => Promise<unknown>, failure?: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(failure ?? messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="finished">
      <section className="winner">
        {winners.length > 0 && <div className="winner-faces">{winners.slice(0, 4).map((p) => <Avatar key={p.id} avatar={p.avatar} size={132} />)}</div>}
        <div>
          <h1>{winners.length === 0 ? 'Nobody solved a round this time' : winners.length === 1 ? `${winners[0]!.name} wins` : `${names(winners.map((w) => w.name))} share the win`}</h1>
          {winners[0] && <p>{plural(winners[0].solved, 'round')} solved with {plural(winners[0].tokens, 'token')}</p>}
          <div className="row">
            <button className="btn primary" disabled={busy}
              onClick={() => run(async () => (await import('@/lib/pdf')).downloadResults(room), 'The PDF could not be created. Try again.')}>
              Download PDF
            </button>
            {isOwner && <button className="btn" disabled={busy} onClick={() => run(() => act('POST', '/play-again'))}>Play again</button>}
          </div>
          {!isOwner && <p className="hint">The owner can start another game with this team.</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </section>

      <section>
        <h2>Final table</h2>
        <div className="scroll">
          <table className="final">
            <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Solved</th><th scope="col">Tokens</th><th scope="col">Questions</th></tr></thead>
            <tbody>
              {room.players.map((p) => (
                <tr key={p.id} className={p.id === me ? 'me' : ''}>
                  <td className="rank">{p.rank}</td>
                  <td><span className="who"><Avatar avatar={p.avatar} size={36} /><b>{p.name}{p.id === me && ' (you)'}</b></span></td>
                  <td className="num"><b>{p.solved}</b> of {room.rounds}</td>
                  <td className="num">{p.tokens}</td>
                  <td className="num">{p.attempts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Every round</h2>
        <ol className="recap">
          {room.history.map((r) => (
            <li key={r.number}>
              <p className="recap-answer">{r.answer}</p>
              <p>{r.question}</p>
              {r.best ? <p className="recap-best"><Chips text={r.best.prompt} /><span className="hint">{r.best.name}, {plural(r.best.tokens, 'token')}</span></p>
                : <p className="hint">Nobody solved it</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
