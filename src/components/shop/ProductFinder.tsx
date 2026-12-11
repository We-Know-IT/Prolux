'use client'
// Produktguiden: two quick questions (what to do, what kind of business) and a
// recommended routine made from the real catalogue – in the right order and
// pack size, with every step addable to the cart. No AI and no running cost:
// products are matched on category and on words in their name/description.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { X, ArrowLeft, ArrowRight, Droplets, CircleDot, Sparkles, Armchair, Flame, PackageCheck, Car, Truck, Building2, Home, Check, ShoppingCart, Package, Phone } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Price from '@/components/shop/Price'
import { brandLabel } from '@/components/shop/ProductCard'
import { usePublicCart } from '@/components/layout/PublicShell'

interface FinderProduct { id: string; name: string; brand: string | null; description: string | null; list_price: number; image_url: string | null; unit: string | null; category_id: string | null; sort_order?: number | null }

type GoalId = 'tvatt' | 'falg' | 'lack' | 'interior' | 'avfett' | 'komplett'
type UseId = 'bil' | 'tung' | 'hall' | 'hemma'

// A step of a routine: which products fit it (categories + words, both lowercase).
interface Step { title: string; why: string; cats: string[]; words: string[] }

const GOALS: { id: GoalId; title: string; sub: string; icon: typeof Droplets; steps: Step[] }[] = [
  { id: 'tvatt', title: 'Tvätta bilen', sub: 'Förtvätt, schampo och glans', icon: Droplets, steps: [
    { title: 'Förtvätt', why: 'Löser trafikfilm och vägsalt innan du rör lacken – minskar risken för repor.', cats: ['avfettning', 'tvätt'], words: ['förtvätt', 'pre wash', 'prewash', 'green power', 'rapidet', 'trafikfilm', 'alkalisk'] },
    { title: 'Schampo', why: 'Skonsam handtvätt som lyfter resten av smutsen.', cats: ['tvätt'], words: ['schampo', 'shampoo', 'skum', 'snow', 'tvättmedel'] },
    { title: 'Glans & skydd', why: 'Snabbt skydd som gör att vattnet pärlar av och nästa tvätt går lättare.', cats: ['vax & polish'], words: ['vax', 'wax', 'seta', 'hydro', 'sealant', 'glans'] },
  ] },
  { id: 'falg', title: 'Fälgar & däck', sub: 'Bromsdamm, smuts och däckglans', icon: CircleDot, steps: [
    { title: 'Fälgrengöring', why: 'Löser bromsdamm och inbränd smuts utan att skada lättmetall.', cats: ['fälg'], words: ['fälg', 'rims', 'bromsdamm', 'lättmetall'] },
    { title: 'Däckglans', why: 'Djup, jämn finish på däcken och skydd mot UV och väder.', cats: ['fälg', 'exteriör'], words: ['däck', 'gomma', 'gummi', 'tyre', 'tire'] },
  ] },
  { id: 'lack', title: 'Polera & skydda lacken', sub: 'Glans, polering och lackskydd', icon: Sparkles, steps: [
    { title: 'Polering', why: 'Tar bort swirl-märken och matthet så att lacken får djup igen.', cats: ['vax & polish'], words: ['polish', 'poler', 'compound', 'cut'] },
    { title: 'Lackskydd', why: 'Låser in glansen och skyddar lacken i månader.', cats: ['vax & polish'], words: ['keramisk', 'ceramic', 'lackskydd', 'vax', 'wax', 'seta', 'sealant', 'coating'] },
  ] },
  { id: 'interior', title: 'Interiör', sub: 'Plast, textil och fönster', icon: Armchair, steps: [
    { title: 'Rengöring', why: 'Tar bort smuts och fett från plast, textil och klädsel.', cats: ['interiör'], words: ['interiör', 'textil', 'klädsel', 'rengör', 'allrent'] },
    { title: 'Finish', why: 'Ger plast och gummi en fräsch, jämn yta som står emot damm.', cats: ['interiör', 'exteriör'], words: ['plast', 'vinyl', 'magic', 'finish', 'glans'] },
  ] },
  { id: 'avfett', title: 'Fett, tjära & insekter', sub: 'Avfettning och tjärlösare', icon: Flame, steps: [
    { title: 'Avfettning', why: 'Löser asfalt, olja, fett och tjära – särskilt på nedre delar.', cats: ['avfettning'], words: ['avfett', 'tjära', 'asfalt', 'vortex', 'kall', 'olja'] },
    { title: 'Insekter', why: 'Mjukar upp insektsrester på front och glas utan att skada lacken.', cats: ['avfettning', 'exteriör'], words: ['insekt', 'bug', 'flug'] },
  ] },
  { id: 'komplett', title: 'Allt – komplett', sub: 'Hela kedjan från smutsig till showroom', icon: PackageCheck, steps: [] },
]

