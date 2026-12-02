import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Sky, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { makeInfieldTexture, makeLedTexture, makePracticePitch } from './textures'
import { shadowTexture, GROUND_URL } from './lightmap'

const noRay = () => null

export function Field() {
  const quality = useStore((s) => s.quality)
  const tex = useMemo(() => makeInfieldTexture(quality), [quality])
  const led = useMemo(() => { const t = makeLedTexture(); t.repeat.set(8, 1); return t }, [])
  const led2 = useMemo(() => { const t = makeLedTexture(); t.repeat.set(5, 1); return t }, [])
  const goalMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#ffffff' }), [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} raycast={noRay}>
        <planeGeometry args={[190, 126]} />
        <meshLambertMaterial map={tex} />
      </mesh>
      {/* sombra da estrutura sobre o gramado e a pista */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} raycast={noRay}>
        <planeGeometry args={[190, 126]} />
        <meshBasicMaterial map={shadowTexture(GROUND_URL)} blending={THREE.MultiplyBlending} premultipliedAlpha transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.5, s * 39.5]} raycast={noRay}>
          <boxGeometry args={[112, 1, 0.12]} />
          <meshBasicMaterial map={led} toneMapped={false} color="#d8d8d8" />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 58.5, 0.5, 0]} raycast={noRay}>
          <boxGeometry args={[0.12, 1, 72]} />
          <meshBasicMaterial map={led2} toneMapped={false} color="#d8d8d8" />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 52.5, 0, 0]} raycast={noRay}>
          {[-3.66, 3.66].map((z) => (
            <mesh key={z} position={[0, 1.22, z]} material={goalMat} raycast={noRay}>
              <cylinderGeometry args={[0.06, 0.06, 2.44, 8]} />
            </mesh>
          ))}
          <mesh position={[0, 2.44, 0]} rotation-x={Math.PI / 2} material={goalMat} raycast={noRay}>
            <cylinderGeometry args={[0.06, 0.06, 7.32, 8]} />
          </mesh>
          <mesh position={[s * 1, 1.22, 0]} raycast={noRay}>
            <boxGeometry args={[2, 2.44, 7.32, 4, 5, 14]} />
            <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function Surroundings() {
  const night = useStore((s) => s.night)
  const practice = useMemo(() => makePracticePitch(), [])
  const { blocks, hills } = useMemo(() => {
    const r = mulberry(7)
    const pal = ['#8e9095', '#a29d94', '#b6a78e', '#7d8791', '#9b8f86', '#c2bdb2', '#8a7f78']
    const out: { p: THREE.Vector3; s: THREE.Vector3; c: THREE.Color }[] = []
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2
      const d = 215 + Math.pow(r(), 0.8) * 520
      const x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d
      if (Math.hypot(x + 215, z - 45) < 95) continue
      const w = 16 + r() * 28, dp = 16 + r() * 26, h = 10 + Math.pow(r(), 2) * 70
      out.push({ p: new THREE.Vector3(x, h / 2, z), s: new THREE.Vector3(w, h, dp), c: new THREE.Color(pal[Math.floor(r() * pal.length)]).multiplyScalar(0.8 + r() * 0.3) })
    }
    const hl: { p: THREE.Vector3; s: THREE.Vector3; c: THREE.Color }[] = []
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + r() * 0.3
      const d = 1050 + r() * 350
      const w = 260 + r() * 260, h = 120 + r() * 220
      hl.push({ p: new THREE.Vector3(Math.cos(a) * d, h * 0.18, Math.sin(a) * d), s: new THREE.Vector3(w, h, w), c: new THREE.Color(i % 3 === 0 ? '#41624f' : '#385548').multiplyScalar(0.85 + r() * 0.3) })
    }
    return { blocks: out, hills: hl }
  }, [])
  const bm = useMemo(() => new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), blocks.length), [blocks])
  const hm = useMemo(() => new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), hills.length), [hills])
  useEffect(() => {
    const o = new THREE.Object3D()
    blocks.forEach((b, i) => { o.position.copy(b.p); o.scale.copy(b.s); o.rotation.set(0, 0, 0); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); bm.setColorAt(i, b.c) })
    bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true
    hills.forEach((b, i) => { o.position.copy(b.p); o.scale.copy(b.s); o.updateMatrix(); hm.setMatrixAt(i, o.matrix); hm.setColorAt(i, b.c) })
    hm.instanceMatrix.needsUpdate = true; if (hm.instanceColor) hm.instanceColor.needsUpdate = true
  }, [bm, hm, blocks, hills])
  useEffect(() => {
    const m = bm.material as THREE.MeshLambertMaterial
    m.emissive.set(night ? '#ffc977' : '#000000'); m.emissiveIntensity = night ? 0.16 : 0
  }, [night, bm])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.1} raycast={noRay}>
        <circleGeometry args={[2600, 48]} />
        <meshLambertMaterial color={night ? '#1d2026' : '#4a4d52'} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02} raycast={noRay}>
        <circleGeometry args={[185, 96]} />
        <meshLambertMaterial color={night ? '#2d2f35' : '#7a7873'} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0.12]} position={[-215, 0.05, 45]} raycast={noRay}>
        <planeGeometry args={[125, 82]} />
        <meshLambertMaterial map={practice} />
      </mesh>
      <primitive object={bm} />
      <primitive object={hm} />
    </group>
  )
}

export function Atmosphere() {
  const night = useStore((s) => s.night)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    // o objeto de névoa é reaproveitado: só mudam os valores
    const fog = (scene.fog as THREE.FogExp2 | null) ?? (scene.fog = new THREE.FogExp2('#c3d2e2', 0.0005))
    ;(fog as THREE.FogExp2).color.set(night ? '#070a16' : '#c3d2e2')
    ;(fog as THREE.FogExp2).density = night ? 0.00055 : 0.0005
    scene.background = new THREE.Color(night ? '#04060d' : '#c3d2e2')
  }, [night, scene])
  return (
    <>
      <hemisphereLight args={night ? ['#7f90c8', '#232738', 1.45] : ['#dce9ff', '#827c70', 1.5]} />
      <directionalLight position={night ? [40, 300, 60] : [160, 260, -100]} intensity={night ? 2.9 : 2.7} color={night ? '#e6eeff' : '#fff0d6'} />
      <directionalLight position={[-120, 120, -80]} intensity={night ? 0.9 : 0} color="#7f93d6" />
      <group visible={night}>
        <Stars radius={2600} depth={60} count={1500} factor={9} fade />
      </group>
      <group visible={!night}>
        <Sky distance={4200} sunPosition={[160, 120, -100]} turbidity={4.5} rayleigh={1.5} mieCoefficient={0.004} mieDirectionalG={0.86} />
      </group>
    </>
  )
}
