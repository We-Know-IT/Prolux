import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Om oss',
  description: 'ProLux Shine är officiell distributör av Frescura och Virtus i Norden. Personlig säljare, B2B-prislistor och 1–2 dagars leverans för verkstäder, biltvättar och detailers.',
  alternates: { canonical: '/om-oss' },
  openGraph: { title: 'Om oss | ProLux Shine', description: 'ProLux Shine är officiell distributör av Frescura och Virtus i Norden. Personlig säljare, B2B-prislistor och 1–2 dagars leverans för verkstäder, biltvättar och detailers.', url: '/om-oss' },
}

export default function OmOssLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
