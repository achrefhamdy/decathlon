import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Brain, Camera, Cpu, Info, Loader2, RefreshCw, ShoppingBag, Sparkles, X } from 'lucide-react'
import { api } from '../lib/api'
import { activeAI, useEras, useReducedMotion, useSettings, useUI } from '../lib/store'
import { useT } from '../lib/i18n'
import type { Era, PageSpec, Persona, Product, Profile } from '../lib/types'
import { cx, img, inkFor, price } from '../lib/format'
import { Ctx, useAddToCart, useProduct, type Selection } from './context'
import { ImmersiveHero, PunchHero, SplitHero } from './heroes'
import { SECTIONS, SectionFrame, useStudioItems } from './sections'
import { Modal, Segmented } from '../components/ui'
import { scrollTop, useIsDark } from '../lib/motion'
import { Studio } from '../three/Studio3D'
import { AgentPanel } from '../components/ImageAgent'
import { Backdrop2006, Footer2006, Hero2006 } from './eras/Era2006'
import { Fab2016, Footer2016, Hero2016 } from './eras/Era2016'
import { Backdrop2036, Footer2036, Hero2036 } from './eras/Era2036'
import { Backdrop2046, Footer2046, Hero2046 } from './eras/Era2046'
import { Placard, TimeDial, Warp } from './eras/TimeMachine'

const ERA_HERO: Partial<Record<Era, () => React.ReactNode>> = { '2006': Hero2006, '2016': Hero2016, '2036': Hero2036, '2046': Hero2046 }
const ERA_BACKDROP: Partial<Record<Era, () => React.ReactNode>> = { '2006': Backdrop2006, '2036': Backdrop2036, '2046': Backdrop2046 }
const ERA_FOOTER: Partial<Record<Era, () => React.ReactNode>> = { '2006': Footer2006, '2016': Footer2016, '2036': Footer2036, '2046': Footer2046 }

type Engine = 'rules' | 'ai'

