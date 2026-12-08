import * as THREE from 'three';
import { HUMAN_DIMS } from '../../shared/body';
import type { CharacterId } from '../../shared/constants';
import { Facets, noise3, type Paint, type PaintFn } from './lowpoly';
import { skeleton, type JointName, type Rig } from './rig';

/**
 * Faceted low-poly survivors (same style and same skeleton as the infected). Each playable character has its
 * own outfit, face, hair and gear, also used for the first-person arms and the menu portraits.
 */

export interface SurvivorLook {
  skin: number;
  hair: number;
  eye: number;
  top: number;
  pants: number;
  boots: number;
  /** null: bare hands */
  gloves: number | null;
  /** fingerless gloves leave the fingers bare */
  fingerless?: boolean;
  /** sleeves rolled up to the elbow */
  rolled?: boolean;
  /** cuff / trim colour */
  trim: number;
}

export const SURVIVOR_LOOKS: Record<CharacterId, SurvivorLook> = {
  // engineer: orange work jumpsuit with reflective bands, tool belt, welding goggles, ponytail
  vega: { skin: 0xb98a66, hair: 0x2a1a12, eye: 0x3b2a1c, top: 0xc8742a, pants: 0xb9692a, boots: 0x2a2622, gloves: 0x2a3a44, rolled: true, trim: 0xd8d26e },
  // soldier: olive fatigues, plate carrier, helmet, knee pads, beard
  kade: { skin: 0x7a5238, hair: 0x15110e, eye: 0x1d140e, top: 0x4d5a36, pants: 0x434d31, boots: 0x3a2f22, gloves: 0x8a7556, trim: 0x1f2418 },
  // medic: maroon scrubs under a white coat, blue gloves, hair bun, stethoscope
  marlow: { skin: 0xe0b598, hair: 0x6a2e1c, eye: 0x3e5a3a, top: 0x7a2c2c, pants: 0x7a2c2c, boots: 0xd9d4c7, gloves: 0x5b9bd0, trim: 0xd9d4c7 },
  // scavenger: patched blue hooded jacket, scarf over the face, big backpack, tyre shoulder guard
  ossian: { skin: 0xd8b49a, hair: 0x4a4038, eye: 0x4a6a8a, top: 0x3a4a6a, pants: 0x2a2f38, boots: 0x1b1d20, gloves: 0x1a1b1d, fingerless: true, trim: 0x6b3a26 },
};

