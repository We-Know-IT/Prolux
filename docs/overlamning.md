# Överlämning – ProLuxShine (läs detta först)

Sammanfattning av en lång tidigare chatt, så att en ny session kan fortsätta
direkt. Läs också `CLAUDE.md` i roten.

## Arbetssätt (gäller alltid)

- Svara alltid på **svenska**. Användaren och kunden (Bashar, säljchef) är svenska.
- Jobba och pusha **direkt på `main`**, inga pull requests.
- CRM:et används på **iPad**, så knappar och ytor ska fungera med touch.
- **Rör inte proluxshine.com / proluxshine.se** (live WordPress med WooCommerce,
  Fluent Forms Pro, Elementor Pro, FluentSMTP). Läsa därifrån är okej, att ändra är det inte.
- **Inga hemligheter i koden eller chatten.** Visma client secret, Bolagsverket,
  one.com-lösenord, SendGrid- och API-nycklar läggs in av användaren i Supabase Secrets
  eller SQL Editor. Be aldrig om att få dem inklistrade.
- Skriv **ingen SQL som ger admin-behörighet**.
- **Migrationer** körs för hand av användaren i Supabase SQL Editor. Skriv dem
  idempotenta och be användaren köra dem.
- Användaren vill se **små steg med skärmdumpar** och ta ställning till varje steg.
  Stora omtag utan förankring har slagit fel.

## Webbshoppens design: beslutat och avvisat

Nuvarande utseende (commit `b5f2eb4`):

- **Färger:** grafit (`--shop-bg #1E2025`, kort `#282B31`) med guldaccent `#E8B84B`.
  Paletten heter `TONES.dark` i `src/components/layout/PublicShell.tsx`.
- **Header:** ljus (varmvit) med en champagnefärgad infobar. Menyn är vanlig text med
  en guldlinje som glider under valen. Sökikonen öppnar en sökpanel, och
  "Bli återförsäljare" är en svart pill-knapp.
- **Startsidan:** headern ligger genomskinlig över heron och blir ljus vid scroll.
- **Typsnitt:** Sora i både rubriker och brödtext (valt av användaren). Det kan ändras
  under Redigera sida → Typsnitt.
- **Ljusa band:** fördelsraden under heron och bästsäljarbandet (`.tone-light`).
- **Bakgrund:** kristallmönster (svg-polygoner) på alla sidor, diskret och långsamt drivande.
- **Rörelse:** parallax i heron, inglidande sektioner, produktkort som lutar efter musen,
  stegvis megameny. Allt stängs av vid `prefers-reduced-motion`.

**Avvisat:** den helt ljusa "galleri"-looken (elfenben, Cormorant Garamond, valv med
produkter på piedestal). Den byggdes i `dd116c7`, kallades "gräslig" och backades i
`3b04bc5`. Ta inte tillbaka den.

**Önskemål som kvarstår:** sidan ska kännas mer exklusiv, säljande och påkostad, med
"motionsense". Användaren vill ha små steg. Förslag som är givna men inte valda:

1. Produktdunkarna fritt på en ljusglöd i vätskans färg, i stället för i en vit ruta.
2. Färgglöd och spegling på den utvalda bästsäljaren.
3. Startpaket med pris och köpknapp. Det kräver riktiga paket och priser från kunden.

Produktbilderna är transparenta PNG:er av 25-liters dunkar från proluxshine.com.

## Byggt i webbshoppen

- `src/components/home/HomeClient.tsx`: startsidan (heron, avsnitten och CSS).
  `src/app/page.tsx` är en serverkomponent med JSON-LD.
- `src/components/home/PageBuilder.tsx`: sidbyggaren i Redigera sida. Avsnitten kan flyttas,
  döljas och läggas till (Text + bild, Bildbanner, Produktrad, Textblock). Ordningen sparas
  i `site_content.home.layout` och egna avsnitt i `home.custom`.
- `src/components/site-edit/SiteEdit.tsx`:
  - `EditableText`, `EditableImage` (Byt bild och Bildbank med "Egna bilder" och uppladdning).
  - `SiteText` för redigerbara texter på alla sidor.
  - `useSiteUpdater`.
- **Allt ska gå att redigera.** Rubriker ligger i `home.sections`. Infobar och sidfot ligger
  i dokumentet `shell`, produktlistan i `shop`, återförsäljarsidan i `reseller` och guidesidan
  i `guidesPage`.
- `src/components/shop/ProductFinder.tsx`: Produktguiden. Två frågor ger en rutin med
  produkter. Ingen AI, eftersom kunden valde gratis.
- **Varukorgen:** fri frakt-mätare (2 000 kr exkl. moms, `FREE_SHIPPING_FROM`) och
  "Passar bra med"-förslag.
- **Produktsidan:** köpknapp som följer med vid scroll och en ruta "Skapa företagskonto"
  för utloggade.
- **SEO/AEO:** `src/lib/seo.ts`, metadata per sida, Product-/Breadcrumb-/FAQPage-data,
  sitemap och `public/og-image.jpg`. Sidan indexeras inte förrän
  `NEXT_PUBLIC_WEBSHOP_ON_WWW=true`.
- **Förhandsvisning:** webbshoppen syns på `crm.proluxshine.com/webbshop` tills den
  publiceras på www.

## Byggt i CRM / admin (tidigare i chatten)

- **Budget:** budget per bolag, per säljare och per månad, med manuell försäljning.
  Se `/admin/budget`, `src/lib/budget.ts` och `BudgetCard`.
- **Ta bort:** kunder och ordrar kan tas bort (admin), och kundimporten tar `.xltx`.
- **E-post:** SMTP via one.com i Admin → Integrationer, med svarsadress och kopior till
  Bashar och säljaren. Edge function `order-confirmation`.
- **Webbformulär:** edge function `web-form`. Fluent Forms- och Elementor-webhooks blir
  leads i CRM:et (`?key=WEB_FORM_SECRET&seller=&form=`).

## Väntar på användaren

- [ ] Kör migration `supabase/migrations/0031_site_text_fixes.sql` (språkrättningar i sparade texter).
- [ ] Deploya edge function `web-form` (Verify JWT av) och sätt `WEB_FORM_SECRET`. Lägg sedan
      in webhook-adressen i WordPress-formulären.
- [ ] Visma: Bashar ansluter (steg 6) och provkör (steg 7).
- [ ] Sätt upp e-post i Admin → Integrationer och SMTP i Supabase Auth (order@ och noreply@).
- [ ] Bekräfta siffrorna på Om oss ("240+ kunder", "50+ produkter"). I dag finns 12 produkter.

## Så testar man lokalt

```bash
rm -rf .next
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy \
  NEXT_TELEMETRY_DISABLED=1 npx next build
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npx next start -p 3456
```

En liten Node-server på port 54321 fejkar Supabase REST (products, categories,
site_content). Den returnerar en admin-användare när en Authorization-header skickas.
Skärmdumpar tas med Playwright (`require('playwright')`, `chromium.launch()`):

- Logga in som admin genom att sätta kakan `sb-localhost-auth-token`.
- Google Fonts och Pexels-bilder routas via `curl` eller lokala filer, eftersom Chromium inte
  når proxyn.

Hjälpskripten låg i en temporär katalog och följer inte med, så skriv nya vid behov.
