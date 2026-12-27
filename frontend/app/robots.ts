import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// Everyone may read everything, AI assistants included. Team pages ask not to be listed, which only works if they can be read.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE}/sitemap.xml` };
}
