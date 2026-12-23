'use client';

import { useState } from 'react';
import { messageOf } from '@/lib/api';
import { names, pieces, plural } from '@/lib/tokens';
import type { Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Chips } from './Chips';
import { Podium, STEPS } from './Podium';
import { PointsTable } from './Standings';

export function Finished({ room, me, act }: { room: Room; me: string | null; act: RoomActions['act'] }) {
  const [view, setView] = useState<'table' | 'rounds'>('table');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const winners = room.players[0]?.solved ? room.players.filter((p) => p.rank === 1) : [];
  const isOwner = me === room.ownerId;
  const rest = room.players.slice(STEPS);
  const note = (p: Room['players'][number]) => plural(p.attempts, 'question');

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
        <div className="winner-who">
          <h1>{winners.length === 0 ? 'Nobody solved a round this time' : winners.length === 1 ? `${winners[0]!.name} wins` : winners.length < 4 ? `${names(winners.map((w) => w.name))} share the win` : `${winners.length} players share the win`}</h1>
          <p role={error ? 'alert' : undefined}>
            {error ?? (winners[0] ? `${plural(winners[0].solved, 'round')} solved with ${plural(winners[0].tokens, 'token')}` : 'Try an easier category.')}
          </p>
        </div>
        <Podium players={room.players} me={me} note={note} entrance />
        <div className={isOwner ? 'pair' : 'pair one'}>
          <button className="btn primary" disabled={busy}
            onClick={() => run(async () => (await import('@/lib/pdf')).downloadResults(room), 'The PDF could not be created. Try again.')}>
            Download PDF
          </button>
          {isOwner && <button className="btn" disabled={busy} onClick={() => run(() => act('POST', '/play-again'))}>Play again</button>}
        </div>
      </section>

      {/* Phones show one panel at a time. Wider screens show both and hide this switch. */}
      {rest.length > 0 && (
        <div className="tabs switch">
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Everyone else</button>
          <button type="button" aria-pressed={view === 'rounds'} onClick={() => setView('rounds')}>Every round</button>
        </div>
      )}

      <div className={`duo even ${rest.length ? `show-${view}` : 'solo'}`} style={{ '--rows': rest.length } as React.CSSProperties}>
        {rest.length > 0 && (
          <section className="panel standings">
            <header className="panel-head"><h2>Everyone else</h2></header>
            <PointsTable players={rest} me={me} label="Everyone else" rounds={room.rounds} note={note} />
          </section>
        )}
        <section className="panel rounds">
          <header className="panel-head"><h2>Every round</h2></header>
          <ol className="scroll recap" tabIndex={0} aria-label="Every round">
            {room.history.map((r) => (
              <li key={r.number}>
                <b className="rank">{r.number}</b>
                <div>
                  <div className="recap-top"><b>{r.answer}</b><span className="hint">{r.best ? `${r.best.name}, ${plural(r.best.tokens, 'token')}` : 'Not solved'}</span></div>
                  {r.best && (pieces(r.best.prompt).length > 8 ? <p className="asked">{r.best.prompt}</p> : <Chips text={r.best.prompt} />)}
                  <p className="hint">{r.question}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
