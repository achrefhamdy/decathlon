import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Minus, Plus, ShoppingBag, Trash2, X, ArrowRight, Lock } from 'lucide-react'
import { cartCount, cartTotal, cartTotals, useCart, useUI } from '../lib/store'
import { useT } from '../lib/i18n'
import { img, price } from '../lib/format'

/** Slide-in cart with live quantities, demo checkout and a confetti finish. */
export function CartDrawer() {
  const open = useUI((s) => s.cartOpen)
  const setOpen = useUI((s) => s.setCart)
  const { items, setQty, remove, clear } = useCart()
  const { t, lang } = useT()
  const [stage, setStage] = useState<'cart' | 'paying' | 'done'>('cart')

  useEffect(() => { if (open) setStage('cart') }, [open])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [setOpen])

  const checkout = () => {
    setStage('paying')
    setTimeout(() => setStage('done'), 1400)
    setTimeout(() => { clear(); setOpen(false) }, 4200)
  }
  const count = cartCount(items)

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[75] bg-black/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside
            data-lenis-prevent
            role="dialog" aria-label={t('cart.t')}
            className="fixed inset-y-2 right-2 z-[76] flex w-[calc(100%-1rem)] max-w-md flex-col overflow-hidden rounded-[2rem] border hairline bg-bg shadow-[var(--shadow)]"
            initial={{ x: '110%', rotate: 2 }} animate={{ x: 0, rotate: 0 }} exit={{ x: '110%', rotate: 2 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            <header className="flex items-center justify-between border-b hairline px-6 py-5">
              <div>
                <h2 className="font-display text-2xl font-semibold">{t('cart.t')}</h2>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{t('cart.items', { n: count })}</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full transition-transform hover:rotate-90 hover:bg-card"><X size={18} /></button>
            </header>

            <AnimatePresence mode="wait">
              {stage === 'done' ? (
                <motion.div key="done" className="relative flex flex-1 flex-col items-center justify-center px-8 text-center" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                  <Confetti />
                  <motion.span className="grid h-24 w-24 place-items-center rounded-full bg-accent text-accent-ink" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
                    <Check size={44} strokeWidth={3} />
                  </motion.span>
                  <h3 className="mt-8 font-display text-3xl font-semibold">{t('cart.done')}</h3>
                  <p className="mt-2 text-muted">{t('cart.doneS')}</p>
                </motion.div>
              ) : items.length === 0 ? (
                <motion.div key="empty" className="flex flex-1 flex-col items-center justify-center px-8 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <motion.span className="grid h-24 w-24 place-items-center rounded-[2rem] border hairline bg-card" animate={{ y: [0, -10, 0], rotate: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 3 }}>
                    <ShoppingBag size={36} className="text-muted" />
                  </motion.span>
                  <h3 className="mt-8 font-display text-2xl font-semibold">{t('cart.empty')}</h3>
                  <p className="mt-2 text-muted">{t('cart.emptyS')}</p>
                  <Link to="/gallery" onClick={() => setOpen(false)} className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink">
                    {t('cart.browse')} <ArrowRight size={16} />
                  </Link>
                </motion.div>
              ) : (
                <motion.ul key="list" className="flex-1 space-y-3 overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <AnimatePresence initial={false}>
                    {items.map((it, i) => (
                      <motion.li key={it.key} layout
                        initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, x: 80, height: 0, marginTop: 0 }}
                        className="flex gap-4 rounded-3xl border hairline bg-card p-3">
                        <Link to={`/p/${it.productId}`} onClick={() => setOpen(false)} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-white">
                          {it.image && <img src={img(it.image, 200)} alt="" className="h-full w-full object-cover" />}
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <div className="flex items-start gap-2">
                            <p className="line-clamp-2 flex-1 text-sm font-semibold leading-snug">{it.title}</p>
                            <button onClick={() => remove(it.key)} aria-label={t('cart.remove')} className="text-muted transition-colors hover:text-red-400"><Trash2 size={15} /></button>
                          </div>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                            {it.colorHex && <span className="h-3 w-3 rounded-full ring-1 ring-line" style={{ background: it.colorHex }} />}
                            {it.color} · {it.size}{it.pack && it.pack > 1 ? ` · ×${it.pack}` : ''}
                          </p>
                          <div className="mt-auto flex items-center justify-between pt-2">
                            <div className="flex items-center rounded-full border hairline">
                              <button onClick={() => setQty(it.key, it.qty - 1)} className="grid h-8 w-8 place-items-center" aria-label="−"><Minus size={13} /></button>
                              <motion.span key={it.qty} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-6 text-center text-sm font-semibold">{it.qty}</motion.span>
                              <button onClick={() => setQty(it.key, it.qty + 1)} className="grid h-8 w-8 place-items-center" aria-label="+"><Plus size={13} /></button>
                            </div>
                            <span className="font-display font-semibold">{price(it.price * it.qty, lang, it.currency)}</span>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              )}
            </AnimatePresence>

            {items.length > 0 && stage !== 'done' && (
              <footer className="border-t hairline p-6">
                <div className="flex items-end justify-between">
                  <span className="text-sm text-muted">{t('cart.subtotal')}</span>
                  <motion.span key={cartTotal(items)} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="font-display text-3xl font-semibold">{cartTotals(items).map(([c, v]) => price(v, lang, c)).join(' + ')}</motion.span>
                </div>
                <button onClick={checkout} disabled={stage === 'paying'}
                  className="relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-accent py-4 font-semibold text-accent-ink transition-transform active:scale-[0.98]">
                  {stage === 'paying' && <motion.span className="absolute inset-y-0 left-0 bg-black/15" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.3, ease: 'easeInOut' }} />}
                  <Lock size={15} /> {t('cart.checkout')}
                </button>
                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span>{t('cart.demo')}</span>
                  <button onClick={clear} className="underline underline-offset-2 hover:text-fg">{t('cart.clear')}</button>
                </div>
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

function Confetti() {
  const colors = ['var(--accent)', 'var(--accent-2)', 'var(--fg)', '#FF6B9A', '#4FD1C5']
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 60 }).map((_, i) => (
        <motion.span key={i} className="absolute left-1/2 top-1/3 h-3 w-1.5 rounded-sm" style={{ background: colors[i % colors.length] }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: (Math.random() - 0.5) * 520, y: [0, -180 - Math.random() * 160, 520], rotate: Math.random() * 720, opacity: [1, 1, 0] }}
          transition={{ duration: 2.2 + Math.random(), ease: 'easeOut' }} />
      ))}
    </div>
  )
}

