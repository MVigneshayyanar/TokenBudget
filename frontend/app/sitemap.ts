import type { MetadataRoute } from 'next';
import { PAGES, SITE, UPDATED } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/solo', '/create', ...PAGES.map((page) => page.path)].map((path) => ({ url: SITE + path, lastModified: UPDATED }));
}
