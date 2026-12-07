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
  /** wood grain: streaks along the weapon-local Y axis (grips) — strength 0..1 */
  vein?: number;
  /** wood grain running along the weapon (stocks and forends) instead of along a grip */
  veinAlongZ?: boolean;
  /** cut checkering (diamond knurl on the side faces) — strength 0..1 */
  checker?: number;
  /** hand-cut scroll engraving on the side faces — strength 0..1 */
  engrave?: number;
  /** colour case-hardening mottle (blue / straw / plum) — strength 0..1 */
  mottle?: number;
  /** pattern frequency multiplier for checker / engraving (1 = default pitch) */
  pitch?: number;
  /** checkering only inside an oval panel on the side faces: [z, y, half-length z, half-length y, angle] (weapon space) */
  panel?: [number, number, number, number, number];
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * The revolver line also picks up a faint reflection of a soft studio environment, so polished nickel,
 * bluing and case colours read as metal even in the dark rooms (other weapons are left as they were).
 */
const REVOLVER_FINISH = new Set(['gunBlue', 'blackened', 'casehard', 'nickel', 'engraved', 'gold', 'agedCopper', 'walnut', 'walnutCheck', 'rosewood', 'rosewoodCheck', 'oxblood', 'bone']);
const isRevolverKey = (key: string) => REVOLVER_FINISH.has(key) || /^(drifter|undertaker|sovereign|lodestar|marshal|wraith|lancet):/.test(key);
const revolverMats = new Set<THREE.MeshStandardMaterial>();
let revolverEnv: { tex: THREE.Texture | null; k: number } = { tex: null, k: 0 };
function applyRevolverEnv(m: THREE.MeshStandardMaterial) {
  if (m.envMap !== revolverEnv.tex) { m.envMap = revolverEnv.tex; m.needsUpdate = true; }
  m.envMapIntensity = revolverEnv.k;
}
/** Environment for the revolver finishes (one per renderer: set it when a renderer starts, null when it goes). */
export function setRevolverEnvironment(tex: THREE.Texture | null, intensity = 0.3) {
  revolverEnv = { tex, k: intensity };
  for (const m of revolverMats) applyRevolverEnv(m);
}

