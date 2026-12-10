import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Bilvårdsprodukter – Frescura & Virtus | ProLux Shine', template: '%s | ProLux Shine' },
  description: 'Handla professionella bilvårdsprodukter från Frescura och Virtus: bilschampo, avfettning, fälgrengöring, polermedel, vax och keramiskt lackskydd. B2B-priser upp till 40 % rabatt.',
  alternates: { canonical: '/produkter' },
  openGraph: {
    title: 'Bilvårdsprodukter – Frescura & Virtus | ProLux Shine',
    description: 'Professionella bilvårdsprodukter från Italien. B2B-priser för verkstäder, biltvättar och detailers.',
    url: '/produkter',
  },
}

export default function ProdukterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
