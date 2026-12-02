import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { NB, SECTORS, type SectorDef } from '../lib/stadium'
import { buildTerrace } from './geometry'
import { grain } from './materials'
import { shadowTexture, TERRACE_URL } from './lightmap'
import { nearestFree } from './pick'

const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)
const noRay = () => null
const meshRay = THREE.Mesh.prototype.raycast

// ---------- degraus ----------
// cor por vértice x sombra calculada no Blender x grão de concreto
const terraceMaterial = () =>
  grain(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: shadowTexture(TERRACE_URL) }), 0.2, 1.4)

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
  const commonMat = useMemo(terraceMaterial, [])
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
  const mat = useMemo(terraceMaterial, [])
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