export default function ProductPage() {
  const { id = '' } = useParams()
  const { t, lang } = useT()
  const settings = useSettings()
  const toast = useUI((s) => s.toast)
  const [data, setData] = useState<{ product: Product; profile: Profile } | null>(null)
  const [error, setError] = useState('')
  const [spec, setSpec] = useState<PageSpec | null>(null)
  const [persona, setPersona] = useState<Persona>(settings.defaultPersona)
  const [engine, setEngine] = useState<Engine>(settings.provider !== 'none' && settings.autoAI ? 'ai' : 'rules')
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState(false)
  const [flash, setFlash] = useState(0)
  const [sel, setSelState] = useState<Selection>({ model: 0, size: null, qty: 1 })
  const reqId = useRef(0)
  const reduced = useReducedMotion()
  const chosen = useEras((s) => s.byId[id])
  const setEraFor = useEras((s) => s.set)
  const [shown, setShown] = useState<Era | null>(null)       // the room currently on display
  const [warp, setWarp] = useState<{ from: Era; to: Era } | null>(null)
  const [placard, setPlacard] = useState(false)

  useEffect(() => {
    setData(null); setSpec(null); setError('')
    setSelState({ model: 0, size: null, qty: 1 })
    scrollTop()
    api.product(id).then(setData).catch((e) => setError(e.message))
  }, [id])
  const reload = useCallback(() => { api.product(id).then(setData).catch((e) => setError(e.message)) }, [id])
  const agentOpen = useUI((s) => s.agent)
  const setAgent = useUI((s) => s.setAgent)
  useEffect(() => () => { useUI.getState().setStudio(false); useUI.getState().setAgent(false) }, [])

  const compose = useCallback(async (force = false) => {
    const my = ++reqId.current
    const rules = await api.spec(id, { persona, lang, ai: { provider: 'none' } }).catch((e) => { setError(e.message); return null })
    if (my !== reqId.current || !rules) return
    if (!force || engine === 'rules') setSpec(rules.spec)
    if (engine !== 'ai') return
    if (settings.provider === 'none') { toast(t('p.noAI'), 'error'); setEngine('rules'); return }
    setBusy(true)
    try {
      const r = await api.spec(id, { persona, lang, ai: activeAI(), force })
      if (my !== reqId.current) return
      if (r.spec.aiError) toast(`${t('p.aiFail')} — ${r.spec.aiError.slice(0, 90)}`, 'error')
      else {
        setSpec(r.spec)
        setFlash((f) => f + 1)
        toast(r.cached ? `${r.spec.engine} · ${t('p.cached')}` : t('p.recomposed', { model: r.spec.ai?.model ?? '', s: ((r.spec.ai?.ms ?? 0) / 1000).toFixed(1) }), 'ai')
      }
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      if (my === reqId.current) setBusy(false)
    }
  }, [id, persona, lang, engine, settings.provider, toast, t])

  useEffect(() => { if (data) compose() }, [data, compose])

  const setSel = useCallback((patch: Partial<Selection>) => setSelState((s) => ({ ...s, ...patch })), [])

  // museum room: the visitor's time-machine choice, else the spec's (rules / AI curator)
  const target: Era | null = spec ? (chosen ?? spec.era ?? '2026') : null
  useEffect(() => {
    if (!target) return
    if (!shown) { setShown(target); setPlacard(true); return }
    if (target === shown || warp) return
    if (reduced) { setShown(target); setPlacard(true); return }
    setWarp({ from: shown, to: target })
  }, [target, shown, warp, reduced])
  useEffect(() => { setShown(null); setWarp(null) }, [id])
  const swap = useCallback(() => { setWarp((w) => { if (w) { setShown(w.to); scrollTop(false) } return w }) }, [])
  const endWarp = useCallback(() => { setWarp(null); setPlacard(true) }, [])
  useEffect(() => {
    if (!shown) return
    document.documentElement.dataset.era = shown
    return () => { delete document.documentElement.dataset.era }
  }, [shown])
  useEffect(() => {
    if (!placard) return
    const t = setTimeout(() => setPlacard(false), 7500)
    return () => clearTimeout(t)
  }, [placard, shown])

  const style = useMemo(() => spec ? ({
    '--accent': spec.theme.accent,
    '--accent-2': spec.theme.accent2,
    '--accent-ink': inkFor(spec.theme.accent),
  } as CSSProperties) : undefined, [spec])

  if (error) {
    return (
      <div className="grid min-h-[80vh] place-items-center px-6 text-center">
        <div><p className="font-display text-3xl font-semibold">{t('p.notFound')}</p><p className="mt-2 text-muted">{error}</p>
          <Link to="/gallery" className="mt-6 inline-block font-semibold underline underline-offset-4">{t('p.back')}</Link></div>
      </div>
    )
  }
  if (!data || !spec || !shown) return <PageSkeleton />

  const era = shown
  const Hero = ERA_HERO[era] ?? (spec.hero.variant === 'immersive' ? ImmersiveHero : spec.hero.variant === 'punch' ? PunchHero : SplitHero)
  const Backdrop = ERA_BACKDROP[era]
  const Footer = ERA_FOOTER[era]
  const classic = era === '2026'

  return (
    <Ctx.Provider value={{ product: data.product, profile: data.profile, spec, era, sel, setSel }}>
      <div style={style} className="relative transition-colors duration-700">
        <AnimatePresence>
          {flash > 0 && (
            <motion.div key={flash} className="pointer-events-none fixed inset-0 z-[55]"
              style={{ background: `radial-gradient(circle at 50% 50%, ${spec.theme.accent}55, transparent 60%)` }}
              initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0], scale: [0.6, 1.4, 1.8] }} transition={{ duration: 1.1, ease: 'easeOut' }} />
          )}
        </AnimatePresence>
        {busy && <motion.div className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: [0, 0.7, 0.9] }} transition={{ duration: 12, ease: 'easeOut' }} />}

        {Backdrop && <Backdrop />}
        <div key={era}><Hero /></div>

        {data.product.generated && (
          <div className="mx-auto mt-8 max-w-7xl px-6"><p className="flex items-center gap-2 rounded-2xl border hairline bg-card px-5 py-3 text-sm text-muted"><Sparkles size={15} className="text-accent" /> {t('p.genNote')}</p></div>
        )}
        {lang === 'en' && spec.engine === 'rules' && data.product.source === 'seed' && (
          <div className="mx-auto mt-8 max-w-7xl px-6"><p className="flex items-center gap-2 text-xs text-muted"><Info size={14} /> {t('p.sourceLang')}</p></div>
        )}

        <LayoutGroup>
          {spec.sections.map((s, i) => {
            const Comp = SECTIONS[s.type]
            if (!Comp) return null
            return (
              <motion.section key={s.type} id={`sec-${s.type}`} layout="position" transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                className={cx(classic && 'border-t hairline', classic && i % 2 === 1 && spec.theme.density !== 'compact' && 'bg-bg-2/40')}>
                <SectionFrame type={s.type} index={i} title={s.title || t(`sec.${s.type}`)} intro={s.intro}>
                  <Comp />
                </SectionFrame>
              </motion.section>
            )
          })}
        </LayoutGroup>
        {Footer && <Footer />}
        <div className={classic ? 'h-36' : 'h-24'} />

        <ControlRail persona={persona} setPersona={setPersona} engine={engine} setEngine={setEngine} busy={busy}
          onRegen={() => compose(true)} onWhy={() => setWhy(true)} onImages={data.product.mine ? () => setAgent(true) : undefined} />
        {era === '2016' ? <Fab2016 /> : spec.cta.sticky && <StickyBuy />}
        <TimeDial era={warp?.to ?? era} onTravel={(e) => setEraFor(data.product.id, e)} onPlacard={() => setPlacard((p) => !p)} />
        <AnimatePresence>{placard && !warp && <Placard key={era} era={era} title={data.product.title} onClose={() => setPlacard(false)} />}</AnimatePresence>
        <AnimatePresence>{warp && <Warp key={warp.to} from={warp.from} to={warp.to} onSwap={swap} onEnd={endWarp} />}</AnimatePresence>
        <WhyPanel open={why} onClose={() => setWhy(false)} />
        <StudioOverlay />
        <Modal open={agentOpen} onClose={() => setAgent(false)} wide>
          <AgentPanel pid={data.product.id} onDone={() => { setAgent(false); reload(); scrollTop(false) }} />
        </Modal>
      </div>
    </Ctx.Provider>
  )
}

