import { MetadataRoute } from 'next';
import { SUPPORTED_TOKENS } from '@/lib/constants';
import { SLUGS } from './flash/docs/nav';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://vaea.fi';

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/flash`, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
    { url: `${base}/flash/vision`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/flash/docs`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/flash/learn`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/flash/pool-loan`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/flash/glossary`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/flash/tools`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/flash/tools/collateral-swap`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/flash/tools/self-liquidation`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/flash/tools/leverage`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
  ];

  // All documentation sub-pages — auto-synced from nav.ts
  const docPages: MetadataRoute.Sitemap = SLUGS.map(slug => ({
    url: `${base}/flash/docs/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  // Token detail pages
  const tokenPages: MetadataRoute.Sitemap = SUPPORTED_TOKENS.map(token => ({
    url: `${base}/flash/${token.symbol}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));

  return [...staticPages, ...docPages, ...tokenPages];
}
