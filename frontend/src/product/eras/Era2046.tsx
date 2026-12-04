import { useRef, type ReactNode } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useImages, useProduct, pick } from '../context'
import { AddButton, FindImagesButton, PriceBlock, RatingLine, SizePills, Swatches, View3DButton } from '../heroes'
import { useT } from '../../lib/i18n'
import { img } from '../../lib/format'
import { useIsDark } from '../../lib/motion'
import { ParticleMemory } from '../../three/ParticleMemory'
import { ChameleonCanvas } from '../../three/ChameleonOrb'

/* Room 2046 (prediction) — memories of the future. No chrome, only light: the product is a cloud of
   particles that gathers, breathes and fades as you scroll. Text arrives out of blur and leaves into it. */

export function Hero2046() {
  const { product, spec } = useProduct()
  const { lang } = useT()
  const images = useImages()
  const dark = useIsDark()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const blur = useTransform(scrollYProgress, [0, 0.55], ['blur(0px)', 'blur(14px)'])
  const opacity = useTransform(scrollYProgress, [0, 0.6], [1, 0])
  const words = spec.hero.headline.split(' ')
  const fallback = <ChameleonCanvas className="h-full w-full" colors={['#7cf5c8', spec.theme.accent, '#ffb86b']} distort={0.5} />

  return (
    <>
      <section ref={ref} className="relative h-[100svh] min-h-[680px] overflow-hidden">
        <div className="absolute inset-0 lg:left-[28%]">
          {images[0]
            ? <ParticleMemory src={img(images[0], 600) ?? images[0]} dark={dark} fade={scrollYProgress} className="h-full w-full" fallback={<img src={img(images[0], 1200)} alt="" className="h-full w-full object-contain p-[12%] opacity-90 [filter:blur(0.5px)]" />} />
            : fallback}
        </div>
        <motion.div style={{ filter: blur, opacity }} className="pointer-events-none relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-24">
          <motion.div initial={{ opacity: 0, filter: 'blur(10px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.4, duration: 1.4 }}
            className="font-mono text-[11px] uppercase tracking-[0.35em] text-muted">
            {pick(lang, 'Souvenir', 'Memory')} n° 2046·{product.id.slice(-5).toUpperCase()}
          </motion.div>
          <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.6rem,6.4vw,6rem)] italic leading-[0.98]">
            {words.map((w, k) => (
              <motion.span key={k} className="mr-[0.22em] inline-block" initial={{ opacity: 0, filter: 'blur(22px)', y: 12 }} animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                transition={{ delay: 0.8 + k * 0.14, duration: 1.8, ease: [0.16, 1, 0.3, 1] }}>{w}</motion.span>
            ))}
          </h1>
          {spec.hero.subline && (
            <motion.p initial={{ opacity: 0, filter: 'blur(12px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 1.6, duration: 1.6 }}
              className="mt-5 max-w-xl font-display text-lg italic text-muted md:text-xl">{spec.hero.subline}</motion.p>
          )}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.1, duration: 1.2 }} className="pointer-events-auto mt-8 flex flex-wrap items-end gap-x-8 gap-y-4">
            <PriceBlock />
            <Swatches />
            <SizePills dense />
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.3, duration: 1.2 }} className="pointer-events-auto mt-6 flex flex-wrap items-center gap-6">
            <AddButton className="border border-current/25 bg-transparent text-fg backdrop-blur-md hover:bg-fg hover:text-bg" />
            <RatingLine />
          </motion.div>
          {!images.length && product.mine && <FindImagesButton className="pointer-events-auto mt-6 w-fit" />}
        </motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3 }} className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-center">
          <div className="font-display text-xs italic text-muted">{pick(lang, 'Ce souvenir s’efface…', 'This memory is fading…')}</div>
          <motion.div className="mx-auto mt-2 h-8 w-px origin-top bg-fg/40" animate={{ scaleY: [0, 1, 0], y: [0, 0, 16] }} transition={{ repeat: Infinity, duration: 2.4 }} />
        </motion.div>
      </section>
      {images.length >= 3 && <div className="relative z-10 -mt-4 mb-6"><View3DButton /></div>}
      <LifeLine />
    </>
  )
}

