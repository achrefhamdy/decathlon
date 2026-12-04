import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Bookmark, Check, CloudDownload, Globe, Loader2, MousePointerClick, Scissors, Sparkles, Star, Wifi } from 'lucide-react'
import { api } from '../lib/api'
import { bookmarklet, readClipHash, type ClipImage, type ClipPayload } from '../lib/clipper'
import { activeAI, useUI } from '../lib/store'
import { useT } from '../lib/i18n'
import { cx, img, price } from '../lib/format'
import type { ProductSummary } from '../lib/types'
import { Button, Magnetic, Reveal, Segmented, SplitWords, Toggle } from '../components/ui'
import { AgentTimeline, useImageAgent } from '../components/ImageAgent'

const STORE_KEY = 'cameleon.clip'

/** Entry point of the Decathlon clipper: install guide, or the landing tab of a clip. */
export default function Clip() {
  const [payload] = useState<ClipPayload | null>(() => {
    const fromHash = readClipHash()
    if (fromHash) {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(fromHash))
      history.replaceState(null, '', window.location.pathname)
      return fromHash
    }
    // a reload of the clip tab keeps its payload
    try { return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null') } catch { return null }
  })
  const [bytes, setBytes] = useState<Record<string, string>>({})
  const [channel, setChannel] = useState<'none' | 'waiting' | 'done'>(() => (window.opener ? 'waiting' : 'none'))

  // photo bytes the Decathlon tab fetched itself (upgrade over CDN downloads)
  useEffect(() => {
    if (!window.opener) return
    const onMsg = (e: MessageEvent) => {
      if (e.source !== window.opener || e.data?.type !== 'cameleon-clip-data' || !Array.isArray(e.data.images)) return
      const next: Record<string, string> = {}
      for (const it of e.data.images as ClipImage[]) if (typeof it?.url === 'string' && typeof it.data === 'string' && it.data.startsWith('data:image/')) next[it.url] = it.data
      setBytes(next)
      setChannel('done')
    }
    window.addEventListener('message', onMsg)
    const ping = () => { try { window.opener?.postMessage({ type: 'cameleon-ready' }, '*') } catch { /* opener gone */ } }
    ping()
    const id = setInterval(ping, 500)
    const stop = setTimeout(() => { clearInterval(id); setChannel((c) => (c === 'waiting' ? 'done' : c)) }, 15000)
    return () => { window.removeEventListener('message', onMsg); clearInterval(id); clearTimeout(stop) }
  }, [])

  return payload ? <Received payload={payload} bytes={bytes} receiving={channel === 'waiting'} /> : <Guide />
}

/* ------------------------------------------------------------------ install guide */

function Guide() {
  const { t } = useT()
  const ref = useRef<HTMLAnchorElement>(null)
  // React 19 refuses javascript: hrefs in JSX — set it on the DOM node directly
  useEffect(() => { ref.current?.setAttribute('href', bookmarklet()) }, [])
  const steps = [
    { icon: Bookmark, text: t('clip.s1') },
    { icon: Globe, text: t('clip.s2') },
    { icon: MousePointerClick, text: t('clip.s3') },
  ]
  return (
    <div className="relative mx-auto min-h-[100svh] max-w-6xl px-6 pb-24 pt-36">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60vh] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--accent)_22%,transparent),transparent_70%)]" />
      <div className="eyebrow flex items-center gap-2"><Scissors size={14} className="text-accent" /> {t('clip.kicker')}</div>
      <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.4rem,6vw,5.2rem)] font-semibold leading-[0.95] tracking-tight">
        <SplitWords text={t('clip.h1')} />
      </h1>
      <Reveal delay={0.25}><p className="mt-6 max-w-2xl text-lg text-muted">{t('clip.sub')}</p></Reveal>

      <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <Reveal key={i} delay={0.35 + i * 0.1}>
                <li className="glass flex items-center gap-4 rounded-2xl p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent font-display text-accent-ink"><s.icon size={18} /></span>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <span className="font-medium">{s.text}</span>
                </li>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={0.7} className="mt-10 flex flex-col items-start gap-3">
            <Magnetic strength={0.5}>
              <a ref={ref} onClick={(e) => e.preventDefault()} draggable
                className="group relative inline-flex cursor-grab items-center gap-3 rounded-full bg-accent px-7 py-4 font-display text-lg font-semibold text-accent-ink shadow-[0_20px_60px_-15px_var(--accent)] active:cursor-grabbing">
                <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-accent/40 [animation-duration:2.4s]" />
                <Scissors size={20} /> {t('clip.btn')}
              </a>
            </Magnetic>
            <span className="font-mono text-xs uppercase tracking-widest text-muted">{t('clip.dragHint')}</span>
          </Reveal>
        </div>
        <BrowserDemo label={t('clip.btn')} />
      </div>
    </div>
  )
}

