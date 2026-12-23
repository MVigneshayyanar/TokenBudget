import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Figtree } from 'next/font/google';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body' });

export const metadata: Metadata = {
  title: { default: 'Token Budget', template: '%s | Token Budget' },
  description: 'A party game: you see the answer, and the shortest question that gets it from the AI wins.',
};
// resizes-content keeps the question box above the on-screen keyboard.
export const viewport: Viewport = { themeColor: '#f3f4fa', interactiveWidget: 'resizes-content' };

// The security policy uses a fresh nonce per request, so pages cannot be prebuilt.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
