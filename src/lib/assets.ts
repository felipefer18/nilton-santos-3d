// No pacote de arquivo único (scripts/pacote.mjs) os arquivos vão embutidos em window.__ASSETS__.
// No modo normal este módulo não muda nada.
import * as THREE from 'three'

declare global {
  interface Window { __ASSETS__?: Record<string, string> }
}

export const isStandalone = typeof window !== 'undefined' && !!window.__ASSETS__
export const asset = (path: string) => (typeof window !== 'undefined' && window.__ASSETS__?.[path]) || path

// cobre os carregadores do three (modelo, decodificador Draco e texturas)
if (isStandalone) THREE.DefaultLoadingManager.setURLModifier(asset)
