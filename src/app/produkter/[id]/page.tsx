'use client'
import { cutoutSrc } from '@/lib/cutout-src'
import { EQUIPMENT_CAT, EQUIPMENT_PATH } from '@/lib/equipment'
export const dynamic = 'force-dynamic'
import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PublicShell, usePublicCart, useLoginModal } from '@/components/layout/PublicShell'
import { stockStatus } from '@/lib/stock'
import { ShoppingCart, Truck, ShieldCheck, ChevronRight, Minus, Plus, Package, Clock, Check  , ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { popElement } from '@/lib/pop'
import { flyToCart } from '@/lib/fly-to-cart'
import Price from '@/components/shop/Price'
import ProductCard, { brandLabel } from '@/components/shop/ProductCard'


function ProductDetailContent() {
  const { id } = useParams<{ id: string }>()
  const cart = usePublicCart()
  const openLogin = useLoginModal()
  const router = useRouter()

  const [product, setProduct]   = useState<any>(null)
  const [related, setRelated]   = useState<any[]>([])
  const [categoryName, setCategoryName] = useState('')
  const [loading, setLoading]   = useState(true)
  const [qty, setQty]           = useState(1)
  const [imgIdx, setImgIdx]     = useState(0)
  const [activeTab, setActiveTab] = useState<'beskrivning'|'specifikationer'>('beskrivning')
  const [added, setAdded]       = useState(false)
  // Show a buy bar at the bottom once the main buy button has scrolled out of view.
  const buyRef = useRef<HTMLDivElement>(null)
  const [showBar, setShowBar]   = useState(false)
  useEffect(() => {
    const el = buyRef.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0))
    obs.observe(el); return () => obs.disconnect()
  }, [product])

  useEffect(() => {
    const sb = createClient()
    sb.from('products').select('*').eq('id', id).eq('active', true).maybeSingle().then(async ({ data: p }) => {
      setProduct(p)
      setImgIdx(0)
      setLoading(false)
      if (!p) return
      // Related: same category first, topped up with other active products.
      const [{ data: cat }, { data: same }, { data: other }] = await Promise.all([
        p.category_id ? sb.from('categories').select('name').eq('id', p.category_id).maybeSingle() : Promise.resolve({ data: null }),
        p.category_id ? sb.from('products').select('*').eq('active', true).eq('category_id', p.category_id).neq('id', id).order('sort_order').limit(4) : Promise.resolve({ data: [] }),
        sb.from('products').select('*').eq('active', true).neq('id', id).order('sort_order').limit(8),
      ])
      setCategoryName(cat?.name || '')
      const picked = [...(same || [])]
      for (const o of other || []) if (picked.length < 4 && !picked.some(x => x.id === o.id)) picked.push(o)
      setRelated(picked)
    })
  }, [id])

  const { priceList, canAdd, authUser, isPrivate } = cart
  // Huvudbilden först, sedan extra bilder (kolumnen images, migration 0035).
  const gallery: string[] = [product?.image_url, ...(Array.isArray(product?.images) ? product.images : [])].filter(Boolean)
  const shown = gallery[imgIdx] || gallery[0] || ''
  const stock     = stockStatus(product?.stock_qty)
  // Short intro next to the price: the description's first paragraph.
  const intro     = (product?.description || '').split(/\n\s*\n/)[0].trim()

  function addToCart() {
    for (let i = 0; i < qty; i++) {
      cart.addItem({ id: product.id, name: product.name, brand: product.brand, list_price: product.list_price, image_url: product.image_url, unit: product.unit }, priceList)
    }
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--shop-text2)' }}>
      Laddar produkt…
    </div>
  )

  if (!product) return (
    <div style={{ minHeight: '100vh', padding: '80px 48px', textAlign: 'center', color: 'var(--shop-text2)' }}>
      <p style={{ fontSize: 18 }}>Produkten hittades inte.</p>
      <Link href="/produkter" style={{ color: '#E8B84B', fontWeight: 600 }}>← Tillbaka till produkter</Link>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh' }}>
      <style>{`
        .pd-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: start; }
        .rel-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; }
        @media (max-width: 860px) { .pd-grid { grid-template-columns: 1fr; gap: 32px; } }
        @media (max-width: 1200px) { .pd-card { margin: 24px 16px !important; padding: 28px 20px !important; } }
        @media (max-width: 720px) { .rel-grid { grid-template-columns: repeat(2,1fr); } }
        .pd-buy { max-width: 540px; padding: 24px 24px 22px; border-radius: 14px; border: 1px solid rgba(232,184,75,.28); background: linear-gradient(160deg, rgba(255,255,255,.05), rgba(255,255,255,.015)); box-shadow: 0 18px 44px rgba(0,0,0,.25); }
        .pd-buy .pd-login { background: none; border: none; border-top: 1px solid var(--shop-line); border-radius: 0; padding: 20px 0 0; margin-bottom: 22px; }
        .pd-trust { display: flex; gap: 10px 22px; flex-wrap: wrap; padding-top: 18px; border-top: 1px solid var(--shop-line); }
        .pd-trust > div { white-space: nowrap; }
        @media (max-width: 560px) { .pd-buy { padding: 18px 16px; } }
        .pd-login { margin: 0 0 24px; padding: 20px 22px; border-radius: 12px; border: 1px solid rgba(232,184,75,.35); background: linear-gradient(135deg, rgba(232,184,75,.12), rgba(232,184,75,.02)); max-width: 520px; }
        .pd-login-title { font-size: 17px; font-weight: 800; color: var(--shop-text); }
        .pd-login p { margin: 6px 0 16px; font-size: 14px; line-height: 1.6; color: var(--shop-text2); }
        .pd-login-btns { display: flex; gap: 10px; flex-wrap: wrap; }
        .pd-login-main, .pd-login-alt { padding: 13px 20px; border-radius: 8px; font-size: 15px; font-weight: 800; cursor: pointer; font-family: inherit; }
        .pd-login-main { background: #E8B84B; color: #111; border: none; }
        .pd-login-alt { background: transparent; color: var(--shop-text); border: 1px solid var(--shop-line); }
        .pd-login-alt:hover { border-color: rgba(255,255,255,.4); }
        .pd-bar { position: fixed; left: 50%; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); transform: translate(-50%, 140%); z-index: 150; width: min(760px, calc(100vw - 24px)); box-sizing: border-box; display: flex; align-items: center; gap: 14px; padding: 10px 10px 10px 12px; border-radius: 14px; background: rgba(40,43,49,.96); border: 1px solid rgba(255,255,255,.12); box-shadow: 0 18px 50px rgba(0,0,0,.45); backdrop-filter: blur(12px); transition: transform .35s cubic-bezier(.22,.68,0,1.1); }
        .pd-bar.is-on { transform: translate(-50%, 0); }
        .pd-bar-img { width: 44px; height: 44px; border-radius: 8px; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; }
        .pd-bar-img img { width: 88%; height: 88%; object-fit: contain; }
        .pd-bar-name { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; color: var(--shop-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pd-bar-btn { display: inline-flex; align-items: center; gap: 8px; padding: 13px 18px; border-radius: 10px; border: none; background: #E8B84B; color: #111; font-size: 14.5px; font-weight: 800; cursor: pointer; font-family: inherit; white-space: nowrap; }
        .pd-bar-btn.is-added { background: #4CAF7D; }
        @media (max-width: 560px) { .pd-bar-name, .pd-bar > div:nth-child(3) { display: none; } .pd-bar-btn { flex: 1; justify-content: center; } }
      `}</style>

      {/* Breadcrumb */}
      <div style={{ padding: '14px 48px', borderBottom: '1px solid var(--shop-line)', background: 'transparent', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--shop-text2)', fontSize: 13, textDecoration: 'none' }}>Hem</Link>
        <ChevronRight size={12} color="#ccc" />
        <Link href="/produkter" style={{ color: 'var(--shop-text2)', fontSize: 13, textDecoration: 'none' }}>Produkter</Link>
        <ChevronRight size={12} color="#ccc" />
        {categoryName && <><Link href={`/produkter?kat=${encodeURIComponent(categoryName)}`} style={{ color: 'var(--shop-text2)', fontSize: 13, textDecoration: 'none' }}>{categoryName}</Link>
        <ChevronRight size={12} color="#ccc" /></>}
        <span style={{ color: 'var(--shop-text)', fontSize: 13, fontWeight: 600 }}>{product.name}</span>
      </div>

      {/* Main product layout */}
      <div className="pd-card" style={{ maxWidth: 1160, margin: '24px auto', padding: '40px 32px', background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 10, boxShadow: '0 1px 6px rgba(0,0,0,.05)' }}>
        <div className="pd-grid">

          {/* Left – Image */}
          <div className="pd-stage-wrap">
            {/* Showroom: the can glows in its liquid's colour (blurred copy) and mirrors in the floor (flipped copy). */}
            <div className="pd-stage">
              {shown ? (
                <span className="pd-prod" key={shown}>
                  <img src={cutoutSrc(shown)} alt="" aria-hidden="true" className="pd-glow" />
                  <img src={cutoutSrc(shown)} alt={product.name} className="pd-img" />
                  <img src={cutoutSrc(shown)} alt="" aria-hidden="true" className="pd-mirror" />
                </span>
              ) : (
                <Package size={72} strokeWidth={1} color="#6B6F78" />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="pd-thumbs" role="tablist" aria-label="Produktbilder">
                {gallery.map((src, i) => (
                  <button key={src + i} type="button" role="tab" aria-selected={i === imgIdx} aria-label={`Bild ${i + 1} av ${gallery.length}`}
                    className={`pd-thumb${i === imgIdx ? ' is-on' : ''}`} onClick={() => setImgIdx(i)}>
                    <img src={cutoutSrc(src)} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right – Info */}
          <div>
            <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.1em', margin: '0 0 8px' }}>
              {brandLabel(product.brand)}
            </p>
            <h1 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(26px, 3.2vw, 40px)', fontWeight: 800, letterSpacing: '-.02em', color: 'var(--shop-text)', margin: '0 0 10px', lineHeight: 1.15 }}>
              {product.name}
            </h1>

            {authUser && <p style={{ fontSize: 12, color: 'var(--shop-text2)', marginBottom: 16 }}>{isPrivate ? 'Inkl. moms' : 'Exkl. moms'} · Exkl. frakt</p>}

            {intro && (
              <p style={{ fontSize: 15.5, color: 'var(--shop-text2)', lineHeight: 1.7, marginBottom: 28, maxWidth: 480 }}>{intro}</p>
            )}

            {/* Buy panel: price, stock, quantity, button and the promises, gathered in one frame. */}
            <div className="pd-buy">
            {product.category_id === EQUIPMENT_CAT ? (
              /* Car-wash hall equipment is sold on quote: no price, no cart. */
              <div style={{ marginBottom: 22 }}>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.01em', color: 'var(--shop-text)', marginBottom: 6 }}>Säljs på offert</div>
                <p style={{ margin: '0 0 18px', fontSize: 15, lineHeight: 1.6, color: 'var(--shop-text2)' }}>Skicka en förfrågan, så återkommer en säljare inom en arbetsdag med pris och leveranstid.</p>
                <Link href={`${EQUIPMENT_PATH}?produkt=${encodeURIComponent(product.name)}#offert`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, height: 52, background: '#E8B84B', color: '#0F1115', borderRadius: 8, fontWeight: 800, fontSize: 16, textDecoration: 'none' }}>
                  Begär offert <ArrowRight size={18} />
                </Link>
              </div>
            ) : (<>
            {/* Price + stock */}
            <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <Price listPrice={product.list_price} size="lg" showListPrice />
              <span style={{ fontSize: 12, fontWeight: 700, color: stock.color, background: stock.bg, padding: '4px 10px', borderRadius: 20 }}>{stock.label}</span>
            </div>

            {/* Qty + Add to cart (logged-in customers only) */}
            {canAdd && <div ref={buyRef} style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--shop-line)', borderRadius: 8, overflow: 'hidden' }}>
                <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ width: 42, height: 52, border: 'none', background: 'var(--shop-surface2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--shop-text2)' }}>
                  <Minus size={16} />
                </button>
                <span style={{ width: 48, textAlign: 'center', fontSize: 16, fontWeight: 600, color: 'var(--shop-text)' }}>{qty}</span>
                <button onClick={() => setQty(q => q + 1)} style={{ width: 42, height: 52, border: 'none', background: 'var(--shop-surface2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--shop-text2)' }}>
                  <Plus size={16} />
                </button>
              </div>
              <button
                onClick={e => { popElement(e.currentTarget); flyToCart(document.querySelector('.pd-img')); addToCart() }}
                style={{ flex: 1, height: 52, background: added ? '#4CAF7D' : '#E8B84B', color: '#0F1115', border: 'none', borderRadius: 8, fontWeight: 800, fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, transition: 'background .2s' }}
              >
                <ShoppingCart size={18} />
                {added ? <><Check size={18} /> Tillagd i varukorgen</> : 'Lägg i varukorgen'}
              </button>
            </div>}
            {!authUser && (
              <div className="pd-login">
                <div className="pd-login-title">Se ditt pris och beställ direkt</div>
                <p>Företag får en egen prislista med upp till 40 % rabatt. Det tar en minut att skapa ett konto.</p>
                <div className="pd-login-btns">
                  <button type="button" onClick={() => openLogin(true, 'business')} className="pd-login-main">Skapa företagskonto</button>
                  <button type="button" onClick={() => openLogin()} className="pd-login-alt">Logga in</button>
                </div>
              </div>
            )}
            </>)}

            {/* Trust badges */}
            <div className="pd-trust">
              {[
                { icon: Clock, text: '1–2 dagars leverans' },
                { icon: Truck, text: 'Fri frakt över 2 000 kr' },
                { icon: ShieldCheck, text: 'Betala mot faktura' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--shop-text)' }}>
                  <Icon size={15} color="#E8B84B" />
                  {text}
                </div>
              ))}
            </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ marginTop: 56, borderBottom: '1px solid var(--shop-line)', display: 'flex', gap: 32 }}>
          {([['beskrivning', 'Beskrivning'], ['specifikationer', 'Specifikationer']] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              style={{ paddingBottom: 14, fontSize: 15, fontWeight: activeTab === key ? 700 : 400, color: activeTab === key ? 'var(--shop-text)' : 'var(--shop-text2)', background: 'none', border: 'none', borderBottom: activeTab === key ? '2px solid #E8B84B' : '2px solid transparent', cursor: 'pointer', marginBottom: -1 }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ padding: '32px 0 48px', maxWidth: 600 }}>
          {activeTab === 'beskrivning' && (
            product.description ? (
              <div style={{ fontSize: 15, color: 'var(--shop-text)', opacity: .9, lineHeight: 1.8, whiteSpace: 'pre-line' }}>{product.description}</div>
            ) : (
              <p style={{ fontSize: 14, color: 'var(--shop-text2)', lineHeight: 1.8, margin: 0 }}>
                Produktbeskrivning kommer snart. Kontakta oss om du har frågor om produkten.
              </p>
            )
          )}
          {activeTab === 'specifikationer' && (
            <div>
              {[
                ['Artikelnummer', product.sku],
                ['Varumärke', product.brand],
                ['Kategori', categoryName],
                ['Enhet', product.unit],
                ['Lagerstatus', stock.label],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', gap: 24, padding: '12px 0', borderBottom: '1px solid var(--shop-line)', fontSize: 14 }}>
                  <span style={{ color: 'var(--shop-text2)', minWidth: 140 }}>{k}</span>
                  <span style={{ color: 'var(--shop-text)', fontWeight: 500 }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Related products */}
        {related.length > 0 && (
          <div style={{ borderTop: '1px solid var(--shop-line)', paddingTop: 48 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--shop-text)', margin: 0 }}>Andra kunder köpte även</h2>
              <Link href="/produkter" style={{ fontSize: 14, color: 'var(--shop-text2)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                Visa alla produkter <ChevronRight size={14} />
              </Link>
            </div>
            <div className="rel-grid">
              {related.map(p => <ProductCard key={p.id} p={p} />)}
            </div>
          </div>
        )}
      </div>

      {canAdd && product.category_id !== EQUIPMENT_CAT && (
        <div className={`pd-bar${showBar ? ' is-on' : ''}`} aria-hidden={!showBar}>
          <div className="pd-bar-img">{product.image_url ? <img src={product.image_url} alt="" /> : <Package size={20} color="#8A8A85" strokeWidth={1} />}</div>
          <div className="pd-bar-name">{product.name}</div>
          <Price listPrice={product.list_price} size="sm" />
          <button type="button" tabIndex={showBar ? 0 : -1} onClick={e => { popElement(e.currentTarget); flyToCart(document.querySelector('.pd-img')); addToCart() }} className={`pd-bar-btn${added ? ' is-added' : ''}`}>
            {added ? <><Check size={16} /> Tillagd</> : <><ShoppingCart size={16} /> Lägg i varukorgen</>}
          </button>
        </div>
      )}
    </div>
  )
}

export default function ProductDetailPage() {
  return (
    <PublicShell>
      <ProductDetailContent />
    </PublicShell>
  )
}
