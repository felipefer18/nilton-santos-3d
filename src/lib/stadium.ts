// Geometria paramétrica do Estádio Nilton Santos (aproximação a partir de fotos e do documento de referência).
// Eixos: x = comprimento do campo (Norte +x, Sul -x) · z = largura (Oeste +z, Leste -z) · y = altura.

export const PITCH_L = 105
export const PITCH_W = 68
export const A0 = 92 // meia-extensão da frente das arquibancadas no eixo x
export const B0 = 60 // meia-extensão no eixo z
export const EXP = 2.5 // expoente da superelipse

export const NB = 40 // blocos (corredores radiais) ao redor do anel
export const DU = (2 * Math.PI) / NB
export const U0 = -4 * DU // início do Norte
export const SUB = 6 // subdivisões por bloco na malha dos degraus
export const SEAT_PITCH = 0.47
export const AISLE_PAD = 0.0065 // rad de cada lado do corredor

export const D_L0 = 3
export const DEPTH = 0.82
export const Y_L0 = 2.4
export const RISE_L = 0.4
export const N_LOWER = 22
export const D_LEND = D_L0 + N_LOWER * DEPTH
export const Y_LEND = Y_L0 + N_LOWER * RISE_L
export const GAP_D = 8
export const GAP_Y = 3
export const N_UP_LESTE = 27
export const N_UP_OESTE = 17
export const N_UP_MIN = 6
export const N_UP_MAX = 27
export const N_DECK = 4

export const ROOF_RIM_D = 14
export const ROOF_RIM_Y = 31
export const ROOF_OUT_D = 56
export const ROOF_OUT_Y = 38.5
export const FACADE_D = 54
export const WALL_TOP = 38

const TAU = Math.PI * 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const wrap = (a: number) => {
  a = (a + Math.PI) % TAU
  if (a < 0) a += TAU
  return a - Math.PI
}

// ---------- anel (superelipse em coordenadas polares) ----------
export function ringR(phi: number, A: number, B: number) {
  const c = Math.abs(Math.cos(phi)) / A
  const s = Math.abs(Math.sin(phi)) / B
  return Math.pow(Math.pow(c, EXP) + Math.pow(s, EXP), -1 / EXP)
}
export function ringPt(phi: number, d: number): [number, number] {
  const r = ringR(phi, A0 + d, B0 + d)
  return [r * Math.cos(phi), r * Math.sin(phi)]
}

// ---------- perfil que varia com o ângulo ----------
export function gapFactor(phi: number) {
  const p = Math.abs(wrap(phi))
  const dist = Math.abs(p - Math.PI / 2)
  return 1 - smooth(0.55, 1.2, dist)
}
export function rowsUpper(phi: number) {
  const g = gapFactor(phi)
  const maxRows = lerp(N_UP_LESTE, N_UP_OESTE, (Math.sin(phi) + 1) / 2)
  return Math.round(lerp(N_UP_MIN, maxRows, g))
}
export const dU0 = (g: number) => D_LEND + GAP_D * g
export const yU0 = (g: number) => Y_LEND + GAP_Y * g
export const riseU = (g: number) => 0.46 + 0.14 * g

export type Tag = 'wall' | 'lower' | 'deck' | 'upper' | 'back'
export type Kind = 'tread' | 'riser' | 'wall'
export interface Seg {
  tag: Tag
  kind: Kind
  d0: number
  y0: number
  d1: number
  y1: number
}

