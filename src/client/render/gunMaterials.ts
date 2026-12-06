import * as THREE from 'three';
import { TIER_COLOR } from '../../shared/weapons';
import { fbm } from './textures';

/**
 * Weapon surface shading. Every gun part shares a small set of PBR materials whose detail is
 * computed in the shader from the part's own object-space position (triplanar), so geometry of any
 * size gets the same texel density without UV work:
 *  - fine grain / anodizing / polymer stipple (roughness + albedo),
 *  - long scratches,
 *  - large grime blotches,
 *  - edge wear: where the surface normal turns fast (bevels and corners) the finish rubs off and the
 *    bare metal shows through, like on a carried weapon.
 * Upgraded tiers add an animated energy pattern on top.
 */

export const camoTime = { value: 0 };

let grain: THREE.DataTexture | null = null;
/** R: fine grain, G: scratches, B: large blotches (tileable). */
function grainTex() {
  if (grain) return grain;
  const n = 256;
  const d = new Uint8Array(n * n * 4);
  const scratch = new Float32Array(n * n);
  let s = 1337;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 140; k++) {
    let x = rnd() * n, y = rnd() * n;
    const a = rnd() * Math.PI, len = 8 + rnd() * 40, w = 0.4 + rnd() * 0.6;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (let t = 0; t < len; t++) {
      const xi = ((Math.round(x) % n) + n) % n, yi = ((Math.round(y) % n) + n) % n;
      scratch[yi * n + xi] = Math.min(1, scratch[yi * n + xi] + w * (1 - Math.abs(t / len - 0.5)));
      x += dx; y += dy;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n;
    d[i * 4] = fbm(u, v, 32, 3, 71) * 255;
    d[i * 4 + 1] = scratch[i] * 255;
    d[i * 4 + 2] = fbm(u, v, 4, 4, 72) * 255;
    d[i * 4 + 3] = 255;
  }
  grain = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

export interface GunFinish {
  color: number;
  metalness: number;
  roughness: number;
  /** colour of the bare material under the finish (shown on worn edges) */
  wearColor?: number;
  wear?: number; // 0..1 edge wear strength
  grime?: number; // 0..1 dark blotches
  scratches?: number; // 0..1
  grain?: number; // 0..1 fine roughness/albedo noise
  scale?: number; // pattern tiles per metre
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

export function gunMaterial(key: string, f: GunFinish, tier = 0): THREE.MeshStandardMaterial {
  const ck = key + ':' + tier;
  const hit = cache.get(ck);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({
    color: f.color, metalness: f.metalness, roughness: f.roughness,
    emissive: f.emissive ?? 0, emissiveIntensity: f.emissiveIntensity ?? 1,
    transparent: !!f.transparent, opacity: f.opacity ?? 1,
  });
  const camo = tier > 0 && !f.emissive;
  if (camo) {
    // upgraded finish: dark base tinted towards the tier colour, more metallic
    m.color = new THREE.Color(f.color).lerp(new THREE.Color(0x15151a), 0.4).lerp(new THREE.Color(TIER_COLOR[tier]), 0.12);
    m.metalness = Math.max(f.metalness, 0.6);
  }
  const u = {
    gGrain: { value: grainTex() },
    gWearCol: { value: new THREE.Color(f.wearColor ?? 0x8a8c8e) },
    gParams: { value: new THREE.Vector4(f.wear ?? 0.5, f.grime ?? 0.35, f.scratches ?? 0.4, f.grain ?? 0.5) },
    gScale: { value: f.scale ?? 7 },
    camoTime,
    camoColor: { value: new THREE.Color(TIER_COLOR[tier]) },
    camoTier: { value: camo ? tier : 0 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGP;\nvarying vec3 vGN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position;\nvGN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGP; varying vec3 vGN;
        uniform sampler2D gGrain; uniform vec3 gWearCol; uniform vec4 gParams; uniform float gScale;
        uniform float camoTime; uniform vec3 camoColor; uniform float camoTier;
        vec4 gTri(vec3 p, vec3 n, float s) {
          vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
          return texture2D(gGrain, p.zy * s) * w.x + texture2D(gGrain, p.xz * s) * w.y + texture2D(gGrain, p.xy * s) * w.z;
        }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        {
          vec3 gn = normalize(vGN);
          vec4 fine = gTri(vGP, gn, gScale);
          vec4 big = gTri(vGP, gn, gScale * 0.18);
          float grainV = (fine.r - 0.5) * gParams.w;
          diffuseColor.rgb *= 1.0 + grainV * 0.35;
          roughnessFactor = clamp(roughnessFactor + grainV * 0.25, 0.04, 1.0);
          // grime collects in large soft blotches
          float grime = smoothstep(0.45, 0.8, big.b) * gParams.y;
          diffuseColor.rgb *= 1.0 - grime * 0.45;
          roughnessFactor = mix(roughnessFactor, 0.95, grime * 0.6);
          // scratches: brighter, smoother lines
          float scr = smoothstep(0.35, 0.85, fine.g) * gParams.z * smoothstep(0.3, 0.6, big.b + 0.2);
          // edge wear where the normal bends quickly (bevels / corners)
          float curv = length(fwidth(gn)) / max(length(fwidth(vGP)) * 220.0, 1e-4);
          float edge = smoothstep(0.6, 1.8, curv) * smoothstep(0.45, 0.85, big.r + fine.r * 0.35);
          float wear = clamp(max(edge * gParams.x * 0.85, scr * 0.45), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, gWearCol, wear);
          metalnessFactor = mix(metalnessFactor, 0.95, wear * step(0.5, gWearCol.r + gWearCol.g));
          roughnessFactor = mix(roughnessFactor, 0.28, wear);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (camoTier > 0.5) {
          vec3 cp = vGP * 28.0;
          float wv = sin(cp.x + sin(cp.z * 0.7 + camoTime * 2.0) * 2.0 + camoTime * 1.5) * sin(cp.z * 1.3 - camoTime * 2.2 + cp.y * 2.0);
          float lines = smoothstep(0.75, 0.98, abs(wv));
          float pulse = 0.6 + 0.4 * sin(camoTime * 4.0 + cp.z * 0.5);
          totalEmissiveRadiance += camoColor * lines * pulse * (0.6 + camoTier * 0.7);
        }`);
  };
  m.customProgramCacheKey = () => 'gun' + (camo ? 'c' : '');
  cache.set(ck, m);
  return m;
}

/** The arsenal's shared finishes. */
export const FINISH = {
  /** parkerized / phosphated steel: receivers, slides, barrels */
  steel: { color: 0x2a2b2d, metalness: 0.85, roughness: 0.48, wearColor: 0x9c9fa3, wear: 0.75, grime: 0.35, scratches: 0.45, grain: 0.6, scale: 9 },
  /** blued / darker steel for small parts */
  blued: { color: 0x1b1d21, metalness: 0.9, roughness: 0.35, wearColor: 0x8e949c, wear: 0.6, grime: 0.25, scratches: 0.5, grain: 0.4, scale: 11 },
  /** bare machined steel: bolts, pins, muzzle devices' inner faces */
  bare: { color: 0x7d8085, metalness: 1, roughness: 0.32, wearColor: 0xaeb2b8, wear: 0.3, grime: 0.4, scratches: 0.6, grain: 0.7, scale: 14 },
  /** hard-anodized aluminium: rails, handguards, optics */
  alu: { color: 0x26282b, metalness: 0.7, roughness: 0.42, wearColor: 0xb7bbc0, wear: 0.9, grime: 0.3, scratches: 0.35, grain: 0.35, scale: 8 },
  /** textured glass-filled polymer: grips, stocks, magazines */
  polymer: { color: 0x1d1d1c, metalness: 0.02, roughness: 0.78, wearColor: 0x3a3936, wear: 0.5, grime: 0.45, scratches: 0.25, grain: 1, scale: 20 },
  /** olive drab painted furniture */
  olive: { color: 0x3b3f2a, metalness: 0.1, roughness: 0.66, wearColor: 0x6d6a58, wear: 0.8, grime: 0.5, scratches: 0.35, grain: 0.7, scale: 10 },
  /** sand cerakote */
  tan: { color: 0x7a6a4f, metalness: 0.15, roughness: 0.6, wearColor: 0x9a9ea2, wear: 0.85, grime: 0.55, scratches: 0.4, grain: 0.6, scale: 10 },
  rubber: { color: 0x121212, metalness: 0, roughness: 0.95, wearColor: 0x262626, wear: 0.2, grime: 0.5, scratches: 0.05, grain: 1, scale: 24 },
  /** oiled hardwood */
  wood: { color: 0x5b3820, metalness: 0, roughness: 0.55, wearColor: 0x8a6040, wear: 0.7, grime: 0.6, scratches: 0.3, grain: 1, scale: 6 },
  brass: { color: 0xb08a3e, metalness: 1, roughness: 0.3, wearColor: 0xd8b86a, wear: 0.4, grime: 0.4, scratches: 0.3, grain: 0.5, scale: 14 },
  copper: { color: 0xa45a30, metalness: 0.95, roughness: 0.35, wearColor: 0xd08a5a, wear: 0.5, grime: 0.45, scratches: 0.3, grain: 0.5, scale: 12 },
  /** dark coated lens glass (reflective) */
  lens: { color: 0x0e1820, metalness: 0.95, roughness: 0.06, wear: 0, grime: 0, scratches: 0, grain: 0, transparent: true, opacity: 0.38 },
} satisfies Record<string, GunFinish>;
export type FinishKey = keyof typeof FINISH;

export function finish(k: FinishKey, tier = 0) {
  // only the main body finishes take the upgrade pattern
  const t = k === 'steel' || k === 'alu' || k === 'polymer' || k === 'olive' || k === 'tan' || k === 'wood' ? tier : 0;
  return gunMaterial(k, FINISH[k], t);
}
