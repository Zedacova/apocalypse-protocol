import { ENEMY_DEFS, EnemyType } from './enemies';

/**
 * Localized body model shared by the authoritative simulation (hit detection, part health, dismemberment)
 * and the client (wound placement, stumps, severed limbs). Every creature uses the same 16 regions.
 */

export const enum Part {
  Head = 0, Neck = 1, Chest = 2, Abdomen = 3,
  UpperArmL = 4, UpperArmR = 5, ForeArmL = 6, ForeArmR = 7, HandL = 8, HandR = 9,
  ThighL = 10, ThighR = 11, ShinL = 12, ShinR = 13, FootL = 14, FootR = 15,
}
export const PART_COUNT = 16;
/** Pseudo part used for the boss weak points. */
export const PART_CORE = 16;

export const bit = (p: number) => 1 << p;

export interface PartDef {
  name: string;
  /** part health as a fraction of the enemy's max health */
  hp: number;
  /** damage multiplier applied to the creature's total health (head uses the weapon's multiplier) */
  mult: number;
  /** can be shot off */
  sever: boolean;
  /** parts that go away together with this one */
  children: number[];
}

export const PARTS: PartDef[] = [
  { name: 'cabeça', hp: 0.62, mult: 1, sever: false, children: [] },
  { name: 'pescoço', hp: 0.5, mult: 1.6, sever: false, children: [] },
  { name: 'peito', hp: 0.75, mult: 1, sever: false, children: [] },
  { name: 'abdômen', hp: 0.65, mult: 0.95, sever: false, children: [] },
  { name: 'braço esq.', hp: 0.4, mult: 0.75, sever: true, children: [Part.ForeArmL, Part.HandL] },
  { name: 'braço dir.', hp: 0.4, mult: 0.75, sever: true, children: [Part.ForeArmR, Part.HandR] },
  { name: 'antebraço esq.', hp: 0.32, mult: 0.65, sever: true, children: [Part.HandL] },
  { name: 'antebraço dir.', hp: 0.32, mult: 0.65, sever: true, children: [Part.HandR] },
  { name: 'mão esq.', hp: 0.16, mult: 0.5, sever: true, children: [] },
  { name: 'mão dir.', hp: 0.16, mult: 0.5, sever: true, children: [] },
  { name: 'coxa esq.', hp: 0.46, mult: 0.8, sever: true, children: [Part.ShinL, Part.FootL] },
  { name: 'coxa dir.', hp: 0.46, mult: 0.8, sever: true, children: [Part.ShinR, Part.FootR] },
  { name: 'perna esq.', hp: 0.38, mult: 0.7, sever: true, children: [Part.FootL] },
  { name: 'perna dir.', hp: 0.38, mult: 0.7, sever: true, children: [Part.FootR] },
  { name: 'pé esq.', hp: 0.2, mult: 0.5, sever: true, children: [] },
  { name: 'pé dir.', hp: 0.2, mult: 0.5, sever: true, children: [] },
];

/** Bits of every part that is removed when `p` is severed (p itself included). */
export const SEVER_MASK: number[] = PARTS.map((d, i) => d.children.reduce((m, c) => m | bit(c), bit(i)));

export const LEG_L = bit(Part.ThighL) | bit(Part.ShinL);
export const LEG_R = bit(Part.ThighR) | bit(Part.ShinR);
export const ARM_L = bit(Part.UpperArmL) | bit(Part.ForeArmL);
export const ARM_R = bit(Part.UpperArmR) | bit(Part.ForeArmR);
export const FOOT_L = bit(Part.FootL), FOOT_R = bit(Part.FootR);
export const HAND_L = bit(Part.HandL), HAND_R = bit(Part.HandR);

export function legsLost(sev: number) { return ((sev & LEG_L) ? 1 : 0) + ((sev & LEG_R) ? 1 : 0); }
export function armsLost(sev: number) { return ((sev & ARM_L) ? 1 : 0) + ((sev & ARM_R) ? 1 : 0); }
export function feetLost(sev: number) { return ((sev & FOOT_L) ? 1 : 0) + ((sev & FOOT_R) ? 1 : 0); }
export function handsLost(sev: number) { return ((sev & HAND_L) ? 1 : 0) + ((sev & HAND_R) ? 1 : 0); }