export function profile(phi: number): Seg[] {
  const g = gapFactor(phi)
  const nU = rowsUpper(phi)
  const out: Seg[] = []
  out.push({ tag: 'wall', kind: 'wall', d0: 0, y0: 0, d1: 0, y1: Y_L0 })
  out.push({ tag: 'wall', kind: 'tread', d0: 0, y0: Y_L0, d1: D_L0, y1: Y_L0 })
  for (let k = 0; k < N_LOWER; k++) {
    const d = D_L0 + k * DEPTH
    const y = Y_L0 + k * RISE_L
    out.push({ tag: 'lower', kind: 'tread', d0: d, y0: y, d1: d + DEPTH, y1: y })
    out.push({ tag: 'lower', kind: 'riser', d0: d + DEPTH, y0: y, d1: d + DEPTH, y1: y + RISE_L })
  }
  const stepD = (GAP_D * g) / N_DECK
  const rd = 0.25 * g
  for (let i = 0; i < N_DECK; i++) {
    const d = D_LEND + i * stepD
    const y = Y_LEND + i * rd
    out.push({ tag: 'deck', kind: 'tread', d0: d, y0: y, d1: d + stepD, y1: y })
    out.push({ tag: 'deck', kind: 'riser', d0: d + stepD, y0: y, d1: d + stepD, y1: y + rd })
  }
  out.push({
    tag: 'deck', kind: 'riser',
    d0: D_LEND + GAP_D * g, y0: Y_LEND + N_DECK * rd, d1: D_LEND + GAP_D * g, y1: yU0(g),
  })
  const du = dU0(g)
  const yu = yU0(g)
  const ru = riseU(g)
  for (let k = 0; k < N_UP_MAX; k++) {
    const kk = Math.min(k, nU)
    const d = du + kk * DEPTH
    const y = yu + kk * ru
    const len = k < nU ? DEPTH : 0
    const rs = k < nU ? ru : 0
    out.push({ tag: 'upper', kind: 'tread', d0: d, y0: y, d1: d + len, y1: y })
    out.push({ tag: 'upper', kind: 'riser', d0: d + len, y0: y, d1: d + len, y1: y + rs })
  }
  const dEnd = du + nU * DEPTH
  const yEnd = yu + nU * ru
  // a parede nunca pode furar a cobertura naquela distância
  const t = Math.min(1, Math.max(0, (dEnd - ROOF_RIM_D) / (ROOF_OUT_D - ROOF_RIM_D)))
  const underRoof = Math.min(WALL_TOP, ROOF_RIM_Y + (ROOF_OUT_Y - ROOF_RIM_Y) * t + 1.3 * Math.sin(Math.PI * t) - 0.7)
  const top = lerp(yEnd + 1.1, underRoof, smooth(0.08, 0.32, g)) // nas pontas só um parapeito
  out.push({ tag: 'back', kind: 'wall', d0: dEnd, y0: yEnd, d1: dEnd, y1: top })
  return out
}

export const PROFILE_SEGS = 4 + 2 * N_LOWER + 2 * N_DECK + 2 * N_UP_MAX
export const shadeAt = (d: number) => lerp(1, 0.58, smooth(ROOF_RIM_D - 1.5, ROOF_RIM_D + 1, d))

// ângulo em que a ponta (Norte/Sul) é aberta atrás, com pórticos de concreto
export const isOpenEnd = (phi: number) => gapFactor(phi) < 0.2
export const END_BACK_D = D_LEND + N_UP_MIN * DEPTH // fundo da arquibancada nas pontas
export const END_BACK_Y = Y_LEND + N_UP_MIN * 0.46

// ---------- setores ----------
export type SectorId =
  | 'leste-inf' | 'leste-sup' | 'oeste-inf' | 'oeste-sup-a' | 'oeste-sup-b'
  | 'norte' | 'sul' | 'camarote' | 'tribuna'

export interface SectorDef {
  id: SectorId
  name: string
  short: string
  blocks: [number, number] // [início, fim)
  tags: ('lower' | 'upper' | 'deck')[]
  fan: 'casa' | 'visitante' | 'vip'
  price: { inteira: number; meia: number | null; socio: number | null }
  estimated?: boolean
  free: boolean // gratuidade legal (anel inferior)
  accent: string
  blurb: string
}