/** An object's whole life, 2046-style. The first three steps come from the product sheet; the last two are the projection. */
function LifeLine() {
  const { product } = useProduct()
  const { lang } = useT()
  const comp = product.models[0]?.composition?.[0]
  const steps = [
    { k: pick(lang, 'Fabriqué', 'Made'), v: [product.brand, comp ? `${comp.pct}% ${comp.material}` : ''].filter(Boolean).join(' · ') },
    { k: pick(lang, 'Vécu', 'Lived'), v: [...product.sports, ...product.activities].slice(0, 2).join(' · ') || product.nature },
    { k: pick(lang, 'Réparé', 'Repaired'), v: [product.guarantee.years ? pick(lang, `garanti ${product.guarantee.years} ans`, `${product.guarantee.years}-year warranty`) : '', product.notice ? pick(lang, 'notice ouverte', 'open manual') : product.care.maintenance ? pick(lang, 'entretien documenté', 'documented care') : ''].filter(Boolean).join(' · ') },
    { k: pick(lang, 'Transmis', 'Passed on'), v: pick(lang, 'revendu, loué ou donné', 'resold, rented or given') },
    { k: pick(lang, 'Régénéré', 'Regenerated'), v: pick(lang, 'ses matériaux renaissent', 'its materials are reborn') },
  ]
  return (
    <section className="relative mx-auto max-w-6xl px-6 py-24">
      <div className="text-center">
        <div className="font-mono text-[11px] uppercase tracking-[0.35em] text-muted">{pick(lang, 'Une vie d’objet · projection 2046', 'An object’s life · 2046 projection')}</div>
      </div>
      <div className="relative mt-14">
        <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="absolute left-0 top-[22px] hidden h-[60px] w-full md:block" aria-hidden>
          <motion.path d="M 20 60 C 180 0, 260 120, 420 60 S 680 0, 820 60 S 960 100, 980 60" fill="none" stroke="url(#ll)" strokeWidth="1.6"
            initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 2.6, ease: 'easeInOut' }} />
          <defs><linearGradient id="ll"><stop offset="0" stopColor="#ffb86b" /><stop offset="0.5" stopColor="var(--accent)" /><stop offset="1" stopColor="#7cf5c8" /></linearGradient></defs>
        </svg>
        <ol className="relative grid gap-10 md:grid-cols-5 md:gap-4">
          {steps.map((s, i) => (
            <motion.li key={s.k} initial={{ opacity: 0, filter: 'blur(10px)', y: 20 }} whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }} viewport={{ once: true, amount: 0.5 }}
              transition={{ delay: 0.3 + i * 0.4, duration: 1.2 }} className="text-center">
              <span className="relative mx-auto grid h-12 w-12 place-items-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-accent/20 [animation-duration:3s]" />
                <span className="h-3 w-3 rounded-full bg-accent shadow-[0_0_20px_4px_var(--accent)]" />
              </span>
              <div className="mt-4 font-display text-2xl italic">{s.k}</div>
              <div className="mt-1 text-sm text-muted">{s.v || '—'}</div>
              {i >= 3 && <div className="mt-1 font-mono text-[9px] uppercase tracking-widest text-muted/70">{pick(lang, 'projection', 'projection')}</div>}
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Frame2046({ index, title, intro, children }: { index: number; title: string; intro: string; children: ReactNode }) {
  const { lang } = useT()
  return (
    <motion.div className="mx-auto max-w-6xl px-6 py-20 md:py-28"
      initial={{ opacity: 0, filter: 'blur(16px)' }} whileInView={{ opacity: 1, filter: 'blur(0px)' }} viewport={{ once: false, amount: 0.12 }} transition={{ duration: 1.4, ease: 'easeOut' }}>
      <div className="mb-14 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.35em] text-muted">{pick(lang, 'fragment', 'fragment')} {String(index + 1).padStart(2, '0')}</div>
        <h2 className="mx-auto mt-4 max-w-3xl font-display text-4xl italic leading-tight md:text-6xl">{title}</h2>
        {intro && <p className="mx-auto mt-5 max-w-xl font-display text-lg italic text-muted">{intro}</p>}
      </div>
      {children}
    </motion.div>
  )
}

export function Backdrop2046() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-[20%] -top-[20%] h-[70vmax] w-[70vmax] rounded-full bg-[#7cf5c8] opacity-[0.10] blur-[120px] [animation:aurora_26s_ease-in-out_infinite] dark:opacity-[0.09]" />
      <div className="absolute -right-[25%] top-[10%] h-[60vmax] w-[60vmax] rounded-full bg-[#ffb86b] opacity-[0.16] blur-[130px] [animation:aurora_32s_ease-in-out_infinite_reverse] dark:opacity-[0.06]" />
      <div className="absolute bottom-[-30%] left-[20%] h-[60vmax] w-[60vmax] rounded-full bg-accent opacity-[0.08] blur-[140px] [animation:aurora_38s_ease-in-out_infinite]" />
    </div>
  )
}

export function Footer2046() {
  const { lang } = useT()
  return <div className="py-16 text-center font-display text-sm italic text-muted">{pick(lang, '« Vos souvenirs du futur commencent déjà à s’effacer. » — Sujet 2026', '“Your memories of the future are already fading.” — 2026 brief')}</div>
}
