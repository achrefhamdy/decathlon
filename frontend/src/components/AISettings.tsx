import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Cloud, Cpu, Laptop, ListRestart, Loader2, Plug, RefreshCw, ShieldCheck, Sparkles, XCircle, Zap } from 'lucide-react'
import { activeAI, useSettings } from '../lib/store'
import { useT } from '../lib/i18n'
import { api } from '../lib/api'
import type { Persona, Provider } from '../lib/types'
import { cx } from '../lib/format'
import { Button, Segmented, Toggle } from './ui'

const L = (lang: string, fr: string, en: string) => (lang === 'fr' ? fr : en)

/* Three ways to power the page composer:
   1. Local  — Ollama on this machine (qwen2.5:3b by default)
   2. Z.ai   — the GLM family (GLM-5.3-FlashX recommended: fast, cheap, good at structured JSON)
   3. Custom — any OpenAI-compatible API (OpenAI, Mistral, Gemini, Grok, Kimi, DeepSeek, OpenRouter, Groq, LM Studio…)
   "Rules only" stays available as the offline, deterministic fallback. */

// Z.ai price list (USD per 1M tokens, input / output) — docs.z.ai/guides/overview/pricing
const ZAI_MODELS: { id: string; name: string; inp: number; out: number; tag?: 'rec' | 'free' | 'top' }[] = [
  { id: 'glm-5.3-flashx', name: 'GLM-5.3-FlashX', inp: 0.37, out: 1.25, tag: 'rec' },
  { id: 'glm-5.4', name: 'GLM-5.4', inp: 1.4, out: 4.4, tag: 'top' },
  { id: 'glm-5.3', name: 'GLM-5.3', inp: 1.4, out: 4.4 },
  { id: 'glm-5.3-flash', name: 'GLM-5.3-Flash', inp: 0.15, out: 0.5 },
  { id: 'glm-5.2', name: 'GLM-5.2', inp: 1.4, out: 4.4 },
  { id: 'glm-5', name: 'GLM-5', inp: 1, out: 3.2 },
  { id: 'glm-4.7', name: 'GLM-4.7', inp: 0.6, out: 2.2 },
  { id: 'glm-4.7-flashx', name: 'GLM-4.7-FlashX', inp: 0.07, out: 0.4 },
  { id: 'glm-4.6', name: 'GLM-4.6', inp: 0.6, out: 2.2 },
  { id: 'glm-4.5-air', name: 'GLM-4.5-Air', inp: 0.2, out: 1.1 },
  { id: 'glm-4.7-flash', name: 'GLM-4.7-Flash', inp: 0, out: 0, tag: 'free' },
  { id: 'glm-4.5-flash', name: 'GLM-4.5-Flash', inp: 0, out: 0, tag: 'free' },
]
const ZAI_ENDPOINTS = [
  { id: 'api', url: 'https://api.z.ai/api/paas/v4', fr: 'API standard', en: 'Standard API' },
  { id: 'coding', url: 'https://api.z.ai/api/coding/paas/v4', fr: 'GLM Coding Plan', en: 'GLM Coding Plan' },
  { id: 'cn', url: 'https://open.bigmodel.cn/api/paas/v4', fr: 'BigModel (Chine)', en: 'BigModel (China)' },
]