export const SECTORS: SectorDef[] = [
  {
    id: 'leste-sup', name: 'Leste Superior', short: 'LS', blocks: [28, 40], tags: ['upper'], fan: 'casa',
    price: { inteira: 60, meia: 30, socio: 24 }, free: false, accent: '#f2c14e',
    blurb: 'O maior setor do estádio. Casa da torcida organizada, bandeirões e bateria. Vista alta e panorâmica.',
  },
  {
    id: 'leste-inf', name: 'Leste Inferior', short: 'LI', blocks: [28, 40], tags: ['lower'], fan: 'casa',
    price: { inteira: 50, meia: 25, socio: 24 }, free: true, accent: '#ffffff',
    blurb: 'Mesmo clima do Leste, mais perto do gramado. Barulho e intensidade o jogo inteiro.',
  },
  {
    id: 'oeste-inf', name: 'Oeste Inferior', short: 'OI', blocks: [8, 20], tags: ['lower'], fan: 'casa',
    price: { inteira: 60, meia: 30, socio: 24 }, free: true, accent: '#9ad1ff',
    blurb: 'Lado das cabines de TV. Visão institucional e perfil mais familiar.',
  },
  {
    id: 'oeste-sup-a', name: 'Oeste Superior A', short: 'OA', blocks: [8, 14], tags: ['upper'], fan: 'casa',
    price: { inteira: 45, meia: 22, socio: 24 }, estimated: true, free: false, accent: '#7fb8ff',
    blurb: 'Anel superior coberto, perto do meio-campo. Costuma abrir em jogos de maior demanda.',
  },
  {
    id: 'oeste-sup-b', name: 'Oeste Superior B', short: 'OB', blocks: [14, 20], tags: ['upper'], fan: 'casa',
    price: { inteira: 45, meia: 22, socio: 24 }, estimated: true, free: false, accent: '#6aa6f0',
    blurb: 'Segunda metade do anel superior Oeste. Liberado conforme a demanda do jogo.',
  },
  {
    id: 'norte', name: 'Norte', short: 'N', blocks: [0, 8], tags: ['lower', 'upper'], fan: 'casa',
    price: { inteira: 35, meia: 18, socio: 16 }, free: false, accent: '#e8e8e8',
    blurb: 'Atrás do gol. Mais distante do campo por causa da pista de atletismo, preço mais acessível.',
  },
  {
    id: 'sul', name: 'Sul (visitante)', short: 'S', blocks: [20, 28], tags: ['lower', 'upper'], fan: 'visitante',
    price: { inteira: 45, meia: 22, socio: null }, free: true, accent: '#ff8a7a',
    blurb: 'Setor exclusivo da torcida adversária, atrás do gol.',
  },
  {
    id: 'camarote', name: 'Camarote Central Leste', short: 'CC', blocks: [31, 37], tags: ['deck'], fan: 'vip',
    price: { inteira: 120, meia: null, socio: null }, free: false, accent: '#c9a24a',
    blurb: 'Nível intermediário do Leste, entre os dois anéis. Área reservada e vista central.',
  },
  {
    id: 'tribuna', name: 'Tribuna de Honra', short: 'TH', blocks: [10, 18], tags: ['deck'], fan: 'vip',
    price: { inteira: 500, meia: 300, socio: null }, free: false, accent: '#e0b84e',
    blurb: 'Área VIP no nível intermediário do Oeste. A melhor vista do estádio.',
  },
]
export const SECTOR_BY_ID = Object.fromEntries(SECTORS.map((s) => [s.id, s])) as Record<SectorId, SectorDef>
export const SECTOR_INDEX = Object.fromEntries(SECTORS.map((s, i) => [s.id, i])) as Record<SectorId, number>

// ---------- mosaico (preto/branco) ----------
export function hash32(n: number) {
  n = (n ^ 61) ^ (n >>> 16)
  n = n + (n << 3)
  n = n ^ (n >>> 4)
  n = Math.imul(n, 0x27d4eb2d)
  n = n ^ (n >>> 15)
  return (n >>> 0) / 4294967296
}

