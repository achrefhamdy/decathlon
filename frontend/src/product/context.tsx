import { createContext, useContext } from 'react'
import type { Era, PageSpec, Product, Profile } from '../lib/types'
import { useCart, useUI } from '../lib/store'
import { img } from '../lib/format'
import { translate } from '../lib/i18n'

export interface Selection { model: number; size: string | null; qty: number }

export interface ProductCtx {
  product: Product
  profile: Profile
  spec: PageSpec
  era: Era
  sel: Selection
  setSel: (patch: Partial<Selection>) => void
}

export const Ctx = createContext<ProductCtx | null>(null)
export function useProduct(): ProductCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useProduct outside provider')
  return c
}

export function useAddToCart() {
  const { product, sel, spec } = useProduct()
  const add = useCart((s) => s.add)
  const toast = useUI((s) => s.toast)
  const fly = useUI((s) => s.fly)
  return (from?: HTMLElement | null) => {
    const m = product.models[sel.model]
    const size = sel.size ?? m.sizes.find((s) => s.available)?.label ?? m.sizes[0]?.label ?? 'U'
    const p = m.sizes.find((s) => s.label === size)?.price ?? product.price.min ?? 0
    add({ productId: product.id, title: product.title, size, color: m.colorLabel, colorHex: m.colorHex, qty: sel.qty, pack: product.price.itemQuantity ?? undefined, price: p, currency: product.price.currency, image: m.images[0] })
    const stage = document.querySelector<HTMLElement>('[data-stage-img]')
    const origin = stage && stage.getBoundingClientRect().bottom > 0 ? stage : from
    if (origin && m.images[0]) fly(img(m.images[0], 300)!, origin.getBoundingClientRect())
    toast(`${translate(spec.lang, 'p.added')} · ${m.colorLabel} · ${size}${sel.qty > 1 ? ` × ${sel.qty}` : ''}`)
  }
}

/** Photos of the selected colour, or of every colour when that one has none. */
export function useImages(): string[] {
  const { product, sel } = useProduct()
  const m = product.models[sel.model]
  return m?.images.length ? m.images : product.models.flatMap((x) => x.images)
}

/** Tiny inline FR/EN helper for era-specific copy. */
export const pick = (lang: string, fr: string, en: string) => (lang === 'fr' ? fr : en)