export function gunMaterial(key: string, f: GunFinish, tier = 0): THREE.MeshStandardMaterial {
  const ck = key + ':' + tier;
  const hit = cache.get(ck);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({
    color: f.color, metalness: f.metalness, roughness: f.roughness,
    emissive: f.emissive ?? 0, emissiveIntensity: f.emissiveIntensity ?? 1,
    transparent: !!f.transparent, opacity: f.opacity ?? 1,
  });
  if (isRevolverKey(key)) { revolverMats.add(m); applyRevolverEnv(m); }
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
    gExtra: { value: new THREE.Vector4(f.vein ?? 0, f.checker ?? 0, f.engrave ?? 0, f.mottle ?? 0) },
    gPitch: { value: f.pitch ?? 1 },
    gPanel: { value: new THREE.Vector4(...(f.panel ? f.panel.slice(0, 4) : [0, 0, 0, 0])) },
    gPanelA: { value: f.panel?.[4] ?? 0 },
    gVeinZ: { value: f.veinAlongZ ? 1 : 0 },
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
        uniform vec4 gExtra; uniform float gPitch; uniform vec4 gPanel; uniform float gPanelA; uniform float gVeinZ;
        float gBump = 0.0;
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
          float side = smoothstep(0.55, 0.85, abs(gn.x));
          // wood grain: long streaks along the grip with early/late wood bands and open pores
          if (gExtra.x > 0.0) {
            float warp = big.r * 1.6 + fine.b * 0.5;
            // grips: rings cross the grip; stocks / forends: long streaks run down the length of the gun
            float ph = gVeinZ > 0.5
              ? (vGP.y + vGP.x * 0.3) * 1700.0 + sin(vGP.z * 7.0 + vGP.y * 31.0) * 7.0 + sin(vGP.z * 23.0 - vGP.y * 57.0) * 2.4 + big.r * 3.0
              : (vGP.z * 0.8 + vGP.x * 1.3) * 900.0 + warp * 3.0 + vGP.y * 40.0;
            float aa = 1.0 - smoothstep(0.6, 1.7, fwidth(ph));
            float band = sin(ph);
            float late = smoothstep(0.2, 0.95, band * 0.5 + 0.5) * aa + 0.35 * (1.0 - aa);
            // long gun furniture: finer, softer lines whose strength drifts along the stock (figure)
            float vk = gVeinZ > 0.5 ? 0.5 * (0.55 + 0.45 * sin(vGP.z * 11.0 + vGP.y * 23.0)) : 1.0;
            diffuseColor.rgb *= 1.0 - gExtra.x * (0.26 * late * vk + 0.2 * smoothstep(0.55, 0.9, fine.r));
            roughnessFactor = mix(roughnessFactor, roughnessFactor + 0.18, gExtra.x * late * vk);
            gBump += gExtra.x * late * 0.15 * vk;
          }
          // checkering: two crossing sets of V grooves leave rows of small pyramids
          if (gExtra.y > 0.0) {
            float f = 1500.0 * gPitch;
            bool top = abs(gn.y) > abs(gn.x);
            vec2 cp = top ? vec2(vGP.x, vGP.z) : vec2(vGP.y, vGP.z);
            float u = abs(fract((cp.x + cp.y) * f * 0.7071) - 0.5) * 2.0;
            float v = abs(fract((cp.x - cp.y) * f * 0.7071) - 0.5) * 2.0;
            float pyr = min(u, v);
            float k = gExtra.y * max(side, smoothstep(0.55, 0.85, abs(gn.y)));
            if (gPanel.z > 0.0) {
              // oval panel with a cut border line around it
              vec2 d = vec2(vGP.z, vGP.y) - gPanel.xy;
              float ca = cos(gPanelA), sa = sin(gPanelA);
              d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y) / gPanel.zw;
              float r = length(d);
              float border = (1.0 - smoothstep(0.0, 0.035, abs(r - 1.05))) * side;
              diffuseColor.rgb *= 1.0 - border * 0.6;
              gBump -= border * 0.6;
              k *= 1.0 - smoothstep(0.94, 0.99, r);
            }
            diffuseColor.rgb *= 1.0 - k * 0.38 * (1.0 - smoothstep(0.0, 0.45, pyr));
            roughnessFactor = mix(roughnessFactor, 0.85, k * (1.0 - pyr) * 0.4);
            gBump += k * pyr * 0.8;
          }
          // scroll engraving: rows of spiral scrolls (alternating hand, brick offset) with fine shading
          // hatches between them; the cut is oxidised dark, its shoulders burnished bright
          if (gExtra.z > 0.0) {
            vec2 q = vec2(vGP.z, vGP.y) * 95.0 * gPitch;
            float row = floor(q.y);
            q.x += mod(row, 2.0) * 0.5;
            vec2 cell = floor(q), p = fract(q) - 0.5;
            float hand = mod(cell.x + cell.y, 2.0) * 2.0 - 1.0;
            float r = length(p), a = atan(p.y, p.x) * hand;
            float s = r * 3.2 - a / 6.2832 + fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
            float e = abs(fract(s) - 0.5);
            float scroll = (1.0 - smoothstep(0.07, 0.13, e)) * (1.0 - smoothstep(0.42, 0.5, r)) * smoothstep(0.03, 0.08, r);
            float hatch = (1.0 - smoothstep(0.1, 0.3, abs(fract((q.x + q.y) * 5.0) - 0.5) * 2.0)) * smoothstep(0.44, 0.5, r) * 0.45;
            float cut = max(scroll, hatch);
            float shoulder = (smoothstep(0.12, 0.16, e) * (1.0 - smoothstep(0.16, 0.24, e))) * (1.0 - smoothstep(0.4, 0.5, r));
            // engraved in flowing panels, leaving polished bright fields between them
            float k = gExtra.z * side * smoothstep(0.32, 0.5, big.r);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.38, k * cut);
            diffuseColor.rgb += k * shoulder * 0.06;
            roughnessFactor = mix(roughnessFactor, 0.62, k * cut);
            gBump -= k * cut * 0.7;
          }
          // case colours: heat-tempered blue, straw and plum blotches
          if (gExtra.w > 0.0) {
            float m1 = big.r, m2 = fine.b;
            vec3 cc = mix(vec3(0.06, 0.08, 0.17), vec3(0.24, 0.16, 0.07), smoothstep(0.35, 0.7, m1));
            cc = mix(cc, vec3(0.15, 0.06, 0.13), smoothstep(0.55, 0.85, m2) * 0.8);
            cc = mix(cc, vec3(0.3, 0.31, 0.33), smoothstep(0.7, 0.95, big.b) * 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, cc, gExtra.w * (1.0 - wear));
          }
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gBump != 0.0) {
          // bump from the procedural surface detail (screen-space derivatives, as three's bump map does)
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float hx = dFdx(gBump), hy = dFdy(gBump);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - grad * 0.6);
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
  // ------------------------------------------------------------------ revolver finishes
  /** worn hot-blued carbon steel: deep blue-black, silvered where holsters and hands rub it */
  gunBlue: { color: 0x14171d, metalness: 0.92, roughness: 0.3, wearColor: 0x8a9098, wear: 0.95, grime: 0.3, scratches: 0.3, grain: 0.35, scale: 11 },
  /** blackened (oxide) steel with brassy undertone on worn edges */
  blackened: { color: 0x111112, metalness: 0.85, roughness: 0.44, wearColor: 0x6d6352, wear: 0.85, grime: 0.55, scratches: 0.28, grain: 0.55, scale: 10 },
  /** colour case-hardened steel (frames, hammers) */
  casehard: { color: 0x3a3a3e, metalness: 0.9, roughness: 0.36, wearColor: 0x7e8186, wear: 0.18, grime: 0.35, scratches: 0.35, grain: 0.4, scale: 9, mottle: 0.85 },
  /** satin nickel plating */
  nickel: { color: 0xa9abad, metalness: 1, roughness: 0.26, wearColor: 0x6f6a62, wear: 0.35, grime: 0.35, scratches: 0.55, grain: 0.45, scale: 12 },
  /** bright nickel with hand-cut scroll engraving */
  engraved: { color: 0xb0b1b2, metalness: 1, roughness: 0.24, wearColor: 0x8c8780, wear: 0.25, grime: 0.25, scratches: 0.3, grain: 0.35, scale: 12, engrave: 1, pitch: 1 },
  /** gold inlay / gold-washed small parts */
  gold: { color: 0xc89b3c, metalness: 1, roughness: 0.25, wearColor: 0xe6c27a, wear: 0.3, grime: 0.3, scratches: 0.25, grain: 0.3, scale: 14 },
  /** dark oiled walnut with visible grain */
  walnut: { color: 0x3a2214, metalness: 0, roughness: 0.48, wearColor: 0x6e4a2e, wear: 0.55, grime: 0.5, scratches: 0.25, grain: 0.8, scale: 8, vein: 0.9 },
  /** checkered panel of the same walnut */
  walnutCheck: { color: 0x34200f, metalness: 0, roughness: 0.6, wearColor: 0x5e3e24, wear: 0.4, grime: 0.55, scratches: 0.1, grain: 0.6, scale: 8, vein: 0.5, checker: 1, pitch: 1 },
  /** deep red rosewood, hand carved (legendary grips) */
  rosewood: { color: 0x4a1610, metalness: 0, roughness: 0.42, wearColor: 0x7a3424, wear: 0.45, grime: 0.4, scratches: 0.2, grain: 0.7, scale: 8, vein: 0.6 },
  rosewoodCheck: { color: 0x3e120c, metalness: 0, roughness: 0.55, wearColor: 0x6a2a1c, wear: 0.35, grime: 0.45, scratches: 0.1, grain: 0.5, scale: 8, vein: 0.5, checker: 1, pitch: 1.3 },
  /** oxblood-dyed resin grip (epic) */
  oxblood: { color: 0x560c0b, metalness: 0, roughness: 0.4, wearColor: 0x2a0606, wear: 0.6, grime: 0.7, scratches: 0.35, grain: 0.7, scale: 9, vein: 0.45 },
  /** aged bone / ivory inlay */
  bone: { color: 0xa89878, metalness: 0, roughness: 0.5, wearColor: 0x8a7a5a, wear: 0.6, grime: 0.7, scratches: 0.4, grain: 0.8, scale: 16 },
  /** aged copper fittings: dark brown metal with warm worn edges, never toy-orange */
  agedCopper: { color: 0x6e3a22, metalness: 0.95, roughness: 0.42, wearColor: 0xb06a40, wear: 0.4, grime: 0.6, scratches: 0.25, grain: 0.5, scale: 12 },
  /** dark lead / copper bullet noses seen in the chamber mouths */
  lead: { color: 0x55575a, metalness: 0.6, roughness: 0.55, wearColor: 0x77797c, wear: 0.2, grime: 0.4, scratches: 0.1, grain: 0.6, scale: 20 },
  /** dark coated lens glass (reflective) */
  lens: { color: 0x0e1820, metalness: 0.95, roughness: 0.06, wear: 0, grime: 0, scratches: 0, grain: 0, transparent: true, opacity: 0.38 },
} satisfies Record<string, GunFinish>;
export type FinishKey = keyof typeof FINISH;

export function finish(k: FinishKey, tier = 0) {
  // only the main body finishes take the upgrade pattern
  const t = k === 'steel' || k === 'alu' || k === 'polymer' || k === 'olive' || k === 'tan' || k === 'wood'
    || k === 'gunBlue' || k === 'blackened' || k === 'nickel' || k === 'engraved' ? tier : 0;
  return gunMaterial(k, FINISH[k], t);
}
