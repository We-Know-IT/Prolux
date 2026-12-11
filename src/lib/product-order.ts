// The shop's default order ("Populärast"): best sellers first, then the order
// set in admin, then the name. The product list and the menu's preview share
// it, so a category shows the same products first in both places.
interface Orderable { badge?: string | null; sort_order?: number | null; name: string }
export const byPopularity = (a: Orderable, b: Orderable) =>
  Number(b.badge === 'top') - Number(a.badge === 'top')
  || (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
  || a.name.localeCompare(b.name, 'sv')
