import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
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
  const quality = useStore((s) => s.quality)
  const night = useStore((s) => s.night)
  const [dprMax, setDprMax] = useState(quality === 'high' ? 2 : 1.5)
  const high = quality === 'high'
  return (
    <Canvas
      dpr={[1, dprMax]}
      camera={{ fov: 42, near: 2.5, far: 6000, position: [620, 380, 520] }}
      gl={{ antialias: !high, powerPreference: 'high-performance', toneMapping: high ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping }}
      onCreated={() => onReady()}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor onDecline={() => setDprMax((v) => Math.max(1, v - 0.5))} />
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
      {high && (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <Bloom intensity={night ? 1.1 : 0.22} luminanceThreshold={night ? 0.8 : 0.95} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette eskil={false} offset={0.25} darkness={night ? 0.8 : 0.5} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
