import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Image, MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, Expand, Orbit, Grid3x3, X, Move3d } from 'lucide-react'
import { useSettings, useReducedMotion } from '../lib/store'
import { useT } from '../lib/i18n'
import { cx, img } from '../lib/format'
import type { ImageMeta } from '../lib/types'

/* A 3D photo studio: the product's photos stand on a reflective floor in a ring you can spin,
   or burst into an "exploded view" where each angle / part gets its label. */

export interface StudioItem { src: string; label: string; credit?: ImageMeta['credit'] }
type Mode = 'orbit' | 'exploded'

const TAU = Math.PI * 2
const CARD = 2

interface SceneProps {
  items: StudioItem[]
  mode: Mode
  bg: string
  accent: string
  focus: boolean
  target: React.MutableRefObject<number>
  lastInput: React.MutableRefObject<number>
  onActive: (i: number) => void
  onPick: (i: number) => void
}

function Cards({ items, mode, accent, focus, target, lastInput, onActive, onPick }: Omit<SceneProps, 'bg'>) {
  const n = items.length
  const step = TAU / n
  const radius = Math.max(3.2, ((n * CARD * 1.18) / TAU))
  const rot = useRef(0)
  const mix = useRef(0)
  const active = useRef(-1)
  const groups = useRef<(THREE.Group | null)[]>([])
  const images = useRef<(THREE.Mesh | null)[]>([])
  const reduced = useReducedMotion()
  const { camera, pointer, size } = useThree()

  const cols = Math.ceil(Math.sqrt(n * 1.7))
  const rows = Math.ceil(n / cols)
  // grid stands on the floor (bottom row at y≈0) and grows upward; cy = its visual centre
  const cy = ((rows - 1) * 2.55) / 2 + 0.1
  const grid = useMemo(() => items.map((_, i) => {
    const c = i % cols
    const r = Math.floor(i / cols)
    return new THREE.Vector3((c - (cols - 1) / 2) * 2.45, (rows - 1 - r) * 2.55 + 0.1, -0.6 - (i % 3) * 0.35)
  }), [items, cols, rows])

  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.0015, dt)
    // idle auto-advance, one card every 3.2 s
    const now = performance.now()
    if (!reduced && mode === 'orbit' && !focus && now - lastInput.current > 3200) {
      target.current -= step
      lastInput.current = now
    }
    rot.current += (target.current - rot.current) * k
    mix.current += ((mode === 'exploded' ? 1 : 0) - mix.current) * k

    const idx = ((Math.round(-rot.current / step) % n) + n) % n
    if (idx !== active.current) { active.current = idx; onActive(idx) }

    for (let i = 0; i < n; i++) {
      const g = groups.current[i]
      if (!g) continue
      const a = i * step + rot.current
      const ring = new THREE.Vector3(Math.sin(a) * radius, 0, Math.cos(a) * radius - radius)
      const isActive = i === idx
      if (isActive && mix.current < 0.5) ring.z += 0.35
      g.position.lerpVectors(ring, grid[i], mix.current)
      g.rotation.y = THREE.MathUtils.lerp(a, -grid[i].x * 0.045, mix.current)
      const s = THREE.MathUtils.lerp(isActive ? 1.12 : 0.92, 1, mix.current)
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, s, k))
      const m = images.current[i]?.material as unknown as { grayscale: number; zoom: number } | undefined
      if (m) {
        const dim = mix.current > 0.5 ? 0 : isActive ? 0 : 0.55
        m.grayscale = THREE.MathUtils.lerp(m.grayscale, dim, k)
        m.zoom = THREE.MathUtils.lerp(m.zoom, isActive && focus ? 1 : 1.06, k)
      }
    }
    // camera breathes with the pointer, dollies for exploded / focus
    // exploded: back the camera off until the whole grid (+ labels) fits the viewport
    const half = Math.tan(THREE.MathUtils.degToRad(42 / 2))
    const fitW = (cols * 2.45) / 2 + 0.7
    const fitH = (rows * 2.55) / 2 + 1.1
    const zExploded = Math.max(fitW / (half * (size.width / size.height)), fitH / half) + 0.8
    const z = mode === 'exploded' ? zExploded : focus ? 3.3 : 5.4
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.6, k * 0.6)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, (mode === 'exploded' ? cy : 0.25) + pointer.y * 0.25, k * 0.6)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, z, k)
    camera.lookAt(0, mode === 'exploded' ? cy : 0, -0.6)
  })

  return (
    <>
      {items.map((it, i) => (
        <group key={it.src} ref={(el) => { groups.current[i] = el }}>
          <Image
            ref={(el: THREE.Mesh | null) => { images.current[i] = el }}
            url={img(it.src, 900)!}
            scale={[CARD, CARD]}
            radius={0.12}
            transparent
            toneMapped={false}
            onClick={(e) => { e.stopPropagation(); onPick(i) }}
            onPointerOver={() => { document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { document.body.style.cursor = '' }}
          />
          {mode === 'exploded' && (
            <Html position={[0, -CARD / 2 - 0.18, 0]} center distanceFactor={7} zIndexRange={[20, 0]}>
              <span className="whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider shadow-lg" style={{ background: accent, color: '#07080A' }}>
                {String(i + 1).padStart(2, '0')} · {it.label}
              </span>
            </Html>
          )}
        </group>
      ))}
    </>
  )
}

