import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { MotionValue } from 'motion/react'
import { useSettings, useReducedMotion } from '../lib/store'

/* Room 2046 — the product as a memory made of light. Each pixel of the product photo becomes a particle
   (white packshot backgrounds are dropped). Particles gather from a dust cloud, breathe, flee the pointer,
   and drift away as the visitor scrolls: "vos souvenirs du futur commencent déjà à s'effacer". */

interface Cloud { pos: Float32Array; start: Float32Array; col: Float32Array; rnd: Float32Array; count: number; aspect: number }

async function sample(src: string, side: number): Promise<Cloud> {
  const im = new Image()
  im.crossOrigin = 'anonymous'
  im.src = src
  await im.decode()
  const aspect = im.naturalWidth / im.naturalHeight
  const w = aspect >= 1 ? side : Math.round(side * aspect)
  const h = aspect >= 1 ? Math.round(side / aspect) : side
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(im, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data   // throws on a tainted canvas → caller falls back
  const pos: number[] = [], col: number[] = [], start: number[] = [], rnd: number[] = []
  const scale = 4.2 / Math.max(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      const r = d[k] / 255, gg = d[k + 1] / 255, b = d[k + 2] / 255, a = d[k + 3] / 255
      if (a < 0.4 || (r > 0.9 && gg > 0.9 && b > 0.9)) continue     // packshot background
      const lum = 0.299 * r + 0.587 * gg + 0.114 * b
      pos.push((x - w / 2) * scale, -(y - h / 2) * scale, (0.5 - lum) * 0.5)
      col.push(r, gg, b)
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), rad = 4 + Math.random() * 5
      start.push(Math.sin(ph) * Math.cos(th) * rad, Math.sin(ph) * Math.sin(th) * rad, Math.cos(ph) * rad - 2)
      rnd.push(Math.random())
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), start: new Float32Array(start), rnd: new Float32Array(rnd), count: rnd.length, aspect }
}

const vert = /* glsl */ `
  uniform float uTime, uForm, uFade, uSize, uRatio;
  uniform vec2 uMouse;
  attribute vec3 aStart;
  attribute vec3 aColor;
  attribute float aRnd;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float f = smoothstep(0.0, 1.0, clamp(uForm * 1.6 - aRnd * 0.6, 0.0, 1.0));
    vec3 p = mix(aStart, position, f);
    p.z += sin(uTime * 0.9 + position.x * 2.3 + position.y * 1.7) * 0.05;
    p.x += sin(uTime * 0.6 + aRnd * 30.0) * 0.012;
    // the memory fades: particles rise and scatter with scroll
    p += vec3(sin(aRnd * 47.0 + uTime * 0.3) * 1.4, 0.8 + aRnd * 3.0, cos(aRnd * 31.0) * 1.6) * uFade * (0.4 + aRnd);
    vec2 dm = p.xy - uMouse;
    float dl = length(dm);
    p.xy += normalize(dm + 1e-4) * max(0.0, 0.7 - dl) * 0.55 * f;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uRatio * (0.55 + aRnd * 0.9) / -mv.z;
    vColor = aColor;
    vAlpha = (0.35 + 0.65 * f) * (1.0 - uFade * (0.5 + aRnd * 0.7));
  }`
const frag = /* glsl */ `
  uniform float uGlow;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(vColor * uGlow, a);
  }`

function Points({ cloud, dark, fade }: { cloud: Cloud; dark: boolean; fade?: MotionValue<number> }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const group = useRef<THREE.Group>(null)
  const reduced = useReducedMotion()
  const { pointer, viewport, gl } = useThree()
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(cloud.pos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(cloud.start, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(cloud.col, 3))
    g.setAttribute('aRnd', new THREE.BufferAttribute(cloud.rnd, 1))
    return g
  }, [cloud])
  useEffect(() => () => geo.dispose(), [geo])
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uForm: { value: reduced ? 1 : 0 }, uFade: { value: 0 }, uSize: { value: 26 },
    uRatio: { value: Math.min(gl.getPixelRatio(), 2) }, uMouse: { value: new THREE.Vector2(99, 99) }, uGlow: { value: dark ? 1.25 : 0.95 },
  }), [gl, dark, reduced])

  useFrame((s, dt) => {
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value += dt
    u.uForm.value = Math.min(1, u.uForm.value + dt * 0.42)
    u.uFade.value += ((fade?.get() ?? 0) - u.uFade.value) * Math.min(1, dt * 6)
    u.uMouse.value.set((pointer.x * viewport.width) / 2, (pointer.y * viewport.height) / 2)
    if (group.current && !reduced) group.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.25) * 0.28 + pointer.x * 0.15
  })
  return (
    <group ref={group}>
      <points geometry={geo}>
        <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false}
          blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
      </points>
    </group>
  )
}

export function ParticleMemory({ src, dark, fade, className, fallback }: { src: string; dark: boolean; fade?: MotionValue<number>; className?: string; fallback: React.ReactNode }) {
  const quality = useSettings((s) => s.quality)
  const [cloud, setCloud] = useState<Cloud | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (quality === 'off') return
    let live = true
    setCloud(null); setFailed(false)
    sample(src, quality === 'high' ? 220 : 140).then((c) => { if (live) (c.count > 200 ? setCloud(c) : setFailed(true)) }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [src, quality])
  if (quality === 'off' || failed) return <>{fallback}</>
  return (
    <div className={className}>
      {cloud && (
        <Canvas dpr={quality === 'high' ? [1, 2] : [1, 1.25]} camera={{ position: [0, 0, 5.6], fov: 42 }} gl={{ antialias: false, alpha: true }}>
          <Points cloud={cloud} dark={dark} fade={fade} />
        </Canvas>
      )}
    </div>
  )
}
