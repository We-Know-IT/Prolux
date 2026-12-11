// Car-wash hall equipment: sold on quote, not through the cart.
// Products belong to the category with this id (migration 0033).
export const EQUIPMENT_CAT = 'tvatthall'
export const EQUIPMENT_PATH = '/tvatthallsutrustning'

export const EQUIPMENT_GROUPS = [
  { id: 'svangarmar', name: 'Svängarmar och bommar', text: 'Tak- och väggmonterade armar som håller slangen fri från bilen och golvet, med enkel eller dubbel arm.' },
  { id: 'svivlar',    name: 'Svivlar och kopplingar', text: 'Vridkopplingar och snabbkopplingar som låter slang och pistol röra sig utan att slangen vrider sig.' },
  { id: 'pistoler',   name: 'Högtryckspistoler och lansar', text: 'Pistoler, lansar och munstycken för daglig drift i tvätthall.' },
  { id: 'skum',       name: 'Skumlansar och skumborstar', text: 'Utrustning för förtvätt och skumläggning, anpassad till våra kemprodukter.' },
  { id: 'slangar',    name: 'Slangar och hållare', text: 'Högtrycksslang i längder efter hallens mått, samt hållare för lansar och borstar.' },
] as const