/** Which parts each creature can lose, and how much its limbs resist (armour, mass). */
export function severable(type: EnemyType, p: number): boolean {
  if (!PARTS[p].sever) return false;
  if (type === EnemyType.Boss || type === EnemyType.Parasite) return false;
  if (type === EnemyType.Brute || type === EnemyType.Dismembered) return p >= Part.UpperArmL && p <= Part.HandR;
  return true;
}
export function partResist(type: EnemyType, p: number): number {
  if (type === EnemyType.Brute) return p === Part.ForeArmL || p === Part.ForeArmR || p === Part.Head ? 0.55 : 0.35;
  if (type === EnemyType.Hunter && (p === Part.Chest || p === Part.Abdomen)) return 0.15;
  return 0;
}

/** Wound level 0..3 packed 2 bits per part into an unsigned 32-bit number. */
export function packWounds(levels: ArrayLike<number>): number {
  let w = 0;
  for (let i = 0; i < PART_COUNT; i++) w += Math.min(3, levels[i]) * 4 ** i;
  return w;
}
export function woundLevel(packed: number, p: number): number {
  return Math.floor(packed / 4 ** p) % 4;
}

// ------------------------------------------------------------------ dimensions

export interface BodyDims {
  thigh: number; shin: number; torso: number; neck: number; head: number;
  upperArm: number; foreArm: number; shoulderW: number; hipW: number;
  torsoW: number; torsoD: number; limbW: number; armW: number; headW: number;
  /** wrist to fingertip (defaults to armW * 1.4) */
  hand?: number;
}

export const HUMAN_DIMS: BodyDims = {
  thigh: 0.45, shin: 0.45, torso: 0.56, neck: 0.08, head: 0.26, upperArm: 0.3, foreArm: 0.3,
  shoulderW: 0.42, hipW: 0.2, torsoW: 0.4, torsoD: 0.22, limbW: 0.15, armW: 0.11, headW: 0.24,
};

