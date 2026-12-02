import { SECTORS, SECTOR_BY_ID, SECTOR_INDEX, getSeats, hash32, type SectorId } from './stadium'

export type TicketType = 'inteira' | 'meia' | 'socio' | 'gratuito'

export interface Match {
  id: string
  home: string
  away: string
  awayShort: string
  comp: string
  date: string
  time: string
  tag: string
  demand: number
  mult: number
  closed: SectorId[]
  seed: number
}

// Jogos fictícios, apenas para demonstração.
export const MATCHES: Match[] = [
  { id: 'fla', home: 'Botafogo', away: 'Flamengo', awayShort: 'FLA', comp: 'Brasileirão', date: 'Dom 14/12', time: '16h', tag: 'Clássico', demand: 0.9, mult: 1.7, closed: [], seed: 11 },
  { id: 'flu', home: 'Botafogo', away: 'Fluminense', awayShort: 'FLU', comp: 'Copa do Brasil', date: 'Qua 17/12', time: '21h30', tag: 'Mata-mata', demand: 0.62, mult: 1.15, closed: ['norte', 'oeste-sup-b'], seed: 23 },
  { id: 'cui', home: 'Botafogo', away: 'Cuiabá', awayShort: 'CUI', comp: 'Brasileirão', date: 'Sáb 20/12', time: '18h30', tag: 'Rodada', demand: 0.36, mult: 0.85, closed: ['norte', 'oeste-sup-a', 'oeste-sup-b'], seed: 37 },
]
export const MATCH_BY_ID = Object.fromEntries(MATCHES.map((m) => [m.id, m])) as Record<string, Match>

const WEIGHT: Record<SectorId, number> = {
  'leste-sup': 1.05, 'leste-inf': 0.98, 'oeste-inf': 0.88, 'oeste-sup-a': 0.62, 'oeste-sup-b': 0.58,
  norte: 0.7, sul: 0.5, camarote: 0.8, tribuna: 0.62,
}

const SOLD_CACHE = new Map<string, Uint8Array>()
export function soldMask(match: Match, sectorId: SectorId): Uint8Array {
  const key = match.id + sectorId
  const hit = SOLD_CACHE.get(key)
  if (hit) return hit
  const set = getSeats()[sectorId]
  const mask = new Uint8Array(set.count)
  const si = SECTOR_INDEX[sectorId]
  for (let i = 0; i < set.count; i++) {
    const blockBias = 0.7 + 0.6 * hash32(set.blk[i] * 97 + si * 131 + match.seed)
    const p = Math.min(0.97, match.demand * WEIGHT[sectorId] * blockBias)
    mask[i] = hash32(i * 17 + si * 7919 + match.seed * 104729) < p ? 1 : 0
  }
  SOLD_CACHE.set(key, mask)
  return mask
}

export const seatKey = (matchId: string, sectorId: SectorId, idx: number) => `${matchId}:${sectorId}:${idx}`

export function typesFor(sectorId: SectorId): TicketType[] {
  const s = SECTOR_BY_ID[sectorId]
  const out: TicketType[] = ['inteira']
  if (s.price.meia != null) out.push('meia')
  if (s.price.socio != null) out.push('socio')
  if (s.free) out.push('gratuito')
  return out
}

export const TYPE_LABEL: Record<TicketType, string> = {
  inteira: 'Inteira', meia: 'Meia', socio: 'Sócio', gratuito: 'Gratuidade',
}

export function rowFactor(row: number, rows: number) {
  const f = row / Math.max(1, rows)
  return f < 0.33 ? 1.08 : f > 0.7 ? 0.94 : 1
}

export function unitPrice(sectorId: SectorId, type: TicketType, match: Match, row: number): number {
  const s = SECTOR_BY_ID[sectorId]
  const rows = getSeats()[sectorId].rows
  if (type === 'gratuito') return 0
  if (type === 'socio') return s.price.socio ?? s.price.inteira
  const base = type === 'meia' ? s.price.meia ?? s.price.inteira : s.price.inteira
  return Math.round(base * match.mult * rowFactor(row, rows))
}

export function minPrice(sectorId: SectorId, match: Match) {
  const set = getSeats()[sectorId]
  return unitPrice(sectorId, 'inteira', match, Math.ceil(set.rows * 0.8))
}

export const brl = (v: number) => (v === 0 ? 'Grátis' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }))

export function isSectorOpen(match: Match, id: SectorId, overrides: Partial<Record<SectorId, boolean>>) {
  const o = overrides[id]
  if (o != null) return o
  return !match.closed.includes(id)
}

export function availability(match: Match, id: SectorId, purchased: Set<string>) {
  const mask = soldMask(match, id)
  let sold = 0
  for (let i = 0; i < mask.length; i++) if (mask[i]) sold++
  for (const k of purchased) if (k.startsWith(match.id + ':' + id + ':') && !mask[Number(k.split(':')[2])]) sold++
  return { total: mask.length, sold, free: mask.length - sold }
}

export { SECTORS }
