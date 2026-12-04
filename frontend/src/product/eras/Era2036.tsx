import { useMemo, useRef, type ReactNode } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { BadgeCheck, FileText, Fingerprint, Leaf, Recycle, ShieldCheck, Wrench } from 'lucide-react'
import { useImages, useProduct, pick } from '../context'
import { AddButton, FindImagesButton, PriceBlock, RatingLine, SizePills, Swatches, View3DButton } from '../heroes'
import { useT } from '../../lib/i18n'
import { img } from '../../lib/format'
import { ChameleonCanvas } from '../../three/ChameleonOrb'

/* Room 2036 (prediction) — spatial computing: panes floating in depth, objects that annotate themselves,
   a scanning beam, and the digital product passport. Every passport row comes from real product data. */

const SPOTS: [number, number][] = [[0.3, 0.3], [0.72, 0.36], [0.4, 0.74], [0.76, 0.72]]

/** Digital product passport rows — only facts present in the product sheet. */
export function usePassport() {
  const { product } = useProduct()
  const { lang } = useT()
  return useMemo(() => {
    const comp = product.models[0]?.composition ?? []
    const rows: { icon: typeof Leaf; k: string; v: string }[] = []
    if (comp.length) rows.push({ icon: Recycle, k: pick(lang, 'Matériaux', 'Materials'), v: comp.slice(0, 2).map((c) => `${c.pct}% ${c.material}`).join(' · ') })
    else if (product.models[0]?.compositionText) rows.push({ icon: Recycle, k: pick(lang, 'Matériaux', 'Materials'), v: product.models[0].compositionText.slice(0, 60) })
    if (product.guarantee.years) rows.push({ icon: ShieldCheck, k: pick(lang, 'Garantie', 'Warranty'), v: pick(lang, `${product.guarantee.years} ans`, `${product.guarantee.years} years`) })
    if (product.climate?.total) rows.push({ icon: Leaf, k: pick(lang, 'Empreinte', 'Footprint'), v: `${product.climate.total.toFixed(1)} kg CO₂e` })
    if (product.care.maintenance || product.care.symbols.length) rows.push({ icon: Wrench, k: pick(lang, 'Entretien', 'Care'), v: product.care.symbols.length ? pick(lang, `${product.care.symbols.length} consignes`, `${product.care.symbols.length} instructions`) : pick(lang, 'conseils fournis', 'guidance provided') })
    if (product.notice) rows.push({ icon: FileText, k: pick(lang, 'Notice', 'Manual'), v: pick(lang, 'disponible', 'available') })
    // a transparent, data-derived estimate (not an official score)
    const score = Math.min(10, (product.guarantee.years ? Math.min(product.guarantee.years, 10) * 0.45 : 0) + (product.notice ? 1.8 : 0)
      + (product.care.maintenance ? 1.2 : 0) + (product.labTests ? 1.6 : 0) + (comp.length ? 1 : 0) + (product.climate ? 1 : 0))
    return { rows, score: Math.round(score * 10) / 10, id: `DPP-${product.id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}` }
  }, [product, lang])
}

