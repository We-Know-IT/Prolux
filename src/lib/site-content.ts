import { createClient } from '@/lib/supabase/client'
import { STOCK } from '@/lib/stock-images'

// All editable marketing-site content lives in one Supabase table,
// `site_content` (id text primary key, data jsonb). Each id below is one
// row. Admin edits it under /admin/content/*, and the public pages read
// it – falling back to the DEFAULT_* constants (today's hardcoded
// copy) whenever a row hasn't been saved yet, so nothing breaks before
// the first edit.

export interface HeroSlide {
  image_url: string
  label: string
  heading: string
  sub: string
}
export interface CategoryCard {
  name: string
  img: string
}
export interface WhyFeature {
  icon: string
  title: string
  desc: string
}
export interface ProCenterContent {
  eyebrow: string
  heading: string
  sub: string
  bullets: string[]
  ctaLabel: string
  badge: string
}
export interface BrandStoryContent {
  eyebrow: string
  heading: string
  paragraphs: string[]
  brand1: string
  brand2: string
}
export interface WhyContent {
  heading: string
  features: WhyFeature[]
}
export interface HomeContent {
  hero: HeroSlide[]
  categories: CategoryCard[]
  proCenter: ProCenterContent
  brandStory: BrandStoryContent
  why: WhyContent
  trust?: TrustItem[]   // missing in content saved before the strip was editable
  promo?: PromoContent  // added later: older saved content falls back to the defaults
  team?: TeamContent
  faq?: FaqItem[]       // questions and answers at the bottom of the start page
  heroStats?: HeroStat[] // the three figures under the hero text
  sections?: Record<string, Record<string, string>> // headings and small texts of the start page's sections
  layout?: { id: string; hidden?: boolean }[]      // order of the sections (Redigera sida)
  custom?: Record<string, CustomSection>           // sections added in Redigera sida
}

// A section added with "+ Lägg till avsnitt".
export type CustomSectionType = 'textimage' | 'banner' | 'products' | 'text'
export interface CustomSection { type: CustomSectionType; eyebrow?: string; title?: string; text?: string; cta?: string; href?: string; image?: string; imageRight?: boolean; filter?: string }

// Heading texts of the start page's sections, edited in "Redigera sida".
// `gold` is shown after the title in gold; `cta` is the section's button/link.
export const DEFAULT_SECTIONS: Record<string, Record<string, string>> = {
  hero:      { cta: 'Upptäck sortimentet', cta2: 'Bli återförsäljare', badgeTop: 'Upp till', badge: '40 %', badgeBottom: 'B2B-rabatt' },
  brands:    { left: 'Officiell distributör i Norden', right: 'Italiensk kvalitet sedan 1957' },
  marquee:   { w1: 'Professionell bilvård', w2: 'Tillverkat i Italien', w3: 'pH-balanserat', w4: 'För proffs & entusiaster' },
  story:     { frescura: 'For car loving people', virtus: 'Italiensk nanoteknologi sedan 1957' },
  best:      { eyebrow: 'Mest köpta', title: 'Bästsäljare', cta: 'Se alla produkter', flag: 'Kundfavorit' },
  steps:     { eyebrow: 'Steg för steg', title: 'Från smutsig\ntill', gold: 'showroom', lead: 'Välj var du vill börja. Vi har produkterna för varje steg – från förtvätt och avfettning till polering och lackskydd.' },
  newest:    { eyebrow: 'Nyheter', title: 'Senast inkommet', cta: 'Se alla produkter' },
  statement: { eyebrow: 'Frescura · Virtus · ProLux Shine', title: 'Glans som', gold: 'håller.', lead: 'Samma produkter som Europas bilvårdare och biltvättar använder varje dag – nu direkt till din verkstad.', cta: 'Hitta dina produkter' },
  finder:    { eyebrow: 'Produktguiden', title: 'Osäker på vad du behöver?', lead: 'Svara på två frågor så sätter vi ihop en färdig rutin med rätt produkter i rätt storlek – på 30 sekunder.', cta: 'Starta produktguiden' },
  guides:    { eyebrow: 'Lär dig mer', title: 'Bilvårdstips', cta: 'Alla guider' },
  team:      { eyebrow: 'Personlig service', title: 'Vill du ha ett besök?', lead: 'Vi kommer ut till din verkstad eller tvätthall och visar produkterna på plats.', cta: 'Kontakta oss' },
  faq:       { eyebrow: 'Vanliga frågor', title: 'Bra att veta innan du beställer', lead: 'Hittar du inte svaret? Ring eller mejla oss – vi svarar inom en arbetsdag.', cta: 'Kontakta oss' },
}

export interface HeroStat { value: string; label: string }
export const DEFAULT_HERO_STATS: HeroStat[] = [
  { value: '1957', label: 'Italiensk kvalitet sedan' },
  { value: '1–2 dagar', label: 'Leverans i Sverige' },
  { value: '2', label: 'Premiumvarumärken' },
]

