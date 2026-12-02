// Detalhes tirados das fotos: telões das pontas e beira do campo.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { MATCH_BY_ID } from '../lib/commerce'
import { ringPt, Y_L0 } from '../lib/stadium'
import { makeRods } from './geometry'
import { makeScreenTexture, makeSignTexture, drawScreen } from './textures'

const v = (phi: number, d: number, y: number) => {
  const [x, z] = ringPt(phi, d)
  return new THREE.Vector3(x, y, z)
}

// ---------- telões das pontas ----------
function Screens() {
  const matchId = useStore((s) => s.matchId)
  const { canvas, texture } = useMemo(() => makeScreenTexture(), [])
  useEffect(() => {
    const m = MATCH_BY_ID[matchId]
    drawScreen(canvas, m.away, `${m.comp} · ${m.date} · ${m.time}`)
    texture.needsUpdate = true
  }, [matchId, canvas, texture])
  return (
    <>
      {[0, Math.PI].map((phi) => {
        const [x, z] = ringPt(phi, 25)
        return (
          <group key={phi} position={[x, 26, z]} rotation-y={Math.atan2(-x, -z)}>
            <mesh position-z={-0.35}>
              <boxGeometry args={[17.6, 9.6, 0.6]} />
              <meshLambertMaterial color="#17181b" />
            </mesh>
            <mesh>
              <planeGeometry args={[16.6, 8.6]} />
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
          </group>
        )
      })}
    </>
  )
}

// ---------- beira do campo (lado Oeste) ----------
function Dugout({ x, w, text, crest }: { x: number; w: number; text: string; crest?: boolean }) {
  const sign = useMemo(() => makeSignTexture(text, w, crest), [text, w, crest])
  return (
    <group position={[x, 0, 44.5]}>
      <mesh rotation-z={Math.PI / 2} scale={[1, 1, 0.9]}>
        <cylinderGeometry args={[1.8, 1.8, w, 20, 1, false, 0, Math.PI]} />
        <meshLambertMaterial color="#141518" side={THREE.DoubleSide} />
      </mesh>
      {/* letreiro virado para a arquibancada Oeste */}
      <mesh position={[0, 0.85, 1.72]}>
        <planeGeometry args={[w * 0.94, 1.25]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Pitchside() {
  const tunnelSign = useMemo(() => makeSignTexture('BOTAFOGO', 7, true), [])
  const rail = useMemo(() => {
    const g = new THREE.Group()
    const white = new THREE.MeshLambertMaterial({ color: '#e8e9eb' })
    const N = 260
    const pts = Array.from({ length: N }, (_, i) => v((i / N) * Math.PI * 2, 0.25, Y_L0 + 0.95))
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 520, 0.07, 5, true), white))
    g.add(makeRods(pts.map((p) => [p.clone().setY(Y_L0), p] as [THREE.Vector3, THREE.Vector3]), 0.05, white, 4))
    return g
  }, [])
  return (
    <group>
      <primitive object={rail} />
      <Dugout x={-14} w={9} text="ESTÁDIO NILTON SANTOS" />
      <Dugout x={14} w={9} text="BOTAFOGO" crest />
      <Dugout x={-37} w={22} text="SOU BOTAFOGO · MAIS SÓCIOS, MAIS FORTES" />
      <Dugout x={37} w={22} text="SOU BOTAFOGO · MAIS SÓCIOS, MAIS FORTES" />
      {/* túnel: pórtico inflável e escada até a arquibancada */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, 1.8, 45]} rotation-z={x > 0 ? 0.12 : -0.12}>
          <boxGeometry args={[0.9, 3.7, 2.6]} />
          <meshLambertMaterial color="#eef0f2" />
        </mesh>
      ))}
      <mesh position={[0, 4, 45]}>
        <boxGeometry args={[7.2, 1, 2.8]} />
        <meshLambertMaterial color="#eef0f2" />
      </mesh>
      <mesh position={[0, 4, 46.45]}>
        <planeGeometry args={[6.6, 0.9]} />
        <meshBasicMaterial map={tunnelSign} transparent toneMapped={false} color="#222222" />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, ((i + 1) * Y_L0) / 16, 52 + i]}>
          <boxGeometry args={[5, ((i + 1) * Y_L0) / 8, 1]} />
          <meshLambertMaterial color={i % 2 ? '#243a66' : '#1d3157'} />
        </mesh>
      ))}
    </group>
  )
}

export function Details() {
  return (
    <>
      <Screens />
      <Pitchside />
    </>
  )
}
