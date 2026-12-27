'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { findTeam, messageOf } from '@/lib/api';
import { getSeat, lastTeam, soloToday } from '@/lib/storage';

export const tidyCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export function HomeActions() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [solo, setSolo] = useState<string | null>(null);
  useEffect(() => {
    setLast(lastTeam());
    setSolo(soloToday());
  }, []);

  async function join(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) return setError('Team codes have 6 characters.');
    setBusy(true);
    setError(null);
    try {
      await findTeam(code);
      router.push(getSeat(code) ? `/room/${code}` : `/join?code=${code}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <div className="start">
      <section className="panel choice quick">
        <h2>Play solo</h2>
        <p className="hint">{solo ? 'One game a day. Come back tomorrow.' : '5 general knowledge answers, once a day.'}</p>
        <Link href={solo ? `/room/${solo}` : '/solo'} className="btn">{solo ? 'Today’s game' : 'Play solo'}</Link>
      </section>
      <section className="panel choice quick">
        <h2>Start a team</h2>
        <p className="hint">You get a code to share.</p>
        <Link href="/create" className="btn primary">Create a team</Link>
      </section>
      <form onSubmit={join} className="panel choice" noValidate>
        <h2>Join a team</h2>
        <label htmlFor="code" id="code-note" className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>
          {error ?? 'Got a team code? Enter it here.'}
        </label>
        <div className="combo">
          <input id="code" className="code-input" value={code} onChange={(e) => { setCode(tidyCode(e.target.value)); setError(null); }}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABC234" aria-invalid={!!error} />
          <button className="btn dark" disabled={busy}>{busy ? 'Checking' : 'Join team'}</button>
        </div>
      </form>
      {last && <Link className="rejoin" href={`/room/${last}`}>Go back to team {last}</Link>}
    </div>
  );
}
