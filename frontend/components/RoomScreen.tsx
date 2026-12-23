'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useRoom } from '@/lib/useRoom';
import { ConfirmButton } from './ConfirmButton';
import { Finished } from './Finished';
import { Loading } from './Loading';
import { Lobby } from './Lobby';
import { Logo } from './Logo';
import { Reveal } from './Reveal';
import { Round } from './Round';
import { Stage } from './Stage';

export function RoomScreen({ code }: { code: string }) {
  const router = useRouter();
  const { state, me, online, ended, error, clockOffset, act, submit, leave } = useRoom(code);

  const presenting = me !== null && state?.room.presenter?.id === me;

  useEffect(() => {
    if (ended === 'no-seat') router.replace(`/join?code=${code}`);
  }, [ended, code, router]);

  return (
    <div className="shell">
      <header className="bar">
        <Logo link={!state} />
        {state && !ended && (
          <div className="bar-end">
            {state.demo && <span className="demo-tag" title="Built-in answers, not Gemini">Demo AI</span>}
            {state.room.status !== 'lobby' && <span className="team-code"><span>Team </span>{code}</span>}
            {state.room.status === 'playing' && me === state.room.ownerId && (
              <ConfirmButton label="End round" confirm="End for all?" onConfirm={() => void act('POST', '/end-round').catch(() => {})} />
            )}
            {state.room.status === 'reveal' && presenting && (
              <button type="button" className="btn quiet" onClick={() => void act('POST', '/next').catch(() => {})}>
                {state.room.currentRound >= state.room.rounds ? 'Results' : 'Next round'}
              </button>
            )}
            <ConfirmButton label="Leave" confirm="Leave team?" onConfirm={() => void leave().then(() => router.replace('/'))} />
          </div>
        )}
      </header>
      {state && !online && !ended && <p className="toast" role="status">Connection lost. Reconnecting.</p>}
      <main>{content()}</main>
    </div>
  );

  function content() {
    if (ended === 'removed') {
      return (
        <div className="center">
          <h1>You’re no longer in this team</h1>
          <p className="lede">The team was closed, or the owner removed you.</p>
          <Link className="btn primary" href="/">Back to start</Link>
        </div>
      );
    }
    if (!state) return <div className="center" role="status">{error ? <p className="lede">{error}</p> : <Loading label="Opening your team" />}</div>;
    const { room, attempts } = state;
    if (presenting && (room.status === 'playing' || room.status === 'reveal')) return <Stage room={room} clockOffset={clockOffset} />;
    switch (room.status) {
      case 'lobby':
        return <Lobby room={room} me={me} act={act} />;
      case 'generating':
        return (
          <div className="center" role="status">
            <Loading />
            <h1>Picking {room.rounds} answers</h1>
            <p className="lede">Topic: {room.category}. Each answer is checked first, so every round can be solved.</p>
          </div>
        );
      case 'playing':
        return room.round && <Round room={room} me={me} attempts={attempts} clockOffset={clockOffset} submit={submit} />;
      case 'reveal':
        return <Reveal room={room} me={me} clockOffset={clockOffset} act={act} />;
      case 'finished':
        return <Finished room={room} me={me} act={act} />;
    }
  }
}
