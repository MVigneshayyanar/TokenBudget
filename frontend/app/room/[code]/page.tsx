import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RoomScreen } from '@/components/RoomScreen';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Team ${(await params).code.toUpperCase()}` };
}
export default async function RoomPage({ params }: Props) {
  const code = (await params).code.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) redirect('/');
  return <RoomScreen code={code} />;
}
