import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { Command, Moon, Search, Settings, ShoppingBag, Sun, User, X, Sparkles, LayoutGrid, Home, Languages, CircleCheck, CircleAlert } from 'lucide-react'
import { cartCount, useAuth, useCart, useSettings, useUI, useReducedMotion } from '../lib/store'
import { useT } from '../lib/i18n'
import { useIsDark } from '../lib/motion'
import { api } from '../lib/api'
import type { ProductSummary } from '../lib/types'
import { cx } from '../lib/format'

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cx('group flex items-center gap-2.5', className)} aria-label="Caméléon">
      <span className="relative grid h-8 w-8 place-items-center">
        <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,var(--brand-a),var(--brand-b),var(--brand-c),var(--brand-a))] animate-hue transition-transform duration-700 group-hover:rotate-180" />
        <span className="absolute right-[7px] top-[8px] h-2 w-2 rounded-full bg-bg" />
      </span>
      <span className="font-display text-[15px] font-semibold tracking-tight">caméléon</span>
    </Link>
  )
}

export function Nav() {
  const { t, lang } = useT()
  const set = useSettings((s) => s.set)
  const user = useAuth((s) => s.user)
  const cart = useCart((s) => cartCount(s.items))
  const setCart = useUI((s) => s.setCart)
  const setPalette = useUI((s) => s.setPalette)
  const dark = useIsDark()
  const loc = useLocation()
  const [hidden, setHidden] = useState(false)
  const last = useRef(0)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setHidden(y > 240 && y > last.current)
      last.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/gallery', label: t('nav.gallery'), icon: LayoutGrid },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ]

  return (
    <motion.header
      className="fixed inset-x-0 top-4 z-50 flex justify-center px-4"
      animate={{ y: hidden ? -100 : 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 32 }}
    >
      <nav className="glass flex w-full max-w-5xl items-center gap-2 rounded-full py-2 pl-5 pr-2 shadow-[var(--shadow)]">
        <Logo />
        <div className="mx-auto hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className="relative rounded-full px-4 py-2 text-sm font-medium text-muted transition-colors hover:text-fg aria-[current=page]:text-fg">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-card ring-1 ring-line" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                  {l.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button onClick={() => setPalette(true)} className="hidden items-center gap-2 rounded-full border hairline px-3 py-2 text-xs text-muted transition-colors hover:text-fg lg:flex" aria-label={t('nav.search')}>
            <Search size={14} /> {t('nav.search')} <kbd className="rounded bg-card px-1.5 font-mono text-[10px]">⌘K</kbd>
          </button>
          <IconBtn label={lang === 'fr' ? 'English' : 'Français'} onClick={() => set({ lang: lang === 'fr' ? 'en' : 'fr' })}>
            <span className="font-mono text-[11px] font-semibold">{lang.toUpperCase()}</span>
          </IconBtn>
          <IconBtn label={t('cmd.theme')} onClick={() => set({ themeMode: dark ? 'light' : 'dark' })}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={dark ? 'm' : 's'} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.25 }}>
                {dark ? <Moon size={16} /> : <Sun size={16} />}
              </motion.span>
            </AnimatePresence>
          </IconBtn>
          <IconBtn id="cart-btn" label={t('nav.cart')} onClick={() => setCart(true)} bump={cart}>
            <ShoppingBag size={16} />
            {cart > 0 && (
              <motion.span key={cart} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">
                {cart}
              </motion.span>
            )}
          </IconBtn>
          <Link
            to={user ? '/settings#account' : `/auth?next=${encodeURIComponent(loc.pathname)}`}
            className="ml-1 flex h-10 items-center gap-2 rounded-full bg-fg pl-1 pr-4 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-bg/15">
              {user ? <span className="font-display text-xs">{user.name.slice(0, 1).toUpperCase()}</span> : <User size={15} />}
            </span>
            <span className="hidden sm:inline">{user ? user.name : t('nav.signin')}</span>
          </Link>
        </div>
      </nav>
    </motion.header>
  )
}

function IconBtn({ children, label, onClick, id, bump }: { children: React.ReactNode; label: string; onClick: () => void; id?: string; bump?: number }) {
  return (
    <motion.button id={id} key={bump} initial={bump ? { scale: 1.35, rotate: -12 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }} onClick={onClick} aria-label={label} title={label} className="relative grid h-10 w-10 place-items-center rounded-full text-fg transition-colors hover:bg-card">
      {children}
    </motion.button>
  )
}

