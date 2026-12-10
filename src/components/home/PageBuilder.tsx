'use client'
// The start page as a list of sections that an admin can rearrange in
// "Redigera sida": move up/down, hide, and add new sections (text + image,
// image banner, product row, text block) anywhere. Visitors just see the
// sections in the saved order. Stored in the `home` document as `layout`
// (order + hidden) and `custom` (the added sections).
import { Fragment, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUp, ArrowDown, Eye, EyeOff, Trash2, Plus, Image as ImageIcon, LayoutPanelLeft, Rows3, AlignCenter, X } from 'lucide-react'
import { useSiteContent, useIsEditingSite, useSiteUpdater, EditableText, EditableImage } from '@/components/site-edit/SiteEdit'
import { DEFAULT_HOME, HomeContent, CustomSection, CustomSectionType } from '@/lib/site-content'
import { STOCK } from '@/lib/stock-images'
import ProductCard from '@/components/shop/ProductCard'

type Item = { id: string; hidden?: boolean }

const TYPES: { type: CustomSectionType; label: string; sub: string; icon: typeof ImageIcon }[] = [
  { type: 'textimage', label: 'Text + bild', sub: 'Rubrik, text och knapp bredvid en bild', icon: LayoutPanelLeft },
  { type: 'banner',    label: 'Bildbanner', sub: 'Stor bild med text och knapp ovanpå', icon: ImageIcon },
  { type: 'products',  label: 'Produktrad', sub: 'Rad med produkter, t.ex. ett varumärke eller kampanj', icon: Rows3 },
  { type: 'text',      label: 'Textblock', sub: 'Centrerad rubrik, text och knapp', icon: AlignCenter },
]

const TEMPLATES: Record<CustomSectionType, CustomSection> = {
  textimage: { type: 'textimage', eyebrow: 'Nyhet', title: 'Rubrik för avsnittet', text: 'Skriv en kort text här. Dubbelklicka på texten för att ändra den.', cta: 'Läs mer', href: '/produkter', image: STOCK.polishBlack },
  banner:    { type: 'banner', eyebrow: 'Kampanj', title: 'Stor rubrik på bilden', text: 'En kort text som säljer in erbjudandet.', cta: 'Handla nu', href: '/produkter?kampanj=1', image: STOCK.heroRedCar },
  products:  { type: 'products', eyebrow: 'Utvalt', title: 'Produkter för dig', cta: 'Se alla produkter', href: '/produkter', filter: 'alla' },
  text:      { type: 'text', eyebrow: 'Om oss', title: 'Rubrik för avsnittet', text: 'Skriv en kort text här. Dubbelklicka på texten för att ändra den.', cta: 'Kontakta oss', href: '/om-oss#kontakta-oss' },
}

