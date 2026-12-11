'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Phone, Plus } from 'lucide-react'
import { PublicShell } from '@/components/layout/PublicShell'
import { createClient } from '@/lib/supabase/client'
import { cutoutSrc } from '@/lib/cutout-src'
import { DEFAULT_CONTACT, ContactContent } from '@/lib/site-content'
import { useSiteContent } from '@/components/site-edit/SiteEdit'
import { EQUIPMENT_CAT, EQUIPMENT_GROUPS } from '@/lib/equipment'

interface EquipmentProduct { id: string; name: string; brand: string | null; image_url: string | null; description: string | null }
const EMPTY = { name: '', company: '', email: '', phone: '', message: '', website: '' }

// Car-wash hall equipment is sold on quote. The visitor picks what they are
// interested in and sends a request, which lands in the CRM as a Prospekt deal
// and a note on the customer card (submit_b2b_lead, migration 0015).
function EquipmentContent() {
  const contact = useSiteContent<ContactContent>('contact', DEFAULT_CONTACT)
  const [products, setProducts] = useState<EquipmentProduct[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [lead, setLead] = useState(EMPTY)
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    createClient().from('products').select('id,name,brand,image_url,description').eq('active', true).eq('category_id', EQUIPMENT_CAT).order('sort_order')
      .then(({ data }) => setProducts((data as EquipmentProduct[]) ?? []))
    // A product card elsewhere in the shop links here with ?produkt=<name>.
    const from = new URLSearchParams(window.location.search).get('produkt')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (from) setPicked([from.slice(0, 120)])
  }, [])

  const toggle = (name: string) => setPicked(p => p.includes(name) ? p.filter(x => x !== name) : [...p, name])
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLead(l => ({ ...l, [k]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!lead.name.trim() || !lead.company.trim() || !lead.email.trim()) { setError('Fyll i namn, företag och e-post'); return }
    setState('sending'); setError('')
    const message = ['Offertförfrågan: tvätthallsutrustning', picked.length ? `Önskar offert på: ${picked.join(', ')}` : '', lead.message.trim()].filter(Boolean).join('\n').slice(0, 2000)
    const { error } = await createClient().rpc('submit_b2b_lead', { p_lead: { ...lead, message } })
    if (error) { setError(error.message || 'Förfrågan kunde inte skickas. Försök igen.'); setState('idle'); return }
    setState('sent'); setLead(EMPTY); setPicked([])
  }

  const phoneHref = `tel:${contact.phone.replace(/[^+\d]/g, '')}`

  return (
    <main className="eq">
      <header className="eq-head">
        <p className="eq-eyebrow">För tvätthallar och gör-det-själv-hallar</p>
        <h1>Tvätthallsutrustning</h1>
        <p className="eq-lead">Vi levererar utrustningen runt kemin: armar, pistoler, lansar, slangar och kopplingar. Allt säljs på offert, så att ni får rätt delar för just er hall.</p>
        <div className="eq-head-cta">
          <a href="#offert" className="eq-btn">Begär offert <ArrowRight size={17} /></a>
          <a href={phoneHref} className="eq-btn eq-btn-ghost"><Phone size={16} /> {contact.phone}</a>
        </div>
      </header>

      <section className="eq-groups" aria-label="Sortiment">
        {EQUIPMENT_GROUPS.map((g, i) => {
          const on = picked.includes(g.name)
          return (
            <div key={g.id} className="eq-group">
              <span className="eq-no">{String(i + 1).padStart(2, '0')}</span>
              <h2>{g.name}</h2>
              <p>{g.text}</p>
              <button type="button" className={`eq-pick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(g.name)}>
                {on ? <><Check size={15} strokeWidth={2.6} /> Med i förfrågan</> : <><Plus size={15} strokeWidth={2.6} /> Lägg till i förfrågan</>}
              </button>
            </div>
          )
        })}
      </section>

      {products.length > 0 && (
        <section className="eq-products" aria-label="Produkter">
          <h2 className="eq-h2">Produkter</h2>
          <div className="eq-grid">
            {products.map(p => {
              const on = picked.includes(p.name)
              return (
                <article key={p.id} className="eq-card">
                  <Link href={`/produkter/${p.id}`} className="eq-card-img">{p.image_url && <img src={cutoutSrc(p.image_url)} alt="" loading="lazy" />}</Link>
                  {p.brand && <small>{p.brand}</small>}
                  <Link href={`/produkter/${p.id}`} className="eq-card-name">{p.name}</Link>
                  <button type="button" className={`eq-pick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(p.name)}>
                    {on ? <><Check size={15} strokeWidth={2.6} /> Med i förfrågan</> : <><Plus size={15} strokeWidth={2.6} /> Lägg till i förfrågan</>}
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <section id="offert" className="eq-quote">
        <div className="eq-quote-text">
          <h2 className="eq-h2">Begär offert</h2>
          <p>Berätta vad ni behöver, så återkommer en säljare inom en arbetsdag med pris och leveranstid. Vi kommer gärna ut och tittar på hallen.</p>
          <a href={phoneHref} className="eq-quote-phone"><Phone size={16} /> {contact.phone}</a>
        </div>
        {state === 'sent' ? (
          <div role="status" className="eq-form eq-sent">
            <span><Check size={22} strokeWidth={2.5} /></span>
            <strong>Tack för din förfrågan!</strong>
            <p>En säljare kontaktar dig inom en arbetsdag.</p>
            <button type="button" onClick={() => setState('idle')}>Skicka en till</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="eq-form">
            <div className="eq-chosen">
              <span className="eq-label">Önskar offert på</span>
              {picked.length === 0
                ? <p>Inget valt ännu. Välj i listan ovan eller beskriv behovet i meddelandet.</p>
                : <ul>{picked.map(name => <li key={name}>{name}<button type="button" onClick={() => toggle(name)} aria-label={`Ta bort ${name}`}>×</button></li>)}</ul>}
            </div>
            <div className="eq-fields">
              {([
                { key: 'name',    label: 'Ditt namn *', type: 'text',  auto: 'name' },
                { key: 'company', label: 'Företag *',   type: 'text',  auto: 'organization' },
                { key: 'email',   label: 'E-post *',    type: 'email', auto: 'email' },
                { key: 'phone',   label: 'Telefon',     type: 'tel',   auto: 'tel' },
              ] as const).map(f => (
                <label key={f.key}><span className="eq-label">{f.label}</span>
                  <input type={f.type} autoComplete={f.auto} value={lead[f.key]} onChange={set(f.key)} maxLength={f.key === 'company' ? 160 : 120} />
                </label>
              ))}
            </div>
            <label><span className="eq-label">Meddelande</span>
              <textarea rows={4} maxLength={1500} placeholder="Antal platser i hallen, vad ni har i dag, önskad leverans…" value={lead.message} onChange={set('message')} />
            </label>
            {/* Honeypot: hidden from people, bots fill it in. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
              <label>Webbplats <input tabIndex={-1} autoComplete="off" value={lead.website} onChange={set('website')} /></label>
            </div>
            {error && <p role="alert" className="eq-error">{error}</p>}
            <button type="submit" className="eq-btn eq-submit" disabled={state === 'sending'}>{state === 'sending' ? 'Skickar…' : 'Skicka offertförfrågan'}</button>
          </form>
        )}
      </section>

      <style>{`
        .eq { max-width: 1320px; margin: 0 auto; padding: clamp(40px, 6vw, 84px) 24px clamp(56px, 7vw, 96px); color: var(--shop-text); }
        .eq-head { max-width: 780px; }
        .eq-eyebrow { margin: 0 0 14px; font-size: 13px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #E8B84B; }
        .eq h1 { margin: 0 0 18px; font-family: var(--shop-heading); font-size: clamp(36px, 5vw, 68px); line-height: 1; font-weight: 900; letter-spacing: -.035em; }
        .eq-lead { margin: 0 0 28px; font-size: clamp(16px, 1.5vw, 19px); line-height: 1.6; color: var(--shop-text2); }
        .eq-head-cta { display: flex; gap: 12px; flex-wrap: wrap; }
        .eq-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 52px; padding: 0 24px; border-radius: 8px; border: 1px solid #E8B84B; background: #E8B84B; color: #16171B; font: inherit; font-size: 16px; font-weight: 800; text-decoration: none; cursor: pointer; white-space: nowrap; }
        .eq-btn:hover { filter: brightness(1.06); }
        .eq-head-cta .eq-btn:not(.eq-btn-ghost) { border-radius: 999px; background: none; color: #E8B84B; font-weight: 600; padding: 0 28px; transition: background .25s, color .25s; }
        .eq-head-cta .eq-btn:not(.eq-btn-ghost):hover { filter: none; background: #E8B84B; color: #16171B; }
        .eq-btn-ghost { background: none; border-color: var(--shop-line); color: var(--shop-text); font-weight: 600; }
        .eq-groups { margin-top: clamp(40px, 6vw, 80px); border-top: 1px solid var(--shop-line); }
        .eq-group { display: grid; grid-template-columns: 44px minmax(0, 4fr) minmax(0, 6fr) auto; gap: 20px; align-items: center; padding: 22px 0; border-bottom: 1px solid var(--shop-line); }
        .eq-no { font-size: 13px; font-weight: 600; letter-spacing: .06em; color: var(--shop-text3); font-variant-numeric: tabular-nums; }
        .eq-group h2 { margin: 0; font-size: clamp(18px, 1.8vw, 23px); font-weight: 700; letter-spacing: -.015em; }
        .eq-group p { margin: 0; font-size: 15px; line-height: 1.6; color: var(--shop-text2); }
        .eq-pick { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 0 16px; border-radius: 8px; border: 1px solid var(--shop-line); background: none; color: var(--shop-text); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .eq-pick:hover { border-color: #E8B84B; }
        .eq-pick.is-on { background: rgba(232,184,75,.14); border-color: #E8B84B; color: #E8B84B; }
        .eq-h2 { margin: 0 0 24px; font-family: var(--shop-heading); font-size: clamp(26px, 3vw, 40px); line-height: 1.08; font-weight: 800; letter-spacing: -.025em; }
        .eq-products { margin-top: clamp(48px, 6vw, 88px); }
        .eq-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 20px; }
        .eq-card { display: flex; flex-direction: column; padding: 14px; border-radius: 10px; background: var(--shop-surface); border: 1px solid var(--shop-line); }
        .eq-card-img { display: flex; align-items: center; justify-content: center; aspect-ratio: 1 / 1; margin-bottom: 14px; padding: 18px; border-radius: 8px; background: rgba(255,255,255,.04); box-sizing: border-box; }
        .eq-card-img img { max-width: 100%; max-height: 100%; object-fit: contain; }
        .eq-card small { font-size: 10.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--shop-text3); }
        .eq-card-name { margin: 4px 0 14px; font-size: 16px; font-weight: 600; line-height: 1.3; color: var(--shop-text); text-decoration: none; }
        .eq-card .eq-pick { margin-top: auto; }
        .eq-quote { margin-top: clamp(56px, 7vw, 104px); padding-top: 52px; border-top: 1px solid var(--shop-line); display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 6fr); gap: clamp(32px, 6vw, 96px); align-items: start; scroll-margin-top: 110px; }
        .eq-quote-text p { margin: 0 0 20px; font-size: 16px; line-height: 1.65; color: var(--shop-text2); }
        .eq-quote-phone { display: inline-flex; align-items: center; gap: 8px; color: var(--shop-text); font-weight: 700; text-decoration: none; }
        .eq-form { position: relative; display: grid; gap: 18px; padding: clamp(20px, 3vw, 32px); border-radius: 12px; background: var(--shop-surface); border: 1px solid var(--shop-line); }
        .eq-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .eq-label { display: block; margin-bottom: 6px; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--shop-text2); }
        .eq-form input, .eq-form textarea { width: 100%; min-height: 48px; padding: 12px 14px; border-radius: 8px; border: 1.5px solid var(--shop-line); background: rgba(255,255,255,.03); color: var(--shop-text); font: inherit; font-size: 16px; box-sizing: border-box; outline: none; }
        .eq-form textarea { resize: vertical; }
        .eq-form input:focus, .eq-form textarea:focus { border-color: #E8B84B; }
        .eq-chosen p { margin: 0; font-size: 14px; color: var(--shop-text2); }
        .eq-chosen ul { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
        .eq-chosen li { display: inline-flex; align-items: center; gap: 4px; padding: 0 4px 0 12px; min-height: 36px; border-radius: 8px; background: rgba(232,184,75,.14); border: 1px solid rgba(232,184,75,.5); font-size: 14px; font-weight: 600; }
        .eq-chosen li button { width: 32px; height: 32px; border: 0; background: none; color: inherit; font-size: 18px; cursor: pointer; }
        .eq-error { margin: 0; font-size: 14px; font-weight: 600; color: #E05252; }
        .eq-submit { width: 100%; }
        .eq-submit:disabled { opacity: .6; cursor: wait; }
        .eq-sent { justify-items: center; text-align: center; gap: 8px; }
        .eq-sent > span { display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 50%; background: rgba(76,175,125,.14); color: #4CAF7D; }
        .eq-sent strong { font-size: 18px; }
        .eq-sent p { margin: 0; color: var(--shop-text2); }
        .eq-sent button { margin-top: 6px; min-height: 44px; background: none; border: 0; color: #E8B84B; font: inherit; font-weight: 700; cursor: pointer; }
        @media (max-width: 900px) {
          .eq-group { grid-template-columns: 36px minmax(0, 1fr); gap: 6px 12px; align-items: baseline; }
          .eq-group p, .eq-group .eq-pick { grid-column: 2; }
          .eq-group .eq-pick { justify-self: start; margin-top: 8px; }
          .eq-quote { grid-template-columns: 1fr; gap: 24px; }
        }
        @media (max-width: 560px) { .eq { padding-left: 18px; padding-right: 18px; } .eq-fields { grid-template-columns: 1fr; } .eq-head-cta .eq-btn { width: 100%; } }
      `}</style>
    </main>
  )
}

export default function EquipmentPage() {
  return <PublicShell><EquipmentContent /></PublicShell>
}
