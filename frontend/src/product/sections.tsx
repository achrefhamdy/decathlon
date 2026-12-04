import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react'
import {
  AlertTriangle, BookOpen, CircleSlash, Disc3, Droplets, ExternalLink, Feather, Flame, FlaskConical, Footprints, Gauge,
  Heart, Info, Leaf, Package, Ruler, Shield, ShieldCheck, Sparkles, Wind, Zap, Mountain,
} from 'lucide-react'
import { useProduct } from './context'
import type { SectionType } from '../lib/types'
import { useT } from '../lib/i18n'
import { cx, img, num } from '../lib/format'
import { scrollTop } from '../lib/motion'
import { Stars } from '../components/ui'
import { Studio, type StudioItem } from '../three/Studio3D'
import { useIsDark } from '../lib/motion'
import { useUI } from '../lib/store'
import { Frame2006 } from './eras/Era2006'
import { Frame2016 } from './eras/Era2016'
import { Frame2036 } from './eras/Era2036'
import { Frame2046 } from './eras/Era2046'

/* ------------------------------------------------------------ section frame */

export function SectionFrame({ type, index, title, intro, children }: { type: SectionType; index: number; title: string; intro: string; children: ReactNode }) {
  const { spec, era } = useProduct()
  const props = { type, index, title, intro, children }
  if (era === '2006') return <Frame2006 {...props} />
  if (era === '2016') return <Frame2016 {...props} />
  if (era === '2036') return <Frame2036 {...props} />
  if (era === '2046') return <Frame2046 {...props} />
  const pad = spec.theme.density === 'compact' ? 'py-14 md:py-20' : spec.theme.density === 'airy' ? 'py-20 md:py-32' : 'py-16 md:py-24'
  const punchy = spec.tone === 'punchy'
  return (
    <div className={cx('mx-auto max-w-7xl px-6', pad)}>
      <div className="mb-10 grid gap-4 md:mb-14 md:grid-cols-[120px_1fr]">
        <span className="font-mono text-xs text-muted">{String(index + 1).padStart(2, '0')} / {type}</span>
        <div>
          <motion.h2 key={title} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className={cx('font-display font-semibold tracking-tight', punchy ? 'text-3xl uppercase md:text-5xl' : 'text-3xl md:text-5xl')}>
            {title}
          </motion.h2>
          {intro && <motion.p key={intro} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.15 }} className="mt-4 max-w-2xl text-muted md:text-lg">{intro}</motion.p>}
        </div>
      </div>
      {children}
    </div>
  )
}

export const SECTIONS: Record<SectionType, () => ReactNode> = {
  story: Story, viewer3d: Viewer3D, specs: Specs, sizeAdvisor: SizeAdvisor, benefits: Benefits, reviews: Reviews, lookbook: Lookbook,
  guarantee: Guarantee, labTests: LabTests, care: Care, eco: Eco, sports: Sports, composition: Composition, usage: Usage, manual: Manual,
}

/* ------------------------------------------------------------ story */