export interface FaqItem { q: string; a: string }

// Answers the questions buyers ask before their first order. Also published as
// FAQPage data, so Google and AI assistants can quote the answers.
export const DEFAULT_FAQ: FaqItem[] = [
  { q: 'Hur blir jag företagskund?', a: 'Skapa ett företagskonto eller skicka en förfrågan under Bli återförsäljare. En säljare återkommer inom en arbetsdag och ger er en egen prislista med upp till 40 % rabatt på listpris.' },
  { q: 'Hur snabbt får jag min order?', a: 'Vi levererar inom 1–2 dagar i hela Sverige. Beställningar över 2 000 kr exkl. moms skickas med fri frakt.' },
  { q: 'Hur betalar jag?', a: 'Företag handlar mot faktura. Fakturan skickas när vi har bekräftat ordern.' },
  { q: 'Varför ser jag inga priser?', a: 'Varje företag har en egen prislista, så priserna visas när du har loggat in. Det tar en minut att skapa ett konto.' },
  { q: 'Kan privatpersoner handla?', a: 'Ja. Välj Privat när du skapar ditt konto, så visas priserna inklusive moms.' },
  { q: 'Vad är skillnaden mellan Frescura och Virtus?', a: 'Frescura står för tvätt och rengöring: biologiskt nedbrytbara, pH-balanserade produkter för förtvätt, schampo, fälgar och interiör. Virtus står för polering och lackskydd: polermedel och nanoteknologiska skydd från italienska Allchem, som har utvecklat produkter sedan 1957.' },
]

// The campaign banner on the start page (picture + text + button).
export interface PromoContent {
  image_url: string
  label: string
  heading: string
  sub: string
  ctaLabel: string
  ctaHref: string
}
// "Möt dina säljare": the people behind the shop.
export interface TeamPerson { name: string; role: string; area: string; image_url: string }
export interface TeamContent { heading: string; sub: string; people: TeamPerson[] }

export const DEFAULT_PROMO: PromoContent = {
  image_url: STOCK.spongeFoam,
  label: 'Kampanj',
  heading: 'Vinterpaketet för proffs',
  sub: 'Avfettning, schampo och lackskydd som klarar nordisk vinter – till kampanjpris för företagskunder.',
  ctaLabel: 'Se kampanjerna',
  ctaHref: '/produkter?kampanj=1',
}
export const DEFAULT_TEAM: TeamContent = {
  heading: 'Möt dina säljare',
  sub: 'Personlig service hela vägen – vi hjälper dig välja rätt produkter, besöker din verkstad och visar hur de används.',
  people: [
    { name: 'Bashar', role: 'Försäljningschef', area: 'Hela Sverige', image_url: '' },
    { name: 'Ranin',  role: 'Säljare',           area: 'Mellansverige', image_url: '' },
  ],
}

// The promises shown in the bar under the menu and the strip under the hero.
export interface TrustItem { icon: string; title: string; sub: string }

export const DEFAULT_TRUST: TrustItem[] = [
  { icon: 'truck',   title: '1–2 dagars leverans',     sub: 'Snabb och säker frakt' },
  { icon: 'package', title: 'Fri frakt över 2 000 kr', sub: 'Till valfritt ombud' },
  { icon: 'star',    title: 'Professionell kvalitet',  sub: 'Virtus & Frescura' },
  { icon: 'phone',   title: 'Personlig säljare',       sub: 'Telefon och e-post mån–fre' },
]

