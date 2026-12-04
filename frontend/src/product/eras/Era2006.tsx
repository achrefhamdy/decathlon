import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useProduct, useImages, pick } from '../context'
import { AddButton, FindImagesButton, PriceBlock, RatingLine, View3DButton } from '../heroes'
import { useT } from '../../lib/i18n'
import { cx, img } from '../../lib/format'
import { useReducedMotion } from '../../lib/store'
import { ChameleonCanvas } from '../../three/ChameleonOrb'

/* Room 2006 — Web 2.0: gel buttons, wet-floor reflections, starbursts, Lightbox, tag clouds, 960 px. */

function Starburst({ text }: { text: string }) {
  const pts = useMemo(() => Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 ? 40 : 50
    const a = (i / 32) * Math.PI * 2
    return `${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`
  }).join(' '), [])
  return (
    <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 1.3 }}
      className="pointer-events-none absolute -right-5 -top-5 z-10 grid h-24 w-24 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full [animation:starburst_14s_linear_infinite] drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
        <defs><radialGradient id="sb" cx="40%" cy="35%"><stop offset="0" stopColor="#fff36b" /><stop offset="1" stopColor="#ff8a00" /></radialGradient></defs>
        <polygon points={pts} fill="url(#sb)" stroke="#d96a00" strokeWidth="1.2" />
      </svg>
      <span className="relative -rotate-12 text-center font-display text-[15px] font-bold leading-tight text-[#b3261e] [text-shadow:0_1px_0_#fff]">{text}</span>
    </motion.div>
  )
}

/** Fake Flash preloader — the authentic 2006 welcome. */
function FlashLoader({ onDone }: { onDone: () => void }) {
  const [p, setP] = useState(0)
  useEffect(() => {
    let v = 0
    const id = setInterval(() => {
      v = Math.min(100, v + 7 + Math.random() * 14)
      setP(v)
      if (v >= 100) { clearInterval(id); setTimeout(onDone, 180) }
    }, 70)
    return () => clearInterval(id)
  }, [onDone])
  return (
    <motion.div exit={{ opacity: 0 }} className="fixed inset-0 z-[70] grid place-items-center bg-[radial-gradient(circle_at_50%_40%,#ffffff,#cfdbe6)] dark:bg-[radial-gradient(circle_at_50%_40%,#1b2d4a,#05080f)]">
      <div className="w-72 text-center font-[Verdana,sans-serif]">
        <div className="mb-3 text-[11px] uppercase tracking-[0.3em] text-muted">Loading…</div>
        <div className="h-4 overflow-hidden rounded-[3px] border border-[#7f9db9] bg-white p-[2px] dark:bg-black/40">
          <div className="gel h-full rounded-[2px] !border-0" style={{ width: `${p}%` }} />
        </div>
        <div className="mt-2 font-mono text-xs text-muted">{Math.floor(p)}%</div>
        <div className="mt-6 text-[10px] text-muted">Macromedia® Flash™ Player 8 required · skip intro »</div>
      </div>
    </motion.div>
  )
}

function Lightbox({ images, at, onClose }: { images: string[]; at: number; onClose: () => void }) {
  const [i, setI] = useState(at)
  const { lang } = useT()
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % images.length)
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + images.length) % images.length)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [images.length, onClose])
  return (
    <motion.div className="fixed inset-0 z-[88] grid place-items-center bg-black/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-modal="true">
      <motion.div layout onClick={(e) => e.stopPropagation()} className="rounded-[4px] bg-white p-3 pb-2 shadow-2xl" initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
        <AnimatePresence mode="wait">
          <motion.img key={images[i]} src={img(images[i], 1000)} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="max-h-[72vh] max-w-[80vw] object-contain" />
        </AnimatePresence>
        <div className="mt-2 flex items-center justify-between gap-6 font-[Verdana,sans-serif] text-[11px] text-[#333]">
          <span>{pick(lang, `Image ${i + 1} sur ${images.length}`, `Image ${i + 1} of ${images.length}`)}</span>
          <span className="flex gap-1">
            <button onClick={() => setI((i - 1 + images.length) % images.length)} className="rounded border border-[#999] px-2 py-0.5 hover:bg-[#eee]" aria-label="previous"><ChevronLeft size={12} /></button>
            <button onClick={() => setI((i + 1) % images.length)} className="rounded border border-[#999] px-2 py-0.5 hover:bg-[#eee]" aria-label="next"><ChevronRight size={12} /></button>
            <button onClick={onClose} className="rounded border border-[#999] px-2 py-0.5 hover:bg-[#eee]" aria-label="close"><X size={12} /></button>
          </span>
        </div>
      </motion.div>
    </motion.div>
  )
}

