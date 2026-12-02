import * as THREE from 'three'

const cv = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}
const tex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function stadiumPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, half: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(cx - half, cy - r)
  ctx.lineTo(cx + half, cy - r)
  ctx.arc(cx + half, cy, r, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(cx - half, cy + r)
  ctx.arc(cx - half, cy, r, Math.PI / 2, (3 * Math.PI) / 2)
  ctx.closePath()
}

function pitchLines(ctx: CanvasRenderingContext2D, s: number, cx: number, cy: number) {
  const L = 105, W = 68
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = Math.max(1.2, 0.14 * s)
  const X = (m: number) => cx + m * s, Y = (m: number) => cy + m * s
  ctx.strokeRect(X(-L / 2), Y(-W / 2), L * s, W * s)
  ctx.beginPath(); ctx.moveTo(X(0), Y(-W / 2)); ctx.lineTo(X(0), Y(W / 2)); ctx.stroke()
  ctx.beginPath(); ctx.arc(X(0), Y(0), 9.15 * s, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.arc(X(0), Y(0), 0.25 * s, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
  for (const sg of [-1, 1]) {
    ctx.strokeRect(sg < 0 ? X(-L / 2) : X(L / 2 - 16.5), Y(-20.16), 16.5 * s, 40.32 * s)
    ctx.strokeRect(sg < 0 ? X(-L / 2) : X(L / 2 - 5.5), Y(-9.16), 5.5 * s, 18.32 * s)
    const sx = sg * (L / 2 - 11)
    ctx.beginPath(); ctx.arc(X(sx), Y(0), 0.25 * s, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    const a0 = sg < 0 ? -0.93 : Math.PI - 0.93
    ctx.arc(X(sx), Y(0), 9.15 * s, a0, a0 + 1.86)
    ctx.stroke()
  }
  for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    ctx.beginPath()
    const a = Math.atan2(-sy, -sx)
    ctx.arc(X((sx * L) / 2), Y((sy * W) / 2), 1 * s, a - Math.PI / 2, a + Math.PI / 2)
    ctx.stroke()
  }
}

function mow(ctx: CanvasRenderingContext2D, s: number, cx: number, cy: number) {
  const L = 105, W = 68, n = 14
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? '#2f8a39' : '#3a9a44'
    ctx.fillRect(cx + (-L / 2 + (i * L) / n) * s, cy - (W / 2) * s, (L / n) * s + 1, W * s)
  }
}

export function makeInfieldTexture(quality: 'high' | 'low') {
  const W = quality === 'high' ? 2048 : 1280
  const H = Math.round((W * 126) / 190)
  const c = cv(W, H)
  const ctx = c.getContext('2d')!
  const s = W / 190
  const cx = W / 2, cy = H / 2
  ctx.fillStyle = '#2d5fc0'; ctx.fillRect(0, 0, W, H)
  // faixas de aquecimento / textura sutil
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 40, 2)
  }
  const half = 42.2 * s, rIn = 36.5 * s, lane = 1.22 * s
  for (let i = 7; i >= 0; i--) {
    stadiumPath(ctx, cx, cy, half, rIn + (i + 1) * lane)
    ctx.fillStyle = i % 2 ? '#2a58b6' : '#2c5cbd'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, 0.06 * s); ctx.stroke()
  }
  stadiumPath(ctx, cx, cy, half, rIn)
  ctx.fillStyle = '#2f8a39'; ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.2, 0.12 * s); ctx.stroke()
  mow(ctx, s, cx, cy)
  pitchLines(ctx, s, cx, cy)
  // piso escuro de proteção na beira do lado Oeste (como nas fotos)
  ctx.fillStyle = '#26282c'
  ctx.fillRect(cx - 62 * s, cy + 40 * s, 124 * s, 23 * s)
  const t = tex(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  t.anisotropy = 16
  // escudo na área azul lateral
  const img = new Image()
  img.onload = () => {
    const h = 11 * s, w = (h * img.width) / img.height
    ctx.save(); ctx.translate(cx, cy - 53.2 * s); ctx.rotate(Math.PI); ctx.globalAlpha = 0.92; ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore()
    t.needsUpdate = true
  }
  img.src = '/escudo.png'
  return t
}

