'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getSiteContent, saveSiteContent } from '@/lib/site-content'
import { userRole } from '@/lib/roles'
import { Pencil, Check, Undo2, X, ImageUp, Type, Images } from 'lucide-react'
import { FONT_OPTIONS, DEFAULT_THEME, googleFontsHref, type SiteTheme } from '@/lib/site-fonts'
import { STOCK_LIBRARY } from '@/lib/stock-images'

// Inline editing of the webshop for admins ("Redigera sida").
// Content is the same site_content rows that Admin > Innehåll edits; pages
// read it through useSiteContent(), mark editable text with <EditableText>
// and images with <EditableImage>. Nothing is written until "Spara".

type Docs = Record<string, unknown>

interface Ctx {
  isAdmin: boolean
  editing: boolean
  docs: Docs
  dirty: string[]
  load: (id: string, fallback: unknown) => void
  update: (id: string, path: string, value: unknown) => void
}

const SiteEditContext = createContext<Ctx | null>(null)

// Immutable set of a dotted path such as "hero.0.heading".
function setPath(obj: unknown, path: string[], value: unknown): unknown {
  if (path.length === 0) return value
  const [key, ...rest] = path
  const isIndex = /^\d+$/.test(key)
  const base = (obj ?? (isIndex ? [] : {})) as Record<string, unknown> | unknown[]
  const copy: any = Array.isArray(base) ? [...base] : { ...base }
  copy[isIndex ? Number(key) : key] = setPath(copy[isIndex ? Number(key) : key], rest, value)
  return copy
}

// Saved content merged over the defaults, so fields added later (e.g. the
// trust strip) exist even in rows saved before them.
function withDefaults(data: unknown, fallback: unknown) {
  if (data && typeof data === 'object' && !Array.isArray(data) && fallback && typeof fallback === 'object' && !Array.isArray(fallback)) {
    return { ...(fallback as object), ...(data as object) }
  }
  return data ?? fallback
}