/** Dot + lagging ring. Ring swells over interactive elements; blends with anything beneath. */
export function Cursor() {
  const enabled = useSettings((s) => s.cursor)
  const reduced = useReducedMotion()
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const rx = useSpring(x, { stiffness: 260, damping: 26, mass: 0.6 })
  const ry = useSpring(y, { stiffness: 260, damping: 26, mass: 0.6 })
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const fine = typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches
  const on = enabled && fine && !reduced

  useEffect(() => {
    document.documentElement.classList.toggle('has-cursor', on)
    if (!on) return
    const move = (e: PointerEvent) => {
      x.set(e.clientX)
      y.set(e.clientY)
      const el = e.target as HTMLElement
      setHover(!!el.closest('a,button,[role="button"],input,select,textarea,label,[data-cursor]'))
    }
    const d = () => setDown(true)
    const u = () => setDown(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', d)
    window.addEventListener('pointerup', u)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', d)
      window.removeEventListener('pointerup', u)
    }
  }, [on, x, y])

  if (!on) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] mix-blend-difference" aria-hidden>
      <motion.div className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: x, top: y }} />
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white"
        style={{ left: rx, top: ry }}
        animate={{ width: hover ? 56 : 30, height: hover ? 56 : 30, opacity: hover ? 1 : 0.6, scale: down ? 0.8 : 1, backgroundColor: hover ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0)' }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      />
    </div>
  )
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[90] lg:bottom-6 flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            onClick={() => dismiss(t.id)}
            initial={{ y: 30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 10, opacity: 0, scale: 0.95 }}
            className="glass pointer-events-auto flex items-center gap-3 rounded-full py-3 pl-4 pr-5 text-sm font-medium shadow-[var(--shadow)]"
          >
            {t.tone === 'error' ? <CircleAlert size={16} className="text-red-400" /> : t.tone === 'ai' ? <Sparkles size={16} className="text-accent" /> : <CircleCheck size={16} className="text-accent" />}
            {t.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}

interface Cmd { id: string; label: string; hint?: string; icon: React.ReactNode; run: () => void }

export function CommandPalette() {
  const open = useUI((s) => s.palette)
  const setOpen = useUI((s) => s.setPalette)
  const { t, lang } = useT()
  const set = useSettings((s) => s.set)
  const dark = useIsDark()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const [products, setProducts] = useState<ProductSummary[]>([])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target.matches('input,textarea,select')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(!useUI.getState().palette) }
      else if (e.key === 'Escape') setOpen(false)
      else if (!typing && e.shiftKey && e.key === 'D') set({ themeMode: dark ? 'light' : 'dark' })
      else if (!typing && e.shiftKey && e.key === 'L') set({ lang: lang === 'fr' ? 'en' : 'fr' })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [setOpen, set, dark, lang])

  useEffect(() => {
    if (open) { setQ(''); setIdx(0); api.products().then(setProducts).catch(() => {}) }
  }, [open])

  const cmds: Cmd[] = useMemo(() => {
    const go = (to: string) => () => { nav(to); setOpen(false) }
    return [
      { id: 'home', label: t('nav.home'), icon: <Home size={16} />, run: go('/') },
      { id: 'gallery', label: t('nav.gallery'), icon: <LayoutGrid size={16} />, run: go('/gallery') },
      { id: 'settings', label: t('nav.settings'), icon: <Settings size={16} />, run: go('/settings') },
      { id: 'gen', label: t('gal.generate'), icon: <Sparkles size={16} />, run: go('/gallery?new=generate') },
      { id: 'theme', label: t('cmd.theme'), hint: '⇧D', icon: dark ? <Sun size={16} /> : <Moon size={16} />, run: () => { set({ themeMode: dark ? 'light' : 'dark' }); setOpen(false) } },
      { id: 'lang', label: t('cmd.lang'), hint: '⇧L', icon: <Languages size={16} />, run: () => { set({ lang: lang === 'fr' ? 'en' : 'fr' }); setOpen(false) } },
      ...products.map((p) => ({ id: p.id, label: p.title, hint: p.archetype, icon: <span className="h-3 w-3 rounded-full" style={{ background: p.theme.accent }} />, run: go(`/p/${p.id}`) })),
    ]
  }, [t, products, dark, lang, nav, set, setOpen])

  const filtered = cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()))

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/40 px-4 pt-[14vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} data-lenis-prevent>
          <motion.div className="glass w-full max-w-xl overflow-hidden rounded-3xl shadow-[var(--shadow)]" initial={{ y: -20, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: -10, scale: 0.98 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b hairline px-5">
              <Command size={16} className="text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => { setQ(e.target.value); setIdx(0) }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, filtered.length - 1)) }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
                  if (e.key === 'Enter') filtered[idx]?.run()
                }}
                placeholder={t('nav.search')}
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
              />
              <button onClick={() => setOpen(false)} className="text-muted hover:text-fg" aria-label="Close"><X size={16} /></button>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {filtered.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">{t('cmd.none')}</li>}
              {filtered.map((c, i) => (
                <li key={c.id}>
                  <button onMouseEnter={() => setIdx(i)} onClick={c.run} className={cx('flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm', i === idx && 'bg-card ring-1 ring-line')}>
                    <span className="grid w-5 place-items-center text-muted">{c.icon}</span>
                    <span className="flex-1 truncate">{c.label}</span>
                    {c.hint && <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{c.hint}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
