'use client'
import { ReactNode, useState, useEffect, createContext, useContext, useCallback, useRef, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X, ChevronRight, ShoppingCart, User, LogOut, Package, ChevronDown, Minus, Plus, Trash2, MailCheck, Search, Phone, ArrowRight, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { EQUIPMENT_CAT, EQUIPMENT_PATH } from '@/lib/equipment'
import { cutoutSrc } from '@/lib/cutout-src'
import { CATEGORY_GROUPS, CATEGORY_GROUP_ORDER, groupOfCategory, type CategoryGroupId } from '@/lib/category-groups'
import { byPopularity } from '@/lib/product-order'
import { brandLabel } from '@/lib/brand-label'
import { fmt } from '@/lib/utils'
import { DEFAULT_CONTACT, ContactContent } from '@/lib/site-content'
import { STOCK } from '@/lib/stock-images'
import ProductFinder from '@/components/shop/ProductFinder'
import { DEFAULT_THEME, SiteTheme, fontById, googleFontsHref } from '@/lib/site-fonts'
import { SiteText, SiteEditProvider, useSiteContent, useIsEditingSite, EditableText } from '@/components/site-edit/SiteEdit'
import type { User as SupaUser } from '@supabase/supabase-js'
import { userRole } from '@/lib/roles'
import { loginErrorMessage } from '@/lib/auth-errors'
import { DISCOUNT, VAT_RATE, withVat, netPrice, customerTypeOf, VISITOR_TYPE_KEY, type CustomerType } from '@/lib/pricing'
import VisitorTypeModal from '@/components/shop/VisitorTypeModal'

export const LoginModalContext = createContext<(startReg?: boolean, type?: 'business' | 'private') => void>(() => {})
export function useLoginModal() { return useContext(LoginModalContext) }
// Opens Produktguiden (components/shop/ProductFinder).
export const ProductFinderContext = createContext<() => void>(() => {})
export function useProductFinder() { return useContext(ProductFinderContext) }

/* ── Cart context ───────────────────────────────────────── */
interface CartItem { id: string; name: string; brand: string; unit_price: number; qty: number; image_url: string | null; unit: string; list_price: number }
interface CartCtx {
  items: CartItem[]
  addItem: (p: { id: string; name: string; brand: string; list_price: number; image_url: string | null; unit: string }, priceList: string) => void
  removeItem: (id: string) => void
  updateQty: (id: string, qty: number) => void
  clearCart: () => void
  count: number
  subtotal: number
  openCart: () => void
  authUser: SupaUser | null
  authLoading: boolean
  customer: any
  priceList: string
  isPrivate: boolean   // private customers see prices incl. VAT
  canShop: boolean     // logged-in customers: the only ones who can check out
  canAdd: boolean      // anyone logged in can fill a cart and check out
  isStaff: boolean
  actingFor: any       // staff only: the customer they are shopping for (prices follow that customer)
  setActingFor: (c: any) => void
}
export const CartContext = createContext<CartCtx>({
  items: [], addItem: () => {}, removeItem: () => {}, updateQty: () => {}, clearCart: () => {},
  count: 0, subtotal: 0, openCart: () => {},
  authUser: null, authLoading: true, customer: null, priceList: 'Standard', isPrivate: false, canShop: false, canAdd: false, isStaff: false, actingFor: null, setActingFor: () => {},
})
export function usePublicCart() { return useContext(CartContext) }

const CART_KEY = 'prolux-cart'



const S = {
  inp: {
    width: '100%', padding: '12px 14px',
    background: 'var(--shop-surface2)',
    border: '1px solid var(--shop-line)',
    borderRadius: 8, color: 'var(--shop-text)',
    fontFamily: 'inherit', fontSize: 14, outline: 'none',
    boxSizing: 'border-box', transition: 'border-color .15s, box-shadow .15s',
  } as React.CSSProperties,
}

// The site's pages, in the main menu after Produkter and Kampanj.
const NAV_MORE = [
  { href: '/guider',         label: 'Guider' },
  { href: '/foretagskund', label: 'Bli företagskund' },
  { href: '/om-oss',         label: 'Om oss' },
  { href: '/om-oss#kontakta-oss', label: 'Kontakt' },
]
const BRANDS = [
  { q: 'Frescura', logo: '/brands/frescura.svg', w: 150, h: 14, text: 'Rengöring och tvätt – biologiskt nedbrytbart, pH-balanserat.' },
  { q: 'Virtus',   logo: '/brands/virtus.svg',   w: 40,  h: 42, text: 'Polermedel och lackskydd med nanoteknologi sedan 1957.' },
]

// The shop's colours. "dark" is the webshop look (start page, products);
// "light" is kept for the pages not yet moved over (Om oss, kassa …).
// Orders from this amount (excl. VAT) ship free – same rule as the checkout.
export const FREE_SHIPPING_FROM = 2000

const TONES = {
  // Graphite rather than near-black: warmer and lighter, so the white product
  // stages and the gold stand out without the page feeling like a black hole.
  dark:  { '--shop-bg': '#272A31', '--shop-surface': '#32353D', '--shop-surface2': '#3D4149', '--shop-deep': '#16171B', '--shop-line': 'rgba(255,255,255,.10)', '--shop-text': '#F3F1EC', '--shop-text2': '#B9BBC1', '--shop-accent': '#E8B84B', '--shop-sale': '#FF5C6B' },
  light: { '--shop-bg': '#F1EEE7', '--shop-surface': '#FFFFFF', '--shop-surface2': '#F4F1EB', '--shop-deep': '#1E2025', '--shop-line': 'rgba(30,32,37,.09)', '--shop-text': '#16171B', '--shop-text2': '#5E6168', '--shop-accent': '#E8B84B', '--shop-sale': '#C0392B' },
} as const

// Admins can edit the page's texts in place (see components/site-edit).
// The same mouse tilt and light sweep as the product cards.
function tiltCard(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget, r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
  el.style.setProperty('--rx', `${(0.5 - y) * 5}deg`)
  el.style.setProperty('--ry', `${(x - 0.5) * 6}deg`)
  el.style.setProperty('--mx', `${x * 100}%`)
  el.style.setProperty('--my', `${y * 100}%`)
}
function untiltCard(e: React.MouseEvent<HTMLElement>) {
  e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg')
}

export function PublicShell({ children, tone = 'light' }: { children: ReactNode; tone?: 'dark' | 'light' }) {
  return <SiteEditProvider><PublicShellInner tone={tone}>{children}</PublicShellInner></SiteEditProvider>
}

function PublicShellInner({ children, tone }: { children: ReactNode; tone: 'dark' | 'light' }) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen]   = useState(false)
  const [scrolled, setScrolled]   = useState(false)
  const [navHidden, setNavHidden] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [userDropOpen, setUserDropOpen] = useState(false)
  const [cartOpen, setCartOpen]   = useState(false)
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [error, setError]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [authUser, setAuthUser]   = useState<SupaUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [customer, setCustomer]   = useState<any>(null)
  // Admin/säljare: the name from Team, not a customer card or old login metadata.
  const [staffName, setStaffName] = useState<string | null>(null)
  const [regMode, setRegMode] = useState(false)
  const EMPTY_REG = { email: '', password: '', company: '', org_nr: '', contact_name: '', phone: '' }
  const [regForm, setRegForm] = useState(EMPTY_REG)
  const [regType, setRegType] = useState<CustomerType>('business')
  // The first-order discount, read from the database so the offer only shows when checkout gives it.
  const [welcomePct, setWelcomePct] = useState(0)
  useEffect(() => {
    createClient().rpc('welcome_discount_percent').then(({ data }) => { if (typeof data === 'number' && data > 0) setWelcomePct(data) })
  }, [])
  const [visitorOpen, setVisitorOpen] = useState(false)
  const [regLoading, setRegLoading] = useState(false)
  const [regError, setRegError] = useState('')
  const [regDone, setRegDone] = useState(false)
  const contact = useSiteContent<ContactContent>('contact', DEFAULT_CONTACT)
  // Fonts chosen under Redigera sida → Typsnitt.
  const theme = useSiteContent<SiteTheme>('theme', DEFAULT_THEME)
  const headingFont = fontById(theme.heading), bodyFont = fontById(theme.body)
  const [navCats, setNavCats] = useState<{ id: string; name: string }[]>([])
  const [moreOpen, setMoreOpen] = useState(false)
  // The big menu under "Produkter" / "Varumärken" (opens on hover and on tap).
  const [mega, setMega] = useState<'products' | 'brands' | null>(null)
  const megaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openMega = (m: 'products' | 'brands') => { if (megaTimer.current) clearTimeout(megaTimer.current); setMega(m) }
  // The big menu shows a few products of the category the pointer is on.
  const [megaProducts, setMegaProducts] = useState<{ id: string; name: string; brand: string; image_url: string | null; category_id: string }[] | null>(null)
  const [peekCat, setPeekCat] = useState<string | null>(null)
  const [megaGroup, setMegaGroup] = useState<CategoryGroupId | null>(null)
  useEffect(() => {
    if (mega !== 'products' || megaProducts) return
    createClient().from('products').select('id,name,brand,image_url,category_id,badge,sort_order').eq('active', true)
      .then(({ data }) => setMegaProducts(((data as any[]) ?? []).sort(byPopularity)))
  }, [mega, megaProducts])
  const closeMegaSoon = () => { if (megaTimer.current) clearTimeout(megaTimer.current); megaTimer.current = setTimeout(() => setMega(null), 160) }
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMega(null) }, [pathname])
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [finderOpen, setFinderOpen] = useState(false)
  const editingSite = useIsEditingSite()
  const openFinder = useCallback(() => { setFinderOpen(true); setMenuOpen(false); setMega(null); setSearchOpen(false) }, [])
  // A gold line that slides under the menu item the mouse is on (or the current page).
  const navRef = useRef<HTMLElement>(null)
  const [ind, setInd] = useState<{ left: number; width: number; on: boolean; sale: boolean }>({ left: 0, width: 0, on: false, sale: false })
  const moveInd = useCallback((el: Element | null) => {
    const nav = navRef.current
    if (!nav || !(el instanceof HTMLElement)) { setInd(i => ({ ...i, on: false })); return }
    setInd({ left: el.offsetLeft + 14, width: Math.max(0, el.offsetWidth - 28), on: true, sale: el.classList.contains('pub-cat-sale') })
  }, [])
  const restInd = useCallback(() => moveInd(navRef.current?.querySelector('.pub-cat.is-active') ?? null), [moveInd])
  // The chosen category, marked in the menu (read after load: the address is not known on the server).
  const [activeCat, setActiveCat] = useState<string | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveCat(pathname === '/produkter' ? new URLSearchParams(window.location.search).get('kategori') || '' : null)
  }, [pathname])

  // "Kampanj" is only in the menus while some product is marked as campaign.
  const [hasSale, setHasSale] = useState(false)
  useEffect(() => {
    createClient().from('products').select('id').eq('active', true).eq('badge', 'sale').limit(1)
      .then(({ data }) => setHasSale(!!data && data.length > 0))
  }, [])

  // The product categories make up the main menu.
  useEffect(() => {
    createClient().from('categories').select('*').then(({ data }) => {
      if (!data) return
      setNavCats([...data].sort((a: any, b: any) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || String(a.name).localeCompare(String(b.name), 'sv'))
        .map((c: any) => ({ id: String(c.id), name: String(c.name) })).filter(c => c.id !== EQUIPMENT_CAT))
    })
  }, [])

  function search(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    setMenuOpen(false)
    setActiveCat(null)
    router.push(q ? `/produkter?q=${encodeURIComponent(q)}` : '/produkter')
  }

  // Cart state. Kept in localStorage so it survives moving between pages
  // (every page mounts its own PublicShell) and reaching the checkout.
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const cartLoaded = useRef(false)
  const [cartBump, setCartBump] = useState(0)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
      // localStorage is only readable after mount, so the cart is restored here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved) && saved.length) setCartItems(saved)
    } catch { /* storage unavailable: start empty */ }
    cartLoaded.current = true
  }, [])

  useEffect(() => {
    if (!cartLoaded.current) return
    try { localStorage.setItem(CART_KEY, JSON.stringify(cartItems)) } catch { /* ignore */ }
  }, [cartItems])

  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(({ data: { session } }) => {
      setAuthUser(session?.user ?? null)
      setAuthLoading(false)
      if (session?.user) fetchCustomer(sb, session.user.id)
    })
    const { data: { subscription } } = sb.auth.onAuthStateChange((event, session) => {
      setAuthUser(session?.user ?? null)
      if (session?.user) fetchCustomer(sb, session.user.id)
      else setCustomer(null)
      // Guests keep their cart; only an explicit sign-out empties it.
      if (event === 'SIGNED_OUT') setCartItems([])
    })
    return () => subscription.unsubscribe()
  }, [])

  async function fetchCustomer(sb: any, userId: string) {
    const { data } = await sb.from('customers').select('*').eq('auth_user_id', userId).maybeSingle()
    if (data) setCustomer(data)
    const { data: { user } } = await sb.auth.getUser()
    if (user?.email && userRole(user) !== 'portal') {
      const { data: staff } = await sb.from('staff_members').select('full_name').ilike('email', user.email).maybeSingle()
      setStaffName(staff?.full_name || null)
    }
  }

  useEffect(() => { const t = setTimeout(restInd, 50); return () => clearTimeout(t) }, [pathname, restInd])

  useEffect(() => {
    // The header slides away on the way down and comes back on the way up.
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 40)
      if (y < 120) setNavHidden(false)
      else if (y > last + 6) setNavHidden(true)
      else if (y < last - 6) setNavHidden(false)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function openLogin(startReg = false, type?: CustomerType) {
    setLoginOpen(true); setMenuOpen(false); setError(''); setRegError(''); setRegMode(startReg === true)
    let t = type
    if (!t) { try { t = localStorage.getItem(VISITOR_TYPE_KEY) === 'private' ? 'private' : 'business' } catch { t = 'business' } }
    setRegType(t)
  }
  function closeLogin() { setLoginOpen(false); setEmail(''); setPassword(''); setError(''); setRegMode(false); setRegForm(EMPTY_REG); setRegError(''); setRegDone(false) }

  // First visit without an account: ask "Företag eller privat?" once.
  useEffect(() => {
    if (authLoading || authUser) return
    let chosen: string | null = null
    try { chosen = localStorage.getItem(VISITOR_TYPE_KEY) } catch { /* storage blocked: ask anyway */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!chosen) setVisitorOpen(true)
  }, [authLoading, authUser])

  function rememberVisitorType(t: CustomerType | 'unknown') {
    try { if (!localStorage.getItem(VISITOR_TYPE_KEY) || t !== 'unknown') localStorage.setItem(VISITOR_TYPE_KEY, t) } catch { /* ignore */ }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    const sb = createClient()
    const { data, error } = await sb.auth.signInWithPassword({ email, password })
    if (error) { setError(loginErrorMessage(error)); setLoading(false); return }
    setAuthUser(data.user)
    closeLogin()
    setLoading(false)
    const role = userRole(data.user)
    if (role === 'admin') { window.location.href = '/admin/dashboard'; return }
    if (role === 'crm')   { window.location.href = '/crm/dashboard';   return }
    // Signal HomeContent to scroll to portal once auth state propagates
    sessionStorage.setItem('scrollToPortal', '1')
    if (window.location.pathname !== '/') {
      window.location.href = '/'
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    const priv = regType === 'private'
    if (priv ? !regForm.contact_name.trim() : !regForm.company.trim()) { setRegError(priv ? 'Namn krävs' : 'Företagsnamn krävs'); return }
    setRegLoading(true); setRegError('')
    const sb = createClient()
    const { data, error: signUpErr } = await sb.auth.signUp({
      email: regForm.email,
      password: regForm.password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    if (signUpErr) { setRegError(signUpErr.message); setRegLoading(false); return }
    if (data.user) {
      const { data: custData, error: custErr } = await sb.from('customers').insert({
        company: priv ? regForm.contact_name.trim() : regForm.company.trim(),
        contact_name: regForm.contact_name,
        org_nr: priv ? null : (regForm.org_nr.trim() || null),
        email: regForm.email,
        phone: regForm.phone,
        auth_user_id: data.user.id,
        price_list_id: 'Standard',
        status: 'active',
        customer_type: regType,
      }).select().single()
      if (!custErr && custData) {
        await sb.from('activities').insert({
          customer_id: custData.id,
          type: 'note',
          title: 'Nytt konto skapat',
          body: `${priv ? 'Privatkund' : 'Företagskund'} registrerade sig via webbshoppen.\n\n${priv ? 'Namn' : 'Företag'}: ${custData.company}\nKontakt: ${custData.contact_name || '—'}\nE-post: ${custData.email}\nTelefon: ${custData.phone || '—'}`,
          created_by: 'System',
        })
      }
    }
    setRegLoading(false)
    setRegDone(true)
  }

  async function handleLogout() {
    const sb = createClient()
    await sb.auth.signOut({ scope: 'local' })
    setAuthUser(null); setCustomer(null); setStaffName(null); setCartItems([]); setActingFor(null)
    setUserDropOpen(false)
  }

  function goToPortal() {
    const role = userRole(authUser)
    if (role === 'admin') { window.location.href = '/admin/dashboard' }
    else if (role === 'crm') { window.location.href = '/crm/dashboard' }
    else { sessionStorage.setItem('scrollToPortal', '1'); window.location.pathname === '/' ? (() => { const el = document.getElementById('min-portal'); el ? el.scrollIntoView({ behavior: 'smooth' }) : null })() : (window.location.href = '/') }
    setUserDropOpen(false)
  }

  // Cart helpers
  // Same source the database prices orders from (place_order): the customer card.
  const role = userRole(authUser)
  const isStaff = !!authUser && (role === 'admin' || role === 'crm')
  // Staff can shop for a customer: prices and the order then follow that customer's card.
  const [actingFor, setActingForState] = useState<any>(null)
  useEffect(() => {
    try { const raw = sessionStorage.getItem('prolux-acting-for'); if (raw) setActingForState(JSON.parse(raw)) } catch {}
  }, [])
  const setActingFor = useCallback((c: any) => {
    setActingForState(c)
    try { if (c) sessionStorage.setItem('prolux-acting-for', JSON.stringify(c)); else sessionStorage.removeItem('prolux-acting-for') } catch {}
  }, [])
  const shopCustomer = isStaff ? actingFor : customer
  const priceList = shopCustomer?.price_list_id || 'Standard'

  // Prices follow the current price list, so items added as a guest show
  // the customer's price after logging in.
  const pricedItems = useMemo(() => {
    const disc = DISCOUNT[priceList] ?? 0
    return cartItems.map(i => ({ ...i, unit_price: Math.round(i.list_price * (1 - disc)) }))
  }, [cartItems, priceList])

  const isCustomer = !!authUser && !isStaff
  const isPrivate = customerTypeOf(shopCustomer) === 'private'
  // Prices and the cart are for logged-in customers only.
  const canShop = isCustomer
  const canAdd = !!authUser
  // Someone who already is a business customer needs no invitation to become one.
  const isBusinessCustomer = !!customer && !isPrivate

  const addItem = useCallback((p: { id: string; name: string; brand: string; list_price: number; image_url: string | null; unit: string }, pl: string) => {
    if (!canAdd) { openLogin(); return }
    const disc = DISCOUNT[pl] ?? 0
    const unit_price = Math.round(p.list_price * (1 - disc))
    setCartItems(prev => {
      const ex = prev.find(i => i.id === p.id)
      if (ex) return prev.map(i => i.id === p.id ? { ...i, qty: i.qty + 1 } : i)
      return [...prev, { id: p.id, name: p.name, brand: p.brand, unit_price, qty: 1, image_url: p.image_url, unit: p.unit, list_price: p.list_price }]
    })
    // The cart stays closed; its counter pops instead (see cartBump).
    setCartBump(b => b + 1)
  }, [canAdd]) // eslint-disable-line react-hooks/exhaustive-deps

  const removeItem = useCallback((id: string) => setCartItems(prev => prev.filter(i => i.id !== id)), [])
  const updateQty  = useCallback((id: string, qty: number) => {
    if (qty <= 0) { removeItem(id); return }
    setCartItems(prev => prev.map(i => i.id === id ? { ...i, qty } : i))
  }, [removeItem])
  const clearCart  = useCallback(() => setCartItems([]), [])
  const count      = cartItems.reduce((s, i) => s + i.qty, 0)
  const subtotal   = pricedItems.reduce((s, i) => s + i.unit_price * i.qty, 0)

  const regBlocked = regLoading || !regForm.email || !regForm.password || !(regType === 'private' ? regForm.contact_name : regForm.company).trim()
  const displayName = staffName || customer?.contact_name || authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Kund'
  const showCart = canAdd

  // Products to suggest in the cart ("Passar bra med"), loaded the first time it opens.
  const [suggestPool, setSuggestPool] = useState<{ id: string; name: string; brand: string; list_price: number; image_url: string | null; unit: string }[]>([])
  useEffect(() => {
    if (!cartOpen || suggestPool.length) return
    createClient().from('products').select('id,name,brand,list_price,image_url,unit').eq('active', true).order('sort_order').limit(16)
      .then(({ data }) => { if (data) setSuggestPool(data) })
  }, [cartOpen, suggestPool.length])
  const suggestions = suggestPool.filter(p => !pricedItems.some(i => i.id === p.id)).slice(0, 3)
  const freeLeft = Math.max(0, FREE_SHIPPING_FROM - subtotal)

  const cartCtx: CartCtx = { items: pricedItems, addItem, removeItem, updateQty, clearCart, count, subtotal, openCart: () => setCartOpen(true), authUser, authLoading, customer: shopCustomer, priceList, isPrivate, canShop, canAdd, isStaff, actingFor: isStaff ? actingFor : null, setActingFor }
  const dark = tone === 'dark'
  const goPortal = () => { sessionStorage.setItem('scrollToPortal', '1'); if (window.location.pathname === '/') document.getElementById('min-portal')?.scrollIntoView({ behavior: 'smooth' }); else window.location.href = '/' }
  const phoneHref = `tel:${contact.phone.replace(/[^+\d]/g, '')}`

  // Account: the login button for visitors, the name with a menu for those logged in.
  const account = !authLoading && (authUser ? (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setUserDropOpen(o => !o)} aria-label="Mitt konto" className="pub-icon-btn" style={{ gap: 8, width: 'auto', padding: '0 10px' }}>
        <User size={20} />
        <span className="pub-user-name">{displayName}{isStaff && actingFor ? ` · åt ${actingFor.company || actingFor.contact_name}` : ''}</span>
        {priceList && priceList !== 'Standard' && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: 'rgba(232,184,75,.22)', color: '#E8B84B', fontWeight: 800 }}>{priceList}</span>}
        <ChevronDown size={14} />
      </button>
      {userDropOpen && (
        <div className="pub-drop" style={{ right: 0, width: 230 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(22,23,27,.08)', fontSize: 12, color: '#6B6E75' }}>
            {authUser.email}
            {customer?.company && <div style={{ fontWeight: 700, color: '#16171B', marginTop: 2 }}>{customer.company}</div>}
          </div>
          {isCustomer && <>
            <button className="pub-drop-item" onClick={() => { setUserDropOpen(false); goPortal() }}><Package size={15} color="#E8B84B" /> Min portal</button>
            <button className="pub-drop-item" onClick={() => { setCartOpen(true); setUserDropOpen(false) }}><ShoppingCart size={15} /> Varukorg {count > 0 && `(${count})`}</button>
          </>}
          {role === 'admin' && <button className="pub-drop-item" onClick={goToPortal}><Package size={15} color="#E8B84B" /> Admin</button>}
          {role === 'crm' && <button className="pub-drop-item" onClick={goToPortal}><Package size={15} color="#E8B84B" /> CRM</button>}
          <button className="pub-drop-item" onClick={handleLogout} style={{ color: '#C62F3E', borderTop: '1px solid rgba(22,23,27,.08)' }}><LogOut size={15} /> Logga ut</button>
        </div>
      )}
    </div>
  ) : (
    <button onClick={() => openLogin()} className="pub-icon-btn" style={{ gap: 8, width: 'auto', padding: '0 10px' }} aria-label="Logga in">
      <User size={20} /> <span className="pub-login-label">Logga in</span>
    </button>
  ))

  return (
    <CartContext.Provider value={cartCtx}>
    <div className={[pathname === '/' ? 'pub-home' : '', dark ? '' : 'tone-light'].join(' ').trim() || undefined} style={{ minHeight: '100vh', background: 'var(--shop-bg)', display: 'flex', flexDirection: 'column', color: 'var(--shop-text)', position: 'relative', ...(TONES[tone] as unknown as React.CSSProperties),
      ['--shop-heading' as string]: headingFont.family, ['--font-sans' as string]: bodyFont.family, fontFamily: bodyFont.family,
      ['--shop-heading-case' as string]: headingFont.upper ? 'uppercase' : 'none', ['--shop-heading-track' as string]: headingFont.upper ? '.01em' : '-.03em' }}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {<link rel="stylesheet" href={googleFontsHref([headingFont.id, bodyFont.id])} />}

      {/* ── Faceted background on every page, drifting slowly ── */}
      {(
      <div className={`pub-facets${dark ? ' is-dark' : ''}`} aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }} xmlns="http://www.w3.org/2000/svg">
          <rect width="1440" height="900" style={{ fill: dark ? 'transparent' : '#F1EEE7' }}/>
          <polygon points="0,0 320,0 180,200" fill="rgba(232,184,75,0.18)"/>
          <polygon points="320,0 600,0 500,180 180,200" fill="rgba(232,184,75,0.10)"/>
          <polygon points="600,0 900,0 820,220 500,180" fill="rgba(200,160,60,0.12)"/>
          <polygon points="900,0 1200,0 1100,160 820,220" fill="rgba(232,184,75,0.08)"/>
          <polygon points="1200,0 1440,0 1440,200 1100,160" fill="rgba(74,143,212,0.14)"/>
          <polygon points="180,200 500,180 420,420 80,400" fill="rgba(255,255,255,0.30)"/>
          <polygon points="820,220 1100,160 1120,400 780,460" fill="rgba(255,255,255,0.22)"/>
          <polygon points="420,420 780,460 740,680 380,660" fill="rgba(255,255,255,0.28)"/>
          <polygon points="380,660 740,680 720,900 300,900" fill="rgba(255,255,255,0.25)"/>
        </svg>
      </div>
      )}

      {/* ── Header: a thin info bar, then one clean row – logo, the menu in
             the middle, and search, account, cart and the reseller button ── */}
      <header className={`pub-header${navHidden && !mega && !searchOpen && !menuOpen ? ' is-hidden' : ''}${scrolled ? ' is-scrolled' : ''}${pathname === '/' && !scrolled && !mega && !searchOpen && !menuOpen ? ' is-over' : ''}`}>
        <div className="pub-bar">
          <div className="pub-bar-inner">
            <span className={`pub-bar-usp${authUser ? '' : ' pub-hide-xs'}`}><Check size={13} /> <SiteText doc="shell" path="bar1" fallback="Fri frakt över 2 000 kr" /></span>
            <span className="pub-bar-usp pub-hide-sm"><Check size={13} /> <SiteText doc="shell" path="bar2" fallback="1–2 dagars leverans" /></span>
            {!authUser || editingSite
              ? <button type="button" onClick={() => openLogin(true, 'business')} className="pub-bar-usp pub-bar-offer"><Check size={13} /> <SiteText doc="shell" path="bar3" fallback="Upp till 40 % B2B-rabatt" /> – <u><SiteText doc="shell" path="bar3link" fallback="registrera dig" /></u></button>
              : <span className="pub-bar-usp pub-hide-sm"><Check size={13} /> <SiteText doc="shell" path="bar4" fallback="Betala mot faktura" /></span>}
            <a href={phoneHref} className="pub-bar-phone pub-hide-md"><Phone size={13} /> {contact.phone}</a>
          </div>
        </div>

        <div className="pub-header-inner">
          <Link href="/" className="pub-logo" aria-label="ProLux Shine – startsidan">
            <Image src="/logo-dark.svg" alt="ProLux Shine" width={166} height={30} priority className="pub-logo-dark" style={{ height: 30, width: 'auto' }} />
            <Image src="/logo.svg" alt="" aria-hidden width={166} height={30} priority className="pub-logo-light" style={{ height: 30, width: 'auto' }} />
          </Link>

          {/* Main menu: Produkter and Varumärken open a big menu */}
          <nav ref={navRef} className="pub-cats" aria-label="Huvudmeny" onMouseLeave={() => { closeMegaSoon(); restInd() }} onMouseOver={e => moveInd((e.target as Element).closest('.pub-cat'))}>
            <span className={`pub-ind${ind.on ? ' is-on' : ''}${ind.sale ? ' is-sale' : ''}`} style={{ transform: `translateX(${ind.left}px)`, width: ind.width }} aria-hidden />
            <button className={`pub-cat pub-cat-btn${mega === 'products' || pathname.startsWith('/produkter') ? ' is-active' : ''}${mega === 'products' ? ' is-open' : ''}`} aria-expanded={mega === 'products'}
              onMouseEnter={() => openMega('products')} onClick={() => setMega(m => m === 'products' ? null : 'products')}>
              Produkter <ChevronDown size={14} className="pub-chev" />
            </button>
            <button className={`pub-cat pub-cat-btn${mega === 'brands' ? ' is-open' : ''}`} aria-expanded={mega === 'brands'}
              onMouseEnter={() => openMega('brands')} onClick={() => setMega(m => m === 'brands' ? null : 'brands')}>
              Varumärken <ChevronDown size={14} className="pub-chev" />
            </button>
            <Link href={EQUIPMENT_PATH} onMouseEnter={closeMegaSoon} className={`pub-cat${pathname.startsWith(EQUIPMENT_PATH) ? ' is-active' : ''}`}>Tvätthallsutrustning</Link>
            {hasSale && <Link href="/produkter?kampanj=1" className="pub-cat pub-cat-sale" onMouseEnter={closeMegaSoon}>Kampanj</Link>}
            {NAV_MORE.filter(n => n.href !== '/foretagskund').map(n => (
              <Link key={n.href} href={n.href} onMouseEnter={closeMegaSoon}
                className={`pub-cat${!n.href.includes('#') && pathname.startsWith(n.href) ? ' is-active' : ''}`}>{n.label}</Link>
            ))}
          </nav>

          <div className="pub-actions">
            <button type="button" className={`pub-icon-btn${searchOpen ? ' is-on' : ''}`} aria-label="Sök" aria-expanded={searchOpen} title="Sök"
              onClick={() => { setSearchOpen(o => !o); setMega(null) }}>
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </button>
            <span className="pub-hide-sm">{account}</span>
            {showCart && (
              <button key={`cart-${cartBump}`} data-cart-target className={`pub-icon-btn${cartBump ? ' pl-pop' : ''}`} onClick={() => setCartOpen(true)}
                aria-label={count ? `Varukorg, ${count} ${count === 1 ? 'vara' : 'varor'}` : 'Varukorg'} title="Varukorg" style={{ position: 'relative' }}>
                <ShoppingCart size={20} />
                {count > 0 && <span className="pub-count">{count}</span>}
              </button>
            )}
            {!authUser && <Link href="/foretagskund" className="pub-cta pub-hide-md">Bli företagskund <ArrowRight size={15} /></Link>}
            <button onClick={() => setMenuOpen(o => !o)} className="pub-icon-btn pub-burger" aria-label="Meny" aria-expanded={menuOpen}>
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="pub-searchpanel">
            <form onSubmit={e => { search(e); setSearchOpen(false) }} role="search" className="pub-searchpanel-form">
              <Search size={22} />
              <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Sök bland produkter, t.ex. avfettning, vax eller Frescura" aria-label="Sök produkter" />
              <button type="submit" className="pub-searchpanel-btn">Sök</button>
            </form>
            <div className="pub-searchpanel-tags">
              <span>Populärt:</span>
              {['Avfettning', 'Schampo', 'Fälgrengöring', 'Vax', 'Keramiskt lackskydd'].map(t => (
                <Link key={t} href={`/produkter?q=${encodeURIComponent(t)}`} onClick={() => setSearchOpen(false)}>{t}</Link>
              ))}
            </div>
          </div>
        )}
        {mega && (
          <div className="pub-mega" onMouseEnter={() => openMega(mega)} onMouseLeave={closeMegaSoon}>
            <span className="facet-layer" aria-hidden="true" />
            {mega === 'products' ? (() => {
              // Headings that have categories; within one, the first category with products is shown.
              const groups = CATEGORY_GROUP_ORDER.map(id => CATEGORY_GROUPS.find(g => g.id === id)!).filter(g => navCats.some(c => groupOfCategory(c.name) === g.id))
              const group = groups.find(g => g.id === megaGroup) ?? groups[0]
              const cats = group ? navCats.filter(c => groupOfCategory(c.name) === group.id) : navCats
              const has = (id: string) => (megaProducts ?? []).some(p => p.category_id === id)
              const cat = cats.find(c => c.id === peekCat) ?? cats.find(c => has(c.id)) ?? cats[0]
              const list = cat ? (megaProducts ?? []).filter(p => p.category_id === cat.id) : []
              return (
              <div className="pub-mega-wrap">
                <div className="pub-mega-tabs" role="tablist" aria-label="Produktområden">
                  {groups.map(g => (
                    <button key={g.id} type="button" role="tab" aria-selected={g.id === group?.id} className={`pub-mega-tab${g.id === group?.id ? ' is-on' : ''}`}
                      onMouseEnter={() => { setMegaGroup(g.id); setPeekCat(null) }} onFocus={() => { setMegaGroup(g.id); setPeekCat(null) }} onClick={() => { setMegaGroup(g.id); setPeekCat(null) }}>{g.label}</button>
                  ))}
                  <span className="pub-mega-tabs-more">
                    {hasSale && <Link href="/produkter?kampanj=1" style={{ color: '#C62F3E' }}>Kampanjer</Link>}
                    <Link href="/produkter">Alla produkter <ArrowRight size={14} /></Link>
                  </span>
                </div>
                <div className="pub-mega-inner">
                  <div className="pub-mega-cats">
                    <div className="pub-mega-title">{group?.label ?? 'Kategorier'}</div>
                    <div className="pub-mega-grid">
                      {cats.map(c => (
                        <Link key={c.id} href={`/produkter?kategori=${c.id}`} onClick={() => setActiveCat(c.id)} onMouseEnter={() => setPeekCat(c.id)} onFocus={() => setPeekCat(c.id)}
                          className={`pub-mega-link${cat?.id === c.id ? ' is-peek' : ''}`}>{c.name} <ChevronRight size={15} /></Link>
                      ))}
                    </div>
                  </div>
                  <div className="pub-mega-peek">
                    <div className="pub-mega-title">{cat ? cat.name : 'Produkter'}{list.length > 0 && <span> · {list.length} {list.length === 1 ? 'produkt' : 'produkter'}</span>}</div>
                    <div className="pub-mega-peek-grid" key={cat?.id}>
                      {list.slice(0, 4).map(p => (
                        <Link key={p.id} href={`/produkter/${p.id}`} className="pub-mega-prod">
                          <span className="pub-mega-prod-img">{p.image_url && <>
                            <img src={cutoutSrc(p.image_url)} alt="" aria-hidden="true" loading="lazy" className="pub-mega-prod-glow" />
                            <i className="pub-mega-prod-floor" aria-hidden="true" />
                            <img src={cutoutSrc(p.image_url)} alt="" loading="lazy" className="pub-mega-prod-pic" />
                          </>}</span>
                          <small>{brandLabel(p.brand)}</small><b>{p.name}</b>
                        </Link>
                      ))}
                      {megaProducts && list.length === 0 && <p className="pub-mega-empty">Inga produkter i kategorin just nu.</p>}
                    </div>
                    {cat && list.length > 4 && <Link href={`/produkter?kategori=${cat.id}`} className="pub-brand-more">Se alla i {cat.name} <ArrowRight size={14} /></Link>}
                  </div>
                </div>
              </div>
              )
            })() : (
              <div className="pub-mega-inner pub-mega-brands">
                {BRANDS.map(b => (
                  <Link key={b.q} href={`/produkter?q=${b.q}`} className="pub-brand-card" onMouseMove={tiltCard} onMouseLeave={untiltCard}>
                    <Image src={b.logo} alt={b.q} width={b.w * 2} height={b.h * 2} style={{ height: b.h * 1.6, width: 'auto' }} />
                    <span>{b.text}</span>
                    <span className="pub-brand-more">Se alla {b.q}-produkter <ArrowRight size={14} /></span>
                  </Link>
                ))}
                <Link href="/om-oss" className="pub-brand-card" onMouseMove={tiltCard} onMouseLeave={untiltCard}>
                  <Image src="/logo-dark.svg" alt="ProLux Shine" width={166} height={30} style={{ height: 28, width: 'auto' }} />
                  <span>Officiell distributör i Norden – personlig service och snabba leveranser.</span>
                  <span className="pub-brand-more">Om ProLux Shine <ArrowRight size={14} /></span>
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="pub-mobile-menu">
          <form onSubmit={search} role="search" className="pub-search" style={{ width: '100%', marginBottom: 8 }}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Sök produkter och varumärken" aria-label="Sök produkter" />
            <button type="submit" aria-label="Sök"><Search size={17} /></button>
          </form>
          <div className="pub-mm-title">Produkter</div>
          <button type="button" onClick={openFinder} className="pub-mm-link pub-mm-finder"><span>Hitta rätt produkt</span> <ChevronRight size={16} /></button>
          <Link href="/produkter" onClick={() => setMenuOpen(false)} className="pub-mm-link">Alla produkter <ChevronRight size={16} /></Link>
          {navCats.map(c => <Link key={c.id} href={`/produkter?kategori=${c.id}`} onClick={() => setMenuOpen(false)} className="pub-mm-link">{c.name} <ChevronRight size={16} /></Link>)}
          <Link href={EQUIPMENT_PATH} onClick={() => setMenuOpen(false)} className="pub-mm-link">Tvätthallsutrustning <ChevronRight size={16} /></Link>
          {hasSale && <Link href="/produkter?kampanj=1" onClick={() => setMenuOpen(false)} className="pub-mm-link" style={{ color: '#C62F3E' }}>Kampanj <ChevronRight size={16} /></Link>}
          <div className="pub-mm-title">Varumärken</div>
          {BRANDS.map(b => <Link key={b.q} href={`/produkter?q=${b.q}`} onClick={() => setMenuOpen(false)} className="pub-mm-link">{b.q} <ChevronRight size={16} /></Link>)}
          <div className="pub-mm-title">ProLux Shine</div>
          {NAV_MORE.filter(n => !(isBusinessCustomer && n.href === '/foretagskund')).map(n => <Link key={n.href} href={n.href} onClick={() => setMenuOpen(false)} className="pub-mm-link">{n.label} <ChevronRight size={16} /></Link>)}
          <a href={phoneHref} className="pub-mm-link"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Phone size={15} /> {contact.phone}</span></a>
          <div style={{ height: 12 }} />
          {authUser ? (
            <>
              {isCustomer && (
                <button onClick={() => { setCartOpen(true); setMenuOpen(false) }} className="pub-mm-btn"><ShoppingCart size={17} /> Varukorg {count > 0 && `(${count})`}</button>
              )}
              <button onClick={() => { goToPortal(); setMenuOpen(false) }} className="pub-mm-btn is-gold"><Package size={17} /> {role === 'admin' ? 'Admin' : role === 'crm' ? 'CRM' : 'Min portal'}</button>
              <button onClick={handleLogout} className="pub-mm-btn" style={{ color: '#C62F3E', borderColor: 'rgba(198,47,62,.35)' }}><LogOut size={15} /> Logga ut</button>
            </>
          ) : (
            <>
              <button onClick={() => openLogin(true)} className="pub-mm-btn is-gold">Skapa konto</button>
              <button onClick={() => openLogin()} className="pub-mm-btn">Logga in</button>
            </>
          )}
        </div>
      )}
      {moreOpen && <div onClick={() => setMoreOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 198 }} />}

      {userDropOpen && <div onClick={() => setUserDropOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 198 }} />}

      <LoginModalContext.Provider value={openLogin}>
        <ProductFinderContext.Provider value={openFinder}>
          <main className="pub-main" style={{ flex: 1, position: 'relative', zIndex: 1 }}>
            {children}
          </main>
          <ProductFinder open={finderOpen} onClose={() => setFinderOpen(false)} />
        </ProductFinderContext.Provider>
      </LoginModalContext.Provider>

      {/* Floating way into Produktguiden (not where a buy bar or the checkout sits at the bottom) */}
      {!/^\/(produkter\/|kassa)/.test(pathname) && (
        <button type="button" onClick={openFinder} className={`pf-launch${scrolled && !cartOpen && !menuOpen && !finderOpen && !editingSite ? ' is-on' : ''}`} aria-label="Öppna produktguiden">
          <span className="pf-launch-text">Hitta rätt produkt</span>
          <ArrowRight size={16} />
        </button>
      )}

      {/* ── CART DRAWER ──────────────────────────────────────── */}
      {cartOpen && <div onClick={() => setCartOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.3)', zIndex: 300, backdropFilter: 'blur(4px)' }} />}
      <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(440px, 100vw)', background: 'var(--shop-surface)', color: '#EDEDEA', boxShadow: '-8px 0 40px rgba(0,0,0,.5)', zIndex: 301, display: 'flex', flexDirection: 'column', transform: cartOpen ? 'translateX(0)' : 'translateX(100%)', transition: 'transform .3s cubic-bezier(.22,.68,0,1.1)' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#EDEDEA' }}>Varukorg</div>
            {count > 0 && <div style={{ fontSize: 12, color: '#A8A8A3', marginTop: 2 }}>{count} {count === 1 ? 'vara' : 'varor'} · {isPrivate ? `${fmt(withVat(subtotal))} kr inkl. moms` : `${fmt(subtotal)} kr exkl. moms`}</div>}
          </div>
          <button onClick={() => setCartOpen(false)} aria-label="Stäng varukorgen" style={{ padding: 8, background: '#222226', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#EDEDEA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={18} />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
            <ShoppingCart size={48} color="#55555A" strokeWidth={1} style={{ marginBottom: 16 }} />
            <div style={{ fontSize: 15, fontWeight: 600, color: '#EDEDEA', marginBottom: 6 }}>Varukorgen är tom</div>
            <div style={{ fontSize: 13, color: '#A8A8A3', marginBottom: 24 }}>Lägg till produkter för att beställa</div>
            <button onClick={() => setCartOpen(false)} style={{ padding: '11px 24px', borderRadius: 8, background: '#222226', border: 'none', color: '#EDEDEA', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              Fortsätt handla
            </button>
          </div>
        ) : (
          <>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
              <div className="cart-ship">
                <div className="cart-ship-text">
                  {freeLeft > 0
                    ? <>Handla för <strong>{fmt(isPrivate ? withVat(freeLeft) : freeLeft)} kr</strong> till så får du <strong>fri frakt</strong></>
                    : <><Check size={15} /> Du har <strong>fri frakt</strong> på den här ordern</>}
                </div>
                <div className="cart-ship-bar"><span style={{ width: `${Math.min(100, (subtotal / FREE_SHIPPING_FROM) * 100)}%` }} /></div>
              </div>
              {pricedItems.map(item => (
                <div key={item.id} style={{ display: 'flex', gap: 14, paddingBlock: 14, borderBottom: '1px solid rgba(255,255,255,.07)' }}>
                  <div style={{ width: 64, height: 64, borderRadius: 8, background: '#fff', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {item.image_url ? <img src={item.image_url} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Package size={24} color="#8A8A85" strokeWidth={1} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: '#A8A8A3', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 2 }}>{item.brand}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#EDEDEA', lineHeight: 1.3, marginBottom: 8 }}>{item.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 0, border: '1px solid rgba(255,255,255,.14)', borderRadius: 7, overflow: 'hidden' }}>
                        <button onClick={() => updateQty(item.id, item.qty - 1)} style={{ width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shop-surface2)', border: 'none', cursor: 'pointer', color: '#EDEDEA' }}>
                          <Minus size={12} />
                        </button>
                        <span style={{ width: 32, textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#EDEDEA' }}>{item.qty}</span>
                        <button onClick={() => updateQty(item.id, item.qty + 1)} style={{ width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shop-surface2)', border: 'none', cursor: 'pointer', color: '#EDEDEA' }}>
                          <Plus size={12} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ textAlign: 'right', lineHeight: 1.2 }}>
                          <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: '#E8B84B' }}>{fmt(isPrivate ? withVat(item.unit_price * item.qty) : item.unit_price * item.qty)} kr</span>
                          <span style={{ display: 'block', fontSize: 10, color: '#A8A8A3' }}>{isPrivate ? 'inkl. moms' : `exkl. moms · ${fmt(withVat(item.unit_price * item.qty))} kr inkl.`}</span>
                        </span>
                        <button onClick={() => removeItem(item.id)} aria-label={`Ta bort ${item.name}`} style={{ padding: 4, background: 'transparent', border: 'none', cursor: 'pointer', color: '#8A8A85' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {suggestions.length > 0 && (
                <div className="cart-sugg">
                  <div className="cart-sugg-head">Passar bra med</div>
                  {suggestions.map(p => (
                    <div key={p.id} className="cart-sugg-item">
                      <Link href={`/produkter/${p.id}`} onClick={() => setCartOpen(false)} className="cart-sugg-img">
                        {p.image_url ? <img src={p.image_url} alt="" /> : <Package size={20} color="#8A8A85" strokeWidth={1} />}
                      </Link>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link href={`/produkter/${p.id}`} onClick={() => setCartOpen(false)} className="cart-sugg-name">{p.name}</Link>
                        <div className="cart-sugg-price">{fmt(isPrivate ? withVat(netPrice(p.list_price, priceList)) : netPrice(p.list_price, priceList))} kr {isPrivate ? 'inkl. moms' : 'exkl. moms'}</div>
                      </div>
                      <button type="button" onClick={() => addItem(p, priceList)} className="cart-sugg-add" aria-label={`Lägg ${p.name} i varukorgen`}><Plus size={14} /> Lägg till</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ padding: '16px 24px 24px', borderTop: '1px solid rgba(255,255,255,.08)', flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 13, color: '#A8A8A3' }}>
                <span>Delsumma exkl. moms</span>
                <span style={{ fontWeight: 600, color: '#EDEDEA' }}>{fmt(subtotal)} kr</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, fontSize: 12, color: '#A8A8A3' }}>
                <span>{isPrivate ? 'Varav moms 25 %' : 'Moms 25 %'}</span>
                <span>{fmt(Math.round(subtotal * VAT_RATE))} kr</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20, fontSize: 16, fontWeight: 700, color: '#EDEDEA', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,.08)' }}>
                <span>Totalt inkl. moms</span>
                <span style={{ color: '#E8B84B' }}>{fmt(withVat(subtotal))} kr</span>
              </div>
              <Link href="/kassa" onClick={() => setCartOpen(false)}
                style={{ display: 'block', width: '100%', padding: '14px', borderRadius: 9, background: '#E8B84B', color: '#111', fontSize: 15, fontWeight: 800, textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>
                Till kassan
              </Link>
              <button onClick={() => setCartOpen(false)} style={{ width: '100%', padding: '11px', borderRadius: 9, background: 'transparent', color: '#A8A8A3', fontSize: 13, fontWeight: 500, border: 'none', cursor: 'pointer', marginTop: 8 }}>
                Fortsätt handla
              </button>
            </div>
          </>
        )}
      </div>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer id="kontakt" className="pub-foot">
        {!isBusinessCustomer && <div className="pub-foot-cta">
          <div>
            <p className="pub-foot-kicker"><SiteText doc="shell" path="footKicker" fallback="För företag" /></p>
            <h2 className="pub-foot-title"><SiteText doc="shell" path="footTitle" fallback="Handla till företagspris – upp till 40 % rabatt" /></h2>
          </div>
          <div className="pub-foot-cta-btns">
            <Link href="/foretagskund" className="pub-foot-btn is-gold"><SiteText doc="shell" path="footCta" fallback="Bli företagskund" /> <ArrowRight size={16} /></Link>
            <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`} className="pub-foot-btn"><Phone size={15} /> Ring oss</a>
          </div>
        </div>}

        <div className="pub-foot-grid">
          <div className="pub-foot-brand">
            <Image src="/logo.svg" alt="ProLux Shine" width={188} height={34} style={{ display: 'block', height: 34, width: 'auto' }} />
            <p><SiteText doc="shell" path="footAbout" fallback="Officiell distributör av Frescura och Virtus i Norden. Professionell bilvård från Italien – med personlig service och snabba leveranser." multiline /></p>
            <div className="pub-foot-brands">
              <Image src="/brands/frescura.svg" alt="Frescura" width={110} height={10} style={{ display: 'block', height: 12, width: 'auto' }} />
              <Image src="/brands/virtus.svg" alt="Virtus" width={34} height={36} style={{ display: 'block', height: 36, width: 'auto' }} />
              <Image src="/branschvinnare-2025.png" alt="Branschvinnare 2025" width={728} height={726} style={{ display: 'block', height: 56, width: 'auto', marginLeft: 6 }} />
            </div>
          </div>

          <nav aria-label="Produkter">
            <div className="pub-foot-head">Produkter</div>
            {['Tvätt', 'Fälg', 'Vax & Polish', 'Exteriör', 'Interiör', 'Avfettning', 'Tillbehör'].map(c => (
              <Link key={c} href={`/produkter?kat=${encodeURIComponent(c)}`}>{c}</Link>
            ))}
            {hasSale && <Link href="/produkter?kampanj=1" className="is-sale">Kampanjer</Link>}
          </nav>

          <nav aria-label="ProLux Shine">
            <div className="pub-foot-head">ProLux Shine</div>
            <Link href="/om-oss">Om oss</Link>
            {!isBusinessCustomer && <Link href="/foretagskund">Bli företagskund</Link>}
            <Link href="/guider">Guider & bilvårdstips</Link>
            <Link href="/om-oss#kontakta-oss">Kontakta oss</Link>
          </nav>

          <div>
            <div className="pub-foot-head">Kontakt</div>
            <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`} className="pub-foot-contact"><Phone size={15} /> <EditableText doc="contact" path="phone" value={contact.phone} /></a>
            <a href={`mailto:${contact.email}`} className="pub-foot-contact"><MailCheck size={15} /> <EditableText doc="contact" path="email" value={contact.email} /></a>
            <p className="pub-foot-note"><SiteText doc="shell" path="footNote" fallback="Företag handlar mot faktura. 1–2 dagars leverans och fri frakt över 2 000 kr." multiline /></p>
          </div>
        </div>

        <div className="pub-foot-bottom">
          <p>© {new Date().getFullYear()} ProLux Shine Sverige AB</p>
          <p><SiteText doc="shell" path="footBottom" fallback="Priser för företag visas exkl. moms" /></p>
        </div>
      </footer>

      {visitorOpen && !loginOpen && (
        <VisitorTypeModal
          welcomePct={welcomePct}
          onChoose={t => rememberVisitorType(t)}
          onClose={() => { rememberVisitorType('unknown'); setVisitorOpen(false) }}
          onLogin={() => { setVisitorOpen(false); openLogin(false) }}
          onSignup={t => { setVisitorOpen(false); openLogin(true, t) }}
        />
      )}

      {/* ── LOGIN / REGISTER MODAL ──────────────────────────── */}
      {loginOpen && (
        <div onClick={closeLogin} style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, animation: 'fadeIn .15s ease' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 420, background: 'var(--shop-surface)', borderRadius: 20, boxShadow: '0 24px 80px rgba(0,0,0,.2)', padding: '36px 32px', position: 'relative' }}>
            <button onClick={closeLogin} style={{ position: 'absolute', top: 16, right: 16, background: 'transparent', border: 'none', color: 'var(--shop-text2)', cursor: 'pointer', padding: 6 }}>
              <X size={18} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              <Image src="/logo-full-light.svg" alt="ProLux Shine" width={124} height={91} style={{ display: 'block', height: 88, width: 'auto' }} />
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', background: 'var(--shop-surface2)', borderRadius: 10, padding: 3, marginBottom: 20 }}>
              <button onClick={() => { setRegMode(false); setRegError(''); setError('') }} style={{ flex: 1, padding: '9px', borderRadius: 8, background: !regMode ? '#fff' : 'transparent', color: !regMode ? '#111' : '#888', fontSize: 13, fontWeight: !regMode ? 700 : 500, border: 'none', cursor: 'pointer', boxShadow: !regMode ? '0 1px 4px rgba(0,0,0,.08)' : 'none', transition: 'all .15s' }}>
                Logga in
              </button>
              <button onClick={() => { setRegMode(true); setError(''); setRegError('') }} style={{ flex: 1, padding: '9px', borderRadius: 8, background: regMode ? '#fff' : 'transparent', color: regMode ? '#111' : '#888', fontSize: 13, fontWeight: regMode ? 700 : 500, border: 'none', cursor: 'pointer', boxShadow: regMode ? '0 1px 4px rgba(0,0,0,.08)' : 'none', transition: 'all .15s' }}>
                Skapa konto
              </button>
            </div>

            {!regMode ? (
              <>
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>E-post</label>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="namn@foretag.se" autoFocus style={S.inp}
                      onFocus={e => { e.currentTarget.style.borderColor = '#C9971A'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(201,151,26,.12)' }}
                      onBlur={e => { e.currentTarget.style.borderColor = 'var(--shop-line)'; e.currentTarget.style.boxShadow = 'none' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.08em' }}>Lösenord</label>
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" style={S.inp}
                      onFocus={e => { e.currentTarget.style.borderColor = '#C9971A'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(201,151,26,.12)' }}
                      onBlur={e => { e.currentTarget.style.borderColor = 'var(--shop-line)'; e.currentTarget.style.boxShadow = 'none' }} />
                  </div>
                  {error && <div style={{ fontSize: 12, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '8px 12px' }}>{error}</div>}
                  <button type="submit" disabled={loading} style={{ width: '100%', padding: '13px', background: loading ? 'var(--shop-surface2)' : '#E8B84B', color: loading ? 'var(--shop-text2)' : '#111', fontFamily: 'inherit', fontWeight: 700, fontSize: 14, letterSpacing: '.03em', border: 'none', borderRadius: 8, cursor: loading ? 'default' : 'pointer', marginTop: 4 }}>
                    {loading ? 'Loggar in…' : 'Logga in'}
                  </button>
                </form>
              </>
            ) : regDone ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <MailCheck size={40} strokeWidth={1.5} color="#C9971A" style={{ display: 'block', margin: '0 auto 16px' }} />
                <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--shop-text)', marginBottom: 10 }}>Kolla din inkorg!</div>
                <p style={{ fontSize: 13, color: 'var(--shop-text2)', lineHeight: 1.7, margin: '0 0 20px' }}>
                  Vi har skickat en bekräftelse till <strong>{regForm.email}</strong>.<br />
                  Klicka på länken i mailet för att aktivera ditt konto.
                </p>
                <button onClick={closeLogin} style={{ padding: '11px 28px', background: '#E8B84B', color: '#111', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  Stäng
                </button>
              </div>
            ) : (
              <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div role="radiogroup" aria-label="Kontotyp" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {([['business', 'Företag'], ['private', 'Privat']] as const).map(([t, l]) => (
                    <button key={t} type="button" role="radio" aria-checked={regType === t} onClick={() => { setRegType(t); setRegError(''); rememberVisitorType(t) }}
                      style={{ padding: '10px', borderRadius: 8, border: `1.5px solid ${regType === t ? '#111' : 'rgba(0,0,0,.12)'}`, background: regType === t ? '#111' : '#fff', color: regType === t ? '#fff' : '#333', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                      {l}
                    </button>
                  ))}
                </div>
                <p style={{ fontSize: 13, color: 'var(--shop-text2)', margin: '0 0 4px', textAlign: 'center' }}>
                  {regType === 'private' ? 'Skapa ditt konto – priser visas inkl. moms' : 'Skapa ditt företagskonto – priser visas exkl. moms'}
                  {welcomePct > 0 && <strong style={{ display: 'block', marginTop: 4, color: '#8A6410' }}>{welcomePct} % rabatt på din första order</strong>}
                </p>
                {(regType === 'private' ? [
                  { key: 'contact_name', label: 'Namn *', placeholder: 'Erik Lindgren', type: 'text' },
                  { key: 'email', label: 'E-post *', placeholder: 'erik@exempel.se', type: 'email' },
                  { key: 'password', label: 'Välj lösenord *', placeholder: 'Minst 6 tecken', type: 'password' },
                  { key: 'phone', label: 'Telefon', placeholder: '070-123 45 67', type: 'tel' },
                ] : [
                  { key: 'company', label: 'Företagsnamn *', placeholder: 'AB Bilservice', type: 'text' },
                  { key: 'org_nr', label: 'Org.nr', placeholder: '556123-4567', type: 'text' },
                  { key: 'contact_name', label: 'Kontaktperson', placeholder: 'Erik Lindgren', type: 'text' },
                  { key: 'email', label: 'E-post *', placeholder: 'erik@foretag.se', type: 'email' },
                  { key: 'password', label: 'Välj lösenord *', placeholder: 'Minst 6 tecken', type: 'password' },
                  { key: 'phone', label: 'Telefon', placeholder: '08-123 45 67', type: 'tel' },
                ]).map(({ key, label, placeholder, type }) => (
                  <div key={key}>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--shop-text2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '.08em' }}>{label}</label>
                    <input type={type} value={(regForm as any)[key]} onChange={e => setRegForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder} style={S.inp}
                      onFocus={e => { e.currentTarget.style.borderColor = '#C9971A'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(201,151,26,.12)' }}
                      onBlur={e => { e.currentTarget.style.borderColor = 'var(--shop-line)'; e.currentTarget.style.boxShadow = 'none' }} />
                  </div>
                ))}
                {regError && <div style={{ fontSize: 12, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '8px 12px' }}>{regError}</div>}
                <button type="submit" disabled={regBlocked} style={{ width: '100%', padding: '13px', background: regBlocked ? 'var(--shop-surface2)' : '#E8B84B', color: regBlocked ? 'var(--shop-text2)' : '#111', fontFamily: 'inherit', fontWeight: 700, fontSize: 14, border: 'none', borderRadius: 8, cursor: regBlocked ? 'default' : 'pointer', marginTop: 4 }}>
                  {regLoading ? 'Skapar konto…' : 'Skapa konto'}
                </button>
                <p style={{ fontSize: 11, color: 'var(--shop-text2)', textAlign: 'center', margin: 0 }}>Du behöver ett konto för att se priser och beställa.</p>
              </form>
            )}
          </div>
        </div>
      )}

      <style>{`
        /* The closed cart drawer and decorative shapes sit off-screen; never let them scroll the page sideways. */
        html, body { overflow-x: clip; }
        .pub-main h1, .pub-main h2, .pub-main h3 { font-family: var(--shop-heading); }
        .pub-main h1, .pub-main h2 { text-transform: var(--shop-heading-case); letter-spacing: var(--shop-heading-track) !important; }
        .cart-ship { padding: 14px 16px; margin-bottom: 6px; border-radius: 10px; background: var(--shop-surface2); }
        .cart-ship-text { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 13.5px; color: #EDEDEA; line-height: 1.4; }
        .cart-ship-text strong { color: #E8B84B; }
        .cart-ship-bar { margin-top: 10px; height: 6px; border-radius: 99px; background: rgba(255,255,255,.1); overflow: hidden; }
        .cart-ship-bar span { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #B8862A, #E8B84B); transition: width .4s ease; }
        .cart-sugg { margin-top: 22px; }
        .cart-sugg-head { font-size: 12px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #B9BBC1; margin-bottom: 10px; }
        .cart-sugg-item { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid rgba(255,255,255,.07); }
        .cart-sugg-img { width: 48px; height: 48px; border-radius: 8px; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; }
        .cart-sugg-img img { width: 88%; height: 88%; object-fit: contain; }
        .cart-sugg-name { display: block; font-size: 13px; font-weight: 600; color: #EDEDEA; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cart-sugg-price { font-size: 12px; color: #B9BBC1; margin-top: 2px; }
        .cart-sugg-add { display: inline-flex; align-items: center; gap: 4px; padding: 8px 11px; border-radius: 8px; border: 1px solid rgba(232,184,75,.5); background: transparent; color: #E8B84B; font-size: 12.5px; font-weight: 700; cursor: pointer; font-family: inherit; white-space: nowrap; }
        .cart-sugg-add:hover { background: #E8B84B; color: #111; }
        .pub-foot { background: var(--shop-deep); border-top: 1px solid rgba(255,255,255,.07); color: #F3F1EC; padding: 0 24px 28px; position: relative; z-index: 1; }
        .pub-foot-cta { max-width: 1320px; margin: 0 auto; padding: 44px 0; display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; border-bottom: 1px solid rgba(255,255,255,.08); }
        .pub-foot-kicker { margin: 0 0 8px; font-size: 12px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #E8B84B; }
        .pub-foot-title { margin: 0; font-family: var(--shop-heading); font-size: clamp(22px, 2.6vw, 32px); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; color: #F3F1EC; max-width: 640px; }
        .pub-foot-cta-btns { display: flex; gap: 12px; flex-wrap: wrap; }
        .pub-foot-cta-btns > * { white-space: nowrap; }
        .pub-foot-btn { display: inline-flex; align-items: center; gap: 8px; padding: 14px 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,.22); color: #F3F1EC; font-size: 15px; font-weight: 700; text-decoration: none; transition: background .2s, border-color .2s; }
        .pub-foot-btn:hover { border-color: rgba(255,255,255,.5); background: rgba(255,255,255,.05); }
        .pub-foot-btn.is-gold { background: none; border-color: #E8B84B; border-radius: 999px; padding: 14px 26px; color: #E8B84B; font-weight: 600; transition: background .25s, color .25s; }
        .pub-foot-btn.is-gold:hover { background: #E8B84B; color: #16171B; }
        .pub-foot-grid { max-width: 1320px; margin: 0 auto; padding: 52px 0 44px; display: grid; grid-template-columns: 1.5fr 1fr 1fr 1.2fr; gap: 40px; }
        .pub-foot-brand p { font-size: 14px; color: rgba(243,241,236,.72); line-height: 1.75; max-width: 320px; margin: 18px 0 22px; }
        .pub-foot-brands { display: flex; align-items: center; gap: 18px; }
        .pub-foot-head { font-size: 12px; font-weight: 800; color: rgba(243,241,236,.62); text-transform: uppercase; letter-spacing: .14em; margin-bottom: 18px; }
        .pub-foot-grid nav a { display: block; font-size: 14.5px; color: rgba(243,241,236,.82); text-decoration: none; margin-bottom: 11px; line-height: 1.5; transition: color .15s; }
        .pub-foot-grid nav a:hover { color: #E8B84B; }
        .pub-foot-grid nav a.is-sale { color: #FF8590; }
        .pub-foot-contact { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 600; color: #F3F1EC; text-decoration: none; margin-bottom: 12px; }
        .pub-foot-contact svg { color: #E8B84B; flex-shrink: 0; }
        .pub-foot-contact:hover { color: #E8B84B; }
        .pub-foot-note { margin: 16px 0 0; font-size: 13.5px; line-height: 1.65; color: rgba(243,241,236,.68); }
        .pub-foot-bottom { max-width: 1320px; margin: 0 auto; padding-top: 22px; border-top: 1px solid rgba(255,255,255,.08); display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .pub-foot-bottom p { margin: 0; font-size: 13px; color: rgba(243,241,236,.62); }
        @media (max-width: 960px) { .pub-foot-grid { grid-template-columns: 1fr 1fr; } .pub-foot-brand { grid-column: 1 / -1; } }
        @media (max-width: 520px) { .pub-foot-grid { grid-template-columns: 1fr 1fr; gap: 28px 20px; } .pub-foot-grid > div:last-child { grid-column: 1 / -1; } .pub-foot-cta-btns { width: 100%; } .pub-foot-btn { flex: 1; justify-content: center; } }
        .pub-header { position: fixed; top: 0; left: 0; right: 0; z-index: 200; background: rgba(251,250,247,.97); backdrop-filter: saturate(160%) blur(18px); -webkit-backdrop-filter: saturate(160%) blur(18px); border-bottom: 1px solid rgba(22,23,27,.08); color: #16171B; transition: background .45s ease, box-shadow .45s ease, border-color .45s ease; }
        .pub-header.is-scrolled { box-shadow: 0 8px 30px rgba(22,23,27,.12); }
        .pub-bar { background: #EDE5D3; border-bottom: 1px solid rgba(22,23,27,.06); overflow: hidden; }
        .pub-bar-inner { position: relative; max-width: 1320px; margin: 0 auto; padding: 0 24px; height: 36px; display: flex; align-items: center; justify-content: center; gap: 36px; transition: height .4s cubic-bezier(.2,.7,.2,1); }
        .pub-bar-usp { display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 500; color: #3B3429; white-space: nowrap; background: none; border: none; padding: 0; font-family: inherit; }
        .pub-bar-usp svg { color: #A47712; }
        .pub-bar-offer { cursor: pointer; }
        .pub-bar-offer u { text-decoration-color: #A47712; text-underline-offset: 3px; font-weight: 700; }
        .pub-bar-phone { position: absolute; right: 24px; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; color: #3B3429; text-decoration: none; }
        .pub-bar-phone:hover { color: #A47712; }
        .pub-header-inner { position: relative; max-width: 1320px; margin: 0 auto; padding: 0 24px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 20px; height: 76px; transition: height .4s cubic-bezier(.2,.7,.2,1); }
        .pub-logo { display: flex; align-items: center; justify-self: start; flex-shrink: 0; }
        .pub-logo img { min-width: 150px; }
        .pub-cats { position: relative; display: flex; align-items: center; justify-content: center; gap: 2px; height: 100%; }
        .pub-cat { position: relative; display: inline-flex; align-items: center; gap: 5px; height: 100%; padding: 0 8px; font-size: 14.5px; font-weight: 500; color: #2A2C31; text-decoration: none; white-space: nowrap; background: none; border: none; cursor: pointer; font-family: inherit; transition: color .2s; }
                .pub-cat:hover, .pub-cat.is-open, .pub-cat.is-active { color: #000; }
                .pub-chev { opacity: .55; transition: transform .2s; }
        .pub-cat-btn[aria-expanded="true"] .pub-chev { transform: rotate(180deg); }
        .pub-cat-sale { color: #C62F3E; font-weight: 600; }
        .pub-cat-sale:hover { color: #A21F2D; }
                .pub-actions { display: flex; align-items: center; justify-content: flex-end; gap: 2px; justify-self: end; }
        .pub-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: 50%; background: transparent; border: none; color: #16171B; cursor: pointer; font-size: 14.5px; font-weight: 600; font-family: inherit; white-space: nowrap; transition: background .2s, color .2s; }
        .pub-icon-btn:hover, .pub-icon-btn.is-on { background: rgba(22,23,27,.06); }
        .pub-user-name { max-width: 140px; overflow: hidden; text-overflow: ellipsis; }
        .pub-count { position: absolute; top: 2px; right: 0; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9px; background: #E8B84B; color: #111; font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; box-sizing: border-box; box-shadow: 0 0 0 2px #FBFAF7; }
        .pub-cta { margin-left: 12px; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 20px; border-radius: 999px; background: #16171B; color: #fff; font-size: 14.5px; font-weight: 600; text-decoration: none; white-space: nowrap; transition: background .2s, color .2s; }
        .pub-cta:hover { background: #E8B84B; color: #111; }
        .pub-ind { position: absolute; left: 0; bottom: calc(50% - 17px); height: 2px; border-radius: 2px; background: #E8B84B; opacity: 0; pointer-events: none; transition: transform .35s cubic-bezier(.2,.7,.2,1), width .35s cubic-bezier(.2,.7,.2,1), opacity .25s, background .25s; }
        .pub-ind.is-on { opacity: 1; }
        .pub-ind.is-sale { background: #C62F3E; }
        .pub-logo-light { display: none !important; }
        .pub-logo-dark { display: block; }
        .pub-header.is-scrolled .pub-bar-inner { height: 0; }
        .pub-header.is-scrolled .pub-header-inner { height: 64px; }
        /* Start page: see-through over the hero until you scroll */
        .pub-header.is-over { background: linear-gradient(to bottom, rgba(12,13,15,.55), rgba(12,13,15,0)); backdrop-filter: none; -webkit-backdrop-filter: none; border-bottom-color: rgba(255,255,255,.14); }
        .pub-header.is-over .pub-logo-dark { display: none !important; }
        .pub-header.is-over .pub-logo-light { display: block !important; }
        .pub-header.is-over .pub-cat { color: rgba(255,255,255,.92); }
        .pub-header.is-over .pub-cat:hover, .pub-header.is-over .pub-cat.is-active { color: #fff; }
        .pub-header.is-over .pub-cat-sale { color: #FF9AA3; }
        .pub-header.is-over .pub-icon-btn { color: #fff; }
        .pub-header.is-over .pub-icon-btn:hover { background: rgba(255,255,255,.14); }
        .pub-header.is-over .pub-count { box-shadow: none; }
        .pub-header.is-over .pub-cta { background: rgba(255,255,255,.12); color: #fff; box-shadow: inset 0 0 0 1px rgba(255,255,255,.45); backdrop-filter: blur(8px); }
        .pub-header.is-over .pub-cta:hover { background: #E8B84B; color: #111; box-shadow: none; }
        /* Floating dark capsule: the menu sits in a rounded bar that hovers over the page */
        .pub-header, .pub-header.is-over, .pub-header.is-scrolled { background: none; backdrop-filter: none; -webkit-backdrop-filter: none; border-bottom: none; box-shadow: none; pointer-events: none; padding: 0 16px; }
        .pub-header > * { pointer-events: auto; }
        .pub-header { transition: transform .45s cubic-bezier(.2,.7,.2,1); }
        .pub-header.is-hidden { transform: translateY(-130%); }
        @media (prefers-reduced-motion: reduce) { .pub-header { transition: none; } }
        .pub-bar { margin: 0 -16px; }
        .pub-header .pub-header-inner { max-width: 1800px; margin-top: 10px; height: 64px; padding: 0 10px 0 28px; gap: 20px; border-radius: 999px; background: linear-gradient(180deg, rgba(62,66,76,.8), rgba(30,33,40,.86)); backdrop-filter: blur(30px) saturate(180%) brightness(.7); -webkit-backdrop-filter: blur(30px) saturate(180%) brightness(.7); border: 1px solid rgba(255,255,255,.2); box-shadow: 0 18px 44px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.34), inset 0 -1px 0 rgba(255,255,255,.07), inset 0 0 22px rgba(255,255,255,.05); transition: background .4s ease, margin-top .4s cubic-bezier(.2,.7,.2,1); }
        .pub-header.is-over .pub-header-inner { background: linear-gradient(180deg, rgba(62,66,76,.66), rgba(30,33,40,.72)); }
        /* Liquid glass: a soft highlight along the top edge and a faint sheen across the capsule. */
        .pub-header .pub-header-inner::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(180deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,0) 42%), radial-gradient(60% 140% at 12% -40%, rgba(255,255,255,.16), rgba(255,255,255,0) 60%); }
        @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) { .pub-header .pub-header-inner, .pub-header.is-over .pub-header-inner { background: rgba(38,41,48,.96); } }
        .pub-header.is-scrolled .pub-header-inner { height: 62px; }
        .pub-header .pub-logo img { height: 32px !important; }
        .pub-header .pub-cat { font-size: 15px; font-weight: 500; letter-spacing: .01em; padding: 0 13px; }
        .pub-header .pub-actions .pub-icon-btn { height: 46px; min-width: 46px; font-size: 15.5px; }
        .pub-header .pub-actions .pub-icon-btn svg { width: 22px; height: 22px; }
        @media (max-width: 1700px) { .pub-header .pub-cat { padding: 0 10px; } .pub-header .pub-login-label { display: none; } .pub-header .pub-cta, .pub-header.is-over .pub-cta { padding: 0 18px; } }
        @media (max-width: 1400px) { .pub-header .pub-header-inner, .pub-header.is-scrolled .pub-header-inner { height: 62px; padding: 0 9px 0 22px; gap: 12px; } .pub-header .pub-cat { font-size: 14.5px; padding: 0 7px; } .pub-header .pub-logo img { height: 30px !important; } .pub-header .pub-cta, .pub-header.is-over .pub-cta { height: 44px; padding: 0 16px; font-size: 14.5px; } }
        @media (max-width: 1260px) { .pub-header .pub-cta { display: none; } }
        @media (max-width: 1100px) { .pub-header .pub-cat { font-size: 14.5px; padding: 0 5px; } .pub-header .pub-header-inner { gap: 8px; } }
        .pub-header .pub-logo-dark { display: none !important; }
        .pub-header .pub-logo-light { display: block !important; }
        .pub-header .pub-cat { color: #F5F2EC; }
        .pub-header .pub-cat:hover, .pub-header .pub-cat.is-open, .pub-header .pub-cat.is-active { color: #fff; }
        .pub-header .pub-cat-sale { color: #FF9AA3; }
        .pub-header .pub-cat-sale:hover { color: #FFC2C8; }
        .pub-header .pub-actions .pub-icon-btn { color: #F0EDE8; border-radius: 999px; }
        .pub-header .pub-actions .pub-icon-btn:hover, .pub-header .pub-actions .pub-icon-btn.is-on { background: rgba(255,255,255,.12); }
        .pub-header .pub-count { box-shadow: none; }
        .pub-header .pub-cta, .pub-header.is-over .pub-cta { height: 44px; padding: 0 20px; font-size: 14.5px; font-weight: 700; margin-left: 8px; background: #E8B84B; color: #16171B; box-shadow: none; backdrop-filter: none; }
        .pub-header .pub-cta:hover { background: #F2C968; color: #16171B; }
        .pub-header .pub-mega { isolation: isolate; background: #F6F3EC; top: calc(100% + 8px); left: 16px; right: 16px; max-width: 1800px; margin: 0 auto; border: 1px solid rgba(22,23,27,.08); border-radius: 24px; overflow: hidden; }
        .pub-header .pub-mega::before { content: ''; position: absolute; left: 0; right: 0; top: -10px; height: 10px; }
        .pub-home .pub-main { padding-top: 36px !important; }
        @keyframes megaIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
        .pub-mega { animation: megaIn .3s cubic-bezier(.2,.7,.2,1) both !important; transform-origin: top; }
        .pub-mega-inner > * { animation: megaIn .45s cubic-bezier(.2,.7,.2,1) both; }
        .pub-mega-inner > .pub-brand-card { animation-fill-mode: backwards; }
        .pub-mega-inner > *:nth-child(2) { animation-delay: .06s; }
        .pub-mega-inner > *:nth-child(3) { animation-delay: .12s; }
        .pub-mega-grid > *, .pub-mega-side > a { animation: megaIn .4s cubic-bezier(.2,.7,.2,1) both; }
        .pub-mega-grid > *:nth-child(2), .pub-mega-side > a:nth-of-type(2) { animation-delay: .04s; } .pub-mega-grid > *:nth-child(3), .pub-mega-side > a:nth-of-type(3) { animation-delay: .08s; }
        .pub-mega-grid > *:nth-child(4) { animation-delay: .12s; } .pub-mega-grid > *:nth-child(5) { animation-delay: .16s; } .pub-mega-grid > *:nth-child(6) { animation-delay: .2s; } .pub-mega-grid > *:nth-child(7) { animation-delay: .24s; } .pub-mega-grid > *:nth-child(n+8) { animation-delay: .28s; }
        @media (prefers-reduced-motion: reduce) { .pub-mega, .pub-mega-inner > *, .pub-mega-grid > *, .pub-mega-side > a { animation: none !important; } .pub-ind, .pub-header, .pub-header-inner, .pub-bar-inner { transition: none; } }
        /* A quiet way into Produktguiden: plain text on a dark pill with a thin gold edge. */
        .pf-launch { position: fixed; right: 20px; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); z-index: 150; display: inline-flex; align-items: center; gap: 10px; min-height: 46px; padding: 0 18px; border-radius: 8px; border: 1px solid rgba(232,184,75,.55); background: #16171B; color: #F0EDE8; font-family: inherit; font-size: 14px; font-weight: 700; cursor: pointer; box-shadow: 0 12px 30px rgba(0,0,0,.35); opacity: 0; transform: translateY(12px); pointer-events: none; transition: opacity .3s ease, transform .3s ease, background .2s ease; }
        .pf-launch.is-on { opacity: 1; transform: none; pointer-events: auto; }
        .pf-launch:hover { background: #000; }
        .pf-launch svg { color: #E8B84B; }
        @media (max-width: 600px) { .pf-launch { right: 12px; min-height: 42px; padding: 0 14px; font-size: 13px; } }
        @media (prefers-reduced-motion: reduce) { .pf-launch { transition: none; } }
        .pub-mega-finder { width: 100%; background: none; border-left: none; border-right: none; border-top: none; cursor: pointer; font-family: inherit; text-align: left; }
        .pub-mega-finder > span { display: inline-flex; align-items: center; gap: 8px; color: #8A6410; }
        .pub-mm-finder { width: 100%; background: rgba(232,184,75,.14); border: none; border-radius: 10px; cursor: pointer; font-family: inherit; margin-bottom: 6px; color: #6E500C !important; font-weight: 700 !important; }
        .pub-facets svg { animation: facetDrift 60s ease-in-out infinite alternate; transform-origin: 30% 20%; }
        .pub-facets.is-dark svg { opacity: .22; mix-blend-mode: screen; }
        @keyframes facetDrift { from { transform: scale(1.02) translate3d(0, 0, 0); } to { transform: scale(1.1) translate3d(-2%, 1.5%, 0); } }
        @media (prefers-reduced-motion: reduce) { .pub-facets svg { animation: none; } }
        .pub-search { display: flex; align-items: center; border: 1px solid rgba(22,23,27,.14); border-radius: 12px; padding: 0 6px 0 14px; background: #fff; }
        .pub-search:focus-within { border-color: #E8B84B; }
        .pub-search input { flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: #16171B; font-size: 16px; padding: 14px 2px; font-family: inherit; }
        .pub-search input::placeholder { color: #8A8C93; }
        .pub-search button { background: none; border: none; color: #4A4D55; cursor: pointer; padding: 8px; display: flex; }
        .pub-searchpanel { border-top: 1px solid rgba(22,23,27,.07); background: #F4F1EB; padding: 26px 24px 28px; animation: fadeIn .15s ease; }
        .pub-searchpanel-form { max-width: 820px; margin: 0 auto; display: flex; align-items: center; gap: 14px; padding: 0 6px 0 18px; height: 60px; border-radius: 14px; background: #fff; border: 1px solid rgba(22,23,27,.12); color: #6B6E75; box-shadow: 0 8px 24px rgba(22,23,27,.06); }
        .pub-searchpanel-form:focus-within { border-color: #E8B84B; }
        .pub-searchpanel-form input { flex: 1; min-width: 0; height: 100%; background: transparent; border: none; outline: none; color: #16171B; font-size: 17px; font-family: inherit; }
        .pub-searchpanel-form input::placeholder { color: #8A8C93; }
        .pub-searchpanel-btn { height: 46px; padding: 0 22px; border-radius: 10px; border: none; background: #16171B; color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; font-family: inherit; }
        .pub-searchpanel-btn:hover { background: #E8B84B; color: #111; }
        .pub-searchpanel-tags { max-width: 820px; margin: 14px auto 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; color: #6B6E75; }
        .pub-searchpanel-tags a { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(22,23,27,.14); background: #fff; color: #2A2C31; text-decoration: none; }
        .pub-searchpanel-tags a:hover { border-color: #E8B84B; color: #000; }
        .pub-mega { position: absolute; left: 0; right: 0; top: 100%; background: #FBFAF7; border-top: 1px solid rgba(22,23,27,.07); border-bottom: 1px solid rgba(22,23,27,.08); box-shadow: 0 30px 60px rgba(22,23,27,.18); animation: fadeIn .15s ease; }
        .pub-mega-inner { max-width: 1320px; margin: 0 auto; padding: 30px 24px 34px; display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 48px; }
        .pub-mega-link.pub-mega-all { font-weight: 700; color: #16171B; } .pub-mega-link.pub-mega-all svg { opacity: 1; }
        .pub-mega-tabs { display: flex; align-items: center; gap: 4px; max-width: 1320px; margin: 0 auto; padding: 14px 24px 0; border-bottom: 1px solid rgba(22,23,27,.09); }
        .pub-mega-tab { position: relative; padding: 12px 16px 15px; background: none; border: none; font-family: inherit; font-size: 16px; font-weight: 600; color: #5E6168; cursor: pointer; white-space: nowrap; }
        .pub-mega-tab::after { content: ''; position: absolute; left: 16px; right: 16px; bottom: -1px; height: 2px; background: #A47712; transform: scaleX(0); transition: transform .25s cubic-bezier(.2,.7,.2,1); }
        .pub-mega-tab:hover, .pub-mega-tab.is-on { color: #16171B; }
        .pub-mega-tab.is-on::after { transform: scaleX(1); }
        .pub-mega-tabs-more { margin-left: auto; display: inline-flex; align-items: center; gap: 22px; }
        .pub-mega-tabs-more a { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; font-weight: 700; color: #16171B; text-decoration: none; }
        .pub-mega-tabs-more a:hover { text-decoration: underline; text-underline-offset: 3px; }
        .pub-mega-wrap .pub-mega-inner { padding-top: 24px; }
        .pub-mega-title { font-size: 11px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #8A6410; margin-bottom: 14px; }
        .pub-mega-side { display: flex; flex-direction: column; }
        .pub-mega-big { display: flex; align-items: center; justify-content: space-between; padding: 11px 0; font-size: 18px; font-weight: 700; color: #16171B; text-decoration: none; border-bottom: 1px solid rgba(22,23,27,.08); }
        .pub-mega-big:hover { color: #A47712; }
        .pub-mega-grid { display: grid; grid-template-columns: 1fr; }
        .pub-mega-link { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; font-size: 15.5px; font-weight: 500; color: #3A3D44; text-decoration: none; border-bottom: 1px solid rgba(22,23,27,.06); }
        .pub-mega-link svg { opacity: 0; transition: opacity .15s, transform .15s; }
        .pub-mega-link.is-peek { color: #000; font-weight: 700; }
        .pub-mega-link.is-peek svg { opacity: 1; transform: translateX(2px); color: #A47712; }
        .pub-mega-peek { min-width: 0; max-width: 880px; }
        .pub-mega-peek .pub-mega-title span { color: #8B8E95; font-weight: 600; letter-spacing: .06em; }
        .pub-mega-peek-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; min-height: 212px; animation: fadeIn .2s ease; }
        .pub-mega-prod { display: flex; flex-direction: column; text-decoration: none; color: #16171B; min-width: 0; }
        .pub-mega-prod-img { position: relative; isolation: isolate; display: flex; align-items: center; justify-content: center; aspect-ratio: 1 / 1; margin-bottom: 10px; border-radius: 8px; background: radial-gradient(75% 75% at 50% 45%, #fff 0%, #F2EFE9 100%); box-sizing: border-box; overflow: hidden; }
        .pub-mega-prod-glow { position: absolute; z-index: -1; left: 12%; top: 14%; width: 76%; height: 76%; object-fit: contain; pointer-events: none; filter: blur(30px) saturate(2.1); opacity: .38; transform: scale(1.12); transition: opacity .35s ease; }
        .pub-mega-prod-floor { position: absolute; z-index: -1; left: 22%; right: 22%; bottom: 6.5%; height: 7%; border-radius: 50%; background: radial-gradient(closest-side, rgba(30,32,37,.28), rgba(30,32,37,0)); }
        .pub-mega-prod-pic { width: 80%; height: 80%; min-height: 0; object-fit: contain; transition: transform .35s ease; filter: drop-shadow(0 12px 14px rgba(0,0,0,.14)); }
        .pub-mega-prod:hover .pub-mega-prod-pic { transform: scale(1.05) translateY(-2px); }
        .pub-mega-prod:hover .pub-mega-prod-glow { opacity: .55; }
        .pub-mega-prod small { font-size: 10.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #8B8E95; }
        .pub-mega-prod b { font-size: 14px; font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .pub-mega-prod:hover b { text-decoration: underline; text-underline-offset: 3px; }
        .pub-mega-empty { grid-column: 1 / -1; margin: 0; font-size: 14px; color: #5E6168; }
        .pub-mega-peek .pub-brand-more { margin-top: 16px; text-decoration: none; }
        .pub-mega-card { position: relative; display: block; border-radius: 8px; overflow: hidden; min-height: 200px; text-decoration: none; }
        .pub-mega-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .4s; }
        .pub-mega-card:hover img { transform: scale(1.05); }
        .pub-mega-card::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,.85), rgba(0,0,0,.1) 65%); }
        .pub-mega-card-text { position: absolute; left: 18px; right: 18px; bottom: 16px; z-index: 1; display: flex; flex-direction: column; gap: 2px; color: #fff; }
        .pub-mega-card-text small { font-size: 12px; color: #E8B84B; font-weight: 700; }
        .pub-mega-card-text strong { font-size: 20px; font-weight: 800; letter-spacing: -.01em; }
        .pub-mega-brands { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .pub-brand-card { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; padding: 24px; border-radius: 10px; background: #fff; border: 1px solid rgba(22,23,27,.08); text-decoration: none; color: #5E6168; font-size: 14px; line-height: 1.55; min-height: 150px; }
        .pub-brand-card:hover { border-color: rgba(232,184,75,.45); }
        .pub-brand-card { position: relative; overflow: hidden; }
        .pub-brand-card > * { position: relative; z-index: 1; }
        @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
          .pub-brand-card { transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform .35s cubic-bezier(.2,.7,.2,1), border-color .25s ease, box-shadow .25s ease; }
          .pub-brand-card:hover { transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) translateY(-4px); transition: transform .12s linear, border-color .25s ease, box-shadow .25s ease; box-shadow: 0 18px 36px -22px rgba(22,23,27,.35); }
          .pub-brand-card::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity .3s; background: radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), rgba(232,184,75,.2), rgba(232,184,75,0) 55%); }
          .pub-brand-card:hover::after { opacity: 1; }
        }
        .pub-brand-more { margin-top: auto; display: inline-flex; align-items: center; gap: 6px; color: #8A6410; font-weight: 700; font-size: 13px; }
        .pub-pill { display: inline-flex; align-items: center; gap: 7px; margin-left: 8px; padding: 7px 16px; border-radius: 999px; background: linear-gradient(#2A2A2F, #1B1B1F); border: 1px solid rgba(255,255,255,.14); box-shadow: inset 0 1px 0 rgba(255,255,255,.08); color: #EDEDEA; font-size: 14px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; font-family: inherit; }
        .pub-pill:hover { border-color: rgba(255,255,255,.3); }
        .pub-pill-sale { margin-left: auto; }
        .pub-pill-sale i { width: 9px; height: 9px; border-radius: 50%; background: #FF4D5E; box-shadow: 0 0 10px #FF4D5E; display: inline-block; }
        .pub-drop { position: absolute; top: calc(100% + 6px); background: #fff; border: 1px solid rgba(22,23,27,.1); border-radius: 12px; box-shadow: 0 16px 40px rgba(22,23,27,.16); overflow: hidden; z-index: 999; }
        .pub-drop-item { display: flex; align-items: center; gap: 9px; width: 100%; padding: 12px 16px; background: transparent; border: none; font-size: 14px; color: #16171B; cursor: pointer; text-align: left; text-decoration: none; font-family: inherit; box-sizing: border-box; }
        .pub-drop-item:hover { background: rgba(22,23,27,.05); }
        .pub-burger { display: none; }
        @media (max-width: 1180px) { .pub-hide-md { display: none !important; } .pub-mega-inner { grid-template-columns: 210px minmax(0, 1fr); gap: 32px; } .pub-mega-peek-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .pub-mega-prod:nth-child(4) { display: none; } .pub-cat { padding: 0 8px; font-size: 14.5px; } }
        .pub-main { padding-top: 112px; }
        .pub-mobile-menu { position: fixed; top: 64px; left: 0; right: 0; bottom: 0; background: #FBFAF7; z-index: 199; padding: 16px 20px 40px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; animation: fadeIn .15s ease; }
        .pub-mm-title { font-size: 11px; font-weight: 800; color: #8A6410; text-transform: uppercase; letter-spacing: .12em; margin: 14px 4px 4px; }
        .pub-mm-link { display: flex; align-items: center; justify-content: space-between; padding: 14px 12px; border-bottom: 1px solid rgba(22,23,27,.07); color: #16171B; font-size: 16px; font-weight: 500; text-decoration: none; }
        .pub-mm-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 15px 20px; margin-top: 8px; border-radius: 10px; background: transparent; border: 1px solid rgba(22,23,27,.16); color: #16171B; font-size: 16px; font-weight: 700; cursor: pointer; font-family: inherit; }
        .pub-mm-btn.is-gold { background: #E8B84B; border-color: #E8B84B; color: #111; }
        @media (max-width: 1020px) {
          .pub-header-inner { grid-template-columns: auto 1fr; height: 64px; gap: 12px; padding: 0 14px; }
          .pub-bar-inner { height: 32px; gap: 18px; padding: 0 12px; }
          .pub-cats { display: none; }
          .pub-hide-sm { display: none !important; }
          .pub-burger { display: inline-flex; }
          .pub-main { padding-top: 96px; }
          .pub-mobile-menu { top: 96px !important; }
          .pub-home .pub-main { padding-top: 32px !important; }
          .pub-header.is-scrolled .pub-header-inner { height: 64px; }
          .pub-header, .pub-header.is-over, .pub-header.is-scrolled { padding: 0 10px; }
          .pub-bar { margin: 0 -10px; }
          .pub-header .pub-header-inner, .pub-header.is-scrolled .pub-header-inner { margin-top: 8px; height: 58px; padding: 0 8px 0 18px; }
          .pub-header .pub-logo img { height: 30px !important; }
          .pub-main { padding-top: 104px; }
          .pub-mobile-menu { top: 100px !important; }
        }
        @media (max-width: 600px) {
          .pub-hide-xs { display: none !important; }
          .pub-bar-usp { font-size: 12px; }
        }
        @media (max-width: 1320px) and (min-width: 1021px) { .pub-login-label { display: none; } .pub-user-name { max-width: 90px; } }
        .pl-pop { animation: pl-pop .45s cubic-bezier(.3,1.4,.5,1); }
        @keyframes pl-pop {
          0% { transform: scale(1); } 35% { transform: scale(1.18); } 65% { transform: scale(.96); } 100% { transform: scale(1); }
        }
        @media (prefers-reduced-motion: reduce) { .pl-pop { animation: none; } }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
    </CartContext.Provider>
  )
}
