import * as THREE from 'three'
import { useStore } from '../lib/store'
import { getSeats, type SectorId } from '../lib/stadium'
import { MATCH_BY_ID, isSectorOpen, seatKey, soldMask } from '../lib/commerce'

// cadeira livre mais próxima de um ponto 3D; o raio cresce com a distância da câmera (toque no celular)
export function nearestFree(id: SectorId, point: THREE.Vector3, cam: THREE.Vector3): number {
  const st = useStore.getState()
  const match = MATCH_BY_ID[st.matchId]
  if (!isSectorOpen(match, id, st.overrides)) return -1
  const set = getSeats()[id]
  const mask = soldMask(match, id)
  const R = Math.min(10, Math.max(1.2, cam.distanceTo(point) * 0.03))
  let best = -1
  let bd = R * R
  for (let i = 0; i < set.count; i++) {
    if (mask[i]) continue
    const dx = set.pos[i * 3] - point.x, dy = set.pos[i * 3 + 1] + 0.5 - point.y, dz = set.pos[i * 3 + 2] - point.z
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 < bd && !st.purchased.has(seatKey(st.matchId, id, i))) { bd = d2; best = i }
  }
  return best
}
