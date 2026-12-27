'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { liveNow } from '@/lib/api';
import { getSeat } from '@/lib/storage';
import { plural } from '@/lib/tokens';
import type { OpenRoom } from '@/lib/types';
import { Avatar } from './Avatar';
import { Lock } from './Lock';
import { Count } from './Podium';
import { QuietLink as Link } from './QuietLink';

const CHECK_MS = 5_000;
type LiveState = Awaited<ReturnType<typeof liveNow>> | null;
const Live = createContext<LiveState>(null);

/** Checks the player count and the public teams once for the whole home page. */
export function LiveProvider({ children }: { children: React.ReactNode }) {
  const [live, setLive] = useState<LiveState>(null);

  useEffect(() => {
    let closed = false;
    const check = async () => {
      if (document.hidden) return;
      const now = await liveNow().catch(() => null); // Nothing is better than something stale.
      if (!closed) setLive(now);
    };
    void check();
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      closed = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return <Live value={live}>{children}</Live>;
}

/** Its place is kept while loading, so the page does not jump. */
export function LiveCount() {
  const live = useContext(Live);
  return (
    <p className={`live${live ? '' : ' waiting-count'}`} data-nosnippet="">
      <span className="live-dot" aria-hidden="true" />
      {live?.players ? <span><b><Count value={live.players} grouped /></b> {live.players === 1 ? 'player' : 'players'} playing now</span> : <span>Be the first to play now</span>}
    </p>
  );
}

const stage = (r: OpenRoom) => (r.status === 'lobby' ? 'Waiting to start' : r.status === 'generating' ? 'Starting' : `Round ${r.currentRound} of ${r.rounds}`);

/** One row that slides sideways, so any number of teams takes the same space. */
export function PublicRooms() {
  const live = useContext(Live);
  return (
    <section className="rooms" aria-labelledby="rooms-title" data-nosnippet="">
      <h2 id="rooms-title"><Lock open /> Public teams</h2>
      {live?.rooms.length ? (
        <ul className="rooms-row" tabIndex={0} aria-label="Public teams">
          {live.rooms.map((r) => (
            <li key={r.code}>
              <Link rel="nofollow" href={getSeat(r.code) ? `/room/${r.code}` : `/join?code=${r.code}`} aria-label={`Join ${r.teamName}, by ${r.owner}, ${plural(r.players, 'player')}, ${stage(r)}`}>
                <Avatar avatar={r.avatar} size={36} />
                <span><b>{r.teamName}</b><small>{plural(r.players, 'player')} · {stage(r)}{r.category && ` · ${r.category}`}</small></span>
                <span className="room-join" aria-hidden="true">Join</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="rooms-none">{live ? 'None open right now. Create one and unlock it.' : ''}</p>}
    </section>
  );
}
