import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Cursor, CommandPalette, Nav, Toasts } from './components/Shell'
import { CartDrawer, FlightLayer } from './components/Cart'
import { useSmoothScroll, useThemeSync, ScrollTrigger } from './lib/motion'
import { useSettings } from './lib/store'
import { useT } from './lib/i18n'
import { useSettingsSync } from './lib/sync'

const Landing = lazy(() => import('./pages/Landing'))
const Gallery = lazy(() => import('./pages/Gallery'))
const ProductPage = lazy(() => import('./product/ProductPage'))
const Settings = lazy(() => import('./pages/Settings'))
const Auth = lazy(() => import('./pages/Auth'))
const Clip = lazy(() => import('./pages/Clip'))

function Routed() {
  const loc = useLocation()
  useEffect(() => {
    // layout changes after route switch → recompute pinned sections
    const id = setTimeout(() => ScrollTrigger.refresh(), 600)
    return () => clearTimeout(id)
  }, [loc.pathname])
  return (
    <AnimatePresence mode="wait">
      <motion.main
        key={loc.pathname}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <Suspense fallback={<div className="min-h-[100svh]" />}>
          <Routes location={loc}>
            <Route path="/" element={<Landing />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/p/:id" element={<ProductPage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/clip" element={<Clip />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </motion.main>
    </AnimatePresence>
  )
}

function NotFound() {
  const { t } = useT()
  return (
    <div className="grid min-h-[100svh] place-items-center px-6 text-center">
      <div>
        <p className="font-display text-[22vw] font-semibold leading-none text-outline md:text-[12rem]">404</p>
        <p className="mt-4 text-muted">{t('notfound')}</p>
        <Link to="/" className="mt-8 inline-block font-semibold underline underline-offset-4">{t('nav.home')}</Link>
      </div>
    </div>
  )
}

export default function App() {
  useThemeSync()
  useSmoothScroll()
  useSettingsSync()
  const grain = useSettings((s) => s.grain)
  return (
    <BrowserRouter>
      <div className={grain ? 'grain' : ''}>
        <Nav />
        <Routed />
        <Toasts />
        <CommandPalette />
        <CartDrawer />
        <FlightLayer />
        <Cursor />
      </div>
    </BrowserRouter>
  )
}
