import type { Metadata } from 'next';
import { EnterTeam } from '@/components/EnterTeam';

export const metadata: Metadata = { title: 'Create a team' };
export default function CreatePage() {
  return <EnterTeam />;
}
