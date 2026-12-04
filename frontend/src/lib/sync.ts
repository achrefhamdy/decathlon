import { useEffect } from 'react'
import { api } from './api'
import { useAuth, useSettings, type Settings as S } from './store'

/** Persist preferences to the account (debounced) when signed in. API keys stay on the device. */
export function useSettingsSync() {
  const token = useAuth((s) => s.token)
  useEffect(() => {
    if (!token) return
    let timer: ReturnType<typeof setTimeout>
    const unsub = useSettings.subscribe((st: S) => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const { themeMode, lang, motion, quality, cursor, grain, smoothScroll, defaultPersona, provider, autoAI, temperature } = st
        api.saveSettings({ themeMode, lang, motion, quality, cursor, grain, smoothScroll, defaultPersona, provider, autoAI, temperature }).catch(() => {})
      }, 800)
    })
    return () => { clearTimeout(timer); unsub() }
  }, [token])
}