// Mosaico do Leste Superior como nas fotos: painéis brancos alternados com blocos pretos
// [escudo] B F R [escudo]. u = 0..1 da esquerda p/ direita; v = 0 no topo, 1 embaixo.
function mosaicGlyph(slot: number, u: number, v: number): boolean {
  if (slot === 0 || slot === 4) return inCrest(u, v)
  const W = 0.62, H = 0.74 // caixa da letra dentro do bloco
  const x = (u - (1 - W) / 2) / W, y = (v - (1 - H) / 2) / H
  if (x < 0 || x > 1 || y < 0 || y > 1) return false
  const strokes: Record<number, number[][]> = {
    1: [[0, 0, 0, 1], [0, 0, 0.8, 0], [0.8, 0, 1, 0.22], [1, 0.22, 0.75, 0.48], [0, 0.48, 0.8, 0.48], [0.8, 0.48, 1, 0.74], [1, 0.74, 0.8, 1], [0, 1, 0.8, 1]], // B
    2: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.48, 0.75, 0.48]], // F
    3: [[0, 0, 0, 1], [0, 0, 0.8, 0], [0.8, 0, 1, 0.25], [1, 0.25, 0.8, 0.52], [0, 0.52, 0.8, 0.52], [0.45, 0.52, 1, 1]], // R
  }
  // distância em "metros relativos": o bloco é mais alto que largo
  const ax = 0.62 * 15, ay = 0.74 * 20
  return strokes[slot].some(([x1, y1, x2, y2]) => segDist(x * ax, y * ay, x1 * ax, y1 * ay, x2 * ax, y2 * ay) < 1.25)
}
function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy)
}
function inPoly(x: number, y: number, poly: number[][]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const SHIELD = [[0.08, 0.14], [0.5, 0.05], [0.92, 0.14], [0.88, 0.58], [0.5, 0.97], [0.12, 0.58]]
const SHIELD_IN = [[0.19, 0.22], [0.5, 0.15], [0.81, 0.22], [0.78, 0.55], [0.5, 0.85], [0.22, 0.55]]
const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5
  const r = i % 2 ? 0.12 : 0.28
  return [0.5 + Math.cos(a) * r, 0.45 + Math.sin(a) * r * 0.75]
})
function inCrest(u: number, v: number) {
  return (inPoly(u, v, SHIELD) && !inPoly(u, v, SHIELD_IN)) || inPoly(u, v, STAR)
}

// 0 = branco, 1 = preto, 2 = premium
function baseColor(id: SectorId, tier: string, k: number, rowFrac: number, blk: number, nBlk: number, seatFrac: number, h: number): number {
  switch (id) {
    case 'camarote': case 'tribuna':
      return 2
    case 'leste-sup': {
      // blocos ímpares (1,3,5,7,9) são pretos com desenho; os pares são painéis brancos
      if (k >= 2 && k <= 24 && blk % 2 === 1 && blk <= 9) {
        const v = 1 - (k - 2) / 22
        return mosaicGlyph((blk - 1) / 2, seatFrac, v) ? 0 : 1
      }
      return h < 0.05 ? 1 : 0
    }
    case 'leste-inf':
      return h < 0.06 ? 1 : 0
    case 'oeste-inf':
      return h < 0.08 || (blk % 4 === 1 && k < 4) ? 1 : 0
    case 'oeste-sup-a': case 'oeste-sup-b':
      return blk % 2 === 0 ? (k % 6 === 5 ? 0 : 1) : h < 0.04 ? 1 : 0
    case 'norte':
      return blk % 3 === 1 ? 1 : h < 0.05 ? 1 : 0
    case 'sul':
      return k % 7 === 6 || h < 0.1 ? 0 : 1
  }
  return 0
}

// ---------- assentos ----------
export interface SeatSet {
  id: SectorId
  count: number
  pos: Float32Array // x,y,z (y = degrau)
  yaw: Float32Array
  row: Uint8Array // 1-based
  num: Uint16Array // 1-based dentro da fila
  blk: Uint8Array
  base: Uint8Array // 0 branco, 1 preto, 2 premium
  shade: Float32Array
  uv: Float32Array // posição da cadeira no mapa de sombras dos degraus
  rowStart: Int32Array // índice do primeiro assento de cada descrição de fila
  rowDescCount: number
  rowOfIdx: Uint8Array // índice da descrição da fila
  rows: number // total de filas rotuladas
  centroid: [number, number, number]
  extent: number
}

