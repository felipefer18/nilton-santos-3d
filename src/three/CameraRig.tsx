import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { getSeats } from '../lib/stadium'

export const rig = {
  theta: 0.6, elev: 0.55, radius: 320, target: new THREE.Vector3(0, 6, 0),
  yawOff: 0, pitchOff: 0, seatFov: 68, lastInput: 0,
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const A = new THREE.Vector3(), B = new THREE.Vector3()

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const events = useThree((s) => s.events)
  const setDpr = useThree((s) => s.setDpr)
  const res = useRef({ dpr: 0, movingUntil: 0, slow: 0, scale: 1 })
  const dragged = useRef(0)
  const cur = useRef({ pos: new THREE.Vector3(620, 380, 520), look: new THREE.Vector3(0, 6, 0), fov: 40, near: 3, init: false, sx: 0, sy: 0 })

  useEffect(() => {
    const aspect = () => gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight)
    if (aspect() < 0.8) rig.radius = 560
    return useStore.subscribe((s, p) => {
      if (s.mode === p.mode && s.sectorId === p.sectorId) return
      if (s.mode === 'overview') {
        rig.target.set(0, 6, 0); rig.radius = aspect() < 0.8 ? 560 : 310; rig.elev = 0.62
      } else if (s.mode === 'sector' && s.sectorId) {
        const set = getSeats()[s.sectorId]
        const [cx, cy, cz] = set.centroid
        rig.target.set(cx, cy + 2, cz)
        rig.theta = Math.atan2(-cx, -cz)
        rig.elev = cy > 15 ? 0.58 : 0.42
        const a = aspect()
        rig.radius = clamp(set.extent * 0.95 * Math.max(1, 0.6 / a), 70, 320)
      } else if (s.mode === 'seat') {
        rig.yawOff = 0; rig.pitchOff = 0
      }
    })
  }, [gl])

  // entrada do usuário
  useEffect(() => {
    const el = gl.domElement
    const pts = new Map<number, { x: number; y: number }>()
    let lastDist = 0
    const down = (e: PointerEvent) => { dragged.current = 0; if (!useStore.getState().introDone) useStore.getState().finishIntro(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); rig.lastInput = performance.now(); if (pts.size === 2) { const [a, b] = [...pts.values()]; lastDist = Math.hypot(a.x - b.x, a.y - b.y) } }
    // religa o raycast só depois que o clique do arrasto já foi descartado
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size === 0) setTimeout(() => { events.enabled = true }, 0) }
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      p.x = e.clientX; p.y = e.clientY
      if (e.buttons || e.pointerType !== 'mouse') {
        dragged.current += Math.abs(dx) + Math.abs(dy)
        if (dragged.current > 8) { events.enabled = false; res.current.movingUntil = performance.now() + 220 }
      }
      rig.lastInput = performance.now()
      const mode = useStore.getState().mode
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        const ratio = d / Math.max(1, lastDist)
        lastDist = d
        if (mode === 'seat') rig.seatFov = clamp(rig.seatFov / ratio, 32, 100)
        else rig.radius = clamp(rig.radius / ratio, 30, 560)
        return
      }
      if (e.buttons === 0 && e.pointerType === 'mouse') return
      if (mode === 'seat') {
        const k = 0.0042 * (rig.seatFov / 68)
        rig.yawOff = clamp(rig.yawOff + dx * k, -2.2, 2.2)
        rig.pitchOff = clamp(rig.pitchOff + dy * k, -0.9, 0.9)
      } else {
        rig.theta -= dx * 0.0052
        rig.elev = clamp(rig.elev + dy * 0.0042, 0.1, 1.45)
      }
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      rig.lastInput = performance.now()
      res.current.movingUntil = performance.now() + 220
      const mode = useStore.getState().mode
      const f = Math.exp(e.deltaY * 0.0012)
      if (mode === 'seat') rig.seatFov = clamp(rig.seatFov * f, 32, 100)
      else rig.radius = clamp(rig.radius * f, 30, 560)
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('pointermove', move)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('wheel', wheel)
      events.enabled = true
    }
  }, [gl, events])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const st = useStore.getState()
    const c = cur.current
    const aspect = state.size.width / state.size.height
    const portrait = aspect < 0.85
    let desFov = portrait ? 52 : 42
    let desNear = 2.5
    if (st.mode === 'seat' && st.sectorId && st.focusIdx != null) {
      const set = getSeats()[st.sectorId]
      const i = st.focusIdx
      A.set(set.pos[i * 3], set.pos[i * 3 + 1] + 1.2, set.pos[i * 3 + 2])
      const dx = -A.x, dz = -A.z, dy = 1.5 - A.y
      const baseYaw = Math.atan2(dx, dz)
      const basePitch = Math.atan2(dy, Math.hypot(dx, dz))
      const yaw = baseYaw + rig.yawOff
      const pitch = clamp(basePitch + rig.pitchOff, -1.2, 1.0)
      B.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)).multiplyScalar(60).add(A)
      desFov = rig.seatFov * (portrait ? 1.3 : 1)
      desNear = 0.12
    } else {
      if (st.mode === 'overview' && performance.now() - rig.lastInput > 3500 && st.introDone) rig.theta += dt * 0.07
      const ce = Math.cos(rig.elev)
      A.set(rig.target.x + rig.radius * ce * Math.sin(rig.theta), rig.target.y + rig.radius * Math.sin(rig.elev), rig.target.z + rig.radius * ce * Math.cos(rig.theta))
      B.copy(rig.target)
      if (st.mode === 'sector') desNear = 1
    }
    if (!c.init) {
      c.init = true
      c.pos.copy(A).multiplyScalar(1.9).setY(A.y * 1.4)
    }
    const intro = !st.introDone
    const kPos = st.mode === 'seat' ? 6.5 : intro ? 1.5 : 5.5
    c.pos.lerp(A, 1 - Math.exp(-dt * kPos))
    const moving = c.pos.distanceTo(A) > 2.5
    c.look.lerp(B, 1 - Math.exp(-dt * (moving ? 7 : 24)))
    c.fov += (desFov - c.fov) * (1 - Math.exp(-dt * 8))
    c.near += (desNear - c.near) * (1 - Math.exp(-dt * 6))
    // resolução: limitada pelo total de pixels, menor enquanto a câmera se move
    // e reduzida de vez se o aparelho não sustentar o ritmo
    const r = res.current
    const now = performance.now()
    if (moving || now < r.movingUntil) r.movingUntil = Math.max(r.movingUntil, now + 60)
    r.slow = dtRaw > 1 / 34 && dtRaw < 0.2 && st.introDone ? r.slow + 1 : Math.max(0, r.slow - 2)
    if (r.slow > 90) { r.scale = Math.max(0.7, r.scale - 0.12); r.slow = 0 }
    const cap = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_900_000 / (state.size.width * state.size.height)))
    // em gravação (?rec) a resolução fica fixa
    const rec = location.search.includes('rec')
    const dpr = rec ? 1.25 : Math.max(0.6, Math.round(cap * r.scale * (now < r.movingUntil ? 0.72 : 1) * 20) / 20)
    if (dpr !== r.dpr) { r.dpr = dpr; setDpr(dpr) }
    camera.position.copy(c.pos)
    camera.lookAt(c.look)
    if (Math.abs(camera.fov - c.fov) > 0.01 || Math.abs(camera.near - c.near) > 0.01) {
      camera.fov = c.fov; camera.near = c.near; camera.updateProjectionMatrix()
    }
    // desloca o enquadramento para o espaço livre ao lado dos painéis
    const w = state.size.width, h = state.size.height
    let tsx = 0, tsy = 0
    if (st.mode !== 'seat' && st.introDone) {
      if (portrait) tsy = h * (st.mode === 'overview' ? 0.2 : 0.18)
      else tsx = st.mode === 'overview' ? 190 : 175
    }
    c.sx += (tsx - c.sx) * (1 - Math.exp(-dt * 8))
    c.sy += (tsy - c.sy) * (1 - Math.exp(-dt * 8))
    if (Math.abs(c.sx) > 0.5 || Math.abs(c.sy) > 0.5) {
      camera.setViewOffset(w, h, -c.sx, c.sy, w, h)
    } else if (camera.view?.enabled) camera.clearViewOffset()
    if (intro && state.clock.elapsedTime > 3) st.finishIntro()
  })
  return null
}
