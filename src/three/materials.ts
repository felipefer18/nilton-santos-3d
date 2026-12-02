import * as THREE from 'three'

// Grão de concreto/lona por ruído 3D em coordenadas do mundo (não precisa de UV nem de arquivo de textura).
let noise: THREE.DataTexture | null = null
function noiseTexture() {
  if (noise) return noise
  const N = 128, data = new Uint8Array(N * N * 4)
  let seed = 9
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < N * N; i++) { const v = 60 + rnd() * 135; data.set([v, v, v, 255], i * 4) }
  noise = new THREE.DataTexture(data, N, N)
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping
  noise.magFilter = THREE.LinearFilter
  noise.minFilter = THREE.LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  return noise
}

export function grain<T extends THREE.Material>(material: T, amount = 0.22, scale = 1.6): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noiseTexture() }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;\nuniform sampler2D uNoise;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 g = vec2(vGrainPos.x + vGrainPos.z * 0.73, vGrainPos.y + vGrainPos.z * 0.41) * ${(scale / 32).toFixed(5)};
  float n = texture2D(uNoise, g).r * 0.65 + texture2D(uNoise, g * 0.11 + 0.37).r * 0.35;
  diffuseColor.rgb *= 1.0 + (n - 0.5) * ${(amount * 2).toFixed(3)};
}`)
  }
  material.customProgramCacheKey = () => `grain-${amount}-${scale}`
  return material
}