export const DEFAULT_HOME: HomeContent = {
  sections: DEFAULT_SECTIONS,
  faq: DEFAULT_FAQ,
  heroStats: DEFAULT_HERO_STATS,
  trust: DEFAULT_TRUST,
  promo: DEFAULT_PROMO,
  team: DEFAULT_TEAM,
  hero: [
    { image_url: STOCK.heroFoam, label: 'Frescura · Virtus · Sedan 1957', heading: 'Italiensk bilvård.\nFör dem som ser skillnaden.', sub: 'Professionella formuleringar från Italiens ledande kemister – för verkstäder, tvätthallar och detailers som inte kompromissar.' },
    { image_url: STOCK.heroDarkCar, label: 'Professionell bilvård', heading: 'Rätt teknik.\nRätt produkter.', sub: 'Komplett sortiment för handtvätt, maskinpolering och lackskydd.' },
    { image_url: STOCK.heroRedCar, label: 'Lackskydd & polering', heading: 'Djup glans.\nSkydd som håller.', sub: 'Polermedel och keramiskt lackskydd från Virtus – för en finish som stannar kvar.' },
  ],
  categories: [
    { name: 'Exteriör',       img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-exterior.png' },
    { name: 'Interiör',       img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-interior.png' },
    { name: 'Polering',       img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-polering.png' },
    { name: 'Högtryckstvätt', img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-hoftryckstvatt.png' },
    { name: 'Torkdukar',      img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-torkdukar.png' },
    { name: 'Tillbehör',      img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-tillbehor.png' },
    { name: 'Paket',          img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-paket.png' },
    { name: 'Hemstäd',        img: 'https://fopshubqliboxgokbhnr.supabase.co/storage/v1/object/public/category-images/category-hemstad.png' },
  ],
  proCenter: {
    eyebrow: 'B2B-portal',
    heading: 'Pro Center – för företag & proffs',
    sub: 'Vi erbjuder förmånliga priser, snabba leveranser och personlig service för verkstäder, bilvårdare och återförsäljare.',
    bullets: ['Förmånliga villkor', 'Snabba leveranser', 'Personlig support', 'Prover och testprodukter'],
    ctaLabel: 'Bli företagskund',
    badge: 'ProLuxShine',
  },
  brandStory: {
    eyebrow: 'Exklusiva agenturer',
    heading: 'Italiensk passion & precision i varje droppe',
    paragraphs: [
      'ProLux Shine är officiell distributör av de anrika varumärkena Virtus och Frescura. Frescura har i över 50 år lett utvecklingen av biologiskt nedbrytbara, pH-balanserade rengöringssystem för fordon över hela Europa.',
      'Tillsammans med Virtus avancerade polermedel och lackskydd erbjuder vi ett komplett system för proffs med högsta krav på prestanda och finish.',
    ],
    brand1: 'FRESCURA',
    brand2: 'VIRTUS PRO',
  },
  why: {
    heading: 'Varför välja ProLux Shine?',
    features: [
      { icon: 'shield', title: 'Säker för alla ytor',   desc: 'Effektiva formuleringar som är skonsamma mot känsliga material som lack, plast, gummi och krom.' },
      { icon: 'flask', title: 'pH-balanserat',          desc: 'Noggrant balanserat pH-värde som inte skadar lacken, inte ens vid hög koncentration.' },
      { icon: 'zap', title: 'Effektiv avfettning',     desc: 'Kraftfull avfettning och kalklösning som snabbt löser upp smuts, fett och föroreningar.' },
      { icon: 'trophy', title: 'Högsta kvalitet',         desc: 'Utvecklat och tillverkat i Italien av ledande kemister.' },
    ],
  },
}

export const TAG_COLORS: Record<string, string> = {
  Nybörjare:  '#4CAF7D',
  Mellansteg: '#E8B84B',
  Avancerad:  '#4A8FD4',
  Tips:       '#9BA0AB',
}

export interface GuideItem {
  id: string
  title: string
  category: string
  desc: string
  emoji: string   // icon key, see lib/feature-icons (named emoji for older content)
  readTime: string
  tag: string
  image_url?: string   // optional photo on the guide card
}
export interface GuidesContent {
  items: GuideItem[]
}

export const DEFAULT_GUIDES: GuidesContent = {
  items: [
    { id: '1', title: 'Så tvättar du bilen på rätt sätt',            category: 'Tvätt',      desc: 'Lär dig grunderna i biltvätt – rätt teknik, rätt produkter och i rätt ordning. Undvik swirl-märken och skydda lacken.',                     emoji: 'car', readTime: '5 min',  tag: 'Nybörjare' },
    { id: '2', title: 'Polering – välj rätt pad och polermedel',     category: 'Polering',   desc: 'En komplett guide till maskinpolering. Vi går igenom skillnaderna mellan cutting, polishing och finishing pads.',                             emoji: 'sparkles', readTime: '8 min',  tag: 'Avancerad' },
    { id: '3', title: 'Interiörrengöring som gör skillnad',          category: 'Interiör',   desc: 'Steg för steg: hur du rengör instrumentbräda, knappar, säten och mattor till showroom-standard.',                                            emoji: 'armchair', readTime: '6 min',  tag: 'Nybörjare' },
    { id: '4', title: 'Lackskydd – så håller det längre',            category: 'Lackskydd',  desc: 'Vax, sealant eller keramiskt skydd? Vi förklarar skillnaderna och hjälper dig välja rätt för din situation.',                                emoji: 'shield', readTime: '7 min',  tag: 'Mellansteg' },
    { id: '5', title: 'Fälgrengöring utan att skada lacken',         category: 'Fälgar',     desc: 'Bromsdamm och smuts sätter sig hårt på fälgar. Lär dig rätt teknik och produkter för att tvätta säkert.',                                    emoji: 'wrench', readTime: '4 min',  tag: 'Nybörjare' },
    { id: '6', title: 'Avfettning innan polering',                   category: 'Polering',   desc: 'Varför du alltid måste avfetta lacken ordentligt innan du polerar – och vilka produkter vi rekommenderar.',                                  emoji: 'flask', readTime: '3 min',  tag: 'Tips' },
    { id: '7', title: 'Tvåhinkmetoden – minska risken för repor',    category: 'Tvätt',      desc: 'Tvåhinkmetoden är standard hos proffs. Så här fungerar det och varför du bör börja använda den direkt.',                                    emoji: 'droplets', readTime: '4 min',  tag: 'Tips' },
    { id: '8', title: 'Keramiskt lackskydd – komplett guide',        category: 'Lackskydd',  desc: 'Allt du behöver veta om keramiska beläggningar: förberedelse, applicering, härdning och skötsel.',                                          emoji: 'gem', readTime: '12 min', tag: 'Avancerad' },
  ],
}

export interface BrandBlock {
  name: string
  tagline: string
  desc: string
  items: string[]
  img: string
}
export interface OmOssContent {
  hero: { label: string; heading: string; sub: string }
  historia: { heading: string; paragraphs: string[]; punkter: string[] }
  stats: { value: string; label: string; sub: string }[]
  brands: BrandBlock[]
  cta: { heading: string; sub: string }
}

export const DEFAULT_OM_OSS: OmOssContent = {
  hero: {
    label: 'Om oss',
    heading: 'Professionell bilvård,\ndirekt från källan',
    sub: 'ProLux Shine är officiell distributör av Virtus och Frescura i Norden – två av Italiens ledande varumärken för professionell bilvård.',
  },
  historia: {
    heading: 'Grundat av proffs,\nför proffs',
    paragraphs: [
      'ProLux Shine grundades med en enkel idé: att ge svenska bilverkstäder, bilvårdare och detailers tillgång till samma produkter som proffsen i Europa använder.',
      'Genom exklusiva avtal med Virtus och Frescura kan vi erbjuda produkter av högsta kvalitet till konkurrenskraftiga B2B-priser – med personlig service och snabba leveranser som standard.',
    ],
    punkter: [
      'Officiell distributör av Virtus & Frescura i Norden',
      'Personlig säljare för varje kund',
      'Prislista A, B eller C – anpassad efter er volym',
      '1–2 dagars leveranstid på hela sortimentet',
    ],
  },
  stats: [
    { value: '240+', label: 'Aktiva B2B-kunder', sub: 'i Sverige och Norden' },
    { value: '50+',  label: 'Produkter',         sub: 'från Virtus & Frescura' },
    { value: '2',    label: 'Varumärken',         sub: 'Italiens bästa' },
    { value: '40%',  label: 'Max B2B-rabatt',     sub: 'för A-kunder' },
  ],
  brands: [
    {
      name: 'Virtus',
      tagline: 'Italiensk nanoteknologi sedan 1957',
      desc: 'Virtus tillverkas av italienska Allchem, som sedan 1957 forskar fram och producerar professionella produkter för lackering, detailing och nanoteknologi. Med nästan 70 år i branschen används Virtus av proffs över hela världen. Nanopartiklarna i polermedlen ger ett hologramfritt resultat – med stor hänsyn till miljön.',
      items: ['Polering utan hologram', 'Nanoteknologiskt lackskydd', 'Professionell detailing', 'Miljöanpassade formler'],
      img: '',
    },
    {
      name: 'Frescura',
      tagline: 'For car loving people',
      desc: 'Frescura har skrivit historia inom bilvårdsprodukter i Italien och har i över femtio år varit ledande i branschen. Sortimentet ligger alltid i marknadens topp när det gäller innovation och kvalitet – ofta ett steg före bilvärldens nya krav. Framgångsreceptet har exporterats till de viktigaste marknaderna utomlands och gjort Frescura till en självklar referens för proffsen, med fortsatta satsningar på nya produkter och tjänster.',
      items: ['Tvätt & förtvätt', 'Fälg- och däckvård', 'Vax & glans', 'Glas, interiör & vinter'],
      img: '',
    },
  ],
  cta: {
    heading: 'Redo att komma igång?',
    sub: 'Logga in för att beställa, eller kontakta oss så hittar vi ett B2B-avtal som passar er.',
  },
}

export interface ContactContent {
  phone: string
  email: string
  address: string
  hours: string
}

export const DEFAULT_CONTACT: ContactContent = {
  phone: '+46 (0)8 123 456 78',
  email: 'info@proluxshine.com',
  address: 'Stockholm, Sverige',
  hours: 'Mån–fre 08–17',
}

export async function getSiteContent<T>(id: string, fallback: T): Promise<T> {
  const supabase = createClient()
  const { data } = await supabase.from('site_content').select('data').eq('id', id).maybeSingle()
  return data?.data ?? fallback
}

export async function saveSiteContent(id: string, data: unknown) {
  const supabase = createClient()
  return supabase.from('site_content').upsert({ id, data, updated_at: new Date().toISOString() })
}
