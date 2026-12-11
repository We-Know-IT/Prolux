// The address of a product picture standing free (see /api/cutout). Pictures
// that are not in the shop's own storage are returned unchanged.
const STORAGE = `${(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')}/storage/v1/object/public/`

export function cutoutSrc(url?: string | null): string {
  if (!url) return ''
  return STORAGE.startsWith('http') && url.startsWith(STORAGE) ? `/api/cutout?u=${encodeURIComponent(url)}` : url
}
