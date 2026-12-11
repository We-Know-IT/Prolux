import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Bli företagskund – B2B-priser upp till 40 %',
  description: 'Bli företagskund hos ProLux Shine och handla Frescura och Virtus till företagspris. Personlig prislista med upp till 40 % rabatt, faktura, ingen bindningstid och leverans inom 1–2 dagar.',
  alternates: { canonical: '/foretagskund' },
  openGraph: { title: 'Bli företagskund – B2B-priser upp till 40 % | ProLux Shine', description: 'Bli företagskund hos ProLux Shine och handla Frescura och Virtus till företagspris. Personlig prislista med upp till 40 % rabatt, faktura, ingen bindningstid och leverans inom 1–2 dagar.', url: '/foretagskund' },
}

export default function ForetagskundLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
