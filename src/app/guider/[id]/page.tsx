'use client'
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { PublicShell } from '@/components/layout/PublicShell'
import { DEFAULT_GUIDES, GuidesContent, GuideItem } from '@/lib/site-content'
import { useSiteContent } from '@/components/site-edit/SiteEdit'
import { guideStockImage } from '@/lib/stock-images'
import { GUIDE_BODIES } from '@/lib/guide-content'

export default function GuidePage() {
  return <PublicShell><GuideContent /></PublicShell>
}

function GuideContent() {
  const { id } = useParams<{ id: string }>()
  const guides: GuideItem[] = useSiteContent<GuidesContent>('guides', DEFAULT_GUIDES).items
  const guide = guides.find(g => g.id === id)
  const body = guide ? GUIDE_BODIES[guide.id] : undefined
  const more = guides.filter(g => g.id !== id).slice(0, 3)

  if (!guide) {
    return (
      <div className="gd gd-missing">
        <h1>Guiden finns inte</h1>
        <p>Den kan ha flyttats eller tagits bort.</p>
        <Link href="/guider" className="gd-back"><ArrowLeft size={15} /> Alla guider</Link>
        <style>{css}</style>
      </div>
    )
  }

  return (
    <article className="gd">
      <header className="gd-head">
        <img src={guide.image_url || guideStockImage(guide.category)} alt="" className="gd-head-img" />
        <div className="gd-head-in">
          <Link href="/guider" className="gd-back"><ArrowLeft size={15} /> Alla guider</Link>
          <p className="gd-eyebrow">{guide.category} · {guide.tag}</p>
          <h1>{guide.title}</h1>
          <p className="gd-lead">{guide.desc}</p>
        </div>
      </header>

      <div className="gd-body">
        {body ? (
          <>
            <p className="gd-intro">{body.intro}</p>
            <ol className="gd-steps">
              {body.steps.map((s, i) => (
                <li key={s.title}>
                  <span className="gd-no">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h2>{s.title}</h2>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <aside className="gd-mistake">
              <b>Vanligaste misstaget</b>
              <p>{body.mistake}</p>
            </aside>
          </>
        ) : (
          <p className="gd-intro">Den här guiden är på väg. Hör av dig så hjälper vi dig med rätt produkt och metod under tiden.</p>
        )}

        <div className="gd-cta">
          <div>
            <b>Produkterna till jobbet</b>
            <p>Se sortimentet som hör till guiden, eller ring oss så hjälper vi dig välja.</p>
          </div>
          <Link href={body?.productCategory ? `/produkter?kategori=${body.productCategory}` : '/produkter'} className="gd-btn">Se produkterna <ArrowRight size={16} /></Link>
        </div>

        {more.length > 0 && (
          <section className="gd-more">
            <h3>Fler guider</h3>
            {more.map(g => (
              <Link key={g.id} href={`/guider/${g.id}`}>
                <span><small>{g.category}</small>{g.title}</span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </section>
        )}
      </div>
      <style>{css}</style>
    </article>
  )
}

const css = `
  .gd { background: var(--shop-bg); color: var(--shop-text); }
  .gd-missing { max-width: 760px; margin: 0 auto; padding: 96px 24px 120px; }
  .gd-missing h1 { font-family: var(--shop-heading); font-size: 36px; margin: 0 0 10px; }
  .gd-missing p { color: var(--shop-text2); margin: 0 0 24px; }
  .gd-head { position: relative; overflow: hidden; }
  .gd-head-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .32; }
  .gd-head::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, var(--shop-bg), rgba(15,17,21,.35)); }
  .gd-head-in { position: relative; z-index: 1; max-width: 760px; margin: 0 auto; padding: 56px 24px 44px; }
  .gd-back { display: inline-flex; align-items: center; gap: 7px; color: var(--shop-text2); font-size: 14px; font-weight: 600; text-decoration: none; }
  .gd-back:hover { color: #E8B84B; }
  .gd-eyebrow { margin: 28px 0 12px; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #E8B84B; }
  .gd-head h1 { font-family: var(--shop-heading); font-size: clamp(32px, 5vw, 52px); font-weight: 900; letter-spacing: -.03em; line-height: 1.1; margin: 0 0 16px; }
  .gd-lead { font-size: 18px; line-height: 1.6; color: var(--shop-text2); margin: 0; }
  .gd-body { max-width: 760px; margin: 0 auto; padding: 12px 24px 96px; }
  .gd-intro { font-size: 18px; line-height: 1.75; margin: 0 0 12px; }
  .gd-steps { list-style: none; margin: 28px 0 0; padding: 0; }
  .gd-steps li { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 8px; padding: 24px 0; border-top: 1px solid var(--shop-line); }
  .gd-no { font-family: var(--shop-heading); font-size: 20px; font-weight: 800; color: #E8B84B; line-height: 1.4; }
  .gd-steps h2 { font-size: 19px; font-weight: 700; margin: 0 0 8px; line-height: 1.35; }
  .gd-steps p { font-size: 16px; line-height: 1.75; color: var(--shop-text2); margin: 0; }
  .gd-mistake { margin: 8px 0 0; padding: 22px 24px; border-left: 2px solid #E8B84B; background: var(--shop-surface); }
  .gd-mistake b { display: block; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: #E8B84B; margin-bottom: 8px; }
  .gd-mistake p { margin: 0; font-size: 16px; line-height: 1.7; }
  .gd-cta { display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; margin-top: 48px; padding: 26px 0; border-top: 1px solid var(--shop-line); border-bottom: 1px solid var(--shop-line); }
  .gd-cta b { font-size: 18px; }
  .gd-cta p { margin: 6px 0 0; font-size: 15px; color: var(--shop-text2); }
  .gd-btn { display: inline-flex; align-items: center; gap: 10px; padding: 14px 26px; border-radius: 999px; border: 1px solid #E8B84B; color: #E8B84B; font-size: 15px; font-weight: 600; text-decoration: none; white-space: nowrap; transition: background .25s, color .25s; }
  .gd-btn:hover { background: #E8B84B; color: #16171B; }
  .gd-more { margin-top: 48px; }
  .gd-more h3 { font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--shop-text2); margin: 0 0 6px; }
  .gd-more a { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 0; border-bottom: 1px solid var(--shop-line); color: var(--shop-text); text-decoration: none; font-size: 17px; font-weight: 600; }
  .gd-more a small { display: block; font-size: 11.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #E8B84B; margin-bottom: 3px; }
  .gd-more a:hover { color: #E8B84B; }
  @media (max-width: 560px) { .gd-head-in { padding: 36px 18px 32px; } .gd-body { padding: 8px 18px 72px; } .gd-steps li { grid-template-columns: 40px minmax(0, 1fr); } .gd-btn { width: 100%; justify-content: center; } }
`
