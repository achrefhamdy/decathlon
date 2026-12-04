import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { ArrowUpRight, Landmark } from 'lucide-react'
import { ERAS, type Era, type ProductSummary } from '../../lib/types'
import { ERA_META } from '../../product/eras/meta'
import { useEras, useReducedMotion } from '../../lib/store'
import { useT } from '../../lib/i18n'
import { cx, img } from '../../lib/format'

/* The home page is the museum's entrance hall (national theme 2026: "musée des réussites de l'Humanité,
   2006 → 2046"). Decathlon products are the exhibits; each decade of web design is a room. The same
   product travels from room to room, which is exactly what Caméléon does: one data sheet, many pages. */

const L = (lang: string, fr: string, en: string) => (lang === 'fr' ? fr : en)
const serif = { fontFamily: '"Fraunces Variable", Georgia, serif' }

/** Open a product directly in a given room. */
export function useVisit() {
  const nav = useNavigate()
  const setEra = useEras((s) => s.set)
  return (p: ProductSummary, era: Era) => { setEra(p.id, era); nav(`/p/${p.id}`) }
}

/* ================================================================== hero vitrine */

export function Vitrine({ products }: { products: ProductSummary[] }) {
  const { lang } = useT()
  const reduced = useReducedMotion()
  const visit = useVisit()
  const shelf = products.filter((p) => p.image)
  const [step, setStep] = useState(2)                 // start in 2026 — "vous êtes ici"
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (reduced || paused) return
    const id = setInterval(() => setStep((s) => s + 1), 3800)
    return () => clearInterval(id)
  }, [reduced, paused])
  // one product walks through all five rooms, then the next one takes its place
  const era = ERAS[step % ERAS.length]
  const p = shelf.length ? shelf[Math.floor(step / ERAS.length) % shelf.length] : null
  const m = ERA_META[era]

  // subtle parallax tilt
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 120, damping: 18 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 18 })

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center" style={{ perspective: 1400 }}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5) }}
      onMouseLeave={() => { mx.set(0); my.set(0) }}>
      {/* spotlight cone */}
      <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-[-12%] h-[95%] w-[80%] -translate-x-1/2"
        animate={{ opacity: [0.75, 1, 0.75] }} transition={{ repeat: Infinity, duration: 6 }}
        style={{ background: `conic-gradient(from 180deg at 50% 0%, transparent 155deg, ${m.swatch[0]}38 172deg, ${m.swatch[1]}30 188deg, transparent 205deg)`, filter: 'blur(14px)', transition: 'background 1s' }} />

      {/* year rail */}
      <div className="relative z-10 mb-5 flex items-center gap-1 rounded-full border hairline bg-bg/60 p-1 backdrop-blur" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {ERAS.map((e, i) => (
          <button key={e} onClick={() => setStep(Math.floor(step / ERAS.length) * ERAS.length + i)}
            className={cx('relative rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors', e === era ? 'text-accent-ink' : 'text-muted hover:text-fg')}>
            {e === era && <motion.span layoutId="vit-year" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 320, damping: 28 }} />}
            <span className="relative">{e}</span>
          </button>
        ))}
      </div>

      {/* the case */}
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} className="relative w-[min(78vw,440px)]"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div className="relative aspect-[4/4.4] overflow-hidden rounded-t-[1.6rem] border border-b-0 border-fg/15 bg-gradient-to-b from-fg/[0.05] to-fg/[0.01] shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_0_80px_rgb(255_255_255/0.05)] backdrop-blur-[2px] dark:border-white/15">
          {/* glass glare */}
          <div aria-hidden className="pointer-events-none absolute -left-1/3 top-0 z-20 h-full w-1/3 rotate-12 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          <AnimatePresence mode="wait">
            {p && (
              <motion.button key={`${era}-${p.id}`} onClick={() => visit(p, era)} aria-label={`${p.title} — ${m.room[lang]}`}
                className="absolute inset-0 grid place-items-center p-[9%]"
                initial={{ opacity: 0, scale: 0.92, filter: 'blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 1.04, filter: 'blur(8px)' }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}>
                <Exhibit era={era} p={p} />
              </motion.button>
            )}
          </AnimatePresence>
          {!p && <div className="skeleton absolute inset-[12%] rounded-2xl" />}
        </div>
        {/* plinth */}
        <div className="relative h-16 rounded-b-md bg-gradient-to-b from-[#2a2722] to-[#141310] shadow-[0_40px_60px_-30px_rgb(0_0_0/0.8)]">
          <div className="absolute inset-x-0 top-0 h-px bg-white/25" />
          {/* brass placard */}
          <div className="absolute left-1/2 top-1/2 w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-gradient-to-b from-[#e9d9a6] via-[#c9ad6a] to-[#a88a4c] px-3 py-1.5 text-[#2a2214] shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_2px_4px_rgb(0_0_0/0.5)]" style={serif}>
            <AnimatePresence mode="wait">
              <motion.div key={`${era}-${p?.id}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.3 }}
                className="flex items-center gap-2 text-[11px] leading-tight">
                <Landmark size={12} className="shrink-0 opacity-70" />
                <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{m.room[lang]}</b>{p && <> · <i>{p.title}</i></>}</span>
                {m.future && <span className="shrink-0 font-mono text-[8px] uppercase tracking-wider opacity-70">{L(lang, 'futur', 'future')}</span>}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        {/* floor glow */}
        <div aria-hidden className="absolute -bottom-8 left-1/2 h-10 w-[120%] -translate-x-1/2 rounded-[50%] blur-2xl" style={{ background: `${m.swatch[0]}40`, transition: 'background 1s' }} />
      </motion.div>
      <p className="relative z-10 mt-10 max-w-xs text-center text-xs text-muted">{m.style[lang]} — {L(lang, 'même fiche produit, autre décennie.', 'same product sheet, another decade.')}</p>
    </div>
  )
}

/** The product, dressed in the design language of its room. */
function Exhibit({ era, p }: { era: Era; p: ProductSummary }) {
  const src = img(p.image, 700)
  const a = p.theme.accent
  if (era === '2006') return (
    <div className="relative w-[78%]">
      <div className="reflect rounded-lg border-2 border-white bg-gradient-to-b from-white to-[#dfe9f2] p-3 shadow-[0_6px_14px_rgb(0_40_90/0.35)]">
        <img src={src} alt="" className="aspect-square w-full rounded object-contain" />
      </div>
      <span className="absolute -right-5 -top-5 grid h-16 w-16 place-items-center text-center text-[10px] font-black uppercase leading-none text-white" style={{ animation: 'starburst 14s linear infinite', background: '#f39c12', clipPath: 'polygon(50% 0,61% 15%,79% 7%,80% 26%,98% 30%,88% 47%,98% 64%,80% 70%,79% 90%,61% 83%,50% 100%,39% 83%,21% 90%,20% 70%,2% 64%,12% 47%,2% 30%,20% 26%,21% 7%,39% 15%)' }}>
        <span style={{ animation: 'starburst 14s linear infinite reverse' }}>Beta!</span>
      </span>
      <span className="gel absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1 text-[11px] font-bold text-white" style={{ background: 'linear-gradient(#5fb0ef,#2b78c2)' }}>Add to cart »</span>
    </div>
  )
  if (era === '2016') return (
    <div className="relative w-[80%]">
      <div className="absolute -left-4 -top-4 h-1/2 w-2/3 rounded-sm" style={{ background: '#2196f3' }} />
      <div className="md-card relative overflow-hidden !rounded-[4px] bg-white">
        <img src={src} alt="" className="aspect-square w-full object-contain p-3" />
        <div className="h-1.5" style={{ background: '#2196f3' }} />
      </div>
      <span className="absolute -bottom-5 right-4 grid h-12 w-12 place-items-center rounded-full text-2xl font-light text-white shadow-[0_6px_10px_rgb(0_0_0/0.3)]" style={{ background: '#ff4081' }}>+</span>
    </div>
  )
  if (era === '2026') return (
    <div className="relative w-[82%]">
      <div className="absolute inset-[-10%] rounded-full blur-3xl" style={{ background: `${a}55` }} />
      <div className="relative rounded-[2rem] border border-white/40 bg-white/70 p-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.5)] backdrop-blur-xl">
        <img src={src} alt="" className="aspect-square w-full rounded-[1.4rem] object-contain" />
      </div>
      <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#07080a] px-3 py-1 font-mono text-[10px] text-white">✦ AI composed</span>
    </div>
  )
  if (era === '2036') return (
    <div className="relative w-[78%]" style={{ transform: 'rotateY(-14deg) rotateX(6deg)', transformStyle: 'preserve-3d' }}>
      <div className="holo-border relative overflow-hidden rounded-2xl bg-[#04121a]/80 p-3 shadow-[0_0_40px_#5ef2ff55,inset_0_0_30px_#5ef2ff22]">
        <img src={src} alt="" className="aspect-square w-full rounded-xl object-contain opacity-95" />
        <span className="absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-[#5ef2ff]/30 to-transparent" style={{ animation: 'scan 2.6s linear infinite' }} />
      </div>
      {[['-left-16 top-6', 'PASSPORT ✓'], ['-right-14 top-1/2', 'REPAIR ×3'], ['-left-10 bottom-4', 'CO₂ · 2nd life']].map(([pos, txt]) => (
        <span key={txt} className={cx('absolute whitespace-nowrap rounded-md border border-[#5ef2ff]/60 bg-[#04121a]/85 px-2 py-0.5 font-mono text-[9px] text-[#5ef2ff] shadow-[0_0_12px_#5ef2ff44]', pos)} style={{ transform: 'translateZ(40px)' }}>{txt}</span>
      ))}
    </div>
  )
  return (   // 2046 — a memory made of light
    <div className="relative w-[86%] overflow-hidden rounded-[2rem] bg-[#020a08] p-4 shadow-[0_0_60px_#7cf5c833]">
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 55%, #7cf5c833, transparent 65%)' }} />
      {/* inverted packshot: the white background turns to night, the product turns to light */}
      <motion.img src={src} alt="" className="relative aspect-square w-full object-contain mix-blend-screen"
        animate={{ opacity: [0.7, 1, 0.7] }} transition={{ repeat: Infinity, duration: 4 }}
        style={{ filter: 'invert(1) hue-rotate(180deg) saturate(1.6) brightness(1.2) drop-shadow(0 0 8px #7cf5c8)', WebkitMaskImage: 'radial-gradient(circle, #000 1.1px, transparent 1.7px)', maskImage: 'radial-gradient(circle, #000 1.1px, transparent 1.7px)', WebkitMaskSize: '4px 4px', maskSize: '4px 4px' }} />
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] tracking-[0.3em] text-[#7cf5c8]">MADE · USED · REPAIRED · REBORN</span>
    </div>
  )
}

/* ================================================================== the museum tour */

export function Parcours({ products }: { products: ProductSummary[] }) {
  const { lang } = useT()
  const visit = useVisit()
  const shelf = products.filter((p) => p.image)
  return (
    <section id="parcours" className="relative mx-auto max-w-7xl px-6 py-28 md:py-40">
      <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="eyebrow mb-5 flex items-center gap-2"><Landmark size={13} /> {L(lang, 'Le parcours du musée', 'The museum tour')}</motion.p>
      <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="max-w-4xl font-display text-3xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
        {L(lang, '20 ans de Nuit de l’Info. 40 ans de web. ', '20 years of Nuit de l’Info. 40 years of web. ')}
        <span className="text-gradient italic">{L(lang, 'Un seul catalogue.', 'One catalogue.')}</span>
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="mt-6 max-w-2xl text-muted md:text-lg">
        {L(lang,
          'Le sujet 2026 nous invite dans un musée des réussites de l’Humanité, de 2006 à 2046. Chez Caméléon, chaque produit Decathlon y est exposé dans la salle d’une décennie : même fiche, même données — la page change d’époque. Les salles 2036 et 2046 sont des souvenirs du futur.',
          'The 2026 theme invites us into a museum of humanity’s achievements, from 2006 to 2046. In Caméléon, every Decathlon product is exhibited in the room of one decade: same sheet, same data — the page changes era. Rooms 2036 and 2046 are memories of the future.')}
      </motion.p>

      {/* the corridor */}
      <div className="relative mt-16">
        <div aria-hidden className="absolute left-0 right-0 top-[19px] hidden h-px bg-line md:block" />
        <motion.div aria-hidden className="absolute left-0 top-[19px] hidden h-px origin-left bg-accent md:block" style={{ width: '50%' }}
          initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }} />
        <div className="grid gap-5 md:grid-cols-5">
          {ERAS.map((e, i) => {
            const m = ERA_META[e]
            const here = e === '2026'
            const p = shelf.length ? shelf[i % shelf.length] : null
            return (
              <motion.article key={e} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.09, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="group relative flex flex-col">
                <div className="mb-5 flex items-center gap-3">
                  <span className={cx('relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 bg-bg', here ? 'border-accent' : m.future ? 'border-dashed border-muted/60' : 'border-fg/40')}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.swatch[0] }} />
                    {here && <span className="absolute inset-0 animate-ping rounded-full border-2 border-accent opacity-40" />}
                  </span>
                  {here && <span className="rounded-full bg-accent px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-accent-ink">{L(lang, 'Vous êtes ici', 'You are here')}</span>}
                  {m.future && <span className="rounded-full border hairline px-2.5 py-1 font-mono text-[10px] uppercase text-muted">{L(lang, 'Souvenir du futur', 'Future memory')}</span>}
                </div>
                <div className={cx('flex flex-1 flex-col overflow-hidden rounded-[1.6rem] border bg-card transition-transform duration-500 group-hover:-translate-y-1.5', m.future ? 'border-dashed hairline' : 'hairline')}>
                  <div className="flex h-1.5">{m.swatch.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="font-mono text-4xl font-semibold tracking-tighter">{e}</div>
                    <div className="mt-1 text-sm font-semibold">{m.room[lang].split('·')[1]?.trim()}</div>
                    <div className="text-xs italic text-muted" style={serif}>{m.style[lang]}</div>
                    <p className="mt-4 text-[13px] leading-snug"><span className="mr-1 font-mono text-[9px] uppercase tracking-wider text-muted">{L(lang, 'Sport', 'Sport')}</span>{m.sport[lang]}</p>
                    <p className="mt-3 text-[12px] leading-snug text-muted">{m.design[lang]}</p>
                    <div className="flex-1" />
                    {p && (
                      <button onClick={() => visit(p, e)} className="mt-5 flex items-center gap-3 rounded-2xl border hairline bg-bg p-2 pr-3 text-left transition-colors hover:border-accent">
                        <img src={img(p.image, 120)} alt="" className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] uppercase tracking-wider text-muted">{L(lang, 'Visiter avec', 'Visit with')}</span>
                          <span className="block truncate text-xs font-semibold">{p.title}</span>
                        </span>
                        <ArrowUpRight size={15} className="shrink-0 transition-transform group-hover:rotate-45" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ================================================================== entry ticket */

export function Ticket({ onClick }: { onClick: () => void }) {
  const { lang } = useT()
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 150, damping: 15 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 150, damping: 15 })
  const notch = 'radial-gradient(circle at 0 50%, transparent 14px, #000 15px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 14px, #000 15px) right / 51% 100% no-repeat'
  return (
    <div style={{ perspective: 1000, filter: 'drop-shadow(0 30px 40px rgb(0 0 0 / 0.35)) drop-shadow(0 2px 3px rgb(0 0 0 / 0.25))' }} className="w-[min(88vw,460px)]">
      <motion.button onClick={onClick} style={{ rotateX: rx, rotateY: ry, rotate: -6, WebkitMask: notch, mask: notch }}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5) }}
        onMouseLeave={() => { mx.set(0); my.set(0) }} whileTap={{ scale: 0.97 }}
        className="relative flex w-full overflow-hidden rounded-xl bg-[#f7f3ea] text-left text-[#1b1a17]">
        <div className="flex-1 p-6" style={serif}>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#6b655a]">{L(lang, 'Billet d’entrée', 'Admission ticket')} · N° 2026-0020</div>
          <div className="mt-3 text-2xl font-semibold leading-tight">{L(lang, 'Musée des réussites de l’Humanité', 'Museum of Humanity’s Achievements')}</div>
          <div className="mt-1 text-sm italic text-[#6b655a]">{L(lang, 'Aile Decathlon · cinq salles, 2006 → 2046', 'Decathlon wing · five rooms, 2006 → 2046')}</div>
          <div className="mt-5 flex gap-1">{ERAS.map((e) => <span key={e} className="h-1.5 flex-1 rounded-full" style={{ background: ERA_META[e].swatch[0] }} />)}</div>
          <div className="mt-4 flex justify-between font-mono text-[10px] uppercase tracking-wider text-[#6b655a]">
            <span>{L(lang, 'Nuit de l’Info · 20ᵉ édition', 'Nuit de l’Info · 20th edition')}</span><span>{L(lang, 'Entrée libre', 'Free entry')}</span>
          </div>
        </div>
        <div className="relative flex w-24 flex-col items-center justify-center gap-3 border-l-2 border-dashed border-[#1b1a17]/25 p-3">
          <div className="h-24 w-10" style={{ background: 'repeating-linear-gradient(0deg, #1b1a17 0 2px, transparent 2px 4px, #1b1a17 4px 5px, transparent 5px 8px, #1b1a17 8px 11px, transparent 11px 12px)' }} />
          <span className="font-mono text-[9px] uppercase tracking-widest [writing-mode:vertical-rl]">{L(lang, 'Entrer', 'Enter')} →</span>
        </div>
      </motion.button>
    </div>
  )
}