const USES: { id: UseId; title: string; sub: string; icon: typeof Car; big: boolean }[] = [
  { id: 'bil',   title: 'Bilverkstad / detailer', sub: 'Personbilar varje dag', icon: Car, big: true },
  { id: 'hall',  title: 'Biltvätt / tvätthall', sub: 'Stora volymer', icon: Building2, big: true },
  { id: 'tung',  title: 'Lastbil, buss & entreprenad', sub: 'Tunga fordon och maskiner', icon: Truck, big: true },
  { id: 'hemma', title: 'Hemma', sub: 'Min egen bil', icon: Home, big: false },
]

const norm = (s: string | null | undefined) => (s || '').toLowerCase()

// Pack size in litres/kg from "25 kg", "5 L", "500 ml" … (0 when unknown).
function packSize(p: FinderProduct) {
  const m = `${p.name} ${p.unit || ''}`.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(kg|l|liter|ml|g)\b/)
  if (!m) return 0
  const n = parseFloat(m[1].replace(',', '.'))
  return m[2] === 'ml' || m[2] === 'g' ? n / 1000 : n
}

function score(p: FinderProduct, step: Step, catName: string) {
  const text = `${norm(p.name)} ${norm(p.description)}`
  let s = 0
  if (step.cats.includes(catName)) s += 3
  for (const w of step.words) if (text.includes(w)) s += norm(p.name).includes(w) ? 4 : 1
  return s
}