const JOINTS: JointName[] = ['hips', 'spine', 'neck', 'jaw', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'];

const cloth = (c: number, dark = 1): Paint => ({ color: c, tone: 0.35, vary: 0.05, dark });
const skinP = (c: number, dark = 1): Paint => ({ color: c, tone: 0.55, vary: 0.05, dark });

/** Faceted gloved / bare hand (palm, four slightly curled fingers, thumb). Local -Y runs along the fingers. */
/** Faceted hand: wrist at the origin, fingers along -Y, palm toward -Z, thumb toward -side·X. `curl` 0 = relaxed, 1 = fist. */
/**
 * `curl`: one value for every finger, or per finger in knuckle-row order [k0..k3] (the index finger is k3 on
 * the right hand (side -1), k0 on the left); `thumb` overrides the thumb's curl.
 */
export function survivorHand(f: Facets, L: SurvivorLook, side: number, w: number, len: number, curl: number | number[] = 0, thumb?: number) {
  const cf = (k: number) => (typeof curl === 'number' ? curl : curl[k] ?? 0);
  const ct = thumb ?? (typeof curl === 'number' ? curl : (curl[0] + curl[3]) / 2);
  const glove = L.gloves !== null ? cloth(L.gloves, 0.95) : skinP(L.skin, 0.95);
  const finger = L.gloves !== null && !L.fingerless ? glove : skinP(L.skin, 0.92);
  f.paint = glove;
  f.loft([
    { y: 0.01, rx: w * 0.34, rz: w * 0.22 },
    { y: -len * 0.25, rx: w * 0.5, rz: w * 0.24 },
    { y: -len * 0.48, rx: w * 0.5, rz: w * 0.2 },
  ], 6, 0.06);
  for (let k = 0; k < 4; k++) {
    const fx = (k - 1.5) * w * 0.25, fr = w * 0.1;
    const fl = len * (k === 1 || k === 2 ? 0.5 : 0.42);
    f.paint = L.fingerless ? finger : glove;
    f.at(fx, -len * 0.46, 0, 0.35 + cf(k) * 0.95, 0, 0);
    f.paint = finger;
    f.loft([{ y: 0, rx: fr, rz: fr }, { y: -fl * 0.55, rx: fr * 0.95, rz: fr }], 4, 0.06);
    f.at(0, -fl * 0.55, 0, 0.5 + cf(k) * 1.05, 0, 0);
    f.loft([{ y: 0, rx: fr * 0.95, rz: fr * 0.95 }, { y: -fl * 0.45, rx: fr * 0.75, rz: fr * 0.75 }], 4, 0.06);
    f.pop().pop();
  }
  f.paint = finger;
  f.at(-side * w * 0.38, -len * 0.12, -w * 0.06, 0.45 + ct * 0.45, 0, -side * (0.6 - ct * 0.25));
  f.loft([{ y: 0, rx: w * 0.12, rz: w * 0.12 }, { y: -len * 0.32, rx: w * 0.09, rz: w * 0.09 }], 4, 0.06);
  f.pop();
}

export function buildSurvivor(id: CharacterId, mat: THREE.Material): Rig {
  const L = SURVIVOR_LOOKS[id] ?? SURVIVOR_LOOKS.vega;
  let seed = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const d = HUMAN_DIMS;
  const { root, joints: J } = skeleton(d);
  const F = {} as Record<JointName, Facets>;
  for (const j of JOINTS) F[j] = new Facets(rnd);
  const W = d.torsoW, D = d.torsoD, T = d.torso, aw = d.armW, lw = d.limbW, H = d.head, HW = d.headW;
  const jit = 0.05;
  const s0 = seed % 97;
  /** worn fabric: soft grime and a few dark stains */
  const worn = (c: number) => ((x: number, y: number, z: number) => {
    const n = noise3(x * 8, y * 8, z * 8, s0);
    return n > 0.74 ? cloth(c, 0.7) : cloth(c, 0.92 + n * 0.14);
  }) as PaintFn;

  // ---------------------------------------------------------------- pelvis + torso
  F.hips.paint = worn(L.pants);
  F.hips.loft([
    { y: 0.1, rx: W * 0.43, rz: D * 0.5 },
    { y: -0.02, rx: d.hipW / 2 + lw * 0.6, rz: D * 0.56 },
    { y: -0.12, rx: d.hipW / 2 + lw * 0.42, rz: D * 0.5 },
    { y: -0.17, rx: W * 0.18, rz: D * 0.28 },
  ], 8, jit);
  F.hips.paint = cloth(0x1c1b1a);
  F.hips.loft([{ y: 0.1, rx: W * 0.46, rz: D * 0.54 }, { y: 0.04, rx: W * 0.47, rz: D * 0.56 }], 9, 0.03); // belt
  F.hips.paint = { color: 0x9a9488, tone: 0.2 };
  F.hips.plate(0, 0.07, D * 0.56, 0.03, 0.025, 0.012, 4); // buckle
  F.spine.paint = worn(L.top);
  F.spine.loft([
    { y: -0.02, rx: W * 0.43, rz: D * 0.5 },
    { y: T * 0.25, rx: W * 0.45, rz: D * 0.52 },
    { y: T * 0.5, rx: W * 0.5, rz: D * 0.56 },
    { y: T * 0.7, rx: W * 0.54, rz: D * 0.6, front: 1.06 },
    { y: T * 0.87, rx: W * 0.56, rz: D * 0.56 },
    { y: T * 0.98, rx: W * 0.36, rz: D * 0.44 },
    { y: T * 1.04, rx: W * 0.22, rz: D * 0.32 },
  ], 8, jit);
  for (const s of [1, -1]) F.spine.blob(s * d.shoulderW * 0.45, T * 0.9, 0, aw * 0.78, aw * 0.58, aw * 0.72, 0, 0.1);

  // ---------------------------------------------------------------- neck + head (human face)
  const hy = d.neck + H * 0.45;
  {
    const f = F.neck;
    f.paint = skinP(L.skin, 0.95);
    f.loft([{ y: -d.neck * 0.4, rx: aw * 0.6, rz: aw * 0.62 }, { y: d.neck + H * 0.05, rx: aw * 0.52, rz: aw * 0.55, z: 0.01 }], 6, jit);
    f.paint = skinP(L.skin);
    f.loft([
      { y: hy + H * 0.55, rx: HW * 0.2, rz: HW * 0.24, z: -HW * 0.04 },
      { y: hy + H * 0.44, rx: HW * 0.44, rz: HW * 0.5, z: -HW * 0.03 },
      { y: hy + H * 0.24, rx: HW * 0.5, rz: HW * 0.56, z: -HW * 0.01 },
      { y: hy + H * 0.05, rx: HW * 0.49, rz: HW * 0.54 },
      { y: hy - H * 0.1, rx: HW * 0.47, rz: HW * 0.52, front: 0.98 },
      { y: hy - H * 0.24, rx: HW * 0.43, rz: HW * 0.48, back: 0.8 },
      { y: hy - H * 0.33, rx: HW * 0.34, rz: HW * 0.43, back: 0.62 },
      { y: hy - H * 0.37, rx: HW * 0.2, rz: HW * 0.3, z: HW * 0.06 },
    ], 8, jit * 0.8);
    // eyes (white, iris), brows, nose, lips, ears
    for (const s of [1, -1]) {
      f.paint = { color: 0xe6e1d6, tone: 0.1, vary: 0.02 };
      f.at(s * HW * 0.19, hy - H * 0.07, HW * 0.45, 0, s * 0.35, 0).plate(0, 0, 0, HW * 0.075, H * 0.038, HW * 0.012, 5);
      f.paint = { color: L.eye, tone: 0.1, vary: 0.02 };
      f.plate(0, -H * 0.004, HW * 0.012, HW * 0.032, H * 0.03, HW * 0.008, 5).pop();
      f.paint = cloth(L.hair, 0.9);
      f.at(s * HW * 0.2, hy + H * 0.0, HW * 0.47, 0, s * 0.35, s * -0.12).blob(0, 0, 0, HW * 0.1, H * 0.018, HW * 0.025, 0, 0.1).pop();
      f.paint = skinP(L.skin, 0.9);
      f.blob(s * HW * 0.49, hy - H * 0.08, -HW * 0.02, HW * 0.05, H * 0.11, HW * 0.08, 0, 0.12);
    }
    f.paint = skinP(L.skin, 1.02);
    f.shard([0, hy - H * 0.04, HW * 0.5], [0, hy - H * 0.2, HW * 0.6], HW * 0.07, 3, Math.PI);
    f.paint = skinP(L.skin, 0.92);
    f.blob(0, hy - H * 0.2, HW * 0.52, HW * 0.08, H * 0.04, HW * 0.05, 0, 0.1);
    f.paint = { color: L.skin, tone: 0.3, vary: 0.03, dark: 0.8 };
    f.plate(0, hy - H * 0.3, HW * 0.455, HW * 0.11, H * 0.014, HW * 0.008, 6); // lips
  }
  F.jaw.paint = skinP(L.skin, 0.97);
  F.jaw.loft([
    { y: H * 0.03, rx: HW * 0.36, rz: HW * 0.42, front: 0.98 },
    { y: -H * 0.07, rx: HW * 0.32, rz: HW * 0.42, z: HW * 0.02, front: 1.03 },
    { y: -H * 0.13, rx: HW * 0.18, rz: HW * 0.3, z: HW * 0.05, front: 1.08 },
  ], 7, jit, { capPoint: 0.3 });

  // ---------------------------------------------------------------- arms
  for (const s of [1, -1] as const) {
    const left = s > 0;
    const up = F[left ? 'shoulderL' : 'shoulderR'], fo = F[left ? 'elbowL' : 'elbowR'], wr = F[left ? 'wristL' : 'wristR'];
    up.paint = worn(L.top);
    up.loft([
      { y: 0.05, rx: aw * 0.56, rz: aw * 0.56 },
      { y: -d.upperArm * 0.15, rx: aw * 0.64, rz: aw * 0.62 },
      { y: -d.upperArm * 0.55, rx: aw * 0.54, rz: aw * 0.56 },
      { y: -d.upperArm * 1.02, rx: aw * 0.47, rz: aw * 0.5 },
    ], 6, jit);
    const Fo = d.foreArm;
    if (L.rolled) {
      fo.paint = worn(L.top);
      fo.loft([{ y: 0.03, rx: aw * 0.56, rz: aw * 0.56 }, { y: -Fo * 0.24, rx: aw * 0.58, rz: aw * 0.58 }], 6, 0.08); // rolled cuff
      fo.paint = skinP(L.skin, 0.95);
      fo.loft([{ y: -Fo * 0.2, rx: aw * 0.44, rz: aw * 0.44 }, { y: -Fo * 0.85, rx: aw * 0.34, rz: aw * 0.3 }, { y: -Fo * 1.02, rx: aw * 0.33, rz: aw * 0.28 }], 6, jit);
    } else {
      fo.paint = worn(L.top);
      fo.loft([{ y: 0.03, rx: aw * 0.5, rz: aw * 0.52 }, { y: -Fo * 0.5, rx: aw * 0.47, rz: aw * 0.46 }, { y: -Fo * 1.0, rx: aw * 0.42, rz: aw * 0.38 }], 6, jit);
    }
    if (L.gloves !== null) {
      fo.paint = cloth(L.gloves);
      fo.loft([{ y: -Fo * 0.84, rx: aw * 0.42, rz: aw * 0.38 }, { y: -Fo * 1.03, rx: aw * 0.4, rz: aw * 0.34 }], 6, 0.05);
    }
    survivorHand(wr, L, s, Math.max(aw * 1.0, 0.1), 0.18);
  }

  // ---------------------------------------------------------------- legs + boots
  for (const s of [1, -1] as const) {
    const left = s > 0;
    const th = F[left ? 'thighL' : 'thighR'], kn = F[left ? 'kneeL' : 'kneeR'], an = F[left ? 'ankleL' : 'ankleR'];
    th.paint = worn(L.pants);
    th.loft([
      { y: 0.06, rx: lw * 0.58, rz: lw * 0.58 },
      { y: -d.thigh * 0.2, rx: lw * 0.6, rz: lw * 0.62 },
      { y: -d.thigh * 0.6, rx: lw * 0.5, rz: lw * 0.52 },
      { y: -d.thigh * 1.03, rx: lw * 0.42, rz: lw * 0.46, front: 1.08 },
    ], 6, jit);
    kn.paint = worn(L.pants);
    kn.loft([
      { y: 0.03, rx: lw * 0.43, rz: lw * 0.47, front: 1.1 },
      { y: -d.shin * 0.25, rx: lw * 0.45, rz: lw * 0.48, back: 1.15 },
      { y: -d.shin * 0.6, rx: lw * 0.38, rz: lw * 0.4 },
    ], 6, jit, { capBottom: false });
    // boot shaft
    kn.paint = cloth(L.boots, 0.9);
    kn.loft([{ y: -d.shin * 0.56, rx: lw * 0.42, rz: lw * 0.44 }, { y: -d.shin + 0.02, rx: lw * 0.38, rz: lw * 0.4 }], 6, jit);
    an.paint = cloth(L.boots);
    an.at(0, -0.02, 0, Math.PI / 2, 0, 0);
    an.loft([
      { y: -lw * 0.45, rx: lw * 0.36, rz: lw * 0.36 },
      { y: 0, rx: lw * 0.46, rz: lw * 0.46, z: -lw * 0.05 },
      { y: lw * 0.9, rx: lw * 0.5, rz: lw * 0.32, z: lw * 0.08 },
      { y: lw * 1.4, rx: lw * 0.44, rz: lw * 0.22, z: lw * 0.14 },
    ], 6, jit);
    an.pop();
    an.paint = cloth(0x141312);
    an.at(0, -0.055, lw * 0.45, 0, 0, 0).blob(0, 0, 0, lw * 0.52, 0.016, lw * 1.0, 0, 0.05).pop(); // sole
  }

  // ---------------------------------------------------------------- character gear
  const gear = GEAR[id];
  gear?.(F, L, d, hy, rnd);

  const rig: Rig = { root, joints: J, dims: d, scale: 1, eyes: [], limbs: { head: [J.neck], armL: [J.elbowL], armR: [J.elbowR], legL: [J.kneeL], legR: [J.kneeR] } };
  for (const j of JOINTS) F[j].mesh(J[j], mat);
  return rig;
}

type Gear = (F: Record<JointName, Facets>, L: SurvivorLook, d: typeof HUMAN_DIMS, hy: number, rnd: () => number) => void;

const metal: Paint = { color: 0x5d6266, tone: 0.15, vary: 0.1 };
const dark: Paint = { color: 0x1a1b1c, tone: 0.2, vary: 0.06 };

const GEAR: Partial<Record<CharacterId, Gear>> = {
  vega(F, L, d, hy) {
    const H = d.head, HW = d.headW, T = d.torso, W = d.torsoW, D = d.torsoD, lw = d.limbW, aw = d.armW;
    // hair: swept cap and a ponytail
    F.neck.paint = cloth(L.hair);
    F.neck.blob(0, hy + H * 0.3, -HW * 0.06, HW * 0.56, H * 0.3, HW * 0.62, 1, 0.04);
    F.neck.loft([{ y: hy + H * 0.1, rx: HW * 0.12, rz: HW * 0.1, z: -HW * 0.55 }, { y: hy - H * 0.35, rx: HW * 0.09, rz: HW * 0.08, z: -HW * 0.66 }, { y: hy - H * 0.65, rx: HW * 0.04, rz: HW * 0.04, z: -HW * 0.6 }], 5, 0.1);
    // welding goggles pushed up on the forehead
    F.neck.paint = dark;
    F.neck.loft([{ y: hy + H * 0.2, rx: HW * 0.52, rz: HW * 0.58 }, { y: hy + H * 0.12, rx: HW * 0.52, rz: HW * 0.58 }], 10, 0.02, { capTop: false, capBottom: false });
    for (const s of [1, -1]) {
      F.neck.paint = metal;
      F.neck.at(s * HW * 0.2, hy + H * 0.17, HW * 0.52, -0.3, 0, 0).loft([{ y: HW * 0.08, rx: HW * 0.1, rz: HW * 0.1 }, { y: 0, rx: HW * 0.11, rz: HW * 0.11 }], 6, 0.02).pop();
      F.neck.paint = { color: 0x3c8a5a, tone: 0.1, vary: 0.05 };
      F.neck.at(s * HW * 0.2, hy + H * 0.17, HW * 0.52, -0.3 - Math.PI / 2, 0, 0).plate(0, 0, HW * 0.08, HW * 0.08, HW * 0.08, HW * 0.01, 6).pop();
    }
    // reflective bands
    F.spine.paint = { color: L.trim, tone: 0.2, vary: 0.04, dark: 1.05 };
    F.spine.loft([{ y: T * 0.42, rx: W * 0.51, rz: D * 0.57 }, { y: T * 0.36, rx: W * 0.5, rz: D * 0.56 }], 8, 0.02, { capTop: false, capBottom: false });
    for (const j of ['kneeL', 'kneeR'] as const) F[j].loft([{ y: -d.shin * 0.3, rx: lw * 0.47, rz: lw * 0.5 }, { y: -d.shin * 0.38, rx: lw * 0.45, rz: lw * 0.48 }], 6, 0.02, { capTop: false, capBottom: false });
    for (const j of ['shoulderL', 'shoulderR'] as const) { F[j].paint = { color: L.trim, tone: 0.2, vary: 0.04 }; F[j].loft([{ y: -d.upperArm * 0.5, rx: aw * 0.57, rz: aw * 0.59 }, { y: -d.upperArm * 0.62, rx: aw * 0.55, rz: aw * 0.57 }], 6, 0.02, { capTop: false, capBottom: false }); }
    // tool belt: pouches, hammer and wrench
    F.hips.paint = cloth(0x5a4630);
    for (const [x, z] of [[0.17, 0.06], [-0.17, 0.06], [0.12, -0.1]]) F.hips.blob(x, 0.0, z, 0.055, 0.07, 0.045, 0, 0.1);
    F.hips.paint = metal;
    F.hips.shard([-0.21, 0.08, -0.02], [-0.23, -0.16, 0.0], 0.018, 4);
    F.hips.blob(-0.23, 0.1, -0.02, 0.025, 0.02, 0.05, 0, 0.1);
    F.hips.paint = { color: 0xa83a2a, tone: 0.2, vary: 0.05 };
    F.hips.at(0.22, 0.02, -0.03, 0, 0, 0.1).loft([{ y: 0.04, rx: 0.014, rz: 0.014 }, { y: -0.16, rx: 0.014, rz: 0.014 }], 4, 0.05).pop();
  },
  kade(F, L, d, hy) {
    const H = d.head, HW = d.headW, T = d.torso, W = d.torsoW, D = d.torsoD, lw = d.limbW;
    // combat helmet with rim, chin strap and mounted goggles
    F.neck.paint = cloth(0x48523a);
    F.neck.loft([
      { y: hy + H * 0.64, rx: HW * 0.3, rz: HW * 0.33, z: -HW * 0.03 },
      { y: hy + H * 0.5, rx: HW * 0.54, rz: HW * 0.6, z: -HW * 0.03 },
      { y: hy + H * 0.28, rx: HW * 0.62, rz: HW * 0.68, z: -HW * 0.03 },
      { y: hy + H * 0.12, rx: HW * 0.64, rz: HW * 0.68, z: -HW * 0.05, front: 0.92 },
    ], 9, 0.04);
    F.neck.paint = dark;
    for (const s of [1, -1]) F.neck.shard([s * HW * 0.5, hy + H * 0.12, 0], [s * HW * 0.4, hy - H * 0.38, HW * 0.12], HW * 0.03, 3);
    F.neck.paint = { color: 0x22282a, tone: 0.1, vary: 0.05 };
    F.neck.blob(0, hy + H * 0.36, HW * 0.56, HW * 0.36, H * 0.07, HW * 0.08, 0, 0.08);
    // short beard
    F.jaw.paint = cloth(L.hair, 0.95);
    F.jaw.loft([{ y: H * 0.0, rx: HW * 0.38, rz: HW * 0.44, front: 1.02 }, { y: -H * 0.09, rx: HW * 0.33, rz: HW * 0.45, z: HW * 0.03, front: 1.06 }, { y: -H * 0.16, rx: HW * 0.18, rz: HW * 0.32, z: HW * 0.06, front: 1.1 }], 7, 0.1);
    F.neck.paint = cloth(L.hair, 0.95);
    F.neck.plate(0, hy - H * 0.26, HW * 0.475, HW * 0.17, H * 0.03, HW * 0.012, 6); // moustache
    // plate carrier with magazine pouches and radio
    F.spine.paint = cloth(L.trim);
    F.spine.loft([{ y: T * 0.2, rx: W * 0.52, rz: D * 0.62 }, { y: T * 0.55, rx: W * 0.56, rz: D * 0.68, front: 1.05 }, { y: T * 0.88, rx: W * 0.5, rz: D * 0.62 }], 8, 0.04);
    F.spine.paint = cloth(0x5c6644);
    for (let k = -1; k <= 1; k++) F.spine.blob(k * W * 0.22, T * 0.36, D * 0.68, W * 0.09, T * 0.08, D * 0.12, 0, 0.08);
    F.spine.paint = dark;
    F.spine.blob(W * 0.3, T * 0.8, D * 0.5, 0.03, 0.06, 0.03, 0, 0.1);
    F.spine.shard([W * 0.3, T * 0.84, D * 0.5], [W * 0.32, T * 1.0, D * 0.48], 0.008, 3);
    // backpack
    F.spine.paint = cloth(0x3e4630);
    F.spine.blob(0, T * 0.55, -D * 0.75, W * 0.38, T * 0.32, D * 0.32, 0, 0.08);
    // knee pads
    for (const j of ['kneeL', 'kneeR'] as const) { F[j].paint = cloth(0x262a20); F[j].blob(0, -0.02, lw * 0.35, lw * 0.36, lw * 0.42, lw * 0.2, 0, 0.08); }
  },
  marlow(F, L, d, hy) {
    const H = d.head, HW = d.headW, T = d.torso, W = d.torsoW, D = d.torsoD, aw = d.armW;
    // hair with a bun
    F.neck.paint = cloth(L.hair);
    F.neck.blob(0, hy + H * 0.29, -HW * 0.06, HW * 0.56, H * 0.31, HW * 0.62, 1, 0.04);
    F.neck.blob(0, hy + H * 0.34, -HW * 0.6, HW * 0.2, H * 0.17, HW * 0.18, 0, 0.12);
    for (const s of [1, -1]) F.neck.shard([s * HW * 0.42, hy + H * 0.2, HW * 0.3], [s * HW * 0.5, hy - H * 0.18, HW * 0.3], HW * 0.07, 3);
    // surgical mask hanging under the chin
    F.neck.paint = { color: 0x9fc6d4, tone: 0.2, vary: 0.04 };
    F.neck.blob(0, d.neck * 0.6, d.armW * 0.55, HW * 0.32, H * 0.12, HW * 0.12, 0, 0.08);
    // open white coat over the scrubs (lapels, long tail, sleeves)
    const coat: Paint = { color: L.trim, tone: 0.3, vary: 0.05 };
    // coat shell, open down the front so the scrubs show
    F.spine.paint = ((x: number, _y: number, z: number) => (z > 0 && Math.abs(x) < W * 0.2 ? null : coat)) as PaintFn;
    F.spine.loft([
      { y: -0.02, rx: W * 0.48, rz: D * 0.58 },
      { y: T * 0.5, rx: W * 0.55, rz: D * 0.62 },
      { y: T * 0.72, rx: W * 0.59, rz: D * 0.66, front: 1.04 },
      { y: T * 0.88, rx: W * 0.6, rz: D * 0.62 },
      { y: T * 1.0, rx: W * 0.4, rz: D * 0.5 },
    ], 10, 0.02, { capTop: false, capBottom: false });
    // lapels
    F.spine.paint = coat;
    for (const s of [1, -1]) F.spine.shard([s * W * 0.17, T * 0.98, D * 0.6], [s * W * 0.2, T * 0.55, D * 0.7], W * 0.06, 3);
    F.hips.paint = coat;
    F.hips.loft([{ y: 0.08, rx: W * 0.5, rz: D * 0.64 }, { y: -0.2, rx: W * 0.54, rz: D * 0.72 }, { y: -0.42, rx: W * 0.56, rz: D * 0.74 }], 9, 0.04, { capPoint: 0.05 });
    for (const j of ['shoulderL', 'shoulderR', 'elbowL', 'elbowR'] as const) {
      F[j].paint = coat;
      const isUp = j.startsWith('shoulder');
      const l = isUp ? d.upperArm : d.foreArm * 0.85;
      F[j].loft([{ y: 0.06, rx: aw * 0.72, rz: aw * 0.72 }, { y: -l * 0.4, rx: aw * (isUp ? 0.7 : 0.56), rz: aw * (isUp ? 0.7 : 0.56) }, { y: -l, rx: aw * (isUp ? 0.62 : 0.54), rz: aw * (isUp ? 0.64 : 0.54) }], 6, 0.03);
    }
    // red-cross armband
    F.shoulderL.paint = { color: 0xeeeeea, tone: 0.1, vary: 0.02 };
    F.shoulderL.loft([{ y: -d.upperArm * 0.35, rx: aw * 0.73, rz: aw * 0.73 }, { y: -d.upperArm * 0.55, rx: aw * 0.72, rz: aw * 0.72 }], 7, 0.01);
    F.shoulderL.paint = { color: 0xc0201a, tone: 0.1, vary: 0.02 };
    F.shoulderL.at(aw * 0.74, -d.upperArm * 0.45, 0, 0, Math.PI / 2, 0).plate(0, 0, 0, aw * 0.08, aw * 0.25, 0.004, 4).plate(0, 0, 0, aw * 0.25, aw * 0.08, 0.004, 4).pop();
    // stethoscope around the neck
    F.spine.paint = dark;
    F.spine.loft([{ y: T * 1.0, rx: W * 0.3, rz: D * 0.5 }, { y: T * 0.97, rx: W * 0.3, rz: D * 0.5 }], 10, 0.01, { capTop: false, capBottom: false });
    F.spine.paint = metal;
    F.spine.blob(W * 0.12, T * 0.62, D * 0.62, 0.025, 0.025, 0.012, 0, 0.05);
    // medical pouch on the belt
    F.hips.paint = { color: 0x23262b, tone: 0.2 };
    F.hips.blob(-W * 0.36, 0.02, -D * 0.35, 0.06, 0.07, 0.05, 0, 0.08);
    F.hips.paint = { color: 0xc0201a, tone: 0.1, vary: 0.02 };
    F.hips.plate(-W * 0.36, 0.03, -D * 0.35 - 0.052, 0.02, 0.02, 0.004, 4);
  },
  ossian(F, L, d, hy, rnd) {
    const H = d.head, HW = d.headW, T = d.torso, W = d.torsoW, D = d.torsoD, aw = d.armW;
    // messy hair
    F.neck.paint = cloth(L.hair);
    F.neck.blob(0, hy + H * 0.3, -HW * 0.06, HW * 0.56, H * 0.3, HW * 0.62, 1, 0.06);
    for (let k = 0; k < 9; k++) {
      const a = rnd() * Math.PI * 2;
      const x = Math.sin(a) * HW * 0.4, z = Math.cos(a) * HW * 0.45 - HW * 0.05;
      F.neck.shard([x, hy + H * 0.42, z], [x * 1.25 + HW * 0.05, hy + H * (0.48 + rnd() * 0.06), z * 1.2 + HW * 0.12], HW * 0.09, 3, rnd() * 3);
    }
    // scarf wrapped over the nose and mouth
    const scarf: Paint = { color: L.trim, tone: 0.35, vary: 0.08 };
    F.neck.paint = scarf;
    F.neck.loft([{ y: hy - H * 0.12, rx: HW * 0.52, rz: HW * 0.58, front: 1.04 }, { y: hy - H * 0.42, rx: HW * 0.5, rz: HW * 0.56, front: 1.06 }, { y: -d.neck * 0.2, rx: aw * 0.8, rz: aw * 0.85 }], 8, 0.08);
    F.spine.paint = scarf;
    F.spine.shard([W * 0.1, T * 1.0, D * 0.5], [W * 0.18, T * 0.6, D * 0.62], 0.05, 3);
    // hood lying on the shoulders
    F.spine.paint = cloth(L.top, 0.85);
    F.spine.loft([{ y: T * 1.06, rx: W * 0.36, rz: D * 0.5, z: -D * 0.05 }, { y: T * 0.92, rx: W * 0.44, rz: D * 0.72, z: -D * 0.25 }, { y: T * 0.74, rx: W * 0.3, rz: D * 0.4, z: -D * 0.5 }], 8, 0.08);
    // patches
    F.spine.paint = cloth(0x6a6a52);
    F.spine.plate(-W * 0.2, T * 0.45, D * 0.58, 0.05, 0.05, 0.006, 4);
    // big scavenger backpack with bedroll and pans
    F.spine.paint = cloth(0x4a4434);
    F.spine.blob(0, T * 0.5, -D * 0.85, W * 0.44, T * 0.42, D * 0.42, 0, 0.1);
    F.spine.paint = cloth(0x6a3a2a);
    F.spine.at(0, T * 1.0, -D * 0.85, 0, 0, Math.PI / 2).loft([{ y: W * 0.48, rx: 0.07, rz: 0.07 }, { y: -W * 0.48, rx: 0.07, rz: 0.07 }], 7, 0.05).pop();
    F.spine.paint = metal;
    F.spine.at(W * 0.36, T * 0.4, -D * 0.95, 0, 0, Math.PI / 2).loft([{ y: 0.02, rx: 0.07, rz: 0.07 }, { y: -0.02, rx: 0.07, rz: 0.07 }], 8, 0.02).pop();
    // tyre-rubber shoulder guard with bolts
    F.shoulderL.paint = dark;
    F.shoulderL.blob(0, 0.04, 0, aw * 0.95, aw * 0.5, aw * 0.9, 0, 0.12);
    F.shoulderL.paint = metal;
    for (let k = 0; k < 3; k++) F.shoulderL.blob((k - 1) * aw * 0.4, 0.09, aw * 0.3, 0.012, 0.012, 0.012, 0, 0);
  },
};
