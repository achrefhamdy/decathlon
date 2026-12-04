import { useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { noise3 } from './glsl'
import { useSettings, useReducedMotion } from '../lib/store'

/* An endless gravel landscape drawn as glowing contour lines — the "terrain" mood.
   The surface flows toward the camera; scroll lifts the camera into a bird's-eye view. */

const vertex = /* glsl */ `
uniform float uTime; uniform float uAmp;
varying float vH; varying vec3 vWorld; varying float vDist;
${noise3}
void main(){
  vec3 p = position;
  vec2 q = p.xy * 0.11 + vec2(0.0, uTime * 0.045);
  float h = fbm(vec3(q, 0.0)) * uAmp;
  h += smoothstep(3.5, 0.0, abs(p.x)) * -0.6;           // a valley = the trail
  p.z += h;
  vH = h;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vec4 mv = viewMatrix * world;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`

const fragment = /* glsl */ `
uniform vec3 uLine; uniform vec3 uLine2; uniform vec3 uBg; uniform float uDensity;
varying float vH; varying vec3 vWorld; varying float vDist;
void main(){
  float k = vH * uDensity;
  float f = abs(fract(k) - 0.5);
  float w = fwidth(k) * 1.2;
  float line = 1.0 - smoothstep(0.0, w, f - 0.5 + w);
  float major = 1.0 - smoothstep(0.0, w * 1.6, abs(fract(k / 5.0) - 0.5) - 0.5 + w * 1.6);
  vec3 col = mix(uLine2, uLine, smoothstep(-0.6, 1.4, vH));
  float fog = smoothstep(32.0, 6.0, vDist);
  float a = (line * 0.55 + major * 0.9) * fog;
  gl_FragColor = vec4(mix(uBg, col, a), 1.0);
}`

function Terrain({ line, line2, bg, progress }: { line: string; line2: string; bg: string; progress?: MutableRefObject<number> }) {
  const reduced = useReducedMotion()
  const quality = useSettings((s) => s.quality)
  const { camera, pointer } = useThree()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uAmp: { value: 2.4 }, uDensity: { value: 3.2 },
      uLine: { value: new THREE.Color(line) }, uLine2: { value: new THREE.Color(line2) }, uBg: { value: new THREE.Color(bg) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const targets = useMemo(() => [new THREE.Color(line), new THREE.Color(line2), new THREE.Color(bg)], [line, line2, bg])

  useFrame((_, dt) => {
    uniforms.uTime.value += dt * (reduced ? 0.1 : 1)
    uniforms.uLine.value.lerp(targets[0], 0.05)
    uniforms.uLine2.value.lerp(targets[1], 0.05)
    uniforms.uBg.value.lerp(targets[2], 0.08)
    const p = progress?.current ?? 0
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.8, 0.03)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 2.2 + p * 7 + pointer.y * 0.3, 0.06)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, 7 - p * 3, 0.06)
    camera.lookAt(0, 0, -8 + p * 6)
  })

  const seg = quality === 'high' ? 260 : 120
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.4, -10]}>
      <planeGeometry args={[60, 50, seg, seg]} />
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} extensions={{ derivatives: true } as never} />
    </mesh>
  )
}

function Dust({ color }: { color: string }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const a = new Float32Array(600 * 3)
    for (let i = 0; i < 600; i++) {
      a[i * 3] = (Math.random() - 0.5) * 30
      a[i * 3 + 1] = Math.random() * 6
      a[i * 3 + 2] = -Math.random() * 30 + 4
    }
    return a
  }, [])
  useFrame((_, dt) => {
    if (!ref.current) return
    const pos = ref.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      let z = pos.getZ(i) + dt * 1.2
      if (z > 6) z = -26
      pos.setZ(i, z)
    }
    pos.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.04} color={color} transparent opacity={0.7} sizeAttenuation />
    </points>
  )
}

export function TerrainCanvas({ line, line2, bg, progress, className }: { line: string; line2: string; bg: string; progress?: MutableRefObject<number>; className?: string }) {
  const quality = useSettings((s) => s.quality)
  if (quality === 'off') {
    return <div className={`${className} topo`} style={{ background: `radial-gradient(ellipse at 50% 120%, ${line}33, transparent 60%), ${bg}` }} aria-hidden />
  }
  return (
    <div className={className} aria-hidden>
      <Canvas dpr={quality === 'high' ? [1, 1.75] : [1, 1]} camera={{ position: [0, 2.2, 7], fov: 55 }} gl={{ antialias: true }}>
        <color attach="background" args={[bg]} />
        <Terrain line={line} line2={line2} bg={bg} progress={progress} />
        {quality === 'high' && <Dust color={line} />}
      </Canvas>
    </div>
  )
}