export function SiteEditProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false)
  const [editing, setEditing] = useState(false)
  const [docs, setDocs]       = useState<Docs>({})
  const [saved, setSaved]     = useState<Docs>({})
  const [saving, setSaving]   = useState(false)
  const [message, setMessage] = useState('')
  const loading = useRef(new Set<string>())
  const [fontsOpen, setFontsOpen] = useState(false)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getUser().then(({ data: { user } }) => setIsAdmin(userRole(user) === 'admin'))
    const { data: { subscription } } = sb.auth.onAuthStateChange((_e, session) => {
      const admin = userRole(session?.user) === 'admin'
      setIsAdmin(admin)
      if (!admin) setEditing(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  const load = useCallback((id: string, fallback: unknown) => {
    if (loading.current.has(id)) return
    loading.current.add(id)
    getSiteContent(id, fallback).then(data => {
      const value = withDefaults(data, fallback)
      setDocs(d => (id in d ? d : { ...d, [id]: value }))
      setSaved(s => ({ ...s, [id]: value }))
    })
  }, [])

  const update = useCallback((id: string, path: string, value: unknown) => {
    setDocs(d => ({ ...d, [id]: setPath(d[id], path.split('.'), value) }))
  }, [])

  const dirty = useMemo(() => Object.keys(docs).filter(id => docs[id] !== saved[id]), [docs, saved])

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirty.length) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty.length])

  function flash(msg: string) { setMessage(msg); setTimeout(() => setMessage(''), 3500) }

  async function save() {
    setSaving(true)
    for (const id of dirty) {
      const { error } = await saveSiteContent(id, docs[id])
      if (error) { setSaving(false); flash('Kunde inte spara. Försök igen.'); return }
      setSaved(s => ({ ...s, [id]: docs[id] }))
    }
    setSaving(false)
    flash('Sparat – ändringarna syns nu för alla besökare')
  }

  function discard() {
    setDocs(d => ({ ...d, ...Object.fromEntries(dirty.map(id => [id, saved[id]])) }))
    flash('Ändringarna är ångrade')
  }

  const value: Ctx = { isAdmin, editing: isAdmin && editing, docs, dirty, load, update }

  return (
    <SiteEditContext.Provider value={value}>
      {children}
      {isAdmin && (
        <div role="toolbar" aria-label="Redigera sidan"
          style={{ position: 'fixed', left: '50%', bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)', zIndex: 2000,
            display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 'calc(100vw - 32px)',
            background: '#111418', color: '#F0EDE8', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, padding: '8px 10px',
            boxShadow: '0 10px 30px rgba(0,0,0,.35)', fontFamily: 'var(--font-sans, system-ui)', fontSize: 13 }}>
          {!editing ? (
            <button onClick={() => setEditing(true)} style={btn('#E8B84B', '#111')}><Pencil size={14} /> Redigera sida</button>
          ) : (
            <>
              <span style={{ padding: '0 6px', color: 'rgba(240,237,232,.85)' }}>
                {message || (dirty.length ? `${dirty.length === 1 ? '1 del' : `${dirty.length} delar`} ändrade` : 'Dubbelklicka på en markerad text för att ändra den')}
              </span>
              {dirty.length > 0 && (
                <>
                  <button onClick={discard} disabled={saving} style={btn('transparent', '#F0EDE8', true)}><Undo2 size={14} /> Ångra ändringar</button>
                  <button onClick={save} disabled={saving} style={btn('#E8B84B', '#111')}><Check size={14} /> {saving ? 'Sparar…' : 'Spara'}</button>
                </>
              )}
              <button onClick={() => { load('theme', DEFAULT_THEME); setFontsOpen(o => !o) }} aria-expanded={fontsOpen} style={btn(fontsOpen ? '#2A2F3A' : 'transparent', '#F0EDE8', true)}><Type size={14} /> Typsnitt</button>
              <button onClick={() => { if (!dirty.length) setEditing(false); else flash('Spara eller ångra först') }}
                aria-label="Avsluta redigering" style={btn('transparent', '#F0EDE8', true)}><X size={14} /> Avsluta</button>
            </>
          )}
        </div>
      )}
      {isAdmin && editing && fontsOpen && (
        <FontPanel theme={(docs.theme as SiteTheme) ?? DEFAULT_THEME} onChange={(k, v) => update('theme', k, v)} onClose={() => setFontsOpen(false)} />
      )}
      {isAdmin && editing && (
        <style>{`
          [data-site-edit] { outline: 1.5px dashed rgba(201,151,26,.7); outline-offset: 3px; border-radius: 3px; cursor: text; }
          [data-site-edit]:hover { outline-color: #C9971A; background: rgba(232,184,75,.08); }
          [data-site-edit][contenteditable="true"], [data-site-edit][contenteditable="plaintext-only"] { outline: 2px solid #C9971A; background: rgba(232,184,75,.12); }
        `}</style>
      )}
    </SiteEditContext.Provider>
  )
}

function btn(bg: string, color: string, outlined = false): React.CSSProperties {
  return { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 9, background: bg, color,
    border: outlined ? '1px solid rgba(255,255,255,.2)' : 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }
}

function useSiteEdit() {
  return useContext(SiteEditContext)
}

