'use client'
import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { reorderToCart } from '@/lib/reorder'
import { flyToCart } from '@/lib/fly-to-cart'
import { PublicShell, useLoginModal, usePublicCart, useProductFinder } from '@/components/layout/PublicShell'
import Price from '@/components/shop/Price'
import ProductCard, { brandLabel } from '@/components/shop/ProductCard'
import { fmt, formatDate } from '@/lib/utils'
import { DEFAULT_FAQ, DEFAULT_HERO_STATS, DEFAULT_SECTIONS, DEFAULT_HOME, DEFAULT_TRUST, DEFAULT_PROMO, DEFAULT_TEAM, DEFAULT_GUIDES, TAG_COLORS, HomeContent as SiteHomeContent, GuidesContent } from '@/lib/site-content'
import { useSiteContent, useIsEditingSite, useSiteUpdater, EditableText, EditableImage } from '@/components/site-edit/SiteEdit'
import {
  ArrowRight, ChevronRight, Package, Plus, X,
  ShoppingCart, ShoppingBag, ExternalLink, User, Lock, Save, Check, ClipboardList, RefreshCw
} from 'lucide-react'
import type { User as SupaUser } from '@supabase/supabase-js'
import OrderTracking from '@/components/portal/OrderTracking'
import { userRole } from '@/lib/roles'
import { featureIcon } from '@/lib/feature-icons'
import { cutoutSrc } from '@/lib/cutout-src'
import { popElement } from '@/lib/pop'
import { STOCK, guideStockImage } from '@/lib/stock-images'
import { PRODUCT_BADGE } from '@/lib/product-badge'
import AddProductCard from '@/components/site-edit/AddProductCard'
import PageBuilder from '@/components/home/PageBuilder'

const DISCOUNT: Record<string, number> = { A: 0.40, B: 0.30, C: 0.20, Standard: 0 }

const SECTION_LABELS: Record<string, string> = {
  usp: 'Fördelsrad', best: 'Bästsäljare', brands: 'Varumärkesrad', marquee: 'Rullande band', steps: 'Kategorier',
  finder: 'Produktguiden', promo: 'Kampanj', newest: 'Senast inkommet', statement: 'Helbild med budskap',
  story: 'Varumärken & Varför ProLux', guides: 'Bilvårdstips', team: 'Säljare', faq: 'Vanliga frågor',
}

/* One editable heading text of a start-page section (Redigera sida). */
function SecText({ k, f, multiline }: { k: string; f: string; multiline?: boolean }) {
  const home = useSiteContent<SiteHomeContent>('home', DEFAULT_HOME)
  const value = home.sections?.[k]?.[f] ?? DEFAULT_SECTIONS[k]?.[f] ?? ''
  return <EditableText doc="home" path={`sections.${k}.${f}`} value={value} multiline={multiline} />
}

/* Add to / remove from a list in the home document (Redigera sida only). */
function ListAdd({ path, list, item, label }: { path: string; list: unknown[]; item: unknown; label: string }) {
  const editing = useIsEditingSite(); const update = useSiteUpdater()
  if (!editing) return null
  return <button type="button" className="le-add" onClick={e => { e.preventDefault(); e.stopPropagation(); update?.('home', path, [...list, item]) }}><Plus size={15} /> {label}</button>
}
function ListRemove({ path, list, index }: { path: string; list: unknown[]; index: number }) {
  const editing = useIsEditingSite(); const update = useSiteUpdater()
  if (!editing) return null
  return <button type="button" className="le-x" title="Ta bort" onClick={e => { e.preventDefault(); e.stopPropagation(); update?.('home', path, list.filter((_, i) => i !== index)) }}><X size={14} /></button>
}

/* ─── Scroll-reveal ───────────────────────────────────── */
function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [vis, setVis] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVis(true); obs.disconnect() } }, { threshold: 0.08 })
    obs.observe(el); return () => obs.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ height: '100%', opacity: vis ? 1 : 0, transform: vis ? 'none' : 'translateY(22px)', transition: `opacity .55s ease ${delay}ms, transform .55s ease ${delay}ms` }}>
      {children}
    </div>
  )
}

