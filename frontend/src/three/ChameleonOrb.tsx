import { useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { noise3 } from './glsl'
import { useSettings, useReducedMotion } from '../lib/store'

const vertex = /* glsl */ `
uniform float uTime; uniform float uDistort; uniform float uFreq; uniform vec2 uMouse;
varying vec3 vPos; varying float vNoise; varying vec3 vWorld;
${noise3}
void main(){
  vec3 p = position;
  float n = fbm(p * uFreq + vec3(uTime * 0.18, uTime * 0.12, uMouse.x * 0.6));
  float bulge = smoothstep(0.6, 0.0, distance(normalize(p).xy, uMouse * 0.9)) * 0.18;
  p += normal * (n * uDistort + bulge);
  vNoise = n; vPos = p;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragment = /* glsl */ `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uTime; uniform float uScales;
varying vec3 vPos; varying float vNoise; varying vec3 vWorld;
void main(){
  vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  float band = smoothstep(-0.55, 0.65, vNoise + 0.25 * sin(uTime * 0.4 + vPos.y * 2.0));
  vec3 col = mix(uA, uB, band);
  col = mix(col, uC, fres * 0.85);
  // chameleon "scales": a fine cellular shimmer driven by the noise field
  float scales = smoothstep(0.35, 0.5, abs(fract(vNoise * 14.0 + uTime * 0.05) - 0.5)) * uScales;
  col *= 0.86 + 0.14 * scales;
  vec3 L = normalize(vec3(0.6, 0.8, 0.9));
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);
  col = col * (0.45 + 0.65 * diff) + spec * 0.35 + fres * uC * 0.35;
  gl_FragColor = vec4(col, 1.0);
}`

export interface OrbProps {
  colors: [string, string, string]
  distort?: number
  freq?: number
  progress?: MutableRefObject<number>
  scale?: number
}

function Orb({ colors, distort = 0.32, freq = 1.1, progress, scale = 1 }: OrbProps) {
  const mesh = useRef<THREE.Mesh>(null)
  const quality = useSettings((s) => s.quality)
  const reduced = useReducedMotion()
  const { pointer } = useThree()
  const target = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uDistort: { value: distort }, uFreq: { value: freq }, uScales: { value: 1 },
      uMouse: { value: new THREE.Vector2() },
      uA: { value: new THREE.Color(colors[0]) }, uB: { value: new THREE.Color(colors[1]) }, uC: { value: new THREE.Color(colors[2]) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useFrame((_, dt) => {
    const u = uniforms
    const speed = reduced ? 0.15 : 1
    u.uTime.value += dt * speed
    u.uMouse.value.lerp(new THREE.Vector2(pointer.x, pointer.y), 0.05)
    // colours glide toward their targets — the chameleon never snaps
    u.uA.value.lerp(target[0], 0.03); u.uB.value.lerp(target[1], 0.03); u.uC.value.lerp(target[2], 0.03)
    const p = progress?.current ?? 0
    u.uDistort.value = THREE.MathUtils.lerp(u.uDistort.value, distort + p * 0.25, 0.08)
    if (mesh.current) {
      mesh.current.rotation.y += dt * 0.12 * speed
      mesh.current.rotation.x = THREE.MathUtils.lerp(mesh.current.rotation.x, pointer.y * 0.3, 0.04)
      const s = scale * (1 - p * 0.25)
      mesh.current.scale.setScalar(THREE.MathUtils.lerp(mesh.current.scale.x, s, 0.08))
    }
  })

  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[1, quality === 'high' ? 128 : 48]} />
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} />
    </mesh>
  )
}

export function ChameleonCanvas(props: OrbProps & { className?: string; fallback?: string }) {
  const quality = useSettings((s) => s.quality)
  if (quality === 'off') {
    return (
      <div className={props.className} aria-hidden>
        <div className="mx-auto aspect-square h-full max-h-full rounded-full blur-2xl" style={{ background: `radial-gradient(circle at 35% 35%, ${props.colors[0]}, ${props.colors[1]} 55%, ${props.colors[2]})` }} />
      </div>
    )
  }
  return (
    <div className={props.className} aria-hidden>
      <Canvas dpr={quality === 'high' ? [1, 2] : [1, 1.25]} camera={{ position: [0, 0, 3.4], fov: 40 }} gl={{ antialias: true, alpha: true }}>
        <Orb {...props} />
      </Canvas>
    </div>
  )
}
