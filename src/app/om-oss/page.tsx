'use client'
export const dynamic = 'force-dynamic'
import Link from 'next/link'
import Image from 'next/image'
import { PublicShell, useLoginModal } from '@/components/layout/PublicShell'
import { ArrowRight, ChevronRight, Check, Phone, Mail, MapPin } from 'lucide-react'
import { useRef, useEffect, useState } from 'react'
import { DEFAULT_OM_OSS, DEFAULT_CONTACT, OmOssContent as OmOssPageData, ContactContent } from '@/lib/site-content'
import { useSiteContent, EditableText, EditableImage, SiteText } from '@/components/site-edit/SiteEdit'
import B2BLeadForm from '@/components/shop/B2BLeadForm'

// Official brand logos, matched on the brand name in Om oss content.
const BRAND_LOGO: Record<string, { src: string; w: number; h: number }> = {
  frescura: { src: '/brands/frescura.svg', w: 200, h: 18 },
  virtus:   { src: '/brands/virtus.svg',   w: 56,  h: 58 },
}

const brandLogo = (name: string) => BRAND_LOGO[name.trim().toLowerCase()]

// Brand card photo. The old photos were hosted on the WordPress site; when an
// image is missing or fails to load, show the brand's own logo instead.
function BrandPhoto({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false)
  const logo = brandLogo(name)
  if (!src || failed) return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle at 50% 40%, #FFFFFF 0%, #F0EDE8 70%)' }}>
      {logo
        ? <Image src={logo.src} alt={name} width={logo.w * 2} height={logo.h * 2} style={{ height: logo.h > 30 ? 110 : 34, width: 'auto', maxWidth: '75%', objectFit: 'contain' }} />
        : <span style={{ fontFamily: 'var(--font-serif)', fontSize: 40, fontStyle: 'italic', color: 'var(--shop-text)' }}>{name}</span>}
    </div>
  )
  return <img src={src} alt={name} onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [vis, setVis] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVis(true); obs.disconnect() } }, { threshold: 0.08 })
    obs.observe(el); return () => obs.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ opacity: vis ? 1 : 0, transform: vis ? 'none' : 'translateY(20px)', transition: `opacity .55s ease ${delay}ms, transform .55s ease ${delay}ms` }}>
      {children}
    </div>
  )
}

