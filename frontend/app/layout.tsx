import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Figtree } from 'next/font/google';
import { Props } from '@/components/Props';
import { Visits } from '@/components/Visits';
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
  // Proves to Bing Webmaster Tools that the site is ours.
  verification: { other: { 'msvalidate.01': 'AF7A9C7FAF66E50EB3E9934B9669EF63' } },
};
// resizes-content keeps the question box above the on-screen keyboard.
export const viewport: Viewport = { themeColor: '#221f5c', interactiveWidget: 'resizes-content' };

// The security policy uses a fresh nonce per request, so pages cannot be prebuilt.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body><Props />{children}<Visits /></body>
    </html>
  );
}