const FILTERS: { id: string; label: string }[] = [
  { id: 'alla', label: 'Alla produkter' },
  { id: 'frescura', label: 'Frescura' },
  { id: 'virtus', label: 'Virtus' },
  { id: 'kampanj', label: 'Kampanj' },
  { id: 'ny', label: 'Nyheter' },
  { id: 'top', label: 'Storsäljare' },
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function filterProducts(products: any[], filter = 'alla') {
  const f = filter.toLowerCase()
  return products.filter(p => {
    if (f === 'frescura' || f === 'virtus') return String(p.brand || '').toLowerCase() === f
    if (f === 'kampanj') return p.badge === 'sale' || (p.sale_price && p.sale_price < p.list_price)
    if (f === 'ny') return p.badge === 'new'
    if (f === 'top') return p.badge === 'top'
    return true
  }).slice(0, 10)
}

export default function PageBuilder({ blocks, labels, products }: {
  blocks: Record<string, React.ReactNode>
  labels: Record<string, string>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  products: any[]
}) {
  const home = useSiteContent<HomeContent>('home', DEFAULT_HOME)
  const editing = useIsEditingSite()
  const update = useSiteUpdater()
  const builtIn = Object.keys(blocks)
  const custom = home.custom ?? {}

  // Saved order, with built-in sections that came later put back in their place.
  const saved: Item[] = Array.isArray(home.layout) ? home.layout.filter(x => x && (builtIn.includes(x.id) || custom[x.id])) : []
  const layout: Item[] = saved.length ? [...saved] : builtIn.map(id => ({ id }))
  builtIn.forEach((id, i) => {
    if (layout.some(x => x.id === id)) return
    const prev = builtIn.slice(0, i).reverse().find(p => layout.some(x => x.id === p))
    const at = prev ? layout.findIndex(x => x.id === prev) + 1 : 0
    layout.splice(at, 0, { id })
  })

  const save = (next: Item[]) => update?.('home', 'layout', next)
  function move(i: number, d: -1 | 1) {
    const j = i + d
    if (j < 0 || j >= layout.length) return
    const next = [...layout]; [next[i], next[j]] = [next[j], next[i]]; save(next)
  }
  const toggle = (i: number) => save(layout.map((x, k) => k === i ? { ...x, hidden: !x.hidden } : x))
  function remove(i: number) {
    if (!confirm('Ta bort avsnittet? (Det försvinner när du trycker Spara.)')) return
    save(layout.filter((_, k) => k !== i))
  }
  function add(type: CustomSectionType, at: number) {
    // eslint-disable-next-line react-hooks/purity -- runs on click, not during render
    const id = `c${Date.now().toString(36)}`
    update?.('home', `custom.${id}`, { ...TEMPLATES[type] })
    const next = [...layout]; next.splice(at, 0, { id }); save(next)
  }

  return (
    <>
      {editing && <AddSection onAdd={t => add(t, 0)} />}
      {layout.map((item, i) => {
        const isCustom = !builtIn.includes(item.id)
        if (item.hidden && !editing) return null
        const content = isCustom
          ? <CustomBlock id={item.id} data={custom[item.id]} products={products} editing={editing} onChange={(k, v) => update?.('home', `custom.${item.id}.${k}`, v)} />
          : blocks[item.id]
        if (!editing) return <Fragment key={item.id}>{content}</Fragment>
        return (
          <div key={item.id} className={`pb-frame${item.hidden ? ' is-hidden' : ''}`}>
            <div className="pb-bar">
              <span className="pb-name">{isCustom ? (TYPES.find(t => t.type === custom[item.id]?.type)?.label ?? 'Avsnitt') : labels[item.id] ?? item.id}{item.hidden ? ' · dold' : ''}</span>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} title="Flytta upp"><ArrowUp size={15} /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === layout.length - 1} title="Flytta ner"><ArrowDown size={15} /></button>
              <button type="button" onClick={() => toggle(i)} title={item.hidden ? 'Visa' : 'Dölj'}>{item.hidden ? <Eye size={15} /> : <EyeOff size={15} />}</button>
              {isCustom && <button type="button" onClick={() => remove(i)} title="Ta bort" className="is-danger"><Trash2 size={15} /></button>}
            </div>
            <div className="pb-content">{content}</div>
            <AddSection onAdd={t => add(t, i + 1)} />
          </div>
        )
      })}
      {editing && <style>{PB_CSS}</style>}
      <style>{CUSTOM_CSS}</style>
    </>
  )
}

