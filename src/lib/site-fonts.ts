// Fonts the webshop can use, chosen under "Redigera sida" → Typsnitt and
// saved in site_content ("theme"). All are Google Fonts with Swedish letters.
// upper: headings in capitals with a little spacing (condensed display fonts).
// weight: the weight headings use (serifs look best light, sans-serifs bold).
export interface FontOption { id: string; label: string; family: string; weights: string; note: string; upper?: boolean; serif?: boolean }

export const FONT_OPTIONS: FontOption[] = [
  { id: 'barlow',         label: 'Barlow',           family: "'Barlow', system-ui, sans-serif",             weights: '400;500;600;700;800;900', note: 'Tydlig och teknisk – passar till Barlow Condensed' },
  { id: 'inter',          label: 'Inter',            family: "'Inter', system-ui, sans-serif",              weights: '400;500;600;700;800;900', note: 'Neutral och tydlig' },
  { id: 'archivo',        label: 'Archivo',          family: "'Archivo', system-ui, sans-serif",            weights: '400;500;600;700;800;900', note: 'Som carcareproducts.se' },
  { id: 'montserrat',     label: 'Montserrat',       family: "'Montserrat', system-ui, sans-serif",         weights: '400;500;600;700;800;900', note: 'Bred och modern' },
  { id: 'poppins',        label: 'Poppins',          family: "'Poppins', system-ui, sans-serif",            weights: '400;500;600;700;800;900', note: 'Rund och vänlig' },
  { id: 'outfit',         label: 'Outfit',           family: "'Outfit', system-ui, sans-serif",             weights: '400;500;600;700;800;900', note: 'Ren och geometrisk' },
  { id: 'sora',           label: 'Sora',             family: "'Sora', system-ui, sans-serif",               weights: '400;500;600;700;800',     note: 'Teknisk och skarp' },
  { id: 'manrope',        label: 'Manrope',          family: "'Manrope', system-ui, sans-serif",            weights: '400;500;600;700;800',     note: 'Lätt och elegant' },
  { id: 'space-grotesk',  label: 'Space Grotesk',    family: "'Space Grotesk', system-ui, sans-serif",      weights: '400;500;600;700',         note: 'Kantig, teknisk' },
  { id: 'barlow-condensed', label: 'Barlow Condensed', family: "'Barlow Condensed', 'Arial Narrow', sans-serif", weights: '400;500;600;700;800;900', note: 'Smal, motorsportkänsla – rubriker', upper: true },
  { id: 'saira-condensed', label: 'Saira Condensed', family: "'Saira Condensed', 'Arial Narrow', sans-serif", weights: '400;500;600;700;800;900', note: 'Smal och sportig – rubriker', upper: true },
  { id: 'oswald',         label: 'Oswald',           family: "'Oswald', 'Arial Narrow', sans-serif",        weights: '400;500;600;700',         note: 'Smal och kraftfull – rubriker', upper: true },
  { id: 'bebas-neue',     label: 'Bebas Neue',       family: "'Bebas Neue', 'Arial Narrow', sans-serif",    weights: '400',                     note: 'Versaler, affischstil – bara rubriker', upper: true },
  { id: 'unbounded',      label: 'Unbounded',        family: "'Unbounded', system-ui, sans-serif",          weights: '400;500;600;700;800;900', note: 'Bred och djärv – rubriker' },
  { id: 'cormorant',      label: 'Cormorant Garamond', family: "'Cormorant Garamond', Georgia, serif",     weights: '400;500;600;700',         note: 'Exklusiv och elegant – rubriker', serif: true },
  { id: 'playfair',       label: 'Playfair Display', family: "'Playfair Display', Georgia, serif",          weights: '400;500;600;700;800;900', note: 'Klassisk lyx – rubriker', serif: true },
]

export interface SiteTheme { heading: string; body: string }
export const DEFAULT_THEME: SiteTheme = { heading: 'cormorant', body: 'sora' }

export const fontById = (id?: string) => FONT_OPTIONS.find(f => f.id === id) ?? FONT_OPTIONS[0]

// One Google Fonts stylesheet for the chosen fonts.
export function googleFontsHref(ids: string[]): string {
  const fonts = [...new Set(ids)].map(fontById)
  const families = fonts.map(f => f.serif
    ? `family=${f.label.replace(/ /g, '+')}:ital,wght@${['0', '1'].flatMap(i => f.weights.split(';').map(w => `${i},${w}`)).join(';')}`
    : `family=${f.label.replace(/ /g, '+')}:wght@${f.weights}`).join('&')
  return `https://fonts.googleapis.com/css2?${families}&display=swap`
}
