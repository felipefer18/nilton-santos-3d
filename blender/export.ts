// Exporta os degraus (mesma geometria do app) para o Blender usar como base do cálculo de sombras.
import { writeFileSync } from 'node:fs'
import { buildTerrace } from '../src/three/geometry'
import { NB, getSeats, SECTORS } from '../src/lib/stadium'

const g = buildTerrace(Array.from({ length: NB }, (_, i) => i), ['wall', 'lower', 'deck', 'upper', 'back'])
const round = (a: ArrayLike<number>) => Array.from(a, (v) => Math.round(v * 10000) / 10000)
const seats = getSeats()
writeFileSync(new URL('./data.json', import.meta.url), JSON.stringify({
  pos: round(g.getAttribute('position').array),
  uv: round(g.getAttribute('uv').array),
  seats: SECTORS.reduce((n, s) => n + seats[s.id].count, 0),
}))
console.log('vértices', g.getAttribute('position').count)
