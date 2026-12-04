import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AIConfig, Era, Lang, Persona, Provider, User } from './types'

export type ThemeMode = 'system' | 'dark' | 'light'
export type MotionPref = 'auto' | 'full' | 'reduced'
export type Quality = 'high' | 'low' | 'off'
export type ImageSource = 'auto' | 'glm' | 'brave' | 'openverse'

interface ProviderCfg { baseUrl: string; model: string; apiKey: string; preset?: string }

export interface Settings {
  themeMode: ThemeMode
  lang: Lang
  motion: MotionPref
  quality: Quality
  cursor: boolean
  grain: boolean
  smoothScroll: boolean
  defaultPersona: Persona
  provider: Provider
  autoAI: boolean
  temperature: number
  providers: { ollama: ProviderCfg; glm: ProviderCfg; openai: ProviderCfg }
  imageSource: ImageSource
  imageCount: number
  autoImages: boolean
  braveKey: string
  glmImageModel: string
  set: (patch: Partial<Omit<Settings, 'set' | 'setProvider' | 'reset'>>) => void
  setProvider: (p: 'ollama' | 'glm' | 'openai', patch: Partial<ProviderCfg>) => void
  reset: () => void
}

const DEFAULTS = {
  themeMode: 'system' as ThemeMode,
  lang: (navigator.language?.startsWith('fr') ? 'fr' : 'en') as Lang,
  motion: 'auto' as MotionPref,
  quality: 'high' as Quality,
  cursor: true,
  grain: true,
  smoothScroll: true,
  defaultPersona: 'auto' as Persona,
  provider: 'none' as Provider,
  autoAI: true,
  temperature: 0.5,
  imageSource: 'auto' as ImageSource,
  imageCount: 6,
  autoImages: true,
  braveKey: '',
  glmImageModel: '',
  providers: {
    ollama: { baseUrl: '', model: '', apiKey: '' },
    glm: { baseUrl: '', model: '', apiKey: '' },
    openai: { baseUrl: '', model: '', apiKey: '' },
  },
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      setProvider: (p, patch) => set((s) => ({ providers: { ...s.providers, [p]: { ...s.providers[p], ...patch } } })),
      reset: () => set(DEFAULTS),
    }),
    {
      name: 'cameleon.settings', version: 2,
      // v2: GLM / Ollama are configured on the server only — wipe any key or URL an older build stored in the browser
      migrate: (old) => {
        const o = (old ?? {}) as Partial<Settings>
        const pr = o.providers ?? DEFAULTS.providers
        return { ...o, providers: { ...pr, ollama: { ...pr.ollama, baseUrl: '', apiKey: '' }, glm: { ...pr.glm, apiKey: '' } } } as Settings
      },
    },
  ),
)

/** The AI config to send to the backend (blank fields → server defaults from .env). */
export function activeAI(s: Settings = useSettings.getState()): AIConfig {
  if (s.provider === 'none') return { provider: 'none' }
  const c = s.providers[s.provider]
  return {
    provider: s.provider,
    baseUrl: c.baseUrl || undefined,
    model: c.model || undefined,
    apiKey: s.provider === 'openai' ? c.apiKey || undefined : undefined,   // GLM / Ollama keys live on the server only
    temperature: s.temperature,
  }
}

/** Image-agent config sent to /products/{id}/media (the GLM key stays on the server). */
export function imageConfig(s: Settings = useSettings.getState()) {
  return {
    source: s.imageSource,
    count: s.imageCount,
    glmBaseUrl: s.providers.glm.baseUrl || undefined,
    glmModel: s.glmImageModel || undefined,
    braveKey: s.braveKey || undefined,
  }
}

export function useReducedMotion(): boolean {
  const motion = useSettings((s) => s.motion)
  if (motion === 'reduced') return true
  if (motion === 'full') return false
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

// ---------------------------------------------------------------- auth
interface AuthState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User) => void
  logout: () => void
}
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: 'cameleon.auth' },
  ),
)

