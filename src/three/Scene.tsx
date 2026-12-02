import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { useStore } from '../lib/store'
import { SECTORS, getSeats } from '../lib/stadium'
import { MATCH_BY_ID, isSectorOpen } from '../lib/commerce'
import { Terraces } from './Structure'
import { Baked } from './Baked'
import { Details } from './Details'
import { Seats } from './Seats'
import { Field, Surroundings, Atmosphere } from './World'
import { CameraRig } from './CameraRig'

const LABEL: Record<string, string> = {
  'leste-sup': 'Leste Superior', 'leste-inf': 'Leste Inferior', 'oeste-inf': 'Oeste Inferior',
  'oeste-sup-a': 'Oeste Sup. A', 'oeste-sup-b': 'Oeste Sup. B', norte: 'Norte', sul: 'Sul',
  camarote: 'Camarote', tribuna: 'Tribuna',
}

function Labels() {
  const mode = useStore((s) => s.mode)
  const introDone = useStore((s) => s.introDone)
  const matchId = useStore((s) => s.matchId)
  const overrides = useStore((s) => s.overrides)
  const hover = useStore((s) => s.hoverSector)
  const goSector = useStore((s) => s.goSector)
  const setHover = useStore((s) => s.setHoverSector)
  if (mode !== 'overview' || !introDone) return null
  const seats = getSeats()
  return (
    <>
      {SECTORS.map((d) => {
        const [cx, cy, cz] = seats[d.id].centroid
        const open = isSectorOpen(MATCH_BY_ID[matchId], d.id, overrides)
        return (
          <Html key={d.id} position={[cx, cy + 5, cz]} center zIndexRange={[20, 0]}>
            <button
              className={`pill${open ? '' : ' closed'}${hover === d.id ? ' on' : ''}${d.fan === 'vip' ? ' vip' : ''}`}
              onClick={() => goSector(d.id)}
              onPointerEnter={() => setHover(d.id)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="full">{LABEL[d.id]}{!open && <i> · bloqueado</i>}</span>
              <span className="code">{d.short}</span>
            </button>
          </Html>
        )
      })}
    </>
  )
}

export default function Scene({ onReady }: { onReady: () => void }) {
  return (
    <Canvas
      dpr={1}
      camera={{ fov: 42, near: 2.5, far: 6000, position: [620, 380, 520] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={(st) => { if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = st; onReady() }}
      style={{ touchAction: 'none' }}
    >
      <Atmosphere />
      <Surroundings />
      <Field />
      <Terraces />
      <Seats />
      <Suspense fallback={null}>
        <Baked />
      </Suspense>
      <Details />
      <Labels />
      <CameraRig />
    </Canvas>
  )
}
