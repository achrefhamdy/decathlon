import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { useGSAP } from '@gsap/react'
import { ArrowDown, ArrowRight, ArrowUpRight, Cpu, Layers, Wand2 } from 'lucide-react'
import { Parcours, Ticket, Vitrine } from './landing/Museum'
import { Button, Magnetic, Reveal, SplitWords } from '../components/ui'
import { gsap, ScrollTrigger, scrollToEl, useIsDark } from '../lib/motion'
import { useT } from '../lib/i18n'
import { api } from '../lib/api'
import type { ProductSummary } from '../lib/types'
import { img, price, cx } from '../lib/format'

export default function Landing() {
  const { t, lang } = useT()
  const dark = useIsDark()
  const nav = useNavigate()
  const progress = useRef(0)
  const root = useRef<HTMLDivElement>(null)
  const [products, setProducts] = useState<ProductSummary[]>([])

  useEffect(() => {
    api.products().then(setProducts).catch(() => {})
  }, [])

  useGSAP(() => {
    ScrollTrigger.create({
      trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true,
      onUpdate: (s) => { progress.current = s.progress },
    })
    gsap.to('#hero-copy', { yPercent: -30, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } })
    gsap.to('#hero-orb', { xPercent: 28, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } })

    // pinned horizontal "how it works"
    const track = document.querySelector<HTMLElement>('#how-track')
    if (track && window.innerWidth >= 768) {
      gsap.to(track, {
        x: () => -(track.scrollWidth - window.innerWidth + 64),
        ease: 'none',
        scrollTrigger: { trigger: '#how', start: 'top top', end: () => `+=${track.scrollWidth}`, pin: true, scrub: 0.8, invalidateOnRefresh: true },
      })
    }
    gsap.utils.toArray<HTMLElement>('.count-up').forEach((el) => {
      const end = Number(el.dataset.to)
      gsap.fromTo(el, { textContent: 0 }, {
        textContent: end, duration: 2, ease: 'power3.out', snap: { textContent: 1 },
        scrollTrigger: { trigger: el, start: 'top 85%' },
        onUpdate() { el.textContent = Math.round(Number(el.textContent)).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB') },
      })
    })
  }, { scope: root, dependencies: [lang] })

  const bike = products.find((p) => p.id === 'seed-velo') ?? products.find((p) => p.archetype === 'expedition')
  const socks = products.find((p) => p.id === 'seed-chaussettes') ?? products.find((p) => p.archetype === 'sprint')

  return (
    <div ref={root}>
      {/* ------------------------------------------------ hero */}
      <section id="hero" className="relative h-[100svh] min-h-[640px] overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.5] [background:repeating-linear-gradient(90deg,var(--line)_0_1px,transparent_1px_12.5vw)] [mask-image:linear-gradient(to_bottom,transparent,#000_30%,#000_70%,transparent)]" />
        <div id="hero-orb" className="absolute inset-y-0 right-0 hidden w-[48%] items-center justify-center pt-16 md:flex">
          <Vitrine products={products} />
        </div>
        <div id="hero-copy" className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-16 md:justify-center md:pb-0">
          <motion.p className="eyebrow mb-6 flex items-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
            <span className="h-px w-10 bg-current" /> {t('land.kicker')}
          </motion.p>
          <h1 className="font-display text-[clamp(2.6rem,5.6vw,6rem)] md:max-w-[56%] font-semibold leading-[0.95] tracking-[-0.035em]">
            <SplitWords text={t('land.h1a')} className="block" />
            <span className="block">
              <SplitWords text={t('land.h1b')} delay={0.15} className="text-gradient italic" />
            </span>
            <SplitWords text={t('land.h1c')} delay={0.3} className="block" />
          </h1>
          <Reveal delay={0.6} className="mt-8 max-w-xl text-base leading-relaxed text-muted md:max-w-[46%] md:text-lg">{t('land.sub')}</Reveal>
          <Reveal delay={0.8} className="pointer-events-auto mt-10 flex flex-wrap gap-3">
            <Magnetic><Link to="/gallery"><Button variant="accent" className="px-7 py-4 text-base">{t('land.cta')} <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Button></Link></Magnetic>
            <Magnetic><Button variant="outline" className="px-7 py-4 text-base" onClick={() => scrollToEl('#versus')}>{t('land.cta2')}</Button></Magnetic>
          </Reveal>
        </div>
        <button onClick={() => scrollToEl('#versus')} className="eyebrow absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 md:flex">
          {t('land.scroll')}
          <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}><ArrowDown size={14} /></motion.span>
        </button>
      </section>

      {/* ------------------------------------------------ marquee */}
      <div className="overflow-hidden border-y hairline py-5">
        <div className="animate-marquee flex w-max gap-10 whitespace-nowrap font-display text-2xl font-semibold uppercase tracking-tight md:text-4xl" style={{ ['--dur' as string]: '38s' }}>
          {Array.from({ length: 2 }).map((_, k) => (
            <div key={k} className="flex gap-10">
              {['2006 → 2046', '✦', 'Musée des réussites', '✦', 'Decathlon', '✦', 'Souvenirs du futur', '✦', 'Nuit de l’Info', '✦', '20ᵉ édition', '✦', 'Smart description', '✦'].map((w, i) => (
                <span key={i} className={i % 4 === 2 ? 'text-outline' : w === '✦' ? 'text-accent' : ''}>{w}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------ museum tour 2006 → 2046 */}
      <Parcours products={[bike, socks, ...products].filter((p, i, a): p is ProductSummary => !!p && a.findIndex((q) => q?.id === p.id) === i)} />

      {/* ------------------------------------------------ versus */}
      <section id="versus" className="mx-auto max-w-7xl px-6 py-28 md:py-40">
        <Reveal><p className="eyebrow mb-5">{t('land.versusK')}</p></Reveal>
        <Reveal delay={0.05}><h2 className="max-w-4xl font-display text-3xl font-semibold leading-[1.05] tracking-tight md:text-6xl">{t('land.versusT')}</h2></Reveal>
        <Reveal delay={0.1}><p className="mt-6 max-w-2xl text-muted md:text-lg">{t('land.versusS')}</p></Reveal>
        <div className="mt-16 grid gap-6 md:grid-cols-2">
          {[socks, bike].map((p, i) => p ? <VersusCard key={p.id} p={p} i={i} dark={dark} /> : <div key={i} className="skeleton aspect-[4/5] rounded-[2rem]" />)}
        </div>
      </section>

      {/* ------------------------------------------------ how it works (pinned horizontal) */}
      <section id="how" className="relative overflow-hidden md:h-[100svh]">
        <div className="flex h-full flex-col justify-center py-24 md:py-0">
          <p className="eyebrow mb-10 px-6 md:px-16">{t('land.howK')}</p>
          <div id="how-track" className="flex flex-col gap-6 px-6 md:w-max md:flex-row md:px-16">
            {[
              { n: '01', T: t('land.step1T'), d: t('land.step1'), icon: <Cpu />, demo: <GaugeDemo /> },
              { n: '02', T: t('land.step2T'), d: t('land.step2'), icon: <Layers />, demo: <ComposeDemo /> },
              { n: '03', T: t('land.step3T'), d: t('land.step3'), icon: <Wand2 />, demo: <AdaptDemo /> },
            ].map((s) => (
              <article key={s.n} className="relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-[2rem] border hairline bg-card p-8 md:h-[62vh] md:w-[min(560px,80vw)] md:p-10">
                <div className="flex items-start justify-between">
                  <span className="font-display text-7xl font-semibold text-outline opacity-40 md:text-8xl">{s.n}</span>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-ink">{s.icon}</span>
                </div>
                <div className="my-6">{s.demo}</div>
                <div>
                  <h3 className="font-display text-3xl font-semibold tracking-tight">{s.T}</h3>
                  <p className="mt-3 max-w-md text-muted">{s.d}</p>
                </div>
              </article>
            ))}
            <div className="hidden w-[20vw] md:block" />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ decathlon */}
      <section className="relative overflow-hidden py-28 md:py-40">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal><p className="eyebrow mb-5">{t('land.decaK')}</p></Reveal>
          <Reveal delay={0.05}><h2 className="max-w-4xl font-display text-3xl font-semibold leading-[1.05] tracking-tight md:text-6xl">{t('land.decaT')}</h2></Reveal>
          <div className="mt-16 grid gap-px overflow-hidden rounded-[2rem] border hairline bg-line md:grid-cols-3">
            {[
              { to: 100000, l: t('land.deca1'), suffix: '' },
              { to: 70, l: t('land.deca2'), suffix: '+' },
              { to: 1, l: t('land.deca3'), suffix: ' / 1' },
            ].map((s) => (
              <div key={s.l} className="bg-bg p-8 md:p-12">
                <div className="font-display text-5xl font-semibold tracking-tight md:text-7xl">
                  <span className="count-up" data-to={s.to}>0</span><span className="text-accent">{s.suffix}</span>
                </div>
                <p className="mt-3 text-muted">{s.l}</p>
              </div>
            ))}
          </div>
          <Reveal><p className="mt-10 max-w-2xl text-muted md:text-lg">{t('land.decaS')}</p></Reveal>
        </div>
      </section>

      {/* ------------------------------------------------ end CTA */}
      <section className="relative mx-4 mb-4 overflow-hidden rounded-[2.5rem] bg-fg text-bg md:mx-6">
        <div className="relative grid items-center gap-16 px-8 py-24 md:px-16 md:py-36 lg:grid-cols-[1fr_auto]">
          <div>
          <h2 className="font-display text-4xl font-semibold leading-[1] tracking-tight md:text-7xl">
            {t('land.endT')}<br /><span className="text-gradient">{t('land.endT2')}</span>
          </h2>
          <Magnetic className="mt-12">
            <Link to="/gallery" className="inline-flex items-center gap-3 rounded-full bg-bg px-8 py-5 font-semibold text-fg transition-transform hover:scale-[1.03]">
              {t('land.cta')} <ArrowUpRight size={18} />
            </Link>
          </Magnetic>
          <p className="mt-20 font-mono text-xs uppercase tracking-[0.18em] opacity-60">{t('land.footer')}</p>
          </div>
          <Ticket onClick={() => nav('/gallery')} />
        </div>
      </section>
    </div>
  )
}

function VersusCard({ p, i, dark }: { p: ProductSummary; i: number; dark: boolean }) {
  const { t, lang } = useT()
  const nav = useNavigate()
  const ref = useRef<HTMLButtonElement>(null)
  const sprint = p.archetype === 'sprint'
  return (
    <Reveal delay={i * 0.12}>
      <motion.button
        ref={ref}
        onClick={() => nav(`/p/${p.id}`)}
        whileHover={{ y: -8 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className={cx('group relative block aspect-[4/5] w-full overflow-hidden rounded-[2rem] text-left', sprint ? 'stripes' : 'topo')}
        style={{ background: sprint ? p.theme.accent : dark ? '#101410' : '#1b211a', color: sprint ? '#07080A' : '#F1EFE8' }}
      >
        <img src={img(p.image, 900)} alt="" className={cx('absolute left-1/2 top-[10%] aspect-square h-[56%] -translate-x-1/2 object-contain transition-transform duration-700 group-hover:scale-105', sprint ? 'rounded-full bg-[#f2f2f2] object-contain p-[6%]' : 'rounded-2xl bg-white object-cover')} />
        <div className="absolute inset-x-0 bottom-0 p-7 md:p-9">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-70">{p.archetype} · {t(`tier.${p.priceTier}`)}</p>
          <h3 className={cx('mt-2 font-display font-semibold leading-tight', sprint ? 'text-2xl uppercase md:text-3xl' : 'text-xl md:text-2xl')}>{p.title}</h3>
          <div className="mt-4 flex items-center justify-between">
            <span className={cx('font-display font-semibold', sprint ? 'text-5xl' : 'text-3xl')}>{price(p.price.min, lang, p.price.currency)}</span>
            <span className="grid h-12 w-12 place-items-center rounded-full border border-current transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight size={18} /></span>
          </div>
        </div>
      </motion.button>
    </Reveal>
  )
}

function GaugeDemo() {
  const rows = [['price', 0.92], ['tech', 0.97], ['social', 0.55], ['eco', 0.2]] as const
  return (
    <div className="space-y-3 font-mono text-xs">
      {rows.map(([k, v], i) => (
        <div key={k} className="flex items-center gap-3">
          <span className="w-14 uppercase text-muted">{k}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
            <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} whileInView={{ width: `${v * 100}%` }} transition={{ duration: 1.2, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }} />
          </div>
          <span className="w-8 text-right">{Math.round(v * 100)}</span>
        </div>
      ))}
    </div>
  )
}

function ComposeDemo() {
  const [order, setOrder] = useState(['hero', 'specs', 'size', 'reviews', 'eco'])
  useEffect(() => {
    const id = setInterval(() => setOrder((o) => [...o].sort(() => Math.random() - 0.5)), 1800)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="flex flex-wrap gap-2">
      {order.map((s) => (
        <motion.span key={s} layout transition={{ type: 'spring', stiffness: 300, damping: 26 }} className="rounded-full border hairline bg-bg px-4 py-2 font-mono text-xs uppercase tracking-wider">
          {s}
        </motion.span>
      ))}
    </div>
  )
}

function AdaptDemo() {
  const personas = ['beginner', 'expert', 'gift']
  const colors = ['#C6FF3D', '#DECDBB', '#FF6B9A']
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % 3), 1600)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="flex items-center gap-4">
      <motion.div className="h-20 w-20 rounded-3xl" animate={{ backgroundColor: colors[i], borderRadius: ['24px', '40px', '24px'][i] }} transition={{ duration: 0.8 }} />
      <div className="font-mono text-xs uppercase tracking-wider">
        {personas.map((p, k) => (
          <motion.div key={p} animate={{ opacity: k === i ? 1 : 0.3, x: k === i ? 6 : 0 }}>{p}</motion.div>
        ))}
      </div>
    </div>
  )
}
