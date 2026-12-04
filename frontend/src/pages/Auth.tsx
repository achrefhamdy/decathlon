import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth, useSettings, useUI } from '../lib/store'
import { useT } from '../lib/i18n'
import { Button } from '../components/ui'
import { ChameleonCanvas } from '../three/ChameleonOrb'

export default function Auth() {
  const { t } = useT()
  const [params] = useSearchParams()
  const next = params.get('next') || '/gallery'
  const nav = useNavigate()
  const setSession = useAuth((s) => s.setSession)
  const setSettings = useSettings((s) => s.set)
  const toast = useUI((s) => s.toast)
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const r = mode === 'in' ? await api.login(email, password) : await api.register(email, password, name)
      setSession(r.token, r.user)
      if (r.user.settings && Object.keys(r.user.settings).length) setSettings(r.user.settings as never)
      toast(t('auth.welcome', { name: r.user.name }))
      if (r.claimed) toast(t('auth.claimed', { n: r.claimed }))
      nav(next.startsWith('/') ? next : '/gallery')
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-fg text-bg lg:block">
        <ChameleonCanvas className="absolute inset-0" colors={['#C6FF3D', '#4FD1C5', '#6B74FF']} distort={0.4} />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="max-w-sm font-display text-3xl font-semibold leading-tight">{t('auth.side')}</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-32">
        <form onSubmit={submit} className="w-full max-w-sm">
          <AnimatePresence mode="wait">
            <motion.h1 key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="font-display text-4xl font-semibold tracking-tight">
              {mode === 'in' ? t('auth.in') : t('auth.up')}
            </motion.h1>
          </AnimatePresence>
          <div className="mt-10 space-y-4">
            <AnimatePresence>
              {mode === 'up' && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <Input label={t('auth.name')} value={name} onChange={setName} autoComplete="name" />
                </motion.div>
              )}
            </AnimatePresence>
            <Input label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="email" required />
            <Input label={t('auth.password')} type="password" value={password} onChange={setPassword} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} />
          </div>
          {err && <p className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{err}</p>}
          <Button variant="accent" className="mt-8 w-full py-4" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null} {mode === 'in' ? t('auth.in') : t('auth.up')} <ArrowRight size={16} />
          </Button>
          <button type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr('') }} className="mt-6 block w-full text-center text-sm text-muted hover:text-fg">
            {mode === 'in' ? t('auth.switchUp') : t('auth.switchIn')}
          </button>
          <Link to="/gallery" className="mt-3 block text-center text-sm font-semibold underline underline-offset-4">{t('auth.guest')}</Link>
        </form>
      </div>
    </div>
  )
}

function Input({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} {...rest}
        className="mt-2 w-full rounded-2xl border hairline bg-card px-4 py-3.5 outline-none transition-colors focus:border-accent" />
    </label>
  )
}