function OmOssContent() {
  const openLogin = useLoginModal()
  const content = useSiteContent<OmOssPageData>('om_oss', DEFAULT_OM_OSS)
  const contact = useSiteContent<ContactContent>('contact', DEFAULT_CONTACT)

  return (
    <div style={{ paddingTop: 64 }}>

      {/* ── HERO ── */}
      <section className="tone-dark" style={{ background: 'var(--shop-bg)', padding: 'clamp(64px,8vw,100px) 24px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '40%', left: '50%', transform: 'translate(-50%,-50%)', width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(201,151,26,.06) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 720, margin: '0 auto', position: 'relative' }}>
          {/* Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: 'rgba(240,237,232,.35)', marginBottom: 24 }}>
            <Link href="/" style={{ color: 'rgba(240,237,232,.5)', textDecoration: 'none' }}>Hem</Link>
            <ChevronRight size={12} />
            <span>Om ProLux Shine</span>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.22em' }}><EditableText doc="om_oss" path={'hero.label'} value={content.hero.label} /></p>
          <h1 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(40px,6vw,76px)', fontWeight: 900, letterSpacing: '-.04em', color: '#F0EDE8', margin: '0 0 20px', lineHeight: 1, whiteSpace: 'pre-line' }}>
            <EditableText doc="om_oss" path={'hero.heading'} value={content.hero.heading} multiline />
          </h1>
          <p style={{ fontSize: 16, color: 'rgba(240,237,232,.6)', lineHeight: 1.75, margin: 0, maxWidth: 520, marginInline: 'auto' }}>
            <EditableText doc="om_oss" path={'hero.sub'} value={content.hero.sub} multiline />
          </p>
        </div>
      </section>

      {/* ── VÅR HISTORIA ── */}
      <section style={{ padding: '80px 24px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center' }} className="about-grid">
          <Reveal>
            <div>
              <p style={{ margin: '0 0 12px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.18em' }}><SiteText doc="om_oss_extra" path="historyKicker" fallback="Vår historia" /></p>
              <h2 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(30px,4vw,52px)', fontWeight: 800, letterSpacing: '-.03em', color: 'var(--shop-text)', margin: '0 0 20px', lineHeight: 1.05, whiteSpace: 'pre-line' }}>
                <EditableText doc="om_oss" path={'historia.heading'} value={content.historia.heading} multiline />
              </h2>
              {content.historia.paragraphs.map((p, i) => (
                <p key={i} style={{ fontSize: 15, color: 'var(--shop-text2)', lineHeight: 1.8, margin: i === content.historia.paragraphs.length - 1 ? '0 0 32px' : '0 0 16px' }}>
                  <EditableText doc="om_oss" path={`historia.paragraphs.${i}`} value={p} multiline />
                </p>
              ))}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {content.historia.punkter.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--shop-surface2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Check size={11} color="#C9971A" strokeWidth={2.5} />
                    </div>
                    <span style={{ fontSize: 14, color: 'var(--shop-text)' }}><EditableText doc="om_oss" path={`historia.punkter.${i}`} value={item} /></span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
          {/* Right side: stats */}
          <Reveal delay={150}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {content.stats.map(({ value, label, sub }, i) => (
                <div key={i} style={{ padding: '28px 24px', border: '1.5px solid var(--shop-line)', borderRadius: 14, background: 'var(--shop-surface)' }}>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 40, fontWeight: 400, color: '#E8B84B', lineHeight: 1, marginBottom: 8 }}><EditableText doc="om_oss" path={`stats.${i}.value`} value={value} /></div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--shop-text)', marginBottom: 3 }}><EditableText doc="om_oss" path={`stats.${i}.label`} value={label} /></div>
                  <div style={{ fontSize: 12, color: 'var(--shop-text2)' }}><EditableText doc="om_oss" path={`stats.${i}.sub`} value={sub} /></div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── VARUMÄRKEN ── */}
      <section style={{ padding: '80px 24px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <Reveal>
            <div style={{ textAlign: 'center', marginBottom: 48 }}>
              <p style={{ margin: '0 0 10px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.18em' }}><SiteText doc="om_oss_extra" path="brandsKicker" fallback="Våra varumärken" /></p>
              <h2 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(30px,4vw,52px)', fontWeight: 800, letterSpacing: '-.03em', color: 'var(--shop-text)', margin: 0 }}><SiteText doc="om_oss_extra" path="brandsTitle" fallback="Italiensk precision" /></h2>
            </div>
          </Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }} className="brand-grid">
            {content.brands.map((b, i) => (
              <Reveal key={i} delay={i * 100}>
                <div style={{ background: 'var(--shop-surface)', border: '1.5px solid var(--shop-line)', borderRadius: 16, overflow: 'hidden' }}>
                  <div style={{ height: 200, background: 'var(--shop-surface2)', overflow: 'hidden', position: 'relative' }}>
                    <BrandPhoto key={b.img} src={b.img} name={b.name} />
                    <EditableImage doc="om_oss" path={`brands.${i}.img`} bucket="om-oss-images" />
                  </div>
                  <div style={{ padding: '28px 32px 32px' }}>
                    {brandLogo(b.name) ? (
                      <Image src={brandLogo(b.name).src} alt={b.name} width={brandLogo(b.name).w} height={brandLogo(b.name).h}
                        style={{ display: 'block', height: brandLogo(b.name).h, width: 'auto', marginBottom: 14 }} />
                    ) : (
                      <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.15em' }}>Varumärke</p>
                    )}
                    <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 400, color: 'var(--shop-text)', margin: '0 0 6px', fontStyle: 'italic', lineHeight: 1 }}><EditableText doc="om_oss" path={`brands.${i}.name`} value={b.name} /></h3>
                    <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--shop-text2)', margin: '0 0 14px' }}><EditableText doc="om_oss" path={`brands.${i}.tagline`} value={b.tagline} /></p>
                    <p style={{ fontSize: 14, color: 'var(--shop-text2)', lineHeight: 1.75, margin: '0 0 20px' }}><EditableText doc="om_oss" path={`brands.${i}.desc`} value={b.desc} multiline /></p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 24 }}>
                      {b.items.map((item, j) => (
                        <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--shop-text2)' }}>
                          <Check size={12} color="#C9971A" strokeWidth={2.5} />
                          <EditableText doc="om_oss" path={`brands.${i}.items.${j}`} value={item} />
                        </div>
                      ))}
                    </div>
                    <Link href="/produkter" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#E8B84B', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
                      Se {b.name}-produkter <ChevronRight size={14} />
                    </Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── KONTAKT ── */}
      <section id="kontakta-oss" style={{ padding: '80px 24px', scrollMarginTop: 72 }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64 }} className="contact-grid">
          <Reveal>
            <div>
              <p style={{ margin: '0 0 12px', fontSize: 11, fontWeight: 700, color: '#E8B84B', textTransform: 'uppercase', letterSpacing: '.18em' }}>Kontakt</p>
              <h2 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(30px,4vw,52px)', fontWeight: 800, letterSpacing: '-.03em', color: 'var(--shop-text)', margin: '0 0 20px', lineHeight: 1.05 }}>
                Prata med oss
              </h2>
              <p style={{ fontSize: 15, color: 'var(--shop-text2)', lineHeight: 1.8, margin: '0 0 32px' }}>
                Vill du bli kund, har frågor om sortimentet eller vill veta mer om våra B2B-avtal? Hör av dig – din personliga säljare svarar inom en arbetsdag.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {[
                  { icon: Phone, label: 'Telefon', value: <EditableText doc="contact" path="phone" value={contact.phone} />, sub: <EditableText doc="contact" path="hours" value={contact.hours} /> },
                  { icon: Mail,  label: 'E-post',  value: <EditableText doc="contact" path="email" value={contact.email} />, sub: 'Svar inom 24 timmar' },
                  { icon: MapPin, label: 'Adress', value: <EditableText doc="contact" path="address" value={contact.address} />, sub: 'Lagerhållning & kontor' },
                ].map(({ icon: Icon, label, value, sub }) => (
                  <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--shop-surface2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={18} color="#C9971A" />
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--shop-text2)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 2 }}>{label}</div>
                      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--shop-text)' }}>{value}</div>
                      <div style={{ fontSize: 12, color: 'var(--shop-text2)', marginTop: 1 }}>{sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div style={{ background: 'var(--shop-surface)', border: '1.5px solid var(--shop-line)', borderRadius: 16, padding: '36px 32px' }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--shop-text)', marginBottom: 6 }}><SiteText doc="om_oss_extra" path="formTitle" fallback="Intresserad av B2B-avtal?" /></div>
              <p style={{ fontSize: 14, color: 'var(--shop-text2)', margin: '0 0 24px', lineHeight: 1.7 }}><SiteText doc="om_oss_extra" path="formLead" fallback="Fyll i formuläret så kontaktar vi dig inom en arbetsdag för att diskutera dina behov och vilket prispaket som passar." multiline /></p>
              <B2BLeadForm />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── B2B CTA ── */}
      <section className="tone-dark" style={{ background: 'var(--shop-bg)', padding: '64px 24px' }}>
        <Reveal>
          <div style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontFamily: 'var(--shop-heading)', fontSize: 'clamp(30px,4vw,52px)', fontWeight: 800, letterSpacing: '-.03em', color: '#F0EDE8', margin: '0 0 14px', lineHeight: 1.1 }}>
              <EditableText doc="om_oss" path={'cta.heading'} value={content.cta.heading} />
            </h2>
            <p style={{ fontSize: 15, color: 'rgba(240,237,232,.55)', margin: '0 0 32px', lineHeight: 1.7 }}>
              <EditableText doc="om_oss" path={'cta.sub'} value={content.cta.sub} multiline />
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button onClick={() => openLogin()} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 30px', borderRadius: 8, background: '#C9971A', color: '#111', fontSize: 14, fontWeight: 800, border: 'none', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Logga in <ArrowRight size={15} />
              </button>
              <Link href="/produkter" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 24px', borderRadius: 8, background: 'transparent', border: '1.5px solid rgba(255,255,255,.2)', color: '#F0EDE8', fontSize: 14, fontWeight: 600, textDecoration: 'none', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Se sortimentet
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:none} }
        .about-grid   { grid-template-columns: 1fr 1fr; }
        .brand-grid   { grid-template-columns: 1fr 1fr; }
        .contact-grid { grid-template-columns: 1fr 1fr; }
        @media (max-width: 760px) {
          .about-grid   { grid-template-columns: 1fr !important; }
          .brand-grid   { grid-template-columns: 1fr !important; }
          .contact-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  )
}

export default function OmOssPage() {
  return <PublicShell><OmOssContent /></PublicShell>
}
