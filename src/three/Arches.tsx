// Quatro arcos treliçados (um por lado) apoiados em pares de pilares nos cantos, como na foto aérea.
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { ringPt, wrap, ROOF_OUT_D, ROOF_RIM_D } from '../lib/stadium'
import { makeRods, roofY } from './geometry'

const CORNER = 0.66 // ângulo dos cantos
const PYLON_D = 62
const PYLON_TOP = 40

type Side = { a: number; b: number; out: [number, number]; bulge: number; h: number }
const SIDES: Side[] = [
  { a: CORNER, b: Math.PI - CORNER, out: [0, 1], bulge: 20, h: 26 }, // Oeste
  { a: -Math.PI + CORNER, b: -CORNER, out: [0, -1], bulge: 20, h: 26 }, // Leste
  { a: -CORNER, b: CORNER, out: [1, 0], bulge: 25, h: 22 }, // Norte
  { a: Math.PI - CORNER, b: Math.PI + CORNER, out: [-1, 0], bulge: 25, h: 22 }, // Sul
]

// pé do arco: o pilar do canto deslocado na direção do lado que ele sustenta
function foot(corner: number, toward: number) {
  const [x, z] = ringPt(corner, PYLON_D)
  const [x2, z2] = ringPt(corner + Math.sign(wrap(toward - corner)) * 0.03, PYLON_D)
  return new THREE.Vector3(x2 * 0.999 + x * 0.001, PYLON_TOP, z2 * 0.999 + z * 0.001)
}

export function Arches() {
  const { group, mats } = useMemo(() => {
    const g = new THREE.Group()
    const steel = new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.42, metalness: 0.2 })
    const rodMat = new THREE.MeshStandardMaterial({ color: '#e9ebee', roughness: 0.5, metalness: 0.2 })
    const cableMat = new THREE.MeshBasicMaterial({ color: '#d9dde2' })
    const roofAt = (phi: number, d: number) => {
      const [x, z] = ringPt(phi, d)
      return new THREE.Vector3(x, roofY((d - ROOF_RIM_D) / (ROOF_OUT_D - ROOF_RIM_D)) + 0.2, z)
    }

    for (const side of SIDES) {
      const mid = side.a + wrap(side.b - side.a) / 2
      const A = foot(side.a, mid), B = foot(side.b, mid)
      const N = 36
      const top: THREE.Vector3[] = [], l: THREE.Vector3[] = [], r: THREE.Vector3[] = []
      const along = new THREE.Vector3().subVectors(B, A).setY(0).normalize()
      const n = new THREE.Vector3(-along.z, 0, along.x)
      for (let i = 0; i <= N; i++) {
        const s = i / N
        const arc = 4 * s * (1 - s)
        const p = new THREE.Vector3().lerpVectors(A, B, s)
        p.x += side.out[0] * side.bulge * arc
        p.z += side.out[1] * side.bulge * arc
        p.y = PYLON_TOP + side.h * arc
        const w = 0.3 + 0.7 * Math.sqrt(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, s))))
        top.push(p.clone().add(new THREE.Vector3(0, 3 * w, 0)))
        l.push(p.clone().addScaledVector(n, 2.1 * w).add(new THREE.Vector3(0, -1.3 * w, 0)))
        r.push(p.clone().addScaledVector(n, -2.1 * w).add(new THREE.Vector3(0, -1.3 * w, 0)))
      }
      for (const chord of [top, l, r]) {
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chord), 120, 0.65, 6, false), steel))
      }
      const rods: [THREE.Vector3, THREE.Vector3][] = []
      for (let i = 0; i <= N; i++) {
        rods.push([top[i], l[i]], [top[i], r[i]], [l[i], r[i]])
        if (i < N) rods.push(i % 2 ? [top[i], l[i + 1]] : [l[i], top[i + 1]], i % 2 ? [top[i], r[i + 1]] : [r[i], top[i + 1]])
      }
      g.add(makeRods(rods, 0.22, rodMat))
      const cables: [THREE.Vector3, THREE.Vector3][] = []
      for (let i = 4; i <= N - 4; i += 2) {
        const p = l[i].clone().lerp(r[i], 0.5)
        const phi = Math.atan2(p.z, p.x)
        cables.push([p, roofAt(phi, 20)], [p, roofAt(phi, 52)])
      }
      g.add(makeRods(cables, 0.08, cableMat, 4))
    }

    // pares de pilares tubulares nos quatro cantos
    const collar = new THREE.CylinderGeometry(2.7, 2.7, 1.4, 18)
    const shaft = new THREE.CylinderGeometry(2.1, 2.4, PYLON_TOP, 18)
    for (const c of [CORNER, Math.PI - CORNER, Math.PI + CORNER, -CORNER]) {
      for (const dir of [-1, 1]) {
        const f = foot(c, c + dir)
        const pylon = new THREE.Mesh(shaft, steel)
        pylon.position.set(f.x, PYLON_TOP / 2, f.z)
        g.add(pylon)
        for (const y of [24, PYLON_TOP]) {
          const ring = new THREE.Mesh(collar, steel)
          ring.position.set(f.x, y, f.z)
          g.add(ring)
        }
      }
    }
    return { group: g, mats: [steel, rodMat, cableMat] as THREE.Material[] }
  }, [])

  // na visão de setor os arcos ficam translúcidos para não tapar as cadeiras;
  // com a cobertura "fantasma" os cabos quase somem para não poluir a imagem
  useFrame((_, dt) => {
    const st = useStore.getState()
    const full = st.mode === 'seat' || !st.introDone || st.roofVisible
    const sector = st.mode === 'sector'
    const targets = [sector ? 0.12 : 1, sector ? 0.12 : 1, sector ? 0.03 : full ? 1 : 0.12]
    const k = 1 - Math.exp(-dt * 4)
    mats.forEach((m, i) => {
      m.opacity += (targets[i] - m.opacity) * k
      if (Math.abs(m.opacity - targets[i]) < 0.004) m.opacity = targets[i]
      m.transparent = m.opacity < 0.995
      m.depthWrite = m.opacity > 0.9
    })
  })
  return <primitive object={group} />
}