function TagCloud() {
  const { product } = useProduct()
  const tags = useMemo(() => {
    const raw = [...product.sports, ...product.activities, ...product.benefits.map((b) => b.label), ...product.functionalities.map((f) => f.title)]
    const uniq = [...new Set(raw.map((x) => x.trim()).filter((x) => x && x.length < 28))].slice(0, 18)
    return uniq.map((t, i) => ({ t, w: 0.75 + ((t.length * 7 + i * 13) % 10) / 10 }))
  }, [product])
  if (!tags.length) return null
  return (
    <div className="mt-5 rounded-[8px] border border-line bg-card p-3">
      <div className="mb-1 text-[11px] font-bold uppercase text-muted">Tags</div>
      <p className="leading-relaxed">
        {tags.map(({ t, w }, i) => (
          <motion.span key={t} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 + i * 0.03 }}
            className="mr-2 inline-block cursor-default text-[#1a5fb4] hover:underline dark:text-[#8fc3ff]" style={{ fontSize: `${w}rem`, fontWeight: w > 1.3 ? 700 : 400 }}>{t}</motion.span>
        ))}
      </p>
    </div>
  )
}

const BADGES = [['WEB', '2.0', '#ff6600'], ['AJAX', 'powered', '#3366cc'], ['RSS', 'feed', '#f80'], ['XHTML', '1.0', '#669933'], ['CSS', 'valid', '#2b6cb0']]

export function Hero2006() {
  const { product, spec, sel, setSel } = useProduct()
  const { lang } = useT()
  const images = useImages()
  const reduced = useReducedMotion()
  const [i, setI] = useState(0)
  const [box, setBox] = useState<number | null>(null)
  const [loading, setLoading] = useState(!reduced)
  const loaded = useCallback(() => setLoading(false), [])
  const m = product.models[sel.model]
  const current = images[Math.min(i, images.length - 1)]
  const badge = product.price.discountRate ? `-${product.price.discountRate}%` : product.generated ? 'BETA!' : pick(lang, 'NOUVEAU !', 'NEW!')

  return (
    <div className="relative pb-6 pt-28">
      <AnimatePresence>{loading && <FlashLoader onDone={loaded} />}</AnimatePresence>
      <div className="mx-auto w-full max-w-[960px] px-4">
        <div className="glass flex items-center justify-between rounded-[8px] px-3 py-1.5 text-[11px] text-muted">
          <span>{pick(lang, 'Accueil', 'Home')} » {product.group1 || 'Sport'} » <b className="text-fg">{product.nature || product.brand}</b></span>
          <span className="hidden sm:inline">{pick(lang, 'Bienvenue, visiteur !', 'Welcome, guest!')} · <u>{pick(lang, 'Ajouter aux favoris', 'Bookmark this page')}</u></span>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-[430px_1fr]">
          <div>
            <div className="relative rounded-[8px] border border-line bg-white p-3 shadow-[0_2px_6px_rgba(0,0,0,0.2)]">
              <Starburst text={badge} />
              {current ? (
                <button onClick={() => setBox(i)} className="group relative block w-full" aria-label={pick(lang, 'Agrandir', 'Enlarge')}>
                  <AnimatePresence mode="wait">
                    <motion.img key={current} src={img(current, 900)} alt={product.title} data-stage-img className="reflect mx-auto aspect-square w-full object-contain"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} />
                  </AnimatePresence>
                  <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-[4px] border border-[#999] bg-white/90 px-2 py-0.5 text-[10px] text-[#333] opacity-0 transition-opacity group-hover:opacity-100"><Search size={10} /> {pick(lang, 'Cliquez pour agrandir', 'Click to enlarge')}</span>
                </button>
              ) : (
                <div className="relative"><ChameleonCanvas className="aspect-square w-full" colors={[spec.theme.accent2, spec.theme.accent, spec.theme.accent2]} distort={0.4} />{product.mine && <FindImagesButton className="absolute bottom-4 left-1/2 -translate-x-1/2" />}</div>
              )}
            </div>
            <div className="mt-16 flex flex-wrap gap-1.5">
              {images.slice(0, 8).map((src, k) => (
                <button key={src} onClick={() => setI(k)} className={cx('h-14 w-14 overflow-hidden rounded-[4px] border-2 bg-white p-0.5', k === i ? 'border-[#ff9900]' : 'border-[#c5d2de] hover:border-[#7f9db9]')}>
                  <img src={img(src, 120)} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
            {images.length >= 3 && <div className="mt-16"><View3DButton /></div>}
          </div>

          <div>
            <motion.h1 initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.15 }}
              className="font-display text-[28px] font-bold leading-tight text-[#1f4e79] dark:text-[#cfe3ff]">{product.title}</motion.h1>
            <div className="mt-1 text-[12px] text-muted">{pick(lang, 'Réf.', 'Ref.')} {m?.id} · {product.brand}</div>
            <div className="mt-2"><RatingLine /></div>
            {spec.hero.subline && <p className="mt-3 text-[13px] leading-relaxed">{spec.hero.subline}</p>}

            <div className="glass mt-4 rounded-[8px] p-4">
              <div className="text-[11px] font-bold uppercase text-muted">{pick(lang, 'Notre prix :', 'Our price:')}</div>
              <div className="text-[#cc0000] dark:text-[#ff6b5b]"><PriceBlock /></div>
              {product.models.length > 1 && (
                <label className="mt-3 flex items-center gap-2 text-[12px]">{pick(lang, 'Couleur :', 'Colour:')}
                  <select value={sel.model} onChange={(e) => setSel({ model: Number(e.target.value), size: null })} className="rounded-[3px] border border-[#7f9db9] bg-white px-1 py-0.5 text-[12px] text-black">
                    {product.models.map((x, k) => <option key={x.id} value={k}>{x.colorLabel}</option>)}
                  </select>
                </label>
              )}
              {m && m.sizes.length > 1 && (
                <label className="mt-2 flex items-center gap-2 text-[12px]">{pick(lang, 'Taille :', 'Size:')}
                  <select value={sel.size ?? ''} onChange={(e) => setSel({ size: e.target.value || null })} className="rounded-[3px] border border-[#7f9db9] bg-white px-1 py-0.5 text-[12px] text-black">
                    <option value="">{pick(lang, '-- Choisissez --', '-- Select --')}</option>
                    {m.sizes.map((s) => <option key={s.label} value={s.label} disabled={!s.available}>{s.label}{s.available ? '' : pick(lang, ' (épuisé)', ' (sold out)')}</option>)}
                  </select>
                </label>
              )}
              <div className="mt-4"><AddButton className="gel !rounded-[8px] !px-6 !py-3 text-[15px] font-bold" /></div>
            </div>

            {product.benefits.length > 0 && (
              <ul className="mt-4 space-y-1 text-[13px]">
                {product.benefits.slice(0, 5).map((b) => <li key={b.label}><span className="mr-1.5 font-bold text-[#5aa02c]">✔</span><b>{b.label}</b> — {b.value}</li>)}
              </ul>
            )}
            <TagCloud />
          </div>
        </div>
      </div>
      <AnimatePresence>{box != null && images.length > 0 && <Lightbox images={images} at={box} onClose={() => setBox(null)} />}</AnimatePresence>
    </div>
  )
}

export function Frame2006({ index, title, intro, children }: { index: number; title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[960px] px-4 py-3">
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ duration: 0.5, ease: 'easeOut' }}
        className="overflow-hidden rounded-[8px] border border-line bg-card shadow-[0_2px_6px_rgba(0,0,0,0.18)]">
        <div className="gel flex items-center gap-2 !rounded-none px-4 py-2 font-display text-[15px] font-bold">
          <span className="opacity-80">»</span> {title}
          <span className="ml-auto font-mono text-[10px] opacity-70">#{String(index + 1).padStart(2, '0')}</span>
        </div>
        <div className="era06 p-5">
          {intro && <p className="mb-5 text-[13px] italic text-muted">{intro}</p>}
          {children}
        </div>
      </motion.div>
    </div>
  )
}

