// Detalhes tirados das fotos: pontas abertas com pórticos e telão, rampas externas e beira do campo.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { MATCH_BY_ID } from '../lib/commerce'
import { ringPt, END_BACK_D, ROOF_OUT_D, ROOF_RIM_D, Y_L0 } from '../lib/stadium'
import { makeRods, roofY } from './geometry'
import { makeFacadeTexture, makeScreenTexture, makeSignTexture, drawScreen } from './textures'

const v = (phi: number, d: number, y: number) => {
  const [x, z] = ringPt(phi, d)
  return new THREE.Vector3(x, y, z)
}

// ---------- pontas Norte e Sul ----------
function EndPortals() {
  const group = useMemo(() => {
    const g = new THREE.Group()
    const concrete = new THREE.MeshLambertMaterial({ color: '#bcb8ad' })
    const steel = new THREE.MeshLambertMaterial({ color: '#d5d8dc' })
    const D = END_BACK_D + 3.5
    const H = 21
    const beams: [THREE.Vector3, THREE.Vector3][] = []
    const corbels: [THREE.Vector3, THREE.Vector3][] = []
    const posts: [THREE.Vector3, THREE.Vector3][] = []
    const column = new THREE.BoxGeometry(1.2, H, 2)
    for (const phi0 of [0, Math.PI]) {
      const N = 12
      let prev: number | null = null
      for (let i = 0; i <= N; i++) {
        const phi = phi0 - 0.54 + (1.08 * i) / N
        const p = v(phi, D, H / 2)
        const m = new THREE.Mesh(column, concrete)
        m.position.copy(p)
        m.rotation.y = Math.atan2(-p.x, -p.z)
        g.add(m)
        corbels.push([v(phi, D - 0.4, H - 5.5), v(phi, D - 3.4, H - 0.6)])
        if (i % 2 === 0) posts.push([v(phi, D, H), v(phi, D, roofY((D - ROOF_RIM_D) / (ROOF_OUT_D - ROOF_RIM_D)))])
        if (prev !== null) {
          beams.push([v(prev, D, H), v(phi, D, H)], [v(prev, D, H - 6), v(phi, D, H - 6)], [v(prev, D - 3.4, H - 0.4), v(phi, D - 3.4, H - 0.4)])
        }
        prev = phi
      }
    }
    g.add(makeRods(beams, 0.75, concrete, 4))
    g.add(makeRods(corbels, 0.55, concrete, 4))
    g.add(makeRods(posts, 0.28, steel, 6))
    return g
  }, [])
  return <primitive object={group} />
}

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

// ---------- rampas circulares e prédios anexos ----------
function Annexes() {
  const ribs = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64; c.height = 64
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#d8d5cc'; ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = '#8f8c84'; ctx.fillRect(0, 0, 14, 56)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(48, 1)
    return t
  }, [])
  const wall = useMemo(() => { const t = makeFacadeTexture(); t.repeat.set(3, 1); return t }, [])
  return (
    <group>
      {[-50, 50].map((z) => (
        <group key={z} position={[174, 0, z]}>
          <mesh position-y={10}>
            <cylinderGeometry args={[22, 22, 20, 48, 1, true]} />
            <meshLambertMaterial map={ribs} side={THREE.DoubleSide} />
          </mesh>
          <mesh position-y={20} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[9, 22.6, 48]} />
            <meshLambertMaterial color="#8d8b85" />
          </mesh>
          <mesh position-y={21}>
            <cylinderGeometry args={[9, 9, 2, 32, 1, true]} />
            <meshLambertMaterial color="#c9c6bd" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <mesh position={[172, 13, 0]}>
        <boxGeometry args={[30, 26, 46]} />
        <meshLambertMaterial map={wall} />
      </mesh>
      <mesh position={[172, 26.6, 0]}>
        <boxGeometry args={[32, 1.2, 48]} />
        <meshLambertMaterial color="#77756f" />
      </mesh>
      {[[-48, 142, 58, 26, 8], [14, 146, 44, 22, 6]].map(([x, z, w, d, h]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={h / 2}>
            <boxGeometry args={[w, h, d]} />
            <meshLambertMaterial map={wall} />
          </mesh>
          <mesh position-y={h + 0.4}>
            <boxGeometry args={[w + 1.5, 0.8, d + 1.5]} />
            <meshLambertMaterial color="#6f6d68" />
          </mesh>
        </group>
      ))}
    </group>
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
      <EndPortals />
      <Screens />
      <Annexes />
      <Pitchside />
    </>
  )
}