function ControlRail({ persona, setPersona, engine, setEngine, busy, onRegen, onWhy, onImages }: {
  persona: Persona; setPersona: (p: Persona) => void; engine: Engine; setEngine: (e: Engine) => void; busy: boolean; onRegen: () => void; onWhy: () => void; onImages?: () => void
}) {
  const { t } = useT()
  const { spec } = useProduct()
  const provider = useSettings((s) => s.provider)
  return (
    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8, type: 'spring', stiffness: 200, damping: 24 }}
      className="glass fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-full p-1.5 shadow-[var(--shadow)] no-scrollbar lg:bottom-auto lg:left-auto lg:right-6 lg:top-[5.5rem] lg:translate-x-0">
      <Segmented layoutId="persona" size="sm" value={persona} onChange={setPersona}
        options={(['auto', 'beginner', 'expert', 'gift'] as Persona[]).map((p) => ({ value: p, label: t(`p.${p}`) }))} />
      <span className="h-6 w-px shrink-0 bg-line" />
      <Segmented layoutId="engine" size="sm" value={engine} onChange={setEngine}
        options={[
          { value: 'rules', label: <span className="flex items-center gap-1.5"><Cpu size={12} /> {t('p.rules')}</span> },
          { value: 'ai', label: <span className="flex items-center gap-1.5">{busy ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />} {t('p.ai')}</span> },
        ]} />
      {engine === 'ai' && provider !== 'none' && (
        <button onClick={onRegen} disabled={busy} title={t('p.regen')} aria-label={t('p.regen')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-card hover:text-fg disabled:opacity-40">
          <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
        </button>
      )}
      {onImages && (
        <button onClick={onImages} title={t('ag.t')} aria-label={t('ag.t')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-card hover:text-fg">
          <Camera size={15} />
        </button>
      )}
      <button onClick={onWhy} className="flex shrink-0 items-center gap-1.5 rounded-full bg-fg px-4 py-2 text-xs font-semibold text-bg">
        <Info size={13} /> {t('p.why')}
      </button>
      <span className="hidden shrink-0 pr-3 font-mono text-[10px] text-muted xl:inline">{spec.engine}</span>
    </motion.div>
  )
}