export function Backdrop2006() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 bg-[linear-gradient(#cfe0ee,var(--bg)_520px)] dark:bg-[radial-gradient(ellipse_at_20%_0%,#1f6fb2_0%,transparent_55%),radial-gradient(ellipse_at_90%_20%,#0f8f7a_0%,transparent_45%),var(--bg)]" />
      <div className="web20-stripes absolute inset-x-0 top-0 h-[150px] bg-[linear-gradient(#4f97d8,#2a6db3)] opacity-90 dark:opacity-0" />
      <div className="absolute inset-x-0 top-[150px] h-6 bg-[linear-gradient(rgba(0,0,0,0.15),transparent)] dark:hidden" />
    </div>
  )
}

export function Footer2006() {
  const { lang } = useT()
  return (
    <div className="mx-auto max-w-[960px] px-4 pb-10 pt-6 text-center font-[Verdana,sans-serif] text-[11px] text-muted">
      <div className="mb-2 flex flex-wrap justify-center gap-1.5">
        {BADGES.map(([a, b, c]) => (
          <span key={a} className="inline-flex h-[15px] w-[80px] overflow-hidden border border-[#999] text-[9px] font-bold leading-[13px]">
            <span className="px-1 text-white" style={{ background: c }}>{a}</span><span className="flex-1 bg-[#eee] px-1 text-[#333]">{b}</span>
          </span>
        ))}
      </div>
      {pick(lang, 'Site optimisé pour 1024×768 · Internet Explorer 7 et Firefox 2 · © 2006', 'Best viewed at 1024×768 · Internet Explorer 7 & Firefox 2 · © 2006')}
    </div>
  )
}