function Floor({ bg }: { bg: string }) {
  const quality = useSettings((s) => s.quality)
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -CARD / 2 - 0.05, -2]}>
      <planeGeometry args={[60, 60]} />
      {quality === 'high' ? (
        <MeshReflectorMaterial blur={[260, 80]} resolution={1024} mixBlur={1} mixStrength={18} roughness={1} depthScale={1.1}
          minDepthThreshold={0.4} maxDepthThreshold={1.4} color={bg} metalness={0.6} mirror={0.6} />
      ) : (
        <meshBasicMaterial color={bg} />
      )}
    </mesh>
  )
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export function Studio({ items, accent, bg, fullscreen, onExpand, onClose, className }: {
  items: StudioItem[]; accent: string; bg: string; fullscreen?: boolean; onExpand?: () => void; onClose?: () => void; className?: string
}) {
  const { t } = useT()
  const quality = useSettings((s) => s.quality)
  const [mode, setMode] = useState<Mode>('orbit')
  const [active, setActive] = useState(0)
  const [focus, setFocus] = useState(false)
  const target = useRef(0)
  const lastInput = useRef(0)
  const drag = useRef<{ x: number; moved: number } | null>(null)
  const n = items.length
  const step = TAU / n

  const go = (dir: number) => { target.current -= dir * step; lastInput.current = performance.now() + 1e9; setFocus(false); setTimeout(() => { lastInput.current = performance.now() }, 50) }
  const pick = (i: number) => {
    if (drag.current && drag.current.moved > 6) return
    if (mode === 'exploded') { setMode('orbit') }
    if (i === active && mode === 'orbit') { setFocus((f) => !f); return }
    // nearest equivalent angle bringing card i to the front
    const want = -i * step
    const turns = Math.round((target.current - want) / TAU)
    target.current = want + turns * TAU
    lastInput.current = performance.now() + 4000
    setFocus(false)
  }

  useEffect(() => {
    if (!fullscreen) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullscreen, n])

  const cur = items[active]
  const fallback = (
    <div className="no-scrollbar flex h-full snap-x gap-4 overflow-x-auto p-6" data-lenis-prevent>
      {items.map((it) => <img key={it.src} src={img(it.src, 700)} alt={it.label} className="h-full shrink-0 snap-center rounded-2xl bg-white object-contain" />)}
    </div>
  )

  return (
    <div
      className={cx('relative select-none overflow-hidden', className)}
      style={{ background: `radial-gradient(ellipse at 50% 30%, ${accent}22, ${bg} 70%)` }}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, moved: 0 } }}
      onPointerMove={(e) => {
        if (!drag.current || e.buttons !== 1 || mode !== 'orbit') return
        const dx = e.clientX - drag.current.x
        drag.current.x = e.clientX
        drag.current.moved += Math.abs(dx)
        target.current += dx * 0.006
        lastInput.current = performance.now() + 1e9
      }}
      onPointerUp={() => {
        if (drag.current && drag.current.moved > 6) {
          target.current = Math.round(target.current / step) * step  // snap to a card
          lastInput.current = performance.now() + 2500
        }
        setTimeout(() => { drag.current = null }, 0)
      }}
      data-cursor
    >
      {quality === 'off' ? fallback : (
        <Boundary fallback={fallback}>
          <Canvas dpr={quality === 'high' ? [1, 2] : [1, 1.25]} camera={{ position: [0, 0.3, 6], fov: 42 }} gl={{ antialias: true, alpha: true }}>
            <fog attach="fog" args={[bg, 7, 18]} />
            <Suspense fallback={null}>
              <Cards items={items} mode={mode} accent={accent} focus={focus} target={target} lastInput={lastInput} onActive={setActive} onPick={pick} />
              <Floor bg={bg} />
            </Suspense>
          </Canvas>
        </Boundary>
      )}

      {/* ---- overlay UI */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 md:p-6">
        <div className="pointer-events-auto glass flex items-center gap-1 rounded-full p-1">
          {([['orbit', Orbit, t('v3d.orbit')], ['exploded', Grid3x3, t('v3d.exploded')]] as const).map(([m, Icon, label]) => (
            <button key={m} onClick={() => { setMode(m); setFocus(false) }}
              className={cx('relative isolate flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors', mode === m ? 'text-[#07080A]' : 'text-fg/70 hover:text-fg')}>
              {mode === m && <motion.span layoutId={`studio-mode-${fullscreen ? 'f' : 'i'}`} className="absolute inset-0 -z-10 rounded-full" style={{ background: accent }} />}
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
        <div className="pointer-events-auto flex gap-2">
          {onExpand && <button onClick={onExpand} aria-label={t('v3d.full')} title={t('v3d.full')} className="glass grid h-10 w-10 place-items-center rounded-full"><Expand size={16} /></button>}
          {onClose && <button onClick={onClose} aria-label={t('v3d.close')} className="glass grid h-10 w-10 place-items-center rounded-full"><X size={18} /></button>}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 md:p-6">
        <AnimatePresence mode="wait">
          {mode === 'orbit' && cur && (
            <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-center">
              <div className="font-display text-lg font-semibold capitalize md:text-xl">{cur.label}</div>
              {cur.credit && (
                <div className="mt-0.5 text-[11px] text-muted">
                  {cur.credit.page ? <a className="pointer-events-auto underline underline-offset-2" href={cur.credit.page} target="_blank" rel="noreferrer">{cur.credit.source}</a> : cur.credit.source}
                  {' · '}{cur.credit.license}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="pointer-events-auto glass flex items-center gap-3 rounded-full p-1.5">
          <button onClick={() => go(-1)} aria-label="Previous" className="grid h-9 w-9 place-items-center rounded-full hover:bg-card"><ChevronLeft size={18} /></button>
          <div className="flex items-center gap-1.5">
            {items.map((_, i) => (
              <button key={i} onClick={() => pick(i)} aria-label={`${i + 1}`} className="h-1.5 rounded-full transition-all"
                style={{ width: i === active ? 22 : 6, background: i === active ? accent : 'var(--line)' }} />
            ))}
          </div>
          <span className="font-mono text-[11px] text-muted">{String(active + 1).padStart(2, '0')}/{String(n).padStart(2, '0')}</span>
          <button onClick={() => go(1)} aria-label="Next" className="grid h-9 w-9 place-items-center rounded-full hover:bg-card"><ChevronRight size={18} /></button>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted"><Move3d size={12} /> {t('v3d.hint')}</div>
      </div>
    </div>
  )
}
