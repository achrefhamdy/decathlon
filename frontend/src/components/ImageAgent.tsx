import { useCallback, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Brain, Camera, Check, CircleAlert, Download, Loader2, Scissors, Search, Sparkles, Store, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, type ImportBody } from '../lib/api'
import { activeAI, imageConfig, useSettings, type ImageSource } from '../lib/store'
import { useT } from '../lib/i18n'
import type { AgentEvent } from '../lib/types'
import { cx } from '../lib/format'
import { Button, Segmented } from './ui'
import { DropImport } from './DropImport'

export interface AgentState {
  running: boolean
  steps: Extract<AgentEvent, { type: 'step' }>[]
  plan: Extract<AgentEvent, { type: 'plan' }> | null
  images: Extract<AgentEvent, { type: 'image' }>[]
  skips: Extract<AgentEvent, { type: 'skip' }>[]
  errors: string[]
  done: { ok: boolean; count: number } | null
}
const EMPTY: AgentState = { running: false, steps: [], plan: null, images: [], skips: [], errors: [], done: null }

export function useImageAgent() {
  const [state, setState] = useState<AgentState>(EMPTY)
  const abort = useRef<AbortController | null>(null)

  const drive = useCallback(async (pid: string, call: (on: (e: AgentEvent) => void, signal: AbortSignal) => Promise<void>) => {
    abort.current?.abort()
    abort.current = new AbortController()
    setState({ ...EMPTY, running: true })
    try {
      await call((e) => setState((s) => {
        switch (e.type) {
          case 'step': return { ...s, steps: [...s.steps, e] }
          case 'plan': return { ...s, plan: e }
          case 'image': return { ...s, images: [...s.images, e] }
          case 'skip': return { ...s, skips: [...s.skips, e] }
          case 'error': return { ...s, errors: [...s.errors, e.message] }
          case 'attached': return { ...s, images: s.images.map((i) => ({ ...i, url: i.url.replace(`/media/${pid}.tmp/`, `/media/${pid}/`) })) }
          case 'done': return { ...s, done: { ok: e.ok, count: e.count }, running: false }
          default: return s
        }
      }), abort.current.signal)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setState((s) => ({ ...s, errors: [...s.errors, (e as Error).message], done: { ok: false, count: 0 } }))
    } finally {
      setState((s) => ({ ...s, running: false }))
    }
  }, [])

  const run = useCallback((pid: string, source?: ImageSource) => {
    const images = { ...imageConfig(), ...(source ? { source } : {}) }
    return drive(pid, (on, signal) => api.mediaAgent(pid, { ai: activeAI(), images }, on, signal))
  }, [drive])

  const runImport = useCallback((pid: string, body: ImportBody) =>
    drive(pid, (on, signal) => api.mediaImport(pid, body, on, signal)), [drive])

  return { state, run, runImport, reset: () => setState(EMPTY) }
}

const STEP_ICON = { understand: Brain, search: Search, generate: Sparkles, download: Download }

/** Live visualisation of the agent: understanding → shot plan → acquisition → gallery. */
export function AgentTimeline({ state }: { state: AgentState }) {
  const { t } = useT()
  const last = state.steps[state.steps.length - 1]
  const got = new Set(state.images.map((i) => i.index))
  const skipped = new Set(state.skips.map((s) => s.index))
  const isGen = ['glm', 'decathlon', 'upload'].includes(state.plan?.source ?? '')

  return (
    <div className="space-y-5">
      <Row icon={Brain} active={state.running && !state.plan} done={!!state.plan} title={t('ag.understand')}>
        {state.plan ? (
          <p className="text-sm">
            {t('ag.subject')} <b className="font-display">{state.plan.subject}</b>
            <span className="ml-2 font-mono text-[10px] uppercase text-muted">{state.plan.by} · {state.plan.source}</span>
          </p>
        ) : state.steps[0] && <p className="text-sm text-muted">{state.steps[0].detail}</p>}
      </Row>

      {state.plan && (
        <Row icon={Camera} active={false} done title={t('ag.plan')}>
          <div className="flex flex-wrap gap-1.5">
            {state.plan.shots.map((s, i) => (
              <motion.span key={i} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.06 }}
                className={cx('rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  isGen && got.has(i) ? 'border-accent bg-accent text-accent-ink' : isGen && skipped.has(i) ? 'hairline text-muted line-through' : 'hairline')}>
                {s.label}{s.part ? ` · ${s.part}` : ''}
              </motion.span>
            ))}
          </div>
        </Row>
      )}

      {state.plan && (
        <Row icon={last ? STEP_ICON[last.key] : Search} active={state.running} done={!!state.done?.ok}
          title={last ? t(`ag.${last.key}`) : t('ag.search')}>
          {last && <p className="truncate font-mono text-[11px] text-muted">{last.detail}</p>}
        </Row>
      )}

      {state.images.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <AnimatePresence>
            {state.images.map((im) => (
              <motion.figure key={im.url} initial={{ opacity: 0, scale: 0.6, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="group relative aspect-square overflow-hidden rounded-2xl bg-white">
                <img src={im.url} alt={im.label} className="h-full w-full object-cover" />
                <figcaption className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-2 py-1 text-[10px] font-medium text-white">{im.label}</figcaption>
              </motion.figure>
            ))}
            {state.running && <div className="skeleton aspect-square rounded-2xl" />}
          </AnimatePresence>
        </div>
      )}

      {state.errors.map((e, i) => (
        <p key={i} className="flex items-start gap-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400"><CircleAlert size={16} className="mt-0.5 shrink-0" />{e}</p>
      ))}
      {state.done && (
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cx('flex items-center gap-2 font-semibold', state.done.ok ? 'text-fg' : 'text-muted')}>
          {state.done.ok ? <Check size={18} className="text-accent" /> : <X size={18} />} {state.done.ok ? t('ag.done', { n: state.done.count }) : t('ag.fail')}
        </motion.p>
      )}
    </div>
  )
}

