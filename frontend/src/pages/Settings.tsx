import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { Camera, Brain, Database, Globe, Keyboard, Laptop, LogOut, Moon, Palette, Sun, User } from 'lucide-react'
import { useAuth, useSettings, useUI } from '../lib/store'
import { useT } from '../lib/i18n'
import { api } from '../lib/api'
import { Button, Reveal, Segmented, Toggle } from '../components/ui'
import { SourcePicker } from '../components/ImageAgent'
import { cx } from '../lib/format'
import { scrollToEl } from '../lib/motion'
import { AISettings } from '../components/AISettings'

const NAV = [
  { id: 'appearance', icon: Palette, key: 'set.appearance' },
  { id: 'language', icon: Globe, key: 'set.language' },
  { id: 'ai', icon: Brain, key: 'set.ai' },
  { id: 'images', icon: Camera, key: 'set.images' },
  { id: 'account', icon: User, key: 'set.account' },
  { id: 'data', icon: Database, key: 'set.data' },
  { id: 'shortcuts', icon: Keyboard, key: 'set.shortcuts' },
] as const

export default function Settings() {
  const { t } = useT()
  const s = useSettings()
  const loc = useLocation()
  const [active, setActive] = useState('appearance')

  useEffect(() => {
    if (loc.hash) setTimeout(() => scrollToEl(loc.hash, -110), 300)
  }, [loc.hash])

  useEffect(() => {
    const obs = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-40% 0px -55% 0px' })
    NAV.forEach((n) => { const el = document.getElementById(n.id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [])

  return (
    <div className="mx-auto max-w-6xl px-6 pb-32 pt-32 md:pt-40">
      <Reveal><p className="eyebrow mb-4">{t('set.k')}</p></Reveal>
      <Reveal delay={0.05}><h1 className="font-display text-4xl font-semibold tracking-tight md:text-7xl">{t('set.t')}</h1></Reveal>
      <Reveal delay={0.1}><p className="mt-4 max-w-xl text-muted">{t('set.s')}</p></Reveal>

      <div className="mt-14 grid gap-12 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <ul className="sticky top-28 space-y-1">
            {NAV.map((n) => (
              <li key={n.id}>
                <button onClick={() => scrollToEl(`#${n.id}`, -110)} className={cx('relative flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors', active === n.id ? 'text-fg' : 'text-muted hover:text-fg')}>
                  {active === n.id && <motion.span layoutId="set-nav" className="absolute inset-0 -z-10 rounded-full bg-card ring-1 ring-line" />}
                  <n.icon size={16} /> {t(n.key)}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-16">
          <Block id="appearance" title={t('set.appearance')}>
            <Label>{t('set.theme')}</Label>
            <div className="grid grid-cols-3 gap-3">
              {([['system', Laptop], ['light', Sun], ['dark', Moon]] as const).map(([m, Icon]) => (
                <button key={m} onClick={() => s.set({ themeMode: m })}
                  className={cx('group overflow-hidden rounded-3xl border-2 text-left transition-all', s.themeMode === m ? 'border-accent' : 'hairline hover:border-fg/20')}>
                  <ThemePreview mode={m} />
                  <div className="flex items-center gap-2 px-4 py-3 text-sm font-semibold"><Icon size={15} /> {t(`set.${m}`)}</div>
                </button>
              ))}
            </div>
            <Label className="mt-8">{t('set.motion')}</Label>
            <Segmented layoutId="motion" value={s.motion} onChange={(v) => s.set({ motion: v })}
              options={[{ value: 'auto', label: t('set.motionAuto') }, { value: 'full', label: t('set.motionFull') }, { value: 'reduced', label: t('set.motionReduced') }]} />
            <Label className="mt-8">{t('set.quality')}</Label>
            <Segmented layoutId="quality" value={s.quality} onChange={(v) => s.set({ quality: v })}
              options={[{ value: 'high', label: t('set.qHigh') }, { value: 'low', label: t('set.qLow') }, { value: 'off', label: t('set.qOff') }]} />
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              <Toggle checked={s.cursor} onChange={(v) => s.set({ cursor: v })} label={t('set.cursor')} />
              <Toggle checked={s.grain} onChange={(v) => s.set({ grain: v })} label={t('set.grain')} />
              <Toggle checked={s.smoothScroll} onChange={(v) => s.set({ smoothScroll: v })} label={t('set.smooth')} />
            </div>
          </Block>

          <Block id="language" title={t('set.language')}>
            <div className="grid grid-cols-2 gap-3">
              {([['fr', 'Français', 'Bonjour, sportif·ve'], ['en', 'English', 'Hello, athlete']] as const).map(([l, name, hi]) => (
                <button key={l} onClick={() => s.set({ lang: l })} className={cx('rounded-3xl border-2 p-6 text-left transition-all', s.lang === l ? 'border-accent bg-card' : 'hairline hover:border-fg/20')}>
                  <div className="font-mono text-xs text-muted">{l.toUpperCase()}</div>
                  <div className="mt-2 font-display text-2xl font-semibold">{name}</div>
                  <div className="mt-1 text-sm text-muted">{hi}</div>
                </button>
              ))}
            </div>
          </Block>

          <Block id="ai" title={t('set.ai')} sub={t('set.aiS')}>
            <AISettings />
          </Block>

          <Block id="images" title={t('set.images')} sub={t('set.imagesS')}>
            <ImagesBlock />
          </Block>

          <Block id="account" title={t('set.account')}>
            <AccountBlock />
          </Block>

          <Block id="data" title={t('set.data')}>
            <DataBlock />
          </Block>

          <Block id="shortcuts" title={t('set.shortcuts')}>
            <ul className="divide-y divide-line overflow-hidden rounded-3xl border hairline">
              {[['⌘ / Ctrl + K', t('set.kPalette')], ['⇧ D', t('set.kTheme')], ['⇧ L', t('set.kLang')]].map(([k, l]) => (
                <li key={k} className="flex items-center justify-between bg-card px-5 py-4 text-sm"><span>{l}</span><kbd className="rounded-lg border hairline px-2.5 py-1 font-mono text-xs">{k}</kbd></li>
              ))}
            </ul>
          </Block>
        </div>
      </div>
    </div>
  )
}

function Block({ id, title, sub, children }: { id: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      {sub && <p className="mt-2 max-w-2xl text-sm text-muted">{sub}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('eyebrow mb-3', className)}>{children}</div>
}

function ThemePreview({ mode }: { mode: 'system' | 'light' | 'dark' }) {
  const pane = (dark: boolean) => (
    <div className={cx('flex-1 p-3', dark ? 'bg-[#07080a]' : 'bg-[#f3f1ea]')}>
      <div className={cx('h-2 w-10 rounded-full', dark ? 'bg-white/20' : 'bg-black/15')} />
      <div className={cx('mt-2 h-2 w-16 rounded-full', dark ? 'bg-white/10' : 'bg-black/10')} />
      <div className={cx('mt-4 h-6 w-6 rounded-full', dark ? 'bg-[#c6ff3d]' : 'bg-[#4f5bff]')} />
    </div>
  )
  return <div className="flex h-24">{mode === 'system' ? <>{pane(false)}{pane(true)}</> : pane(mode === 'dark')}</div>
}

function ImagesBlock() {
  const { t } = useT()
  const s = useSettings()
  const [defaults, setDefaults] = useState<Awaited<ReturnType<typeof api.aiDefaults>> | null>(null)
  useEffect(() => { api.aiDefaults().then(setDefaults).catch(() => {}) }, [])
  return (
    <div className="space-y-4">
      <SourcePicker value={s.imageSource} onChange={(v) => s.set({ imageSource: v })} />
      <div className="space-y-4 rounded-3xl border hairline bg-card p-6">
        {(s.imageSource === 'glm' || s.imageSource === 'auto') && (
          <div>
            <Field label={t('set.glmImgModel')} value={s.glmImageModel} placeholder={defaults?.glm.imageModel || 'cogview-4-250304'}
              onChange={(v) => s.set({ glmImageModel: v })} list={['cogview-4-250304', 'glm-image', 'cogview-3-flash']} listId="glm-img" />
            <p className="mt-2 text-xs text-muted">{t('set.glmReuse')}</p>
          </div>
        )}
        {(s.imageSource === 'brave' || s.imageSource === 'auto') && (
          <div>
            <Field label={t('set.braveKey')} type="password" value={s.braveKey} placeholder="BSA…" onChange={(v) => s.set({ braveKey: v })} />
            {defaults?.brave.serverKey && <p className="mt-2 text-xs text-muted">{t('set.serverKey')}</p>}
          </div>
        )}
        <div>
          <div className="flex justify-between"><span className="eyebrow">{t('set.imgCount')}</span><span className="font-mono text-xs">{s.imageCount}</span></div>
          <input type="range" min={3} max={12} value={s.imageCount} onChange={(e) => s.set({ imageCount: +e.target.value })} className="mt-2 w-full" />
        </div>
      </div>
      <Toggle checked={s.autoImages} onChange={(v) => s.set({ autoImages: v })} label={t('set.autoImages')} />
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', list, listId }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; list?: string[]; listId?: string }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} list={list ? listId : undefined} autoComplete="off" spellCheck={false}
        className="mt-2 w-full rounded-2xl border hairline bg-bg px-4 py-3 font-mono text-sm outline-none transition-colors placeholder:text-muted/60 focus:border-accent" />
      {list && <datalist id={listId}>{list.map((o) => <option key={o} value={o} />)}</datalist>}
    </label>
  )
}

function AccountBlock() {
  const { t } = useT()
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  if (!user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border hairline bg-card p-6">
        <p className="max-w-md text-sm text-muted">{t('set.guest')}</p>
        <Link to="/auth?next=/settings"><Button variant="solid">{t('nav.signin')}</Button></Link>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-5 rounded-3xl border hairline bg-card p-6">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent font-display text-xl font-semibold text-accent-ink">{user.name.slice(0, 1).toUpperCase()}</span>
      <div className="flex-1">
        <div className="font-display text-lg font-semibold">{user.name}</div>
        <div className="text-sm text-muted">{user.email}</div>
      </div>
      <Button variant="outline" onClick={logout}><LogOut size={15} /> {t('nav.signout')}</Button>
    </div>
  )
}

function DataBlock() {
  const { t } = useT()
  const reset = useSettings((s) => s.reset)
  const toast = useUI((s) => s.toast)
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={async () => { const r = await api.clearCache(); toast(t('set.cleared', { n: r.deleted })) }}>{t('set.clearCache')}</Button>
      <Button variant="outline" onClick={() => { reset(); toast(t('set.saved')) }}>{t('set.reset')}</Button>
    </div>
  )
}

