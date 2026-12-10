import HomeClient from '@/components/home/HomeClient'
import JsonLd from '@/components/seo/JsonLd'
import { DEFAULT_FAQ, FaqItem } from '@/lib/site-content'
import { ORGANIZATION_LD, WEBSITE_LD } from '@/lib/seo'

export const dynamic = 'force-dynamic'

// The questions on the start page, as edited in "Redigera sida" (or the defaults).
async function faqItems(): Promise<FaqItem[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (url && key) {
    try {
      const res = await fetch(`${url}/rest/v1/site_content?select=data&id=eq.home&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 600 } })
      const rows = res.ok ? await res.json() : null
      const faq = rows?.[0]?.data?.faq
      if (Array.isArray(faq)) return faq
    } catch {}
  }
  return DEFAULT_FAQ
}

// The start page is interactive (client side); the company, the site search
// and the FAQ are sent as structured data from the server, so search engines
// and AI answer engines read them without running any JavaScript.
export default async function HomePage() {
  const faq = (await faqItems()).filter(f => f?.q?.trim() && f?.a?.trim())
  return (
    <>
      <JsonLd data={[
        ORGANIZATION_LD,
        WEBSITE_LD,
        ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
      ]} />
      <HomeClient />
    </>
  )
}
