// Controle remoto do demo: a página de apresentação (iframe pai) envia comandos por postMessage.
import { useStore } from './store'
import { SECTOR_BY_ID, getSeats, type SectorId } from './stadium'
import { MATCH_BY_ID, seatKey, soldMask } from './commerce'
import { rig } from '../three/CameraRig'

function bestSeat(id: SectorId, rowFrac = 0.42): number {
  const st = useStore.getState()
  const set = getSeats()[id]
  const mask = soldMask(MATCH_BY_ID[st.matchId], id)
  const target = Math.max(1, Math.round(set.rows * rowFrac))
  const [cx, , cz] = set.centroid
  let best = -1, bd = Infinity
  for (let i = 0; i < set.count; i++) {
    if (mask[i] || st.purchased.has(seatKey(st.matchId, id, i))) continue
    const dr = Math.abs(set.row[i] - target)
    if (dr > 1) continue
    const d = Math.hypot(set.pos[i * 3] - cx, set.pos[i * 3 + 2] - cz) + dr * 3
    if (d < bd) { bd = d; best = i }
  }
  return best
}

function run(m: Record<string, unknown>) {
  const st = useStore.getState()
  switch (m.cmd) {
    case 'overview':
      st.setPanel(null); st.goOverview()
      rig.radius = innerWidth / innerHeight < 0.8 ? 560 : 310
      break
    case 'sector': st.setPanel(null); st.goSector(m.id as SectorId); break
    case 'seat': {
      const id = m.id as SectorId
      const i = bestSeat(id, (m.row as number) ?? 0.42)
      if (i >= 0) { st.setPanel(null); st.goSeat(i, id); rig.yawOff = 0; rig.pitchOff = 0 }
      break
    }
    case 'hover': st.setHoverSector((m.id as SectorId) ?? null); break
    case 'night': st.setNight(!!m.v); break
    case 'roof': useStore.setState({ roofVisible: !!m.v }); break
    case 'match': st.setMatch(m.id as string); break
    case 'panel': st.setPanel((m.name as never) ?? null); break
    case 'add': {
      if (st.focusIdx == null || !st.sectorId) break
      if (!st.cart.some((c) => c.key === seatKey(st.matchId, st.sectorId!, st.focusIdx!))) st.addCurrent()
      break
    }
    case 'pay': if (st.cart.length) st.pay(); break
    case 'look':
      if (typeof m.yaw === 'number') rig.yawOff = m.yaw
      if (typeof m.pitch === 'number') rig.pitchOff = m.pitch
      if (typeof m.fov === 'number') rig.seatFov = m.fov
      break
    case 'orbit':
      if (typeof m.theta === 'number') rig.theta = m.theta
      if (typeof m.elev === 'number') rig.elev = m.elev
      if (typeof m.radius === 'number') rig.radius = m.radius
      rig.lastInput = performance.now()
      break
    case 'toggleSector': st.toggleSector(m.id as SectorId, !!m.open); break
    case 'reset':
      useStore.setState({ cart: [], purchased: new Set(), overrides: {}, panel: null })
      break
  }
}

export function initRemote() {
  window.addEventListener('message', (e) => {
    const d = e.data
    if (d && d.__bot === 1 && d.cmd) run(d)
  })
  const notify = () => parent !== window && parent.postMessage({ __bot: 1, ready: true }, '*')
  if (useStore.getState().introDone) notify()
  else useStore.subscribe((s, p) => { if (s.introDone && !p.introDone) notify() })
  void SECTOR_BY_ID
}
