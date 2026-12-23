'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useRoom } from '@/lib/useRoom';
import { ConfirmButton } from './ConfirmButton';
import { Finished } from './Finished';
import { Lobby } from './Lobby';
import { Logo } from './Logo';
import { Reveal } from './Reveal';
import { Round } from './Round';

export function RoomScreen({ code }: { code: string }) {
  const router = useRouter();
  const { state, me, online, ended, error, clockOffset, act, submit, leave } = useRoom(code);

  useEffect(() => {
    if (ended === 'no-seat') router.replace(`/join?code=${code}`);
  }, [ended, code, router]);

  return (
    <div className="shell">
      <header>
        <Logo link={!state} />
        {state && !ended && (
          <div className="row">
            {state.room.status !== 'lobby' && <span className="team-code"><span>Team </span>{code}</span>}
            <ConfirmButton label="Leave" confirm="Leave this team?" onConfirm={() => void leave().then(() => router.replace('/'))} />
          </div>
        )}
      </header>
      {state?.demo && <p className="banner">Demo AI is on: built-in answers, not Gemini.</p>}
      {state && !online && !ended && <p className="banner warn" role="status">Connection lost. Reconnecting.</p>}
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
    if (!state) return <div className="center" role="status"><p className="lede">{error ?? 'Opening your team'}</p></div>;
    const { room, attempts } = state;
    switch (room.status) {
      case 'lobby':
        return <Lobby room={room} me={me} act={act} />;
      case 'generating':
        return (
          <div className="center" role="status">
            <div className="writing" aria-hidden="true">{[3, 2, 4, 2, 3].map((w, i) => <span key={i} className={`chip t${i + 1}`} style={{ width: `${w * 1.4}rem`, animationDelay: `${i * 160}ms` }} />)}</div>
            <h1>Picking {room.rounds} answers about {room.category}</h1>
            <p className="lede">Gemini checks each one first, so every round can be solved.</p>
          </div>
        );
      case 'playing':
        return room.round && <Round room={room} me={me} attempts={attempts} clockOffset={clockOffset} act={act} submit={submit} />;
      case 'reveal':
        return <Reveal room={room} me={me} clockOffset={clockOffset} act={act} />;
      case 'finished':
        return <Finished room={room} me={me} act={act} />;
    }
  }
}
