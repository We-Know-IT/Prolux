// Search engines and AI answer engines (SEO/AEO): the public address of the
// webshop, the company described as structured data, and a server-side read
// of the catalogue for page titles, product data and the sitemap.

export const SITE_URL = 'https://www.proluxshine.com'
export const SITE_NAME = 'ProLux Shine'

// Until the new webshop is live on www it must not be indexed (it is only
// previewed on crm.proluxshine.com), so robots and the pages say "noindex".
export const SHOP_LIVE = process.env.NEXT_PUBLIC_WEBSHOP_ON_WWW === 'true'

export interface SeoProduct {
  id: string; name: string; description: string | null; brand: string | null; sku: string | null
  image_url: string | null; unit: string | null; stock_qty: number | null; category_id: string | null; created_at?: string | null
}

// Anonymous read through Supabase REST (products and categories are public).
async function rest<T>(path: string): Promise<T | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 3600 } })
    return res.ok ? (await res.json()) as T : null
  } catch { return null }
}

const COLS = 'id,name,description,brand,sku,image_url,unit,stock_qty,category_id,created_at'

export async function seoProduct(id: string): Promise<(SeoProduct & { category: string | null }) | null> {
  if (!/^[\w-]{1,64}$/.test(id)) return null
  const rows = await rest<SeoProduct[]>(`products?select=${COLS}&id=eq.${id}&active=eq.true&limit=1`)
  const p = rows?.[0]
  if (!p) return null
  const cat = p.category_id ? await rest<{ name: string }[]>(`categories?select=name&id=eq.${p.category_id}&limit=1`) : null
  return { ...p, category: cat?.[0]?.name ?? null }
}

export async function seoProducts(): Promise<SeoProduct[]> {
  return (await rest<SeoProduct[]>(`products?select=${COLS}&active=eq.true&order=sort_order`)) ?? []
}

// One spelling per brand, the same as on the product cards.
export function brandName(brand?: string | null) {
  const b = (brand || '').trim()
  if (!b || /^pro\s*lux\s*shine$/i.test(b)) return 'ProLux Shine'
  if (/^frescura$/i.test(b)) return 'Frescura'
  if (/^virtus$/i.test(b)) return 'Virtus'
  return b
}

export const clip = (s: string | null | undefined, n: number) => {
  const t = (s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t
}

export const ORGANIZATION_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  legalName: 'Prolux Shine AB',
  url: SITE_URL,
  logo: `${SITE_URL}/logo-full-dark.svg`,
  description: 'Officiell distributör av de italienska bilvårdsvarumärkena Frescura och Virtus i Norden. Professionella bilvårdsprodukter för verkstäder, biltvättar, detailers och återförsäljare.',
  areaServed: ['SE', 'NO', 'DK', 'FI'],
  brand: [{ '@type': 'Brand', name: 'Frescura' }, { '@type': 'Brand', name: 'Virtus' }],
  contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', areaServed: 'SE', availableLanguage: ['sv', 'en'] }],
}

export const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'sv-SE',
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/produkter?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
}
