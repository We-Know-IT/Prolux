import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Bli återförsäljare – B2B-priser upp till 40 %',
  description: 'Bli återförsäljare av Frescura och Virtus. Personlig prislista med upp till 40 % rabatt, faktura, ingen bindningstid och leverans inom 1–2 dagar.',
  alternates: { canonical: '/aterforsaljare' },
  openGraph: { title: 'Bli återförsäljare – B2B-priser upp till 40 % | ProLux Shine', description: 'Bli återförsäljare av Frescura och Virtus. Personlig prislista med upp till 40 % rabatt, faktura, ingen bindningstid och leverans inom 1–2 dagar.', url: '/aterforsaljare' },
}

export default function AterforsaljareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
