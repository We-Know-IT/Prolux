import { MetadataRoute } from 'next'
import { SITE_URL, seoProducts } from '@/lib/seo'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL,                       lastModified: now, changeFrequency: 'weekly',  priority: 1 },
    { url: `${SITE_URL}/produkter`,        lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${SITE_URL}/tvatthallsutrustning`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/aterforsaljare`,   lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/guider`,           lastModified: now, changeFrequency: 'weekly',  priority: 0.7 },
    { url: `${SITE_URL}/om-oss`,           lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ]
  const products = (await seoProducts()).map(p => ({
    url: `${SITE_URL}/produkter/${p.id}`,
    lastModified: p.created_at ? new Date(p.created_at) : now,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
    ...(p.image_url ? { images: [p.image_url] } : {}),
  }))
  return [...pages, ...products]
}
