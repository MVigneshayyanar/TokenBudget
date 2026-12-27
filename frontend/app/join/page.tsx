import { redirect } from 'next/navigation';
import { EnterTeam } from '@/components/EnterTeam';
import { about, SUMMARY } from '@/lib/site';

// What friends see in the chat where the link was shared.
export const metadata = about('/join', 'You’re invited to play Token Budget', SUMMARY, true);
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const clean = typeof code === 'string' ? code.toUpperCase() : '';
  if (!/^[A-Z0-9]{6}$/.test(clean)) redirect('/');
  return <EnterTeam code={clean} />;
}