export const ENEMY_DIMS: Record<number, BodyDims> = {
  // gaunt infected: long neck, big head, long arms with oversized hands, thin legs
  [EnemyType.Common]: {
    thigh: 0.44, shin: 0.44, torso: 0.54, neck: 0.12, head: 0.28, upperArm: 0.34, foreArm: 0.34,
    shoulderW: 0.4, hipW: 0.19, torsoW: 0.35, torsoD: 0.2, limbW: 0.115, armW: 0.092, headW: 0.25, hand: 0.21,
  },
  [EnemyType.Brute]: { thigh: 0.6, shin: 0.6, torso: 0.95, neck: 0.1, head: 0.3, upperArm: 0.55, foreArm: 0.58, shoulderW: 0.95, hipW: 0.45, torsoW: 0.92, torsoD: 0.58, limbW: 0.3, armW: 0.27, headW: 0.3 },
  [EnemyType.Leaper]: { thigh: 0.46, shin: 0.5, torso: 0.5, neck: 0.12, head: 0.24, upperArm: 0.38, foreArm: 0.42, shoulderW: 0.36, hipW: 0.18, torsoW: 0.3, torsoD: 0.18, limbW: 0.1, armW: 0.08, headW: 0.2 },
  [EnemyType.Crawler]: { thigh: 0.38, shin: 0.38, torso: 0.58, neck: 0.1, head: 0.25, upperArm: 0.42, foreArm: 0.45, shoulderW: 0.42, hipW: 0.22, torsoW: 0.38, torsoD: 0.24, limbW: 0.12, armW: 0.1, headW: 0.23 },
  [EnemyType.Hunter]: { thigh: 0.47, shin: 0.48, torso: 0.58, neck: 0.08, head: 0.25, upperArm: 0.32, foreArm: 0.33, shoulderW: 0.4, hipW: 0.2, torsoW: 0.36, torsoD: 0.2, limbW: 0.13, armW: 0.1, headW: 0.22 },
  [EnemyType.Boss]: { thigh: 0.8, shin: 0.8, torso: 1.25, neck: 0.12, head: 0.42, upperArm: 0.75, foreArm: 0.82, shoulderW: 1.45, hipW: 0.62, torsoW: 1.25, torsoD: 0.78, limbW: 0.44, armW: 0.42, headW: 0.42 },
  // ---- special infected
  /** Inchado: barrel of a body on short legs, small head sunk between the shoulders */
  [EnemyType.Bloater]: { thigh: 0.44, shin: 0.42, torso: 0.72, neck: 0.05, head: 0.26, upperArm: 0.32, foreArm: 0.31, shoulderW: 0.72, hipW: 0.38, torsoW: 0.94, torsoD: 0.84, limbW: 0.21, armW: 0.16, headW: 0.26, hand: 0.2 },
  /** Gritador: stretched neck, oversized skull and jaw, thin body */
  [EnemyType.Screamer]: { thigh: 0.48, shin: 0.48, torso: 0.52, neck: 0.3, head: 0.33, upperArm: 0.35, foreArm: 0.36, shoulderW: 0.36, hipW: 0.18, torsoW: 0.3, torsoD: 0.18, limbW: 0.1, armW: 0.08, headW: 0.27, hand: 0.22 },
  /** Aberração: tall, arms nearly twice a man's, huge hands */
  [EnemyType.Aberration]: { thigh: 0.62, shin: 0.62, torso: 0.66, neck: 0.14, head: 0.27, upperArm: 0.8, foreArm: 0.84, shoulderW: 0.52, hipW: 0.22, torsoW: 0.36, torsoD: 0.22, limbW: 0.12, armW: 0.1, headW: 0.22, hand: 0.44 },
  /** Espectro: skeletal and long-limbed */
  [EnemyType.Spectre]: { thigh: 0.56, shin: 0.58, torso: 0.6, neck: 0.16, head: 0.25, upperArm: 0.44, foreArm: 0.48, shoulderW: 0.34, hipW: 0.16, torsoW: 0.26, torsoD: 0.15, limbW: 0.08, armW: 0.065, headW: 0.2, hand: 0.3 },
  /** Hospedeiro: swollen back and belly full of parasites */
  [EnemyType.Host]: { thigh: 0.45, shin: 0.44, torso: 0.62, neck: 0.08, head: 0.26, upperArm: 0.33, foreArm: 0.33, shoulderW: 0.5, hipW: 0.24, torsoW: 0.6, torsoD: 0.52, limbW: 0.15, armW: 0.12, headW: 0.24, hand: 0.2 },
  /** Aracnídeo: spider-length limbs on a small torso */
  [EnemyType.Arachnid]: { thigh: 0.55, shin: 0.6, torso: 0.55, neck: 0.1, head: 0.24, upperArm: 0.58, foreArm: 0.62, shoulderW: 0.4, hipW: 0.26, torsoW: 0.34, torsoD: 0.2, limbW: 0.08, armW: 0.075, headW: 0.22, hand: 0.24 },
  /** Desmembrado: enormous broken arms, withered legs dragging behind */
  [EnemyType.Dismembered]: { thigh: 0.36, shin: 0.34, torso: 0.62, neck: 0.1, head: 0.27, upperArm: 0.68, foreArm: 0.72, shoulderW: 0.44, hipW: 0.2, torsoW: 0.38, torsoD: 0.22, limbW: 0.1, armW: 0.11, headW: 0.25, hand: 0.34 },
  /** Parasita: a small many-legged thing */
  [EnemyType.Parasite]: { thigh: 0.14, shin: 0.16, torso: 0.3, neck: 0.04, head: 0.12, upperArm: 0.16, foreArm: 0.18, shoulderW: 0.2, hipW: 0.14, torsoW: 0.2, torsoD: 0.16, limbW: 0.05, armW: 0.045, headW: 0.13, hand: 0.07 },
};

/**
 * Body builds of the common infected. The build comes from the creature's `anim` seed, which the server
 * also knows, so the authoritative hitboxes follow the same proportions every client draws.
 */
