import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { Landmark, X } from 'lucide-react'
import { ERAS, type Era } from '../../lib/types'
import { useT } from '../../lib/i18n'
import { cx } from '../../lib/format'
import { useReducedMotion } from '../../lib/store'
import { ERA_META } from './meta'
import { pick } from '../context'

/* The museum's time machine: a year dial on every product page. Travelling plays a warp with a year
   counter, then the page is re-exhibited in the new room and its placard ("cartel") is shown. */

export function TimeDial({ era, onTravel, onPlacard }: { era: Era; onTravel: (e: Era) => void; onPlacard: () => void }) {
  const { lang } = useT()
  const [hover, setHover] = useState<Era | null>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const key = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + ERAS.length) % ERAS.length
    refs.current[n]?.focus()
    onTravel(ERAS[n])
  }
  return (
    <motion.nav aria-label={pick(lang, 'Machine à remonter le temps', 'Time machine')} initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 160, damping: 20 }}
      className="glass fixed bottom-[4.6rem] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 shadow-[var(--shadow)] lg:bottom-auto lg:left-4 lg:top-1/2 lg:-translate-y-1/2 lg:translate-x-0 lg:flex-col">
      <div role="radiogroup" className="flex items-center gap-1 lg:flex-col">
        {ERAS.map((e, i) => {
          const on = e === era
          return (
            <div key={e} className="relative" onMouseEnter={() => setHover(e)} onMouseLeave={() => setHover(null)}>
              <button ref={(el) => { refs.current[i] = el }} role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onKeyDown={(ev) => key(ev, i)} onClick={() => onTravel(e)}
                aria-label={ERA_META[e].room[lang]}
                className={cx('relative grid h-10 w-12 place-items-center rounded-full font-mono text-[11px] font-semibold transition-colors', on ? 'text-accent-ink' : 'text-muted hover:text-fg')}>
                {on && <motion.span layoutId="era-dot" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 300, damping: 26 }} />}
                <span className="relative">{e}</span>
                {ERA_META[e].future && !on && <span className="absolute right-1.5 top-1.5 h-1 w-1 rounded-full bg-accent" />}
              </button>
              <AnimatePresence>
                {hover === e && (
                  <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                    className="glass pointer-events-none absolute left-14 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-xl px-3 py-2 text-xs shadow-[var(--shadow)] lg:block">
                    <div className="font-semibold">{ERA_META[e].room[lang]}</div>
                    <div className="text-muted">{ERA_META[e].style[lang]}{ERA_META[e].future ? pick(lang, ' · prédiction', ' · prediction') : ''}</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
      <span className="mx-1 h-6 w-px bg-line lg:mx-0 lg:my-1 lg:h-px lg:w-6" />
      <button onClick={onPlacard} aria-label={pick(lang, 'Cartel de la salle', 'Room placard')} title={pick(lang, 'Cartel de la salle', 'Room placard')}
        className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-card hover:text-fg"><Landmark size={16} /></button>
    </motion.nav>
  )
}

/** Full-screen warp between two years. Calls onSwap at the midpoint (content changes behind the flash). */
export function Warp({ from, to, onSwap, onEnd }: { from: Era; to: Era; onSwap: () => void; onEnd: () => void }) {
  const { lang } = useT()
  const year = useMotionValue(Number(from))
  const shown = useTransform(year, (v) => Math.round(v).toString())
  const forward = Number(to) > Number(from)
  useEffect(() => {
    const a = animate(year, Number(to), { duration: 1.1, ease: [0.65, 0, 0.35, 1] })
    const s = setTimeout(onSwap, 600)
    const e = setTimeout(onEnd, 1450)
    return () => { a.stop(); clearTimeout(s); clearTimeout(e) }
  }, [to, year, onSwap, onEnd])
  const [c1, c2, bg] = ERA_META[to].swatch
  return (
    <motion.div className="fixed inset-0 z-[95] grid place-items-center overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.45, times: [0, 0.25, 0.7, 1] }}
      style={{ background: `radial-gradient(circle at 50% 50%, ${c1}55, ${bg} 70%)` }} aria-live="polite">
      <motion.div className="warp absolute inset-[-50%]" initial={{ scale: forward ? 0.3 : 2.4, rotate: 0 }} animate={{ scale: forward ? 2.4 : 0.3, rotate: forward ? 40 : -40 }} transition={{ duration: 1.45, ease: 'easeIn' }} />
      <motion.div className="absolute inset-0" style={{ background: `radial-gradient(circle, transparent 30%, ${c2}22 70%)` }} />
      <div className="relative text-center" style={{ color: '#fff', textShadow: `0 0 40px ${c1}` }}>
        <div className="font-mono text-xs uppercase tracking-[0.5em] opacity-80">{pick(lang, 'voyage temporel', 'time travel')} · {from} → {to}</div>
        <motion.div className="font-mono text-[clamp(5rem,18vw,14rem)] font-semibold leading-none tracking-tighter">{shown}</motion.div>
        <div className="mt-2 text-sm opacity-80">{ERA_META[to].room[lang]}</div>
      </div>
    </motion.div>
  )
}

/** Museum placard for the current room. */
export function Placard({ era, title, onClose }: { era: Era; title: string; onClose: () => void }) {
  const { lang } = useT()
  const m = ERA_META[era]
  const reduced = useReducedMotion()
  return (
    <motion.aside role="dialog" aria-label={m.room[lang]}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 30 }}
      transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      className="fixed bottom-[8.5rem] left-4 z-[45] w-[min(340px,calc(100vw-2rem))] rounded-[6px] bg-[#f7f3ea] p-4 text-[#1b1a17] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] lg:bottom-6 lg:left-24"
      style={{ fontFamily: '"Fraunces Variable", Georgia, serif' }}>
      <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full hover:bg-black/5"><X size={15} /></button>
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-[#6b655a]">
        <Landmark size={12} /> {pick(lang, 'Musée des réussites · 2006 → 2046', 'Museum of achievements · 2006 → 2046')}
      </div>
      <div className="mt-3 flex gap-1">{m.swatch.map((c) => <span key={c} className="h-1.5 flex-1 rounded-full" style={{ background: c }} />)}</div>
      <h3 className="mt-3 text-xl font-semibold leading-tight">{m.room[lang]}</h3>
      <div className="text-sm italic text-[#6b655a]">{m.style[lang]}{m.future && <span className="ml-2 rounded-full border border-[#1b1a17]/30 px-2 py-0.5 font-mono text-[9px] not-italic uppercase tracking-wider">{pick(lang, 'souvenir du futur', 'memory of the future')}</span>}</div>
      <dl className="mt-3 space-y-2.5 text-[12.5px] leading-snug">
        <div><dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b655a]">{pick(lang, 'Le design', 'Design')}</dt><dd>{m.design[lang]}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b655a]">{pick(lang, 'Le monde', 'The world')}</dt><dd>{m.world[lang]}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b655a]">{pick(lang, 'Le sport', 'Sport')}</dt><dd>{m.sport[lang]}</dd></div>
      </dl>
      <div className="mt-4 border-t border-[#1b1a17]/15 pt-3 text-[12px] italic text-[#6b655a]">{pick(lang, 'Objet exposé :', 'On display:')} {title}</div>
    </motion.aside>
  )
}