function AddSection({ onAdd }: { onAdd: (type: CustomSectionType) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="pb-add">
      <button type="button" className="pb-add-btn" onClick={() => setOpen(o => !o)}>{open ? <X size={15} /> : <Plus size={15} />} Lägg till avsnitt</button>
      {open && (
        <div className="pb-types">
          {TYPES.map(t => (
            <button key={t.type} type="button" onClick={() => { onAdd(t.type); setOpen(false) }}>
              <t.icon size={20} /><span><b>{t.label}</b><small>{t.sub}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function CustomBlock({ id, data, products, editing, onChange }: {
  id: string; data?: CustomSection
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  products: any[]; editing: boolean; onChange: (key: string, value: unknown) => void
}) {
  if (!data) return null
  const path = (k: string) => `custom.${id}.${k}`
  // A plain function (not a component), so the text keeps focus while typing.
  const t = (k: 'eyebrow' | 'title' | 'text' | 'cta', multiline?: boolean) =>
    <EditableText doc="home" path={path(k)} value={data[k] ?? ''} multiline={multiline} />
  const button = (cls: string) => (
    <>
      {(data.cta || editing) && <Link href={data.href || '/produkter'} className={cls}>{t('cta')} <ArrowRight size={17} /></Link>}
      {editing && <div className="cs-href">Länk: <EditableText doc="home" path={path('href')} value={data.href || '/produkter'} /></div>}
    </>
  )

  if (data.type === 'banner') return (
    <section className="home-sec">
      <div className="cs-banner">
        {data.image && <img src={data.image} alt="" loading="lazy" />}
        <span className="cs-banner-shade" />
        <EditableImage doc="home" path={path('image')} bucket="hero-images" />
        <div className="cs-banner-text">
          {(data.eyebrow || editing) && <p className="eyebrow">{t('eyebrow')}</p>}
          <h2 className="cs-banner-title">{t('title', true)}</h2>
          {(data.text || editing) && <p className="cs-banner-sub">{t('text', true)}</p>}
          {button('btn-white')}
        </div>
      </div>
    </section>
  )

  if (data.type === 'products') {
    const list = filterProducts(products, data.filter)
    return (
      <section className="home-sec">
        <div className="sec-head">
          <div>{(data.eyebrow || editing) && <p className="eyebrow">{t('eyebrow')}</p>}<h2 className="sec-title">{t('title')}</h2></div>
          {(data.cta || editing) && <Link href={data.href || '/produkter'} className="sec-link">{t('cta')}</Link>}
        </div>
        {editing && (
          <div className="cs-filter">
            Visa:
            {FILTERS.map(f => <button key={f.id} type="button" className={(data.filter || 'alla') === f.id ? 'is-on' : ''} onClick={() => onChange('filter', f.id)}>{f.label}</button>)}
          </div>
        )}
        {list.length > 0
          ? <div className="pcard-row">{list.map(p => <ProductCard key={p.id} p={p} />)}</div>
          : editing && <p className="sec-lead">Inga produkter matchar just nu.</p>}
      </section>
    )
  }

  if (data.type === 'text') return (
    <section className="home-sec">
      <div className="cs-text">
        {(data.eyebrow || editing) && <p className="eyebrow" style={{ justifyContent: 'center' }}>{t('eyebrow')}</p>}
        <h2 className="sec-title">{t('title', true)}</h2>
        {(data.text || editing) && <p className="sec-lead" style={{ margin: '18px auto 0' }}>{t('text', true)}</p>}
        <div style={{ marginTop: 28 }}>{button('btn-white')}</div>
      </div>
    </section>
  )

  // text + image
  return (
    <section className="home-sec">
      <div className={`cs-ti${data.imageRight ? ' is-right' : ''}`}>
        <div className="cs-ti-img">
          {data.image && <img src={data.image} alt="" loading="lazy" />}
          <EditableImage doc="home" path={path('image')} bucket="hero-images" />
          {editing && <button type="button" className="cs-flip" onClick={() => onChange('imageRight', !data.imageRight)}>Bilden till {data.imageRight ? 'vänster' : 'höger'}</button>}
        </div>
        <div>
          {(data.eyebrow || editing) && <p className="eyebrow">{t('eyebrow')}</p>}
          <h2 className="sec-title">{t('title', true)}</h2>
          {(data.text || editing) && <p className="sec-lead" style={{ marginTop: 18, maxWidth: 560 }}>{t('text', true)}</p>}
          <div style={{ marginTop: 28 }}>{button('btn-white')}</div>
        </div>
      </div>
    </section>
  )
}

const CUSTOM_CSS = `
  .cs-banner { position: relative; min-height: clamp(380px, 52vh, 560px); border-radius: 24px; overflow: hidden; display: flex; align-items: flex-end; background: var(--shop-surface); }
  .cs-banner > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
  .cs-banner:hover > img { transform: scale(1.03); }
  .cs-banner-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(16,17,20,.85) 0%, rgba(16,17,20,.45) 50%, rgba(16,17,20,.1) 100%); }
  .cs-banner-text { position: relative; z-index: 1; padding: clamp(28px, 5vw, 64px); max-width: 640px; }
  .cs-banner-title { margin: 0; font-family: var(--shop-heading); font-size: clamp(32px, 4.6vw, 60px); font-weight: 800; letter-spacing: -.03em; line-height: 1.02; color: #fff; white-space: pre-line; }
  .cs-banner-sub { margin: 16px 0 26px; font-size: 17px; line-height: 1.6; color: rgba(255,255,255,.85); white-space: pre-line; }
  .cs-ti { display: grid; grid-template-columns: 1.05fr 1fr; gap: clamp(32px, 5vw, 80px); align-items: center; }
  .cs-ti.is-right .cs-ti-img { order: 2; }
  .cs-ti-img { position: relative; aspect-ratio: 5 / 4; border-radius: 18px; overflow: hidden; background: var(--shop-surface); }
  .cs-ti-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .cs-ti .sec-title, .cs-text .sec-title { white-space: pre-line; }
  .cs-text { max-width: 820px; margin: 0 auto; text-align: center; }
  .cs-href { margin-top: 10px; font-size: 12px; color: #E8B84B; font-family: ui-monospace, monospace; }
  .cs-flip { position: absolute; left: 10px; bottom: 10px; z-index: 20; padding: 7px 12px; border-radius: 8px; border: none; background: #111418; color: #F0EDE8; font-size: 12px; font-weight: 700; cursor: pointer; }
  .cs-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: -10px 0 18px; font-size: 13px; color: var(--shop-text2); }
  .cs-filter button { padding: 6px 12px; border-radius: 999px; border: 1px solid var(--shop-line); background: transparent; color: var(--shop-text); cursor: pointer; font-family: inherit; font-size: 13px; }
  .cs-filter button.is-on { background: #E8B84B; border-color: #E8B84B; color: #111; font-weight: 700; }
  @media (max-width: 900px) { .cs-ti { grid-template-columns: 1fr; } .cs-ti.is-right .cs-ti-img { order: 0; } }
`

const PB_CSS = `
  .pb-frame { position: relative; outline: 1px dashed rgba(232,184,75,.35); outline-offset: -1px; }
  .pb-frame:hover { outline-color: rgba(232,184,75,.9); }
  .pb-frame.is-hidden .pb-content { opacity: .3; filter: grayscale(.6); }
  .pb-bar { position: absolute; top: 10px; left: 10px; z-index: 40; display: flex; align-items: center; gap: 4px; padding: 5px 6px 5px 12px; border-radius: 10px; background: #111418; color: #F0EDE8; box-shadow: 0 6px 20px rgba(0,0,0,.35); font-family: system-ui, sans-serif; }
  .pb-name { font-size: 12px; font-weight: 700; margin-right: 6px; white-space: nowrap; }
  .pb-bar button { width: 30px; height: 30px; border-radius: 7px; border: none; background: rgba(255,255,255,.08); color: #F0EDE8; display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .pb-bar button:hover:not(:disabled) { background: #E8B84B; color: #111; }
  .pb-bar button:disabled { opacity: .3; cursor: default; }
  .pb-bar button.is-danger:hover { background: #E05252; color: #fff; }
  .pb-add { position: relative; z-index: 30; display: flex; flex-direction: column; align-items: center; padding: 18px 16px; }
  .pb-add-btn { display: inline-flex; align-items: center; gap: 7px; padding: 9px 16px; border-radius: 999px; border: 1px dashed rgba(232,184,75,.8); background: rgba(17,20,24,.85); color: #E8B84B; font-size: 13px; font-weight: 700; cursor: pointer; font-family: system-ui, sans-serif; }
  .pb-add-btn:hover { background: #E8B84B; color: #111; border-style: solid; }
  .pb-types { margin-top: 10px; display: grid; grid-template-columns: repeat(2, minmax(0, 260px)); gap: 8px; padding: 10px; border-radius: 14px; background: #111418; box-shadow: 0 16px 40px rgba(0,0,0,.4); font-family: system-ui, sans-serif; }
  .pb-types button { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.03); color: #F0EDE8; text-align: left; cursor: pointer; }
  .pb-types button:hover { border-color: #E8B84B; }
  .pb-types svg { color: #E8B84B; flex-shrink: 0; margin-top: 2px; }
  .pb-types b { display: block; font-size: 14px; }
  .pb-types small { display: block; font-size: 12px; color: rgba(240,237,232,.65); margin-top: 2px; line-height: 1.4; }
  @media (max-width: 560px) { .pb-types { grid-template-columns: 1fr; } }
`