export const enum Build { Standard = 0, Lanky = 1, Deformed = 2, LongArms = 3, Gaping = 4 }
export const BUILD_COUNT = 5;

export function bodyBuild(type: EnemyType, anim: number): Build {
  return type === EnemyType.Common ? ((anim % BUILD_COUNT) as Build) : Build.Standard;
}

const dimsCache = new Map<number, BodyDims>();
export function enemyDims(type: EnemyType, build: Build = Build.Standard): BodyDims {
  const key = type * 16 + build;
  const hit = dimsCache.get(key);
  if (hit) return hit;
  const b = ENEMY_DIMS[type];
  let d: BodyDims = b;
  if (type === EnemyType.Common) {
    switch (build) {
      case Build.Lanky:
        d = { ...b, thigh: 0.49, shin: 0.5, torso: 0.57, neck: 0.14, torsoW: 0.31, torsoD: 0.18, shoulderW: 0.37, limbW: 0.1, armW: 0.082, upperArm: 0.37, foreArm: 0.37, hand: 0.22 };
        break;
      case Build.Deformed:
        d = { ...b, thigh: 0.41, shin: 0.42, torso: 0.52, neck: 0.1, head: 0.31, headW: 0.29, torsoW: 0.39, torsoD: 0.23, shoulderW: 0.44, armW: 0.1, limbW: 0.125, hand: 0.23 };
        break;
      case Build.LongArms:
        d = { ...b, upperArm: 0.41, foreArm: 0.43, hand: 0.25, armW: 0.088 };
        break;
    }
  }
  dimsCache.set(key, d);
  return d;
}

// ------------------------------------------------------------------ pose → capsules

export const POSE_STAND = 0, POSE_PRONE = 1, POSE_QUAD = 2;
/** Aracnídeo on the ceiling (the quadruped layout upside down, hanging from its root) and climbing a wall
 *  (the quadruped layout turned head-up, belly against the wall in front of it). */
export const POSE_CEIL = 3, POSE_WALL = 4;

/** Capsule list: 7 floats per part (ax, ay, az, bx, by, bz, radius), in the creature's local frame (+Z forward, +X left). */
export type Capsules = Float32Array;

const cache = new Map<string, Capsules>();