// A site_content row for a page: the saved content (merged over `fallback`),
// including any unsaved edits while "Redigera sida" is on.
export function useSiteContent<T>(id: string, fallback: T): T {
  const ctx = useSiteEdit()
  const [own, setOwn] = useState<T>(fallback)
  useEffect(() => {
    if (ctx) ctx.load(id, fallback)
    else getSiteContent(id, fallback).then(d => setOwn(withDefaults(d, fallback) as T))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ctx) return own
  return (ctx.docs[id] as T) ?? fallback
}

// Text from site_content that admins can edit in place. Renders plain text
// (inheriting the surrounding style) unless "Redigera sida" is on.
export function EditableText({ doc, path, value, multiline = false }: {
  doc: string
  path: string
  value: string
  multiline?: boolean
}) {
  const ctx = useSiteEdit()
  const [active, setActive] = useState(false)
  const [version, setVersion] = useState(0)
  const ref = useRef<HTMLSpanElement>(null)
  const touch = useRef(false)

  useEffect(() => {
    if (!active || !ref.current) return
    const el = ref.current
    el.focus()
    const range = document.createRange()
    range.selectNodeContents(el)
    const sel = window.getSelection()
    sel?.removeAllRanges(); sel?.addRange(range)
  }, [active])

  if (!ctx?.editing) return <>{value}</>

  function commit() {
    const el = ref.current
    if (!el) return
    let text = el.innerText.replace(/ /g, ' ')
    text = multiline ? text.replace(/\n{3,}/g, '\n\n').trim() : text.replace(/\s*\n\s*/g, ' ').trim()
    setActive(false)
    setVersion(v => v + 1)   // remount so React owns the text again
    if (text !== value) ctx!.update(doc, path, text)
  }

  function cancel() {
    setActive(false)
    setVersion(v => v + 1)
  }

  return (
    <span
      key={version}
      ref={ref}
      data-site-edit=""
      title={active ? undefined : 'Dubbelklicka för att ändra'}
      contentEditable={active ? ('plaintext-only' as unknown as boolean) : false}
      suppressContentEditableWarning
      role={active ? 'textbox' : undefined}
      aria-multiline={active ? multiline : undefined}
      onPointerDown={e => { touch.current = e.pointerType === 'touch' }}
      // Links and buttons around the text must not fire while editing.
      onClick={e => {
        e.preventDefault(); e.stopPropagation()
        if (!active && (touch.current || e.detail >= 2)) setActive(true)
      }}
      onDoubleClick={e => { e.preventDefault(); e.stopPropagation(); if (!active) setActive(true) }}
      onBlur={() => { if (active) commit() }}
      onKeyDown={e => {
        if (!active) return
        if (e.key === 'Escape') { e.preventDefault(); cancel() }
        if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) { e.preventDefault(); ref.current?.blur() }
      }}
      style={{ whiteSpace: multiline ? 'pre-line' : undefined }}
    >
      {value}
    </span>
  )
}

// A text that admins can edit in place on any public page: the saved value
// at `path` in the `doc` document, or `fallback` until one is saved.
// Wording the site no longer uses. A stored copy of one of these is an old
// default that was saved along with another edit, so the current default wins.
const RETIRED_TEXT = new Set(['Återförsäljare & proffs', 'Bli återförsäljare', 'Bli återförsäljare av Frescura och Virtus'])
export const currentText = (stored: unknown, fallback: string): string =>
  typeof stored === 'string' && !RETIRED_TEXT.has(stored.trim()) ? stored : fallback

export function SiteText({ doc, path, fallback, multiline }: { doc: string; path: string; fallback: string; multiline?: boolean }) {
  const data = useSiteContent<Record<string, unknown>>(doc, {})
  const v = path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), data)
  return <EditableText doc={doc} path={path} value={currentText(v, fallback)} multiline={multiline} />
}

// "Byt bild" button over an image from site_content. Place it inside a
// positioned container; it only shows while "Redigera sida" is on.
// Buckets whose pictures are offered under "Egna bilder" in the image bank.
const OWN_IMAGE_BUCKETS = ['hero-images', 'category-images', 'om-oss-images']
type OwnImage = { url: string; name: string; at: string }

async function listOwnImages(): Promise<OwnImage[]> {
  const sb = createClient()
  const lists = await Promise.all(OWN_IMAGE_BUCKETS.map(async b => {
    const { data } = await sb.storage.from(b).list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })
    return (data || [])
      .filter(o => o.id && /\.(jpe?g|png|webp|gif|avif)$/i.test(o.name))
      .map(o => ({ url: sb.storage.from(b).getPublicUrl(o.name).data.publicUrl, name: o.name, at: o.created_at || '' }))
  }))
  return lists.flat().sort((a, b) => b.at.localeCompare(a.at))
}