/** Product thumbnails that arc from the page into the cart icon. */
export function FlightLayer() {
  const flights = useUI((s) => s.flights)
  const land = useUI((s) => s.land)
  return (
    <div className="pointer-events-none fixed inset-0 z-[95]" aria-hidden>
      {flights.map((f) => {
        const cart = document.getElementById('cart-btn')?.getBoundingClientRect()
        const tx = cart ? cart.x + cart.width / 2 : window.innerWidth - 60
        const ty = cart ? cart.y + cart.height / 2 : 40
        const sx = f.from.x + f.from.w / 2
        const sy = f.from.y + f.from.h / 2
        const size = Math.min(f.from.w, f.from.h, 220)
        return (
          <motion.img key={f.id} src={f.src} alt=""
            className="absolute rounded-full bg-white object-cover shadow-2xl ring-4 ring-accent"
            style={{ width: size, height: size, left: -size / 2, top: -size / 2 }}
            initial={{ x: sx, y: sy, scale: 1, rotate: 0, opacity: 1 }}
            animate={{ x: [sx, (sx + tx) / 2, tx], y: [sy, Math.min(sy, ty) - 160, ty], scale: [1, 0.55, 0.12], rotate: [0, -20, 10], opacity: [1, 1, 0.6] }}
            transition={{ duration: 0.9, ease: [0.45, 0, 0.2, 1], times: [0, 0.45, 1] }}
            onAnimationComplete={() => land(f.id)} />
        )
      })}
    </div>
  )
}
