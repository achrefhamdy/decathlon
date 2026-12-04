import { useEffect } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useSettings, useReducedMotion } from './store'

gsap.registerPlugin(ScrollTrigger)
export { gsap, ScrollTrigger }

let lenis: Lenis | null = null

/** Lenis smooth scroll wired into GSAP's ticker so ScrollTrigger stays in sync. */
export function useSmoothScroll() {
  const enabled = useSettings((s) => s.smoothScroll)
  const reduced = useReducedMotion()
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced)
    if (!enabled || reduced) return
    lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), wheelMultiplier: 0.95 })
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis?.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis?.destroy()
      lenis = null
    }
  }, [enabled, reduced])
}

export function scrollToEl(target: string | HTMLElement, offset = -90) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.4 })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' })
}

export function scrollTop(immediate = true) {
  if (lenis) lenis.scrollTo(0, { immediate })
  else window.scrollTo(0, 0)
}

/** Apply dark/light/system + language to <html>. */
export function useThemeSync() {
  const mode = useSettings((s) => s.themeMode)
  const lang = useSettings((s) => s.lang)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
}

export function useIsDark(): boolean {
  const mode = useSettings((s) => s.themeMode)
  if (mode !== 'system') return mode === 'dark'
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
}
