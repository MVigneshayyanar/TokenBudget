'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createTeam, findTeam, joinTeam, playSolo } from '@/lib/api';
import { deviceKey, saveSeat, saveSolo } from '@/lib/storage';
import { LIMITS, type Profile } from '@/lib/types';
import { Lock } from './Lock';
import { Logo } from './Logo';
import { ProfileForm } from './ProfileForm';
import { QuietLink as Link } from './QuietLink';

export function EnterTeam({ code, solo = false }: { code?: string; solo?: boolean }) {
  const router = useRouter();
  const [isPublic, setIsPublic] = useState(false);
  const [teamName, setTeamName] = useState('');
  const creating = !solo && !code;
  // The code alone is enough to join, so a failed lookup only leaves the name out.
  useEffect(() => {
    if (code) findTeam(code).then((team) => setTeamName(team.teamName), () => {});
  }, [code]);
  async function enter(profile: Profile) {
    const seat = solo ? await playSolo(profile, deviceKey()) : code ? await joinTeam(code, profile) : await createTeam(profile, { isPublic, ...(teamName.trim() && { teamName: teamName.trim() }) });
    (solo ? saveSolo : saveSeat)(seat);
    router.replace(`/room/${seat.code}`);
  }
  return (
    <div className="shell">
      {/* Invited friends arrive here first, so the rules are one tap away. */}
      <header className="bar links">
        <Link href="/how-to-play">How to play</Link>
        <Logo />
        <Link href="/privacy">Privacy</Link>
      </header>
      <main>
        <div className="enter">
          <h1>{solo ? 'Today’s solo game' : code ? `Join ${teamName || `team ${code}`}` : 'Create your team'}</h1>
          <ProfileForm action={solo ? 'Start' : code ? 'Join team' : 'Create team'} busyLabel={solo ? 'Starting' : code ? 'Joining' : 'Creating'} onSubmit={enter}
            note={solo ? '5 answers. Miss one and it’s over until tomorrow.' : !creating ? 'This is how your team sees you.'
              : isPublic ? 'Anyone can join from the home page.' : 'Only people with your code can join.'}
            field={creating && (
              <div className="field">
                <label htmlFor="team-name">Team name</label>
                <input id="team-name" value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={LIMITS.teamNameChars} autoComplete="off" placeholder="Team name" />
              </div>
            )}>
            {creating && (
              <div className="tabs privacy" role="group" aria-label="Who can join">
                <button type="button" aria-pressed={!isPublic} onClick={() => setIsPublic(false)}><Lock open={false} /> Private</button>
                <button type="button" aria-pressed={isPublic} onClick={() => setIsPublic(true)}><Lock open /> Public</button>
              </div>
            )}
          </ProfileForm>
        </div>
      </main>
    </div>
  );
}
