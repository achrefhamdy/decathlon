import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { ERA_META } from '../product/eras/meta'
import { ArrowUpRight, FileJson, Scissors, Sparkles, Trash2, Upload, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import { useT } from '../lib/i18n'
import { activeAI, useSettings, useUI } from '../lib/store'
import type { ProductSummary } from '../lib/types'
import { cx, img, inkFor, price } from '../lib/format'
import { Button, Modal, Reveal, Segmented, Stars } from '../components/ui'
import { ChameleonCanvas } from '../three/ChameleonOrb'
import { AgentTimeline, useImageAgent } from '../components/ImageAgent'

export default function Gallery() {
  const { t } = useT()
  const [items, setItems] = useState<ProductSummary[] | null>(null)
  const [filter, setFilter] = useState<'all' | 'seed' | 'mine'>('all')
  const [params, setParams] = useSearchParams()
  const modal = params.get('new')
  const toast = useUI((s) => s.toast)
  const nav = useNavigate()

  const load = () => api.products().then(setItems).catch((e) => { setItems([]); toast(e.message, 'error') })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  const shown = (items ?? []).filter((p) => filter === 'all' || (filter === 'seed' ? !p.mine : p.mine))
  const close = () => setParams({})

  return (
    <div className="mx-auto max-w-7xl px-6 pb-32 pt-32 md:pt-40">
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <Reveal><p className="eyebrow mb-4">{t('gal.k')}</p></Reveal>
          <Reveal delay={0.05}><h1 className="font-display text-4xl font-semibold tracking-tight md:text-7xl">{t('gal.t')}</h1></Reveal>
          <Reveal delay={0.1}><p className="mt-4 max-w-xl text-muted">{t('gal.s')}</p></Reveal>
        </div>
        <Reveal delay={0.15} className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => setParams({ new: 'upload' })}><Upload size={16} /> {t('gal.upload')}</Button>
          <Button variant="outline" onClick={() => nav('/clip')}><Scissors size={16} /> {t('gal.clip')}</Button>
          <Button variant="accent" onClick={() => setParams({ new: 'generate' })}><Sparkles size={16} /> {t('gal.generate')}</Button>
        </Reveal>
      </div>

      <div className="mt-12 flex items-center justify-between gap-4">
        <Segmented layoutId="gal-filter" size="sm" value={filter} onChange={setFilter}
          options={[{ value: 'all', label: t('gal.all') }, { value: 'seed', label: t('gal.seed') }, { value: 'mine', label: t('gal.mine') }]} />
        <span className="font-mono text-xs text-muted">{shown.length.toString().padStart(2, '0')}</span>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items === null && Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton aspect-[3/4] rounded-[2rem]" />)}
        <AnimatePresence mode="popLayout">
          {shown.map((p, i) => (
            <motion.div key={p.id} layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05 } }} exit={{ opacity: 0, scale: 0.9 }}>
              <ProductCard p={p} onDelete={async () => {
                await api.remove(p.id).catch((e) => toast(e.message, 'error'))
                toast(t('gal.deleted'))
                load()
              }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {items && shown.length === 0 && <p className="mt-16 text-center text-muted">{t('gal.empty')}</p>}

      <UploadModal open={modal === 'upload'} onClose={close} onDone={load} />
      <GenerateModal open={modal === 'generate'} onClose={close} />
    </div>
  )
}

/** Each card wears its product's page identity: terrain for expedition, electric stripes for sprint. */
function ProductCard({ p, onDelete }: { p: ProductSummary; onDelete: () => void }) {
  const { t, lang } = useT()
  const ref = useRef<HTMLAnchorElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [7, -7]), { stiffness: 200, damping: 20 })
  const ry = useSpring(useTransform(mx, [0, 1], [-7, 7]), { stiffness: 200, damping: 20 })
  const glow = useTransform([mx, my], ([x, y]: number[]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.25), transparent 50%)`)

  const arch = p.archetype
  const bg = arch === 'sprint' ? p.theme.accent : arch === 'expedition' ? '#12160F' : p.theme.accent2
  const ink = inkFor(bg)

  return (
    <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }} className="group relative">
      <Link
        ref={ref}
        to={`/p/${p.id}`}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          mx.set((e.clientX - r.left) / r.width)
          my.set((e.clientY - r.top) / r.height)
        }}
        onPointerLeave={() => { mx.set(0.5); my.set(0.5) }}
        className={cx('relative block aspect-[3/4] overflow-hidden rounded-[2rem] shadow-[var(--shadow)]', arch === 'sprint' ? 'stripes' : arch === 'expedition' ? 'topo' : '')}
        style={{ background: bg, color: ink }}
      >
        {p.image ? (
          <img src={img(p.image, 700)} alt="" loading="lazy"
            className={cx('absolute left-1/2 top-[8%] h-[58%] w-[82%] -translate-x-1/2 object-contain transition-transform duration-700 group-hover:scale-[1.06]',
              arch === 'expedition' ? 'rounded-2xl bg-white object-cover' : 'aspect-square h-auto rounded-full bg-[#f2f2f2] p-[7%]')} />
        ) : (
          <ChameleonCanvas className="absolute left-1/2 top-[6%] h-[60%] w-[80%] -translate-x-1/2" colors={[p.theme.accent, p.theme.accent2, p.colors[0] ?? '#ffffff']} />
        )}
        <motion.div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100" style={{ background: glow }} />
        <div className="absolute left-5 top-5 flex gap-2">
          <span className="rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider backdrop-blur" style={{ background: `${ink}1A` }}>{p.archetype}</span>
          {p.era && <span className="rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider backdrop-blur" style={{ background: `${ink}1A` }} title={ERA_META[p.era].room[lang]}>◷ {p.era}</span>}
          {p.source !== 'seed' && <span className="rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider backdrop-blur" style={{ background: `${ink}1A` }}>{p.source === 'clip' ? t('gal.clipBadge') : p.generated ? t('gal.genBadge') : t('gal.upBadge')}</span>}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-70">{p.brand} · {p.nature}</p>
          <h3 className={cx('mt-1.5 line-clamp-2 font-display font-semibold leading-tight', arch === 'sprint' ? 'text-xl uppercase' : 'text-lg')}>{p.title}</h3>
          <div className="mt-4 flex items-end justify-between">
            <div>
              <div className="font-display text-2xl font-semibold">{price(p.price.min, lang, p.price.currency)}</div>
              {p.rating && <div className="mt-1 flex items-center gap-2 text-xs opacity-80"><Stars value={p.rating.value ?? 0} size={11} /> {p.rating.count.toLocaleString()}</div>}
            </div>
            <div className="flex -space-x-1.5">
              {p.colors.slice(0, 4).map((c, i) => <span key={i} className="h-5 w-5 rounded-full border-2" style={{ background: c, borderColor: bg }} />)}
            </div>
          </div>
        </div>
        <span className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full border border-current opacity-0 transition-all duration-500 group-hover:rotate-45 group-hover:opacity-100"><ArrowUpRight size={16} /></span>
      </Link>
      {p.mine && (
        <button onClick={onDelete} aria-label={t('gal.delete')} className="absolute -right-2 -top-2 z-10 grid h-9 w-9 place-items-center rounded-full bg-bg text-muted opacity-0 shadow ring-1 ring-line transition-opacity hover:text-red-400 group-hover:opacity-100">
          <Trash2 size={15} />
        </button>
      )}
    </motion.div>
  )
}

function UploadModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useT()
  const toast = useUI((s) => s.toast)
  const nav = useNavigate()
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const readFile = async (f: File) => {
    setErr('')
    setName(f.name)
    setText(await f.text())
  }
  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      JSON.parse(text)
      const p = await api.upload(text)
      toast(t('up.ok'))
      onDone()
      onClose()
      nav(`/p/${p.id}`)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="font-display text-2xl font-semibold">{t('up.t')}</h2>
      <p className="mt-2 text-sm text-muted">{t('up.s')}</p>
      <button
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) readFile(f) }}
        className={cx('mt-6 flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 transition-colors', drag ? 'border-accent bg-accent/10' : 'hairline hover:border-fg/30')}
      >
        <motion.span animate={{ y: drag ? -6 : 0 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-accent text-accent-ink"><FileJson /></motion.span>
        <span className="text-sm font-medium">{name || t('up.drop')}</span>
      </button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
      <p className="eyebrow mt-6 mb-2">{t('up.paste')}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} spellCheck={false}
        className="w-full rounded-2xl border hairline bg-card p-4 font-mono text-xs outline-none focus:border-accent" placeholder='{ "supermodelId": "…", "models": [ … ] }' />
      {err && <p className="mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{err}</p>}
      <div className="mt-6 flex justify-end">
        <Button variant="accent" disabled={!text.trim() || busy} onClick={submit}>{busy ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />} {t('up.submit')}</Button>
      </div>
    </Modal>
  )
}

function GenerateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang, examples } = useT()
  const toast = useUI((s) => s.toast)
  const provider = useSettings((s) => s.provider)
  const providers = useSettings((s) => s.providers)
  const autoImages = useSettings((s) => s.autoImages)
  const nav = useNavigate()
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [created, setCreated] = useState<string | null>(null)
  const agent = useImageAgent()
  const model = provider !== 'none' ? providers[provider].model || provider : ''

  useEffect(() => { if (!open) { setCreated(null); agent.reset() } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  // when the image agent finishes well, glide to the new page
  useEffect(() => {
    if (created && agent.state.done?.ok) {
      const id = setTimeout(() => { onClose(); nav(`/p/${created}`) }, 1400)
      return () => clearTimeout(id)
    }
  }, [agent.state.done, created, nav, onClose])

  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      const p = await api.generate(prompt, lang, activeAI())
      toast(`${t('gen.ok')} · ${(p.ai.ms / 1000).toFixed(1)}s`, 'ai')
      if (autoImages) {
        setCreated(p.id)
        agent.run(p.id)
      } else {
        onClose()
        nav(`/p/${p.id}`)
      }
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={() => !busy && !agent.state.running && onClose()} wide={!!created}>
      <AnimatePresence mode="popLayout" initial={false}>
        {created ? (
          <motion.div key="agent" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h2 className="font-display text-2xl font-semibold">{t('ag.t')}</h2>
            <p className="mt-2 mb-6 text-sm text-muted">{t('ag.s')}</p>
            <AgentTimeline state={agent.state} />
            {!agent.state.running && (
              <div className="mt-6 flex justify-end">
                <Button variant="accent" onClick={() => { onClose(); nav(`/p/${created}`) }}>{t('ag.view')}</Button>
              </div>
            )}
          </motion.div>
        ) : busy ? (
          <motion.div key="busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-6 text-center">
            <ChameleonCanvas className="h-56 w-56" colors={['#C6FF3D', '#4FD1C5', '#6B74FF']} distort={0.5} />
            <p className="mt-4 font-display text-lg font-semibold">{t('gen.working')}</p>
            <p className="mt-1 font-mono text-xs text-muted">{provider} · {model}</p>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <h2 className="font-display text-2xl font-semibold">{t('gen.t')}</h2>
            <p className="mt-2 text-sm text-muted">{t('gen.s')}</p>
            {provider === 'none' ? (
              <div className="mt-6 rounded-2xl bg-card p-5 text-sm">
                {t('gen.noai')} <Link to="/settings#ai" onClick={onClose} className="font-semibold text-accent underline underline-offset-4">{t('nav.settings')} →</Link>
              </div>
            ) : (
              <>
                <textarea autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder={t('gen.ph')}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && prompt.trim().length > 2) submit() }}
                  className="mt-6 w-full rounded-2xl border hairline bg-card p-4 text-[15px] outline-none focus:border-accent" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {(examples as string[]).map((ex) => (
                    <button key={ex} onClick={() => setPrompt(ex)} className="rounded-full border hairline px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-fg">{ex}</button>
                  ))}
                </div>
                {err && <p className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{err}</p>}
                <div className="mt-6 flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">{t('gen.with')} {provider} · {model}</span>
                  <Button variant="accent" disabled={prompt.trim().length < 3} onClick={submit}><Sparkles size={16} /> {t('gen.submit')}</Button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  )
}
