import { useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useGSAP } from '@gsap/react'
import { ArrowDown, Box, Camera, ExternalLink, Minus, Plus, ShoppingBag, Zap } from 'lucide-react'
import { useProduct, useAddToCart } from './context'
import { TerrainCanvas } from '../three/TerrainScene'
import { ChameleonCanvas } from '../three/ChameleonOrb'
import { Button, Magnetic, SplitWords, Stars } from '../components/ui'
import { useT } from '../lib/i18n'
import { cx, daysUntil, img, inkFor, keyNumber, num, price } from '../lib/format'
import { ScrollTrigger, scrollToEl, useIsDark } from '../lib/motion'
import { useUI } from '../lib/store'

/* ------------------------------------------------------------ shared bits */

export function PriceBlock({ big }: { big?: boolean }) {
  const { product, sel } = useProduct()
  const { t, lang } = useT()
  const m = product.models[sel.model]
  const current = m.sizes.find((s) => s.label === sel.size)?.price ?? product.price.min
  const prev = product.price.previous
  const days = daysUntil(product.price.discountEnd)
  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <span className={cx('font-display font-semibold tracking-tight', big ? 'text-6xl md:text-7xl' : 'text-4xl md:text-5xl')}>{price(current, lang, product.price.currency)}</span>
        {prev && prev > (current ?? 0) && (
          <>
            <span className="pb-2 text-lg line-through opacity-50">{price(prev, lang, product.price.currency)}</span>
            {product.price.discountRate && <span className="mb-2 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-ink">−{product.price.discountRate}%</span>}
          </>
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 text-xs opacity-70">
        {product.price.itemQuantity && product.price.itemQuantity > 1 && current != null && (
          <span>{t('p.pack', { n: product.price.itemQuantity })} · {t('p.perUnit', { p: price(current / product.price.itemQuantity, lang, product.price.currency) })}</span>
        )}
        {prev && days != null && <span>{days === 0 ? t('p.endsToday') : t('p.ends', { d: days })}</span>}
      </div>
    </div>
  )
}

export function SizePills({ dense }: { dense?: boolean }) {
  const { product, sel, setSel } = useProduct()
  const m = product.models[sel.model]
  if (m.sizes.length < 2) return null
  return (
    <div className="flex flex-wrap gap-2">
      {m.sizes.map((s) => (
        <button
          key={s.label}
          disabled={!s.available}
          onClick={() => setSel({ size: s.label })}
          className={cx(
            'relative rounded-full border font-semibold transition-all',
            dense ? 'px-3.5 py-2 text-xs' : 'px-5 py-2.5 text-sm',
            sel.size === s.label ? 'border-current bg-current/10 [&>span]:opacity-100' : 'border-current/20 hover:border-current/60',
            !s.available && 'line-through opacity-35',
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  )
}

export function Swatches() {
  const { product, sel, setSel } = useProduct()
  if (product.models.length < 2) return null
  return (
    <div className="flex items-center gap-2.5">
      {product.models.map((m, i) => (
        <button key={m.id} onClick={() => setSel({ model: i, size: null })} aria-label={m.colorLabel} title={m.colorLabel}
          className={cx('relative h-9 w-9 rounded-full border-2 transition-transform hover:scale-110', sel.model === i ? 'border-current' : 'border-transparent')}>
          <span className="absolute inset-1 rounded-full ring-1 ring-black/10" style={{ background: m.colorHex }} />
          {!m.available && <span className="absolute inset-0 m-auto h-[2px] w-full rotate-45 bg-current opacity-60" />}
        </button>
      ))}
    </div>
  )
}

export function AddButton({ className, label, style }: { className?: string; label?: string; style?: React.CSSProperties }) {
  const { product, sel, spec } = useProduct()
  const { t } = useT()
  const add = useAddToCart()
  const [burst, setBurst] = useState(0)
  const m = product.models[sel.model]
  const text = label || spec.cta.label || (spec.persona === 'gift' ? t('p.offer') : t('p.add'))
  return (
    <Magnetic strength={0.2}>
      <button
        disabled={!m.available}
        onClick={(e) => { add(e.currentTarget); setBurst((b) => b + 1) }}
        style={style}
        className={cx('relative inline-flex items-center gap-3 overflow-visible rounded-full px-7 py-4 font-semibold transition-transform active:scale-95 disabled:opacity-40', className)}
      >
        <ShoppingBag size={18} /> {m.available ? text : t('p.out')}
        <AnimatePresence>
          {burst > 0 && Array.from({ length: 10 }).map((_, i) => (
            <motion.span key={`${burst}-${i}`} className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-current"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: Math.cos((i / 10) * Math.PI * 2) * 90, y: Math.sin((i / 10) * Math.PI * 2) * 60, opacity: 0, scale: 0.3 }}
              transition={{ duration: 0.7, ease: 'easeOut' }} />
          ))}
        </AnimatePresence>
      </button>
    </Magnetic>
  )
}

export function RatingLine({ onAccent }: { onAccent?: boolean }) {
  const { product } = useProduct()
  const { t, lang } = useT()
  if (!product.rating?.count) return null
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <Stars value={product.rating.value ?? 0} size={14} fill={onAccent ? 'text-current' : undefined} />
      <b>{product.rating.value?.toFixed(2)}</b>
      <span className="opacity-60">· {num(product.rating.count, lang)} {t('p.reviews')}</span>
    </span>
  )
}

/** Floating product image card with 3D tilt + thumbnail strip. */
export function ProductStage({ className, blend }: { className?: string; blend?: boolean }) {
  const { product, sel, spec } = useProduct()
  const m = product.models[sel.model]
  const [i, setI] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 150, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 150, damping: 18 })
  const images = m.images.length ? m.images : product.models.flatMap((x) => x.images)
  const current = images[Math.min(i, images.length - 1)]

  if (!images.length) {
    return (
      <div className={cx('relative', className)}>
        <ChameleonCanvas className="aspect-square w-full" colors={[m?.colorHex ?? spec.theme.accent2, spec.theme.accent, spec.theme.accent2]} distort={0.42} />
        {product.mine && <FindImagesButton className="absolute bottom-6 left-1/2 -translate-x-1/2" />}
      </div>
    )
  }
  return (
    <div className={className}>
      <motion.div
        ref={ref}
        style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          mx.set((e.clientX - r.left) / r.width)
          my.set((e.clientY - r.top) / r.height)
        }}
        onPointerLeave={() => { mx.set(0.5); my.set(0.5) }}
        className={cx('relative aspect-square w-full overflow-hidden rounded-[2rem]', blend ? 'rounded-full bg-[#f2f2f2] shadow-[0_50px_100px_-30px_rgba(0,0,0,0.45)]' : 'bg-white shadow-[0_60px_120px_-40px_rgba(0,0,0,0.6)]')}
        data-cursor
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.img key={current} src={img(current, 1200)} alt={product.title} data-stage-img
            className={cx('absolute inset-0 h-full w-full', blend ? 'object-contain p-[9%]' : 'object-cover')}
            initial={{ opacity: 0, scale: 1.08, rotate: blend ? -8 : 0 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        </AnimatePresence>
      </motion.div>
      {images.length >= 3 && <View3DButton />}
      {images.length > 1 && (
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1" data-lenis-prevent>
          {images.slice(0, 12).map((src, k) => (
            <button key={src} onClick={() => setI(k)} className={cx('h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white ring-2 transition-all', k === i ? 'ring-current' : 'ring-transparent opacity-60 hover:opacity-100')}>
              <img src={img(src, 120)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ expedition: immersive terrain */

export function ImmersiveHero() {
  const { product, spec } = useProduct()
  const { t } = useT()
  const dark = useIsDark()
  const progress = useRef(0)
  const root = useRef<HTMLElement>(null)
  const hud = product.benefits.map((b) => ({ label: b.label, value: keyNumber(b.value) })).filter((x) => x.value).slice(0, 4)

  useGSAP(() => {
    ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom top', scrub: true, onUpdate: (s) => { progress.current = s.progress } })
  }, { scope: root })

  const line = dark ? spec.theme.accent : '#2F3B2A'
  const line2 = dark ? spec.theme.accent2 : spec.theme.accent2
  const bg = dark ? '#07080A' : '#EFEBE0'

  return (
    <section ref={root} className="relative min-h-[100svh] overflow-hidden">
      <TerrainCanvas className="absolute inset-0" line={line} line2={line2} bg={bg} progress={progress} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg via-transparent to-bg/40" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_70%_at_18%_55%,var(--bg)_25%,transparent_75%)] opacity-90" />
      <div className="relative mx-auto grid min-h-[100svh] max-w-7xl items-center gap-10 px-6 pb-24 pt-32 lg:grid-cols-[1.15fr_1fr] lg:pt-40">
        <div>
          <motion.p className="eyebrow mb-6 flex items-center gap-3 !text-fg/70" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <span className="h-px w-10 bg-accent" /> {spec.hero.eyebrow}
          </motion.p>
          <h1 key={spec.hero.headline} className="font-display text-[clamp(2.4rem,6vw,5.6rem)] font-semibold leading-[0.98] tracking-[-0.03em]">
            <SplitWords text={spec.hero.headline} />
          </h1>
          <motion.p key={spec.hero.subline} className="mt-6 max-w-xl text-base leading-relaxed text-fg/75 md:text-lg" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            {spec.hero.subline}
          </motion.p>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3"><RatingLine /></div>
          <div className="mt-8"><PriceBlock /></div>
          <div className="mt-8 flex flex-wrap gap-3">
            <AddButton className="bg-accent text-accent-ink" />
            {product.sizeChart.length > 0 && <Button variant="outline" className="glass" onClick={() => scrollToEl('#sec-sizeAdvisor')}>{t('p.pick')} <ArrowDown size={16} /></Button>}
          </div>
          {hud.length > 0 && (
            <div className="glass mt-10 grid max-w-xl grid-cols-2 overflow-hidden rounded-2xl sm:grid-cols-4">
              {hud.map((h, i) => (
                <motion.div key={h.label} className="border-r hairline px-4 py-3 last:border-r-0" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.1 }}>
                  <div className="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-muted">{h.label}</div>
                  <div className="mt-1 font-display text-sm font-semibold">{h.value}</div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
        <ProductStage className="mx-auto w-full max-w-[520px]" />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ sprint: punchy, one-tap */

export function PunchHero() {
  const { product, spec, sel, setSel } = useProduct()
  const { t } = useT()
  const accent = spec.theme.accent
  const ink = inkFor(accent)
  const m = product.models[sel.model]
  const word = (product.nature || product.group2 || product.brand).toUpperCase()
  const pack = product.price.itemQuantity ?? 1

  return (
    <section className="stripes relative overflow-hidden pt-28 lg:pt-40" style={{ background: accent, color: ink }}>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden opacity-[0.12]" aria-hidden>
        <div className="animate-marquee flex w-max whitespace-nowrap font-display text-[22vw] font-bold leading-none" style={{ ['--dur' as string]: '24s' }}>
          {Array.from({ length: 4 }).map((_, i) => <span key={i} className="pr-[4vw]">{word} ✦</span>)}
        </div>
      </div>
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-6 pb-16 lg:grid-cols-2 lg:gap-16">
        <div className="relative isolate order-2 lg:order-1">
          <motion.div className="absolute inset-[8%] rounded-full blur-2xl" animate={{ backgroundColor: m.colorHex === '#000000' ? '#2C2B2E' : m.colorHex }} style={{ opacity: 0.35 }} />
          <ProductStage className="relative mx-auto w-full max-w-[560px]" blend />
        </div>
        <div className="order-1 lg:order-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: ink, color: accent }}><Zap size={13} /> {spec.hero.eyebrow}</span>
            <RatingLine onAccent />
          </div>
          <h1 key={spec.hero.headline} className={cx('mt-6 font-display font-bold uppercase leading-[0.92] tracking-[-0.03em] [overflow-wrap:anywhere]', spec.hero.headline.length > 28 ? 'text-[clamp(2rem,3.6vw,3.4rem)]' : 'text-[clamp(2.4rem,5.4vw,4.8rem)]')}>
            <SplitWords text={spec.hero.headline} stagger={0.035} />
          </h1>
          <p className="mt-5 max-w-lg text-base font-medium opacity-80">{spec.hero.subline}</p>
          <div className="mt-8 space-y-5">
            {product.models.length > 1 && (
              <div>
                <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] opacity-60">{t('p.color')} · {m.colorLabel}</div>
                <Swatches />
              </div>
            )}
            {m.sizes.length > 1 && (
              <div>
                <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] opacity-60">{t('p.size')}</div>
                <SizePills />
              </div>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <PriceBlock big />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border-2 border-current/20">
              <button onClick={() => setSel({ qty: Math.max(1, sel.qty - 1) })} className="grid h-12 w-12 place-items-center" aria-label="−"><Minus size={16} /></button>
              <span className="min-w-[4.5rem] text-center text-sm font-bold">{sel.qty}{pack > 1 ? ` × ${pack}` : ''}</span>
              <button onClick={() => setSel({ qty: sel.qty + 1 })} className="grid h-12 w-12 place-items-center" aria-label="+"><Plus size={16} /></button>
            </div>
            <AddButton className="text-lg" label={spec.cta.label} style={{ background: ink, color: accent }} />
          </div>
          {product.benefits.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {product.benefits.slice(0, 3).map((b) => (
                <span key={b.label} className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold capitalize">{b.label}</span>
              ))}
            </div>
          )}
          {m.url && <a href={m.url} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 opacity-70 hover:opacity-100">{t('p.see')} <ExternalLink size={12} /></a>}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ balanced: calm split */

export function SplitHero() {
  const { product, spec } = useProduct()
  const { t } = useT()
  return (
    <section className="relative overflow-hidden pt-28 lg:pt-40">
      <div className="absolute -left-40 top-20 h-[520px] w-[520px] rounded-full opacity-25 blur-3xl" style={{ background: spec.theme.accent }} />
      <div className="absolute -right-40 bottom-0 h-[420px] w-[420px] rounded-full opacity-20 blur-3xl" style={{ background: spec.theme.accent2 }} />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 lg:grid-cols-2">
        <ProductStage className="mx-auto w-full max-w-[560px]" />
        <div>
          <p className="eyebrow mb-5">{spec.hero.eyebrow}</p>
          <h1 key={spec.hero.headline} className="font-display text-[clamp(2.2rem,5vw,4.4rem)] font-semibold leading-[1] tracking-[-0.03em]"><SplitWords text={spec.hero.headline} /></h1>
          <p className="mt-5 max-w-lg text-muted md:text-lg">{spec.hero.subline}</p>
          <div className="mt-6"><RatingLine /></div>
          <div className="mt-8 space-y-5"><Swatches /><SizePills /></div>
          <div className="mt-8"><PriceBlock /></div>
          <div className="mt-8 flex flex-wrap gap-3">
            <AddButton className="bg-accent text-accent-ink" />
            {product.sizeChart.length > 0 && <Button variant="outline" onClick={() => scrollToEl('#sec-sizeAdvisor')}>{t('p.pick')}</Button>}
          </div>
        </div>
      </div>
    </section>
  )
}

/** Floating "View in 3D" pill over the product photo. */
export function View3DButton() {
  const { t } = useT()
  const setStudio = useUI((s) => s.setStudio)
  return (
    <div className="relative z-10 -mt-14 flex justify-center">
      <motion.button onClick={() => setStudio(true)} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.95 }}
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}
        className="glass flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-fg shadow-[var(--shadow)]">
        <motion.span animate={{ rotateY: 360 }} transition={{ repeat: Infinity, duration: 3, ease: 'linear' }} className="inline-flex"><Box size={16} /></motion.span>
        {t('v3d.open')}
      </motion.button>
    </div>
  )
}

export function FindImagesButton({ className }: { className?: string }) {
  const { t } = useT()
  const setAgent = useUI((s) => s.setAgent)
  return (
    <motion.button onClick={() => setAgent(true)} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}
      className={cx('flex items-center gap-2 rounded-full bg-fg px-5 py-3 text-sm font-semibold text-bg shadow-[var(--shadow)]', className)}>
      <Camera size={16} /> {t('ag.find')}
    </motion.button>
  )
}