// OpenAI-compatible presets. Model names move fast: "Fetch models" lists what your key can really use.
const PRESETS: { id: string; name: string; url: string; model: string; key: string; dot: string }[] = [
  { id: 'openai', name: 'OpenAI', url: 'https://api.openai.com/v1', model: 'gpt-5-mini', key: 'sk-…', dot: '#10a37f' },
  { id: 'mistral', name: 'Mistral', url: 'https://api.mistral.ai/v1', model: 'mistral-small-latest', key: '…', dot: '#ff7000' },
  { id: 'gemini', name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', key: 'AIza…', dot: '#4285f4' },
  { id: 'grok', name: 'Grok · xAI', url: 'https://api.x.ai/v1', model: 'grok-4', key: 'xai-…', dot: '#9ca3af' },
  { id: 'kimi', name: 'Kimi · Moonshot', url: 'https://api.moonshot.ai/v1', model: 'kimi-latest', key: 'sk-…', dot: '#6b5cff' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat', key: 'sk-…', dot: '#4d6bfe' },
  { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: '', key: 'sk-or-…', dot: '#94a3b8' },
  { id: 'groq', name: 'Groq', url: 'https://api.groq.com/openai/v1', model: '', key: 'gsk_…', dot: '#f55036' },
  { id: 'lmstudio', name: 'LM Studio', url: 'http://localhost:1234/v1', model: '', key: '—', dot: '#a78bfa' },
]

const TYPES: { id: Exclude<Provider, 'none'>; icon: typeof Cpu; fr: [string, string]; en: [string, string] }[] = [
  { id: 'ollama', icon: Laptop, fr: ['Local', 'Ollama sur votre machine · qwen2.5:3b'], en: ['Local', 'Ollama on your machine · qwen2.5:3b'] },
  { id: 'glm', icon: Zap, fr: ['Z.ai · GLM', 'Recommandé : GLM-5.3-FlashX'], en: ['Z.ai · GLM', 'Recommended: GLM-5.3-FlashX'] },
  { id: 'openai', icon: Plug, fr: ['Personnalisé', 'OpenAI, Mistral, Gemini, Grok, Kimi…'], en: ['Custom', 'OpenAI, Mistral, Gemini, Grok, Kimi…'] },
]

export function AISettings() {
  const { t, lang } = useT()
  const s = useSettings()
  const p = s.provider
  const [test, setTest] = useState<{ state: 'idle' | 'busy' | 'ok' | 'err'; msg?: string }>({ state: 'idle' })
  const [defaults, setDefaults] = useState<Awaited<ReturnType<typeof api.aiDefaults>> | null>(null)
  useEffect(() => { api.aiDefaults().then(setDefaults).catch(() => {}) }, [])
  useEffect(() => setTest({ state: 'idle' }), [p])

  const runTest = async () => {
    setTest({ state: 'busy' })
    try {
      const r = await api.aiTest(activeAI())
      setTest({ state: 'ok', msg: t('set.testOk', { model: r.model, ms: r.ms }) })
    } catch (e) { setTest({ state: 'err', msg: (e as Error).message }) }
  }

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-3">
        {TYPES.map((ty, i) => {
          const on = p === ty.id
          const [name, sub] = ty[lang === 'fr' ? 'fr' : 'en']
          return (
            <motion.button key={ty.id} onClick={() => s.set({ provider: ty.id })} whileHover={{ y: -3 }}
              className={cx('relative overflow-hidden rounded-3xl border-2 p-5 text-left transition-colors', on ? 'border-accent bg-card' : 'hairline hover:border-fg/20')}>
              {on && <motion.span layoutId="ai-type-glow" className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/25 blur-2xl" />}
              <div className="relative flex items-center justify-between">
                <span className={cx('grid h-11 w-11 place-items-center rounded-2xl', on ? 'bg-accent text-accent-ink' : 'bg-bg text-muted')}><ty.icon size={20} /></span>
                <span className="font-mono text-[10px] text-muted">0{i + 1}</span>
              </div>
              <div className="relative mt-5 font-display text-lg font-semibold">{name}</div>
              <div className="relative mt-1 text-xs text-muted">{sub}</div>
            </motion.button>
          )
        })}
      </div>
      <button onClick={() => s.set({ provider: 'none' })}
        className={cx('mt-3 flex w-full items-center gap-3 rounded-2xl border px-5 py-3 text-left text-sm transition-colors', p === 'none' ? 'border-accent bg-card' : 'hairline text-muted hover:text-fg')}>
        <Cpu size={16} /> <b className="font-semibold">{t('set.none')}</b> <span className="text-muted">— {t('set.noneS')}</span>
        {p === 'none' && <CheckCircle2 size={16} className="ml-auto text-accent" />}
      </button>

      <AnimatePresence mode="popLayout" initial={false}>
        {p !== 'none' && (
          <motion.div key={p} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mt-6 space-y-5 rounded-3xl border hairline bg-card p-6">
            {p === 'ollama' && <LocalPanel defModel={defaults?.ollama.model} />}
            {p === 'glm' && <ZaiPanel serverKey={!!defaults?.glm.serverKey} />}
            {p === 'openai' && <CustomPanel serverKey={!!defaults?.openai.serverKey} />}
            <div>
              <div className="flex justify-between"><span className="eyebrow">{t('set.temp')}</span><span className="font-mono text-xs">{s.temperature.toFixed(1)}</span></div>
              <input type="range" min={0} max={1} step={0.1} value={s.temperature} onChange={(e) => s.set({ temperature: +e.target.value })} className="mt-2 w-full" />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Button variant="accent" onClick={runTest} disabled={test.state === 'busy'}>
                {test.state === 'busy' ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} {test.state === 'busy' ? t('set.testing') : t('set.test')}
              </Button>
              {test.state === 'ok' && <span className="flex items-center gap-2 text-sm text-accent"><CheckCircle2 size={16} /> {test.msg}</span>}
              {test.state === 'err' && <span className="flex items-start gap-2 text-sm text-red-400"><XCircle size={16} className="mt-0.5 shrink-0" /> {test.msg}</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 space-y-3">
        <Toggle checked={s.autoAI} onChange={(v) => s.set({ autoAI: v })} label={t('set.autoAI')} />
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border hairline bg-card px-5 py-4">
          <span className="text-sm font-medium">{t('set.persona')}</span>
          <Segmented layoutId="def-persona" size="sm" value={s.defaultPersona} onChange={(v: Persona) => s.set({ defaultPersona: v })}
            options={(['auto', 'beginner', 'expert', 'gift'] as Persona[]).map((x) => ({ value: x, label: t(`p.${x}`) }))} />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ 1. local */

function LocalPanel({ defModel }: { defModel?: string }) {
  const { lang } = useT()
  const s = useSettings()
  const cfg = s.providers.ollama
  const current = cfg.model || defModel || 'qwen2.5:3b'
  const [models, setModels] = useState<string[] | null>(null)
  const [err, setErr] = useState('')
  const load = () => { setErr(''); api.ollamaModels().then((r) => setModels(r.models)).catch((e) => { setModels([]); setErr(e.message) }) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [])
  const installed = models?.includes(current)
  return (
    <>
      <Head icon={Laptop} title={L(lang, 'Modèle local', 'Local model')} sub={L(lang, 'Rien ne quitte votre machine. Idéal hors ligne.', 'Nothing leaves your machine. Works offline.')} />
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border hairline bg-bg p-4">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent font-mono text-xs font-bold text-accent-ink">Q</span>
        <div>
          <div className="font-mono text-sm font-semibold">{current}</div>
          <div className="text-xs text-muted">{L(lang, 'Qwen 2.5 · 3 milliards de paramètres · ~2 Go · nécessite ~3 Go de RAM libre', 'Qwen 2.5 · 3B parameters · ~2 GB · needs ~3 GB free RAM')}</div>
        </div>
        <span className={cx('ml-auto rounded-full px-3 py-1 font-mono text-[10px] uppercase', models == null ? 'bg-line text-muted' : installed ? 'bg-accent text-accent-ink' : 'bg-red-500/15 text-red-400')}>
          {models == null ? '…' : installed ? L(lang, 'installé', 'installed') : L(lang, 'non installé', 'not installed')}
        </span>
      </div>
      {models != null && !installed && !err && <Code>ollama pull {current}</Code>}
      {err && <p className="text-xs text-red-400">{err} — <span className="text-muted">{L(lang, 'lancez « ollama serve »', 'run “ollama serve”')}</span></p>}
      {models && models.length > 0 && (
        <div>
          <div className="eyebrow mb-2">{L(lang, 'Modèles installés', 'Installed models')}</div>
          <Chips items={models} value={current} onPick={(m) => s.setProvider('ollama', { model: m })} onRefresh={load} />
        </div>
      )}
      <p className="text-xs text-muted">{L(lang, 'Ollama tourne sur le serveur (OLLAMA_URL dans backend/.env).', 'Ollama runs on the server (OLLAMA_URL in backend/.env).')}</p>
    </>
  )
}

/* ------------------------------------------------------------------ 2. Z.ai */

function ZaiPanel({ serverKey }: { serverKey: boolean }) {
  const { lang } = useT()
  const s = useSettings()
  const cfg = s.providers.glm
  const model = cfg.model || 'glm-5.3-flashx'
  const url = cfg.baseUrl || ZAI_ENDPOINTS[0].url
  const custom = !ZAI_MODELS.some((m) => m.id === model)
  return (
    <>
      <Head icon={Zap} title="Z.ai · GLM" sub={L(lang, 'Prix en $ par million de tokens (entrée / sortie). Une page ≈ 3 000 tokens.', 'Prices in $ per million tokens (input / output). One page ≈ 3,000 tokens.')} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ZAI_MODELS.map((m, i) => {
          const on = model === m.id
          return (
            <motion.button key={m.id} onClick={() => s.setProvider('glm', { model: m.id })} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}
              className={cx('relative rounded-2xl border-2 px-4 py-3 text-left transition-colors', on ? 'border-accent bg-bg' : 'hairline hover:border-fg/20')}>
              <div className="font-display text-sm font-semibold">{m.name}</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono text-[11px] text-muted">{m.inp ? `$${m.inp} / $${m.out}` : '$0 / $0'}</span>
                {m.tag === 'rec' && <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-ink"><Sparkles size={10} /> {L(lang, 'Recommandé', 'Recommended')}</span>}
                {m.tag === 'free' && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500">{L(lang, 'Gratuit', 'Free')}</span>}
                {m.tag === 'top' && <span className="rounded-full border hairline px-2 py-0.5 text-[10px] font-semibold text-muted">{L(lang, 'Phare', 'Flagship')}</span>}
              </div>
              {on && <motion.span layoutId="zai-on" className="absolute right-3 top-3 h-2 w-2 rounded-full bg-accent" />}
            </motion.button>
          )
        })}
      </div>
      <Input label={L(lang, 'Autre identifiant de modèle', 'Other model ID')} value={custom ? model : ''} placeholder="glm-…" onChange={(v) => s.setProvider('glm', { model: v })} />
      <div>
        <div className="eyebrow mb-2">{L(lang, 'Point d’accès', 'Endpoint')}</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {ZAI_ENDPOINTS.map((e) => (
            <button key={e.id} onClick={() => s.setProvider('glm', { baseUrl: e.url })}
              className={cx('rounded-2xl border-2 px-4 py-3 text-left transition-colors', url === e.url ? 'border-accent bg-bg' : 'hairline hover:border-fg/20')}>
              <div className="text-sm font-semibold">{L(lang, e.fr, e.en)}</div>
              <div className="mt-0.5 truncate font-mono text-[10px] text-muted">{e.url.replace('https://', '')}</div>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{L(lang, 'Les clés « Coding Plan » et API standard ne sont pas interchangeables.', 'Coding Plan keys and standard API keys are not interchangeable.')}</p>
      </div>
      <div className={cx('flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm', serverKey ? 'hairline' : 'border-red-500/40')}>
        {serverKey ? <ShieldCheck size={18} className="shrink-0 text-accent" /> : <XCircle size={18} className="shrink-0 text-red-400" />}
        <span>{serverKey
          ? L(lang, 'Clé Z.ai configurée sur le serveur. Elle ne quitte jamais le serveur et n’est jamais envoyée au navigateur.', 'Z.ai key configured on the server. It never leaves the server and is never sent to the browser.')
          : L(lang, 'Aucune clé Z.ai sur le serveur — ajoutez GLM_API_KEY dans backend/.env puis redémarrez.', 'No Z.ai key on the server — set GLM_API_KEY in backend/.env and restart.')}</span>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ 3. custom */

function CustomPanel({ serverKey }: { serverKey: boolean }) {
  const { lang } = useT()
  const s = useSettings()
  const cfg = s.providers.openai
  const preset = PRESETS.find((x) => x.id === cfg.preset)
  const [models, setModels] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const fetchModels = async () => {
    setBusy(true); setErr('')
    try { setModels((await api.aiModels(activeAI())).models) } catch (e) { setErr((e as Error).message); setModels(null) } finally { setBusy(false) }
  }
  const choose = (x: (typeof PRESETS)[number]) => { s.setProvider('openai', { preset: x.id, baseUrl: x.url, model: x.model }); setModels(null); setErr('') }
  return (
    <>
      <Head icon={Cloud} title={L(lang, 'Fournisseur compatible OpenAI', 'OpenAI-compatible provider')} sub={L(lang, 'Choisissez un fournisseur ou saisissez n’importe quelle URL /v1.', 'Pick a provider or enter any /v1 URL.')} />
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((x) => (
          <motion.button key={x.id} onClick={() => choose(x)} whileTap={{ scale: 0.95 }}
            className={cx('flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-medium transition-colors', cfg.preset === x.id ? 'border-accent bg-bg' : 'hairline hover:border-fg/20')}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.dot }} /> {x.name}
          </motion.button>
        ))}
      </div>
      <Input label={t2(lang, 'URL de base', 'Base URL')} value={cfg.baseUrl} placeholder="https://…/v1" onChange={(v) => s.setProvider('openai', { baseUrl: v, preset: PRESETS.find((x) => x.url === v)?.id })} />
      <Input label={L(lang, 'Clé API', 'API key')} type="password" value={cfg.apiKey} placeholder={serverKey ? L(lang, 'clé serveur utilisée', 'using the server key') : preset?.key ?? 'sk-…'} onChange={(v) => s.setProvider('openai', { apiKey: v })} />
      <div>
        <Input label={L(lang, 'Modèle', 'Model')} value={cfg.model} placeholder={preset?.model || 'model-id'} onChange={(v) => s.setProvider('openai', { model: v })} />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button onClick={fetchModels} disabled={!cfg.baseUrl || busy} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-fg disabled:opacity-40">
            {busy ? <Loader2 size={12} className="animate-spin" /> : <ListRestart size={12} />} {L(lang, 'Récupérer la liste des modèles', 'Fetch available models')}
          </button>
          {err && <span className="text-xs text-red-400">{err}</span>}
        </div>
        {models && <div className="mt-3"><Chips items={models} value={cfg.model} onPick={(m) => s.setProvider('openai', { model: m })} /></div>}
      </div>
    </>
  )
}
const t2 = L

/* ------------------------------------------------------------------ bits */

function Head({ icon: Icon, title, sub }: { icon: typeof Cpu; title: string; sub: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={18} className="mt-1 text-accent" />
      <div><div className="font-display text-lg font-semibold">{title}</div><div className="text-sm text-muted">{sub}</div></div>
    </div>
  )
}

function Chips({ items, value, onPick, onRefresh }: { items: string[]; value: string; onPick: (m: string) => void; onRefresh?: () => void }) {
  return (
    <div className="no-scrollbar flex max-h-40 flex-wrap gap-2 overflow-y-auto" data-lenis-prevent>
      {items.map((m) => (
        <button key={m} onClick={() => onPick(m)} className={cx('rounded-full border px-3 py-1 font-mono text-xs transition-colors', value === m ? 'border-accent bg-accent text-accent-ink' : 'hairline text-muted hover:text-fg')}>{m}</button>
      ))}
      {onRefresh && <button onClick={onRefresh} className="inline-flex items-center gap-1 px-2 text-xs text-muted hover:text-fg"><RefreshCw size={12} /></button>}
    </div>
  )
}

function Code({ children }: { children: ReactNode }) {
  return <pre className="overflow-x-auto rounded-2xl bg-fg px-4 py-3 font-mono text-xs text-bg">$ {children}</pre>
}

function Input({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false}
        className="mt-2 w-full rounded-2xl border hairline bg-bg px-4 py-3 font-mono text-sm outline-none transition-colors placeholder:text-muted/60 focus:border-accent" />
    </label>
  )
}