export function EditableImage({ doc, path, bucket, top = 10 }: { doc: string; path: string; bucket: string; top?: number }) {
  const ctx = useSiteEdit()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [library, setLibrary] = useState(false)
  const [own, setOwn] = useState<OwnImage[] | null>(null)
  const input = useRef<HTMLInputElement>(null)
  if (!ctx?.editing) return null

  async function upload(file: File): Promise<string | null> {
    setBusy(true); setError('')
    const sb = createClient()
    const name = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    const { error: err } = await sb.storage.from(bucket).upload(name, file, { upsert: false })
    setBusy(false)
    if (err) { setError('Uppladdningen misslyckades'); return null }
    const url = sb.storage.from(bucket).getPublicUrl(name).data.publicUrl
    ctx!.update(doc, path, url)
    return url
  }

  function openLibrary() {
    setLibrary(true)
    listOwnImages().then(setOwn).catch(() => setOwn([]))
  }

  const pick = (url: string) => { ctx!.update(doc, path, url); setLibrary(false) }
  const tile: React.CSSProperties = { padding: 0, border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, overflow: 'hidden', background: '#000', cursor: 'pointer', textAlign: 'left', color: '#F0EDE8' }

  return (
    // The buttons often sit inside a link (category tiles): keep clicks from
    // following it – but let the hidden file input open its file picker.
    <div onClick={e => { if (e.target !== input.current) e.preventDefault(); e.stopPropagation() }}
      style={{ position: 'absolute', top, right: 10, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button type="button" onClick={() => input.current?.click()} disabled={busy}
        style={{ ...btn('#111418', '#F0EDE8', true), boxShadow: '0 4px 14px rgba(0,0,0,.35)' }}>
        <ImageUp size={14} /> {busy ? 'Laddar upp…' : 'Byt bild'}
      </button>
      <button type="button" onClick={openLibrary}
        style={{ ...btn('#111418', '#F0EDE8', true), boxShadow: '0 4px 14px rgba(0,0,0,.35)' }}>
        <Images size={14} /> Bildbank
      </button>
      {library && (
        <div role="dialog" aria-label="Bildbank" onClick={() => setLibrary(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 'min(920px, 100%)', maxHeight: '86vh', overflowY: 'auto', background: '#111418', color: '#F0EDE8', borderRadius: 14, border: '1px solid rgba(255,255,255,.12)', padding: 18, fontFamily: 'system-ui, sans-serif' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <strong style={{ fontSize: 16 }}>Bildbank</strong>
              <span style={{ fontSize: 12, color: 'rgba(240,237,232,.6)' }}>Klicka på en bild för att välja den, tryck sedan Spara</span>
              <button onClick={() => setLibrary(false)} aria-label="Stäng" style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#F0EDE8', cursor: 'pointer', display: 'flex' }}><X size={18} /></button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0 10px' }}>
              <strong style={{ fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: 'rgba(240,237,232,.75)' }}>Egna bilder</strong>
              <button type="button" disabled={busy} onClick={() => input.current?.click()}
                style={{ ...btn('#E8B84B', '#111', true), marginLeft: 'auto' }}>
                <ImageUp size={14} /> {busy ? 'Laddar upp…' : 'Ladda upp bild'}
              </button>
            </div>
            {own === null
              ? <p style={{ fontSize: 13, color: 'rgba(240,237,232,.6)', margin: '0 0 18px' }}>Hämtar bilder…</p>
              : own.length === 0
                ? <p style={{ fontSize: 13, color: 'rgba(240,237,232,.6)', margin: '0 0 18px' }}>Inga egna bilder ännu. Ladda upp en så hamnar den här och kan användas överallt på sidan.</p>
                : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, marginBottom: 20 }}>
                    {own.map(img => (
                      <button key={img.url} onClick={() => pick(img.url)} style={tile} title={img.name}>
                        <img src={img.url} alt="" loading="lazy" style={{ display: 'block', width: '100%', aspectRatio: '16 / 10', objectFit: 'cover' }} />
                      </button>
                    ))}
                  </div>}

            <strong style={{ display: 'block', fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: 'rgba(240,237,232,.75)', margin: '6px 0 10px' }}>Fria bilder (Pexels)</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
              {STOCK_LIBRARY.map(img => (
                <button key={img.url} onClick={() => pick(img.url)} style={tile}>
                  <img src={img.thumb} alt="" style={{ display: 'block', width: '100%', aspectRatio: '16 / 10', objectFit: 'cover' }} />
                  <span style={{ display: 'block', padding: '7px 9px', fontSize: 12 }}>{img.label}</span>
                </button>
              ))}
            </div>
            {error && <p style={{ color: '#FF8A8A', fontSize: 13, margin: '12px 0 0' }}>{error}</p>}
          </div>
        </div>
      )}
      {error && !library && <span style={{ background: '#111418', color: '#FF8A8A', fontSize: 12, padding: '3px 8px', borderRadius: 6 }}>{error}</span>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden
        onChange={e => { const f = e.target.files?.[0]; if (f) upload(f).then(url => { if (url && library) setLibrary(false) }); e.target.value = '' }} />
    </div>
  )
}

// True while an admin has "Redigera sida" on (e.g. to pause the hero slider).
// Changes a value in a site_content document (saved with the toolbar's Spara).
export function useSiteUpdater() {
  return useSiteEdit()?.update
}

export function useIsEditingSite() {
  return !!useSiteEdit()?.editing
}


// Redigera sida → Typsnitt: pick the font for headings and for text. The
// change shows on the page at once and is saved with "Spara" like the texts.
function FontPanel({ theme, onChange, onClose }: { theme: SiteTheme; onChange: (key: 'heading' | 'body', id: string) => void; onClose: () => void }) {
  const col = (key: 'heading' | 'body', title: string) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(240,237,232,.6)', marginBottom: 8 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '46vh', overflowY: 'auto', paddingRight: 4 }}>
        {FONT_OPTIONS.filter(f => key === 'heading' || !/bara rubriker|– rubriker/.test(f.note)).map(f => {
          const on = (theme[key] || 'inter') === f.id
          return (
            <button key={f.id} onClick={() => onChange(key, f.id)} aria-pressed={on}
              style={{ textAlign: 'left', padding: '9px 12px', borderRadius: 9, cursor: 'pointer', background: on ? 'rgba(232,184,75,.16)' : 'rgba(255,255,255,.03)', border: `1px solid ${on ? '#E8B84B' : 'rgba(255,255,255,.08)'}`, color: '#F0EDE8' }}>
              <span style={{ display: 'block', fontFamily: f.family, fontSize: key === 'heading' ? 22 : 16, fontWeight: key === 'heading' ? 800 : 400, lineHeight: 1.2 }}>{key === 'heading' ? 'Glans som håller' : 'Proffsprodukter för bilvård'}</span>
              <span style={{ display: 'block', fontSize: 11, color: 'rgba(240,237,232,.6)', marginTop: 3 }}>{f.label} · {f.note}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
  return (
    <div role="dialog" aria-label="Typsnitt"
      style={{ position: 'fixed', left: '50%', bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)', zIndex: 2001, width: 'min(640px, calc(100vw - 24px))',
        background: '#111418', color: '#F0EDE8', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, padding: 16, boxShadow: '0 16px 40px rgba(0,0,0,.5)', fontFamily: 'system-ui, sans-serif' }}>
      {/* All choices shown in their own font */}
      <link rel="stylesheet" href={googleFontsHref(FONT_OPTIONS.map(f => f.id))} />
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
        <strong style={{ fontSize: 15 }}>Typsnitt</strong>
        <span style={{ fontSize: 12, color: 'rgba(240,237,232,.6)', marginLeft: 10 }}>Syns direkt på sidan – tryck Spara för att behålla</span>
        <button onClick={onClose} aria-label="Stäng" style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#F0EDE8', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={16} /></button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {col('heading', 'Rubriker')}
        {col('body', 'Brödtext')}
      </div>
    </div>
  )
}
