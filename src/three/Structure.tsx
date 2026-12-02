import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import {
  NB, SECTORS, B0, ringPt, ROOF_OUT_D, ROOF_RIM_D, ROOF_RIM_Y, FACADE_D, type SectorDef,
} from '../lib/stadium'
import { buildFacade, buildRoof, buildTerrace, makeRods, roofY } from './geometry'
import { makeFacadeTexture, makeRoofTexture } from './textures'
import { nearestFree } from './pick'

const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)
const noRay = () => null
const meshRay = THREE.Mesh.prototype.raycast

// ---------- degraus ----------
export function Terraces() {
  const mode = useStore((s) => s.mode)
  const hoverSector = useStore((s) => s.hoverSector)
  const setHover = useStore((s) => s.setHoverSector)
  const goSector = useStore((s) => s.goSector)

  const common = useMemo(() => {
    const boxBlocks = new Set([...range(10, 18), ...range(31, 37)])
    const deckBlocks = range(0, NB).filter((b) => !boxBlocks.has(b))
    return [buildTerrace(range(0, NB), ['wall', 'back']), buildTerrace(deckBlocks, ['deck']), buildTerrace([], ['lower', 'upper', 'deck'], true)]
  }, [])
  const meshes = useMemo(() => SECTORS.map((d) => ({ d, geo: buildTerrace(range(d.blocks[0], d.blocks[1]), d.tags) })), [])
  const commonMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), [])
  const aisleMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), [])

  return (
    <group>
      <mesh geometry={common[0]} material={commonMat} raycast={noRay} />
      <mesh geometry={common[1]} material={commonMat} raycast={noRay} />
      <mesh geometry={common[2]} material={aisleMat} raycast={noRay} />
      {meshes.map(({ d, geo }) => (
        <SectorTerrace key={d.id} def={d} geo={geo} hover={hoverSector === d.id} active={mode !== 'seat'} setHover={setHover} goSector={goSector} />
      ))}
    </group>
  )
}

function SectorTerrace({ def, geo, hover, active, setHover, goSector }: {
  def: SectorDef; geo: THREE.BufferGeometry; hover: boolean; active: boolean
  setHover: (id: SectorDef['id'] | null) => void; goSector: (id: SectorDef['id']) => void
}) {
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), [])
  useEffect(() => {
    if (hover) { mat.emissive.set(def.accent); mat.emissiveIntensity = 0.3 } else { mat.emissive.set('#000'); mat.emissiveIntensity = 0 }
  }, [hover, mat, def.accent])
  return (
    <mesh
      geometry={geo}
      material={mat}
      raycast={active ? meshRay : noRay}
      onPointerOver={(e) => { e.stopPropagation(); setHover(def.id); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { setHover(null); document.body.style.cursor = '' }}
      onClick={(e) => {
        if (e.delta > 6) return
        e.stopPropagation()
        document.body.style.cursor = ''
        const st = useStore.getState()
        if (st.mode === 'sector' && st.sectorId === def.id) {
          const i = nearestFree(def.id, e.point, e.camera.position)
          if (i >= 0) st.goSeat(i, def.id)
        } else goSector(def.id)
      }}
    />
  )
}

// ---------- cobertura, fachada e estrutura ----------
const STEEL = '#dfe3e8'

