import type { Metadata } from 'next';

export const SITE = 'https://tokenbudget.reversun.com';
export const NAME = 'Token Budget';
export const SUMMARY =
  'We show the answer. You write the shortest question that makes the AI say it. A free online party game for friends, teams or solo play. No app, no sign-up.';
/** The company behind the game, under the same id its own website uses. */
export const MAKER = {
  '@type': 'Organization',
  '@id': 'https://www.reversun.com/#organization',
  name: 'Reversun',
  url: 'https://www.reversun.com',
};
const share = { url: '/share.png', width: 1200, height: 630, alt: 'Token Budget. We give the answer. You ask the shortest question.' };

/** What a page tells search engines and chat previews. Private pages stay out of search but still preview well. */
export function about(path: string, title: string, description: string, isPrivate = false): Metadata {
  return {
    title: { absolute: title },
    description,
    robots: isPrivate ? { index: false, follow: true } : { index: true, follow: true, 'max-image-preview': 'large' },
    ...(!isPrivate && { alternates: { canonical: path } }),
    openGraph: { type: 'website', siteName: NAME, url: path, title, description, images: [share] },
    twitter: { card: 'summary_large_image' },
  };
}

/** The pages to read, in the order they are linked. */
export const PAGES = [
  { path: '/how-to-play', label: 'How to play' },
  { path: '/what-is-a-token', label: 'About tokens' },
  { path: '/team-building', label: 'For work teams' },
  { path: '/ai-workshop', label: 'For workshops' },
  { path: '/privacy', label: 'Privacy' },
];
/** When the words on these pages last really changed. Search engines stop trusting dates that move for no reason. */
export const UPDATED = '2026-12-27';
