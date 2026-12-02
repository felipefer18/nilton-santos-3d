import * as THREE from 'three'

// Grão de concreto/lona por ruído 3D em coordenadas do mundo (não precisa de UV nem de arquivo de textura).
export function grain<T extends THREE.Material>(material: T, amount = 0.22, scale = 1.6): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGrainPos;
float gHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gNoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), f.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float n = gNoise(vGrainPos * ${scale.toFixed(3)} * 4.0) * 0.45 + gNoise(vGrainPos * ${scale.toFixed(3)}) * 0.3 + gNoise(vGrainPos * ${scale.toFixed(3)} * 0.12) * 0.25;
  diffuseColor.rgb *= 1.0 + (n - 0.5) * ${amount.toFixed(3)} * 2.0;
}`)
  }
  material.customProgramCacheKey = () => `grain-${amount}-${scale}`
  return material
}