function Story() {
  const { product, sel, spec } = useProduct()
  const m = product.models[sel.model]
  const pic = m.images[1] ?? m.images[0]
  const paras = product.description.filter((p) => p !== product.designedFor).slice(0, 4)
  return (
    <div className={cx('grid gap-10', pic && spec.archetype !== 'sprint' && 'lg:grid-cols-[1fr_0.8fr]')}>
      <div>
        <blockquote className="font-display text-2xl font-medium leading-snug tracking-tight md:text-4xl">
          <span className="text-accent">“</span>{product.designedFor || product.catchline}<span className="text-accent">”</span>
        </blockquote>
        <div className="mt-8 space-y-4 text-muted md:columns-2 md:gap-10">
          {paras.map((p, i) => <p key={i} className="break-inside-avoid leading-relaxed">{p}</p>)}
        </div>
      </div>
      {pic && spec.archetype !== 'sprint' && (
        <motion.div className="overflow-hidden rounded-[2rem] bg-white" initial={{ clipPath: 'inset(20% 20% 20% 20% round 2rem)' }} whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 2rem)' }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>
          <img src={img(pic, 1000)} alt="" className="aspect-[4/5] h-full w-full object-cover" loading="lazy" />
        </motion.div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ 3D studio */

export function useStudioItems(): StudioItem[] {
  const { product, sel } = useProduct()
  const m = product.models[sel.model]
  const src = m.images.length >= 3 ? m : product.models.find((x) => x.images.length >= 3) ?? m
  return src.images.slice(0, 14).map((u, i) => ({
    src: u,
    label: src.imageMeta?.[i]?.label || `${product.nature || product.title} · ${String(i + 1).padStart(2, '0')}`,
    credit: src.imageMeta?.[i]?.credit,
  }))
}

function Viewer3D() {
  const { spec } = useProduct()
  const items = useStudioItems()
  const dark = useIsDark()
  const setStudio = useUI((s) => s.setStudio)
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}>
      <Studio items={items} accent={spec.theme.accent} bg={dark ? '#0b0c0f' : '#e9e6dc'} onExpand={() => setStudio(true)}
        className="h-[72vh] min-h-[460px] rounded-[2rem] border hairline" />
    </motion.div>
  )
}

/* ------------------------------------------------------------ specs explorer */

function Specs() {
  const { product, sel } = useProduct()
  const { t } = useT()
  const [active, setActive] = useState(0)
  const [q, setQ] = useState('')
  const list = product.functionalities.map((f, i) => ({ ...f, i })).filter((f) => !q || (f.title + f.value).toLowerCase().includes(q.toLowerCase()))
  const cur = product.functionalities[active]
  const images = product.models[sel.model].images
  return (
    <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        {product.functionalities.length > 6 && (
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('specs.filter')}
            className="mb-4 w-full rounded-full border hairline bg-card px-5 py-3 text-sm outline-none focus:border-accent" />
        )}
        <ul className="relative space-y-1" data-lenis-prevent>
          {list.map((f) => (
            <li key={f.i}>
              <button onClick={() => setActive(f.i)} onMouseEnter={() => setActive(f.i)}
                className={cx('relative flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left transition-colors', active === f.i ? 'text-fg' : 'text-muted hover:text-fg')}>
                {active === f.i && <motion.span layoutId="spec-active" className="absolute inset-0 -z-10 rounded-2xl bg-card ring-1 ring-line" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className="font-mono text-xs">{String(f.i + 1).padStart(2, '0')}</span>
                <span className="text-sm font-semibold">{f.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <AnimatePresence mode="wait">
          {cur && (
            <motion.article key={active} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}
              className="overflow-hidden rounded-[2rem] border hairline bg-card">
              {images.length > 0 && <img src={img(images[active % images.length], 900)} alt="" className="aspect-[16/9] w-full bg-white object-cover" />}
              <div className="p-7 md:p-9">
                <h3 className="font-display text-xl font-semibold">{cur.title}</h3>
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted md:text-[15px]">{cur.value}</p>
              </div>
            </motion.article>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ size advisor */

function SizeAdvisor() {
  const { product, sel, setSel } = useProduct()
  const { t } = useT()
  const chart = product.sizeChart
  const sizes = product.models[sel.model].sizes
  const shoeRanges = useMemo(
    () => sizes.map((s) => { const m = s.label.match(/^(\d{2})\s*[/-]\s*(\d{2})$/); return m ? { size: s.label, min: +m[1], max: +m[2] } : null }).filter(Boolean) as { size: string; min: number; max: number }[],
    [sizes],
  )
  const mode = chart.length ? 'height' : shoeRanges.length >= 2 ? 'shoe' : 'pills'
  const rows = mode === 'height' ? chart : shoeRanges
  const lo = rows.length ? rows[0].min - (mode === 'height' ? 4 : 2) : 0
  const hi = rows.length ? rows[rows.length - 1].max + (mode === 'height' ? 4 : 2) : 0
  const [v, setV] = useState(mode === 'height' ? 176 : 41)
  const match = rows.find((r) => v >= r.min && v < r.max) ?? rows.find((r) => v === r.max)
  const between = mode === 'height' && rows.some((r) => Math.abs(v - r.max) <= 1) && match
  const spring = useSpring(v, { stiffness: 200, damping: 25 })
  useEffect(() => { spring.set(v) }, [v, spring])
  const left = useTransform(spring, (x) => `${((x - lo) / (hi - lo)) * 100}%`)

  useEffect(() => {
    if (match && sizes.some((s) => s.label === match.size)) setSel({ size: match.size })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.size])

  if (mode === 'pills') {
    return (
      <div className="flex flex-wrap gap-3">
        {sizes.map((s) => (
          <button key={s.label} disabled={!s.available} onClick={() => setSel({ size: s.label })}
            className={cx('rounded-2xl border px-6 py-4 font-display text-lg font-semibold transition-all', sel.size === s.label ? 'border-accent bg-accent text-accent-ink' : 'hairline hover:border-fg/40', !s.available && 'line-through opacity-40')}>
            {s.label}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="grid gap-10 rounded-[2rem] border hairline bg-card p-6 md:grid-cols-[1fr_1.4fr] md:p-10">
      <div>
        <label className="eyebrow flex items-center gap-2" htmlFor="size-range"><Ruler size={14} /> {mode === 'height' ? t('size.height') : t('size.shoe')}</label>
        <div className="mt-3 font-display text-6xl font-semibold tracking-tight md:text-7xl">{v}<span className="ml-2 text-2xl text-muted">{mode === 'height' ? 'cm' : 'EU'}</span></div>
        <input id="size-range" type="range" min={lo} max={hi} value={v} onChange={(e) => setV(+e.target.value)} className="mt-6 w-full" />
        <div className="mt-8">
          <div className="eyebrow">{t('size.result')}</div>
          <AnimatePresence mode="wait">
            <motion.div key={match?.size ?? 'none'} initial={{ opacity: 0, scale: 0.8, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.8 }}
              className="mt-2 inline-grid min-w-24 place-items-center rounded-2xl bg-accent px-6 py-3 font-display text-4xl font-bold text-accent-ink">
              {match?.size ?? '—'}
            </motion.div>
          </AnimatePresence>
          <p className="mt-4 text-sm text-muted">{match ? (between ? t('size.between') : '') : t('size.none')}</p>
        </div>
      </div>
      <div className="flex flex-col justify-end">
        <div className="relative pt-10">
          <motion.div className="absolute top-0 -translate-x-1/2 font-mono text-xs font-semibold" style={{ left }}>
            ▼
          </motion.div>
          <div className="flex h-24 gap-1">
            {rows.map((r) => (
              <button key={r.size} onClick={() => setV(Math.round((r.min + r.max) / 2))}
                className={cx('flex flex-col justify-end rounded-xl p-3 text-left transition-colors', match?.size === r.size ? 'bg-accent text-accent-ink' : 'bg-line hover:bg-fg/15')}
                style={{ flexGrow: r.max - r.min }}>
                <span className="font-display text-lg font-semibold">{r.size}</span>
                <span className="font-mono text-[10px] opacity-70">{r.min}–{r.max}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ benefits */

const ICONS: [RegExp, typeof Zap][] = [
  [/vitesse|speed|transmission/i, Gauge], [/frein|brak/i, Disc3], [/rendement|perf|efficien/i, Zap], [/l[ée]g[eè]ret|light|poids/i, Feather],
  [/charg|load|capacit/i, Package], [/frott|abras|r[ée]sist|durab/i, Shield], [/irrit|confort|comfort/i, Heart], [/maintien|support|fit/i, Footprints],
  [/terrain|grip|tout/i, Mountain], [/temp|chaud|froid|isol/i, Flame], [/eau|imper|water/i, Droplets], [/respir|venti|breath/i, Wind],
]
const iconFor = (s: string) => ICONS.find(([re]) => re.test(s))?.[1] ?? Sparkles

function Benefits() {
  const { product, spec } = useProduct()
  const punchy = spec.tone === 'punchy'
  return (
    <div className={cx('grid gap-4', product.benefits.length > 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-3')}>
      {product.benefits.map((b, i) => {
        const Icon = iconFor(`${b.label} ${b.value}`)
        return (
          <motion.div key={b.label} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -6 }}
            className={cx('group relative overflow-hidden rounded-[1.75rem] border hairline p-7', punchy && i === 0 ? 'bg-accent text-accent-ink' : 'bg-card')}>
            <Icon className={cx('mb-10 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110', punchy && i === 0 ? '' : 'text-accent')} size={30} strokeWidth={1.6} />
            <h3 className="font-display text-lg font-semibold capitalize">{b.label}</h3>
            <p className={cx('mt-2 text-sm leading-relaxed', punchy && i === 0 ? 'opacity-80' : 'text-muted')}>{b.value}</p>
          </motion.div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------ reviews */

function Reviews() {
  const { product, sel } = useProduct()
  const { t, lang } = useT()
  const r = product.rating!
  const spring = useSpring(0, { stiffness: 50, damping: 20 })
  const shown = useTransform(spring, (x) => x.toFixed(2))
  const count = useSpring(0, { stiffness: 40, damping: 20 })
  const countShown = useTransform(count, (x) => num(Math.round(x), lang))
  const url = product.models[sel.model].url
  return (
    <motion.div onViewportEnter={() => { spring.set(r.value ?? 0); count.set(r.count) }} viewport={{ once: true }}
      className="grid items-center gap-10 rounded-[2rem] border hairline bg-card p-8 md:grid-cols-[auto_1fr] md:p-12">
      <motion.div className="font-display text-8xl font-semibold tracking-tighter md:text-[10rem]">{shown}</motion.div>
      <div>
        <Stars value={r.value ?? 0} size={28} />
        <p className="mt-4 font-display text-2xl font-semibold md:text-3xl"><motion.span>{countShown}</motion.span> <span className="text-muted">{t('p.reviews')}</span></p>
        <p className="mt-2 text-muted">{t('rev.trust', { n: num(r.count, lang) })}</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-line">
          <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} whileInView={{ width: `${((r.value ?? 0) / 5) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }} />
        </div>
        {url && <a href={url} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('rev.read')} <ExternalLink size={14} /></a>}
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------ lookbook */

function Lookbook() {
  const { product, sel, setSel } = useProduct()
  const { t } = useT()
  return (
    <div className="no-scrollbar -mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-4" data-lenis-prevent>
      {product.models.map((m, i) => (
        <motion.button key={m.id} whileHover={{ y: -8 }} onClick={() => { setSel({ model: i, size: null }); scrollTop(false) }}
          className={cx('w-64 shrink-0 snap-start overflow-hidden rounded-[1.75rem] border-2 text-left transition-colors md:w-72', sel.model === i ? 'border-accent' : 'border-transparent')}>
          <div className="aspect-square bg-white">{m.images[0] && <img src={img(m.images[0], 600)} alt={m.colorLabel} loading="lazy" className="h-full w-full object-contain" />}</div>
          <div className="flex items-center gap-3 bg-card p-4">
            <span className="h-5 w-5 rounded-full ring-1 ring-line" style={{ background: m.colorHex }} />
            <span className="flex-1 text-sm font-semibold capitalize">{m.colorLabel}</span>
            {!m.available && <span className="font-mono text-[10px] uppercase text-muted">{t('p.out')}</span>}
          </div>
        </motion.button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ guarantee timeline */

function Guarantee() {
  const { product } = useProduct()
  const { t } = useT()
  const items = useMemo(() => {
    const parts = product.guarantee.text.split(/[,.;\n]\s*/).map((s) => s.trim()).filter(Boolean)
    const parsed = parts.map((p) => {
      const life = /\bvie\b|lifetime/i.test(p)
      const y = p.match(/(\d+)\s*(ans?|years?)/i)
      const label = p.replace(/garantie|warranty|à vie|lifetime|\d+\s*(ans?|years?)|^(pour|for)\s+|\b(pour|for)\s+(le|la|les|l')?\s*/gi, ' ').replace(/\s+/g, ' ').trim()
      return { label: label || 'Garantie', years: life ? Infinity : y ? +y[1] : null }
    }).filter((x) => x.years !== null) as { label: string; years: number }[]
    if (!parsed.length && product.guarantee.years) parsed.push({ label: product.nature || 'Produit', years: product.guarantee.years })
    return parsed
  }, [product])
  const finite = items.filter((i) => isFinite(i.years)).map((i) => i.years)
  const scale = Math.max(...finite, 2) * 1.25
  return (
    <div className="space-y-5">
      {items.map((it, i) => (
        <div key={i} className="grid items-center gap-4 md:grid-cols-[220px_1fr_110px]">
          <span className="text-sm font-semibold capitalize">{it.label}</span>
          <div className="relative h-12 overflow-hidden rounded-full bg-line">
            <motion.div className="absolute inset-y-0 left-0 flex items-center justify-end rounded-full bg-accent pr-4 text-accent-ink"
              initial={{ width: 0 }} whileInView={{ width: isFinite(it.years) ? `${(it.years / scale) * 100}%` : '100%' }} viewport={{ once: true }}
              transition={{ duration: 1.4, delay: i * 0.15, ease: [0.16, 1, 0.3, 1] }}>
              {!isFinite(it.years) && <span className="font-display text-xl">∞</span>}
            </motion.div>
          </div>
          <span className="font-display text-lg font-semibold md:text-right">
            {isFinite(it.years) ? t(it.years > 1 ? 'guar.years' : 'guar.year', { n: it.years }) : t('guar.lifetime')}
          </span>
        </div>
      ))}
      <p className="flex items-center gap-2 pt-2 text-sm text-muted"><ShieldCheck size={16} className="text-accent" /> {product.guarantee.text || t((product.guarantee.years ?? 0) > 1 ? 'guar.years' : 'guar.year', { n: product.guarantee.years ?? 0 })}</p>
    </div>
  )
}

/* ------------------------------------------------------------ lab tests */

function LabTests() {
  const { product } = useProduct()
  const lines = product.labTests.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    // leading ALL-CAPS words ("TESTS EN LABORATOIRE") become the card label
    const words = l.split(' ')
    let k = 0
    while (k < words.length && /[A-ZÀ-Ý]/.test(words[k]) && words[k] === words[k].toUpperCase()) k++
    return k >= 2 ? { label: words.slice(0, k).join(' ').replace(/:$/, ''), text: words.slice(k).join(' ') } : { label: '', text: l }
  })
  const hl = (s: string) => s.split(/((?:ISO|EN)\s?\d{3,5}(?:-\d+)?)/g).map((p, i) =>
    i % 2 ? <mark key={i} className="rounded bg-accent px-1.5 py-0.5 font-mono text-xs text-accent-ink">{p}</mark> : p)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {lines.map((l, i) => (
        <motion.div key={i} initial={{ opacity: 0, x: i % 2 ? 20 : -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
          className={cx('flex gap-4 rounded-[1.5rem] border hairline bg-card p-6', i === 0 && 'md:col-span-2')}>
          <FlaskConical className="mt-0.5 shrink-0 text-accent" size={20} />
          <div>
            {l.label && <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em]">{l.label}</div>}
            <p className="text-sm leading-relaxed text-muted">{hl(l.text)}</p>
          </div>
        </motion.div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ care */

const CARE_ICONS: [RegExp, typeof Info][] = [[/sec\b|dry clean/i, CircleSlash], [/s[èe]che|dry/i, Wind], [/repass|iron/i, Flame], [/lav|wash/i, Droplets], [/blanch|bleach/i, CircleSlash]]

function Care() {
  const { product } = useProduct()
  const { t } = useT()
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ul className="grid gap-2">
        {product.care.symbols.map((s) => {
          const Icon = CARE_ICONS.find(([re]) => re.test(s))?.[1] ?? Info
          return (
            <li key={s} className="flex items-start gap-4 rounded-2xl border hairline bg-card px-5 py-4 text-sm">
              <Icon size={18} className="mt-0.5 shrink-0 text-accent" /> {s}
            </li>
          )
        })}
      </ul>
      <div className="space-y-4">
        {product.care.maintenance && (
          <div className="rounded-[1.5rem] bg-accent p-7 text-accent-ink">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-70">{t('care.maint')}</div>
            <p className="mt-3 whitespace-pre-line leading-relaxed">{product.care.maintenance}</p>
          </div>
        )}
        {product.care.storage && (
          <div className="rounded-[1.5rem] border hairline bg-card p-7">
            <div className="eyebrow">{t('care.storage')}</div>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{product.care.storage}</p>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ eco */

function Eco() {
  const { product } = useProduct()
  const { t, lang } = useT()
  const c = product.climate!
  const parts = (['production', 'transport', 'use', 'endOfLife'] as const).map((k) => ({ k, v: c[k] ?? 0 }))
  const sum = parts.reduce((a, p) => a + p.v, 0) || 1
  const colors = ['var(--accent)', 'var(--accent-2)', 'var(--fg)', 'var(--muted)']
  let acc = 0
  const R = 70
  const C = 2 * Math.PI * R
  return (
    <div className="grid items-center gap-10 rounded-[2rem] border hairline bg-card p-8 md:grid-cols-[auto_1fr] md:p-12">
      <div className="relative mx-auto h-64 w-64">
        <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
          <circle cx="90" cy="90" r={R} fill="none" stroke="var(--line)" strokeWidth="18" />
          {parts.map((p, i) => {
            const len = (p.v / sum) * C
            const el = (
              <motion.circle key={p.k} cx="90" cy="90" r={R} fill="none" stroke={colors[i]} strokeWidth="18" strokeLinecap="butt"
                strokeDasharray={`${len} ${C}`} initial={{ strokeDashoffset: len }} whileInView={{ strokeDashoffset: -acc }} viewport={{ once: true }}
                transition={{ duration: 1.3, delay: i * 0.15, ease: [0.16, 1, 0.3, 1] }} />
            )
            acc += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <Leaf className="mx-auto text-accent" size={20} />
            <div className="mt-1 font-display text-4xl font-semibold">{num(c.total ?? sum, lang, 2)}</div>
            <div className="mx-auto max-w-[9rem] text-[11px] text-muted">{t('eco.total')}</div>
          </div>
        </div>
      </div>
      <ul className="space-y-3">
        {parts.map((p, i) => (
          <li key={p.k} className="flex items-center gap-4">
            <span className="h-3 w-3 rounded-full" style={{ background: colors[i] }} />
            <span className="flex-1 text-sm">{t(`eco.${p.k}`)}</span>
            <span className="font-mono text-sm">{num(p.v, lang, 3)} kg</span>
            <span className="w-14 text-right font-mono text-xs text-muted">{Math.round((p.v / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------ sports */

function Sports() {
  const { product } = useProduct()
  const all = [...new Set([...product.sports, ...product.activities])]
  if (all.length <= 8) {
    return (
      <div className="flex flex-wrap gap-3">
        {all.map((s, i) => (
          <motion.span key={s} initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}
            className="rounded-full border hairline bg-card px-6 py-3 font-display text-lg font-semibold capitalize">{s}</motion.span>
        ))}
      </div>
    )
  }
  const half = Math.ceil(all.length / 2)
  const rows = [all.slice(0, half), all.slice(half)]
  return (
    <div className="-mx-6 space-y-3 overflow-hidden">
      {rows.map((row, r) => (
        <div key={r} className={cx('flex w-max gap-3', r ? 'animate-marquee-rev' : 'animate-marquee')} style={{ ['--dur' as string]: `${row.length * 3}s` }}>
          {[...row, ...row].map((s, i) => (
            <span key={i} className={cx('whitespace-nowrap rounded-full px-6 py-3 font-display text-lg font-semibold capitalize', i % 3 === 0 ? 'bg-accent text-accent-ink' : 'border hairline bg-card')}>{s}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------ composition */

function Composition() {
  const { product, sel } = useProduct()
  const comp = product.models[sel.model].composition.length ? product.models[sel.model].composition : product.models.find((m) => m.composition.length)?.composition ?? []
  const colors = ['var(--accent)', 'var(--accent-2)', 'var(--fg)', 'var(--muted)', 'var(--line)']
  return (
    <div>
      <div className="flex h-20 overflow-hidden rounded-[1.25rem]">
        {comp.map((c, i) => (
          <motion.div key={c.material} className="flex items-end p-3" style={{ background: colors[i % colors.length] }}
            initial={{ width: 0 }} whileInView={{ width: `${c.pct}%` }} viewport={{ once: true }} transition={{ duration: 1.2, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}>
            {c.pct >= 12 && <span className="font-display text-lg font-semibold mix-blend-difference text-white">{Math.round(c.pct)}%</span>}
          </motion.div>
        ))}
      </div>
      <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
        {comp.map((c, i) => (
          <li key={c.material} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 rounded-full ring-1 ring-line" style={{ background: colors[i % colors.length] }} /> {c.material} <span className="font-mono text-muted">{c.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------ usage & manual */

function Usage() {
  const { product } = useProduct()
  const big = product.usageRestriction.match(/(\d+)\s*kg/i)
  return (
    <div className="flex flex-col gap-6 rounded-[2rem] border-2 border-dashed border-accent/60 p-8 md:flex-row md:items-center md:p-10">
      <AlertTriangle className="shrink-0 text-accent" size={36} />
      {big && <span className="font-display text-6xl font-semibold">{big[1]}<span className="text-2xl text-muted"> kg</span></span>}
      <p className="text-lg">{product.usageRestriction}</p>
    </div>
  )
}

function Manual() {
  const { product } = useProduct()
  const { t } = useT()
  return (
    <a href={product.notice!} target="_blank" rel="noreferrer" className="group flex items-center gap-6 rounded-[2rem] border hairline bg-card p-8 transition-colors hover:border-accent md:p-10">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent text-accent-ink transition-transform group-hover:-rotate-6"><BookOpen /></span>
      <span className="flex-1 font-display text-xl font-semibold">{t('manual.open')}</span>
      <ExternalLink className="text-muted transition-transform group-hover:translate-x-1" />
    </a>
  )
}

