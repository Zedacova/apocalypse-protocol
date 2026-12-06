import * as THREE from 'three';
import { Build, type BodyDims } from '../../shared/body';
import { Facets, hash3, noise3, type Paint, type PaintFn } from './lowpoly';
import { joint, type JointName, type Rig } from './rig';

/**
 * Faceted low-poly infected body.
 *
 * Built on exactly the same skeleton as every other humanoid (same joints, same joint positions), so the
 * procedural animation, the ragdoll, the server hitboxes and the dismemberment all keep working: each body part
 * is its own closed faceted mesh hanging from its own joint, so hiding a joint subtree removes a limb cleanly and
 * a cloned subtree is a complete severed limb.
 */

export interface ZombieSpec {
  rnd: () => number;
  build: Build;
  skin: number;
  /** null: bare torso */
  shirt: number | null;
  /** 0 none, 1 short (torn), 2 long */
  sleeves: 0 | 1 | 2;
  pants: number;
  legs: 'shorts' | 'pants' | 'torn';
  /** null: barefoot */
  shoes: number | null;
  /** hospital gown / coat tail hanging from the hips */
  skirt?: { color: number; len: number };
  /** 0..1 polygon irregularity on top of the base jitter */
  deform: number;
  /** jaw length (1 normal, ~1.4 for the gaping build) */
  gape: number;
  hair: 0 | 1 | 2;
  ribs: boolean;
  gut: boolean;
  tornCheek: boolean;
  /** 0..1 blood and grime on the clothes */
  blood: number;
  tatters: number;
  /** muscle definition (brute) */
  muscle?: number;
  seed: number;
}

export interface ZombieParts {
  F: Record<JointName, Facets>;
  d: BodyDims;
  P: Palette;
}

export interface Palette {
  skin: Paint;
  skinDark: (k: number) => Paint;
  cloth: (c: number) => Paint;
  dark: Paint;
  mouth: Paint;
  flesh: Paint;
  blood: Paint;
  bone: Paint;
  teeth: Paint;
  metal: Paint;
  horn: Paint;
}

