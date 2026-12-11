// One spelling per brand, however it was typed in admin ("PROLUXSHINE", "Prolux Shine" …).
export function brandLabel(brand?: string | null) {
  const b = (brand || '').trim()
  if (!b || /^pro\s*lux\s*shine$/i.test(b)) return 'ProLux Shine'
  if (/^frescura$/i.test(b)) return 'Frescura'
  if (/^virtus$/i.test(b)) return 'Virtus'
  return b
}