/** Looping illustration: the chip is dragged to the bookmarks bar, then clicked on a product page. */
function BrowserDemo({ label }: { label: string }) {
  return (
    <Reveal delay={0.4} className="glass relative overflow-hidden rounded-3xl p-3 shadow-[var(--shadow)]">
      <div className="flex items-center gap-1.5 px-2 pb-3">
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />)}
        <div className="ml-3 flex-1 truncate rounded-full bg-card px-3 py-1 font-mono text-[11px] text-muted">decathlon.tn/p/362391-…-kayak-gonflable</div>
      </div>
      <div className="relative flex h-8 items-center gap-2 border-y border-line px-3">
        <span className="h-3 w-16 rounded bg-card" /><span className="h-3 w-12 rounded bg-card" />
        <motion.span className="flex items-center gap-1 whitespace-nowrap rounded-md bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-ink"
          animate={{ opacity: [0, 0, 1, 1, 1], scale: [0.6, 0.6, 1, 1, 1] }} transition={{ duration: 6, repeat: Infinity, times: [0, 0.3, 0.38, 0.9, 1] }}>
          <Scissors size={10} /> {label}
        </motion.span>
      </div>
      <div className="grid grid-cols-[1.2fr_1fr] gap-4 p-4">
        <div className="aspect-square rounded-2xl bg-[linear-gradient(135deg,#e9eef2,#cfd8df)]">
          <svg viewBox="0 0 200 200" className="h-full w-full p-6 opacity-80"><ellipse cx="100" cy="120" rx="80" ry="22" fill="#5a6b7a" /><ellipse cx="100" cy="112" rx="70" ry="16" fill="#8fd14f" /><rect x="40" y="60" width="6" height="90" rx="3" fill="#333" transform="rotate(-35 43 105)" /></svg>
        </div>
        <div className="space-y-2 pt-2">
          <div className="h-3 w-3/4 rounded bg-card" /><div className="h-3 w-1/2 rounded bg-card" />
          <div className="mt-4 h-6 w-1/3 rounded bg-accent/60" />
          <div className="mt-6 space-y-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-2 rounded bg-card" style={{ width: `${90 - i * 12}%` }} />)}</div>
        </div>
      </div>
      {/* the cursor: drags the chip up, then clicks it */}
      <motion.div className="pointer-events-none absolute left-0 top-0"
        animate={{ x: [260, 260, 150, 150, 150], y: [330, 330, 50, 50, 50], scale: [1, 1, 1, 0.85, 1] }}
        transition={{ duration: 6, repeat: Infinity, times: [0, 0.08, 0.32, 0.6, 0.66] }}>
        <motion.span className="absolute -left-2 -top-2 flex items-center gap-1 whitespace-nowrap rounded-md bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-ink shadow-lg"
          animate={{ opacity: [1, 1, 1, 0, 0] }} transition={{ duration: 6, repeat: Infinity, times: [0, 0.3, 0.32, 0.34, 1] }}>
          <Scissors size={10} /> {label}
        </motion.span>
        <svg width="22" height="22" viewBox="0 0 24 24" className="relative drop-shadow"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#111" strokeWidth="1.5" /></svg>
      </motion.div>
      <motion.span className="pointer-events-none absolute left-[146px] top-[46px] h-8 w-8 rounded-full border-2 border-accent"
        animate={{ scale: [0, 0, 0, 2.2, 2.2], opacity: [0, 0, 0.9, 0, 0] }} transition={{ duration: 6, repeat: Infinity, times: [0, 0.58, 0.6, 0.75, 1] }} />
    </Reveal>
  )
}