function SpatialPane() {
  const { product, spec } = useProduct()
  const images = useImages()
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [16, -16]), { stiffness: 90, damping: 16 })
  const ry = useSpring(useTransform(mx, [0, 1], [-20, 20]), { stiffness: 90, damping: 16 })
  const labels = [...product.benefits.map((b) => b.label), ...product.functionalities.map((f) => f.title)].filter(Boolean).slice(0, 4)
  const src = images[0]

  return (
    <div className="relative" style={{ perspective: 1200 }}
      onPointerMove={(e) => { const r = ref.current!.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height) }}
      onPointerLeave={() => { mx.set(0.5); my.set(0.5) }}>
      <motion.div ref={ref} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        initial={{ opacity: 0, rotateX: 40, y: 80 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative aspect-square w-full">
        {/* back glow */}
        <div className="absolute inset-[8%] rounded-[30px] blur-3xl" style={{ transform: 'translateZ(-80px)', background: `radial-gradient(circle, ${spec.theme.accent}66, transparent 70%)` }} />
        {/* glass pane */}
        <div className="glass absolute inset-0 overflow-hidden rounded-[22px]" style={{ transform: 'translateZ(0px)' }}>
          {src ? (
            <>
              <img src={img(src, 1200)} alt={product.title} data-stage-img className="absolute inset-0 h-full w-full object-contain p-[8%] [filter:drop-shadow(0_30px_40px_rgba(0,0,0,0.35))]" />
              {/* wireframe pass revealed by the scanning beam */}
              <img src={img(src, 1200)} alt="" aria-hidden className="absolute inset-0 h-full w-full object-contain p-[8%] mix-blend-screen [filter:grayscale(1)_invert(1)_contrast(3)_sepia(1)_hue-rotate(140deg)_saturate(6)] [mask-image:linear-gradient(to_bottom,transparent_0%,black_48%,black_52%,transparent_100%)] [mask-size:100%_35%] [mask-repeat:no-repeat] [animation:scanmask_3.6s_ease-in-out_infinite]" />
            </>
          ) : (
            <ChameleonCanvas className="absolute inset-0" colors={[spec.theme.accent2, spec.theme.accent, '#5ef2ff']} distort={0.45} />
          )}
          <div className="pointer-events-none absolute inset-x-0 h-[2px] bg-[#5ef2ff] shadow-[0_0_24px_6px_rgba(94,242,255,0.55)] [animation:scan_3.6s_ease-in-out_infinite]" />
          {/* HUD corners */}
          {['left-3 top-3 border-l-2 border-t-2', 'right-3 top-3 border-r-2 border-t-2', 'left-3 bottom-3 border-l-2 border-b-2', 'right-3 bottom-3 border-r-2 border-b-2'].map((c) => (
            <span key={c} className={`absolute h-6 w-6 border-[#5ef2ff]/70 ${c}`} />
          ))}
          <span className="absolute left-5 top-4 font-mono text-[9px] uppercase tracking-[0.25em] text-[#5ef2ff]">scan · live</span>
        </div>
        {/* annotations float in front of the pane */}
        {src && labels.map((l, k) => {
          const [x, y] = SPOTS[k]
          const right = x > 0.5
          return (
            <motion.div key={l} className="absolute" style={{ left: `${x * 100}%`, top: `${y * 100}%`, transform: 'translateZ(90px)' }}
              initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.3 + k * 0.35, type: 'spring', stiffness: 200, damping: 16 }}>
              <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full border-2 border-[#5ef2ff] bg-[#5ef2ff]/30" />
              <span className="absolute -left-2 -top-2 h-4 w-4 animate-ping rounded-full bg-[#5ef2ff]/50" />
              <span className={`absolute top-0 h-px w-14 bg-[#5ef2ff]/80 ${right ? 'left-2' : 'right-2'}`} />
              <span className={`glass absolute -top-3 whitespace-nowrap rounded-md px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-fg ${right ? 'left-16' : 'right-16'}`}>{l.slice(0, 26)}</span>
            </motion.div>
          )
        })}
      </motion.div>
    </div>
  )
}

export function Passport({ compact }: { compact?: boolean }) {
  const { lang } = useT()
  const { rows, score, id } = usePassport()
  if (!rows.length) return null
  return (
    <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }} className="glass rounded-[14px] p-4">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
        <span className="flex items-center gap-1.5"><Fingerprint size={12} className="text-[#5ef2ff]" /> {pick(lang, 'Passeport produit', 'Product passport')}</span>
        <span>{id}</span>
      </div>
      <div className={`mt-3 grid gap-x-4 gap-y-2 ${compact ? '' : 'sm:grid-cols-2'}`}>
        {rows.map((r, k) => (
          <motion.div key={r.k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 + k * 0.08 }} className="flex items-center gap-2 text-sm">
            <r.icon size={14} className="shrink-0 text-[#5ef2ff]" /><span className="text-muted">{r.k}</span><span className="ml-auto truncate font-medium">{r.v}</span>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><motion.div className="h-full rounded-full" style={{ background: 'var(--holo, #5ef2ff)' }} initial={{ width: 0 }} animate={{ width: `${score * 10}%` }} transition={{ delay: 1.4, duration: 1.2 }} /></div>
        <span className="font-mono text-xs"><BadgeCheck size={12} className="mr-1 inline text-[#5ef2ff]" />{score}/10</span>
      </div>
      <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted">{pick(lang, 'Indice de durabilité · estimation Caméléon à partir de la fiche', 'Durability index · Caméléon estimate from the product sheet')}</div>
    </motion.div>
  )
}

