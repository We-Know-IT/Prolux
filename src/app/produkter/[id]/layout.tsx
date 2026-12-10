import type { Metadata } from 'next'
import { seoProduct, brandName, clip, SITE_URL, SITE_NAME } from '@/lib/seo'
import JsonLd from '@/components/seo/JsonLd'

// The product page itself is interactive (client side); this layout gives it
// a real title, description, share image and Product data for Google and AI
// answer engines, rendered on the server.
type Props = { children: React.ReactNode; params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { id } = await params
  const p = await seoProduct(id)
  if (!p) return { title: 'Produkten hittades inte', robots: { index: false } }
  const brand = brandName(p.brand)
  const title = `${p.name} – ${brand}`
  const description = clip(p.description, 155) || `${p.name} från ${brand}. Professionell bilvård från Italien – B2B-priser, 1–2 dagars leverans.`
  return {
    title,
    description,
    alternates: { canonical: `/produkter/${p.id}` },
    openGraph: { type: 'website', title: `${title} | ${SITE_NAME}`, description, url: `${SITE_URL}/produkter/${p.id}`, images: p.image_url ? [{ url: p.image_url, alt: p.name }] : undefined },
  }
}

export default async function ProductLayout({ children, params }: Props) {
  const { id } = await params
  const p = await seoProduct(id)
  return (
    <>
      {p && <JsonLd data={[
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          '@id': `${SITE_URL}/produkter/${p.id}#product`,
          name: p.name,
          description: clip(p.description, 5000) || undefined,
          image: p.image_url ? [p.image_url] : undefined,
          sku: p.sku || undefined,
          brand: { '@type': 'Brand', name: brandName(p.brand) },
          category: p.category || undefined,
          countryOfOrigin: 'IT',
          url: `${SITE_URL}/produkter/${p.id}`,
          seller: { '@id': `${SITE_URL}/#organization` },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Hem', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Produkter', item: `${SITE_URL}/produkter` },
            ...(p.category ? [{ '@type': 'ListItem', position: 3, name: p.category, item: `${SITE_URL}/produkter?kat=${encodeURIComponent(p.category)}` }] : []),
            { '@type': 'ListItem', position: p.category ? 4 : 3, name: p.name },
          ],
        },
      ]} />}
      {children}
    </>
  )
}