interface RowDesc { tier: 'lower' | 'upper' | 'deck'; k: number; label: number }

function rowDescs(def: SectorDef): RowDesc[] {
  const out: RowDesc[] = []
  let label = 1
  if (def.tags.includes('lower')) for (let k = 0; k < N_LOWER; k++) out.push({ tier: 'lower', k, label: label++ })
  if (def.tags.includes('deck')) for (let k = 0; k < N_DECK; k++) out.push({ tier: 'deck', k, label: label++ })
  if (def.tags.includes('upper')) for (let k = 0; k < N_UP_MAX; k++) out.push({ tier: 'upper', k, label: label++ })
  return out
}

function rowGeom(r: RowDesc, phi: number): { d: number; y: number; ok: boolean } {
  const g = gapFactor(phi)
  if (r.tier === 'lower') return { d: D_L0 + r.k * DEPTH + 0.41, y: Y_L0 + r.k * RISE_L, ok: true }
  if (r.tier === 'deck') {
    const stepD = (GAP_D * g) / N_DECK
    return { d: D_LEND + r.k * stepD + stepD * 0.5, y: Y_LEND + r.k * 0.25 * g, ok: g > 0.6 }
  }
  const nU = rowsUpper(phi)
  return { d: dU0(g) + r.k * DEPTH + 0.41, y: yU0(g) + r.k * riseU(g), ok: r.k < nU }
}

let CACHE: Record<string, SeatSet> | null = null
export function getSeats(): Record<SectorId, SeatSet> {
  if (CACHE) return CACHE as Record<SectorId, SeatSet>
  const res: Record<string, SeatSet> = {}
  for (const def of SECTORS) res[def.id] = buildSector(def)
  CACHE = res
  return res as Record<SectorId, SeatSet>
}

