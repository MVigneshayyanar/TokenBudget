import type { MetadataRoute } from 'next';
import { NAME, SUMMARY } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NAME,
    short_name: NAME,
    description: SUMMARY,
    start_url: '/',
    display: 'standalone',
    background_color: '#221f5c',
    theme_color: '#221f5c',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
