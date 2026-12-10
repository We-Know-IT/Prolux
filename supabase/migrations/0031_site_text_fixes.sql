-- Language fixes for texts already saved with "Redigera sida" (site_content).
-- The defaults in the code are fixed too; this updates the saved copies so the
-- live webshop shows the corrected wording. Only exact old phrases are
-- replaced, so anything Bashar has rewritten himself is left as it is.
-- Run once in the Supabase SQL Editor. Safe to run again.

update site_content
   set data = (replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(data::text,
    'ProLux Shine är stor distributör av de anrika varumärkena Virtus och Frescura.',
    'ProLux Shine är officiell distributör av de anrika varumärkena Virtus och Frescura.'),
    'erbjuder vi ett komplett system som tillgodoser bilvårdsförens extremaste krav på prestanda och finish.',
    'erbjuder vi ett komplett system för proffs med högsta krav på prestanda och finish.'),
    'Sammansättningarna ger extremt effektiva formuleringar utformade för att ge utmärkt skydd mot känsliga material.',
    'Effektiva formuleringar som är skonsamma mot känsliga material som lack, plast, gummi och krom.'),
    'Perfekt komponerat pH-värden som inte skadar lackytan, även vid hög koncentration.',
    'Noggrant balanserat pH-värde som inte skadar lacken, inte ens vid hög koncentration.'),
    'Våra lättlösliga enskilda och kalklettnings löser på föroreningsrester med överväldigande kraft.',
    'Kraftfull avfettning och kalklösning som snabbt löser upp smuts, fett och föroreningar.'),
    'Formulerat och tillverkat i Italien av ledande kemister med högsta certifieringar.',
    'Utvecklat och tillverkat i Italien av ledande kemister.'),
    'Telefon & mail mån–fre',
    'Telefon och e-post mån–fre'),
    'B2B Portal',
    'B2B-portal'),
    'Dedikerad support',
    'Personlig support'),
    'Prov & testprodukter',
    'Prover och testprodukter'),
    'Prislista A, B eller C — anpassat för din volym',
    'Prislista A, B eller C – anpassad efter er volym'),
    'Med över 65 år i branschen',
    'Med nästan 70 år i branschen'),
    'Exklusiv importör av Virtus & Frescura i Sverige',
    'Officiell distributör av Virtus & Frescura i Norden'),
    'ProLuxShine är Sveriges exklusiva importör av Virtus och Frescura',
    'ProLux Shine är officiell distributör av Virtus och Frescura i Norden'),
    'ProLuxShine grundades med en enkel idé',
    'ProLux Shine grundades med en enkel idé'),
    'Logga in på din portal eller kontakta oss för att diskutera ett B2B-avtal.',
    'Logga in för att beställa, eller kontakta oss så hittar vi ett B2B-avtal som passar er.'),
    ' — ',
    ' – '))::jsonb,
       updated_at = now()
 where id <> 'theme';
