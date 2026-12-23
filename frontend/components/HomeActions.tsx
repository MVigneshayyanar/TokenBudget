'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { findTeam, messageOf } from '@/lib/api';
import { getSeat, lastTeam } from '@/lib/storage';

export const tidyCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export function HomeActions() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => setLast(lastTeam()), []);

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
      <Link href="/create" className="btn primary big">Create a team</Link>
      <form onSubmit={join} className="join" noValidate>
        <label htmlFor="code">Or join with a team code</label>
        <div className="row">
          <input id="code" className="code-input" value={code} onChange={(e) => { setCode(tidyCode(e.target.value)); setError(null); }}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? 'code-error' : undefined} />
          <button className="btn" disabled={busy}>{busy ? 'Checking' : 'Join team'}</button>
        </div>
        {error && <p id="code-error" className="error" role="alert">{error}</p>}
      </form>
      {last && <Link className="rejoin" href={`/room/${last}`}>Go back to team {last}</Link>}
    </div>
  );
}
