// The product picture flies from where it stands to the cart in the header,
// so the customer sees where the item went. Skipped for visitors who prefer
// reduced motion, and when either end is out of sight.
export function flyToCart(from: Element | null | undefined) {
  if (!from || typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const target = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target]')).find(el => el.offsetParent !== null)
  const img = from as HTMLImageElement
  if (!target || !img.src || !img.animate) return
  const a = img.getBoundingClientRect(), b = target.getBoundingClientRect()
  if (!a.width || !a.height) return

  const ghost = document.createElement('img')
  ghost.src = img.src
  ghost.alt = ''
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, {
    position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`,
    objectFit: 'contain', pointerEvents: 'none', zIndex: '9999', margin: '0', willChange: 'transform, opacity',
    filter: 'drop-shadow(0 14px 18px rgba(0,0,0,.35))',
  })
  document.body.appendChild(ghost)

  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const end = Math.max(0.08, 26 / Math.max(a.width, a.height))
  const anim = ghost.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.25 - 40}px) scale(.72)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end})`, opacity: 0.25 },
    ],
    { duration: 720, easing: 'cubic-bezier(.5,0,.25,1)' },
  )
  const done = () => ghost.remove()
  anim.onfinish = done
  anim.oncancel = done
}
