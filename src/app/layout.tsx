import type { Metadata } from 'next'
import './globals.css'
import { SITE_URL, SITE_NAME, SHOP_LIVE } from '@/lib/seo'

const TITLE = 'ProLux Shine – professionell bilvård från Italien'
const DESCRIPTION = 'Officiell distributör av Frescura och Virtus i Norden. Bilschampo, avfettning, fälgrengöring, polermedel och keramiskt lackskydd för verkstäder, biltvättar och detailers. Upp till 40 % B2B-rabatt, 1–2 dagars leverans.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: 'Prolux Shine AB',
  // The new webshop is only previewed until it goes live on www: keep it out of search until then.
  robots: SHOP_LIVE ? { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } : { index: false, follow: false },
  openGraph: {
    type: 'website',
    locale: 'sv_SE',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'ProLux Shine – professionell bilvård från Italien' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og-image.jpg'] },
  alternates: { canonical: '/' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body>{children}</body>
    </html>
  )
}