function StickyBuy() {
  const { product, sel } = useProduct()
  const { t, lang } = useT()
  const add = useAddToCart()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 0.9)
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const m = product.models[sel.model]
  const p = m.sizes.find((s) => s.label === sel.size)?.price ?? product.price.min
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ y: 120 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className="glass fixed bottom-[8.4rem] right-4 z-40 flex items-center gap-4 rounded-full p-2 pl-2 shadow-[var(--shadow)] lg:bottom-6 lg:right-6">
          {m.images[0] && <img src={img(m.images[0], 120)} alt="" className="h-11 w-11 rounded-full bg-white object-cover" />}
          <div className="hidden max-w-[14rem] sm:block">
            <div className="truncate text-xs font-semibold">{product.title}</div>
            <div className="text-xs text-muted">{sel.size ? `${t('p.size')} ${sel.size} · ` : ''}{price(p, lang, product.price.currency)}</div>
          </div>
          <button onClick={(e) => add(e.currentTarget)} disabled={!m.available} className="flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-accent-ink disabled:opacity-40">
            <ShoppingBag size={15} /> {t('p.add')}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function WhyPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { product, profile, spec } = useProduct()
  const { t } = useT()
  const [raw, setRaw] = useState<string | null>(null)
  const gauges = [
    { l: t('why.tech'), v: profile.technicality },
    { l: t('why.social'), v: profile.socialProof },
  ]
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[65] bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside data-lenis-prevent initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 260, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[66] w-full max-w-lg overflow-y-auto border-l hairline bg-bg p-7 md:p-9">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold">{t('why.t')}</h2>
                <p className="mt-1 text-sm text-muted">{t('why.s')}</p>
              </div>
              <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full hover:bg-card"><X size={18} /></button>
            </div>

            <div className="mt-8 rounded-3xl p-6" style={{ background: spec.theme.accent, color: inkFor(spec.theme.accent) }}>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-70">archetype</div>
              <div className="mt-1 font-display text-3xl font-semibold capitalize">{spec.archetype}</div>
              <p className="mt-2 text-sm opacity-80">{t(`why.arch.${spec.archetype}`)}</p>
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] uppercase">
                {[spec.tone, spec.theme.mood, spec.theme.motion, spec.theme.density, spec.persona].map((x) => <span key={x} className="rounded-full bg-black/10 px-2.5 py-1">{x}</span>)}
              </div>
            </div>

            <h3 className="eyebrow mt-8">{t('why.profile')}</h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Stat l={t('why.tier')} v={t(`tier.${profile.priceTier}`)} />
              <Stat l={t('why.eco')} v={profile.eco ? t('yes') : t('no')} />
              {gauges.map((g) => (
                <div key={g.l} className="col-span-2 rounded-2xl border hairline p-4">
                  <div className="flex justify-between text-xs"><span className="text-muted">{g.l}</span><span className="font-mono">{Math.round(g.v * 100)}%</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><motion.div className="h-full bg-accent" initial={{ width: 0 }} animate={{ width: `${g.v * 100}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} /></div>
                </div>
              ))}
            </div>

            <h3 className="eyebrow mt-8 flex items-center gap-2"><Cpu size={13} /> {t('why.rules')}</h3>
            <ol className="mt-4 space-y-2">
              {spec.reasons.map((r, i) => (
                <motion.li key={r} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06 }} className="flex gap-3 rounded-2xl border hairline p-4 text-sm">
                  <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>{r}
                </motion.li>
              ))}
            </ol>

            {spec.aiReasons && spec.aiReasons.length > 0 && (
              <>
                <h3 className="eyebrow mt-8 flex items-center gap-2"><Brain size={13} /> {t('why.ai')} · <span className="normal-case">{spec.ai?.model} · {((spec.ai?.ms ?? 0) / 1000).toFixed(1)}s</span></h3>
                <ul className="mt-4 space-y-2">
                  {spec.aiReasons.map((r) => <li key={r} className="flex gap-3 rounded-2xl bg-card p-4 text-sm"><Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />{r}</li>)}
                </ul>
              </>
            )}

            <details className="mt-8 rounded-2xl border hairline">
              <summary className="cursor-pointer px-5 py-4 text-sm font-semibold">{t('why.spec')}</summary>
              <pre className="max-h-80 overflow-auto px-5 pb-5 font-mono text-[11px] leading-relaxed text-muted">{JSON.stringify({ ...spec, reasons: undefined, aiReasons: undefined }, null, 2)}</pre>
            </details>
            <details className="mt-3 rounded-2xl border hairline" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !raw) api.raw(product.id).then((r) => setRaw(JSON.stringify(r, null, 2))) }}>
              <summary className="cursor-pointer px-5 py-4 text-sm font-semibold">{t('why.raw')}</summary>
              <pre className="max-h-80 overflow-auto px-5 pb-5 font-mono text-[11px] leading-relaxed text-muted">{raw ?? '…'}</pre>
            </details>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

function Stat({ l, v }: { l: string; v: string }) {
  return (
    <div className="rounded-2xl border hairline p-4">
      <div className="text-xs text-muted">{l}</div>
      <div className="mt-1 font-display text-lg font-semibold">{v}</div>
    </div>
  )
}

/** Fullscreen 3D studio: the stage opens from the centre like an iris. */
function StudioOverlay() {
  const open = useUI((s) => s.studio)
  const setStudio = useUI((s) => s.setStudio)
  const { spec } = useProduct()
  const items = useStudioItems()
  const dark = useIsDark()
  return (
    <AnimatePresence>
      {open && items.length >= 3 && (
        <motion.div className="fixed inset-0 z-[85] bg-bg" data-lenis-prevent
          initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} exit={{ clipPath: 'circle(0% at 50% 50%)' }}
          transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}>
          <Studio items={items} accent={spec.theme.accent} bg={dark ? '#07080a' : '#efebe0'} fullscreen onClose={() => setStudio(false)} className="h-full w-full" />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function PageSkeleton() {
  return (
    <div className="mx-auto grid min-h-[100svh] max-w-7xl items-center gap-10 px-6 pt-28 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="skeleton h-4 w-40 rounded-full" />
        <div className="skeleton h-16 w-full rounded-2xl" />
        <div className="skeleton h-16 w-3/4 rounded-2xl" />
        <div className="skeleton mt-8 h-12 w-48 rounded-full" />
      </div>
      <div className="skeleton aspect-square rounded-[2rem]" />
    </div>
  )
}
