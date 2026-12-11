'use client'
import { ImportProductsButton } from '@/components/products/ImportProducts'
import React, { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { fmt } from '@/lib/utils'
import { X, Pencil, Trash2, Plus, Package, Search, Upload, Loader, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { userRole } from '@/lib/roles'

const imgBtn = (off: boolean): React.CSSProperties => ({
  minWidth: 34, height: 34, borderRadius: 7, border: '1px solid var(--line)', background: 'var(--bg3)',
  color: 'var(--text2)', cursor: off ? 'default' : 'pointer', opacity: off ? .35 : 1,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
})

const EMPTY_FORM = {
  name: '', sku: '', category_id: '', brand: 'Frescura', description: '',
  list_price: '', unit: '25 kg', stock_qty: '', active: true,
  badge: '', sort_order: '', image_url: '', images: [] as string[],
}

const BRANDS = ['Frescura', 'Virtus', 'ProLuxShine']
const UNITS  = ['25 kg', '10 kg', '5 kg', '1 kg', '1 L', '500 mL', '200 mL', '50 mL', 'st']
const BADGES = [{ value: '', label: 'Ingen' }, { value: 'top', label: 'Bestseller' }, { value: 'new', label: 'Nyhet' }, { value: 'sale', label: 'Rea' }]

function label(s: string) {
  return <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase' as const, letterSpacing: '.06em', marginBottom: 6 }}>{s}</label>
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', background: 'var(--bg3)',
  border: '1px solid var(--line)', borderRadius: 6, color: 'var(--text)',
  fontFamily: 'var(--font-sans)', fontSize: 14, outline: 'none', boxSizing: 'border-box',
}

export default function AdminProducts() {
  const [products, setProducts]     = useState<any[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [search, setSearch]         = useState('')
  const [catFilter, setCatFilter]   = useState('')
  const [showModal, setShowModal]   = useState(false)
  const [editId, setEditId]         = useState<string | null>(null)
  const [form, setForm]             = useState({ ...EMPTY_FORM })
  const [saving, setSaving]         = useState(false)
  const [toast, setToast]           = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [canEdit, setCanEdit]       = useState(false)
  const [imgUploading, setImgUploading] = useState(false)
  const [imgUrl, setImgUrl] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { load(); checkUser() }, [])

  async function checkUser() {
    const sb = createClient()
    const { data: { user } } = await sb.auth.getUser()
    setCanEdit(userRole(user) === 'admin')
  }

  async function load() {
    const sb = createClient()
    const [{ data: p }, { data: c }] = await Promise.all([
      sb.from('products').select('*').order('sort_order').order('name'),
      sb.from('categories').select('id,name').order('name'),
    ])
    setProducts(p || [])
    // dedupe categories by id
    const seen = new Set<string>()
    setCategories((c || []).filter(x => { if (seen.has(x.id)) return false; seen.add(x.id); return true }))
  }

  function openCreate() {
    setEditId(null)
    setForm({ ...EMPTY_FORM })
    setShowModal(true)
  }

  function openEdit(p: any) {
    setEditId(p.id)
    setForm({
      name: p.name || '', sku: p.sku || '', category_id: p.category_id || '',
      brand: p.brand || 'Frescura', description: p.description || '',
      list_price: String(p.list_price || ''), unit: p.unit || '25 kg',
      stock_qty: String(p.stock_qty ?? ''), active: p.active !== false,
      badge: p.badge || '', sort_order: String(p.sort_order ?? ''),
      image_url: p.image_url || '',
      images: Array.isArray(p.images) ? p.images.filter(Boolean) : [],
    })
    setShowModal(true)
  }

  // Flera bilder: den första blir huvudbild (image_url), resten hamnar i images.
  async function uploadImages(files: File[]) {
    if (!files.length) return
    setImgUploading(true)
    try {
      const sb = createClient()
      const urls: string[] = []
      for (const file of files) {
        const ext = file.name.split('.').pop()
        const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
        const { error } = await sb.storage.from('product-images').upload(filename, file, { upsert: false })
        if (error) { showToast('Uppladdning misslyckades: ' + error.message); continue }
        urls.push(sb.storage.from('product-images').getPublicUrl(filename).data.publicUrl)
      }
      if (!urls.length) return
      setForm(f => {
        const all = [f.image_url, ...f.images, ...urls].filter(Boolean)
        return { ...f, image_url: all[0] || '', images: all.slice(1) }
      })
      showToast(urls.length > 1 ? `${urls.length} bilder uppladdade` : 'Bild uppladdad!')
    } finally {
      setImgUploading(false)
    }
  }

  const allImages = [form.image_url, ...form.images].filter(Boolean)
  function setAllImages(all: string[]) {
    setForm(f => ({ ...f, image_url: all[0] || '', images: all.slice(1) }))
  }
  function removeImage(i: number) { setAllImages(allImages.filter((_, n) => n !== i)) }
  function moveImage(i: number, to: number) {
    if (to < 0 || to >= allImages.length) return
    const all = [...allImages]
    const [x] = all.splice(i, 1)
    all.splice(to, 0, x)
    setAllImages(all)
  }

  async function save() {
    if (!form.name.trim() || !form.sku.trim()) { showToast('Namn och SKU krävs'); return }
    if (!form.brand.trim()) { showToast('Välj ett varumärke'); return }
    if (!form.unit.trim()) { showToast('Välj en enhet'); return }
    setSaving(true)
    const sb = createClient()
    const payload: Record<string, unknown> = {
      name: form.name.trim(), sku: form.sku.trim().toUpperCase(),
      category_id: form.category_id || null,
      brand: form.brand, description: form.description || null,
      list_price: parseFloat(form.list_price) || 0,
      unit: form.unit, stock_qty: parseInt(form.stock_qty) || 0,
      active: form.active,
      badge: form.badge || null,
      sort_order: parseInt(form.sort_order) || 0,
      image_url: form.image_url || null,
      images: form.images,
    }
    const write = (pl: Record<string, unknown>) => editId
      ? sb.from('products').update(pl).eq('id', editId)
      : sb.from('products').insert(pl)
    let { error } = await write(payload)
    let noImagesColumn = false
    // Innan migration 0035 är körd finns inte kolumnen images: spara då resten.
    if (error && /images/.test(error.message)) {
      noImagesColumn = true
      const { images: _skip, ...rest } = payload
      ;({ error } = await write(rest))
    }
    if (error) { showToast('Fel: ' + error.message); setSaving(false); return }
    showToast(noImagesColumn && form.images.length
      ? 'Sparad, men extra bilder kräver migration 0035'
      : editId ? 'Produkt uppdaterad' : 'Produkt skapad: ' + form.name)
    setSaving(false)
    setShowModal(false)
    load()
  }

  async function deleteProduct(id: string) {
    const sb = createClient()
    await sb.from('products').delete().eq('id', id)
    setProducts(prev => prev.filter(p => p.id !== id))
    setConfirmDelete(null)
    showToast('Produkt borttagen')
  }

  function showToast(msg: string) { setToast(msg); setTimeout(() => setToast(''), 3500) }

  const catName = (id: string) => categories.find(c => c.id === id)?.name || id || '—'

  const filtered = products.filter(p => {
    const matchSearch = !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.brand || '').toLowerCase().includes(search.toLowerCase())
    const matchCat = !catFilter || p.category_id === catFilter
    return matchSearch && matchCat
  })

  return (
    <div>
      {/* Header */}
      <div style={{ padding: '40px 40px 28px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
        <div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text3)', letterSpacing: '.28em', textTransform: 'uppercase', marginBottom: 12, display: 'block' }}>Admin / Produkter</span>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 40, fontWeight: 500, color: 'var(--text)', lineHeight: 1.1 }}>Produktkatalog</div>
          <p style={{ color: 'var(--text3)', fontSize: 13, marginTop: 6 }}>{products.filter(p => p.active).length} aktiva · {products.length} totalt</p>
        </div>
        {canEdit && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <ImportProductsButton onImported={() => load()} />
            <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 20px', background: 'var(--gold)', border: 'none', borderRadius: 8, color: '#111', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              <Plus size={16} /> Ny produkt
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div style={{ padding: '16px 40px 12px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Sök namn, SKU, varumärke…"
            style={{ ...inputStyle, paddingLeft: 32, background: 'var(--bg2)' }} />
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text2)' }}>{filtered.length} produkter</span>
      </div>
      {/* Category filter as chips */}
      <div role="tablist" aria-label="Kategori" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 40px 16px', borderBottom: '1px solid var(--line2)' }}>
        {[{ id: '', name: 'Alla' }, ...categories].map(c => {
          const on = catFilter === c.id
          return (
            <button key={c.id || 'all'} type="button" role="tab" aria-selected={on} onClick={() => setCatFilter(c.id)}
              style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
                background: on ? 'var(--gold)' : 'var(--bg3)', border: `1px solid ${on ? 'var(--gold)' : 'var(--line)'}`,
                color: on ? '#111' : 'var(--text2)', fontWeight: on ? 700 : 500 }}>
              {c.name}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div style={{ padding: '0 40px', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
          <thead>
            <tr>
              {['SKU', 'Produkt', 'Varumärke', 'Kategori', 'Listpris', 'Lager', 'Status', ''].map(h => (
                <th key={h} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', padding: '14px 0 14px', textAlign: 'left', borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap', paddingRight: 16 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text3)', fontSize: 13 }}>
                <Package size={32} style={{ display: 'block', margin: '0 auto 10px', opacity: 0.3 }} />
                Inga produkter hittades
              </td></tr>
            )}
            {filtered.map(p => {
              const stockColor = p.stock_qty === 0 ? 'var(--red)' : p.stock_qty < 10 ? 'var(--gold)' : 'var(--green)'
              return (
                <tr key={p.id} onClick={canEdit ? () => openEdit(p) : undefined} title={canEdit ? `Öppna ${p.name}` : undefined}
                  style={{ opacity: p.active ? 1 : 0.5, cursor: canEdit ? 'pointer' : 'default', transition: 'background .12s' }}
                  onMouseEnter={e => { if (canEdit) e.currentTarget.style.background = 'rgba(255,255,255,.03)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}>
                  <td style={{ padding: '13px 0', paddingRight: 16, fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text3)', borderBottom: '1px solid var(--line2)', whiteSpace: 'nowrap' }}>{p.sku}</td>
                  <td style={{ padding: '10px 0', paddingRight: 16, borderBottom: '1px solid var(--line2)', minWidth: 220 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ position: 'relative', width: 64, height: 64, borderRadius: 10, background: p.image_url ? '#fff' : 'var(--bg3)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                        <Package size={22} color="var(--text3)" style={{ position: 'absolute' }} />
                        {p.image_url && (
                          <img src={p.image_url} alt="" loading="lazy" style={{ position: 'relative', width: '100%', height: '100%', objectFit: 'contain', padding: 4, boxSizing: 'border-box', background: '#fff' }}
                            onError={e => { const el = e.target as HTMLImageElement; el.style.display = 'none'; (el.parentElement as HTMLElement).style.background = 'var(--bg3)' }} />
                        )}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          {p.name}
                          {p.badge && <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: p.badge === 'top' ? 'rgba(232,184,75,.15)' : p.badge === 'new' ? 'rgba(76,175,125,.15)' : 'rgba(74,143,212,.15)', color: p.badge === 'top' ? 'var(--gold)' : p.badge === 'new' ? 'var(--green)' : 'var(--blue)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{p.badge === 'top' ? 'Bestseller' : p.badge === 'new' ? 'Nyhet' : p.badge}</span>}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{p.unit}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '13px 0', paddingRight: 16, fontSize: 12, color: 'var(--text2)', borderBottom: '1px solid var(--line2)' }}>{p.brand}</td>
                  <td style={{ padding: '13px 0', paddingRight: 16, fontSize: 12, color: 'var(--text2)', borderBottom: '1px solid var(--line2)' }}>{catName(p.category_id)}</td>
                  <td style={{ padding: '13px 0', paddingRight: 16, fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--gold)', borderBottom: '1px solid var(--line2)', whiteSpace: 'nowrap' }}>{fmt(p.list_price)} kr</td>
                  <td style={{ padding: '13px 0', paddingRight: 16, borderBottom: '1px solid var(--line2)', whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: stockColor }}>{p.stock_qty} st</span>
                  </td>
                  <td style={{ padding: '13px 0', paddingRight: 16, borderBottom: '1px solid var(--line2)' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 4, background: p.active ? 'rgba(76,175,125,.12)' : 'rgba(255,255,255,.05)', color: p.active ? 'var(--green)' : 'var(--text3)' }}>
                      {p.active ? 'Aktiv' : 'Inaktiv'}
                    </span>
                  </td>
                  <td style={{ padding: '13px 0', borderBottom: '1px solid var(--line2)' }}>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      {canEdit && (<>
                        <button onClick={e => { e.stopPropagation(); openEdit(p) }} aria-label={`Redigera ${p.name}`} style={{ width: 30, height: 30, border: '1px solid var(--line)', borderRadius: 6, background: 'transparent', color: 'var(--text3)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          <Pencil size={13} />
                        </button>
                        <button onClick={e => { e.stopPropagation(); setConfirmDelete(p.id) }} aria-label={`Ta bort ${p.name}`} style={{ width: 30, height: 30, border: '1px solid rgba(224,82,82,.2)', borderRadius: 6, background: 'transparent', color: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          <Trash2 size={13} />
                        </button>
                      </>)}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div onClick={e => { if (e.target === e.currentTarget) setShowModal(false) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.75)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)', padding: 20 }}>
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: 14, width: '100%', maxWidth: 580, maxHeight: 'calc(92vh / var(--vz, 1))', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 500, color: 'var(--text)' }}>{editId ? 'Redigera produkt' : 'Ny produkt'}</div>
              <button onClick={() => setShowModal(false)} style={{ width: 28, height: 28, borderRadius: 7, background: 'var(--bg3)', border: 'none', color: 'var(--text2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={14} />
              </button>
            </div>

            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

              {/* Namn — full width */}
              <div style={{ gridColumn: '1/-1' }}>
                {label('Produktnamn *')}
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="Rapidet 25 kg" style={inputStyle} />
              </div>

              {/* SKU */}
              <div>
                {label('SKU *')}
                <input value={form.sku} onChange={e => setForm(p => ({ ...p, sku: e.target.value }))}
                  placeholder="FRE-RAP-25" style={inputStyle} />
              </div>

              {/* Varumärke */}
              <div>
                {label('Varumärke *')}
                <select value={form.brand} onChange={e => setForm(p => ({ ...p, brand: e.target.value }))} style={inputStyle}>
                  {BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>

              {/* Kategori */}
              <div>
                {label('Kategori')}
                <select value={form.category_id} onChange={e => setForm(p => ({ ...p, category_id: e.target.value }))} style={inputStyle}>
                  <option value="">Välj kategori…</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Enhet */}
              <div>
                {label('Enhet *')}
                <select value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} style={inputStyle}>
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>

              {/* Listpris */}
              <div>
                {label('Listpris (kr) *')}
                <input type="number" value={form.list_price} onChange={e => setForm(p => ({ ...p, list_price: e.target.value }))}
                  placeholder="998" style={inputStyle} />
              </div>

              {/* Lagersaldo */}
              <div>
                {label('Lagersaldo')}
                <input type="number" value={form.stock_qty} onChange={e => setForm(p => ({ ...p, stock_qty: e.target.value }))}
                  placeholder="0" style={inputStyle} />
              </div>

              {/* Badge */}
              <div>
                {label('Badge / etikett')}
                <select value={form.badge} onChange={e => setForm(p => ({ ...p, badge: e.target.value }))} style={inputStyle}>
                  {BADGES.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>

              {/* Sortering */}
              <div>
                {label('Sorteringsordning')}
                <input type="number" value={form.sort_order} onChange={e => setForm(p => ({ ...p, sort_order: e.target.value }))}
                  placeholder="0" style={inputStyle} />
              </div>

              {/* Bilder: första är huvudbild, övriga visas som galleri på produktsidan */}
              <div style={{ gridColumn: '1/-1' }}>
                {label('Produktbilder')}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={e => { const fs = Array.from(e.target.files || []); e.target.value = ''; uploadImages(fs) }}
                />
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {allImages.map((src, i) => (
                    <div key={src + i} data-img-tile style={{ width: 112 }}>
                      <div style={{ position: 'relative', width: 112, height: 112, borderRadius: 10, overflow: 'hidden', background: '#fff', border: i === 0 ? '2px solid var(--gold)' : '1px solid var(--line)' }}>
                        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 4, boxSizing: 'border-box' }} />
                        {i === 0 && (
                          <span style={{ position: 'absolute', left: 6, top: 6, padding: '2px 7px', borderRadius: 999, background: '#16171B', color: '#F0EDE8', fontSize: 10, fontWeight: 700 }}>Huvudbild</span>
                        )}
                        <button type="button" aria-label="Ta bort bild" onClick={() => removeImage(i)}
                          style={{ position: 'absolute', right: 4, top: 4, width: 32, height: 32, borderRadius: 999, border: 'none', background: 'rgba(22,23,27,.82)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <X size={15} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: 4, marginTop: 5 }}>
                        <button type="button" aria-label="Flytta vänster" disabled={i === 0} onClick={() => moveImage(i, i - 1)} style={imgBtn(i === 0)}><ChevronLeft size={16} /></button>
                        <button type="button" aria-label="Gör till huvudbild" disabled={i === 0} onClick={() => moveImage(i, 0)} style={{ ...imgBtn(i === 0), flex: 1 }}><Star size={14} /></button>
                        <button type="button" aria-label="Flytta höger" disabled={i === allImages.length - 1} onClick={() => moveImage(i, i + 1)} style={imgBtn(i === allImages.length - 1)}><ChevronRight size={16} /></button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => !imgUploading && fileInputRef.current?.click()}
                    disabled={imgUploading}
                    style={{ width: 112, height: 112, borderRadius: 10, border: '2px dashed var(--line)', background: 'var(--bg3)', color: 'var(--text2)', cursor: imgUploading ? 'wait' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}
                  >
                    {imgUploading
                      ? <Loader size={22} style={{ animation: 'spin 1s linear infinite' }} />
                      : <Upload size={22} />}
                    {imgUploading ? 'Laddar upp…' : allImages.length ? 'Lägg till bilder' : 'Välj bilder'}
                  </button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.5, marginTop: 8 }}>
                  Du kan välja flera bilder samtidigt. JPG, PNG eller WebP, max 5 MB per bild. Stjärnan gör en bild till huvudbild.
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <input
                    value={imgUrl}
                    onChange={e => setImgUrl(e.target.value)}
                    placeholder="Eller klistra in en bildadress: https://…"
                    style={{ ...inputStyle, fontSize: 12, flex: 1 }}
                  />
                  <button type="button" disabled={!imgUrl.trim()}
                    onClick={() => { setAllImages([...allImages, imgUrl.trim()]); setImgUrl('') }}
                    style={{ padding: '0 16px', minHeight: 40, background: 'var(--bg3)', border: '1px solid var(--line)', borderRadius: 7, color: 'var(--text2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: imgUrl.trim() ? 1 : .5 }}>
                    Lägg till
                  </button>
                </div>
              </div>

              {/* Beskrivning */}
              <div style={{ gridColumn: '1/-1' }}>
                {label('Beskrivning')}
                <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Kort produktbeskrivning för webshopen…" rows={3}
                  style={{ ...inputStyle, resize: 'vertical', minHeight: 72 }} />
              </div>

              {/* Aktiv toggle */}
              <div style={{ gridColumn: '1/-1' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                  <div onClick={() => setForm(p => ({ ...p, active: !p.active }))}
                    style={{ width: 42, height: 24, borderRadius: 12, background: form.active ? 'var(--gold)' : 'var(--bg4)', border: `1px solid ${form.active ? 'var(--gold)' : 'var(--line)'}`, position: 'relative', transition: 'all .2s', cursor: 'pointer', flexShrink: 0 }}>
                    <div style={{ position: 'absolute', width: 16, height: 16, borderRadius: '50%', background: '#fff', top: 3, left: form.active ? 22 : 3, transition: 'left .2s' }} />
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>
                    {form.active ? 'Aktiv — visas i webshop och CRM' : 'Inaktiv — dold för kunder'}
                  </span>
                </label>
              </div>
            </div>

            <div style={{ padding: '14px 24px', borderTop: '1px solid var(--line)', display: 'flex', gap: 10, justifyContent: 'flex-end', flexShrink: 0 }}>
              <button onClick={() => setShowModal(false)} style={{ padding: '9px 18px', background: 'transparent', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--text2)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Avbryt</button>
              <button onClick={save} disabled={saving} style={{ padding: '9px 22px', background: 'var(--gold)', border: 'none', borderRadius: 6, color: '#111', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>
                {saving ? 'Sparar…' : editId ? 'Spara ändringar' : 'Skapa produkt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {confirmDelete && (
        <div onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(null) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.75)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)' }}>
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: 12, padding: '28px 32px', maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 500, color: 'var(--text)', marginBottom: 8 }}>Ta bort produkt?</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 24 }}>Denna åtgärd kan inte ångras. Produkten tas bort permanent.</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDelete(null)} style={{ padding: '9px 18px', background: 'transparent', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--text2)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Avbryt</button>
              <button onClick={() => deleteProduct(confirmDelete)} style={{ padding: '9px 18px', background: 'var(--red)', border: 'none', borderRadius: 6, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Ta bort</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: 'var(--bg3)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--text)', padding: '12px 20px', fontSize: 13, zIndex: 9999, display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap', boxShadow: '0 4px 20px rgba(0,0,0,.4)' }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--gold)', flexShrink: 0 }} />
          {toast}
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
