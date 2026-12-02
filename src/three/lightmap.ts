// Mapas de sombra calculados no Blender (blender/build.py).
import * as THREE from 'three'
import { asset } from '../lib/assets'

export const TERRACE_URL = '/models/sombra-degraus.png'
export const GROUND_URL = '/models/sombra-campo.png'

const cache = new Map<string, THREE.Texture>()
export function shadowTexture(url: string) {
  let t = cache.get(url)
  if (!t) {
    t = new THREE.TextureLoader().load(url)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    cache.set(url, t)
  }
  return t
}

let pixels: Promise<ImageData> | null = null
function terracePixels() {
  pixels ??= new Promise<ImageData>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = img.width / 2; c.height = img.height
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(img, 0, 0, c.width, c.height)
      resolve(ctx.getImageData(0, 0, c.width, c.height))
    }
    img.onerror = reject
    img.src = asset(TERRACE_URL)
  })
  return pixels
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))

// luminosidade (0..1) de cada cadeira, lida do mapa de sombras
export async function seatLight(uv: Float32Array): Promise<Float32Array> {
  const data = await terracePixels()
  const out = new Float32Array(uv.length / 2)
  for (let i = 0; i < out.length; i++) {
    const x = Math.min(data.width - 1, Math.floor(uv[i * 2] * data.width))
    const y = Math.min(data.height - 1, Math.floor((1 - uv[i * 2 + 1]) * data.height))
    out[i] = 0.3 + 0.7 * toLinear(data.data[(y * data.width + x) * 4] / 255)
  }
  return out
}
