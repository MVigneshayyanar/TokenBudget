import { EnterTeam } from '@/components/EnterTeam';
import { about } from '@/lib/site';

export const metadata = about('/create', 'Create a team | Token Budget',
  'Set up a free Token Budget game in seconds. Name your team, share the code, then pick the topic, the rounds and the time.');
export default function CreatePage() {
  return <EnterTeam />;
}