export function Roof() {
  const facadeGeo = useMemo(() => buildFacade(), [])
  const roofGeo = useMemo(() => buildRoof(), [])
  const facadeTex = useMemo(() => {
    const t = makeFacadeTexture(); t.repeat.set(1, 1); return t
  }, [])
  const roofTex = useMemo(() => makeRoofTexture(), [])
  const facadeMat = useRef<THREE.MeshLambertMaterial>(null)
  const roofMat = useRef<THREE.MeshStandardMaterial>(null)

  const skeleton = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.5, metalness: 0.25, transparent: true })
    const beams: [THREE.Vector3, THREE.Vector3][] = []
    const N = 150
    const v = (phi: number, d: number, y: number) => { const [x, z] = ringPt(phi, d); return new THREE.Vector3(x, y, z) }
    for (let i = 0; i < N; i++) {
      const phi = (i / N) * Math.PI * 2
      beams.push([v(phi, ROOF_RIM_D, roofY(0) - 0.4), v(phi, ROOF_OUT_D - 1, roofY(0.97) - 0.4)])
    }
    // treliça do aro interno
    const rim: [THREE.Vector3, THREE.Vector3][] = []
    const M = 170
    for (let i = 0; i < M; i++) {
      const p0 = (i / M) * Math.PI * 2, p1 = ((i + 1) / M) * Math.PI * 2
      rim.push([v(p0, ROOF_RIM_D, ROOF_RIM_Y - 0.6), v(p0, ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2)])
      rim.push([v(p0, ROOF_RIM_D, ROOF_RIM_Y - 0.6), v(p1, ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2)])
    }
    const tube = (d: number, y: number, r: number) => {
      const pts = Array.from({ length: 220 }, (_, i) => v((i / 220) * Math.PI * 2, d, y))
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 360, r, 6, true)
    }
    const g = new THREE.Group()
    g.add(makeRods(beams, 0.2, mat))
    g.add(makeRods(rim, 0.14, mat))
    for (const [d, y, r] of [[ROOF_RIM_D, ROOF_RIM_Y - 0.6, 0.55], [ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2, 0.5], [26, roofY(0.29) - 0.5, 0.3], [38, roofY(0.57) - 0.5, 0.3]] as const) {
      g.add(new THREE.Mesh(tube(d, y, r), mat))
    }
    // holofotes ao longo do aro
    const lampMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const lampGeo = new THREE.BoxGeometry(1.4, 0.7, 0.5)
    const L = 130
    const lm = new THREE.InstancedMesh(lampGeo, lampMat, L)
    const o = new THREE.Object3D()
    for (let i = 0; i < L; i++) {
      const phi = (i / L) * Math.PI * 2
      const [x, z] = ringPt(phi, ROOF_RIM_D - 1.2)
      o.position.set(x, ROOF_RIM_Y + 1.3, z)
      o.lookAt(0, 6, 0)
      o.updateMatrix()
      lm.setMatrixAt(i, o.matrix)
    }
    lm.frustumCulled = false
    g.add(lm)
    return { group: g, mat, lampMat }
  }, [])

  const night = useStore((s) => s.night)
  useEffect(() => {
    skeleton.lampMat.color.set(night ? '#ffffff' : '#9a9da3')
    skeleton.lampMat.color.multiplyScalar(night ? 5 : 1)
  }, [night, skeleton])

  useFrame((_, dt) => {
    const st = useStore.getState()
    const full = st.mode === 'seat' || !st.introDone || st.roofVisible
    const k = 1 - Math.exp(-dt * 3)
    const tgt = full ? { roof: 1, facade: 1, sk: 1 } : { roof: 0.08, facade: 0, sk: st.mode === 'sector' ? 0.05 : 0.13 }
    const set = (m: THREE.Material | null, t: number, depthAt = 0.5) => {
      if (!m) return
      m.opacity += (t - m.opacity) * k
      if (Math.abs(m.opacity - t) < 0.004) m.opacity = t
      m.transparent = m.opacity < 0.995
      m.depthWrite = m.opacity > depthAt
      m.visible = m.opacity > 0.01
    }
    set(roofMat.current, tgt.roof)
    set(facadeMat.current, tgt.facade)
    set(skeleton.mat, tgt.sk, 0.9)
    skeleton.lampMat.opacity = skeleton.mat.opacity
    skeleton.lampMat.transparent = skeleton.mat.opacity < 0.995
    skeleton.lampMat.visible = skeleton.mat.opacity > 0.01
  })

  return (
    <group>
      <mesh geometry={facadeGeo} raycast={noRay}>
        <meshLambertMaterial ref={facadeMat} map={facadeTex} side={THREE.DoubleSide} transparent />
      </mesh>
      <mesh geometry={roofGeo} raycast={noRay}>
        <meshStandardMaterial ref={roofMat} map={roofTex} side={THREE.DoubleSide} roughness={0.92} metalness={0} transparent />
      </mesh>
      <primitive object={skeleton.group} />
    </group>
  )
}

// ---------- arcos ----------
export function Arches() {
  const group = useMemo(() => {
    const g = new THREE.Group()
    const steel = new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.42, metalness: 0.2 })
    const rodMat = new THREE.MeshStandardMaterial({ color: '#eceef0', roughness: 0.5, metalness: 0.2 })
    const cableMat = new THREE.MeshBasicMaterial({ color: '#d9dde2' })
    const dC = 44
    const v = (phi: number, d: number, y: number) => { const [x, z] = ringPt(phi, d); return new THREE.Vector3(x, y, z) }
    for (const phiC of [Math.PI / 2, -Math.PI / 2]) {
      const span = 1.02
      const N = 34
      const top: THREE.Vector3[] = [], bl: THREE.Vector3[] = [], br: THREE.Vector3[] = []
      const baseY = roofY((dC - ROOF_RIM_D) / (ROOF_OUT_D - ROOF_RIM_D)) + 0.3
      const H = 24
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * 2 - 1
        const phi = phiC + t * span
        const y = baseY + H * (1 - t * t)
        top.push(v(phi, dC, y + 2.4)); bl.push(v(phi, dC - 2, y - 1.1)); br.push(v(phi, dC + 2, y - 1.1))
      }
      for (const chord of [top, bl, br]) {
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chord), 120, 0.6, 6, false), steel))
      }
      const rods: [THREE.Vector3, THREE.Vector3][] = []
      for (let i = 0; i <= N; i++) {
        rods.push([top[i], bl[i]], [top[i], br[i]], [bl[i], br[i]])
        if (i < N) rods.push([top[i], bl[i + 1]], [top[i], br[i + 1]], [bl[i], top[i + 1]], [br[i], top[i + 1]])
      }
      g.add(makeRods(rods, 0.2, rodMat))
      // cabos até a cobertura
      const cables: [THREE.Vector3, THREE.Vector3][] = []
      for (let i = 2; i < N - 1; i += 2) {
        const t = (i / N) * 2 - 1
        const phi = phiC + t * span
        cables.push([bl[i], v(phi, 22, roofY(0.19) + 0.2)], [br[i], v(phi, 56, roofY(1) + 0.2)])
      }
      g.add(makeRods(cables, 0.07, cableMat, 4))
      // pilonas
      for (const sg of [-1, 1]) for (const dd of [dC - 2.2, dC + 2.2]) {
        const [x, z] = ringPt(phiC + sg * span, dd)
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 39, 14), steel)
        pylon.position.set(x, 19.5, z)
        g.add(pylon)
      }
    }
    return g
  }, [])
  return <primitive object={group} />
}

export { FACADE_D, B0 }
