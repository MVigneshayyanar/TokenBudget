import { EnterTeam } from '@/components/EnterTeam';
import { about } from '@/lib/site';

export const metadata = about('/solo', 'Daily solo AI challenge: 5 answers, one try | Token Budget',
  'Five general knowledge answers a day, the same for everyone. Write a short question for each that makes the AI say it. Miss one and it is over until tomorrow.');
export default function SoloPage() {
  return <EnterTeam solo />;
}
