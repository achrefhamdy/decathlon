export type Archetype = 'expedition' | 'sprint' | 'balanced'
export type Persona = 'auto' | 'beginner' | 'expert' | 'gift'
export type Lang = 'fr' | 'en'
export type Provider = 'none' | 'ollama' | 'glm' | 'openai'

export interface Theme {
  accent: string
  accent2: string
  mood: 'terrain' | 'electric' | 'flow'
  motion: 'cinematic' | 'snappy' | 'smooth'
  density: 'airy' | 'compact' | 'regular'
  hero: 'immersive' | 'punch' | 'split'
}

export interface Size { label: string; order: number; available: boolean; price: number | null; previousPrice: number | null }
export interface ImageMeta { label: string; credit?: { source: string; license: string; page?: string } | null }
export interface Model {
  id: string; label: string; colorLabel: string; colorHex: string; images: string[]; imageMeta?: ImageMeta[]
  composition: { material: string; pct: number }[]; compositionText: string
  url: string | null; available: boolean; sizes: Size[]
}

export interface Product {
  id: string; source: 'seed' | 'upload' | 'generated' | 'clip'; generated: boolean; mine: boolean; mediaSource?: string | null; clipPage?: string | null; era?: string | null
  title: string; brand: string; brandLogo?: string; nature: string; group1: string; group2: string; parentNature: string
  catchline: string; designedFor: string; description: string[]
  price: { min: number | null; max: number | null; previous: number | null; discountRate: number | null; discountEnd: string | null; currency: string; itemQuantity: number | null; perUnit: number | null }
  rating: { value: number | null; count: number } | null
  models: Model[]; availableOnline: boolean
  benefits: { label: string; value: string }[]
  functionalities: { title: string; value: string }[]
  sizeChart: { size: string; min: number; max: number }[]
  guarantee: { years: number | null; text: string }
  care: { symbols: string[]; maintenance: string; storage: string }
  labTests: string; usageRestriction: string; notice: string | null
  climate: Record<string, number> | null
  sports: string[]; activities: string[]; weight: string; genders: string[]
}

export interface Profile {
  archetype: Archetype; priceTier: 'impulse' | 'considered' | 'investment'; price: number
  technicality: number; socialProof: number; reviewCount: number; rating: number
  category: 'apparel' | 'gear'; colors: number; sizes: number; multipack: boolean; eco: boolean
  sportsCount: number; discount: number | null; theme: Theme
}

export type SectionType =
  | 'story' | 'viewer3d' | 'specs' | 'sizeAdvisor' | 'benefits' | 'reviews' | 'lookbook' | 'guarantee'
  | 'labTests' | 'care' | 'eco' | 'sports' | 'composition' | 'usage' | 'manual'

export type Era = '2006' | '2016' | '2026' | '2036' | '2046'
export const ERAS: Era[] = ['2006', '2016', '2026', '2036', '2046']

export interface PageSpec {
  archetype: Archetype; era?: Era; persona: Persona; lang: Lang
  tone: 'expert' | 'punchy' | 'friendly' | 'warm'
  theme: Theme
  hero: { variant: Theme['hero']; eyebrow: string; headline: string; subline: string }
  sections: { type: SectionType; title: string; intro: string }[]
  cta: { label: string; sticky: boolean; multipack: boolean }
  reasons: string[]; aiReasons?: string[]
  engine: string; ai?: { provider: string; model: string; ms: number }; aiError?: string
}

export interface ProductSummary {
  id: string; source: Product['source']; generated: boolean; mine: boolean
  title: string; brand: string; nature: string; price: Product['price']; rating: Product['rating']
  image: string | null; colorHex: string | null; colors: string[]
  archetype: Archetype; era?: Era; theme: Theme; priceTier: Profile['priceTier']; technicality: number
}

export type AgentEvent =
  | { type: 'step'; key: 'understand' | 'search' | 'generate' | 'download'; detail: string; t: number }
  | { type: 'plan'; subject: string; query: string; color: string; by: string; source: string; shots: { label: string; view: string; part: string | null }[]; t: number }
  | { type: 'image'; index: number; label: string; url: string; credit: { source: string; license: string; page?: string }; t: number }
  | { type: 'skip'; index: number; label: string; reason: string; t: number }
  | { type: 'error'; message: string; t: number }
  | { type: 'attached'; count: number; t: number }
  | { type: 'done'; ok: boolean; count: number; t: number }

export interface AIConfig { provider: Provider; baseUrl?: string; model?: string; apiKey?: string; temperature?: number }
export interface User { id: string; email: string; name: string; settings: Record<string, unknown> }
