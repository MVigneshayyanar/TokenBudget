import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Figtree } from 'next/font/google';
import { Props } from '@/components/Props';
import { about, NAME, SITE, SUMMARY } from '@/lib/site';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body' });

// Pages that say nothing about themselves are private ones, such as a team's game.
export const metadata: Metadata = {
  ...about('/', NAME, SUMMARY, true),
  metadataBase: new URL(SITE),
  applicationName: NAME,
  title: { default: NAME, template: `%s | ${NAME}` },
};
// resizes-content keeps the question box above the on-screen keyboard.
export const viewport: Viewport = { themeColor: '#221f5c', interactiveWidget: 'resizes-content' };

// The security policy uses a fresh nonce per request, so pages cannot be prebuilt.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body><Props />{children}</body>
    </html>
  );
}