export function Hero2036() {
  const { product, spec } = useProduct()
  const images = useImages()
  const words = spec.hero.headline.split(' ')
  return (
    <section className="relative min-h-[100svh] overflow-hidden pb-16 pt-28">
      <div aria-hidden className="pointer-events-none absolute inset-x-[-50%] bottom-[-10%] h-[60%] [mask-image:linear-gradient(to_top,black,transparent_85%)]" style={{ transform: 'perspective(500px) rotateX(72deg)' }}>
        <div className="spatial-grid h-full w-full" />
      </div>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[58%] h-40 w-[90%] -translate-x-1/2 rounded-full bg-[#5ef2ff]/20 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-mono text-[11px] uppercase tracking-[0.3em] text-muted">
            spatial://{product.brand.toLowerCase()}/{(product.nature || 'item').toLowerCase().replace(/\s+/g, '-')}
          </motion.div>
          <h1 className="mt-4 font-display text-[clamp(2.4rem,5.4vw,5rem)] font-semibold leading-[0.95] tracking-tight">
            {words.map((w, k) => (
              <motion.span key={k} className={`mr-[0.25em] inline-block ${k === words.length - 1 ? 'holo-text' : ''}`}
                initial={{ opacity: 0, z: -200, rotateX: 60, filter: 'blur(12px)' }} animate={{ opacity: 1, z: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.2 + k * 0.07, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>{w}</motion.span>
            ))}
          </h1>
          {spec.hero.subline && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-5 max-w-lg text-muted">{spec.hero.subline}</motion.p>}
          <div className="mt-6"><RatingLine /></div>
          <div className="mt-6 max-w-lg"><Passport /></div>
          <div className="mt-6 flex flex-wrap items-end gap-6"><PriceBlock /><Swatches /></div>
          <div className="mt-4"><SizePills dense /></div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <AddButton className="holo-border text-fg" />
          </div>
        </div>
        <div>
          <SpatialPane />
          {images.length >= 3 && <div className="mt-8"><View3DButton /></div>}
          {!images.length && product.mine && <div className="mt-6 flex justify-center"><FindImagesButton /></div>}
        </div>
      </div>
    </section>
  )
}

export function Frame2036({ type, index, title, intro, children }: { type: string; index: number; title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-6 py-6" style={{ perspective: 1400 }}>
      <motion.div initial={{ opacity: 0, rotateX: 16, y: 80, scale: 0.96 }} whileInView={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }} viewport={{ once: false, amount: 0.12 }}
        transition={{ type: 'spring', stiffness: 70, damping: 18 }} style={{ transformOrigin: '50% 100%' }}
        className="glass rounded-[14px] p-6 md:p-10">
        <div className="mb-8 flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#5ef2ff]">sec.{String(index + 1).padStart(2, '0')} // {type}</span>
          <span className="h-px flex-1 bg-[linear-gradient(90deg,#5ef2ff,#b56bff,transparent)]" />
        </div>
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-5xl">{title}</h2>
        {intro && <p className="mb-10 mt-3 max-w-2xl text-muted">{intro}</p>}
        <div className={intro ? '' : 'mt-10'}>{children}</div>
      </motion.div>
    </div>
  )
}

export function Backdrop2036() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(94,242,255,0.16),transparent_55%),radial-gradient(ellipse_at_90%_80%,rgba(181,107,255,0.14),transparent_50%)]" />
      <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(1px_1px_at_20px_30px,var(--fg),transparent),radial-gradient(1px_1px_at_120px_80px,var(--fg),transparent),radial-gradient(1px_1px_at_200px_160px,var(--fg),transparent)] [background-size:240px_200px] dark:opacity-40" />
    </div>
  )
}

export function Footer2036() {
  const { lang } = useT()
  return <div className="py-10 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-muted">{pick(lang, 'session spatiale · passeport vérifié · prédiction 2036', 'spatial session · passport verified · 2036 prediction')}</div>
}
