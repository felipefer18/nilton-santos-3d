// Estrutura modelada no Blender (cobertura, arcos, pilares, fachada, pórticos e anexos) com sombras por vértice.
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { ringPt, ROOF_RIM_D, ROOF_RIM_Y } from '../lib/stadium'
import { grain } from './materials'

const URL = '/models/estrutura.glb'
const DRACO = '/draco/'
useGLTF.preload(URL, DRACO)

type Fade = 'membrane' | 'steel' | 'facade' | 'arches' | 'cables' | 'solid'
const FADE: Record<string, Fade> = {
  roof_membrane: 'membrane', roof_steel: 'steel', facade: 'facade', facade_glass: 'facade', facade_trim: 'facade',
  arches: 'arches', cables: 'cables',
}

function target(kind: Fade, mode: string, full: boolean) {
  const sector = mode === 'sector'
  switch (kind) {
    case 'membrane': return full ? 1 : 0.08
    case 'steel': return full ? 1 : sector ? 0.04 : 0.1
    case 'facade': return full ? 1 : 0
    case 'arches': return sector ? 0.12 : 1
    case 'cables': return sector ? 0.03 : full ? 1 : 0.12
    default: return 1
  }
}

export function Baked() {
  const { scene } = useGLTF(URL, DRACO)
  const parts = useMemo(() => {
    const list: { mat: THREE.MeshStandardMaterial; kind: Fade }[] = []
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const name = m.name.replace(/_\d+$/, '')
      const mat = (m.material as THREE.MeshStandardMaterial).clone()
      mat.side = THREE.DoubleSide
      if (name === 'roof_membrane') {
        // por baixo a lona é bem mais escura que por cima (como nas fotos)
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying float vUp;\nvarying vec3 vToCam;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvUp = cameraPosition.y - (modelMatrix * vec4(transformed, 1.0)).y;')
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vUp;')
            .replace('#include <color_fragment>', '#include <color_fragment>\nif (vUp < 0.0) diffuseColor.rgb *= vec3(0.36, 0.34, 0.31);')
        }
        mat.customProgramCacheKey = () => 'membrane'
      } else if (['facade', 'portals', 'annex', 'pylons', 'annex_dark'].includes(name)) {
        grain(mat, 0.16, 0.7)
      }
      m.material = mat
      m.frustumCulled = false
      m.raycast = () => {}
      list.push({ mat, kind: FADE[name] ?? 'solid' })
    })
    return list
  }, [scene])

  useFrame((_, dt) => {
    const st = useStore.getState()
    const full = st.mode === 'seat' || !st.introDone || st.roofVisible
    const k = 1 - Math.exp(-dt * 3.5)
    for (const { mat, kind } of parts) {
      if (kind === 'solid') continue
      const t = target(kind, st.mode, full)
      mat.opacity += (t - mat.opacity) * k
      if (Math.abs(mat.opacity - t) < 0.004) mat.opacity = t
      mat.transparent = mat.opacity < 0.995
      mat.depthWrite = mat.opacity > 0.6
      mat.visible = mat.opacity > 0.01
    }
  })

  return (
    <>
      <primitive object={scene} />
      <Lamps />
    </>
  )
}

// holofotes no aro interno da cobertura
function Lamps() {
  const night = useStore((s) => s.night)
  const mesh = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const L = 130
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.7, 0.5), mat, L)
    const o = new THREE.Object3D()
    for (let i = 0; i < L; i++) {
      const [x, z] = ringPt((i / L) * Math.PI * 2, ROOF_RIM_D - 1.2)
      o.position.set(x, ROOF_RIM_Y + 1.3, z)
      o.lookAt(0, 6, 0)
      o.updateMatrix()
      lm.setMatrixAt(i, o.matrix)
    }
    lm.frustumCulled = false
    lm.raycast = () => {}
    return lm
  }, [])
  useEffect(() => {
    const m = mesh.material as THREE.MeshBasicMaterial
    m.color.set(night ? '#ffffff' : '#9a9da3').multiplyScalar(night ? 5 : 1)
  }, [night, mesh])
  useFrame(() => {
    const st = useStore.getState()
    mesh.visible = st.mode === 'seat' || !st.introDone || st.roofVisible || st.mode === 'overview'
  })
  return <primitive object={mesh} />
}
