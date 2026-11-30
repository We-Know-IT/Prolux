// Free photos from Pexels (pexels.com/license: free for commercial use, no
// attribution needed), used until ProLux uploads its own pictures in
// "Redigera sida". Each one can be replaced there.
export const pexels = (id: number, w = 1200) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`

export const STOCK = {
  foamBlackCar: pexels(6873191, 1600),    // black car covered in foam, indoor wash
  cleanBlackCar: pexels(6872163, 1600),   // clean black car in a studio
  spongeFoam: pexels(6873088),            // hand washing with sponge and foam
  polishBlack: pexels(5233259),           // machine polishing a black bonnet
  polishRed: pexels(5233262),             // polishing red paint
  interiorSeat: pexels(5233285),          // vacuuming a car seat
  glossDroplets: pexels(6873177),         // water beading on glossy paint
  wheelFoam: pexels(5693651),             // wheel covered in foam
  heroDarkCar: pexels(27968215, 1920),    // headlight of a dark sports car in the dark
  heroFoam: pexels(6873191, 1920),        // black car in foam, indoor wash
  heroRedCar: pexels(5158158, 1920),      // red sports car, headlights on
  pressureWash: pexels(6872161, 1920),    // pressure washing a black car
}

// "Bildbank" in Redigera sida: pictures admins can pick with one click.
export const STOCK_LIBRARY: { url: string; thumb: string; label: string }[] = [
  [27968215, 'Sportbil i mörker'], [31298995, 'Mörk sportbil, baklykta'], [6873191, 'Skumtvätt, svart bil'],
  [6872161, 'Högtryckstvätt'], [6872163, 'Ren svart bil'], [5158158, 'Röd sportbil'],
  [6873088, 'Handtvätt med svamp'], [5233259, 'Polering, svart lack'], [5233262, 'Polering, röd lack'],
  [6026083, 'Maskinpolering'], [5233285, 'Interiör, dammsugning'], [6873177, 'Vattenpärlor på lack'],
  [5693651, 'Fälg i skum'], [9139588, 'Bilar i verkstad'], [32723301, 'Vit sportbil i natt'], [13627440, 'Silver sportbil'],
].map(([id, label]) => ({ url: pexels(id as number, 1920), thumb: pexels(id as number, 400), label: label as string }))

// A picture for a guide card by its category (when the guide has none of its own).
export function guideStockImage(category: string): string {
  const c = category.toLowerCase()
  if (/interi/.test(c)) return STOCK.interiorSeat
  if (/f[äa]lg|d[äa]ck/.test(c)) return STOCK.wheelFoam
  if (/skydd|coat|vax/.test(c)) return STOCK.glossDroplets
  if (/poler|avfett/.test(c)) return STOCK.polishBlack
  return STOCK.spongeFoam
}
