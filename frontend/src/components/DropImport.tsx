import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ImagePlus, Link2, Trash2, X } from 'lucide-react'
import type { ImportItem } from '../lib/api'
import { useT } from '../lib/i18n'
import { cx } from '../lib/format'
import { Button } from './ui'

export interface DropItem extends ImportItem { key: string; preview: string }

const MAX_SIDE = 1600

/** Local files are downscaled in the browser (keeps the JSON body small); kept as-is if already small. */
async function fileToData(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) return null
  const raw = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file) })
  if (file.size < 900_000) return raw
  const img = new Image()
  img.src = raw
  await img.decode()
  const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * k)
  c.height = Math.round(img.naturalHeight * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.88)
}

const isImgUrl = (u: string) => /^https?:\/\//i.test(u)

/** Pull image URLs out of a drag coming from another tab (Chrome/Firefox give uri-list and/or html). */
function urlsFromDrag(dt: DataTransfer): { url: string; label: string }[] {
  const out: { url: string; label: string }[] = []
  const html = dt.getData('text/html')
  if (html) {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    doc.querySelectorAll('img').forEach((im) => {
      const src = im.getAttribute('src')
      if (src && isImgUrl(src)) out.push({ url: src, label: im.getAttribute('alt') ?? '' })
    })
  }
  if (!out.length) {
    const list = dt.getData('text/uri-list') || dt.getData('text/plain')
    list.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && isImgUrl(l)).forEach((url) => out.push({ url, label: '' }))
  }
  return out
}

let seq = 0
const key = () => `d${++seq}`

export function DropImport({ busy, onImport }: { busy: boolean; onImport: (items: ImportItem[], source: 'decathlon' | 'upload') => void }) {
  const { t } = useT()
  const [items, setItems] = useState<DropItem[]>([])
  const [over, setOver] = useState(false)
  const [paste, setPaste] = useState('')

  const addUrls = (list: { url: string; label: string }[]) =>
    setItems((cur) => {
      const seen = new Set(cur.map((i) => (i.url ?? '').split('?')[0]))
      const fresh = list.filter((l) => !seen.has(l.url.split('?')[0])).map((l) => ({ key: key(), url: l.url, label: l.label, preview: l.url }))
      return [...cur, ...fresh].slice(0, 16)
    })

  const addFiles = async (files: File[]) => {
    const conv = await Promise.all(files.slice(0, 16).map(async (f): Promise<DropItem | null> => {
      const data = await fileToData(f).catch(() => null)
      return data ? { key: key(), data, label: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 60), preview: data } : null
    }))
    setItems((cur) => [...cur, ...conv.filter((x): x is DropItem => !!x)].slice(0, 16))
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setOver(false)
    const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
    if (files.length) void addFiles(files)
    else addUrls(urlsFromDrag(e.dataTransfer))
  }

  const decathlon = items.some((i) => /decathlon/i.test(i.url ?? ''))

  return (
    <div>
      <motion.label
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        animate={{ scale: over ? 1.015 : 1 }}
        className={cx('relative flex cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-dashed px-6 py-8 text-center transition-colors',
          over ? 'border-accent bg-accent/10' : 'hairline hover:border-fg/25')}>
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
        <motion.span animate={over ? { y: -4, rotate: -8 } : { y: 0, rotate: 0 }} className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-ink">
          <ImagePlus size={22} />
        </motion.span>
        <span className="font-display text-lg font-semibold">{t('ag.dropT')}</span>
        <span className="max-w-md text-sm text-muted">{t('ag.dropS')}</span>
        {over && <motion.span layoutId="drop-glow" className="pointer-events-none absolute inset-0 rounded-3xl ring-4 ring-accent/30" />}
      </motion.label>

      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Link2 size={14} className="absolute left-3 top-3 text-muted" />
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={1} placeholder={t('ag.dropPaste')}
            className="hairline w-full resize-none rounded-2xl border bg-transparent py-2.5 pl-8 pr-3 font-mono text-xs outline-none focus:border-accent" />
        </div>
        <Button variant="outline" disabled={!paste.trim()} onClick={() => {
          addUrls(paste.split(/[\s,]+/).filter(isImgUrl).map((url) => ({ url, label: '' })))
          setPaste('')
        }}>{t('ag.dropAdd')}</Button>
      </div>

      {items.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
          <AnimatePresence>
            {items.map((it, i) => (
              <motion.figure key={it.key} layout initial={{ opacity: 0, scale: 0.5, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6 }} transition={{ type: 'spring', stiffness: 300, damping: 20, delay: i * 0.02 }}
                className="group relative aspect-square overflow-hidden rounded-xl bg-white">
                <img src={it.preview} alt={it.label} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                <span className="absolute left-1 top-1 rounded-md bg-black/60 px-1.5 font-mono text-[9px] text-white">{String(i + 1).padStart(2, '0')}</span>
                <button onClick={() => setItems((c) => c.filter((x) => x.key !== it.key))} aria-label="remove"
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <X size={12} />
                </button>
              </motion.figure>
            ))}
          </AnimatePresence>
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-4 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setItems([])}><Trash2 size={14} /> {t('ag.dropClear')}</Button>
          <Button variant="accent" disabled={busy}
            onClick={() => onImport(items.map(({ label, url, data }) => ({ label, url, data })), decathlon ? 'decathlon' : 'upload')}>
            <ImagePlus size={16} /> {t('ag.dropImport', { n: items.length })}
          </Button>
        </div>
      )}
    </div>
  )
}