/* ------------------------------------------------------------------ received clip */

function Received({ payload, bytes, receiving }: { payload: ClipPayload; bytes: Record<string, string>; receiving: boolean }) {
  const { t, lang } = useT()
  const nav = useNavigate()
  const toast = useUI((s) => s.toast)
  const ai = activeAI()
  const [sel, setSel] = useState<Set<number>>(() => new Set(payload.images.map((_, i) => i)))
  const [target, setTarget] = useState<'new' | 'existing'>('new')
  const [mine, setMine] = useState<ProductSummary[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const [enrich, setEnrich] = useState(ai.provider !== 'none')
  const [phase, setPhase] = useState<'review' | 'creating' | 'importing'>('review')
  const [pid, setPid] = useState<string | null>(null)
  const { state, runImport } = useImageAgent()

  useEffect(() => { api.products().then((l) => setMine(l.filter((p) => p.mine))).catch(() => {}) }, [])
  useEffect(() => {
    if (state.done?.ok && pid) {
      toast(t('ag.done', { n: state.done.count }), 'ok')
      const id = setTimeout(() => nav(`/p/${pid}`), 1300)
      return () => clearTimeout(id)
    }
  }, [state.done, pid, nav, toast, t])

  const chosen = useMemo(() => payload.images.filter((_, i) => sel.has(i)), [payload.images, sel])
  const canGo = chosen.length > 0 && phase === 'review' && (target === 'new' || !!pick)

  const go = async () => {
    let id = pick
    if (target === 'new') {
      setPhase('creating')
      try {
        const r = await api.clip({
          title: payload.title, description: payload.description, price: payload.price, currency: payload.currency,
          brand: payload.brand, color: payload.color, rating: payload.rating, ratingCount: payload.ratingCount,
          sku: String(payload.sku ?? ''), page: payload.page, lang, ai: enrich ? ai : { provider: 'none' },
        })
        id = r.id
      } catch (e) {
        toast((e as Error).message, 'error')
        setPhase('review')
        return
      }
    }
    if (!id) return
    setPid(id)
    setPhase('importing')
    sessionStorage.removeItem(STORE_KEY)
    await runImport(id, {
      source: 'decathlon', page: payload.page,
      items: chosen.map((c) => ({ label: c.label, ...(bytes[c.url] ? { data: bytes[c.url] } : { url: c.url }) })),
    })
  }

  return (
    <div className="relative mx-auto min-h-[100svh] max-w-6xl px-6 pb-28 pt-32">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[50vh] bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--accent)_25%,transparent),transparent_70%)]" />
      <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="eyebrow flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 animate-ping rounded-full bg-accent" /><span className="relative h-2.5 w-2.5 rounded-full bg-accent" /></span>
        {t('clip.from', { h: payload.host })}
      </motion.div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl">
          {payload.brand && <div className="font-mono text-xs uppercase tracking-[0.3em] text-muted">{payload.brand}</div>}
          <h1 className="mt-2 font-display text-[clamp(2rem,5vw,4rem)] font-semibold leading-[0.98] tracking-tight"><SplitWords text={payload.title} /></h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            {payload.price != null && <span className="font-display text-3xl font-semibold">{price(payload.price, lang, payload.currency || 'EUR')}</span>}
            {payload.rating != null && <span className="flex items-center gap-1"><Star size={14} className="fill-accent text-accent" /> {payload.rating.toFixed(1)} <span className="text-muted">({payload.ratingCount ?? 0})</span></span>}
            {payload.color && <span className="rounded-full border hairline px-3 py-1 text-xs">{payload.color}</span>}
            <a href={payload.page} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-muted underline-offset-4 hover:underline">{t('clip.view')} <ArrowUpRight size={12} /></a>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-muted">
          {receiving ? <><Wifi size={14} className="animate-pulse text-accent" /> {t('clip.waiting')}</> : <>{t('clip.photos', { n: payload.images.length })} · {t('clip.selected', { n: sel.size })}</>}
        </div>
      </div>

      {payload.images.length === 0 ? (
        <p className="mt-16 text-muted">{t('clip.none')}</p>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {payload.images.map((im, i) => {
            const on = sel.has(i)
            const local = !!bytes[im.url]
            return (
              <motion.button key={im.url} type="button" disabled={phase !== 'review'}
                initial={{ opacity: 0, x: 380, y: -260, rotate: 18 - (i % 5) * 9, scale: 0.4 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: on ? 1 : 0.92 }}
                transition={{ type: 'spring', stiffness: 140, damping: 17, delay: 0.15 + i * 0.07 }}
                whileHover={{ y: -6 }}
                onClick={() => setSel((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })}
                className={cx('group relative aspect-square overflow-hidden rounded-2xl bg-white text-left ring-offset-4 ring-offset-[var(--bg)] transition-[box-shadow,filter]',
                  on ? 'ring-2 ring-accent' : 'opacity-60 grayscale')}>
                <img src={local ? bytes[im.url] : img(im.url, 500)} alt={im.label} referrerPolicy="no-referrer" className="h-full w-full object-contain p-2" />
                <span className="absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-white">{String(i + 1).padStart(2, '0')}</span>
                <AnimatePresence>
                  {on && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-accent-ink">
                      <Check size={14} />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 font-mono text-[9px] uppercase tracking-wider text-white/90">
                  {receiving ? <Loader2 size={10} className="animate-spin" /> : local ? <Check size={10} /> : <CloudDownload size={10} />}
                  {local ? t('clip.inBrowser') : t('clip.cdn')}
                </span>
              </motion.button>
            )
          })}
        </div>
      )}

      <AnimatePresence mode="popLayout" initial={false}>
        {phase === 'importing' ? (
          <motion.div key="run" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass mt-10 rounded-3xl p-6">
            <AgentTimeline state={state} />
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ delay: 0.4 }}
            className="glass mt-10 grid gap-6 rounded-3xl p-6 md:grid-cols-[1fr_auto] md:items-end">
            <div className="space-y-4">
              <div className="eyebrow">{t('clip.target')}</div>
              <Segmented layoutId="clip-target" value={target} onChange={setTarget}
                options={[{ value: 'new', label: t('clip.new') }, { value: 'existing', label: t('clip.existing') }]} />
              {target === 'new' ? (
                ai.provider !== 'none' && <Toggle checked={enrich} onChange={setEnrich} label={t('clip.enrich')} />
              ) : (
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {mine.length === 0 && <span className="text-sm text-muted">—</span>}
                  {mine.map((p) => (
                    <button key={p.id} onClick={() => setPick(p.id)}
                      className={cx('flex shrink-0 items-center gap-2 rounded-full border-2 py-1 pl-1 pr-4 text-sm transition-colors', pick === p.id ? 'border-accent bg-card' : 'hairline')}>
                      <span className="h-8 w-8 overflow-hidden rounded-full bg-white">{p.image && <img src={img(p.image, 80)} alt="" className="h-full w-full object-cover" />}</span>
                      <span className="max-w-[12rem] truncate">{p.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Magnetic>
              <Button variant="accent" disabled={!canGo} onClick={go} className="px-8 py-4 text-base">
                {phase === 'creating' ? <><Loader2 size={18} className="animate-spin" /> {t('clip.creating')}</> : <><Sparkles size={18} /> {t('clip.go')} · {chosen.length}</>}
              </Button>
            </Magnetic>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
