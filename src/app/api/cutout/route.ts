import { NextRequest, NextResponse } from 'next/server'
import { cutout } from '@/lib/cutout'

// GET /api/cutout?u=<product picture in Supabase Storage>
// Returns the picture standing free (white studio background removed), scaled
// down and cached, so every product can stand on the webshop's dark stage.
export const runtime = 'nodejs'

const STORAGE = `${(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')}/storage/v1/object/public/`

export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get('u') || ''
  // Only the shop's own public pictures: this route must not fetch anything else.
  if (!STORAGE.startsWith('http') || !u.startsWith(STORAGE) || u.includes('..')) return new NextResponse('Bad request', { status: 400 })
  try {
    const res = await fetch(u, { cache: 'no-store' })
    if (!res.ok) return NextResponse.redirect(u, 302)
    const src = Buffer.from(await res.arrayBuffer())
    if (src.length > 12 * 1024 * 1024) return NextResponse.redirect(u, 302)
    const png = await cutout(src)
    return new NextResponse(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=604800' },
    })
  } catch {
    return NextResponse.redirect(u, 302)   // show the original rather than nothing
  }
}