function buildSector(def: SectorDef): SeatSet {
  const rows = rowDescs(def)
  const px: number[] = [], py: number[] = [], pz: number[] = []
  const yaws: number[] = [], rws: number[] = [], nums: number[] = [], blks: number[] = [], bases: number[] = [], shades: number[] = [], rowOf: number[] = [], uvs: number[] = []
  const rowStart = new Int32Array(rows.length + 1)
  const nBlk = def.blocks[1] - def.blocks[0]
  const M = 14
  const pitch = def.tags.includes('deck') ? 0.62 : SEAT_PITCH
  let rowsMax = 0

  rows.forEach((r, ri) => {
    rowStart[ri] = px.length
    let counter = 0
    for (let j = def.blocks[0]; j < def.blocks[1]; j++) {
      const a = U0 + j * DU + AISLE_PAD
      const b = U0 + (j + 1) * DU - AISLE_PAD
      const phis: number[] = [], cum: number[] = [0]
      let prev: [number, number] | null = null
      for (let m = 0; m <= M; m++) {
        const phi = lerp(a, b, m / M)
        phis.push(phi)
        const gm = rowGeom(r, phi)
        const p = ringPt(phi, gm.d)
        if (prev) cum.push(cum[m - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1]))
        prev = p
      }
      const L = cum[M]
      const n = Math.floor(L / pitch)
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) / n) * L
        let m = 1
        while (m < M && cum[m] < s) m++
        const t = (s - cum[m - 1]) / Math.max(1e-6, cum[m] - cum[m - 1])
        const phi = lerp(phis[m - 1], phis[m], t)
        const gm = rowGeom(r, phi)
        if (!gm.ok) continue
        const p = ringPt(phi, gm.d)
        const e = 0.003
        const p1 = ringPt(phi - e, gm.d), p2 = ringPt(phi + e, gm.d)
        let tx = p2[0] - p1[0], tz = p2[1] - p1[1]
        const tl = Math.hypot(tx, tz) || 1
        tx /= tl; tz /= tl
        let nx = -tz, nz = tx
        if (nx * -p[0] + nz * -p[1] < 0) { nx = -nx; nz = -nz }
        counter++
        px.push(p[0]); py.push(gm.y); pz.push(p[1])
        yaws.push(Math.atan2(nx, nz))
        rws.push(r.label)
        nums.push(counter)
        blks.push(j - def.blocks[0])
        const idxHash = hash32(px.length * 31 + SECTOR_INDEX[def.id] * 7919)
        bases.push(baseColor(def.id, r.tier, r.k, 0, j - def.blocks[0], nBlk, (i + 0.5) / n, idxHash))
        shades.push(shadeAt(gm.d))
        // índice do trecho "degrau" desta fila em profile()
        const segIdx = r.tier === 'lower' ? 2 + 2 * r.k : r.tier === 'deck' ? 2 + 2 * N_LOWER + 2 * r.k : 3 + 2 * N_LOWER + 2 * N_DECK + 2 * r.k
        uvs.push((((phi - U0) / TAU) % 1 + 1) % 1, (segIdx + 0.5) / PROFILE_SEGS)
        rowOf.push(ri)
      }
    }
    if (counter > 0) rowsMax = Math.max(rowsMax, r.label)
  })
  rowStart[rows.length] = px.length

  const count = px.length
  const pos = new Float32Array(count * 3)
  let cx = 0, cy = 0, cz = 0
  for (let i = 0; i < count; i++) {
    pos[i * 3] = px[i]; pos[i * 3 + 1] = py[i]; pos[i * 3 + 2] = pz[i]
    cx += px[i]; cy += py[i]; cz += pz[i]
  }
  cx /= count; cy /= count; cz /= count
  let ext = 0
  for (let i = 0; i < count; i += 7) ext = Math.max(ext, Math.hypot(px[i] - cx, pz[i] - cz))
  return {
    id: def.id, count, pos,
    yaw: Float32Array.from(yaws), row: Uint8Array.from(rws), num: Uint16Array.from(nums),
    blk: Uint8Array.from(blks), base: Uint8Array.from(bases), shade: Float32Array.from(shades), uv: Float32Array.from(uvs),
    rowStart, rowDescCount: rows.length, rowOfIdx: Uint8Array.from(rowOf), rows: rowsMax,
    centroid: [cx, cy, cz], extent: ext * 2,
  }
}

export function totalSeats() {
  const s = getSeats()
  return SECTORS.reduce((a, d) => a + s[d.id].count, 0)
}

// vizinho na mesma fila (dir = ±1) ou -1
export function neighbor(set: SeatSet, idx: number, dir: 1 | -1): number {
  const ri = set.rowOfIdx[idx]
  const j = idx + dir
  if (j < set.rowStart[ri] || j >= set.rowStart[ri + 1]) return -1
  return j
}

// contorno 2D do setor (planta) para o minimapa
export function sectorOutline(def: SectorDef, steps = 10): [number, number][] {
  const g1 = def.tags.includes('lower') ? D_L0 : def.tags.includes('deck') ? D_LEND + 0.5 : D_LEND + GAP_D
  let d2 = D_L0 + N_LOWER * DEPTH
  if (def.tags.includes('upper')) d2 = def.id === 'leste-sup' ? 50 : def.id === 'oeste-sup-a' || def.id === 'oeste-sup-b' ? 41 : 34
  if (def.tags.includes('deck')) d2 = D_LEND + GAP_D - 0.5
  const a = U0 + def.blocks[0] * DU
  const b = U0 + def.blocks[1] * DU
  const n = Math.max(2, Math.ceil(((b - a) / DU) * steps / 2))
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) pts.push(ringPt(lerp(a, b, i / n), g1))
  for (let i = n; i >= 0; i--) pts.push(ringPt(lerp(a, b, i / n), d2))
  return pts
}
