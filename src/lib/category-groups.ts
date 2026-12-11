// The top row of the product menu: the shop's categories sorted under a few
// headings by name, so a new category in admin lands under the right one.
// The first heading whose pattern fits the name wins; the last one takes the rest.
export const CATEGORY_GROUPS = [
  { id: 'interior', label: 'Interiör',             match: /interi|läder|textil/i },
  { id: 'machines', label: 'Maskiner',             match: /maskin/i },
  { id: 'other',    label: 'Tillbehör',            match: /tillbehör|pad|trissa|duk|borst|mikrofiber|svamp|handske/i },
  { id: 'polish',   label: 'Polering & lackskydd', match: /poler|polish|vax|wax|lackskydd|coating/i },
  { id: 'exterior', label: 'Exteriör',             match: /tvätt|schampo|fälg|däck|gummi|avfett|glas|insekt|exteri/i },
] as const

export type CategoryGroupId = typeof CATEGORY_GROUPS[number]['id']

// The order the headings are shown in.
export const CATEGORY_GROUP_ORDER: CategoryGroupId[] = ['exterior', 'interior', 'polish', 'machines', 'other']

export const groupOfCategory = (name: string): CategoryGroupId =>
  (CATEGORY_GROUPS.find(g => g.match.test(name)) ?? CATEGORY_GROUPS[2]).id
