'use client';

import { useRouter } from 'next/navigation';
import { createTeam, joinTeam } from '@/lib/api';
import { saveSeat } from '@/lib/storage';
import type { Profile } from '@/lib/types';
import { Logo } from './Logo';
import { ProfileForm } from './ProfileForm';

export function EnterTeam({ code }: { code?: string }) {
  const router = useRouter();
  async function enter(profile: Profile) {
    const seat = code ? await joinTeam(code, profile) : await createTeam(profile);
    saveSeat(seat);
    router.replace(`/room/${seat.code}`);
  }
  return (
    <div className="shell">
      <header><Logo /></header>
      <main className="enter">
        <h1>{code ? `Join team ${code}` : 'Create your team'}</h1>
        <p className="lede">{code ? 'Choose how the others will see you.' : 'Choose how the others will see you. You get a code to share next.'}</p>
        <ProfileForm action={code ? 'Join team' : 'Create team'} busyLabel={code ? 'Joining' : 'Creating'} onSubmit={enter} />
      </main>
    </div>
  );
}
