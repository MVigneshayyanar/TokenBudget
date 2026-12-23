import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EnterTeam } from '@/components/EnterTeam';

export const metadata: Metadata = { title: 'Join a team' };
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const clean = typeof code === 'string' ? code.toUpperCase() : '';
  if (!/^[A-Z0-9]{6}$/.test(clean)) redirect('/');
  return <EnterTeam code={clean} />;
}
