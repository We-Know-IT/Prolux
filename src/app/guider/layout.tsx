import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Bilvårdsguider & tips',
  description: 'Steg-för-steg-guider om biltvätt, avfettning, fälgrengöring, polering och keramiskt lackskydd – från proffsen på ProLux Shine.',
  alternates: { canonical: '/guider' },
  openGraph: { title: 'Bilvårdsguider & tips | ProLux Shine', description: 'Steg-för-steg-guider om biltvätt, avfettning, fälgrengöring, polering och keramiskt lackskydd – från proffsen på ProLux Shine.', url: '/guider' },
}

export default function GuiderLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
