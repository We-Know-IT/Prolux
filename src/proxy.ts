import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cookieDomainForHost } from '@/lib/supabase/cookie-domain'
import { userRole } from '@/lib/roles'

// Same codebase, same deployment — split crm/admin from the webshop by hostname.
const CRM_HOSTS = ['crm.proluxshine.com']
const WWW_HOSTS = ['proluxshine.com', 'www.proluxshine.com']

// Paths allowed to load on crm.proluxshine.com without a redirect.
// Admin/CMS lives here too — Bashar's team manages products, orders etc.
// from crm.proluxshine.com, and since it's the same Supabase database,
// changes show up on www.proluxshine.com immediately.
const CRM_ALLOWED_PREFIXES = ['/crm', '/admin', '/login', '/auth', '/reset-password']

// Until the new webshop is published on www (set NEXT_PUBLIC_WEBSHOP_ON_WWW=true
// in Vercel then), it can be viewed on crm.proluxshine.com: /webbshop opens it,
// and a cookie keeps "/" on the webshop until the user goes back to admin/CRM.
const WEBSHOP_ON_WWW = process.env.NEXT_PUBLIC_WEBSHOP_ON_WWW === 'true'
const SHOP_PREVIEW_COOKIE = 'shop_preview'

export async function proxy(request: NextRequest) {
  const host = request.headers.get('host')?.toLowerCase().split(':')[0] ?? ''
  const { pathname, search } = request.nextUrl

  // Local dev / preview deployments (e.g. *.vercel.app) skip domain routing.
  const isCrmHost = CRM_HOSTS.includes(host)
  const isWwwHost = WWW_HOSTS.includes(host)

  if (isCrmHost && !WEBSHOP_ON_WWW && pathname === '/webbshop') {
    const res = NextResponse.redirect(new URL('/', request.url))
    res.cookies.set(SHOP_PREVIEW_COOKIE, '1', { path: '/', sameSite: 'lax', secure: true, httpOnly: true })
    return res
  }

  if (isCrmHost && WEBSHOP_ON_WWW) {
    const allowed = pathname === '/' || CRM_ALLOWED_PREFIXES.some(p => pathname.startsWith(p))
    if (!allowed) {
      return NextResponse.redirect(new URL(`https://www.proluxshine.com${pathname}${search}`))
    }
  }

  if (isWwwHost && (pathname.startsWith('/crm') || pathname.startsWith('/admin'))) {
    return NextResponse.redirect(new URL(`https://crm.proluxshine.com${pathname}${search}`))
  }

  let supabaseResponse = NextResponse.next({ request })

  const cookieDomain = cookieDomainForHost(host)
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, cookieDomain ? { ...options, domain: cookieDomain } : options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const role: string | undefined = userRole(user)

  // crm.proluxshine.com/ → each role's own start page (admins: admin Översikt),
  // unless the webshop preview is open.
  const shopPreview = isCrmHost && !WEBSHOP_ON_WWW && request.cookies.get(SHOP_PREVIEW_COOKIE)?.value === '1'
  if (isCrmHost && pathname === '/' && !shopPreview) {
    const start = !user ? '/login' : role === 'admin' ? '/admin/dashboard' : role === 'crm' ? '/crm/dashboard' : '/login'
    return NextResponse.redirect(new URL(start, request.url))
  }

  // Redirect logged-in users away from login
  if (pathname === '/login' && user) {
    if (role === 'admin') return NextResponse.redirect(new URL('/admin/dashboard', request.url))
    if (role === 'crm')   return NextResponse.redirect(new URL('/crm/dashboard', request.url))
    return NextResponse.redirect(new URL('/portal', request.url))
  }

  // Protect all app routes
  const protectedPaths = ['/portal', '/admin', '/crm']
  const isProtected = protectedPaths.some(p => pathname.startsWith(p))
  if (isProtected && !user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Role-based access control
  if (user && pathname.startsWith('/admin') && role !== 'admin') {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  if (user && pathname.startsWith('/crm') && role !== 'admin' && role !== 'crm') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (isCrmHost) {
    // Back in admin/CRM: "/" leads to the start page again.
    if (shopPreview && (pathname.startsWith('/admin') || pathname.startsWith('/crm'))) supabaseResponse.cookies.delete(SHOP_PREVIEW_COOKIE)
    // The webshop preview on the CRM address is not for search engines.
    supabaseResponse.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }
  return supabaseResponse
}

// Static files from /public (images, the PWA manifest, service worker and
// offline page) skip the proxy: browsers fetch the manifest without cookies,
// so running auth on it would hand them the login page instead.
export const config = {
  matcher: ['/((?!api/cutout|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|json|html)$).*)'],
}
