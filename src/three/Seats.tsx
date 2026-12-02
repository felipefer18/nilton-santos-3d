import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { SECTORS, SECTOR_BY_ID, getSeats, type SectorId } from '../lib/stadium'
import { MATCH_BY_ID, isSectorOpen, seatKey, soldMask } from '../lib/commerce'
import { buildSeatGeometry, buildSeatLowGeometry } from './geometry'
import { nearestFree } from './pick'
import { seatLight } from './lightmap'

const WHITE = new THREE.Color('#e6e8ea')
const BLACK = new THREE.Color('#15161a')
const PREM = new THREE.Color('#2b2519')
const FREE = new THREE.Color('#25d48a')
const SOLD = new THREE.Color('#2a2c31')
const GOLD = new THREE.Color().setRGB(2.4, 1.7, 0.35)
const tmp = new THREE.Color()
const noRay = () => null
const instRay = THREE.InstancedMesh.prototype.raycast

export function Seats() {
  const quality = useStore((s) => s.quality)
  const geo = useMemo(() => buildSeatGeometry(quality === 'low'), [quality])
  const far = useMemo(buildSeatLowGeometry, [])
  return (
    <group>
      {SECTORS.map((d) => (
        <SectorSeats key={d.id} id={d.id} geo={geo} far={far} />
      ))}
    </group>
  )
}

function SectorSeats({ id, geo, far }: { id: SectorId; geo: THREE.BufferGeometry; far: THREE.BufferGeometry }) {
  const set = getSeats()[id]
  const def = SECTOR_BY_ID[id]
  const ref = useRef<THREE.InstancedMesh>(null)
  const material = useMemo(() => new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), [])
  const mode = useStore((s) => s.mode)
  const sectorId = useStore((s) => s.sectorId)
  const matchId = useStore((s) => s.matchId)
  const overrides = useStore((s) => s.overrides)
  const purchased = useStore((s) => s.purchased)
  const cart = useStore((s) => s.cart)
  const hover = useStore((s) => s.hoverSector === id && s.mode !== 'seat')
  const focusIdx = useStore((s) => (s.mode === 'seat' && s.sectorId === id ? s.focusIdx : null))
  const goSeat = useStore((s) => s.goSeat)
  const setHoverSeat = useStore((s) => s.setHoverSeat)

  const [light, setLight] = useState<Float32Array | null>(null)
  useEffect(() => { seatLight(set.uv).then(setLight).catch(() => {}) }, [set])

  const pick = mode === 'sector' && sectorId === id
  // cadeira detalhada só no setor onde a câmera está sentada
  const near = mode === 'seat' && sectorId === id
  useLayoutEffect(() => {
    if (ref.current) ref.current.geometry = near ? geo : far
  }, [near, geo, far])
  const open = isSectorOpen(MATCH_BY_ID[matchId], id, overrides)

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    for (let i = 0; i < set.count; i++) {
      o.position.set(set.pos[i * 3], set.pos[i * 3 + 1], set.pos[i * 3 + 2])
      o.rotation.set(0, set.yaw[i], 0)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
    m.computeBoundingBox()
  }, [set])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const mask = soldMask(MATCH_BY_ID[matchId], id)
    const inCart = new Set<number>()
    cart.forEach((c) => { if (c.sectorId === id && c.matchId === matchId) inCart.add(c.idx) })
    for (let i = 0; i < set.count; i++) {
      if (pick) {
        const sold = mask[i] || purchased.has(seatKey(matchId, id, i))
        if (inCart.has(i)) tmp.copy(GOLD)
        else if (!open) tmp.copy(SOLD)
        else tmp.copy(sold ? SOLD : FREE)
      } else {
        const b = set.base[i]
        tmp.copy(b === 0 ? WHITE : b === 1 ? BLACK : PREM).multiplyScalar(set.shade[i] * (light ? light[i] * 1.12 : 1))
        if (inCart.has(i)) tmp.copy(GOLD)
      }
      if (focusIdx === i) tmp.setRGB(0, 0, 0)
      m.setColorAt(i, tmp)
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [set, pick, matchId, purchased, cart, id, open, focusIdx, light])

  useLayoutEffect(() => {
    material.color.set(open ? '#ffffff' : '#a08a8a')
    if (hover) { material.emissive.set(def.accent); material.emissiveIntensity = 0.42 } else { material.emissive.set('#000000'); material.emissiveIntensity = 0 }
  }, [material, open, hover, def.accent])

  return (
    <instancedMesh
      ref={ref}
      args={[far, material, set.count]}
      raycast={pick ? instRay : noRay}
      onPointerMove={pick ? (e) => {
        e.stopPropagation()
        if (e.instanceId != null) setHoverSeat({ idx: e.instanceId, x: 0, y: 0 })
      } : undefined}
      onPointerOut={pick ? () => setHoverSeat(null) : undefined}
      onClick={pick ? (e) => {
        if (e.delta > 6) return
        e.stopPropagation()
        const i = nearestFree(id, e.point, e.camera.position)
        if (i >= 0) goSeat(i, id)
      } : undefined}
    />
  )
}