/* ════════════════════════════════════════════════════════
   LOGGED-IN PORTAL – tabs: Översikt | Ordrar | Mitt konto
════════════════════════════════════════════════════════ */
function PortalHome({ user, products }: { user: SupaUser; products: any[] }) {
  const [customer, setCustomer]   = useState<any>(null)
  const [orders, setOrders]       = useState<any[]>([])
  const [loading, setLoading]     = useState(true)
  const [tab, setTab]             = useState<'overview'|'orders'|'account'>('overview')
  // Account form state
  const [acctName, setAcctName]   = useState('')
  const [acctPhone, setAcctPhone] = useState('')
  const [acctAddr, setAcctAddr]   = useState('')
  const [acctSaving, setAcctSaving] = useState(false)
  const [acctSaved, setAcctSaved]   = useState(false)
  const [pwCurrent, setPwCurrent]   = useState('')
  const [pwNew, setPwNew]           = useState('')
  const [pwMsg, setPwMsg]           = useState('')
  const [pwSaving, setPwSaving]     = useState(false)

  const role      = userRole(user)
  const name      = user.user_metadata?.full_name || user.email?.split('@')[0] || 'kund'
  const priceList = customer?.price_list_id || 'Standard'
  const disc      = DISCOUNT[priceList] ?? 0

  useEffect(() => {
    const supabase = createClient()
    // Orders are readable only for the customer's own card (see migration 0010).
    supabase.from('customers').select('*').eq('auth_user_id', user.id).maybeSingle().then(async ({ data: c }) => {
      const { data: o } = c
        ? await supabase.from('orders').select('*,order_items(product_name,qty,unit_price)').eq('customer_id', c.id).order('created_at', { ascending: false })
        : { data: null }
      if (c) {
        setCustomer(c)
        setAcctName(c.contact_name || '')
        setAcctPhone(c.phone || '')
        setAcctAddr(c.address || '')
      }
      if (o) setOrders(o)
      setLoading(false)
    })
  }, [user])

  const totalSpent     = orders.reduce((s, o) => s + (o.total || 0), 0)
  const ordersThisYear = orders.filter(o => new Date(o.created_at).getFullYear() === new Date().getFullYear()).length
  const savings        = totalSpent && disc ? Math.round(totalSpent * disc / (1 - disc)) : 0

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault()
    setAcctSaving(true)
    if (customer?.id) {
      const supabase = createClient()
      await supabase.from('customers').update({ contact_name: acctName, phone: acctPhone, address: acctAddr }).eq('id', customer.id)
    }
    setAcctSaving(false); setAcctSaved(true)
    setTimeout(() => setAcctSaved(false), 3000)
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwSaving(true); setPwMsg('')
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: pwNew })
    setPwSaving(false)
    if (error) setPwMsg('Kunde inte byta lösenord: ' + error.message)
    else { setPwMsg('Lösenordet har bytts!'); setPwCurrent(''); setPwNew('') }
  }

  const inp: React.CSSProperties = { width: '100%', padding: '11px 14px', background: 'var(--shop-surface)', border: '1.5px solid var(--shop-line)', borderRadius: 8, color: 'var(--shop-text)', fontSize: 14, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }
  const TABS = [
    { id: 'overview', label: 'Översikt' },
    { id: 'orders',   label: 'Mina ordrar' },
    { id: 'account',  label: 'Mitt konto' },
  ] as const

  /* Admin/CRM */
  if (role === 'admin' || role === 'crm') {
    const href = role === 'admin' ? '/admin/dashboard' : '/crm/dashboard'
    return (
      <div style={{ paddingTop: 64, minHeight: '100vh', background: '#fff' }}>
        <div style={{ maxWidth: 720, margin: '0 auto', padding: '80px 24px', textAlign: 'center' }}>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, color: '#E8B84B', margin: '0 auto 20px' }}>
            {name[0]?.toUpperCase()}
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 32, fontWeight: 400, color: '#111', margin: '0 0 8px' }}>Välkommen, {name}</h1>
          <p style={{ fontSize: 15, color: '#888', margin: '0 0 32px' }}>Du är inloggad som {role === 'admin' ? 'administratör' : 'säljare'}.</p>
          <Link href={href} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '14px 32px', borderRadius: 10, background: '#E8B84B', color: '#111', fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>
            Öppna {role === 'admin' ? 'Admin' : 'CRM'} <ExternalLink size={16} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ paddingTop: 64, background: '#F8F5F0', minHeight: '100vh' }}>

      {/* Welcome bar */}
      <div style={{ background: '#fff', borderBottom: '1px solid rgba(0,0,0,.07)', padding: '24px 24px 0' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', marginBottom: 20 }}>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: 13, color: '#999' }}>Välkommen tillbaka</p>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 400, color: '#111' }}>
                {customer?.company || name}
              </h1>
              {priceList !== 'Standard' && (
                <p style={{ margin: '3px 0 0', fontSize: 13, color: '#888' }}>
                  Prislista <strong style={{ color: '#C9971A' }}>{priceList}</strong> · {Math.round(disc * 100)}% B2B-rabatt
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 1, background: 'rgba(0,0,0,.06)', borderRadius: 10, overflow: 'hidden' }}>
              {[
                { label: 'Totalt inköpt', value: totalSpent ? `${fmt(totalSpent)} kr` : '—' },
                { label: 'Ordrar i år',  value: `${ordersThisYear}` },
                { label: 'Besparingar',  value: savings ? `${fmt(savings)} kr` : '—' },
              ].map(({ label, value }) => (
                <div key={label} style={{ padding: '12px 20px', background: '#fff', textAlign: 'center', minWidth: 110 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#bbb', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 3 }}>{label}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#111' }}>{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Tab bar */}
          <div style={{ display: 'flex', gap: 0, borderTop: '1px solid rgba(0,0,0,.06)' }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                padding: '14px 22px', background: 'transparent', border: 'none', cursor: 'pointer',
                fontSize: 14, fontWeight: tab === t.id ? 700 : 400, color: tab === t.id ? '#111' : '#888',
                borderBottom: tab === t.id ? '2px solid #111' : '2px solid transparent',
                marginBottom: -1, fontFamily: 'inherit', transition: 'all .15s',
              }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1160, margin: '0 auto', padding: '36px 24px 80px' }}>

        {/* ── ÖVERSIKT ── */}
        {tab === 'overview' && (
          <div>
            <h2 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 700, color: '#111' }}>Senaste ordrar</h2>
            {loading ? (
              <div style={{ height: 80, background: '#eee', borderRadius: 12, animation: 'pulse 1.5s ease infinite', marginBottom: 40 }} />
            ) : orders.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12, marginBottom: 40 }}>
                {orders.slice(0, 4).map(o => {
                  const sc = o.status === 'Levererad' ? '#16A34A' : o.status === 'Bekräftad' ? '#2563EB' : '#888'
                  return (
                    <div key={o.id} style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.08)', borderRadius: 12, padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#111' }}>#{o.order_nr}</div>
                        <div style={{ fontSize: 12, color: '#bbb', marginTop: 3 }}>{formatDate(o.created_at)}</div>
                        <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>{o.order_items?.length || 0} produkter</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 17, fontWeight: 800, color: '#111' }}>{fmt(o.total)} kr</div>
                        <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 4, background: `${sc}15`, color: sc, fontWeight: 700 }}>{o.status}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.06)', borderRadius: 12, padding: '36px', textAlign: 'center', marginBottom: 40 }}>
                <ShoppingBag size={32} strokeWidth={1} style={{ margin: '0 auto 12px', display: 'block', color: '#ccc' }} />
                <p style={{ margin: 0, fontSize: 14, color: '#999' }}>Inga ordrar ännu</p>
              </div>
            )}

            <h2 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 700, color: '#111' }}>Dina produkter</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
              {products.map(p => {
                const price = Math.round(p.list_price * (1 - disc))
                return (
                  <div key={p.id} style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.08)', borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column', transition: 'all .2s' }}
                    onMouseEnter={e => { const el = e.currentTarget as HTMLDivElement; el.style.borderColor = '#C9971A'; el.style.transform = 'translateY(-2px)'; el.style.boxShadow = '0 8px 20px rgba(0,0,0,.08)' }}
                    onMouseLeave={e => { const el = e.currentTarget as HTMLDivElement; el.style.borderColor = 'rgba(0,0,0,.08)'; el.style.transform = 'none'; el.style.boxShadow = 'none' }}
                  >
                    <div style={{ height: 160, background: '#F5F2ED', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {p.image_url ? <img src={p.image_url} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Package size={40} color="#8A8A85" strokeWidth={1} />}
                    </div>
                    <div style={{ padding: '12px 14px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <div style={{ fontSize: 10, color: '#bbb', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 3 }}>{p.brand}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#111', flex: 1, lineHeight: 1.3, marginBottom: 10 }}>{p.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div>
                          <Price listPrice={p.list_price} showListPrice />
                        </div>
                        <Link href="/produkter" style={{ padding: '7px 14px', borderRadius: 7, background: '#E8B84B', color: '#111', fontSize: 11, fontWeight: 700, textDecoration: 'none' }}>Beställ</Link>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── ORDRAR ── */}
        {tab === 'orders' && (
          <div>
            <h2 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 700, color: '#111' }}>Alla ordrar</h2>
            {loading ? (
              <div style={{ height: 80, background: '#eee', borderRadius: 12, animation: 'pulse 1.5s ease infinite' }} />
            ) : orders.length === 0 ? (
              <div style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.06)', borderRadius: 12, padding: '48px', textAlign: 'center' }}>
                <ShoppingBag size={40} strokeWidth={1} style={{ margin: '0 auto 14px', display: 'block', color: '#ccc' }} />
                <p style={{ margin: 0, fontSize: 15, color: '#999' }}>Inga ordrar ännu</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {orders.map(o => {
                  const sc = o.status === 'Levererad' ? '#16A34A' : o.status === 'Bekräftad' ? '#2563EB' : '#888'
                  return (
                    <div key={o.id} style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.08)', borderRadius: 12, padding: '18px 22px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#111' }}>#{o.order_nr}</div>
                            <div style={{ fontSize: 12, color: '#bbb', marginTop: 2 }}>{formatDate(o.created_at)}</div>
                          </div>
                          <span style={{ fontSize: 11, padding: '3px 9px', borderRadius: 5, background: `${sc}15`, color: sc, fontWeight: 700 }}>{o.status}</span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 18, fontWeight: 800, color: '#111' }}>{fmt(o.total)} kr</div>
                          <div style={{ fontSize: 11, color: '#bbb' }}>inkl. moms</div>
                        </div>
                      </div>
                      <OrderTracking order={o} />
                      {o.order_items?.length > 0 && (
                        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(0,0,0,.06)', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {o.order_items.map((item: any, i: number) => (
                            <span key={i} style={{ fontSize: 12, color: '#666', background: '#F5F2ED', padding: '3px 10px', borderRadius: 5 }}>
                              {item.qty}× {item.product_name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── MITT KONTO ── */}
        {tab === 'account' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>

            {/* Profile */}
            <div style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.08)', borderRadius: 16, padding: '28px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8B84B', fontSize: 18, fontWeight: 700, flexShrink: 0 }}>
                  {name[0]?.toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#111' }}>{customer?.company || name}</div>
                  <div style={{ fontSize: 12, color: '#999' }}>{user.email}</div>
                </div>
              </div>

              <form onSubmit={saveAccount} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>Kontaktperson</label>
                  <input value={acctName} onChange={e => setAcctName(e.target.value)} placeholder="Ditt namn" style={inp} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>Telefon</label>
                  <input value={acctPhone} onChange={e => setAcctPhone(e.target.value)} placeholder="070-000 00 00" style={inp} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>Leveransadress</label>
                  <input value={acctAddr} onChange={e => setAcctAddr(e.target.value)} placeholder="Gatuadress, postort" style={inp} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>E-post</label>
                  <input value={user.email || ''} disabled style={{ ...inp, background: '#F5F2ED', color: '#999', cursor: 'not-allowed' }} />
                </div>
                <button type="submit" disabled={acctSaving} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px', borderRadius: 8, background: acctSaved ? '#16A34A' : '#111', color: '#fff', fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer', transition: 'background .2s' }}>
                  {acctSaved ? <><Check size={15} /> Sparat!</> : acctSaving ? 'Sparar…' : <><Save size={15} /> Spara uppgifter</>}
                </button>
              </form>
            </div>

            {/* Password */}
            <div style={{ background: '#fff', border: '1.5px solid rgba(0,0,0,.08)', borderRadius: 16, padding: '28px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                <Lock size={18} color="#C9971A" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#111' }}>Byt lösenord</h3>
              </div>
              <form onSubmit={changePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>Nytt lösenord</label>
                  <input type="password" value={pwNew} onChange={e => setPwNew(e.target.value)} required minLength={6} placeholder="Minst 6 tecken" style={inp} />
                </div>
                {pwMsg && (
                  <div style={{ fontSize: 13, padding: '10px 14px', borderRadius: 8, background: pwMsg.includes('bytts') ? '#F0FFF4' : '#FFF5F5', color: pwMsg.includes('bytts') ? '#16A34A' : '#DC2626', border: `1px solid ${pwMsg.includes('bytts') ? '#BBF7D0' : '#FECACA'}` }}>
                    {pwMsg}
                  </div>
                )}
                <button type="submit" disabled={pwSaving} style={{ padding: '12px', borderRadius: 8, background: '#E8B84B', color: '#111', fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
                  {pwSaving ? 'Sparar…' : 'Byt lösenord'}
                </button>
              </form>

              {/* Price list info */}
              <div style={{ marginTop: 28, padding: '16px 18px', background: '#F8F5F0', borderRadius: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#C9971A', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 6 }}>Din prislista</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#111' }}>{priceList}</div>
                <div style={{ fontSize: 13, color: '#888', marginTop: 4 }}>
                  {disc > 0 ? `${Math.round(disc * 100)}% rabatt på listpris` : 'Standardpris'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }`}</style>
    </div>
  )
}

/* ─── Hero Slider ─────────────────────────────────────── */
const HERO_TEXT = [
  { label: 'Kvalitetsgaranti från Italien', heading: 'ProLux Shine', sub: 'Premiumleverantör av italienska bilvårdsprodukter – skapade för proffs och entusiaster.' },
  { label: 'Professionell bilvård', heading: 'Rätt teknik.\nRätt produkter.', sub: 'Komplett sortiment för handtvätt, maskinpolering och lackskydd.' },
  { label: 'Fälg & Exteriör', heading: 'Rena fälgar.\nKlara resultat.', sub: 'Starka rengöringsmedel formulerade för professionella biltvättar och detailingföretag.' },
]

function HeroSlider({ loggedIn, heroImages, heroText, paused = false, featured = [], allProducts = [] }: { openLogin: () => void; loggedIn?: boolean; heroImages: string[]; heroText: typeof HERO_TEXT; paused?: boolean; featured?: any[]; allProducts?: any[] }) {
  // The figures under the text are edited with the page; empty ones are hidden from visitors.
  const editing = useIsEditingSite()
  const stats = (useSiteContent<SiteHomeContent>('home', DEFAULT_HOME).heroStats ?? DEFAULT_HERO_STATS).map((st, at) => ({ ...st, at })).filter(st => editing || st.value.trim())
  const [current, setCurrent] = useState(0)
  const slides = heroImages.length >= 3 ? heroImages.slice(0, 3) : heroImages.length > 0 ? [heroImages[0], heroImages[0], heroImages[0]] : []
  const total = heroText.length

  useEffect(() => {
    if (paused) return   // hold the slide still while an admin edits it
    const t = setInterval(() => {
      setCurrent(c => (c + 1) % total)
    }, 6500)
    return () => clearInterval(t)
  }, [total, paused])

  const slide = heroText[current]
  // One best seller per slide stands on the right, glowing in its liquid's colour.
  // An admin can pick the product per slide in Redigera sida; otherwise a best seller is shown.
  const update = useSiteUpdater()
  const pickedId = String((slide as { product_id?: string })?.product_id || '')
  const picked = pickedId ? allProducts.find(p => String(p.id) === pickedId && p.image_url) : null
  const withImage = featured.filter(p => p?.image_url)
  const hp = picked || (withImage.length ? withImage[current % withImage.length] : null)
  // Until the products have arrived the hero already stands as the dark scene, so the
  // page does not jump from the full photo to the scene a moment after it opens.
  const [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 4000); return () => clearTimeout(t) }, [])
  const scene = !!hp || (allProducts.length === 0 && !waited)
  // The product steps in whole, once its picture is there (not the name tag first and the can later).
  const [readyId, setReadyId] = useState<string | null>(null)
  // Fetch every slide's product picture up front, so the change of slide never waits for one.
  const heroPics = [...withImage.slice(0, 3), ...(picked ? [picked] : [])].map(p => cutoutSrc(p.image_url)).join('|')
  useEffect(() => {
    heroPics.split('|').filter(Boolean).forEach(src => { const im = new window.Image(); im.src = src })
  }, [heroPics])

  // Parallax: the picture moves at a third of the scroll speed and the text
  // fades out a little as the hero leaves the screen.
  const layerRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const canRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 1000)
        if (layerRef.current) layerRef.current.style.transform = `translate3d(0, ${y * 0.32}px, 0)`
        if (textRef.current) { textRef.current.style.transform = `translate3d(0, ${y * 0.12}px, 0)`; textRef.current.style.opacity = String(Math.max(0, 1 - y / 700)) }
      })
    }
    // The product leans a few pixels towards the mouse (pointer devices only).
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const onMove = (e: MouseEvent) => {
      const el = canRef.current; if (!el) return
      const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5
      el.style.setProperty('--px', `${(x * 18).toFixed(1)}px`); el.style.setProperty('--py', `${(y * 12).toFixed(1)}px`)
      el.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`); el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`)
    }
    if (fine) window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('mousemove', onMove); cancelAnimationFrame(raf) }
  }, [])

  return (
    <section className={`hero${scene ? ' hero--prod' : ''}`}>
      {/* Background images – smooth crossfade, all always mounted; the layer
          drifts slower than the page when scrolling (parallax). */}
      <div ref={layerRef} className="hero-layer">
      {slides.map((src, i) => (
        <div key={i} style={{ position: 'absolute', inset: 0, opacity: i === current ? 1 : 0, transition: 'opacity 1.2s ease-in-out', zIndex: i === current ? 1 : 0, overflow: 'hidden' }}>
          <img src={src} alt="" className={i === current ? 'hero-kb' : undefined} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right center', display: 'block' }} />
        </div>
      ))}
      </div>

      <EditableImage doc="home" path={`hero.${current}.image_url`} bucket="hero-images" top={140} />

      {slides.length === 0 && <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(80% 90% at 80% 40%, #3a2a08 0%, var(--shop-bg) 70%)' }} />}

      {/* Dark on the left, where the text is */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 2, background: 'linear-gradient(90deg, rgba(24,26,30,.88) 0%, rgba(24,26,30,.62) 40%, rgba(24,26,30,.12) 72%, rgba(24,26,30,0) 100%)' }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 160, zIndex: 2, background: 'linear-gradient(to top, rgba(22,23,27,.55), transparent)' }} />

      {/* Redigera sida: choose which slide to edit and which product stands in it. */}
      {editing && (
        <div className="hero-edit">
          {total > 1 && <span className="hero-edit-tabs">{Array.from({ length: total }).map((_, i) => (
            <button key={i} type="button" className={i === current ? 'is-on' : ''} onClick={() => setCurrent(i)}>Bild {i + 1}</button>
          ))}</span>}
          <label>Produkt i bilden
            <select value={pickedId} onChange={e => update?.('home', `hero.${current}.product_id`, e.target.value)}>
              <option value="">Automatiskt (storsäljare)</option>
              {allProducts.filter(p => p.image_url).map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
          </label>
        </div>
      )}

      {/* Desktop, with a product: a clean dark showroom on the right for the can to stand in. */}
      {scene && <div className="hero-stage" aria-hidden="true" />}

      <div className="hero-inner" ref={textRef}>
        <div key={current} style={{ animation: 'fadeUp .5s ease', maxWidth: 760 }}>
          <p className="hero-label"><EditableText doc="home" path={`hero.${current}.label`} value={slide.label} /></p>
          <h1 className="hero-title"><EditableText doc="home" path={`hero.${current}.heading`} value={slide.heading} multiline /></h1>
          <p className="hero-sub"><EditableText doc="home" path={`hero.${current}.sub`} value={slide.sub} multiline /></p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/produkter" className="btn-gold"><SecText k="hero" f="cta" /> <ArrowRight size={17} /></Link>
            {!loggedIn && <Link href="/aterforsaljare" className="btn-ghost"><SecText k="hero" f="cta2" /></Link>}
          </div>
          {stats.length > 0 && (
            <div className="hero-stats">
              {stats.map(({ value, label, at }) => (
                <div key={at}>
                  <strong><EditableText doc="home" path={`heroStats.${at}.value`} value={value} /></strong>
                  <span><EditableText doc="home" path={`heroStats.${at}.label`} value={label} /></span>
                </div>
              ))}
            </div>
          )}
        </div>
        {/* Holds the product's place while it is on its way, so the text does not move. */}
        {scene && !hp && <div className="hero-prod" aria-hidden="true" />}
        {hp && (
          <Link key={hp.id} href={`/produkter/${hp.id}`} className={`hero-prod${readyId === String(hp.id) ? ' is-ready' : ''}`} aria-label={hp.name}>
            <span className="hero-prod-can" ref={canRef}>
              <span className="hero-prod-float">
                <img src={cutoutSrc(hp.image_url)} alt="" aria-hidden="true" className="hero-prod-glow" />
                <img src={cutoutSrc(hp.image_url)} alt="" className="hero-prod-img" onLoad={() => setReadyId(String(hp.id))} onError={() => setReadyId(String(hp.id))}
                  ref={el => { if (el?.complete && readyId !== String(hp.id)) setReadyId(String(hp.id)) }} />
                {/* A band of light that passes over the product, cut to its shape. */}
                <span className="hero-prod-shine" aria-hidden="true" style={{ WebkitMaskImage: `url("${cutoutSrc(hp.image_url)}")`, maskImage: `url("${cutoutSrc(hp.image_url)}")` }} />
                <img src={cutoutSrc(hp.image_url)} alt="" aria-hidden="true" className="hero-prod-mirror" />
              </span>
            </span>
            <span className="hero-prod-tag">
              <span><small>{brandLabel(hp.brand)}</small><b>{hp.name}</b></span>
              <i><ArrowRight size={16} /></i>
            </span>
          </Link>
        )}
      </div>

    </section>
  )
}

/* ════════════════════════════════════════════════════════
   CUSTOMER PORTAL SECTION – shows below marketing for logged-in users
════════════════════════════════════════════════════════ */
function CustomerPortalSection({ customer, authUser, openLogin }: { customer: any; authUser: any; openLogin: () => void }) {
  const cart = usePublicCart()
  const [portalTab, setPortalTab] = useState<'overview'|'orders'|'account'>('overview')
  const [orders, setOrders]       = useState<any[]>([])
  const [products, setProducts]   = useState<any[]>([])
  const [ordersLoaded, setOrdersLoaded] = useState(false)
  const [pwNew, setPwNew]         = useState('')
  const [pwMsg, setPwMsg]         = useState('')
  const [form, setForm]           = useState({ contact_name: customer?.contact_name || '', phone: customer?.phone || '', address: customer?.address || '' })
  const [saving, setSaving]       = useState(false)
  const [saved, setSaved]         = useState(false)
  const [regForm, setRegForm]     = useState({ company: '', contact_name: authUser?.email?.split('@')[0] || '', phone: '', city: '', org_nr: '' })
  const [regSaving, setRegSaving] = useState(false)
  const [regError, setRegError]   = useState('')

  useEffect(() => {
    if (ordersLoaded) return
    const sb = createClient()
    if (customer?.id) {
      Promise.all([
        sb.from('orders').select('*,order_items(product_id,product_name,qty,unit_price,list_price)')
          .eq('customer_id', customer.id).order('created_at', { ascending: false }).limit(20),
        sb.from('products').select('id,name,list_price,image_url,unit,brand').eq('active', true).order('sort_order').limit(12),
      ]).then(([{ data: o }, { data: p }]) => {
        if (o) setOrders(o)
        if (p) setProducts(p)
        setOrdersLoaded(true)
      })
    } else {
      sb.from('products').select('id,name,list_price,image_url,unit,brand').eq('active', true).order('sort_order').limit(6)
        .then(({ data }) => { if (data) setProducts(data); setOrdersLoaded(true) })
    }
  }, [customer?.id, ordersLoaded])

  async function saveProfile() {
    setSaving(true)
    const sb = createClient()
    await sb.from('customers').update({ contact_name: form.contact_name, phone: form.phone }).eq('id', customer.id)
    setSaved(true); setSaving(false)
    setTimeout(() => setSaved(false), 2500)
  }

  async function changePassword() {
    if (!pwNew || pwNew.length < 6) { setPwMsg('Minst 6 tecken'); return }
    const sb = createClient()
    const { error } = await sb.auth.updateUser({ password: pwNew })
    if (error) setPwMsg('Fel: ' + error.message)
    else { setPwMsg('Lösenord uppdaterat!'); setPwNew('') }
    setTimeout(() => setPwMsg(''), 4000)
  }

  async function createCustomer() {
    if (!regForm.company.trim()) { setRegError('Företagsnamn krävs'); return }
    setRegSaving(true); setRegError('')
    const sb = createClient()
    const { data, error } = await sb.from('customers').insert({
      company: regForm.company, contact_name: regForm.contact_name,
      email: authUser.email, phone: regForm.phone, city: regForm.city,
      org_nr: regForm.org_nr, auth_user_id: authUser.id,
      price_list_id: 'Standard', status: 'active',
    }).select().single()
    if (error) { setRegError('Kunde inte skapa konto: ' + error.message); setRegSaving(false); return }
    if (data) {
      await sb.from('activities').insert({
        customer_id: data.id, type: 'note', title: 'Registrerade sig via kundportalen',
        body: `Kund skapade sitt konto via portalen.\n\nFöretag: ${data.company}\nKontakt: ${data.contact_name || '—'}\nE-post: ${data.email}`,
        created_by: 'System',
      })
    }
    window.location.reload()
  }

  const STATUS_LABEL: Record<string, string> = { pending: 'Mottagen', confirmed: 'Bekräftad', packed: 'Packad', shipped: 'Skickad', delivered: 'Levererad', cancelled: 'Avbruten' }
  const STATUS_COLOR: Record<string, string> = { pending: '#D48A3A', confirmed: '#C9971A', packed: '#C9971A', shipped: '#4A8FD4', delivered: '#4CAF7D', cancelled: '#E05252' }
  const disc = DISCOUNT[customer?.price_list_id] ?? 0
  const totalSpend = orders.reduce((s, o) => s + (o.subtotal || 0), 0)
  const latestOrder = orders[0]
  const pl = customer?.price_list_id || 'Standard'

  // Most purchased: flatten all order items and aggregate by product
  const productFreq: Record<string, { name: string; qty: number }> = {}
  orders.forEach(o => o.order_items?.forEach((i: any) => {
    if (!productFreq[i.product_id]) productFreq[i.product_id] = { name: i.product_name, qty: 0 }
    productFreq[i.product_id].qty += i.qty
  }))
  const topProducts = Object.entries(productFreq).sort((a, b) => b[1].qty - a[1].qty).slice(0, 4)

  // Recommended: products not in topProducts
  const topIds = new Set(topProducts.map(([id]) => id))
  const recommended = products.filter(p => !topIds.has(p.id)).slice(0, 4)

  async function reorder(o: any) {
    const { added } = await reorderToCart(createClient(), cart, o, pl)
    if (!added) alert('Produkterna i den här ordern finns tyvärr inte längre i sortimentet.')
  }

  return (
    <section id="min-portal" style={{ background: 'var(--shop-surface)', borderTop: '3px solid #C9971A', padding: '56px 24px 80px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 20 }}>
          <div>
            <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.15em' }}>Min portal</p>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'clamp(24px, 3vw, 36px)', fontWeight: 400, color: 'var(--shop-text)', lineHeight: 1.1 }}>
              Välkommen, {customer?.contact_name?.split(' ')[0] || authUser?.email?.split('@')[0] || 'kund'}
            </h2>
            <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--shop-text2)' }}>{customer?.company || authUser?.email}</p>
          </div>
          {customer && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {[
                { label: 'Prislista', value: customer.price_list_id || 'Standard', accent: true },
                { label: 'Din rabatt', value: disc > 0 ? `${Math.round(disc * 100)}%` : '—', accent: false },
                { label: 'Antal ordrar', value: String(orders.length), accent: false },
                { label: 'Totalt köpt', value: `${fmt(totalSpend)} kr`, accent: false },
              ].map(({ label, value, accent }) => (
                <div key={label} style={{ textAlign: 'center', padding: '12px 18px', background: 'var(--shop-surface)', borderRadius: 10, border: `1px solid ${accent ? 'rgba(201,151,26,.3)' : 'rgba(0,0,0,.07)'}`, boxShadow: 'none' }}>
                  <div style={{ fontSize: 10, color: 'var(--shop-text2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4 }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: accent ? '#C9971A' : '#111' }}>{value}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid var(--shop-line)', marginBottom: 32 }}>
          {(customer
            ? [['overview', 'Översikt'], ['orders', 'Mina ordrar'], ['account', 'Mitt konto']] as const
            : [['orders', 'Kom igång'], ['account', 'Mitt konto']] as const
          ).map(([key, label]) => (
            <button key={key} onClick={() => setPortalTab(key as any)}
              style={{ padding: '10px 22px', background: 'none', border: 'none', borderBottom: `2px solid ${portalTab === key ? '#C9971A' : 'transparent'}`, color: portalTab === key ? '#111' : '#888', fontSize: 14, fontWeight: portalTab === key ? 700 : 400, cursor: 'pointer', marginBottom: -2, transition: 'all .15s' }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW TAB ── */}
        {portalTab === 'overview' && customer && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>

            {/* Latest order */}
            <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 14, padding: 24, boxShadow: 'none' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 14 }}>Senaste order</div>
              {!ordersLoaded ? (
                <div style={{ height: 60, background: 'var(--shop-surface2)', borderRadius: 8, animation: 'pulse 1.5s ease infinite' }} />
              ) : latestOrder ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--shop-text)' }}>Order #{latestOrder.order_nr}</div>
                      <div style={{ fontSize: 12, color: 'var(--shop-text2)', marginTop: 2 }}>{latestOrder.created_at?.slice(0, 10)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: 16, color: '#E8B84B' }}>{fmt(latestOrder.subtotal)} kr</div>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: `${STATUS_COLOR[latestOrder.status] || '#999'}18`, color: STATUS_COLOR[latestOrder.status] || '#999' }}>
                        {STATUS_LABEL[latestOrder.status] || latestOrder.status}
                      </span>
                    </div>
                  </div>
                  {/* Status progress bar */}
                  {['pending','confirmed','packed','shipped','delivered'].includes(latestOrder.status) && (
                    <div style={{ margin: '12px 0 14px' }}>
                      <div style={{ display: 'flex', gap: 3 }}>
                        {['pending','confirmed','packed','shipped','delivered'].map((s, i, arr) => {
                          const idx = arr.indexOf(latestOrder.status)
                          const active = i <= idx
                          return <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: active ? '#C9971A' : '#E8E4DC', transition: 'background .3s' }} />
                        })}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                        {['Mottagen','Packad','Skickad','Levererad'].map(l => (
                          <span key={l} style={{ fontSize: 9, color: 'var(--shop-text2)', fontWeight: 600 }}>{l}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <OrderTracking order={latestOrder} />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {latestOrder.order_items?.slice(0, 3).map((item: any, i: number) => (
                      <span key={i} style={{ fontSize: 11, padding: '3px 8px', background: 'var(--shop-surface2)', borderRadius: 4, color: 'var(--shop-text2)' }}>{item.product_name} ×{item.qty}</span>
                    ))}
                    {(latestOrder.order_items?.length || 0) > 3 && <span style={{ fontSize: 11, color: 'var(--shop-text2)' }}>+{latestOrder.order_items.length - 3} till</span>}
                  </div>
                  <button onClick={() => reorder(latestOrder)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, background: '#E8B84B', color: '#111', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
                    <RefreshCw size={12} /> Beställ igen
                  </button>
                </>
              ) : (
                <div style={{ color: 'var(--shop-text2)', fontSize: 13, padding: '20px 0' }}>Inga ordrar ännu</div>
              )}
            </div>

            {/* Most purchased */}
            <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 14, padding: 24, boxShadow: 'none' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 14 }}>Mest köpta produkter</div>
              {topProducts.length === 0 ? (
                <div style={{ color: 'var(--shop-text2)', fontSize: 13, padding: '20px 0' }}>Inga köp registrerade ännu</div>
              ) : topProducts.map(([id, { name, qty }], i) => (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 10, borderBottom: i < topProducts.length - 1 ? '1px solid rgba(0,0,0,.05)' : 'none' }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: 'var(--shop-surface2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#E8B84B', flexShrink: 0 }}>{i + 1}</div>
                  <div style={{ flex: 1, fontSize: 13, fontWeight: 500, color: 'var(--shop-text)', lineHeight: 1.3 }}>{name}</div>
                  <div style={{ fontSize: 12, color: 'var(--shop-text2)', flexShrink: 0 }}>{qty} st köpt</div>
                </div>
              ))}
            </div>

            {/* Recommended products */}
            <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 14, padding: 24, boxShadow: 'none', gridColumn: 'span 2' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.1em' }}>Rekommenderade produkter</div>
                <Link href="/produkter" style={{ fontSize: 12, color: '#E8B84B', fontWeight: 600, textDecoration: 'none' }}>Se alla →</Link>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                {recommended.map(p => {
                  return (
                    <div key={p.id} style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 10, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      <Link href={`/produkter/${p.id}`} aria-label={p.name} style={{ height: 150, background: 'var(--shop-surface)', borderBottom: '1px solid var(--shop-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
                        {p.image_url
                          ? <img src={p.image_url} alt={p.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', mixBlendMode: 'multiply' }} />
                          : <Package size={40} color="#8A8A85" strokeWidth={1} />}
                      </Link>
                      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                      <Link href={`/produkter/${p.id}`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--shop-text)', lineHeight: 1.3, textDecoration: 'none' }}>{p.name}</Link>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto' }}>
                        <Price listPrice={p.list_price} size="sm" />
                        <button onClick={e => { popElement(e.currentTarget); cart.addItem({ id: p.id, name: p.name, brand: p.brand || '', list_price: p.list_price, image_url: p.image_url, unit: p.unit || '' }, pl) }}
                          style={{ width: '100%', padding: '8px 10px', borderRadius: 7, background: '#E8B84B', color: '#111', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          + Lägg i varukorg
                        </button>
                      </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Quick actions */}
            <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 14, padding: 24, boxShadow: 'none', gridColumn: 'span 2' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 14 }}>Snabbåtgärder</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/produkter" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 20px', borderRadius: 9, background: '#E8B84B', color: '#111', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                  <ShoppingBag size={15} /> Beställ produkter
                </Link>
                <button onClick={() => setPortalTab('orders')} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 20px', borderRadius: 9, background: 'var(--shop-surface2)', color: 'var(--shop-text)', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
                  <ClipboardList size={15} /> Alla mina ordrar
                </button>
                <button onClick={() => setPortalTab('account')} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 20px', borderRadius: 9, background: 'var(--shop-surface2)', color: 'var(--shop-text)', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
                  <User size={15} /> Mitt konto
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── ORDERS TAB ── */}
        {portalTab === 'orders' && (
          <div>
            {!ordersLoaded ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--shop-text2)' }}>Laddar ordrar…</div>
            ) : !customer ? (
              <div style={{ maxWidth: 520, margin: '0 auto', padding: '20px 0 40px' }}>
                <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 400, color: 'var(--shop-text)' }}>Skapa ditt kundkort</h3>
                <p style={{ margin: '0 0 24px', fontSize: 14, color: 'var(--shop-text2)', lineHeight: 1.6 }}>Fyll i dina uppgifter så är du redo att beställa direkt.</p>
                {[
                  { key: 'company',      label: 'Företagsnamn *', placeholder: 'AB Bilservice',  type: 'text' },
                  { key: 'contact_name', label: 'Ditt namn',      placeholder: 'Erik Lindgren',  type: 'text' },
                  { key: 'phone',        label: 'Telefon',         placeholder: '070-123 45 67', type: 'tel'  },
                  { key: 'city',         label: 'Stad',            placeholder: 'Stockholm',      type: 'text' },
                  { key: 'org_nr',       label: 'Org.nr',          placeholder: '556123-4567',   type: 'text' },
                ].map(({ key, label, placeholder, type }) => (
                  <div key={key} style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.08em' }}>{label}</label>
                    <input type={type} value={(regForm as any)[key]} onChange={e => setRegForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                      style={{ width: '100%', padding: '11px 14px', background: 'var(--shop-surface)', border: '1.5px solid var(--shop-line)', borderRadius: 8, color: 'var(--shop-text)', fontSize: 14, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
                  </div>
                ))}
                {regError && <p style={{ color: '#E05252', fontSize: 13, marginBottom: 12 }}>{regError}</p>}
                <button onClick={createCustomer} disabled={regSaving}
                  style={{ width: '100%', padding: '13px', borderRadius: 9, background: regSaving ? '#ccc' : '#111', color: '#fff', fontSize: 15, fontWeight: 700, border: 'none', cursor: regSaving ? 'default' : 'pointer' }}>
                  {regSaving ? 'Skapar konto…' : 'Skapa kundkort'}
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <ClipboardList size={48} strokeWidth={1} style={{ margin: '0 auto 16px', display: 'block', color: '#ddd' }} />
                <p style={{ fontSize: 15, color: 'var(--shop-text2)', margin: 0 }}>Inga ordrar ännu</p>
                <Link href="/produkter" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 16, padding: '10px 20px', borderRadius: 8, background: '#E8B84B', color: '#111', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                  <ShoppingBag size={14} /> Bläddra bland produkter
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {orders.map(o => (
                  <div key={o.id} style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 12, padding: '16px 20px', boxShadow: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--shop-text)' }}>Order #{o.order_nr}</div>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: `${STATUS_COLOR[o.status] || '#999'}18`, color: STATUS_COLOR[o.status] || '#999' }}>
                          {STATUS_LABEL[o.status] || o.status}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ fontSize: 12, color: 'var(--shop-text2)' }}>{o.created_at?.slice(0, 10)}</div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#E8B84B' }}>{fmt(o.subtotal)} kr</div>
                        <button onClick={() => reorder(o)} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 7, background: '#E8B84B', color: '#111', fontSize: 11, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
                          <RefreshCw size={11} /> Beställ igen
                        </button>
                      </div>
                    </div>
                    <OrderTracking order={o} />
                    {o.order_items?.length > 0 && (
                      <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {o.order_items.slice(0, 4).map((item: any, i: number) => (
                          <span key={i} style={{ fontSize: 11, padding: '3px 8px', background: 'var(--shop-surface2)', borderRadius: 4, color: 'var(--shop-text2)' }}>{item.product_name} ×{item.qty}</span>
                        ))}
                        {o.order_items.length > 4 && <span style={{ fontSize: 11, color: 'var(--shop-text2)', alignSelf: 'center' }}>+{o.order_items.length - 4} till</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── ACCOUNT TAB ── */}
        {portalTab === 'account' && (
          <div style={{ maxWidth: 540 }}>
            {customer && (
              <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 12, padding: 24, marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--shop-text)', marginBottom: 16 }}>Kontaktuppgifter</div>
                {[
                  { label: 'Namn', key: 'contact_name', placeholder: 'Ditt namn', type: 'text' },
                  { label: 'Telefon', key: 'phone', placeholder: '070-123 45 67', type: 'tel' },
                ].map(({ label, key, placeholder, type }) => (
                  <div key={key} style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.06em' }}>{label}</label>
                    <input type={type} value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                      style={{ width: '100%', padding: '10px 13px', background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 8, fontSize: 14, color: 'var(--shop-text)', outline: 'none', boxSizing: 'border-box' }} />
                  </div>
                ))}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.06em' }}>E-post</label>
                  <input value={authUser?.email || ''} disabled style={{ width: '100%', padding: '10px 13px', background: '#eee', border: '1px solid var(--shop-line)', borderRadius: 8, fontSize: 14, color: 'var(--shop-text2)', boxSizing: 'border-box' }} />
                </div>
                <button onClick={saveProfile} disabled={saving}
                  style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '11px 22px', borderRadius: 8, background: '#E8B84B', color: '#111', fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>
                  {saved ? <><Check size={14} /> Sparat!</> : saving ? 'Sparar…' : <><Save size={14} /> Spara</>}
                </button>
              </div>
            )}
            <div style={{ background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 12, padding: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--shop-text)', marginBottom: 16 }}>Byt lösenord</div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.06em' }}>Nytt lösenord</label>
                <input type="password" value={pwNew} onChange={e => setPwNew(e.target.value)} placeholder="Minst 6 tecken"
                  style={{ width: '100%', padding: '10px 13px', background: 'var(--shop-surface)', border: '1px solid var(--shop-line)', borderRadius: 8, fontSize: 14, color: 'var(--shop-text)', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              {pwMsg && <div style={{ fontSize: 12, padding: '8px 12px', borderRadius: 6, background: pwMsg.includes('Fel') ? '#fef2f2' : '#f0fdf4', color: pwMsg.includes('Fel') ? '#dc2626' : '#16a34a', marginBottom: 12 }}>{pwMsg}</div>}
              <button onClick={changePassword}
                style={{ padding: '11px 22px', borderRadius: 8, background: 'var(--shop-surface2)', color: 'var(--shop-text)', fontSize: 14, fontWeight: 600, border: '1px solid var(--shop-line)', cursor: 'pointer' }}>
                Uppdatera lösenord
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`@keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:.4 } }`}</style>
    </section>
  )
}

/* ════════════════════════════════════════════════════════
   MARKETING HOME – professional B2B webshop (v2)
════════════════════════════════════════════════════════ */


const GUIDES = [
  { title: 'Så tvättar du bilen på rätt sätt', desc: 'Steg-för-steg-guide för en säker och effektiv handtvätt.', img: 'https://proluxshine.com/wp-content/uploads/2025/11/a7ffd562-2bb4-4699-aaeb-ce4da03ba0ac.png' },
  { title: 'Polering – välj rätt pad och polermedel', desc: 'Så får du bästa resultatet utan att riskera lacken.', img: 'https://proluxshine.com/wp-content/uploads/2025/11/IMG_3023-removebg-preview.png' },
  { title: 'Interiörrengöring som gör skillnad', desc: 'Tips och produkter för ett rent och fräscht resultat.', img: 'https://proluxshine.com/wp-content/uploads/2025/11/80690ec5-0a73-4a38-aa98-1c6d03d6b8e7.png' },
  { title: 'Lackskydd – så håller det längre', desc: 'Allt du behöver veta om vax, sealant och keramiskt skydd.', img: 'https://proluxshine.com/wp-content/uploads/2025/11/df6ba40f-5d3d-4c32-8cfd-55f9c68de3e7.png' },
]

const BRAND_LOGOS = ['Virtus', 'Frescura', 'Virtus Pro', 'Frescura+', 'ProLux', 'Virtus Elite', 'Frescura Daily']

// The one product the start page puts in the spotlight: big image, story and price.
function FeaturedProduct({ p }: { p: any }) {
  const cart = usePublicCart()
  const [added, setAdded] = useState(false)
  const badge = p.badge ? PRODUCT_BADGE[p.badge] : undefined
  const href = `/produkter/${p.id}`
  function add(e: React.MouseEvent<HTMLButtonElement>) {
    popElement(e.currentTarget)
    flyToCart(e.currentTarget.closest('.spot')?.querySelector('.spot-img'))
    cart.addItem({ id: p.id, name: p.name, brand: p.brand || '', list_price: p.list_price, image_url: p.image_url ?? null, unit: p.unit || '' }, cart.priceList)
    setAdded(true); setTimeout(() => setAdded(false), 1400)
  }
  return (
    <article className="spot">
      <Link href={href} className="spot-stage" aria-label={p.name}>
        {p.image_url ? (
          <span className="spot-prod">
            {/* Blurred copy = glow in the liquid's colour; flipped copy = reflection in the floor. */}
            <img src={cutoutSrc(p.image_url)} alt="" aria-hidden="true" className="spot-glow" />
            <img src={cutoutSrc(p.image_url)} alt="" className="spot-img" />
            <img src={cutoutSrc(p.image_url)} alt="" aria-hidden="true" className="spot-mirror" />
          </span>
        ) : <Package size={96} color="#C8C2B8" strokeWidth={1} />}
        <span className="spot-flag">{badge?.label === 'Storsäljare' || !badge ? <SecText k="best" f="flag" /> : badge.label}</span>
      </Link>
      <div className="spot-body">
        <span className="pcard-brand">{brandLabel(p.brand)}</span>
        <Link href={href} className="spot-name">{p.name}</Link>
        {p.description && <p className="spot-desc">{String(p.description).slice(0, 180)}{String(p.description).length > 180 ? '…' : ''}</p>}
        <div className="spot-foot">
          <Price listPrice={p.list_price} size="md" showListPrice />
          {cart.canAdd
            ? <button type="button" onClick={add} className={`spot-btn${added ? ' is-added' : ''}`}>{added ? <><Check size={17} /> Tillagd</> : <><ShoppingCart size={17} /> Lägg i varukorgen</>}</button>
            : <Link href={href} className="spot-btn">Visa produkt <ArrowRight size={17} /></Link>}
        </div>
      </div>
    </article>
  )
}

function MarketingHome({ products, allImages, openLogin, authUser, customer, onProductCreated }: { products: any[]; allImages: string[]; openLogin: () => void; authUser?: any; customer?: any; onProductCreated?: (p: any) => void }) {
  const cart = usePublicCart()
  const [storyBrand, setStoryBrand] = useState<'frescura' | 'virtus'>('frescura')
  const priceList = customer?.price_list_id || 'Standard'
  const heroImg = products.find(p => p.image_url)?.image_url || null
  const siteHome = useSiteContent<SiteHomeContent>('home', DEFAULT_HOME)
  const editingSite = useIsEditingSite()
  // Keep each item's position in the saved list (`at`) for editing; empty
  // items are hidden from visitors but stay editable in edit mode.
  const trust = (siteHome.trust ?? DEFAULT_TRUST).map((t, at) => ({ ...t, at })).filter(t => editingSite || t.title.trim())
  const promo = siteHome.promo ?? DEFAULT_PROMO
  // Produktguiden shows a real routine: the best product with a picture from each step's category.
  const routine = ([['tvatt', 'Tvätta'], ['falg', 'Fälgar'], ['polish', 'Skydda']] as const).map(([cat, step]) => {
    const p = products.filter(x => x.category_id === cat && x.image_url).sort((x, y) => Number(y.badge === 'top') - Number(x.badge === 'top'))[0]
    return p ? { step, p } : null
  }).filter((r): r is { step: 'Tvätta' | 'Fälgar' | 'Skydda'; p: any } => !!r)
  const team = siteHome.team ?? DEFAULT_TEAM
  const faq = (siteHome.faq ?? DEFAULT_FAQ).map((f, at) => ({ ...f, at })).filter(f => editingSite || f.q.trim())
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const openFinder = useProductFinder()

  // Sections below the fold glide in as they scroll into view.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const els = Array.from(document.querySelectorAll<HTMLElement>('.home-sec, .prod-band-inner, .statement-inner, .brand-strip'))
      .filter(el => el.getBoundingClientRect().top > window.innerHeight * 0.9)
    const obs = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); obs.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
    els.forEach(el => { el.classList.add('rv'); obs.observe(el) })
    return () => obs.disconnect()
  }, [])
  const guides = useSiteContent<GuidesContent>('guides', DEFAULT_GUIDES).items.slice(0, 3)
  // Newest first (products marked "Ny" lead), and best sellers (marked "Storsäljare" first).
  const newest = [...products].sort((a, b) => Number(b.badge === 'new') - Number(a.badge === 'new') || String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 12)
  const bestsellers = [...products].sort((a, b) => Number(b.badge === 'top') - Number(a.badge === 'top') || (a.sort_order ?? 0) - (b.sort_order ?? 0)).slice(0, 12)

  // The start page's sections; PageBuilder puts them in the saved order and
  // lets an admin move, hide and add sections in Redigera sida.
  const blocks: Record<string, React.ReactNode> = {
    usp: (
      <>
          {/* ── USP ROW ── */}
          <section className="usp-band">
            <div className="usp-grid" style={{ gridTemplateColumns: `repeat(${Math.max(trust.length, 1)}, minmax(0, 1fr))` }}>
              {trust.map(({ icon, title, sub, at }) => { const Icon = featureIcon(icon); return (
                <div key={at} className="usp">
                  <span className="usp-icon"><Icon size={21} color="#E8B84B" strokeWidth={1.6} /></span>
                  <div>
                    <div className="usp-title"><EditableText doc="home" path={`trust.${at}.title`} value={title} /></div>
                    {(sub || editingSite) && <div className="usp-sub"><EditableText doc="home" path={`trust.${at}.sub`} value={sub} /></div>}
                  </div>
                  <ListRemove path="trust" list={siteHome.trust ?? DEFAULT_TRUST} index={at} />
                </div>
              ) })}
              <ListAdd path="trust" list={siteHome.trust ?? DEFAULT_TRUST} item={{ icon: 'star', title: 'Ny fördel', sub: 'Kort text' }} label="Lägg till" />
            </div>
          </section>
      </>
    ),
    best: (
      <>
          {/* ── PRODUCTS IN FOCUS: light band right under the hero ── */}
          {bestsellers.length > 0 && (
            <section className="prod-band tone-light">
              <div className="prod-band-inner">
                <div className="sec-head">
                  <div><p className="eyebrow"><SecText k="best" f="eyebrow" /></p><h2 className="sec-title"><SecText k="best" f="title" /></h2></div>
                  <Link href="/produkter" className="sec-link"><SecText k="best" f="cta" /></Link>
                </div>
                <div className="spot-grid">
                  <FeaturedProduct p={bestsellers[0]} />
                  <div className="spot-side">
                    {bestsellers.slice(1, 5).map(p => <ProductCard key={p.id} p={p} />)}
                  </div>
                </div>
                {bestsellers.length > 5 && (
                  <div className="pcard-grid" style={{ marginTop: 20 }}>
                    {bestsellers.slice(5, 9).map(p => <ProductCard key={p.id} p={p} />)}
                  </div>
                )}
              </div>
            </section>
          )}
      </>
    ),
    brands: (
      <>
          {/* ── BRANDS ── */}
          <section className="brand-strip">
            <span className="brand-strip-label"><SecText k="brands" f="left" /></span>
            <Image src="/brands/frescura.svg" alt="Frescura" width={220} height={20} style={{ height: 20, width: 'auto' }} />
            <span className="brand-strip-dot" />
            <Image src="/brands/virtus.svg" alt="Virtus" width={44} height={46} style={{ height: 44, width: 'auto' }} />
            <span className="brand-strip-label"><SecText k="brands" f="right" /></span>
          </section>
      </>
    ),
    marquee: (
      <>
          {/* ── MARQUEE ── */}
          <div className="marquee" aria-hidden>
            <div className="marquee-track">
              {Array.from({ length: 2 }).map((_, k) => (
                <span key={k}>
                  <span><Image src="/brands/frescura.svg" alt="" width={260} height={24} className="marquee-logo" style={{ height: 'clamp(20px, 2.6vw, 34px)', width: 'auto' }} /><i>✦</i></span>
                  <span><b><SecText k="marquee" f="w1" /></b><i>✦</i></span>
                  <span><Image src="/brands/virtus.svg" alt="" width={60} height={62} className="marquee-logo" style={{ height: 'clamp(40px, 5vw, 64px)', width: 'auto' }} /><i>✦</i></span>
                  <span><b><SecText k="marquee" f="w2" /></b><i>✦</i></span>
                  <span><b><SecText k="marquee" f="w3" /></b><i>✦</i></span>
                  <span><b><SecText k="marquee" f="w4" /></b><i>✦</i></span>
                </span>
              ))}
            </div>
          </div>
      </>
    ),
    steps: (
      <>
          {/* ── CATEGORIES: from dirty to showroom ── */}
          <section className="home-sec">
            <div className="sec-head sec-head-split">
              <div><p className="eyebrow"><SecText k="steps" f="eyebrow" /></p><h2 className="sec-title sec-title-xl" style={{ whiteSpace: 'pre-line' }}><SecText k="steps" f="title" multiline /> <span className="gold-text"><SecText k="steps" f="gold" /></span></h2></div>
              <p className="sec-lead"><SecText k="steps" f="lead" multiline /></p>
            </div>
            <div className="cat-row">
              {siteHome.categories.map((cat, i) => (
                <Link key={i} href={`/produkter?kat=${encodeURIComponent(cat.name)}`} className="cat-tile">
                  <img src={cat.img} alt="" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '118%', objectFit: 'cover', objectPosition: 'top' }} />
                  <span className="cat-shade" />
                  <span className="cat-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="cat-name"><EditableText doc="home" path={`categories.${i}.name`} value={cat.name} /> <ArrowRight size={18} /></span>
                  <EditableImage doc="home" path={`categories.${i}.img`} bucket="category-images" />
                  <ListRemove path="categories" list={siteHome.categories} index={i} />
                </Link>
              ))}
              <ListAdd path="categories" list={siteHome.categories} item={{ name: 'Ny kategori', img: STOCK.spongeFoam }} label="Lägg till kategori" />
            </div>
          </section>
      </>
    ),
    finder: (
      <>
          {/* ── PRODUKTGUIDEN – two questions to a finished routine ── */}
          <section className="home-sec">
            <div className="finder">
              <div className="finder-text">
                <p className="eyebrow"><SecText k="finder" f="eyebrow" /></p>
                <h2 className="sec-title"><SecText k="finder" f="title" /></h2>
                <p className="sec-lead" style={{ marginTop: 18 }}><SecText k="finder" f="lead" multiline /></p>
                <button type="button" onClick={openFinder} className="btn-gold finder-btn"><SecText k="finder" f="cta" /> <ArrowRight size={17} /></button>
              </div>
              {/* A real routine from the range: one product per step, standing on the floor. */}
              {routine.length > 0 && (
                <div className="finder-art">
                  {routine.map((r, i) => (
                    <Link key={r.p.id} href={`/produkter/${r.p.id}`} className="finder-step">
                      <span className="finder-can"><img src={cutoutSrc(r.p.image_url)} alt="" loading="lazy" /></span>
                      <span className="finder-no">{i + 1}</span>
                      <span className="finder-what">{r.step}</span>
                      <span className="finder-name">{r.p.name}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
      </>
    ),
    // Only when there is a campaign product to show (always while editing, so it can be prepared).
    promo: !(editingSite || products.some(p => p.badge === 'sale')) ? null : (
      <>
          {/* ── CAMPAIGN BANNER ── */}
          <section className="home-sec">
            <div className="promo">
              <div className="promo-img">
                {promo.image_url
                  ? <img src={promo.image_url} alt="" />
                  : <div className="promo-graphic"><Image src="/brands/virtus.svg" alt="" width={120} height={124} style={{ height: '46%', width: 'auto', opacity: .9 }} /></div>}
                <span className="promo-tape">{promo.label} · {promo.label} · {promo.label} · {promo.label} · {promo.label}</span>
                <EditableImage doc="home" path="promo.image_url" bucket="hero-images" />
              </div>
              <div className="promo-text">
                <p className="hero-label"><EditableText doc="home" path="promo.label" value={promo.label} /></p>
                <h2 className="sec-title"><EditableText doc="home" path="promo.heading" value={promo.heading} /></h2>
                <p className="sec-lead" style={{ margin: '16px 0 26px' }}><EditableText doc="home" path="promo.sub" value={promo.sub} multiline /></p>
                <Link href={promo.ctaHref || '/produkter?kampanj=1'} className="btn-white"><EditableText doc="home" path="promo.ctaLabel" value={promo.ctaLabel} /> <ArrowRight size={17} /></Link>
              </div>
            </div>
          </section>
      </>
    ),
    newest: (
      <>
          {/* ── NEWEST PRODUCTS ── */}
          {(newest.length > 0 || editingSite) && (
            <section className="home-sec">
              <div className="sec-head">
                <div><p className="eyebrow"><SecText k="newest" f="eyebrow" /></p><h2 className="sec-title"><SecText k="newest" f="title" /></h2></div>
                <Link href="/produkter" className="sec-link"><SecText k="newest" f="cta" /></Link>
              </div>
              <div className="pcard-row">
                {newest.map(p => <ProductCard key={p.id} p={p} />)}
                <AddProductCard minHeight={300} onCreated={p => onProductCreated?.(p)} />
              </div>
            </section>
          )}
      </>
    ),
    statement: (
      <>
          {/* ── STATEMENT ── */}
          <section className="statement">
            <img src={STOCK.pressureWash} alt="" loading="lazy" />
            <div className="statement-inner">
              <p className="eyebrow"><SecText k="statement" f="eyebrow" /></p>
              <h2 className="statement-title"><SecText k="statement" f="title" /> <span className="gold-text"><SecText k="statement" f="gold" /></span></h2>
              <p className="statement-sub"><SecText k="statement" f="lead" multiline /></p>
              <Link href="/produkter" className="btn-white"><SecText k="statement" f="cta" /> <ArrowRight size={17} /></Link>
            </div>
          </section>
      </>
    ),
    story: (
      <>
          {/* ── BRAND STORY + WHY ── */}
          <section className="home-sec">
            <div className="story">
              <div className="story-img">
                <img src={STOCK.polishBlack} alt="" loading="lazy" />
                <div className="story-badge">
                  {storyBrand === 'virtus'
                    ? <Image key="virtus" src="/brands/virtus.svg" alt="Virtus" width={80} height={83} style={{ width: 'auto', height: 64 }} />
                    : <Image key="frescura" src="/brands/frescura.svg" alt="Frescura" width={220} height={20} style={{ width: 180, height: 'auto' }} />}
                  <span><SecText k="story" f={storyBrand} /></span>
                </div>
              </div>
              <div className="story-text">
                <p className="eyebrow"><EditableText doc="home" path={'brandStory.eyebrow'} value={siteHome.brandStory.eyebrow} /></p>
                <h2 className="sec-title"><EditableText doc="home" path={'brandStory.heading'} value={siteHome.brandStory.heading} /></h2>
                {siteHome.brandStory.paragraphs.map((p, i) => (
                  <p key={i} className="sec-lead story-p"><EditableText doc="home" path={`brandStory.paragraphs.${i}`} value={p} multiline /></p>
                ))}
                <div className="story-tabs">
                  {([['brand1', siteHome.brandStory.brand1], ['brand2', siteHome.brandStory.brand2]] as const).map(([key, label]) => {
                    const brand = /virtus/i.test(label) ? 'virtus' : 'frescura'
                    const on = storyBrand === brand
                    return (
                      <div key={key} role="button" tabIndex={0} aria-pressed={on} onClick={() => setStoryBrand(brand)} onKeyDown={e => { if (e.key === 'Enter') setStoryBrand(brand) }} className={`story-tab${on ? ' is-on' : ''}`}>
                        <EditableText doc="home" path={`brandStory.${key}`} value={label} />
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
            <div className="why">
              <h3 className="why-title"><EditableText doc="home" path={'why.heading'} value={siteHome.why.heading} /></h3>
              <div className="why-grid">
                {siteHome.why.features.map((f, i) => { const Icon = featureIcon(f.icon); return (
                  <Reveal key={i} delay={i * 80}><div className="why-item">
                    <Icon size={24} color="#E8B84B" strokeWidth={1.6} />
                    <div className="why-item-title"><EditableText doc="home" path={`why.features.${i}.title`} value={f.title} /></div>
                    <div className="why-item-desc"><EditableText doc="home" path={`why.features.${i}.desc`} value={f.desc} multiline /></div>
                  </div></Reveal>
                ) })}
              </div>
            </div>
          </section>
      </>
    ),
    guides: (
      <>
          {/* ── GUIDES ── */}
          {guides.length > 0 && (
            <section className="home-sec">
              <div className="sec-head">
                <div><p className="eyebrow"><SecText k="guides" f="eyebrow" /></p><h2 className="sec-title"><SecText k="guides" f="title" /></h2></div>
                <Link href="/guider" className="sec-link"><SecText k="guides" f="cta" /></Link>
              </div>
              <div className="guide-row">
                {guides.map((g, i) => { const Icon = featureIcon(g.emoji); const color = TAG_COLORS[g.tag] || TAG_COLORS.Tips; return (
                  <Link key={g.id} href="/guider" className="guide-card">
                    <div className="guide-img" style={{ background: `radial-gradient(90% 90% at 70% 30%, ${color}40 0%, var(--shop-surface) 70%)` }}>
                      {(g.image_url || guideStockImage(g.category)) ? <img src={g.image_url || guideStockImage(g.category)} alt="" loading="lazy" /> : <Icon size={64} color={color} strokeWidth={1.2} />}
                      <span className="guide-tag" style={{ background: color }}>{g.tag}</span>
                      <EditableImage doc="guides" path={`items.${i}.image_url`} bucket="category-images" />
                    </div>
                    <div className="guide-body">
                      <div className="guide-meta"><EditableText doc="guides" path={`items.${i}.category`} value={g.category} /> · <EditableText doc="guides" path={`items.${i}.readTime`} value={g.readTime} /> läsning</div>
                      <h3 className="guide-title"><EditableText doc="guides" path={`items.${i}.title`} value={g.title} /></h3>
                      <p className="guide-desc"><EditableText doc="guides" path={`items.${i}.desc`} value={g.desc} multiline /></p>
                    </div>
                  </Link>
                ) })}
              </div>
            </section>
          )}
      </>
    ),
    team: (
      <>
          {/* ── TEAM ── */}
          <section className="home-sec">
            <div className="sec-head sec-head-split">
              <div><p className="eyebrow"><SecText k="team" f="eyebrow" /></p><h2 className="sec-title"><EditableText doc="home" path="team.heading" value={team.heading} /></h2></div>
              <p className="sec-lead"><EditableText doc="home" path="team.sub" value={team.sub} multiline /></p>
            </div>
            <div className="team-row">
              {team.people.map((p, i) => (
                <div key={i} className="team-card">
                  <div className="team-img">
                    {p.image_url ? <img src={p.image_url} alt={p.name} /> : <span className="team-initial">{(p.name || '?')[0]}</span>}
                    <EditableImage doc="home" path={`team.people.${i}.image_url`} bucket="om-oss-images" />
                  </div>
                  <div className="team-name"><EditableText doc="home" path={`team.people.${i}.name`} value={p.name} /></div>
                  <div className="team-role"><EditableText doc="home" path={`team.people.${i}.role`} value={p.role} /> · <EditableText doc="home" path={`team.people.${i}.area`} value={p.area} /></div>
                  <ListRemove path="team.people" list={team.people} index={i} />
                </div>
              ))}
              <ListAdd path="team.people" list={team.people} item={{ name: 'Namn', role: 'Säljare', area: 'Område', image_url: '' }} label="Lägg till säljare" />
              <a href="/om-oss#kontakta-oss" className="team-card team-contact">
                <span className="team-contact-title"><SecText k="team" f="title" /></span>
                <span className="team-contact-sub"><SecText k="team" f="lead" multiline /></span>
                <span className="sec-link" style={{ marginTop: 'auto' }}><SecText k="team" f="cta" /></span>
              </a>
            </div>
          </section>
      </>
    ),
    faq: (
      <>
          {/* ── FAQ – answers before the first order (also FAQPage data for search/AI) ── */}
          {faq.length > 0 && (
            <section className="home-sec">
              <div className="faq">
                <div>
                  <p className="eyebrow"><SecText k="faq" f="eyebrow" /></p>
                  <h2 className="sec-title"><SecText k="faq" f="title" /></h2>
                  <p className="sec-lead" style={{ marginTop: 18 }}><SecText k="faq" f="lead" multiline /></p>
                  <Link href="/om-oss#kontakta-oss" className="btn-white" style={{ marginTop: 26 }}><SecText k="faq" f="cta" /> <ArrowRight size={17} /></Link>
                </div>
                <div className="faq-list">
                  {faq.map(({ q, a, at }) => {
                    const open = openFaq === at || editingSite
                    return (
                      <div key={at} className={`faq-item${open ? ' is-open' : ''}`}>
                        <button type="button" className="faq-q" aria-expanded={open} onClick={() => setOpenFaq(open ? null : at)}>
                          <EditableText doc="home" path={`faq.${at}.q`} value={q} />
                          <span className="faq-icon" aria-hidden>+</span>
                        </button>
                        <div className="faq-a" hidden={!open}><EditableText doc="home" path={`faq.${at}.a`} value={a} multiline /></div>
                        <ListRemove path="faq" list={siteHome.faq ?? DEFAULT_FAQ} index={at} />
                      </div>
                    )
                  })}
                  <ListAdd path="faq" list={siteHome.faq ?? DEFAULT_FAQ} item={{ q: 'Ny fråga?', a: 'Skriv svaret här.' }} label="Lägg till fråga" />
                </div>
              </div>
            </section>
          )}
      </>
    ),
  }

  return (
    <>
      {/* ── HERO – image slider ── */}
      <HeroSlider openLogin={openLogin} loggedIn={!!authUser} heroImages={siteHome.hero.map(h => h.image_url)} heroText={siteHome.hero} paused={editingSite} allProducts={products} featured={[...products].sort((a, b) => Number(b.badge === 'top') - Number(a.badge === 'top') || (a.sort_order ?? 0) - (b.sort_order ?? 0)).slice(0, 3)} />

      <PageBuilder blocks={blocks} labels={SECTION_LABELS} products={products} />

      <div aria-hidden style={{ height: 'clamp(64px, 8vw, 104px)' }} />

      {/* ── CUSTOMER PORTAL SECTION (logged in only) ── */}
      {authUser && userRole(authUser) === 'portal' && (
        <CustomerPortalSection customer={customer} authUser={authUser} openLogin={openLogin} />
      )}

      <style>{`
        @keyframes fadeUp  { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:none} }
        @keyframes slideIn { from{opacity:0;transform:scale(1.04)} to{opacity:1;transform:scale(1)} }
        @keyframes pulse   { 0%,100%{opacity:1} 50%{opacity:.4} }
        .eyebrow { margin: 0 0 12px; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #E8B84B; }
        .gold-text { background: linear-gradient(100deg, #F7D98B 0%, #E8B84B 45%, #B8862A 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
        .hero-kb { animation: kenburns 9s ease-out forwards; transform-origin: 70% 50%; }
        @keyframes kenburns { from { transform: scale(1.12); } to { transform: scale(1); } }
        .hero-stats { display: flex; gap: clamp(20px, 4vw, 48px); margin-top: 40px; padding-top: 22px; border-top: 1px solid rgba(255,255,255,.14); max-width: 560px; }
        .hero-stats strong { display: block; font-size: clamp(22px, 2.4vw, 30px); font-weight: 900; letter-spacing: -.02em; color: #fff; }
        .hero-stats span { font-size: 12.5px; color: rgba(237,237,234,.7); }
        .marquee { overflow: hidden; border-bottom: 1px solid rgba(255,255,255,.07); background: var(--shop-deep); padding: 18px 0; }
        .marquee-track { display: flex; width: max-content; animation: marquee 70s linear infinite; }
        .marquee-track > span { display: flex; }
        .marquee b { font-size: clamp(15px, 1.5vw, 19px); font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: rgba(237,237,234,.62); white-space: nowrap; padding: 0 22px; }
        .marquee b:nth-of-type(odd) { }
        .marquee-track > span > span { display: flex; align-items: center; }
        .marquee-logo { display: block; margin: 0 26px; }
        .marquee img[src*="frescura"] { height: 17px !important; }
        .marquee img[src*="virtus"] { height: 34px !important; }
        .marquee i { width: 1px; height: 18px; background: rgba(237,237,234,.22); font-size: 0; align-self: center; }
        @keyframes marquee { to { transform: translateX(-50%); } }
        .cat-num { position: absolute; top: 16px; left: 18px; font-size: 13px; font-weight: 800; letter-spacing: .1em; color: #E8B84B; background: rgba(0,0,0,.45); padding: 4px 9px; border-radius: 999px; backdrop-filter: blur(6px); }
        .cat-tile::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: #E8B84B; transform: scaleX(0); transform-origin: left; transition: transform .35s ease; }
        .cat-tile:hover::after { transform: scaleX(1); }
        .statement { position: relative; margin-top: 104px; min-height: clamp(420px, 60vh, 620px); display: flex; align-items: center; overflow: hidden; }
        .statement > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .statement::before { content: ''; position: absolute; inset: 0; z-index: 1; background: linear-gradient(90deg, rgba(9,9,11,.92) 0%, rgba(9,9,11,.6) 50%, rgba(9,9,11,.25) 100%); }
        .statement-inner { position: relative; z-index: 2; max-width: 1320px; width: 100%; margin: 0 auto; padding: 0 24px; }
        .statement-title { margin: 0 0 18px; font-size: clamp(48px, 8vw, 124px); font-weight: 900; letter-spacing: -.045em; line-height: .92; color: #fff; }
        .statement-sub { margin: 0 0 30px; max-width: 520px; font-size: clamp(16px, 1.5vw, 19px); line-height: 1.6; color: rgba(237,237,234,.85); }
        .pcard-row { mask-image: linear-gradient(90deg, #000 92%, transparent); -webkit-mask-image: linear-gradient(90deg, #000 92%, transparent); }
        @media (max-width: 860px) {
          .hero-stats { margin-top: 28px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
          .hero-stats strong { font-size: 19px; white-space: nowrap; }
          .hero-stats span { display: block; font-size: 11.5px; line-height: 1.35; overflow-wrap: anywhere; hyphens: auto; }
            .statement { margin-top: 60px; }
          .pcard-row { mask-image: none; -webkit-mask-image: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-kb, .marquee-track { animation: none !important; }
        }
        .hero-offer { display: inline-flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 22px; padding: 6px 8px 6px 6px; border-radius: 999px; background: rgba(9,9,11,.55); border: 1px solid rgba(232,184,75,.45); color: #EDEDEA; font-size: 14px; font-weight: 500; cursor: pointer; font-family: inherit; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); text-align: left; }
        .hero-offer:hover { border-color: #E8B84B; }
        .hero-offer-tag { padding: 4px 10px; border-radius: 999px; background: #E8B84B; color: #111; font-size: 12px; font-weight: 800; }
        .hero-offer-cta { display: inline-flex; align-items: center; gap: 4px; color: #E8B84B; font-weight: 700; }
        .hero { position: relative; min-height: clamp(620px, 92vh, 940px); display: flex; overflow: hidden; background: var(--shop-bg); }
        .hero-inner { position: relative; z-index: 3; display: flex; align-items: center; width: 100%; max-width: 1320px; margin: 0 auto; padding: 140px 24px 104px; box-sizing: border-box; }
        .hero-label { margin: 0 0 14px; font-size: 13px; font-weight: 700; color: #E8B84B; text-transform: uppercase; letter-spacing: .2em; }
        .hero-title { margin: 0 0 18px; font-family: var(--shop-heading); font-size: clamp(42px, 6.4vw, 100px); font-weight: 900; line-height: .95; letter-spacing: -.035em; color: #fff; white-space: pre-line; }
        .hero-sub { margin: 0 0 32px; max-width: 560px; font-size: clamp(16px, 1.6vw, 20px); line-height: 1.55; color: rgba(237,237,234,.88); }
        .hero-dots { position: absolute; bottom: 32px; right: 32px; z-index: 4; display: flex; gap: 8px; }
        .hero-edit { position: absolute; z-index: 6; left: 50%; top: 128px; transform: translateX(-50%); display: flex; align-items: center; gap: 14px; flex-wrap: wrap; justify-content: center; padding: 10px 14px; border-radius: 12px; background: rgba(20,21,25,.92); border: 1px solid rgba(232,184,75,.5); color: #F4F1EA; font-size: 13px; font-weight: 600; }
        .hero-edit-tabs { display: inline-flex; gap: 6px; }
        .hero-edit button { min-height: 40px; padding: 0 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,.22); background: none; color: #F4F1EA; font: inherit; cursor: pointer; }
        .hero-edit button.is-on { background: #E8B84B; border-color: #E8B84B; color: #16171B; }
        .hero-edit label { display: inline-flex; align-items: center; gap: 8px; }
        .hero-edit select { min-height: 40px; max-width: 260px; padding: 0 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,.22); background: #2A2D34; color: #F4F1EA; font: inherit; }
        .btn-gold { display: inline-flex; align-items: center; gap: 10px; padding: 16px 26px; border-radius: 8px; background: #E8B84B; color: #16171B; font-size: 16px; font-weight: 800; text-decoration: none; box-shadow: 0 10px 28px rgba(232,184,75,.28); transition: transform .2s ease, box-shadow .2s ease, filter .2s ease; }
        .btn-gold:hover { filter: brightness(1.07); transform: translateY(-2px); box-shadow: 0 14px 34px rgba(232,184,75,.4); }
        /* The hero's product: a best seller on the right, glowing in its liquid's colour. Desktop only. */
        .hero-prod { display: none; }
        @media (min-width: 1100px) {
          .hero-inner { justify-content: space-between; gap: 40px; }
          .hero-prod { display: flex; flex-direction: column; align-items: center; gap: 6px; flex: 0 0 clamp(300px, 27vw, 400px); margin-right: 3%; text-decoration: none; }
          .hero-prod-can { position: relative; display: block; width: 100%; isolation: isolate; transform: perspective(1100px) translate3d(var(--px, 0px), var(--py, 0px), 0) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform .5s cubic-bezier(.2,.7,.2,1); }
          .hero-prod-float { position: relative; display: block; }
          .hero-prod-shine { position: absolute; inset: 0; pointer-events: none; -webkit-mask-size: contain; mask-size: contain; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-position: center; mask-position: center;
            background: linear-gradient(108deg, rgba(255,255,255,0) 42%, rgba(255,255,255,.5) 50%, rgba(255,255,255,0) 58%) no-repeat; background-size: 260% 100%; background-position: 130% 0; mix-blend-mode: soft-light; opacity: 0; }
          .hero-prod-img { position: relative; display: block; width: 100%; max-height: 52vh; object-fit: contain; filter: drop-shadow(0 30px 34px rgba(0,0,0,.6)); }
          .hero-prod-glow { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: blur(70px) saturate(2.2) brightness(1.2); opacity: .75; transform: scale(1.45); }
          .hero-prod-mirror { position: absolute; z-index: -1; left: 0; top: 100%; width: 100%; max-height: 52vh; object-fit: contain; margin-top: -3%; pointer-events: none; transform: scaleY(-1); opacity: .3; filter: blur(1.5px);
            -webkit-mask-image: linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0) 34%); mask-image: linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0) 34%); }
          /* Clean scene: the photo is only a faint texture behind the text; the right half is a dark showroom with a floor. */
          /* See-through, so the page's faceted pattern carries on behind the scene. */
          .hero--prod { background: transparent; }
          /* The slide's photo stays in view behind the text and fades out into the scene on the right. */
          .hero--prod .hero-layer { opacity: .62; filter: grayscale(.15); -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 40%, rgba(0,0,0,0) 68%); mask-image: linear-gradient(90deg, #000 0%, #000 40%, rgba(0,0,0,0) 68%); }
          .hero-stage { position: absolute; z-index: 2; top: 0; bottom: 0; right: 0; width: 62%; pointer-events: none;
            background: radial-gradient(46% 42% at 64% 42%, rgba(255,255,255,.1) 0%, rgba(255,255,255,0) 100%), linear-gradient(180deg, rgba(21,23,27,0) 0%, rgba(21,23,27,0) 71%, #24272D 71.2%, #17191D 100%);
            -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 42%); mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 42%); }
          .hero-prod:hover .hero-prod-img { filter: drop-shadow(0 30px 34px rgba(0,0,0,.6)) brightness(1.05); }
          .hero-prod-tag { display: inline-flex; align-items: center; gap: 16px; margin-top: 64px; padding: 10px 10px 10px 18px; border-radius: 999px; background: rgba(20,21,25,.72); border: 1px solid rgba(232,184,75,.4); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); color: #fff; transition: border-color .25s ease; }
          .hero-prod-tag small { display: block; font-size: 10.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #E8B84B; }
          .hero-prod-tag b { display: block; font-size: 14.5px; font-weight: 700; max-width: 240px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .hero-prod-tag i { display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 50%; background: #E8B84B; color: #16171B; flex-shrink: 0; transition: transform .25s ease; }
          .hero-prod:hover .hero-prod-tag { border-color: #E8B84B; }
          .hero-prod:hover .hero-prod-tag i { transform: translateX(3px); }
        }
        @media (min-width: 1100px) and (prefers-reduced-motion: no-preference) {
          .hero-prod-glow { animation: spotGlow 7s ease-in-out infinite; }
          .hero-prod-float { animation: heroFloat 7s ease-in-out infinite; }
          .hero-prod-shine { opacity: 1; animation: heroShine 7s cubic-bezier(.4,0,.2,1) 1.2s infinite; }
          .hero-prod:not(.is-ready) { visibility: hidden; }
          .hero-prod.is-ready .hero-prod-can { animation: heroCanIn 1.1s cubic-bezier(.2,.7,.2,1) backwards; }
          .hero-prod.is-ready .hero-prod-tag { animation: fadeUp .7s ease .45s backwards; }
          @keyframes heroFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
          @keyframes heroShine { 0% { background-position: 130% 0; } 38%, 100% { background-position: -30% 0; } }
          @keyframes heroCanIn { from { opacity: 0; transform: perspective(1100px) translate3d(0, 34px, 0) scale(.94); } }
        }
        .btn-white { display: inline-flex; align-items: center; gap: 10px; padding: 16px 24px; border-radius: 8px; background: #fff; color: #111; font-size: 16px; font-weight: 700; text-decoration: none; }
        .btn-white:hover { background: #E8B84B; }
        .btn-ghost { display: inline-flex; align-items: center; gap: 10px; padding: 16px 24px; border-radius: 4px; border: 1px solid rgba(255,255,255,.35); color: #fff; font-size: 16px; font-weight: 600; text-decoration: none; }
        .btn-ghost:hover { border-color: #fff; }
        .usp-band { background: #FBFAF7; border-bottom: 1px solid rgba(22,23,27,.07); }
        .usp-grid { max-width: 1320px; margin: 0 auto; padding: 0 24px; display: grid; }
        .usp { display: flex; align-items: center; gap: 14px; padding: 24px 12px; }
        .usp-icon { width: 48px; height: 48px; border-radius: 50%; background: radial-gradient(120% 120% at 30% 18%, #3A3D45 0%, #1B1D22 62%);
          box-shadow: inset 0 0 0 1px rgba(232,184,75,.6), inset 0 1px 0 rgba(255,255,255,.14), 0 8px 16px rgba(30,32,37,.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        @media (min-width: 1001px) { .usp + .usp { border-left: 1px solid rgba(22,23,27,.08); padding-left: 28px; } }
        .usp-title { font-size: 14.5px; font-weight: 700; color: #16171B; }
        .usp-sub { font-size: 13px; color: #5E6168; margin-top: 2px; }
        .home-sec { max-width: 1320px; margin: 0 auto; padding: 104px 24px 0; }
        .prod-band { position: relative; isolation: isolate; overflow: hidden; background: var(--shop-bg); padding: 76px 0 84px; }
        /* The same faceted pattern as behind the dark pages, in the light band's own tones. */
        .prod-band::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900' preserveAspectRatio='xMidYMid slice'%3E%3Cpolygon points='0,0 320,0 180,200' fill='rgb%28232,184,75%29' fill-opacity='.16'/%3E%3Cpolygon points='320,0 600,0 500,180 180,200' fill='rgb%28232,184,75%29' fill-opacity='.08'/%3E%3Cpolygon points='600,0 900,0 820,220 500,180' fill='rgb%2830,32,37%29' fill-opacity='.035'/%3E%3Cpolygon points='900,0 1200,0 1100,160 820,220' fill='rgb%28232,184,75%29' fill-opacity='.07'/%3E%3Cpolygon points='1200,0 1440,0 1440,200 1100,160' fill='rgb%2830,32,37%29' fill-opacity='.05'/%3E%3Cpolygon points='180,200 500,180 420,420 80,400' fill='white' fill-opacity='.6'/%3E%3Cpolygon points='820,220 1100,160 1120,400 780,460' fill='white' fill-opacity='.5'/%3E%3Cpolygon points='420,420 780,460 740,680 380,660' fill='rgb%2830,32,37%29' fill-opacity='.03'/%3E%3Cpolygon points='380,660 740,680 720,900 300,900' fill='white' fill-opacity='.55'/%3E%3Cpolygon points='1120,400 1440,340 1440,900 980,900' fill='rgb%28232,184,75%29' fill-opacity='.07'/%3E%3Cpolygon points='0,400 80,400 300,900 0,900' fill='rgb%2830,32,37%29' fill-opacity='.04'/%3E%3C/svg%3E") center / cover no-repeat; }
        .prod-band-inner { max-width: 1320px; margin: 0 auto; padding: 0 24px; }
        .spot-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 20px; align-items: stretch; }
        .spot-side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
        /* The spotlight is a dark showroom on the light band: the can glows in its liquid's colour and mirrors in the floor. */
        .spot { --shop-surface: #1B1D22; --shop-surface2: #2A2D34; --shop-line: rgba(255,255,255,.1); --shop-text: #F4F1EA; --shop-text2: #A9ADB6;
          display: flex; flex-direction: column; background: var(--shop-surface); color: var(--shop-text); border: 1px solid rgba(232,184,75,.28); border-radius: 14px; overflow: hidden; box-shadow: 0 24px 60px rgba(30,32,37,.28); }
        .spot-stage { position: relative; flex: 1; min-height: 420px; display: flex; align-items: center; justify-content: center; overflow: hidden; isolation: isolate; padding: 40px 0 84px;
          background: radial-gradient(60% 50% at 50% 38%, rgba(255,255,255,.09) 0%, rgba(255,255,255,0) 100%), linear-gradient(180deg, #15171B 0%, #1B1D22 62%, #23262C 62.2%, #1B1D22 100%); }
        .spot-stage::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 26%; pointer-events: none; background: linear-gradient(180deg, rgba(27,29,34,0), #1B1D22 92%); }
        .spot-prod { position: relative; width: 62%; display: block; transition: transform .5s cubic-bezier(.2,.7,.2,1); }
        .spot-img { position: relative; display: block; width: 100%; max-height: 400px; object-fit: contain; filter: drop-shadow(0 22px 26px rgba(0,0,0,.5)); }
        .spot-glow { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: blur(60px) saturate(2.1) brightness(1.15); opacity: .7; transform: scale(1.35); }
        .spot-mirror { position: absolute; z-index: -1; left: 0; top: 100%; width: 100%; max-height: 400px; object-fit: contain; pointer-events: none; transform: scaleY(-1); margin-top: -3%;
          opacity: .32; filter: blur(1.5px); -webkit-mask-image: linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0) 38%); mask-image: linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0) 38%); }
        .spot:hover .spot-prod { transform: translateY(-6px) scale(1.03); }
        @media (prefers-reduced-motion: no-preference) {
          .spot-glow { animation: spotGlow 7s ease-in-out infinite; }
          @keyframes spotGlow { 0%, 100% { opacity: .58; transform: scale(1.3); } 50% { opacity: .82; transform: scale(1.42); } }
        }
        .spot-flag { position: absolute; top: 18px; left: 18px; padding: 7px 14px; border-radius: 999px; background: #E8B84B; color: #16171B; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
        .spot-body { padding: 24px 28px 28px; display: flex; flex-direction: column; gap: 8px; }
        .spot-name { font-family: var(--shop-heading); font-size: clamp(22px, 2.2vw, 30px); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; color: var(--shop-text); text-decoration: none; }
        .spot-name:hover { text-decoration: underline; text-underline-offset: 4px; }
        .spot-desc { margin: 0; font-size: 15px; line-height: 1.6; color: var(--shop-text2); }
        .spot-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-top: 12px; }
        .spot-btn { display: inline-flex; align-items: center; gap: 9px; padding: 15px 22px; border-radius: 8px; border: none; background: #E8B84B; color: #111; font-size: 15px; font-weight: 800; text-decoration: none; cursor: pointer; font-family: inherit; }
        .spot-btn:hover { filter: brightness(1.06); }
        .spot-btn.is-added { background: #2E8B57; color: #fff; }
        @media (max-width: 1000px) {
          .spot-grid { grid-template-columns: 1fr; }
          .spot-stage { min-height: 320px; padding: 64px 0 64px; }
          .spot-prod { width: 52%; }
        }
        @media (max-width: 760px) {
          .prod-band { padding: 52px 0 60px; }
          .prod-band-inner { padding: 0 16px; }
          .spot-side { gap: 12px; }
          .spot-body { padding: 20px; }
        }
        .story { display: grid; grid-template-columns: 1.1fr 1fr; gap: clamp(32px, 5vw, 80px); align-items: center; }
        .story-img { position: relative; aspect-ratio: 5 / 4; border-radius: 14px; overflow: hidden; background: var(--shop-surface); }
        .story-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .story-img::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(22,23,27,.75), rgba(22,23,27,0) 55%); }
        .story-badge { position: absolute; left: 28px; bottom: 26px; z-index: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; animation: fadeIn .3s ease; }
        .story-badge span { font-size: 12px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: rgba(243,241,236,.85); }
        .story-p { max-width: 560px; margin-top: 18px !important; }
        .story-tabs { display: flex; gap: 28px; margin-top: 30px; }
        .story-tab { padding-bottom: 8px; border-bottom: 2px solid transparent; cursor: pointer; font-size: 14px; font-weight: 800; letter-spacing: .08em; color: var(--shop-text2); }
        .story-tab.is-on { color: var(--shop-text); border-color: #E8B84B; }
        .why { margin-top: clamp(56px, 7vw, 96px); padding-top: 44px; border-top: 1px solid var(--shop-line); }
        .why-title { margin: 0 0 32px; font-family: var(--shop-heading); font-size: clamp(22px, 2.2vw, 28px); font-weight: 800; letter-spacing: -.02em; color: var(--shop-text); }
        .why-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 40px; }
        .why-item-title { margin: 16px 0 8px; font-size: 16px; font-weight: 700; color: var(--shop-text); }
        .why-item-desc { font-size: 14.5px; line-height: 1.7; color: var(--shop-text2); }
        @media (max-width: 900px) { .story { grid-template-columns: 1fr; } .why-grid { grid-template-columns: 1fr 1fr; gap: 32px 24px; } }
        @media (max-width: 480px) { .why-grid { grid-template-columns: 1fr; } }
        .faq { display: grid; grid-template-columns: 1fr 1.25fr; gap: clamp(32px, 6vw, 96px); align-items: start; }
        .faq-list { border-top: 1px solid var(--shop-line); }
        .faq-item { border-bottom: 1px solid var(--shop-line); }
        .faq-q { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 22px 0; background: none; border: none; cursor: pointer; text-align: left; font-family: inherit; font-size: 17px; font-weight: 700; color: var(--shop-text); }
        .faq-q:hover { color: #E8B84B; }
        .faq-icon { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--shop-line); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 400; color: #E8B84B; transition: transform .25s ease; }
        .faq-item.is-open .faq-icon { transform: rotate(45deg); }
        .faq-a { padding: 0 48px 24px 0; font-size: 15.5px; line-height: 1.75; color: var(--shop-text2); }
        @media (max-width: 900px) { .faq { grid-template-columns: 1fr; } .faq-a { padding-right: 0; } .faq-q { font-size: 16px; } }
        .hero-layer { position: absolute; inset: -6% 0 0 0; will-change: transform; }
        .hero-inner { will-change: transform, opacity; }
        .rv { opacity: 0; transform: translateY(40px); transition: opacity .9s cubic-bezier(.2,.7,.2,1), transform .9s cubic-bezier(.2,.7,.2,1); }
        .rv.is-in { opacity: 1; transform: none; }
        @keyframes rvIn { from { opacity: 0; transform: translateY(26px); } }
        .rv:not(.is-in) :is(.pcard, .cat-tile, .guide-card, .why-item, .spot) { opacity: 0; }
        .rv.is-in :is(.pcard, .cat-tile, .guide-card, .why-item, .spot) { animation: rvIn .75s cubic-bezier(.2,.7,.2,1) backwards; }
        .rv.is-in :is(.pcard, .cat-tile, .guide-card, .spot):nth-child(2) { animation-delay: .08s; }
        .rv.is-in :is(.pcard, .cat-tile, .guide-card, .spot):nth-child(3) { animation-delay: .16s; }
        .rv.is-in :is(.pcard, .cat-tile, .guide-card, .spot):nth-child(4) { animation-delay: .24s; }
        .rv.is-in :is(.pcard, .cat-tile, .guide-card, .spot):nth-child(n+5) { animation-delay: .32s; }
        .finder { display: grid; grid-template-columns: 1fr 1.05fr; gap: 48px; align-items: center; padding: clamp(32px, 5vw, 64px); border-radius: 14px; background: var(--shop-surface); border: 1px solid var(--shop-line); }
        .finder-btn { margin-top: 28px; border: none; cursor: pointer; font-family: inherit; }
        .finder-art { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; align-items: start; }
        .finder-step { display: grid; justify-items: center; text-align: center; text-decoration: none; color: var(--shop-text); }
        .finder-can { display: flex; align-items: flex-end; justify-content: center; width: 100%; height: 210px; padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,.14); }
        .finder-can img { max-width: 78%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 16px 14px rgba(0,0,0,.45)); transition: transform .3s ease; }
        .finder-step:hover .finder-can img { transform: translateY(-6px); }
        .finder-no { margin-top: 16px; font-size: 12px; font-weight: 700; letter-spacing: .14em; color: var(--shop-text2); font-variant-numeric: tabular-nums; }
        .finder-no::before { content: '0'; }
        .finder-what { margin-top: 2px; font-size: 17px; font-weight: 700; }
        .finder-name { margin-top: 4px; font-size: 12.5px; line-height: 1.4; color: var(--shop-text2); max-width: 16ch; }
        @media (max-width: 900px) { .finder { grid-template-columns: 1fr; gap: 36px; } }
        @media (max-width: 480px) { .finder-can { height: 130px; } .finder-what { font-size: 14.5px; } .finder-name { font-size: 11.5px; } }
        @media (prefers-reduced-motion: reduce) { .finder-can img { transition: none; } }
        .le-x { position: absolute; top: 8px; right: 8px; z-index: 25; width: 28px; height: 28px; border-radius: 50%; border: none; background: #E05252; color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
        .le-add { align-self: center; justify-self: start; display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; margin: 8px; border-radius: 999px; border: 1px dashed rgba(232,184,75,.9); background: rgba(17,20,24,.85); color: #E8B84B; font-size: 13px; font-weight: 700; cursor: pointer; font-family: system-ui, sans-serif; white-space: nowrap; }
        .le-add:hover { background: #E8B84B; color: #111; }
        .usp, .team-card, .faq-item, .cat-tile { position: relative; }
        .sec-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
        .sec-head-split { align-items: flex-end; margin-bottom: 36px; }
        .sec-title { margin: 0; font-family: var(--shop-heading); font-size: clamp(30px, 4vw, 52px); font-weight: 800; letter-spacing: -.03em; line-height: 1.02; color: var(--shop-text); }
        .sec-title-xl { font-size: clamp(36px, 5vw, 64px); }
        .sec-lead { margin: 0; max-width: 460px; font-size: 16px; line-height: 1.65; color: var(--shop-text2); }
        .sec-link { font-size: 15px; color: var(--shop-text); text-decoration: underline; text-underline-offset: 4px; white-space: nowrap; }
        .sec-link:hover { color: #E8B84B; }
        .cat-row { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 3 * 12px) / 4); gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
        .cat-row::-webkit-scrollbar { display: none; }
        .cat-tile { position: relative; display: block; aspect-ratio: 3 / 4; border-radius: 6px; overflow: hidden; background: var(--shop-surface); scroll-snap-align: start; text-decoration: none; }
        .cat-tile img { transition: transform .5s ease; }
        .cat-tile:hover img { transform: scale(1.05); }
        .cat-shade { position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,.8) 0%, rgba(0,0,0,.2) 45%, rgba(0,0,0,0) 70%); }
        .cat-name { position: absolute; left: 20px; right: 20px; bottom: 18px; display: flex; align-items: center; justify-content: space-between; color: #fff; font-size: clamp(20px, 2vw, 28px); font-weight: 800; letter-spacing: -.02em; }
        .brand-strip { display: flex; align-items: center; justify-content: center; gap: 28px; flex-wrap: wrap; padding: 26px 24px; border-bottom: 1px solid rgba(255,255,255,.07); }
        .brand-strip-label { font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--shop-text2); }
        .brand-strip-dot { width: 5px; height: 5px; border-radius: 50%; background: #E8B84B; }
        .promo { display: grid; grid-template-columns: 1.15fr 1fr; background: var(--shop-surface); border: 1px solid rgba(255,255,255,.08); border-radius: 10px; overflow: hidden; }
        .promo-img { position: relative; min-height: 380px; overflow: hidden; background: var(--shop-bg); }
        .promo-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .promo-graphic { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: radial-gradient(70% 80% at 40% 40%, rgba(232,184,75,.28) 0%, rgba(232,184,75,.06) 45%, var(--shop-bg) 80%), repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0 2px, transparent 2px 14px); }
        .promo-tape { position: absolute; left: -12%; right: -12%; bottom: 34px; transform: rotate(-6deg); background: repeating-linear-gradient(90deg, #E8B84B 0 34px, #111 34px 40px); color: #111; font-size: 13px; font-weight: 900; letter-spacing: .3em; text-transform: uppercase; white-space: nowrap; overflow: hidden; padding: 9px 0; text-align: center; box-shadow: 0 6px 18px rgba(0,0,0,.4); }
        .promo-tape { background: #E8B84B; }
        .promo-text { padding: clamp(28px, 4vw, 56px); display: flex; flex-direction: column; justify-content: center; align-items: flex-start; }
        .guide-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
        .guide-card { display: flex; flex-direction: column; background: var(--shop-surface); border: 1px solid rgba(255,255,255,.08); border-radius: 8px; overflow: hidden; text-decoration: none; transition: border-color .2s, transform .2s; }
        .guide-card:hover { border-color: rgba(232,184,75,.45); transform: translateY(-3px); }
        .guide-img { position: relative; aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .guide-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .guide-tag { position: absolute; top: 12px; left: 12px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; color: #111; }
        .guide-body { padding: 18px 20px 22px; }
        .guide-meta { font-size: 12px; color: var(--shop-text2); margin-bottom: 8px; }
        .guide-title { margin: 0 0 8px; font-size: 19px; font-weight: 700; line-height: 1.3; color: var(--shop-text); }
        .guide-desc { margin: 0; font-size: 14px; line-height: 1.6; color: var(--shop-text2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .team-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
        .team-card { display: flex; flex-direction: column; text-decoration: none; }
        .team-img { position: relative; aspect-ratio: 4 / 5; border-radius: 8px; overflow: hidden; background: linear-gradient(160deg, var(--shop-surface2) 0%, var(--shop-surface) 70%); display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
        .team-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .team-initial { width: 112px; height: 112px; border-radius: 50%; border: 1.5px solid rgba(232,184,75,.55); display: flex; align-items: center; justify-content: center; font-family: var(--shop-heading); font-size: 46px; font-weight: 700; color: #E8B84B; background: radial-gradient(circle, rgba(232,184,75,.12), rgba(232,184,75,0) 70%); }
        .team-name { font-size: 20px; font-weight: 800; color: var(--shop-text); }
        .team-role { font-size: 14px; color: var(--shop-text2); margin-top: 2px; }
        .team-contact { background: linear-gradient(140deg, #2a2110 0%, var(--shop-surface) 70%); border: 1px solid rgba(232,184,75,.3); border-radius: 8px; padding: 26px 24px; aspect-ratio: auto; min-height: 260px; }
        .team-contact-title { font-size: 24px; font-weight: 800; letter-spacing: -.02em; color: var(--shop-text); margin-bottom: 10px; }
        .team-contact-sub { font-size: 15px; line-height: 1.6; color: var(--shop-text2); margin-bottom: 20px; }
        @media (max-width: 860px) {
          .promo { grid-template-columns: 1fr; }
          .promo-img { min-height: 240px; }
          .guide-row { grid-template-columns: 1fr; }
        }
        @media (max-width: 860px) {
          .usp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .sec-head-split { flex-direction: column; align-items: flex-start; }
          .cat-row { grid-auto-columns: 46%; }
          .home-sec { padding-top: 64px; }
          .hero-inner { align-items: flex-end; padding: 110px 18px 72px; }
          .hero-offer { font-size: 13px; }
          .hero-offer-cta { display: none; }
        }
        /* Phones: the four promises as a compact 2 × 2, so the products come sooner. */
        @media (max-width: 480px) {
          .usp-grid { padding: 6px 16px; gap: 0 12px; }
          .usp { padding: 12px 0; gap: 10px; align-items: flex-start; }
          .usp-icon { width: 36px; height: 36px; }
          .usp-icon svg { width: 16px; height: 16px; }
          .usp-title { font-size: 13px; line-height: 1.3; }
          .usp-sub { font-size: 12px; line-height: 1.35; }
          .cat-row { grid-auto-columns: 72%; }
        }
        .cat-grid          { grid-template-columns: repeat(4,1fr); }
        @media (max-width: 860px) {
          .trust-grid        { grid-template-columns: repeat(2,1fr) !important; }
          .cat-grid          { grid-template-columns: repeat(3,1fr) !important; }
        }
        @media (max-width: 480px) {
          .cat-grid      { grid-template-columns: repeat(2,1fr) !important; }
        }
      `}</style>
    </>
  )
}

/* ════════════════════════════════════════════════════════
   ROOT
════════════════════════════════════════════════════════ */
function HomeContent() {
  const openLogin = useLoginModal()
  const [authUser, setAuthUser]       = useState<SupaUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [products, setProducts]       = useState<any[]>([])
  const [allImages, setAllImages]     = useState<string[]>([])
  const [customer, setCustomer]       = useState<any>(null)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(({ data: { session } }) => {
      setAuthUser(session?.user ?? null)
      setAuthChecked(true)
      if (session?.user) {
        sb.from('customers').select('*').eq('auth_user_id', session.user.id).single()
          .then(({ data }) => {
            if (data) setCustomer(data)
          })
      }
    })
    const { data: { subscription } } = sb.auth.onAuthStateChange((_e, session) => {
      setAuthUser(session?.user ?? null)
      if (session?.user) {
        sb.from('customers').select('*').eq('auth_user_id', session.user.id).single()
          .then(({ data }) => { if (data) setCustomer(data) })
      } else {
        setCustomer(null)
      }
    })
    sb.from('products').select('*').eq('active', true).order('sort_order').limit(40)
      .then(({ data }) => {
        if (data) {
          setProducts(data)
          setAllImages(data.filter(p => p.image_url).map((p: any) => p.image_url))
        }
      })
    return () => subscription.unsubscribe()
  }, [])

  // Scroll to portal when user just logged in (sessionStorage flag set by login handler)
  useEffect(() => {
    if (!authChecked || !authUser) return
    const role = userRole(authUser)
    if (role === 'admin' || role === 'crm') return
    if (sessionStorage.getItem('scrollToPortal') !== '1') return
    sessionStorage.removeItem('scrollToPortal')
    // Poll until #min-portal is rendered (it appears after React processes authUser state)
    let attempts = 0
    const poll = setInterval(() => {
      const el = document.getElementById('min-portal')
      if (el) {
        clearInterval(poll)
        el.scrollIntoView({ behavior: 'smooth' })
      } else if (++attempts > 40) {
        clearInterval(poll)
      }
    }, 50)
    return () => clearInterval(poll)
  }, [authChecked, authUser])

  if (!authChecked) return <div style={{ minHeight: '100vh' }} />
  return <MarketingHome products={products} allImages={allImages} openLogin={openLogin} authUser={authUser} customer={customer}
    onProductCreated={p => setProducts(ps => [...ps, p])} />
}

export default function HomeClient() {
  return <PublicShell tone="dark"><HomeContent /></PublicShell>
}