function Row({ icon: Icon, active, done, title, children }: { icon: typeof Brain; active: boolean; done: boolean; title: string; children?: React.ReactNode }) {
  return (
    <motion.div className="flex gap-4" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
      <span className={cx('relative grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors', done ? 'bg-accent text-accent-ink' : 'bg-card ring-1 ring-line')}>
        {active ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
        {active && <span className="absolute inset-0 animate-ping rounded-xl ring-2 ring-accent/40" />}
      </span>
      <div className="min-w-0 flex-1 pt-1.5">
        <div className="eyebrow mb-1.5">{title}</div>
        {children}
      </div>
    </motion.div>
  )
}

export function SourcePicker({ value, onChange }: { value: ImageSource; onChange: (v: ImageSource) => void }) {
  const { t } = useT()
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {(['auto', 'glm', 'brave', 'openverse'] as ImageSource[]).map((s) => (
        <button key={s} onClick={() => onChange(s)}
          className={cx('rounded-2xl border-2 px-4 py-3 text-left text-sm font-medium transition-all', value === s ? 'border-accent bg-card' : 'hairline hover:border-fg/20')}>
          {t(`ag.${s}`)}
        </button>
      ))}
    </div>
  )
}

/** Full agent panel used on product pages (own products): agent search, or the user's own Decathlon photos. */
export function AgentPanel({ pid, onDone }: { pid: string; onDone: () => void }) {
  const { t } = useT()
  const source = useSettings((s) => s.imageSource)
  const set = useSettings((s) => s.set)
  const { state, run, runImport } = useImageAgent()
  const [mode, setMode] = useState<'agent' | 'decathlon'>('decathlon')
  const started = state.running || state.done || state.errors.length > 0
  return (
    <div>
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><Camera size={22} className="text-accent" /> {t('ag.t')}</h2>
      <p className="mt-2 text-sm text-muted">{t('ag.s')}</p>
      {!state.running && !state.done?.ok && (
        <div className="mt-6">
          <Segmented layoutId="agent-mode" value={mode} onChange={setMode} options={[
            { value: 'decathlon', label: <span className="flex items-center gap-1.5"><Store size={14} /> {t('ag.decathlon')}</span> },
            { value: 'agent', label: <span className="flex items-center gap-1.5"><Sparkles size={14} /> {t('ag.run')}</span> },
          ]} />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-5">
              {mode === 'agent' ? (
                <>
                  <div className="eyebrow mb-2">{t('ag.source')}</div>
                  <SourcePicker value={source} onChange={(v) => set({ imageSource: v })} />
                </>
              ) : (
                <>
                  <DropImport busy={state.running} onImport={(items, src) => runImport(pid, { items, source: src })} />
                  <Link to="/clip" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
                    <Scissors size={14} className="text-accent" /> {t('ag.orClip')} →
                  </Link>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
      {started && <div className="mt-6"><AgentTimeline state={state} /></div>}
      <div className="mt-6 flex justify-end gap-3">
        {state.done?.ok ? (
          <Button variant="accent" onClick={onDone}><Check size={16} /> {t('ag.view')}</Button>
        ) : mode === 'agent' && (
          <Button variant="accent" disabled={state.running} onClick={() => run(pid)}>
            {state.running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {state.running ? t('ag.working') : started ? t('ag.rerun') : t('ag.run')}
          </Button>
        )}
      </div>
    </div>
  )
}
