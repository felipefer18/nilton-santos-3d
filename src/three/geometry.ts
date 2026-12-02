import * as THREE from 'three'
import {
  NB, SUB, U0, DU, profile, ringPt, shadeAt, hash32,
  ROOF_RIM_Y, ROOF_OUT_Y, type Tag, type Seg,
} from '../lib/stadium'

const COL = {
  tread: new THREE.Color('#cfccc2'),
  riser: new THREE.Color('#a9a69d'),
  wall: new THREE.Color('#2f3034'),
  back: new THREE.Color('#8a8884'),
  deckTread: new THREE.Color('#b9b3a4'),
  deckRiser: new THREE.Color('#8a8578'),
  aisle: new THREE.Color('#ebe8de'),
}

const profCache = new Map<number, Seg[]>()
function prof(phi: number) {
  const k = Math.round(phi * 1e5)
  let p = profCache.get(k)
  if (!p) { p = profile(phi); profCache.set(k, p) }
  return p
}
const P = (phi: number, d: number, y: number, out: number[]) => {
  const [x, z] = ringPt(phi, d)
  out.push(x, y, z)
}

export function buildTerrace(blocks: number[], tags: Tag[], aisle = false): THREE.BufferGeometry {
  const pos: number[] = []
  const col: number[] = []
  const uv: number[] = [] // u = ângulo, v = trecho do perfil (usado pelo mapa de sombras do Blender)
  let q = 0
  const c = new THREE.Color()
  const push = (phi0: number, phi1: number, s0: Seg, s1: Seg, tint: THREE.Color | null, s: number, ns: number) => {
    const u0 = (phi0 - U0) / (Math.PI * 2), u1 = (phi1 - U0) / (Math.PI * 2)
    const v0 = s / ns, v1 = (s + 1) / ns
    uv.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0)
    const a: number[] = [], b: number[] = [], cc: number[] = [], dd: number[] = []
    P(phi0, s0.d0, s0.y0, a); P(phi0, s0.d1, s0.y1, b)
    P(phi1, s1.d1, s1.y1, cc); P(phi1, s1.d0, s1.y0, dd)
    pos.push(...a, ...b, ...cc, ...a, ...cc, ...dd)
    let base: THREE.Color
    if (tint) base = tint
    else if (s0.tag === 'wall') base = COL.wall
    else if (s0.tag === 'back') base = COL.back
    else if (s0.tag === 'deck') base = s0.kind === 'tread' ? COL.deckTread : COL.deckRiser
    else base = s0.kind === 'tread' ? COL.tread : COL.riser
    const dm = (s0.d0 + s0.d1) * 0.5
    const f = shadeAt(dm) * (0.95 + 0.1 * hash32(q++ * 13 + 5))
    c.copy(base).multiplyScalar(s0.tag === 'back' || s0.tag === 'wall' ? Math.min(1, f) : f)
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b)
  }
  if (aisle) {
    const w = 0.0058
    for (let j = 0; j < NB; j++) {
      const phiC = U0 + j * DU
      const p0 = prof(phiC - w), p1 = prof(phiC + w)
      for (let s = 0; s < p0.length; s++) {
        if (!tags.includes(p0[s].tag)) continue
        if (Math.abs(p0[s].d1 - p0[s].d0) + Math.abs(p0[s].y1 - p0[s].y0) < 1e-4) continue
        push(phiC - w, phiC + w, p0[s], p1[s], COL.aisle, s, p0.length)
      }
    }
  } else {
    for (const j of blocks) {
      for (let cI = 0; cI < SUB; cI++) {
        const phi0 = U0 + (j + cI / SUB) * DU
        const phi1 = U0 + (j + (cI + 1) / SUB) * DU
        const p0 = prof(phi0), p1 = prof(phi1)
        for (let s = 0; s < p0.length; s++) {
          if (!tags.includes(p0[s].tag)) continue
          const len0 = Math.abs(p0[s].d1 - p0[s].d0) + Math.abs(p0[s].y1 - p0[s].y0)
          const len1 = Math.abs(p1[s].d1 - p1[s].d0) + Math.abs(p1[s].y1 - p1[s].y0)
          if (len0 + len1 < 1e-4) continue
          push(phi0, phi1, p0[s], p1[s], null, s, p0.length)
        }
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

// altura da cobertura (t = 0 no aro interno, 1 na borda)
export function roofY(t: number) {
  return ROOF_RIM_Y + (ROOF_OUT_Y - ROOF_RIM_Y) * t + 1.3 * Math.sin(Math.PI * t)
}
// versão de longe: só um plano de assento e um de encosto (4 triângulos)
export function buildSeatLowGeometry(): THREE.BufferGeometry {
  const seat = new THREE.PlaneGeometry(0.4, 0.42); seat.rotateX(-Math.PI / 2); seat.translate(0, 0.45, 0.02)
  const back = new THREE.PlaneGeometry(0.4, 0.44); back.rotateX(-0.18); back.translate(0, 0.66, -0.19)
  const merged = mergeGeos([seat, back])
  seat.dispose(); back.dispose()
  return merged
}

// cadeira: assento + encosto (dois blocos) apontando para +z local
export function buildSeatGeometry(simple: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const base = new THREE.BoxGeometry(0.4, 0.07, 0.4); base.translate(0, 0.42, 0.02)
  parts.push(base)
  const back = new THREE.BoxGeometry(0.4, 0.42, 0.06)
  back.rotateX(-0.18); back.translate(0, 0.66, -0.2)
  parts.push(back)
  if (!simple) {
    const leg = new THREE.BoxGeometry(0.06, 0.4, 0.06); leg.translate(0, 0.2, -0.15)
    parts.push(leg)
  }
  const merged = mergeGeos(parts)
  parts.forEach((p) => p.dispose())
  return merged
}
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = []
  for (const g of list) {
    const gi = g.index ? g.toNonIndexed() : g
    pos.push(...(gi.getAttribute('position').array as ArrayLike<number> as number[]))
    nor.push(...(gi.getAttribute('normal').array as ArrayLike<number> as number[]))
  }
  const m = new THREE.BufferGeometry()
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return m
}

// conjunto de hastes (cilindros) instanciadas entre pares de pontos
export function makeRods(pairs: [THREE.Vector3, THREE.Vector3][], radius: number, material: THREE.Material, seg = 5) {
  const geo = new THREE.CylinderGeometry(radius, radius, 1, seg, 1, false)
  const mesh = new THREE.InstancedMesh(geo, material, pairs.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  pairs.forEach(([a, b], i) => {
    dir.subVectors(b, a)
    const len = dir.length()
    mid.addVectors(a, b).multiplyScalar(0.5)
    q.setFromUnitVectors(up, dir.normalize())
    s.set(1, len, 1)
    m.compose(mid, q, s)
    mesh.setMatrixAt(i, m)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.frustumCulled = false
  return mesh
}
