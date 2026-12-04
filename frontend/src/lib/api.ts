import { clientId, useAuth } from './store'
import type { AgentEvent, AIConfig, Lang, PageSpec, Persona, Product, ProductSummary, Profile, User } from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('X-Client-Id', clientId())
  const token = useAuth.getState().token
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const res = await fetch(`/api${path}`, { ...init, headers })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const body = await res.json()
      msg = typeof body.detail === 'string' ? body.detail : Array.isArray(body.detail) ? body.detail[0]?.msg : msg
    } catch { /* not json */ }
    if (res.status === 401 && token) useAuth.getState().logout()
    throw new ApiError(res.status, msg || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export interface ImportItem { label?: string; url?: string; data?: string }
export interface ImportBody { items: ImportItem[]; source?: 'decathlon' | 'upload'; page?: string | null }
export interface ClipFacts {
  title: string; description?: string; price?: number | null; currency?: string; brand?: string; color?: string
  rating?: number | null; ratingCount?: number | null; sku?: string; page?: string | null
}

async function ndjson(path: string, body: unknown, onEvent: (e: AgentEvent) => void, signal?: AbortSignal) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Client-Id': clientId() }
  const token = useAuth.getState().token
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`/api${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal })
  if (!res.ok || !res.body) {
    let msg = res.statusText
    try { const d = (await res.json()).detail; msg = typeof d === 'string' ? d : Array.isArray(d) ? d[0]?.msg : msg } catch { /* not json */ }
    throw new ApiError(res.status, msg)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (line) onEvent(JSON.parse(line))
    }
  }
}

const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) })

export const api = {
  products: () => request<ProductSummary[]>('/products'),
  product: (id: string) => request<{ product: Product; profile: Profile }>(`/products/${id}`),
  raw: (id: string) => request<unknown>(`/products/${id}/raw`),
  spec: (id: string, body: { persona: Persona; lang: Lang; ai: AIConfig; force?: boolean }) =>
    post<{ spec: PageSpec; cached: boolean }>(`/products/${id}/spec`, body),
  upload: (json: string) => request<ProductSummary>('/products', { method: 'POST', body: json }),
  generate: (prompt: string, lang: Lang, ai: AIConfig) =>
    post<ProductSummary & { ai: { model: string; ms: number } }>('/products/generate', { prompt, lang, ai }),
  remove: (id: string) => request<{ ok: boolean }>(`/products/${id}`, { method: 'DELETE' }),
  clearCache: () => request<{ deleted: number }>('/cache/specs', { method: 'DELETE' }),

  /** Image agent: streams NDJSON events (understand → plan → search/generate → image… → done). */
  mediaAgent: (id: string, body: unknown, onEvent: (e: AgentEvent) => void, signal?: AbortSignal) =>
    ndjson(`/products/${id}/media`, body, onEvent, signal),
  /** Same event stream for photos the user's browser clipped / dropped (Decathlon page, local files). */
  mediaImport: (id: string, body: ImportBody, onEvent: (e: AgentEvent) => void, signal?: AbortSignal) =>
    ndjson(`/products/${id}/media/import`, body, onEvent, signal),
  clip: (body: ClipFacts & { lang: Lang; ai: AIConfig }) =>
    post<ProductSummary & { ai: { model: string; ms: number } }>('/products/clip', body),

  aiDefaults: () =>
    request<Record<'ollama' | 'glm' | 'openai', { baseUrl: string; model: string; serverKey?: boolean; imageModel?: string }> & { brave: { serverKey: boolean } }>('/ai/defaults'),
  ollamaModels: (baseUrl?: string) =>
    request<{ models: string[] }>(`/ai/ollama-models${baseUrl ? `?baseUrl=${encodeURIComponent(baseUrl)}` : ''}`),
  aiModels: (ai: AIConfig) => post<{ models: string[] }>('/ai/models', ai),
  aiTest: (ai: AIConfig) => post<{ provider: string; model: string; ms: number; reply: unknown }>('/ai/test', ai),

  register: (email: string, password: string, name: string) =>
    post<{ token: string; user: User; claimed: number }>('/auth/register', { email, password, name }),
  login: (email: string, password: string) =>
    post<{ token: string; user: User; claimed: number }>('/auth/login', { email, password }),
  saveSettings: (settings: Record<string, unknown>) =>
    request<{ ok: boolean }>('/me/settings', { method: 'PUT', body: JSON.stringify(settings) }),
}
