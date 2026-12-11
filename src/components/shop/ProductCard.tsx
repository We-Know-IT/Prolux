'use client'
import Link from 'next/link'
import { EQUIPMENT_CAT, EQUIPMENT_PATH } from '@/lib/equipment'
import { Package, ShoppingCart, ArrowRight, Minus, Plus } from 'lucide-react'
import Price from '@/components/shop/Price'
import { usePublicCart } from '@/components/layout/PublicShell'
import { PRODUCT_BADGE } from '@/lib/product-badge'
import { stockStatus } from '@/lib/stock'
import { popElement } from '@/lib/pop'
import { cutoutSrc } from '@/lib/cutout-src'
import { flyToCart } from '@/lib/fly-to-cart'

export interface CardProduct {
  id: string
  name: string
  category_id?: string | null
  brand?: string | null
  list_price: number
  image_url?: string | null
  unit?: string | null
  badge?: string | null
  stock_qty?: number | null
}

// One spelling per brand, however it was typed in admin ("PROLUXSHINE", "Prolux Shine" …).
export function brandLabel(brand?: string | null) {
  const b = (brand || '').trim()
  if (!b || /^pro\s*lux\s*shine$/i.test(b)) return 'ProLux Shine'
  if (/^frescura$/i.test(b)) return 'Frescura'
  if (/^virtus$/i.test(b)) return 'Virtus'
  return b
}

// Product card for the webshop (home page and Produkter): the can stands free
// on a glow in the colour of its liquid,
// brand and stock, two-line name, price, and an add-to-cart button for customers.
export default function ProductCard({ p }: { p: CardProduct }) {
  const cart = usePublicCart()
  // How many of this product are in the cart: the button turns into − n + once it is there.
  const inCart = cart.items.find(i => i.id === p.id)?.qty ?? 0
  // Car-wash hall equipment is sold on quote: no price and no buy button.
  const onQuote = p.category_id === EQUIPMENT_CAT
  const badge = p.badge ? PRODUCT_BADGE[p.badge] : undefined
  const stock = p.stock_qty === undefined ? null : stockStatus(p.stock_qty)
  const href = `/produkter/${p.id}`
  const img = cutoutSrc(p.image_url)   // standing free, so it works on the dark stage

  function add(e: React.MouseEvent<HTMLButtonElement>) {
    popElement(e.currentTarget)
    flyToCart(e.currentTarget.closest('.pcard')?.querySelector('.pcard-img'))
    cart.addItem({ id: p.id, name: p.name, brand: p.brand || '', list_price: p.list_price, image_url: p.image_url ?? null, unit: p.unit || '' }, cart.priceList)
  }

  // A slight tilt towards the mouse with a soft light sweep (mouse only).
  function tilt(e: React.MouseEvent<HTMLElement>) {
    const el = e.currentTarget, r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    el.style.setProperty('--rx', `${(0.5 - y) * 6}deg`)
    el.style.setProperty('--ry', `${(x - 0.5) * 8}deg`)
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
  }
  function untilt(e: React.MouseEvent<HTMLElement>) {
    const el = e.currentTarget
    el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg')
  }

  return (
    <article className="pcard" onMouseMove={tilt} onMouseLeave={untilt}>
      <Link href={href} className="pcard-stage" aria-label={p.name}>
        {p.image_url
          ? <>
              {/* The same picture, blurred: a glow in the colour of the liquid. */}
              <img src={img} alt="" aria-hidden="true" loading="lazy" className="pcard-glow" />
              <span className="pcard-floor" aria-hidden="true" />
              <img src={img} alt="" loading="lazy" className="pcard-img" />
            </>
          : <Package size={56} color="#C8C2B8" strokeWidth={1} />}
        {badge && <span className="pcard-badge" style={{ background: badge.bg, color: badge.color }}>{badge.label}</span>}
      </Link>

      <div className="pcard-body">
        <div className="pcard-meta">
          <span className="pcard-brand">{brandLabel(p.brand)}</span>
          {stock && <span className="pcard-stock" style={{ color: stock.color }}><i style={{ background: stock.color }} />{stock.label}</span>}
        </div>
        <Link href={href} className="pcard-name">{p.name}</Link>

        <div className="pcard-foot">
          {onQuote ? (
            <>
              <span className="pcard-quote-note">Säljs på offert</span>
              <Link href={`${EQUIPMENT_PATH}?produkt=${encodeURIComponent(p.name)}#offert`} className="pcard-add pcard-quote">Begär offert</Link>
            </>
          ) : <>
          <Price listPrice={p.list_price} size="sm" showListPrice />
          {cart.canAdd && inCart > 0 ? (
            <div className="pcard-qty" role="group" aria-label={`Antal ${p.name} i varukorgen`}>
              <button type="button" onClick={() => cart.updateQty(p.id, inCart - 1)} aria-label="Minska antal"><Minus size={15} strokeWidth={2.6} /></button>
              <span aria-live="polite">{inCart}</span>
              <button type="button" onClick={add} aria-label="Öka antal"><Plus size={15} strokeWidth={2.6} /></button>
            </div>
          ) : cart.canAdd ? (
            <button type="button" onClick={add} aria-label={`Lägg ${p.name} i varukorgen`} className="pcard-add">
              <ShoppingCart size={16} strokeWidth={2.2} /><span className="pcard-add-label">Köp</span>
            </button>
          ) : cart.authUser ? (
            <Link href={href} aria-label={`Visa ${p.name}`} className="pcard-view"><ArrowRight size={16} /></Link>
          ) : null}
          </>}
        </div>
      </div>

    </article>
  )
}
