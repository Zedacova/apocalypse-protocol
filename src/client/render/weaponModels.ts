import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TIER_COLOR } from '../../shared/weapons';
import type { Materials } from './materials';

export interface WeaponModel {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  mag: THREE.Object3D | null;
  slide: THREE.Object3D | null;
  pump: THREE.Object3D | null;
  grip: THREE.Vector3; // right hand
  fore: THREE.Vector3; // left hand
  sightY: number; // height of sight line above origin
  length: number;
  glow: THREE.Object3D[];
}

const camoCache = new Map<string, THREE.MeshStandardMaterial>();
export const camoTime = { value: 0 };

/** Animated energy camouflage for upgraded (Pack-a-Punch style) weapons. */
export function camoMaterial(base: THREE.MeshStandardMaterial, tier: number): THREE.MeshStandardMaterial {
  const key = base.uuid + ':' + tier;
  const cached = camoCache.get(key);
  if (cached) return cached;
  const m = base.clone();
  const col = new THREE.Color(TIER_COLOR[tier]);
  m.color = new THREE.Color(0x1a1a1f).lerp(col, 0.18);
  m.metalness = 0.8;
  m.roughness = 0.35;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.camoTime = camoTime;
    sh.uniforms.camoColor = { value: col };
    sh.uniforms.camoTier = { value: tier };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCamo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCamo;\nuniform float camoTime;\nuniform vec3 camoColor;\nuniform float camoTier;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 cp = vCamo * 28.0;
        float w = sin(cp.x + sin(cp.z * 0.7 + camoTime * 2.0) * 2.0 + camoTime * 1.5) * sin(cp.z * 1.3 - camoTime * 2.2 + cp.y * 2.0);
        float lines = smoothstep(0.75, 0.98, abs(w));
        float pulse = 0.6 + 0.4 * sin(camoTime * 4.0 + cp.z * 0.5);
        totalEmissiveRadiance += camoColor * lines * pulse * (0.6 + camoTier * 0.7);`);
  };
  m.customProgramCacheKey = () => 'camo' + tier;
  camoCache.set(key, m);
  return m;
}

const rb = (w: number, h: number, d: number, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const cy = (r: number, h: number, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2);

export function buildWeapon(id: string, M: Materials, tier = 0): WeaponModel {
  const g = new THREE.Group();
  g.name = 'weapon:' + id;
  const body = tier > 0 ? camoMaterial(M.gunMetal, tier) : M.gunMetal;
  const poly = tier > 0 ? camoMaterial(M.polymer, tier) : M.polymer;
  const dark = M.darkMetal;
  const glow: THREE.Object3D[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    parent.add(m);
    return m;
  };
  const muzzle = new THREE.Object3D();
  let mag: THREE.Object3D | null = null, slide: THREE.Object3D | null = null, pump: THREE.Object3D | null = null;
  let grip = new THREE.Vector3(0, -0.06, 0.02), fore = new THREE.Vector3(0, -0.05, -0.25), sightY = 0.055, length = 0.6;

  const rifleStock = (z: number, mat: THREE.Material) => {
    add(rb(0.045, 0.07, 0.22), mat, 0, -0.005, z);
    add(rb(0.05, 0.13, 0.04), mat, 0, -0.03, z + 0.11);
  };
  const pistolGrip = (z: number, mat: THREE.Material) => add(rb(0.04, 0.12, 0.055, 0.01), mat, 0, -0.075, z, g, -0.32, 0, 0);
  const rail = (z: number, len: number, y: number) => {
    add(new THREE.BoxGeometry(0.03, 0.012, len), dark, 0, y, z);
    for (let k = 0; k < len / 0.02; k++) add(new THREE.BoxGeometry(0.034, 0.008, 0.008), dark, 0, y + 0.008, z - len / 2 + k * 0.02 + 0.01);
  };
  const redDot = (z: number, y: number) => {
    add(rb(0.035, 0.035, 0.06), dark, 0, y + 0.02, z);
    const lens = add(new THREE.PlaneGeometry(0.022, 0.022), new THREE.MeshBasicMaterial({ color: 0x3a0505, transparent: true, opacity: 0.6 }), 0, y + 0.022, z + 0.031);
    const dot = add(new THREE.CircleGeometry(0.0022, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false }), 0, y + 0.022, z - 0.028);
    void lens; void dot;
    return y + 0.022;
  };

  switch (id) {
    case 'warden':
    case 'revenant': {
      const big = id === 'revenant';
      const L = big ? 0.26 : 0.2;
      slide = new THREE.Group();
      g.add(slide);
      add(rb(0.036, 0.042, L, 0.006), body, 0, 0.03, -L / 2 + 0.03, slide);
      for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.038, 0.03, 0.004), dark, 0, 0.03, 0.015 - k * 0.008, slide);
      add(rb(0.03, 0.03, L * 0.9), poly, 0, 0.0, -L / 2 + 0.035);
      add(cy(0.008, 0.02), dark, 0, 0.032, -L + 0.025);
      add(rb(0.034, 0.1, 0.05, 0.01), poly, 0, -0.05, 0.01).rotation.x = -0.25;
      add(new THREE.BoxGeometry(0.006, 0.012, 0.006), dark, 0, 0.056, -L + 0.04);
      add(new THREE.BoxGeometry(0.02, 0.01, 0.006), dark, 0, 0.056, 0.02);
      mag = add(rb(0.026, 0.09, 0.034, 0.004), dark, 0, -0.075, 0.015);
      mag.rotation.x = -0.25;
      add(new THREE.TorusGeometry(0.018, 0.004, 6, 12, Math.PI), dark, 0, -0.02, -0.02, g, 0, Math.PI / 2, Math.PI);
      if (big) add(cy(0.014, 0.05), dark, 0, 0.012, -L + 0.02);
      muzzle.position.set(0, 0.03, -L + 0.01);
      grip.set(0, -0.045, 0.012); fore.set(-0.02, -0.06, 0.0); sightY = 0.058; length = L;
      break;
    }
    case 'wasp':
    case 'stinger': {
      const st = id === 'stinger';
      add(rb(0.05, 0.07, 0.34), body, 0, 0.0, -0.12);
      add(rb(0.044, 0.04, 0.2), poly, 0, 0.045, -0.1);
      add(cy(0.012, 0.1), dark, 0, 0.012, -0.34);
      if (st) { add(cy(0.022, 0.12), dark, 0, 0.012, -0.36); }
      pistolGrip(0.02, poly);
      mag = add(rb(0.03, st ? 0.2 : 0.16, 0.04), dark, 0, st ? -0.13 : -0.11, -0.12);
      if (st) (mag as THREE.Mesh).rotation.x = 0.2;
      add(rb(0.03, 0.08, 0.035), poly, 0, -0.07, -0.25).rotation.x = 0.1;
      add(new THREE.BoxGeometry(0.012, 0.012, 0.18), dark, 0.02, -0.005, 0.12);
      add(new THREE.BoxGeometry(0.012, 0.012, 0.18), dark, -0.02, -0.005, 0.12);
      add(rb(0.05, 0.06, 0.015), dark, 0, -0.01, 0.21);
      rail(-0.1, 0.16, 0.068);
      sightY = redDot(-0.06, 0.07);
      muzzle.position.set(0, 0.012, st ? -0.43 : -0.4);
      grip.set(0, -0.06, 0.03); fore.set(0, -0.08, -0.25); length = 0.45;
      break;
    }
    case 'deacon':
    case 'ranger':
    case 'kestrel': {
      const dmr = id === 'deacon', bull = id === 'kestrel';
      const furn = dmr ? M.wood : poly;
      add(rb(0.05, 0.075, 0.38), body, 0, 0, bull ? -0.02 : -0.08);
      add(rb(0.052, 0.06, dmr ? 0.34 : 0.28), furn, 0, -0.005, bull ? -0.35 : -0.36);
      add(cy(0.011, dmr ? 0.38 : 0.26), dark, 0, 0.012, dmr ? -0.66 : bull ? -0.6 : -0.6);
      add(cy(0.017, 0.06), dark, 0, 0.012, dmr ? -0.83 : -0.74);
      if (!bull) { pistolGrip(0.06, poly); rifleStock(0.26, furn); }
      else { pistolGrip(-0.15, poly); add(rb(0.05, 0.09, 0.14), poly, 0, -0.02, 0.2); }
      mag = add(rb(0.032, 0.16, 0.06), dark, 0, -0.11, bull ? 0.06 : -0.06);
      (mag as THREE.Mesh).rotation.x = dmr ? 0 : 0.22;
      if (!dmr) rail(-0.1, 0.24, 0.045);
      if (dmr) {
        add(cy(0.022, 0.22), dark, 0, 0.075, -0.08);
        add(cy(0.026, 0.04), dark, 0, 0.075, -0.2);
        add(cy(0.026, 0.04), dark, 0, 0.075, 0.03);
        add(new THREE.CircleGeometry(0.02, 12), new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.9, roughness: 0.05 }), 0, 0.075, 0.051);
        sightY = 0.075;
      } else if (bull) {
        add(rb(0.04, 0.05, 0.16), dark, 0, 0.065, -0.08);
        sightY = 0.08;
      } else sightY = redDot(-0.02, 0.05);
      muzzle.position.set(0, 0.012, dmr ? -0.87 : -0.78);
      grip.set(0, -0.06, bull ? -0.13 : 0.07); fore.set(0, -0.045, -0.38); length = 0.8;
      break;
    }
    case 'breacher':
    case 'hellhound': {
      const auto = id === 'hellhound';
      add(rb(0.055, 0.08, 0.3), body, 0, 0, -0.05);
      add(cy(0.016, 0.5), dark, 0, 0.02, -0.45);
      add(cy(0.014, 0.42), dark, 0, -0.018, -0.4);
      pump = new THREE.Group();
      g.add(pump);
      add(rb(0.05, 0.045, 0.16, 0.012), auto ? poly : M.wood, 0, -0.02, -0.38, pump);
      pistolGrip(0.08, poly);
      rifleStock(0.26, auto ? poly : M.wood);
      if (auto) { mag = add(cy(0.07, 0.07, 18), dark, 0, -0.1, -0.08, g, 0, Math.PI / 2, 0); (mag as THREE.Mesh).rotation.set(0, Math.PI / 2, 0); }
      else mag = null;
      add(new THREE.BoxGeometry(0.008, 0.012, 0.008), dark, 0, 0.042, -0.68);
      muzzle.position.set(0, 0.02, -0.71);
      grip.set(0, -0.06, 0.09); fore.set(0, -0.06, -0.38); sightY = 0.048; length = 0.75;
      break;
    }
    case 'longshot': {
      add(rb(0.05, 0.07, 0.36), body, 0, 0, -0.05);
      add(rb(0.06, 0.07, 0.36), poly, 0, -0.012, -0.36);
      add(cy(0.013, 0.6), dark, 0, 0.015, -0.7);
      add(cy(0.02, 0.07), dark, 0, 0.015, -1.02);
      pistolGrip(0.12, poly);
      rifleStock(0.32, poly);
      add(cy(0.032, 0.34, 16), dark, 0, 0.085, -0.08);
      add(cy(0.042, 0.08, 16), dark, 0, 0.085, -0.27);
      add(cy(0.038, 0.06, 16), dark, 0, 0.085, 0.1);
      add(new THREE.CircleGeometry(0.036, 16), new THREE.MeshStandardMaterial({ color: 0x113355, metalness: 1, roughness: 0.02 }), 0, 0.085, 0.131);
      add(new THREE.BoxGeometry(0.03, 0.03, 0.03), dark, 0, 0.05, -0.15);
      add(new THREE.BoxGeometry(0.03, 0.03, 0.03), dark, 0, 0.05, 0.0);
      slide = add(cy(0.008, 0.06), dark, 0.04, 0.02, 0.05, g, 0, Math.PI / 2, 0);
      mag = add(rb(0.032, 0.07, 0.07), dark, 0, -0.07, -0.08);
      add(cy(0.008, 0.2), dark, 0.03, -0.1, -0.55, g, 0.5, 0, 0);
      add(cy(0.008, 0.2), dark, -0.03, -0.1, -0.55, g, 0.5, 0, 0);
      muzzle.position.set(0, 0.015, -1.06);
      grip.set(0, -0.06, 0.13); fore.set(0, -0.05, -0.4); sightY = 0.085; length = 1.1;
      break;
    }
    case 'grinder': {
      add(rb(0.08, 0.1, 0.42), body, 0, 0, -0.05);
      add(cy(0.036, 0.36, 10), dark, 0, 0.01, -0.45);
      for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.075, 0.01, 0.02), body, 0, 0.04, -0.33 - k * 0.04);
      add(cy(0.014, 0.12), dark, 0, 0.01, -0.68);
      add(new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI), dark, 0, 0.07, -0.15, g, 0, Math.PI / 2, 0);
      pistolGrip(0.12, poly);
      rifleStock(0.3, poly);
      mag = add(rb(0.12, 0.13, 0.12, 0.01), M.metal, -0.05, -0.12, -0.05);
      add(rb(0.03, 0.05, 0.06), poly, 0, -0.07, -0.42);
      rail(-0.05, 0.2, 0.06);
      sightY = redDot(0.02, 0.065);
      muzzle.position.set(0, 0.01, -0.75);
      grip.set(0, -0.065, 0.13); fore.set(0, -0.085, -0.42); length = 0.85;
      break;
    }
    case 'thumper': {
      add(rb(0.07, 0.08, 0.25), body, 0, 0, -0.02);
      add(cy(0.035, 0.32, 14), dark, 0, 0.02, -0.3);
      mag = add(cy(0.07, 0.12, 6), M.metal, 0, -0.01, -0.07);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        add(cy(0.014, 0.125, 8), dark, Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0, mag);
      }
      pistolGrip(0.1, poly);
      rifleStock(0.26, poly);
      add(rb(0.04, 0.07, 0.04), poly, 0, -0.06, -0.3);
      add(new THREE.BoxGeometry(0.008, 0.03, 0.008), dark, 0, 0.065, -0.2);
      muzzle.position.set(0, 0.02, -0.47);
      grip.set(0, -0.06, 0.11); fore.set(0, -0.08, -0.3); sightY = 0.07; length = 0.6;
      break;
    }
    case 'plasma': {
      const core = new THREE.MeshStandardMaterial({ color: 0x002030, emissive: tier > 0 ? TIER_COLOR[tier] : 0x22ddff, emissiveIntensity: 3, toneMapped: false });
      add(rb(0.07, 0.09, 0.4, 0.02), body, 0, 0, -0.1);
      add(rb(0.05, 0.05, 0.25, 0.015), poly, 0, 0.06, -0.12);
      for (let k = 0; k < 4; k++) {
        const ring = add(new THREE.TorusGeometry(0.045, 0.01, 8, 18), dark, 0, 0.0, -0.32 - k * 0.06);
        void ring;
      }
      glow.push(add(cy(0.025, 0.28, 10), core, 0, 0, -0.38));
      glow.push(add(rb(0.02, 0.02, 0.22, 0.005), core, 0.036, 0.0, -0.1));
      glow.push(add(rb(0.02, 0.02, 0.22, 0.005), core, -0.036, 0.0, -0.1));
      pistolGrip(0.1, poly);
      mag = add(rb(0.05, 0.06, 0.08, 0.01), core, 0, -0.065, -0.12);
      glow.push(mag);
      muzzle.position.set(0, 0, -0.56);
      grip.set(0, -0.065, 0.11); fore.set(0, -0.06, -0.32); sightY = 0.09; length = 0.6;
      break;
    }
    case 'arc': {
      const copper = new THREE.MeshStandardMaterial({ color: 0xb06030, metalness: 0.9, roughness: 0.35 });
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0x103040, emissive: tier > 0 ? TIER_COLOR[tier] : 0x66aaff, emissiveIntensity: 2.5, transparent: true, opacity: 0.9, toneMapped: false });
      add(rb(0.07, 0.08, 0.36, 0.015), body, 0, 0, -0.08);
      for (let k = 0; k < 8; k++) add(new THREE.TorusGeometry(0.04, 0.008, 6, 14), copper, 0, 0.0, -0.26 - k * 0.025);
      add(cy(0.02, 0.3), dark, 0, 0, -0.35);
      glow.push(add(new THREE.SphereGeometry(0.045, 14, 10), bulbMat, 0, 0.075, -0.06));
      add(cy(0.03, 0.03), dark, 0, 0.04, -0.06, g, Math.PI / 2);
      for (const s of [-1, 1]) add(cy(0.006, 0.12), copper, s * 0.03, 0.01, -0.56, g, 0, s * 0.25, 0);
      pistolGrip(0.08, poly);
      rifleStock(0.24, poly);
      mag = add(rb(0.05, 0.08, 0.08, 0.01), copper, 0, -0.07, -0.12);
      muzzle.position.set(0, 0.01, -0.62);
      grip.set(0, -0.06, 0.09); fore.set(0, -0.05, -0.33); sightY = 0.08; length = 0.65;
      break;
    }
    default: {
      add(rb(0.05, 0.07, 0.4), body, 0, 0, -0.1);
      muzzle.position.set(0, 0, -0.32);
    }
  }
  g.add(muzzle);
  if (tier >= 3) {
    // tier 3 transformation: energy fins + glowing core
    const col = TIER_COLOR[tier];
    const en = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(3), toneMapped: false });
    glow.push(add(new THREE.BoxGeometry(0.004, 0.03, length * 0.5), en, 0.03, 0.0, -length * 0.4));
    glow.push(add(new THREE.BoxGeometry(0.004, 0.03, length * 0.5), en, -0.03, 0.0, -length * 0.4));
    const fin = add(new THREE.ConeGeometry(0.015, 0.06, 4), en, 0, 0.0, muzzle.position.z - 0.02, g, -Math.PI / 2, 0, 0);
    glow.push(fin);
  }
  g.traverse((o) => { o.layers.mask = g.layers.mask; });
  return { group: g, muzzle, mag, slide, pump, grip, fore, sightY, length, glow };
}