const JOINTS: JointName[] = ['hips', 'spine', 'neck', 'jaw', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'];

export function buildZombie(d: BodyDims, Z: ZombieSpec, mats: { body: THREE.Material; eyes: THREE.Material }, extras?: (parts: ZombieParts, rig: Rig) => void): Rig {
  const rnd = Z.rnd;
  const root = new THREE.Group();
  const legH = d.thigh + d.shin;
  // ---- skeleton (identical layout to buildHumanoid)
  const hips = joint('hips', root, 0, legH, 0);
  const spine = joint('spine', hips, 0, 0.06, 0);
  const neck = joint('neck', spine, 0, d.torso + d.neck * 0.3, 0.01);
  joint('jaw', neck, 0, d.neck + d.head * 0.12, 0.03);
  for (const s of [1, -1]) {
    const L = s > 0;
    const sh = joint(L ? 'shoulderL' : 'shoulderR', spine, s * (d.shoulderW / 2 + d.armW * 0.15), d.torso * 0.88, 0);
    const el = joint(L ? 'elbowL' : 'elbowR', sh, 0, -d.upperArm, 0);
    joint(L ? 'wristL' : 'wristR', el, 0, -d.foreArm, 0);
    const th = joint(L ? 'thighL' : 'thighR', hips, s * d.hipW / 2 * 1.05, -0.02, 0);
    const kn = joint(L ? 'kneeL' : 'kneeR', th, 0, -d.thigh, 0);
    joint(L ? 'ankleL' : 'ankleR', kn, 0, -d.shin + 0.04, 0);
  }
  const J = {} as Record<JointName, THREE.Group>;
  root.traverse((o) => { if (o instanceof THREE.Group && o.name) (J as Record<string, THREE.Group>)[o.name] = o; });

  const F = {} as Record<JointName, Facets>;
  for (const j of JOINTS) F[j] = new Facets(rnd);
  const eyesF = new Facets(rnd);

  // ---- palette
  const P: Palette = {
    skin: { color: Z.skin, tone: 1 },
    skinDark: (k) => ({ color: Z.skin, tone: 1, dark: k }),
    cloth: (c) => ({ color: c, tone: 0.35, vary: 0.05 }),
    dark: { color: 0x0b0505, tone: 0, vary: 0.02 },
    mouth: { color: 0x2a0707, tone: 0.1, vary: 0.05 },
    flesh: { color: 0x8c2620, tone: 0.3, vary: 0.12 },
    blood: { color: 0x3b0c0a, tone: 0.1, vary: 0.06 },
    bone: { color: 0xd6cba2, tone: 0.3 },
    teeth: { color: 0xe3d49c, tone: 0.15, vary: 0.1, dark: 1.12 },
    metal: { color: 0x2c3134, tone: 0.15, vary: 0.12 },
    horn: { color: 0x3a3226, tone: 0.2, vary: 0.1 },
  };
  const jit = 0.07 + Z.deform * 0.1;
  const seed = Z.seed;
  /** clothing face: grime, blood stains and torn holes showing skin */
  const clothFace = (c: number, x: number, y: number, z: number, holes = 0.1): Paint => {
    // clustered tears (skin, raw flesh at the centre), then blood stains, then grime
    const tear = noise3(x * 14 + 3, y * 14, z * 14, seed);
    const th = 0.86 - holes * 2;
    if (holes > 0 && tear > th) return tear > th + 0.12 ? P.blood : P.skinDark(0.92);
    const b = noise3(x * 9, y * 9 + 7, z * 9, seed + 3);
    const bt = 0.82 - Z.blood * 0.12;
    if (b > bt) return b > bt + 0.05 ? P.blood : { color: c, tone: 0.3, vary: 0.05, dark: 0.55 };
    return { color: c, tone: 0.35, vary: 0.05, dark: 0.9 + noise3(x * 5, y * 5, z * 5, seed + 5) * 0.16 };
  };

  const W = d.torsoW, D = d.torsoD, T = d.torso;
  const aw = d.armW, lw = d.limbW;

  // ================================================================ hips / pelvis
  {
    const f = F.hips;
    f.paint = ((x: number, y: number, z: number) => clothFace(Z.pants, x, y, z, Z.legs === 'torn' ? 0.08 : 0.02)) as PaintFn;
    f.loft([
      { y: 0.1, rx: W * 0.4, rz: D * 0.46 },
      { y: -0.02, rx: d.hipW / 2 + lw * 0.62, rz: D * 0.56, front: 1.05 },
      { y: -0.12, rx: d.hipW / 2 + lw * 0.42, rz: D * 0.5 },
      { y: -0.17, rx: W * 0.18, rz: D * 0.28 },
    ], 8, jit);
    if (Z.skirt) {
      const len = Z.skirt.len;
      f.paint = ((x: number, y: number, z: number) => clothFace(Z.skirt!.color, x, y, z, 0.05)) as PaintFn;
      f.loft([
        { y: 0.06, rx: W * 0.46, rz: D * 0.58 },
        { y: -len * 0.5, rx: W * 0.5, rz: D * 0.66 },
        { y: -len, rx: W * 0.54, rz: D * 0.7 },
      ], 9, jit * 1.6, { capPoint: 0.05 });
    }
  }

  // ================================================================ torso
  {
    const f = F.spine;
    const bare = Z.shirt === null;
    const gutZone = (x: number, y: number, z: number) => Z.gut && z > 0 && y < T * 0.36 && y > T * 0.08 && Math.abs(x + W * 0.06) < W * 0.2;
    f.paint = ((x: number, y: number, z: number) => {
      if (gutZone(x, y, z)) return hash3(x * 20, y * 20, z, seed) < 0.5 ? P.flesh : P.mouth;
      if (bare || y > T * 0.94) {
        const g = hash3(x * 9, y * 9, z * 9, seed + 1);
        return g < Z.blood * 0.08 ? P.blood : P.skinDark(0.93 + g * 0.1);
      }
      return clothFace(Z.shirt!, x, y, z, 0.045);
    }) as PaintFn;
    const m = Z.muscle ?? 0;
    f.loft([
      { y: -0.02, rx: W * 0.4, rz: D * 0.46 },
      { y: T * 0.2, rx: W * (0.38 + m * 0.06), rz: D * (0.46 + m * 0.04), front: bare ? 0.92 : 1 },
      { y: T * 0.44, rx: W * (0.46 + m * 0.04), rz: D * 0.56 },
      { y: T * 0.66, rx: W * 0.52, rz: D * 0.6, front: 1.08 + m * 0.1 },
      { y: T * 0.86, rx: W * 0.55, rz: D * 0.55, back: 1.08 },
      { y: T * 0.98, rx: W * 0.34, rz: D * 0.42 },
      { y: T * 1.04, rx: W * 0.2, rz: D * 0.3 },
    ], 8, jit);
    // shoulder knobs (acromion + trapezius): irregular, one can be bigger on deformed bodies
    for (const s of [1, -1]) {
      const big = Z.build === Build.Deformed && s > 0 ? 1.35 : 1;
      f.paint = bare ? P.skin : ((x: number, y: number, z: number) => clothFace(Z.shirt!, x, y, z, 0.12)) as PaintFn;
      if (Z.sleeves === 0 && !bare) f.paint = P.skin;
      f.blob(s * d.shoulderW * 0.46, T * (0.9 + (big - 1) * 0.12), 0, aw * 0.75 * big, aw * 0.55 * big, aw * 0.7 * big, 0, jit * 1.5);
      // collarbone ridge
      if (bare) {
        f.paint = P.skinDark(0.95);
        f.shard([s * d.shoulderW * 0.36, T * 0.92, D * 0.22], [s * W * 0.06, T * 0.95, D * 0.3], aw * 0.14, 3);
      }
    }
    if (bare || Z.ribs) {
      // emaciated ribcage pressing through skin (or through a torn shirt)
      f.paint = bare ? P.skinDark(1.04) : P.skinDark(0.9);
      for (let k = 0; k < 3; k++) {
        for (const s of [1, -1]) {
          const y = T * (0.42 + k * 0.1);
          f.at(s * W * 0.27, y, D * 0.42, 0, s * 0.5, s * -0.35).blob(0, 0, 0, W * 0.14, T * 0.022, D * 0.08, 0, 0.1).pop();
        }
      }
      f.blob(0, T * 0.66, D * 0.6, W * 0.05, T * 0.15, D * 0.07, 0, 0.1); // sternum
      if (!bare) {
        f.paint = P.mouth;
        f.plate(W * 0.08, T * 0.56, D * 0.5, W * 0.2, T * 0.14, D * 0.04, 6);
      }
    }
    if (m > 0) {
      // pecs and abdominal plates
      f.paint = P.skinDark(1.02);
      for (const s of [1, -1]) f.blob(s * W * 0.22, T * 0.7, D * 0.5, W * 0.22, T * 0.1, D * 0.14, 0, 0.12);
      for (let k = 0; k < 3; k++) for (const s of [1, -1]) f.blob(s * W * 0.1, T * (0.22 + k * 0.1), D * 0.44, W * 0.09, T * 0.045, D * 0.08, 0, 0.12);
    }
    if (Z.gut) {
      // spilling entrails
      f.paint = P.flesh;
      for (let k = 0; k < 4; k++) f.blob(-W * 0.06 + (rnd() - 0.5) * W * 0.3, T * (0.12 + rnd() * 0.16), D * 0.5, W * 0.09, T * 0.05, D * 0.1, 0, 0.2);
    }
    // shirt tatters hanging from the hem
    if (!bare) {
      f.paint = ((x: number, y: number, z: number) => clothFace(Z.shirt!, x, y, z, 0)) as PaintFn;
      for (let k = 0; k < Z.tatters; k++) {
        const a = rnd() * Math.PI * 2;
        const x = Math.sin(a) * W * 0.42, z = Math.cos(a) * D * 0.5;
        const l = 0.07 + rnd() * 0.12;
        f.shard([x, 0.03, z], [x + (rnd() - 0.5) * 0.04, -l, z * 1.15], 0.028, 3, rnd() * 3);
      }
      if (Z.sleeves === 2 && rnd() < 0.5) {
        // collar
        f.loft([{ y: T * 0.99, rx: W * 0.3, rz: D * 0.42 }, { y: T * 1.06, rx: W * 0.26, rz: D * 0.38 }], 7, jit, { capTop: false });
      }
    }
  }

  // ================================================================ neck + head
  const H = d.head, HW = d.headW;
  const hy = d.neck + H * 0.45;
  {
    const f = F.neck;
    f.paint = P.skinDark(0.97);
    f.loft([
      { y: -d.neck * 0.35, rx: aw * 0.55, rz: aw * 0.62 },
      { y: d.neck * 0.35, rx: aw * 0.42, rz: aw * 0.48, z: 0.01 },
      { y: d.neck + H * 0.05, rx: aw * 0.44, rz: aw * 0.5, z: 0.03 },
    ], 6, jit);
    // tendons
    for (const s of [1, -1]) f.shard([s * aw * 0.3, -d.neck * 0.25, aw * 0.3], [s * aw * 0.12, d.neck + H * 0.02, aw * 0.42], aw * 0.12, 3);
    const zf = 0.03;
    f.paint = P.skin;
    const deformed = Z.build === Build.Deformed;
    f.at(0, 0, zf, 0, 0, deformed ? 0.08 : 0);
    // cranium: crown, wide skull, brow band, sunken eye band, cheekbones, maxilla
    f.loft([
      { y: hy + H * 0.56, rx: HW * 0.2, rz: HW * 0.24, z: -HW * 0.05 },
      { y: hy + H * 0.44, rx: HW * 0.43, rz: HW * 0.5, z: -HW * 0.04 },
      { y: hy + H * 0.25, rx: HW * 0.52, rz: HW * 0.58, z: -HW * 0.02 },
      { y: hy + H * 0.08, rx: HW * 0.5, rz: HW * 0.56, front: 1.0 },
      { y: hy - H * 0.06, rx: HW * 0.45, rz: HW * 0.54, front: 0.9 },
      { y: hy - H * 0.2, rx: HW * 0.47, rz: HW * 0.5, front: 0.98, back: 0.85 },
      { y: hy - H * 0.3, rx: HW * 0.37, rz: HW * 0.46, front: 1.04, back: 0.62 },
      { y: hy - H * 0.35, rx: HW * 0.2, rz: HW * 0.3, z: HW * 0.08 },
    ], 8, jit * 0.9);
    if (deformed) {
      // tumorous growth on the skull
      f.paint = P.skinDark(0.9);
      f.blob(-HW * 0.3, hy + H * 0.3, -HW * 0.1, HW * 0.22, H * 0.18, HW * 0.22, 0, 0.25);
    }
    // heavy brow ridge shading the sockets
    f.paint = P.skinDark(0.88);
    f.blob(0, hy + H * 0.06, HW * 0.45, HW * 0.45, H * 0.055, HW * 0.1, 0, 0.12);
    // cheekbones
    f.paint = P.skinDark(1.02);
    for (const s of [1, -1]) f.blob(s * HW * 0.29, hy - H * 0.15, HW * 0.33, HW * 0.11, H * 0.05, HW * 0.08, 0, 0.12);
    // deep dark eye sockets with glowing eyes
    for (const s of [1, -1]) {
      f.paint = P.dark;
      f.at(s * HW * 0.2, hy - H * 0.03, HW * 0.41, 0, s * 0.42, s * 0.15).plate(0, 0, 0, HW * 0.135, H * 0.09, HW * 0.025, 6).pop();
      eyesF.at(0, 0, zf, 0, 0, deformed ? 0.08 : 0).at(s * HW * 0.2, hy - H * 0.035, HW * 0.425, 0, s * 0.42, s * 0.2);
      eyesF.plate(0, 0, 0, HW * 0.075, H * 0.048, HW * 0.03, 5);
      eyesF.pop().pop();
    }
    // rotted nose: dark nasal cavity
    f.paint = P.dark;
    f.at(0, hy - H * 0.17, HW * 0.485, -0.3, 0, 0).plate(0, 0, 0, HW * 0.065, H * 0.07, HW * 0.02, 3).pop();
    f.paint = P.skinDark(0.95);
    f.shard([0, hy - H * 0.06, HW * 0.48], [0, hy - H * 0.13, HW * 0.55], HW * 0.04, 3);
    // ears (ragged)
    for (const s of [1, -1]) {
      if (rnd() < 0.2) continue;
      f.paint = P.skinDark(0.85);
      f.shard([s * HW * 0.46, hy - H * 0.06, -HW * 0.02], [s * HW * 0.6, hy + H * 0.08, -HW * 0.1], HW * 0.06, 3);
    }
    // mouth cavity
    f.paint = P.mouth;
    f.blob(0, hy - H * 0.38, HW * 0.16, HW * 0.31, H * 0.14, HW * 0.24, 0, 0.1);
    // upper teeth: irregular pointed row
    f.paint = P.teeth;
    const n = 8;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.12) continue;
      const t = i / (n - 1) - 0.5;
      const x = t * HW * 0.52, z = HW * 0.44 * (1 - t * t * 1.1) + HW * 0.02;
      const len = H * (0.06 + rnd() * 0.06) * (Math.abs(t) > 0.35 ? 0.7 : 1);
      f.shard([x, hy - H * 0.29, z], [x + (rnd() - 0.5) * HW * 0.04, hy - H * 0.29 - len, z + HW * 0.015], HW * 0.028, 3, rnd() * 3);
    }
    if (Z.tornCheek) {
      // flesh torn off one cheek, molars showing
      f.paint = P.flesh;
      f.at(HW * 0.3, hy - H * 0.26, HW * 0.32, 0, 0.7, 0).plate(0, 0, 0, HW * 0.12, H * 0.09, HW * 0.03, 6).pop();
      f.paint = P.teeth;
      for (let k = 0; k < 3; k++) f.shard([HW * (0.25 + k * 0.04), hy - H * 0.28, HW * (0.36 - k * 0.04)], [HW * (0.25 + k * 0.04), hy - H * 0.33, HW * (0.38 - k * 0.04)], HW * 0.025, 3);
    }
    if (Z.hair > 0) {
      // a few matted tufts
      f.paint = { color: 0x1d1a16, tone: 0.2, vary: 0.15 };
      const nt = Z.hair === 1 ? 4 : 9;
      for (let k = 0; k < nt; k++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 0.8;
        const x = Math.sin(a) * HW * 0.42 * r, z = Math.cos(a) * HW * 0.48 * r - HW * 0.06;
        const y = hy + H * (0.5 - r * r * 0.18);
        f.shard([x, y - H * 0.04, z], [x * 1.3, y + H * 0.06, z * 1.2 - HW * 0.08], HW * 0.07, 3, rnd() * 3);
      }
    }
    f.pop();
  }
  // ---- lower jaw (open, deformed, jagged teeth)
  {
    const f = F.jaw;
    const g = Z.gape;
    f.paint = P.skinDark(0.94);
    f.loft([
      { y: H * 0.03, rx: HW * 0.37, rz: HW * 0.4, front: 0.95 },
      { y: -H * 0.08 * g, rx: HW * 0.35, rz: HW * 0.43, z: HW * 0.02, front: 1.05 },
      { y: -H * 0.18 * g, rx: HW * 0.22, rz: HW * 0.32, z: HW * 0.06, front: 1.12 },
    ], 7, jit, { capPoint: 0.35 });
    f.paint = P.mouth;
    f.blob(0, -H * 0.02, HW * 0.12, HW * 0.28, H * 0.08 * g, HW * 0.24, 0, 0.1);
    f.paint = P.teeth;
    const n = 7;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.15) continue;
      const t = i / (n - 1) - 0.5;
      const x = t * HW * 0.44, z = HW * 0.34 * (1 - t * t * 1.1);
      const len = H * (0.05 + rnd() * 0.06) * g;
      f.shard([x, H * 0.0, z], [x + (rnd() - 0.5) * HW * 0.04, H * 0.05 + len, z + HW * 0.015], HW * 0.028, 3, rnd() * 3);
    }
  }

  // ================================================================ arms
  const hand = d.hand ?? aw * 1.4;
  for (const s of [1, -1] as const) {
    const L = s > 0;
    const up = F[L ? 'shoulderL' : 'shoulderR'], fo = F[L ? 'elbowL' : 'elbowR'], wr = F[L ? 'wristL' : 'wristR'];
    const U = d.upperArm, Fo = d.foreArm;
    const thick = Z.build === Build.Deformed && L ? 1.18 : 1;
    const sleeve = (len: number) => ((x: number, y: number, z: number) => {
      const edge = -len + (hash3(x * 30, 0, z * 30, seed + 9) - 0.5) * 0.06;
      return y > edge && Z.shirt !== null ? clothFace(Z.shirt, x, y, z, 0.06) : P.skinDark(0.97 - Math.max(0, -y) * 0.15);
    }) as PaintFn;
    up.paint = Z.sleeves === 2 ? sleeve(U * 2) : Z.sleeves === 1 ? sleeve(U * 0.42) : P.skin;
    up.loft([
      { y: 0.05, rx: aw * 0.5 * thick, rz: aw * 0.5 * thick },
      { y: -U * 0.12, rx: aw * 0.64 * thick, rz: aw * 0.6 * thick },
      { y: -U * 0.45, rx: aw * 0.46 * thick, rz: aw * 0.5 * thick, front: 1.12 },
      { y: -U * 0.86, rx: aw * 0.4 * thick, rz: aw * 0.42 * thick },
      { y: -U * 1.02, rx: aw * 0.37 * thick, rz: aw * 0.42 * thick, back: 1.15 },
    ], 6, jit);
    if (Z.sleeves === 1 && Z.shirt !== null) {
      // ragged short sleeve flaring out
      up.paint = ((x: number, y: number, z: number) => clothFace(Z.shirt!, x, y, z, 0.15)) as PaintFn;
      up.loft([{ y: 0.04, rx: aw * 0.72, rz: aw * 0.7 }, { y: -U * 0.4, rx: aw * 0.66, rz: aw * 0.64 }], 6, jit * 2.2, { capPoint: 0.05 });
    }
    // forearm: elbow knob, muscle near the elbow, thin bony wrist; darker towards the hand
    fo.paint = Z.sleeves === 2
      ? ((x: number, y: number, z: number) => (y > -Fo * 0.78 + (hash3(x * 30, 0, z * 30, seed) - 0.5) * 0.05 ? clothFace(Z.shirt ?? Z.pants, x, y, z, 0.08) : P.skinDark(0.82))) as PaintFn
      : ((_x: number, y: number) => P.skinDark(0.97 + (y / Fo) * 0.2)) as PaintFn;
    fo.loft([
      { y: 0.03, rx: aw * 0.38 * thick, rz: aw * 0.42 * thick },
      { y: -Fo * 0.14, rx: aw * 0.46 * thick, rz: aw * 0.46 * thick, back: 1.25 },
      { y: -Fo * 0.5, rx: aw * 0.37 * thick, rz: aw * 0.35 * thick },
      { y: -Fo * 0.9, rx: aw * 0.3, rz: aw * 0.24 },
      { y: -Fo * 1.02, rx: aw * 0.3, rz: aw * 0.23 },
    ], 6, jit);
    fo.paint = P.skinDark(0.9);
    fo.blob(0, -0.01, -aw * 0.34, aw * 0.24, aw * 0.26, aw * 0.2, 0, 0.12); // elbow point
    // hand: large, bony palm with long, angular, curled fingers ending in dark claws
    const pw = Math.max(aw * 1.25, hand * 0.5), pl = hand * 0.42, fl = hand * 0.62;
    wr.paint = P.skinDark(0.88);
    wr.loft([
      { y: 0.01, rx: pw * 0.3, rz: pw * 0.18 },
      { y: -pl * 0.45, rx: pw * 0.5, rz: pw * 0.2 },
      { y: -pl, rx: pw * 0.5, rz: pw * 0.15, front: 1.15 },
    ], 6, jit);
    const lens = [0.82, 1, 0.96, 0.78];
    for (let k = 0; k < 4; k++) {
      const fx = (k - 1.5) * pw * 0.29, fr = pw * 0.085 * (k === 0 || k === 3 ? 0.85 : 1);
      const len = fl * lens[k] * (0.92 + rnd() * 0.16);
      const s1 = len * 0.55, s2 = len * 0.45;
      const c1 = 0.3 + rnd() * 0.3, c2 = 0.5 + rnd() * 0.35;
      wr.paint = P.skinDark(0.84);
      wr.at(fx, -pl * 0.92, 0, c1, 0, (k - 1.5) * 0.07);
      wr.loft([{ y: 0, rx: fr, rz: fr }, { y: -s1 * 0.5, rx: fr * 1.15, rz: fr * 1.1 }, { y: -s1, rx: fr * 0.9, rz: fr * 0.85 }], 4, 0.1);
      wr.at(0, -s1, 0, c2, 0, 0);
      wr.loft([{ y: 0.005, rx: fr * 0.9, rz: fr * 0.85 }, { y: -s2 * 0.75, rx: fr * 0.62, rz: fr * 0.6 }], 4, 0.1);
      wr.paint = P.horn;
      wr.shard([0, -s2 * 0.7, -0.003], [0, -s2 * 0.98, -fr * 0.45], fr * 0.5, 3);
      wr.pop().pop();
    }
    // thumb on the inner front edge
    {
      const si = -s;
      wr.paint = P.skinDark(0.84);
      wr.at(si * pw * 0.34, -pl * 0.3, -pw * 0.08, 0.5, 0, si * 0.6);
      const tl = fl * 0.62, fr = pw * 0.1;
      wr.loft([{ y: 0, rx: fr, rz: fr }, { y: -tl * 0.5, rx: fr * 0.95, rz: fr }], 4, 0.1);
      wr.at(0, -tl * 0.5, 0, 0.5, 0, 0);
      wr.loft([{ y: 0, rx: fr * 0.9, rz: fr * 0.9 }, { y: -tl * 0.4, rx: fr * 0.6, rz: fr * 0.6 }], 4, 0.1);
      wr.paint = P.horn;
      wr.shard([0, -tl * 0.36, 0], [0, -tl * 0.6, -fr * 0.4], fr * 0.5, 3);
      wr.pop().pop();
    }
  }

  // ================================================================ legs
  for (const s of [1, -1] as const) {
    const L = s > 0;
    const th = F[L ? 'thighL' : 'thighR'], kn = F[L ? 'kneeL' : 'kneeR'], an = F[L ? 'ankleL' : 'ankleR'];
    const Th = d.thigh, Sh = d.shin;
    const legCloth = (bottom: number, holes: number) => ((x: number, y: number, z: number) => {
      const edge = bottom + (hash3(x * 40, 0, z * 40, seed + 4) - 0.5) * 0.07;
      if (y < edge) return P.skinDark(0.92 + y * 0.25);
      return clothFace(Z.pants, x, y, z, holes);
    }) as PaintFn;
    th.paint = Z.skirt && Z.legs === 'shorts' ? P.skinDark(0.96) : Z.legs === 'shorts' ? legCloth(-Th * 0.62, 0.05) : legCloth(-9, Z.legs === 'torn' ? 0.14 : 0.04);
    th.loft([
      { y: 0.06, rx: lw * 0.56, rz: lw * 0.56 },
      { y: -Th * 0.15, rx: lw * 0.6, rz: lw * 0.62 },
      { y: -Th * 0.55, rx: lw * 0.48, rz: lw * 0.5, front: 1.08 },
      { y: -Th * 0.92, rx: lw * 0.4, rz: lw * 0.42 },
      { y: -Th * 1.03, rx: lw * 0.38, rz: lw * 0.42, front: 1.1 },
    ], 6, jit);
    if (Z.legs === 'shorts' && !Z.skirt) {
      // loose ragged shorts leg
      th.paint = ((x: number, y: number, z: number) => clothFace(Z.pants, x, y, z, 0.06)) as PaintFn;
      th.loft([{ y: 0.02, rx: lw * 0.64, rz: lw * 0.64 }, { y: -Th * 0.58, rx: lw * 0.6, rz: lw * 0.62 }], 6, jit * 1.6, { capPoint: 0.05 });
    }
    kn.paint = Z.legs === 'shorts' ? ((_x: number, y: number) => P.skinDark(0.95 + (y / Sh) * 0.22)) as PaintFn : Z.legs === 'torn' ? legCloth(-Sh * 0.62, 0.12) : legCloth(-Sh * 0.9, 0.04);
    kn.loft([
      { y: 0.03, rx: lw * 0.4, rz: lw * 0.44, front: 1.12 },
      { y: -Sh * 0.22, rx: lw * 0.42, rz: lw * 0.46, back: 1.25 },
      { y: -Sh * 0.6, rx: lw * 0.32, rz: lw * 0.33 },
      { y: -Sh * 0.93, rx: lw * 0.26, rz: lw * 0.28 },
      { y: -Sh + 0.02, rx: lw * 0.27, rz: lw * 0.29 },
    ], 6, jit);
    kn.paint = Z.legs === 'shorts' ? P.skinDark(0.95) : ((x: number, y: number, z: number) => clothFace(Z.pants, x, y, z, 0.05)) as PaintFn;
    kn.blob(0, -0.02, lw * 0.3, lw * 0.2, lw * 0.22, lw * 0.14, 0, 0.12); // kneecap
    // foot (lofted forwards: rotate the loft axis onto +Z)
    const shoe = Z.shoes;
    an.paint = shoe !== null ? { color: shoe, tone: 0.3, vary: 0.08 } : P.skinDark(0.72);
    const k = shoe !== null ? 1.15 : 1;
    an.at(0, -0.015, 0, Math.PI / 2, 0, 0);
    an.loft([
      { y: -lw * 0.45, rx: lw * 0.3 * k, rz: lw * 0.32 * k },
      { y: 0, rx: lw * 0.42 * k, rz: lw * 0.42 * k, z: -lw * 0.05 },
      { y: lw * 0.85, rx: lw * 0.48 * k, rz: lw * 0.28 * k, z: lw * 0.08 },
      { y: lw * 1.45, rx: lw * 0.44 * k, rz: lw * 0.17 * k, z: lw * 0.16 },
    ], 6, jit);
    an.pop();
    if (shoe === null) {
      an.paint = P.skinDark(0.66);
      for (let t = 0; t < 4; t++) an.blob((t - 1.5) * lw * 0.2, -0.035, lw * 1.52, lw * 0.09, lw * 0.07, lw * 0.11, 0, 0.15);
    }
  }

  // resting expression: the mouth always hangs open (wider on the gaping build)
  root.userData.jawOpen = 0.32 * Z.gape;
  const rig: Rig = {
    root, joints: J, dims: d, scale: 1, eyes: [],
    limbs: { head: [J.neck], armL: [J.elbowL], armR: [J.elbowR], legL: [J.kneeL], legR: [J.kneeR] },
  };
  extras?.({ F, d, P }, rig);
  for (const j of JOINTS) F[j].mesh(J[j], mats.body);
  const eyes = eyesF.mesh(J.neck, mats.eyes, false);
  if (eyes) { eyes.userData.eyes = true; rig.eyes.push(eyes); }
  return rig;
}
