// The top row of the product menu: the shop's categories sorted under a few
// headings by name, so a new category in admin lands under the right one.
export const CATEGORY_GROUPS = [
  { id: 'exterior', label: 'Exteriör',            match: /tvätt|schampo|fälg|däck|gummi|avfett|glas|insekt|exteri|förtvätt/i },
  { id: 'interior', label: 'Interiör',            match: /interi|läder|textil/i },
  { id: 'polish',   label: 'Polering & lackskydd', match: /poler|polish|vax|wax|lackskydd|coating|maskin|pad|trissa/i },
  { id: 'other',    label: 'Tillbehör',           match: /./ },
] as const

export type CategoryGroupId = typeof CATEGORY_GROUPS[number]['id']

export const groupOfCategory = (name: string): CategoryGroupId =>
  // Interior first: "Interiörtvätt" belongs inside, not under washing.
  CATEGORY_GROUPS[1].match.test(name) ? 'interior' : (CATEGORY_GROUPS.find(g => g.match.test(name)) ?? CATEGORY_GROUPS[3]).id
