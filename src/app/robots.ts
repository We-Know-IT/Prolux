import { MetadataRoute } from 'next'
import { SITE_URL, SHOP_LIVE } from '@/lib/seo'

// Nothing is indexed until the new webshop is live on www; after that,
// everything public is, except the logged-in parts and the checkout.
export default function robots(): MetadataRoute.Robots {
  if (!SHOP_LIVE) return { rules: [{ userAgent: '*', disallow: '/' }] }
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin/', '/crm/', '/portal/', '/kassa', '/login', '/auth/', '/reset-password'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
