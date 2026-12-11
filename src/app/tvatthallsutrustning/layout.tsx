import type { Metadata } from 'next'

const description = 'Utrustning till tvätthallar och gör-det-själv-hallar: svängarmar, högtryckspistoler, skumlansar, slangar och kopplingar. Säljs på offert av ProLux Shine.'

export const metadata: Metadata = {
  title: 'Tvätthallsutrustning',
  description,
  alternates: { canonical: '/tvatthallsutrustning' },
  openGraph: { title: 'Tvätthallsutrustning | ProLux Shine', description, url: '/tvatthallsutrustning' },
}

export default function EquipmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