export function clientId(): string {
  let id = localStorage.getItem('cameleon.cid')
  if (!id) {
    id = uuid()
    localStorage.setItem('cameleon.cid', id)
  }
  return id
}

/** UUID v4. crypto.randomUUID only exists on HTTPS / localhost; getRandomValues works on plain HTTP too. */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// ---------------------------------------------------------------- cart (demo)
export interface CartItem { key: string; productId: string; title: string; size: string; color: string; colorHex?: string; qty: number; pack?: number; price: number; currency?: string; image?: string }
interface CartState {
  items: CartItem[]
  add: (i: Omit<CartItem, 'key'>) => void
  setQty: (key: string, qty: number) => void
  remove: (key: string) => void
  clear: () => void
}
/** Visitor's chosen museum room per product (the time machine); falls back to the page spec's era. */
export const useEras = create<{ byId: Record<string, Era>; set: (id: string, era: Era) => void }>()(
  persist((set) => ({ byId: {}, set: (id, era) => set((s) => ({ byId: { ...s.byId, [id]: era } })) }), { name: 'cameleon.eras' }),
)

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (i) => set((s) => {
        const key = `${i.productId}|${i.color}|${i.size}`
        const found = s.items.find((x) => x.key === key)
        return { items: found ? s.items.map((x) => (x.key === key ? { ...x, qty: x.qty + i.qty } : x)) : [...s.items, { ...i, key }] }
      }),
      setQty: (key, qty) => set((s) => ({ items: s.items.map((x) => (x.key === key ? { ...x, qty: Math.max(1, Math.min(99, qty)) } : x)) })),
      remove: (key) => set((s) => ({ items: s.items.filter((x) => x.key !== key) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'cameleon.cart', version: 2, migrate: () => ({ items: [] }) },
  ),
)
export const cartCount = (items: CartItem[]) => items.reduce((a, i) => a + i.qty, 0)
export const cartTotal = (items: CartItem[]) => items.reduce((a, i) => a + i.qty * i.price, 0)
/** Totals per currency (a TND product clipped from decathlon.tn can sit next to EUR ones). */
export const cartTotals = (items: CartItem[]) => {
  const m = new Map<string, number>()
  for (const i of items) m.set(i.currency ?? 'EUR', (m.get(i.currency ?? 'EUR') ?? 0) + i.qty * i.price)
  return [...m.entries()]
}

// ---------------------------------------------------------------- toasts & UI
export interface Toast { id: number; text: string; tone?: 'ok' | 'error' | 'ai' }
export interface Flight { id: number; src: string; from: { x: number; y: number; w: number; h: number } }
interface UIState {
  toasts: Toast[]
  palette: boolean
  cartOpen: boolean
  studio: boolean
  agent: boolean
  flights: Flight[]
  setAgent: (open: boolean) => void
  setCart: (open: boolean) => void
  setStudio: (open: boolean) => void
  fly: (src: string, from: DOMRect) => void
  land: (id: number) => void
  toast: (text: string, tone?: Toast['tone']) => void
  dismiss: (id: number) => void
  setPalette: (open: boolean) => void
}
export const useUI = create<UIState>()((set) => ({
  toasts: [],
  palette: false,
  cartOpen: false,
  studio: false,
  agent: false,
  flights: [],
  setAgent: (agent) => set({ agent }),
  setCart: (cartOpen) => set({ cartOpen }),
  setStudio: (studio) => set({ studio }),
  fly: (src, r) => set((s) => ({ flights: [...s.flights, { id: Date.now() + Math.random(), src, from: { x: r.x, y: r.y, w: r.width, h: r.height } }] })),
  land: (id) => set((s) => ({ flights: s.flights.filter((f) => f.id !== id) })),
  toast: (text, tone = 'ok') => {
    const id = Date.now() + Math.random()
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setPalette: (palette) => set({ palette }),
}))