function rotX(y: number, z: number, a: number): [number, number] {
  // rotation used by the rig: positive angles tip +Y towards +Z
  return [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}

/**
 * Approximate body layout for a pose. `armsUp` is the classic shambling pose with the arms reaching forward.
 * The client rig is animated around the same layout, and the capsules are generous enough to cover animation.
 */
export function localCapsules(type: EnemyType, pose: number, armsUp: boolean, build: Build = Build.Standard): Capsules {
  const key = `${type}|${pose}|${armsUp ? 1 : 0}|${build}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (pose === POSE_CEIL || pose === POSE_WALL) {
    // the same body as on the floor, turned: x,y,z -> -x,-y,z (rotated half a turn about the forward axis)
    // or x,y,z -> x,z,-y (tipped back a quarter turn: forward becomes up, the back faces away from the wall)
    const q = localCapsules(type, POSE_QUAD, false, build);
    const out = new Float32Array(q.length);
    const n = PART_COUNT * 2 + 1;
    for (let i = 0; i < n; i++) {
      const k = i < PART_COUNT * 2 ? Math.floor(i / 2) * 7 + (i % 2) * 3 : PART_COUNT * 7;
      const x = q[k], y = q[k + 1], z = q[k + 2];
      if (pose === POSE_CEIL) { out[k] = -x; out[k + 1] = -y; out[k + 2] = z; }
      else { out[k] = x; out[k + 1] = z; out[k + 2] = -y; }
    }
    for (let p = 0; p < PART_COUNT; p++) out[p * 7 + 6] = q[p * 7 + 6];
    out[PART_COUNT * 7 + 3] = q[PART_COUNT * 7 + 3];
    cache.set(key, out);
    return out;
  }
  const d = enemyDims(type, build);
  const hand = d.hand ?? d.armW * 1.4;
  const headR = Math.max(ENEMY_DEFS[type].headR, d.head * 0.72) * 1.08;
  const c = new Float32Array(PART_COUNT * 7);
  const set = (p: number, a: number[], b: number[], r: number) => c.set([a[0], a[1], a[2], b[0], b[1], b[2], r], p * 7);
  const add = (a: number[], dir: number[], l: number) => [a[0] + dir[0] * l, a[1] + dir[1] * l, a[2] + dir[2] * l];
  const legH = d.thigh + d.shin;
  const shX = d.shoulderW / 2 + d.armW * 0.15;
  const hipX = (d.hipW / 2) * 1.05;
  if (pose === POSE_STAND) {
    const lean = type === EnemyType.Boss || type === EnemyType.Brute ? 0.1 : armsUp ? 0.18 : 0.33;
    const sb = legH + 0.06;
    const spineDir = [0, Math.cos(lean), Math.sin(lean)];
    const abTop = add([0, sb, 0], spineDir, d.torso * 0.45);
    const chTop = add([0, sb, 0], spineDir, d.torso);
    set(Part.Abdomen, [0, legH - 0.04, 0], abTop, d.torsoW * 0.5);
    set(Part.Chest, abTop, add(chTop, spineDir, -d.torsoW * 0.25), d.torsoW * 0.56);
    const headC = add(chTop, [0, 0.96, 0.28], d.neck + d.head * 0.5);
    set(Part.Neck, add(chTop, spineDir, -0.02), add(headC, [0, -1, -0.2], d.head * 0.42), d.armW * 0.75);
    set(Part.Head, headC, headC, headR);
    for (const s of [1, -1]) {
      const sh = add([s * shX, sb, 0], spineDir, d.torso * 0.88);
      // upper arm / forearm directions (rig rotation about X, 0 = hanging)
      const a1 = armsUp ? -1.3 + lean : -0.3 + lean;
      const a2 = armsUp ? a1 - 0.3 : a1 - 1.1;
      const [y1, z1] = rotX(-1, 0, a1);
      const [y2, z2] = rotX(-1, 0, a2);
      const el = add(sh, [0, y1, z1], d.upperArm);
      const wr = add(el, [0, y2, z2], d.foreArm);
      const L = s > 0;
      set(L ? Part.UpperArmL : Part.UpperArmR, sh, el, d.armW * 0.75);
      set(L ? Part.ForeArmL : Part.ForeArmR, el, wr, d.armW * 0.7);
      set(L ? Part.HandL : Part.HandR, wr, add(wr, [0, y2, z2], hand * 0.9), Math.max(d.armW * 0.7, hand * 0.3));
      const hip = [s * hipX, legH - 0.02, 0];
      const kn = [s * hipX, d.shin, 0.03];
      const an = [s * hipX, 0.07, 0];
      set(L ? Part.ThighL : Part.ThighR, hip, kn, d.limbW * 0.62);
      set(L ? Part.ShinL : Part.ShinR, kn, an, d.limbW * 0.56);
      set(L ? Part.FootL : Part.FootR, [s * hipX, 0.06, -0.04], [s * hipX, 0.06, d.limbW * 1.3], d.limbW * 0.5);
    }
  } else {
    // body (nearly) horizontal: prone after a fall, crawling on the arms, or the quadruped crawler
    const hipY = pose === POSE_QUAD ? Math.min(0.62, (d.thigh + d.shin) * 0.82) : 0.28;
    const rise = pose === POSE_QUAD ? 0.06 : 0.1;
    const abTop = [0, hipY + rise * 0.45, d.torso * 0.45];
    const chTop = [0, hipY + rise, d.torso];
    set(Part.Abdomen, [0, hipY, -0.06], abTop, d.torsoD * 0.75);
    set(Part.Chest, abTop, [0, chTop[1], chTop[2] - 0.05], d.torsoW * 0.5);
    const headC = [0, chTop[1] + d.neck + d.head * 0.35, chTop[2] + d.neck + d.head * 0.25];
    set(Part.Neck, chTop, headC, d.armW * 0.75);
    set(Part.Head, headC, headC, headR);
    for (const s of [1, -1]) {
      const L = s > 0;
      const sh = [s * shX, chTop[1], d.torso * 0.88];
      const el = [s * (shX + 0.04), Math.max(0.12, hipY * 0.45), d.torso + d.upperArm * 0.55];
      const wr = [s * shX, 0.05, d.torso + d.upperArm * 0.55 + d.foreArm * 0.6];
      set(L ? Part.UpperArmL : Part.UpperArmR, sh, el, d.armW * 0.78);
      set(L ? Part.ForeArmL : Part.ForeArmR, el, wr, d.armW * 0.72);
      set(L ? Part.HandL : Part.HandR, wr, [wr[0], 0.04, wr[2] + hand * 0.9], Math.max(d.armW * 0.75, hand * 0.3));
      if (pose === POSE_QUAD) {
        const hip = [s * hipX, hipY, 0];
        const kn = [s * (hipX + 0.06), 0.12, d.thigh * 0.55];
        const ft = [s * hipX, 0.06, -d.shin * 0.3];
        set(L ? Part.ThighL : Part.ThighR, hip, kn, d.limbW * 0.65);
        set(L ? Part.ShinL : Part.ShinR, kn, ft, d.limbW * 0.6);
        set(L ? Part.FootL : Part.FootR, ft, [ft[0], 0.05, ft[2] - 0.15], d.limbW * 0.5);
      } else {
        const hip = [s * hipX, hipY * 0.8, -0.04];
        const kn = [s * hipX, 0.12, -d.thigh];
        const an = [s * hipX, 0.1, -d.thigh - d.shin];
        set(L ? Part.ThighL : Part.ThighR, hip, kn, d.limbW * 0.62);
        set(L ? Part.ShinL : Part.ShinR, kn, an, d.limbW * 0.56);
        set(L ? Part.FootL : Part.FootR, an, [an[0], 0.14, an[2] - 0.12], d.limbW * 0.5);
      }
    }
  }
  // bounding sphere for the broad phase (stored after the 16 capsules)
  let cx = 0, cy = 0, cz = 0;
  for (let p = 0; p < PART_COUNT; p++) { cx += c[p * 7] + c[p * 7 + 3]; cy += c[p * 7 + 1] + c[p * 7 + 4]; cz += c[p * 7 + 2] + c[p * 7 + 5]; }
  cx /= PART_COUNT * 2; cy /= PART_COUNT * 2; cz /= PART_COUNT * 2;
  let br = 0;
  for (let p = 0; p < PART_COUNT; p++) {
    for (const o of [0, 3]) br = Math.max(br, Math.hypot(c[p * 7 + o] - cx, c[p * 7 + o + 1] - cy, c[p * 7 + o + 2] - cz) + c[p * 7 + 6]);
  }
  const out = new Float32Array(PART_COUNT * 7 + 4);
  out.set(c);
  out.set([cx, cy, cz, br], PART_COUNT * 7);
  cache.set(key, out);
  return out;
}

// ------------------------------------------------------------------ ray tests

/** Ray / capsule intersection (direction normalized). Returns the entry distance or -1. */
export function rayCapsule(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): number {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const oax = ox - ax, oay = oy - ay, oaz = oz - az;
  const baba = bax * bax + bay * bay + baz * baz;
  if (baba < 1e-8) return raySphere(ox, oy, oz, dx, dy, dz, ax, ay, az, r);
  const bard = bax * dx + bay * dy + baz * dz;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz;
  const oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard;
  let b = baba * rdoa - baoa * bard;
  let c = baba * oaoa - baoa * baoa - r * r * baba;
  let h = b * b - a * c;
  if (a > 1e-9 && h >= 0) {
    const t = (-b - Math.sqrt(h)) / a;
    const y = baoa + t * bard;
    if (y > 0 && y < baba && t >= 0) return t;
  }
  // caps
  const best = (cx: number, cy: number, cz: number) => raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r);
  const t0 = best(ax, ay, az), t1 = best(bx, by, bz);
  if (t0 < 0) return t1;
  if (t1 < 0) return t0;
  void b; void c; void h;
  return Math.min(t0, t1);
}

export function raySphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, r: number): number {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : c < 0 ? 0 : -1;
}
