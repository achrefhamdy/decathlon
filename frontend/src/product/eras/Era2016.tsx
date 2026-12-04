import { useEffect, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react'
import { ShoppingCart, X } from 'lucide-react'
import { useAddToCart, useImages, useProduct, pick } from '../context'
import { PriceBlock, RatingLine, View3DButton, FindImagesButton } from '../heroes'
import { useT } from '../../lib/i18n'
import { cx, img } from '../../lib/format'
import { scrollToEl } from '../../lib/motion'
import { ChameleonCanvas } from '../../three/ChameleonOrb'

/* Room 2016 — Material Design: duotone, elevated cards, ink ripples, FAB, Instagram Stories. */

/** Material "ink" ripple on press. */
export function Ripple({ children, className, onClick, disabled, label, dark }: {
  children: ReactNode; className?: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; disabled?: boolean; label?: string; dark?: boolean
}) {
  const [waves, setWaves] = useState<{ id: number; x: number; y: number; s: number }[]>([])
  const down = (e: RPointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const s = Math.max(r.width, r.height)
    const id = performance.now()
    setWaves((w) => [...w, { id, x: e.clientX - r.left - s / 2, y: e.clientY - r.top - s / 2, s }])
    setTimeout(() => setWaves((w) => w.filter((x) => x.id !== id)), 650)
  }
  return (
    <button onPointerDown={down} onClick={onClick} disabled={disabled} aria-label={label} className={cx('relative overflow-hidden', className)}>
      {children}
      {waves.map((w) => (
        <span key={w.id} className={cx('pointer-events-none absolute rounded-full', dark ? 'bg-black/20' : 'bg-white/45')}
          style={{ left: w.x, top: w.y, width: w.s, height: w.s, transform: 'scale(0)', animation: 'ripple 650ms ease-out forwards' }} />
      ))}
    </button>
  )
}

function Stories({ images, labels, at, onClose }: { images: string[]; labels: string[]; at: number; onClose: () => void }) {
  const { product } = useProduct()
  const [i, setI] = useState(at)
  const next = () => (i + 1 < images.length ? setI(i + 1) : onClose())
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(images.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [images.length, onClose])
  return (
    <motion.div className="fixed inset-0 z-[88] grid place-items-center bg-black" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
      role="dialog" aria-modal="true" aria-label="Stories">
      <div className="relative h-full max-h-[100svh] w-full max-w-[440px] overflow-hidden bg-[#111] sm:h-[92svh] sm:rounded-xl">
        <div className="absolute inset-x-2 top-2 z-20 flex gap-1">
          {images.map((_, k) => (
            <div key={k} className="h-[3px] flex-1 overflow-hidden rounded bg-white/35">
              {k < i && <div className="h-full w-full bg-white" />}
              {k === i && <motion.div key={i} className="h-full bg-white" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 4, ease: 'linear' }} onAnimationComplete={next} />}
            </div>
          ))}
        </div>
        <div className="absolute inset-x-3 top-5 z-20 flex items-center gap-2 text-white">
          <span className="ig-ring grid h-8 w-8 place-items-center rounded-full p-[2px]"><span className="grid h-full w-full place-items-center rounded-full bg-black text-[10px] font-bold">{product.brand.slice(0, 2)}</span></span>
          <span className="text-sm font-medium">{product.brand.toLowerCase()}</span>
          <span className="text-xs text-white/60">· 2016</span>
          <button onClick={onClose} className="ml-auto p-1" aria-label="close"><X size={20} /></button>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.img key={images[i]} src={img(images[i], 1000)} alt={labels[i] ?? ''} className="absolute inset-0 h-full w-full bg-white object-contain"
            initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.35 }} />
        </AnimatePresence>
        {labels[i] && <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/70 to-transparent p-5 pt-16 text-white">{labels[i]}</div>}
        <button className="absolute inset-y-0 left-0 z-10 w-1/3" aria-label="previous" onClick={() => setI(Math.max(0, i - 1))} />
        <button className="absolute inset-y-0 right-0 z-10 w-2/3" aria-label="next" onClick={next} />
      </div>
    </motion.div>
  )
}

