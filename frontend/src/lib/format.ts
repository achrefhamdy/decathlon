import type { Lang } from './types'

export function price(value: number | null | undefined, lang: Lang, currency = 'EUR'): string {
  if (value == null) return '—'
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: value % 1 ? 2 : 0,
  }).format(value)
}

export function num(value: number, lang: Lang, digits = 0): string {
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: digits }).format(value)
}

/** Decathlon CDN resizes on the fly: ?f=WxH&format=auto (and sends CORS headers). */
export function img(url: string | null | undefined, size = 800): string | undefined {
  if (!url) return undefined
  if (!url.includes('mediadecathlon.com')) return url
  return `${url.split('?')[0]}?format=auto&quality=80&f=${size}x${size}`
}

export function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  return d >= 0 ? d : null
}

/** Pick readable text colour for a background. */
export function inkFor(hex: string): string {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const lum = 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2
  return lum > 0.35 ? '#07080A' : '#FFFFFF'
}

/** Pull "key numbers" (value + unit) out of free text: "SRAM Apex 12 vitesses" → "12 vitesses". */
export function keyNumber(text: string): string | null {
  const m = text.match(/(\d+(?:[.,]\d+)?\s?(?:x\s?\d+\s?C?|kg|g|mm|cm|m|vitesses|speeds|L|l|W|%|ans|years|T))\b/i)
  return m ? m[1].replace(/\s+/g, ' ') : null
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