export default function ProductFinder({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = usePublicCart()
  const [step, setStep] = useState(0)
  const [goal, setGoal] = useState<GoalId | null>(null)
  const [use, setUse] = useState<UseId | null>(null)
  const [products, setProducts] = useState<FinderProduct[] | null>(null)
  const [cats, setCats] = useState<Record<string, string>>({})
  const [addedAll, setAddedAll] = useState(false)

  useEffect(() => {
    if (!open || products) return
    const sb = createClient()
    Promise.all([
      sb.from('products').select('id,name,brand,description,list_price,image_url,unit,category_id,sort_order').eq('active', true).order('sort_order'),
      sb.from('categories').select('id,name'),
    ]).then(([{ data: p }, { data: c }]) => {
      setProducts((p as FinderProduct[]) || [])
      setCats(Object.fromEntries((c || []).map((x: { id: string; name: string }) => [x.id, norm(x.name)])))
    })
  }, [open, products])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])

  // The routine: one product per step, the best match in a pack size that
  // suits the business (big cans for halls and heavy vehicles, small at home).
  const routine = useMemo(() => {
    if (!goal || !use || !products) return []
    const big = USES.find(u => u.id === use)!.big
    const g = GOALS.find(x => x.id === goal)!
    const steps = goal === 'komplett'
      ? (['tvatt', 'falg', 'lack', 'interior'] as GoalId[]).map(id => GOALS.find(x => x.id === id)!.steps[0])
      : g.steps
    const used = new Set<string>()
    return steps.map(st => {
      const ranked = products
        .filter(p => !used.has(p.id))
        .map(p => ({ p, s: score(p, st, cats[p.category_id || ''] || '') }))
        .filter(x => x.s >= 3)
        .sort((a, b) => b.s - a.s || (big ? packSize(b.p) - packSize(a.p) : packSize(a.p) - packSize(b.p)))
      const pick = ranked[0]?.p ?? null
      if (pick) used.add(pick.id)
      return { step: st, product: pick }
    })
  }, [goal, use, products, cats])

  const found = routine.filter(r => r.product)

  function reset() { setStep(0); setGoal(null); setUse(null); setAddedAll(false) }
  function addAll() {
    for (const r of found) {
      const p = r.product!
      cart.addItem({ id: p.id, name: p.name, brand: p.brand || '', list_price: p.list_price, image_url: p.image_url, unit: p.unit || '' }, cart.priceList)
    }
    setAddedAll(true)
  }

  if (!open) return null
  const goalObj = GOALS.find(x => x.id === goal)

  return (
    <div className="pf-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="pf-title">
      <div className="pf" onClick={e => e.stopPropagation()}>
        <div className="pf-head">
          <div className="pf-brand">Produktguiden</div>
          <div className="pf-dots" aria-hidden>{[0, 1, 2].map(i => <i key={i} className={i <= step ? 'is-on' : ''} />)}</div>
          <button type="button" onClick={onClose} className="pf-close" aria-label="Stäng"><X size={20} /></button>
        </div>

        <div className="pf-body" key={step}>
          {step === 0 && (
            <>
              <p className="pf-kicker">Steg 1 av 2</p>
              <h2 id="pf-title" className="pf-title">Vad vill du få gjort?</h2>
              <div className="pf-grid">
                {GOALS.map(g => (
                  <button key={g.id} type="button" className={`pf-opt${goal === g.id ? ' is-on' : ''}`} onClick={() => { setGoal(g.id); setStep(1) }}>
                    <span className="pf-opt-icon"><g.icon size={22} strokeWidth={1.6} /></span>
                    <span className="pf-opt-title">{g.title}</span>
                    <span className="pf-opt-sub">{g.sub}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <p className="pf-kicker">Steg 2 av 2</p>
              <h2 id="pf-title" className="pf-title">Vem ska använda produkterna?</h2>
              <div className="pf-grid pf-grid-2">
                {USES.map(u => (
                  <button key={u.id} type="button" className={`pf-opt pf-opt-row${use === u.id ? ' is-on' : ''}`} onClick={() => { setUse(u.id); setStep(2) }}>
                    <span className="pf-opt-icon"><u.icon size={22} strokeWidth={1.6} /></span>
                    <span><span className="pf-opt-title">{u.title}</span><span className="pf-opt-sub">{u.sub}</span></span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="pf-kicker">Din rutin</p>
              <h2 id="pf-title" className="pf-title">{goalObj?.id === 'komplett' ? 'Från smutsig till showroom' : goalObj?.title}</h2>
              {products === null ? (
                <p className="pf-note">Hämtar produkter…</p>
              ) : found.length === 0 ? (
                <div className="pf-empty">
                  <p>Vi hittade ingen färdig rutin för just det här – men din säljare hjälper dig gärna att välja.</p>
                  <div className="pf-empty-btns">
                    <Link href="/om-oss#kontakta-oss" onClick={onClose} className="pf-btn"><Phone size={16} /> Kontakta oss</Link>
                    <Link href="/produkter" onClick={onClose} className="pf-btn is-ghost">Se alla produkter</Link>
                  </div>
                </div>
              ) : (
                <>
                  <ol className="pf-steps">
                    {routine.map(({ step: st, product: p }, i) => p && (
                      <li key={st.title + i} className="pf-step" style={{ animationDelay: `${i * 90}ms` }}>
                        <span className="pf-step-num">{i + 1}</span>
                        <Link href={`/produkter/${p.id}`} onClick={onClose} className="pf-step-img">
                          {p.image_url ? <img src={p.image_url} alt="" /> : <Package size={28} color="#B5AFA5" strokeWidth={1} />}
                        </Link>
                        <div className="pf-step-text">
                          <span className="pf-step-label">{st.title}</span>
                          <Link href={`/produkter/${p.id}`} onClick={onClose} className="pf-step-name">{p.name}</Link>
                          <span className="pf-step-why">{st.why}</span>
                        </div>
                        <div className="pf-step-price"><span className="pf-step-brand">{brandLabel(p.brand)}</span><Price listPrice={p.list_price} size="sm" /></div>
                      </li>
                    ))}
                  </ol>
                  <div className="pf-foot">
                    {cart.canAdd ? (
                      <button type="button" onClick={addAll} className={`pf-btn${addedAll ? ' is-done' : ''}`}>
                        {addedAll ? <><Check size={17} /> Tillagt i varukorgen</> : <><ShoppingCart size={17} /> Lägg hela rutinen i varukorgen</>}
                      </button>
                    ) : (
                      <span className="pf-note">Logga in för att se dina priser och lägga hela rutinen i varukorgen.</span>
                    )}
                    {addedAll && <button type="button" onClick={() => { onClose(); cart.openCart() }} className="pf-btn is-ghost">Till varukorgen <ArrowRight size={16} /></button>}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {step > 0 && (
          <div className="pf-nav">
            <button type="button" onClick={() => setStep(s => s - 1)} className="pf-back"><ArrowLeft size={16} /> Tillbaka</button>
            {step === 2 && <button type="button" onClick={reset} className="pf-back">Börja om</button>}
          </div>
        )}
      </div>

      <style>{`
        .pf-overlay { position: fixed; inset: 0; z-index: 400; background: rgba(14,15,18,.55); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); display: flex; align-items: center; justify-content: center; padding: 20px; animation: pfFade .25s ease; }
        @keyframes pfFade { from { opacity: 0; } }
        @keyframes pfRise { from { opacity: 0; transform: translateY(18px) scale(.985); } }
        @keyframes pfSlide { from { opacity: 0; transform: translateX(22px); } }
        @keyframes pfStep { from { opacity: 0; transform: translateY(12px); } }
        .pf { width: min(880px, 100%); max-height: min(860px, calc(100dvh - 40px)); display: flex; flex-direction: column; background: #FBFAF7; color: #16171B; border-radius: 22px; box-shadow: 0 40px 120px rgba(0,0,0,.45); overflow: hidden; animation: pfRise .4s cubic-bezier(.2,.7,.2,1); }
        .pf-head { display: flex; align-items: center; gap: 16px; padding: 20px 24px 0; }
        .pf-brand { font-size: 12px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #8A6410; }
        .pf-dots { display: flex; gap: 6px; margin-left: auto; }
        .pf-dots i { width: 26px; height: 3px; border-radius: 3px; background: rgba(22,23,27,.12); transition: background .3s; }
        .pf-dots i.is-on { background: #E8B84B; }
        .pf-close { width: 40px; height: 40px; border-radius: 50%; border: none; background: rgba(22,23,27,.06); color: #16171B; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .pf-close:hover { background: rgba(22,23,27,.12); }
        .pf-body { flex: 1; overflow-y: auto; padding: 18px 32px 28px; animation: pfSlide .35s cubic-bezier(.2,.7,.2,1); }
        .pf-kicker { margin: 0 0 6px; font-size: 13px; font-weight: 600; color: #8A8C93; }
        .pf-title { margin: 0 0 24px; font-family: var(--shop-heading); font-size: clamp(26px, 3.4vw, 38px); font-weight: 800; letter-spacing: -.025em; line-height: 1.1; }
        .pf-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .pf-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .pf-opt { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 20px 18px; border-radius: 16px; border: 1px solid rgba(22,23,27,.09); background: #fff; color: #16171B; text-align: left; cursor: pointer; font-family: inherit; transition: transform .2s ease, border-color .2s, box-shadow .2s; }
        .pf-opt:hover { transform: translateY(-3px); border-color: rgba(232,184,75,.8); box-shadow: 0 14px 30px rgba(22,23,27,.08); }
        .pf-opt.is-on { border-color: #E8B84B; box-shadow: 0 0 0 3px rgba(232,184,75,.25); }
        .pf-opt-row { flex-direction: row; align-items: center; gap: 14px; }
        .pf-opt-row > span:last-child { display: flex; flex-direction: column; gap: 3px; }
        .pf-opt-icon { width: 46px; height: 46px; border-radius: 50%; background: rgba(232,184,75,.16); color: #8A6410; display: flex; align-items: center; justify-content: center; margin-bottom: 8px; flex-shrink: 0; }
        .pf-opt-row .pf-opt-icon { margin-bottom: 0; }
        .pf-opt-title { font-size: 16px; font-weight: 700; }
        .pf-opt-sub { font-size: 13.5px; color: #6B6E75; line-height: 1.45; }
        .pf-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
        .pf-step { display: grid; grid-template-columns: 28px 84px minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 14px 18px 14px 14px; border-radius: 16px; background: #fff; border: 1px solid rgba(22,23,27,.08); animation: pfStep .5s cubic-bezier(.2,.7,.2,1) backwards; }
        .pf-step-num { width: 28px; height: 28px; border-radius: 50%; background: #16171B; color: #E8B84B; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
        .pf-step-img { width: 84px; height: 84px; border-radius: 12px; background: radial-gradient(70% 70% at 50% 45%, #fff, #F1EDE5); display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .pf-step-img img { width: 86%; height: 86%; object-fit: contain; }
        .pf-step-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .pf-step-label { font-size: 11.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #8A6410; }
        .pf-step-name { font-size: 16px; font-weight: 700; color: #16171B; text-decoration: none; }
        .pf-step-name:hover { text-decoration: underline; text-underline-offset: 3px; }
        .pf-step-why { font-size: 13.5px; line-height: 1.5; color: #5E6168; }
        .pf-step-price { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; --shop-text: #16171B; --shop-text2: #6B6E75; --shop-surface2: #F4F1EB; --shop-line: rgba(22,23,27,.12); }
        .pf-step-brand { font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #8A8C93; }
        .pf-foot { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 22px; }
        .pf-btn { display: inline-flex; align-items: center; gap: 9px; padding: 15px 22px; border-radius: 999px; border: none; background: #16171B; color: #fff; font-size: 15px; font-weight: 700; text-decoration: none; cursor: pointer; font-family: inherit; transition: background .2s, color .2s; }
        .pf-btn:hover { background: #E8B84B; color: #111; }
        .pf-btn.is-done { background: #2E8B57; color: #fff; }
        .pf-btn.is-ghost { background: transparent; color: #16171B; box-shadow: inset 0 0 0 1px rgba(22,23,27,.2); }
        .pf-btn.is-ghost:hover { background: rgba(22,23,27,.05); }
        .pf-note { font-size: 14px; color: #6B6E75; }
        .pf-empty p { margin: 0 0 18px; font-size: 15.5px; line-height: 1.6; color: #3A3D44; max-width: 520px; }
        .pf-empty-btns { display: flex; gap: 10px; flex-wrap: wrap; }
        .pf-nav { display: flex; justify-content: space-between; padding: 14px 24px 20px; border-top: 1px solid rgba(22,23,27,.07); }
        .pf-back { display: inline-flex; align-items: center; gap: 7px; background: none; border: none; color: #3A3D44; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; padding: 6px 4px; }
        .pf-back:hover { color: #000; }
        @media (max-width: 720px) {
          .pf-overlay { padding: 0; align-items: flex-end; }
          .pf { border-radius: 22px 22px 0 0; max-height: 92dvh; }
          .pf-body { padding: 14px 18px 22px; }
          .pf-grid, .pf-grid-2 { grid-template-columns: 1fr 1fr; gap: 10px; }
          .pf-grid-2 { grid-template-columns: 1fr; }
          .pf-opt { padding: 16px 14px; }
          .pf-step { grid-template-columns: 64px minmax(0, 1fr); gap: 12px; padding: 12px; }
          .pf-step-num { display: none; }
          .pf-step-img { width: 64px; height: 64px; }
          .pf-step-price { grid-column: 2; align-items: flex-start; flex-direction: row; align-items: center; gap: 10px; }
          .pf-btn { width: 100%; justify-content: center; }
        }
        @media (prefers-reduced-motion: reduce) { .pf, .pf-body, .pf-step, .pf-overlay { animation: none; } }
      `}</style>
    </div>
  )
}