export function Hero2016() {
  const { product, spec, sel, setSel } = useProduct()
  const { lang, t } = useT()
  const images = useImages()
  const add = useAddToCart()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '28%'])
  const tY = useTransform(scrollYProgress, [0, 1], ['0%', '60%'])
  const [story, setStory] = useState<number | null>(null)
  const m = product.models[sel.model]
  const labels = images.map((_, k) => m?.imageMeta?.[k]?.label ?? '')

  return (
    <div>
      <div ref={ref} className="duotone relative h-[86svh] min-h-[560px] overflow-hidden">
        {images[0] ? (
          <motion.img style={{ y }} src={img(images[0], 1600)} alt="" data-stage-img
            className="absolute right-0 top-0 h-full w-full object-contain object-right md:w-[62%]" initial={{ scale: 1.15, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }} />
        ) : (
          <div className="absolute right-[5%] top-1/2 w-[46%] -translate-y-1/2 mix-blend-normal"><ChameleonCanvas className="aspect-square w-full" colors={[spec.theme.accent2, spec.theme.accent, '#ffffff']} distort={0.35} /></div>
        )}
        <div className="duo-dark" /><div className="duo-light" />
        <div className="absolute inset-0 z-[5] bg-gradient-to-r from-black/45 via-black/10 to-transparent" />
        <motion.div style={{ y: tY }} className="relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-end px-6 pb-36 text-white">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-xs font-medium uppercase tracking-[0.2em] opacity-80">{spec.hero.eyebrow}</motion.div>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
            className="mt-3 max-w-2xl font-display text-[clamp(2.4rem,6vw,4.5rem)] font-light leading-[1.05] [text-shadow:0_2px_20px_rgba(0,0,0,0.25)]">{spec.hero.headline}</motion.h1>
          {spec.hero.subline && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 0.7 }} className="mt-4 max-w-xl text-lg font-light">{spec.hero.subline}</motion.p>}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-8">
            <Ripple onClick={() => scrollToEl('#sec-' + (spec.sections[0]?.type ?? 'story'))} className="rounded-[2px] border-2 border-white px-7 py-3 text-sm font-medium uppercase tracking-[0.12em] transition-colors hover:bg-white/15">
              {pick(lang, 'Découvrir', 'Discover')}
            </Ripple>
          </motion.div>
        </motion.div>
      </div>

      <div className="relative z-10 mx-auto -mt-24 max-w-6xl px-4">
        <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6, duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
          className="md-card grid gap-6 p-6 md:grid-cols-[1fr_auto] md:p-8" style={{ boxShadow: 'var(--shadow)' }}>
          <div>
            <h2 className="text-2xl font-normal">{product.title}</h2>
            <div className="mt-1"><RatingLine /></div>
            {product.models.length > 1 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {product.models.map((x, k) => (
                  <Ripple key={x.id} dark onClick={() => setSel({ model: k, size: null })} className={cx('flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm transition-colors', sel.model === k ? 'bg-accent text-accent-ink' : 'bg-black/[0.08] dark:bg-white/10')}>
                    <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: x.colorHex }} />{x.colorLabel}
                  </Ripple>
                ))}
              </div>
            )}
            {m && m.sizes.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {m.sizes.map((s) => (
                  <Ripple key={s.label} dark disabled={!s.available} onClick={() => setSel({ size: s.label })}
                    className={cx('min-w-12 rounded-full px-4 py-1.5 text-sm transition-colors disabled:opacity-35', sel.size === s.label ? 'bg-accent text-accent-ink' : 'bg-black/[0.08] dark:bg-white/10')}>{s.label}</Ripple>
                ))}
              </div>
            )}
            {images.length > 1 && (
              <div className="mt-6">
                <div className="mb-2 text-xs font-medium uppercase tracking-[0.15em] text-muted">Stories</div>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1" data-lenis-prevent>
                  {images.slice(0, 10).map((src, k) => (
                    <motion.button key={src} onClick={() => setStory(k)} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}
                      initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9 + k * 0.05 }}
                      className="ig-ring h-16 w-16 shrink-0 rounded-full p-[2.5px]" aria-label={`Story ${k + 1}`}>
                      <span className="block h-full w-full overflow-hidden rounded-full border-2 border-[var(--card)] bg-white"><img src={img(src, 140)} alt="" className="h-full w-full object-cover" /></span>
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
            {!images.length && product.mine && <FindImagesButton className="mt-6" />}
          </div>
          <div className="flex flex-col items-start justify-between gap-4 md:items-end">
            <PriceBlock />
            <Ripple disabled={!m?.available} onClick={(e) => add(e.currentTarget)}
              className="flex items-center gap-2 rounded-[2px] bg-accent px-6 py-3 text-sm font-medium uppercase tracking-[0.08em] text-accent-ink shadow-[0_2px_2px_rgba(0,0,0,0.14),0_3px_1px_-2px_rgba(0,0,0,0.2),0_1px_5px_rgba(0,0,0,0.12)] transition-shadow hover:shadow-[0_4px_5px_rgba(0,0,0,0.14),0_1px_10px_rgba(0,0,0,0.12),0_2px_4px_-1px_rgba(0,0,0,0.2)] disabled:opacity-40">
              <ShoppingCart size={16} /> {spec.cta.label || t('p.add')}
            </Ripple>
          </div>
        </motion.div>
        {images.length >= 3 && <div className="mt-16"><View3DButton /></div>}
      </div>
      <AnimatePresence>{story != null && <Stories images={images.slice(0, 10)} labels={labels} at={story} onClose={() => setStory(null)} />}</AnimatePresence>
    </div>
  )
}

/** Floating action button — 2016's add-to-cart. */
export function Fab2016() {
  const { product, sel } = useProduct()
  const { t } = useT()
  const add = useAddToCart()
  const m = product.models[sel.model]
  return (
    <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1.2, type: 'spring', stiffness: 260, damping: 18 }}
      className="fixed bottom-[8.4rem] right-5 z-40 lg:bottom-8 lg:right-8">
      <Ripple label={t('p.add')} disabled={!m?.available} onClick={(e) => add(e.currentTarget)}
        className="grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_6px_10px_rgba(0,0,0,0.14),0_1px_18px_rgba(0,0,0,0.12),0_3px_5px_-1px_rgba(0,0,0,0.2)] transition-transform hover:scale-105 disabled:opacity-40">
        <ShoppingCart size={22} />
      </Ripple>
    </motion.div>
  )
}

export function Frame2016({ type, index, title, intro, children }: { type: string; index: number; title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-4">
      <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.08 }} transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        className="md-card p-6 md:p-10">
        <div className="mb-8">
          <div className="text-[11px] font-medium uppercase tracking-[0.15em] text-accent [filter:brightness(0.8)] dark:[filter:none]">{String(index + 1).padStart(2, '0')} · {type}</div>
          <h2 className="mt-2 font-display text-[2rem] font-normal leading-tight">{title}</h2>
          {intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}
        </div>
        {children}
      </motion.div>
    </div>
  )
}

export function Footer2016() {
  const { lang } = useT()
  return <div className="py-10 text-center text-xs uppercase tracking-[0.15em] text-muted">{pick(lang, 'Conçu avec Material Design · 2016', 'Built with Material Design · 2016')}</div>
}