export function makePracticePitch() {
  const c = cv(1024, 672)
  const ctx = c.getContext('2d')!
  const s = 1024 / 125
  ctx.fillStyle = '#2d5fc0'; ctx.fillRect(0, 0, 1024, 672)
  mow(ctx, s, 512, 336)
  pitchLines(ctx, s, 512, 336)
  return tex(c)
}

export function makeFacadeTexture() {
  const c = cv(512, 256)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#e8e6df'); g.addColorStop(0.55, '#d9d6cc'); g.addColorStop(1, '#a8a49a')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256)
  // faixas horizontais de janelas e frestas verticais
  ctx.fillStyle = 'rgba(40,42,48,0.78)'
  for (const y of [150, 112, 74]) ctx.fillRect(0, y, 512, 14)
  ctx.fillStyle = 'rgba(0,0,0,0.12)'
  for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 3, 256)
  ctx.fillStyle = 'rgba(232,168,56,0.55)'
  ctx.fillRect(0, 226, 512, 12)
  return tex(c)
}

export function makeRoofTexture() {
  const c = cv(256, 256)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f4f3ef'; ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(120,120,125,0.28)'; ctx.lineWidth = 2
  for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke() }
  for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(90,86,70,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * 256, Math.random() * 256, 30, 6) }
  return tex(c)
}

export function makeLedTexture() {
  const c = cv(1024, 64)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#0b0c10'; ctx.fillRect(0, 0, 1024, 64)
  ctx.font = '700 34px "Barlow Condensed", Impact, sans-serif'
  ctx.textBaseline = 'middle'
  const words = ['BOTAFOGO', '★', 'GLORIOSO', '★', 'NILTON SANTOS', '★', 'ALVINEGRO', '★']
  let x = 16, i = 0
  while (x < 1024) {
    const w = words[i++ % words.length]
    ctx.fillStyle = w === '★' ? '#f2c14e' : '#ffffff'
    ctx.fillText(w, x, 34)
    x += ctx.measureText(w).width + 34
  }
  const t = tex(c)
  t.wrapS = THREE.RepeatWrapping
  return t
}

export function makeSignTexture(text: string, widthM: number, crest = false) {
  const W = Math.round(widthM * 80), H = 100
  const c = cv(W, H)
  const ctx = c.getContext('2d')!
  const t = tex(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  const draw = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let size = 54
    do { ctx.font = `700 ${size}px "Barlow Condensed", Impact, sans-serif`; size -= 2 } while (ctx.measureText(text).width > W * (img ? 0.72 : 0.92) && size > 18)
    ctx.fillText(text, W / 2 + (img ? 34 : 0), H / 2)
    if (img) {
      const h = 84, w = (h * img.width) / img.height
      ctx.drawImage(img, Math.max(6, W / 2 - ctx.measureText(text).width / 2 - w + 20), (H - h) / 2, w, h)
    }
    t.needsUpdate = true
  }
  draw()
  if (crest) { const img = new Image(); img.onload = () => draw(img); img.src = '/escudo.png' }
  return t
}

export function makeScreenTexture() {
  const canvas = cv(640, 332)
  const texture = tex(canvas)
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping
  return { canvas, texture }
}

export function drawScreen(canvas: HTMLCanvasElement, away: string, info: string) {
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#07080b'; ctx.fillRect(0, 0, 640, 332)
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 0, 640, 10)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.font = '800 92px "Barlow Condensed", Impact, sans-serif'
  ctx.fillText('BOTAFOGO', 320, 92)
  ctx.fillStyle = '#f2c14e'; ctx.font = '700 40px "Barlow Condensed", Impact, sans-serif'
  ctx.fillText('x', 320, 158)
  ctx.fillStyle = '#fff'; ctx.font = '700 68px "Barlow Condensed", Impact, sans-serif'
  ctx.fillText(away.toUpperCase(), 320, 218)
  ctx.fillStyle = '#a3a3ad'; ctx.font = '600 30px "Barlow Condensed", Impact, sans-serif'
  ctx.fillText(info.toUpperCase(), 320, 290)
}
