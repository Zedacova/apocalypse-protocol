import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HUMAN_DIMS, Part, type BodyDims } from '../../shared/body';
import type { World } from '../../shared/world';

/**
 * Articulated humanoid rig built from joint groups (procedurally animated) plus a Verlet ragdoll
 * that takes over on death. Joint naming is shared by every creature type and by survivors.
 */

export type JointName =
  | 'hips' | 'spine' | 'neck' | 'jaw'
  | 'shoulderL' | 'elbowL' | 'wristL' | 'shoulderR' | 'elbowR' | 'wristR'
  | 'thighL' | 'kneeL' | 'ankleL' | 'thighR' | 'kneeR' | 'ankleR';

export type RigDims = BodyDims;

export interface Rig {
  root: THREE.Group;
  joints: Record<JointName, THREE.Group>;
  dims: RigDims;
  scale: number;
  eyes: THREE.Mesh[];
  /** detachable visual pieces per limb, for dismemberment */
  limbs: { head: THREE.Object3D[]; armL: THREE.Object3D[]; armR: THREE.Object3D[]; legL: THREE.Object3D[]; legR: THREE.Object3D[] };
}

export interface RigMaterials {
  skin: THREE.Material;
  shirt: THREE.Material;
  pants: THREE.Material;
  shoes: THREE.Material;
  eyes: THREE.Material;
  extra?: THREE.Material;
  hair?: THREE.Material;
  /** zombie extras */
  flesh?: THREE.Material;
  bone?: THREE.Material;
  socket?: THREE.Material;
  teeth?: THREE.Material;
  sleeve?: THREE.Material;
}

/** Visual variation of an infected body (all optional; survivors use none of it). */
export interface ZombieLook {
  /** deterministic per-variant random source */
  rnd: () => number;
  ribs?: boolean;
  bareArms?: boolean;
  bareTorso?: boolean;
  tatters?: number;
  /** 0 bald, 1 patchy, 2 short, 3 long */
  hair?: number;
  barefoot?: boolean;
  /** missing chunk of cheek / jaw showing teeth */
  tornCheek?: boolean;
  gut?: boolean;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.03) {
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join(',');
  let g = geoCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
    geoCache.set(key, g);
  }
  return g;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export function joint(name: string, parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export const HUMAN: RigDims = HUMAN_DIMS;

/** Where each body part lives on the rig: its joint, its surface box (for wounds), and how it is severed. */
export interface PartLayout {
  joint: JointName;
  center: [number, number, number];
  half: [number, number, number];
  /** joint hidden when the part is severed (with everything below it) */
  sever?: JointName;
  /** stump: parent joint, local position, radius */
  stump?: { joint: JointName; pos: [number, number, number]; r: number; down: boolean };
}

export function partLayout(d: RigDims): PartLayout[] {
  const L: PartLayout[] = [];
  L[Part.Head] = { joint: 'neck', center: [0, d.neck + d.head * 0.45, 0.01], half: [d.headW * 0.5, d.head * 0.41, d.headW * 0.51] };
  L[Part.Neck] = { joint: 'neck', center: [0, d.neck * 0.5, 0], half: [d.armW * 0.42, d.neck * 0.8, d.armW * 0.42] };
  L[Part.Chest] = { joint: 'spine', center: [0, d.torso * 0.68, 0], half: [d.torsoW * 0.5, d.torso * 0.29, d.torsoD * 0.54] };
  L[Part.Abdomen] = { joint: 'spine', center: [0, d.torso * 0.25, 0], half: [d.torsoW * 0.44, d.torso * 0.225, d.torsoD * 0.475] };
  for (const s of [1, -1] as const) {
    const l = s > 0;
    const sh = (l ? 'shoulderL' : 'shoulderR') as JointName, el = (l ? 'elbowL' : 'elbowR') as JointName, wr = (l ? 'wristL' : 'wristR') as JointName;
    const th = (l ? 'thighL' : 'thighR') as JointName, kn = (l ? 'kneeL' : 'kneeR') as JointName, an = (l ? 'ankleL' : 'ankleR') as JointName;
    const shX = s * (d.shoulderW / 2 + d.armW * 0.15);
    L[l ? Part.UpperArmL : Part.UpperArmR] = { joint: sh, center: [0, -d.upperArm * 0.5, 0], half: [d.armW * 0.55, d.upperArm * 0.5, d.armW * 0.55], sever: sh, stump: { joint: 'spine', pos: [shX, d.torso * 0.88, 0], r: d.armW * 0.62, down: false } };
    L[l ? Part.ForeArmL : Part.ForeArmR] = { joint: el, center: [0, -d.foreArm * 0.5, 0], half: [d.armW * 0.45, d.foreArm * 0.5, d.armW * 0.45], sever: el, stump: { joint: sh, pos: [0, -d.upperArm, 0], r: d.armW * 0.5, down: true } };
    L[l ? Part.HandL : Part.HandR] = { joint: wr, center: [0, -0.07, 0.01], half: [d.armW * 0.5, 0.08, d.armW * 0.3], sever: wr, stump: { joint: el, pos: [0, -d.foreArm, 0], r: d.armW * 0.45, down: true } };
    L[l ? Part.ThighL : Part.ThighR] = { joint: th, center: [0, -d.thigh * 0.5, 0], half: [d.limbW * 0.5, d.thigh * 0.5, d.limbW * 0.52], sever: th, stump: { joint: 'hips', pos: [s * (d.hipW / 2) * 1.05, -0.06, 0], r: d.limbW * 0.55, down: true } };
    L[l ? Part.ShinL : Part.ShinR] = { joint: kn, center: [0, -d.shin * 0.5, 0], half: [d.limbW * 0.45, d.shin * 0.5, d.limbW * 0.48], sever: kn, stump: { joint: th, pos: [0, -d.thigh, 0], r: d.limbW * 0.5, down: true } };
    L[l ? Part.FootL : Part.FootR] = { joint: an, center: [0, -0.01, d.limbW * 0.3], half: [d.limbW * 0.5, 0.05, d.limbW * 0.85], sever: an, stump: { joint: kn, pos: [0, -d.shin + 0.04, 0], r: d.limbW * 0.42, down: true } };
  }
  return L;
}

/** Builds a humanoid with clothing layers. Character faces +Z, left is +X. */
export function buildHumanoid(d: RigDims, M: RigMaterials, opts: { torn?: boolean; hunch?: number; look?: ZombieLook } = {}): Rig {
  const root = new THREE.Group();
  const Z = opts.look;
  const rnd = Z?.rnd ?? Math.random;
  const legH = d.thigh + d.shin;
  const flesh = M.flesh ?? M.skin;
  const hips = joint('hips', root, 0, legH, 0);
  mesh(rbox(d.torsoW * 0.95, 0.18, d.torsoD * 1.05), M.pants, 0, 0, 0, hips);
  const spine = joint('spine', hips, 0, 0.06, 0);
  const torsoMat = Z?.bareTorso ? M.skin : M.shirt;
  // torso: abdomen + chest (+ shoulder girdle)
  mesh(rbox(d.torsoW * 0.88, d.torso * 0.45, d.torsoD * 0.95), torsoMat, 0, d.torso * 0.25, 0, spine);
  mesh(rbox(d.torsoW, d.torso * 0.58, d.torsoD * 1.08), torsoMat, 0, d.torso * 0.68, 0, spine);
  if (Z) {
    // trapezius / collar
    mesh(rbox(d.torsoW * 0.72, d.torso * 0.12, d.torsoD * 0.7, 0.03), torsoMat, 0, d.torso * 0.96, -0.01, spine);
    if (Z.bareTorso || Z.ribs) {
      // emaciated chest: sternum and ribs pressing through the skin on the flanks
      const ribMat = Z.bareTorso ? M.skin : flesh;
      mesh(rbox(0.03, d.torso * 0.32, 0.016, 0.006), ribMat, 0, d.torso * 0.68, d.torsoD * 0.545, spine);
      for (let k = 0; k < 3; k++) {
        for (const sd of [-1, 1]) {
          const r = mesh(rbox(d.torsoW * 0.2, 0.014, 0.016, 0.005), ribMat, sd * d.torsoW * 0.36, d.torso * (0.5 + k * 0.08), d.torsoD * 0.5, spine);
          r.rotation.z = sd * -0.45; r.rotation.y = sd * 0.5;
        }
      }
      if (!Z.bareTorso) {
        // torn hole in the shirt showing the ribs
        mesh(rbox(d.torsoW * 0.5, d.torso * 0.32, 0.02, 0.006), M.socket ?? flesh, d.torsoW * 0.05, d.torso * 0.62, d.torsoD * 0.535, spine);
      }
    }
    if (Z.gut) {
      // open abdominal wound
      mesh(rbox(d.torsoW * 0.42, d.torso * 0.2, 0.03, 0.01), M.socket ?? flesh, -d.torsoW * 0.08, d.torso * 0.22, d.torsoD * 0.47, spine);
      for (let k = 0; k < 3; k++) {
        const g = mesh(new THREE.SphereGeometry(0.05 + rnd() * 0.025, 7, 5), flesh, -d.torsoW * 0.15 + k * 0.06, d.torso * (0.18 + rnd() * 0.08), d.torsoD * 0.5, spine);
        g.scale.set(1.2, 0.7, 0.6);
      }
    }
    // shirt tatters hanging from the hem
    const tat = Z.bareTorso ? 0 : Z.tatters ?? 0;
    for (let k = 0; k < tat; k++) {
      const w = 0.04 + rnd() * 0.06, h = 0.08 + rnd() * 0.14;
      const sx = (rnd() - 0.5) * d.torsoW * 0.85;
      const front = rnd() < 0.6 ? 1 : -1;
      const t = mesh(rbox(w, h, 0.012, 0.004), M.shirt, sx, -h * 0.4 + 0.02, front * d.torsoD * 0.5, spine);
      t.rotation.z = (rnd() - 0.5) * 0.5; t.rotation.x = front * 0.12;
    }
  } else if (opts.torn) {
    // exposed rotting skin patch on the chest / ribs
    mesh(rbox(d.torsoW * 0.35, d.torso * 0.3, 0.02, 0.005), M.skin, d.torsoW * 0.18, d.torso * 0.55, d.torsoD * 0.55, spine);
    mesh(rbox(d.torsoW * 0.4, 0.06, 0.03, 0.01), M.shirt, -d.torsoW * 0.2, d.torso * 0.08, d.torsoD * 0.52, spine).rotation.z = 0.4;
  }
  // ---- neck and head
  const neck = joint('neck', spine, 0, d.torso + d.neck * 0.3, 0.01);
  mesh(rbox(d.armW * (Z ? 0.78 : 0.9), d.neck * 1.6, d.armW * (Z ? 0.82 : 0.9)), M.skin, 0, d.neck * 0.5, 0, neck);
  const hy = d.neck + d.head * 0.45;
  if (Z) {
    // cranium, brow, cheekbones, nose, ears, sunken eye sockets, teeth
    mesh(rbox(d.headW, d.head * 0.66, d.headW * 1.04, 0.06), M.skin, 0, hy + d.head * 0.08, -0.005, neck);
    mesh(rbox(d.headW * 0.86, d.head * 0.3, d.headW * 0.9, 0.04), M.skin, 0, hy - d.head * 0.24, 0.02, neck);
    mesh(rbox(d.headW * 0.92, d.head * 0.09, d.headW * 0.18, 0.02), M.skin, 0, hy + d.head * 0.1, d.headW * 0.46, neck);
    for (const sd of [-1, 1]) {
      mesh(rbox(d.headW * 0.24, d.head * 0.13, 0.05, 0.015), M.socket ?? M.skin, sd * d.headW * 0.22, hy + d.head * 0.01, d.headW * 0.48, neck);
      mesh(rbox(d.headW * 0.18, d.head * 0.08, 0.05, 0.015), M.skin, sd * d.headW * 0.3, hy - d.head * 0.13, d.headW * 0.46, neck);
      const ear = mesh(rbox(0.025, d.head * 0.2, d.head * 0.14, 0.01), M.skin, sd * d.headW * 0.52, hy, -0.01, neck);
      ear.rotation.y = sd * 0.25;
    }
    const nose = mesh(rbox(d.headW * 0.13, d.head * 0.18, 0.05, 0.015), M.skin, 0, hy - d.head * 0.08, d.headW * 0.53, neck);
    nose.rotation.x = -0.2;
    // upper teeth + lips
    mesh(rbox(d.headW * 0.42, d.head * 0.06, 0.03, 0.008), M.teeth ?? M.skin, 0, hy - d.head * 0.29, d.headW * 0.44, neck);
    if (Z.tornCheek) {
      mesh(rbox(d.headW * 0.2, d.head * 0.16, 0.04, 0.01), M.socket ?? flesh, d.headW * 0.25, hy - d.head * 0.22, d.headW * 0.42, neck);
      mesh(rbox(d.headW * 0.14, d.head * 0.05, 0.03, 0.008), M.teeth ?? M.skin, d.headW * 0.25, hy - d.head * 0.25, d.headW * 0.45, neck);
    }
    const hair = Z.hair ?? 0;
    if (M.hair && hair > 0) {
      if (hair === 1) {
        for (let k = 0; k < 4; k++) {
          const pz = (rnd() - 0.5) * d.headW * 0.7, px = (rnd() - 0.5) * d.headW * 0.7;
          mesh(rbox(d.headW * (0.25 + rnd() * 0.2), 0.025, d.headW * (0.2 + rnd() * 0.2), 0.01), M.hair, px, hy + d.head * 0.42, pz, neck);
        }
      } else {
        mesh(rbox(d.headW * 1.05, d.head * 0.2, d.headW * 1.08, 0.04), M.hair, 0, hy + d.head * 0.37, -0.01, neck);
        if (hair === 3) {
          mesh(rbox(d.headW * 1.04, d.head * 0.75, d.headW * 0.3, 0.03), M.hair, 0, hy + d.head * 0.05, -d.headW * 0.42, neck);
          for (const sd of [-1, 1]) mesh(rbox(d.headW * 0.14, d.head * 0.6, d.headW * 0.5, 0.02), M.hair, sd * d.headW * 0.5, hy + d.head * 0.08, -d.headW * 0.1, neck);
        }
      }
    }
  } else {
    mesh(rbox(d.headW, d.head * 0.82, d.headW * 1.02, 0.04), M.skin, 0, hy, 0.01, neck);
    if (M.hair) mesh(rbox(d.headW * 1.04, d.head * 0.2, d.headW * 1.06, 0.03), M.hair, 0, d.neck + d.head * 0.82, 0, neck);
  }
  const jaw = joint('jaw', neck, 0, d.neck + d.head * 0.12, 0.03);
  mesh(rbox(d.headW * (Z ? 0.78 : 0.85), d.head * 0.22, d.headW * 0.8, 0.02), M.skin, 0, -0.02, 0.02, jaw);
  if (Z) mesh(rbox(d.headW * 0.4, d.head * 0.06, 0.03, 0.008), M.teeth ?? M.skin, 0, d.head * 0.06, d.headW * 0.4, jaw);
  const eyes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.BoxGeometry(d.headW * (Z ? 0.13 : 0.18), d.head * (Z ? 0.06 : 0.08), 0.02), M.eyes, s * d.headW * 0.22, d.neck + d.head * (Z ? 0.46 : 0.52), d.headW * (Z ? 0.5 : 0.52), neck);
    e.castShadow = false;
    eyes.push(e);
  }
  const limbs: Rig['limbs'] = { head: [], armL: [], armR: [], legL: [], legR: [] };
  limbs.head.push(neck);
  // ---- arms
  const arms = (side: 1 | -1) => {
    const L = side > 0;
    const sh = joint(L ? 'shoulderL' : 'shoulderR', spine, side * (d.shoulderW / 2 + d.armW * 0.15), d.torso * 0.88, 0);
    const bare = Z?.bareArms || Z?.bareTorso;
    const sleeve = M.sleeve ?? M.shirt;
    if (!bare) mesh(rbox(d.armW * 1.25, d.upperArm * 0.55, d.armW * 1.25), opts.torn && !Z ? M.shirt : sleeve, 0, -d.upperArm * 0.25, 0, sh);
    else mesh(rbox(d.armW * 1.15, d.upperArm * 0.35, d.armW * 1.1), M.skin, 0, -d.upperArm * 0.12, 0, sh); // deltoid
    mesh(rbox(d.armW, d.upperArm, d.armW), opts.torn || bare ? M.skin : M.shirt, 0, -d.upperArm * 0.5, 0, sh);
    const el = joint(L ? 'elbowL' : 'elbowR', sh, 0, -d.upperArm, 0);
    mesh(rbox(d.armW * (Z ? 0.82 : 0.9), d.foreArm, d.armW * (Z ? 0.78 : 0.9)), M.skin, 0, -d.foreArm * 0.5, 0, el);
    if (Z) mesh(rbox(d.armW * 0.5, d.armW * 0.4, d.armW * 0.5, 0.02), M.bone ?? M.skin, 0, 0, -d.armW * 0.3, el); // elbow knob
    const wr = joint(L ? 'wristL' : 'wristR', el, 0, -d.foreArm, 0);
    if (Z) {
      // bony hand: palm, four curled fingers, thumb (claw-like)
      mesh(rbox(d.armW * 0.95, 0.08, d.armW * 0.42, 0.015), M.skin, 0, -0.045, 0.01, wr);
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * d.armW * 0.23;
        const fg = mesh(rbox(d.armW * 0.17, 0.085 + (f === 1 || f === 2 ? 0.015 : 0), d.armW * 0.17, 0.008), M.skin, fx, -0.12, 0.02, wr);
        fg.rotation.x = -0.45 - rnd() * 0.35;
        const tip = mesh(rbox(d.armW * 0.14, 0.05, d.armW * 0.15, 0.007), M.skin, fx, -0.17, 0.065, wr);
        tip.rotation.x = -1.1 - rnd() * 0.3;
      }
      const th = mesh(rbox(d.armW * 0.18, 0.08, d.armW * 0.18, 0.008), M.skin, side * -d.armW * 0.48, -0.07, 0.04, wr);
      th.rotation.z = side * 0.5; th.rotation.x = -0.4;
    } else {
      mesh(rbox(d.armW * 0.95, d.foreArm * 0.32, d.armW * 0.55, 0.02), M.skin, 0, -0.05, 0.01, wr);
    }
    (L ? limbs.armL : limbs.armR).push(el);
    return sh;
  };
  arms(1); arms(-1);
  // ---- legs
  const legs = (side: 1 | -1) => {
    const L = side > 0;
    const th = joint(L ? 'thighL' : 'thighR', hips, side * d.hipW / 2 * 1.05, -0.02, 0);
    mesh(rbox(d.limbW, d.thigh, d.limbW * 1.05), M.pants, 0, -d.thigh * 0.5, 0, th);
    const kn = joint(L ? 'kneeL' : 'kneeR', th, 0, -d.thigh, 0);
    mesh(rbox(d.limbW * 0.9, d.shin, d.limbW * 0.95), M.pants, 0, -d.shin * 0.5, 0, kn);
    if (Z && (Z.tatters ?? 0) > 2) {
      // ripped trouser leg showing the shin
      mesh(rbox(d.limbW * 0.7, d.shin * 0.35, 0.02, 0.006), M.skin, 0, -d.shin * 0.62, d.limbW * 0.48, kn);
    }
    const an = joint(L ? 'ankleL' : 'ankleR', kn, 0, -d.shin + 0.04, 0);
    if (Z?.barefoot) {
      mesh(rbox(d.limbW * 0.78, 0.07, d.limbW * 1.55, 0.025), M.skin, 0, -0.01, d.limbW * 0.32, an);
      mesh(rbox(d.limbW * 0.8, 0.04, d.limbW * 0.35, 0.012), M.skin, 0, -0.03, d.limbW * 1.05, an);
    } else {
      mesh(rbox(d.limbW * 1.0, 0.09, d.limbW * 1.7, 0.03), M.shoes, 0, -0.02, d.limbW * 0.3, an);
    }
    (L ? limbs.legL : limbs.legR).push(kn);
  };
  legs(1); legs(-1);
  const joints = {} as Record<JointName, THREE.Group>;
  root.traverse((o) => { if (o instanceof THREE.Group && o.name) (joints as Record<string, THREE.Group>)[o.name] = o; });
  void opts.hunch;
  return { root, joints, dims: d, scale: 1, eyes, limbs };
}

/** Collects the joint map of a cloned rig hierarchy. */
export function rigFromClone(root: THREE.Group, dims: RigDims): Rig {
  const joints = {} as Record<JointName, THREE.Group>;
  root.traverse((o) => { if (o instanceof THREE.Group && o.name) (joints as Record<string, THREE.Group>)[o.name] = o; });
  return {
    root, joints, dims, scale: 1, eyes: [],
    limbs: { head: [joints.neck], armL: [joints.elbowL], armR: [joints.elbowR], legL: [joints.kneeL], legR: [joints.kneeR] },
  };
}

/**
 * Merges the static meshes attached to each joint into one mesh per material (fewer draw calls).
 * Meshes flagged with userData.keep stay separate.
 */
export function mergeRig(root: THREE.Object3D) {
  const groups: THREE.Group[] = [];
  root.traverse((o) => { if (o instanceof THREE.Group) groups.push(o); });
  for (const g of groups) {
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of g.children) {
      if (!(c instanceof THREE.Mesh) || c.userData.keep || Array.isArray(c.material)) continue;
      let l = byMat.get(c.material);
      if (!l) byMat.set(c.material, (l = []));
      l.push(c);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      const geos = list.map((m) => {
        m.updateMatrix();
        const geo = m.geometry.index ? m.geometry.clone() : m.geometry.clone();
        geo.applyMatrix4(m.matrix);
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
        return geo.index ? geo : geo;
      });
      const allIndexed = geos.every((q) => q.index);
      const merged = mergeGeometries(allIndexed ? geos : geos.map((q) => (q.index ? q.toNonIndexed() : q)), false);
      if (!merged) continue;
      for (const m of list) m.removeFromParent();
      const mm = new THREE.Mesh(merged, mat);
      mm.castShadow = true;
      g.add(mm);
    }
  }
}

/** Resets joint rotations to bind pose. */
export function resetPose(r: Rig) {
  for (const j of Object.values(r.joints)) j.rotation.set(0, 0, 0);
  r.joints.hips.position.y = r.dims.thigh + r.dims.shin;
  r.joints.hips.position.z = 0;
}

// ------------------------------------------------------------------ ragdoll

const P = { pelvis: 0, chest: 1, head: 2, shL: 3, elL: 4, hL: 5, shR: 6, elR: 7, hR: 8, hipL: 9, knL: 10, ftL: 11, hipR: 12, knR: 13, ftR: 14 };
const CONSTRAINTS: [number, number][] = [
  [P.pelvis, P.chest], [P.chest, P.head], [P.chest, P.shL], [P.chest, P.shR], [P.shL, P.shR], [P.shL, P.pelvis], [P.shR, P.pelvis],
  [P.shL, P.elL], [P.elL, P.hL], [P.shR, P.elR], [P.elR, P.hR],
  [P.pelvis, P.hipL], [P.pelvis, P.hipR], [P.hipL, P.hipR], [P.hipL, P.chest], [P.hipR, P.chest], [P.hipL, P.shL], [P.hipR, P.shR],
  [P.hipL, P.knL], [P.knL, P.ftL], [P.hipR, P.knR], [P.knR, P.ftR], [P.head, P.pelvis],
];

interface Seg { obj: THREE.Object3D; a: number; b: number; up: boolean; refL: number; refR: number }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const mtx = new THREE.Matrix4();

export class Ragdoll {
  pos: Float32Array;
  prev: Float32Array;
  rest: number[] = [];
  cons: [number, number][] = [];
  segs: Seg[] = [];
  group: THREE.Group;
  age = 0;
  settled = false;
  private world: World;
  private sleepT = 0;
  constructor(rig: Rig, world: World, parent: THREE.Object3D, impulse: THREE.Vector3, cut: { head?: boolean; armL?: boolean; armR?: boolean; legL?: boolean; legR?: boolean }) {
    this.world = world;
    this.group = new THREE.Group();
    parent.add(this.group);
    rig.root.updateMatrixWorld(true);
    const J = rig.joints;
    const wp = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));
    const d = rig.dims;
    const pts: THREE.Vector3[] = [];
    pts[P.pelvis] = wp(J.spine);
    pts[P.chest] = wp(J.neck);
    pts[P.head] = wp(J.neck, 0, d.neck + d.head * 0.8, 0);
    pts[P.shL] = wp(J.shoulderL); pts[P.elL] = wp(J.elbowL); pts[P.hL] = wp(J.elbowL, 0, -d.foreArm, 0);
    pts[P.shR] = wp(J.shoulderR); pts[P.elR] = wp(J.elbowR); pts[P.hR] = wp(J.elbowR, 0, -d.foreArm, 0);
    pts[P.hipL] = wp(J.thighL); pts[P.knL] = wp(J.kneeL); pts[P.ftL] = wp(J.kneeL, 0, -d.shin, 0);
    pts[P.hipR] = wp(J.thighR); pts[P.knR] = wp(J.kneeR); pts[P.ftR] = wp(J.kneeR, 0, -d.shin, 0);
    const n = pts.length + 5;
    this.pos = new Float32Array(n * 3);
    this.prev = new Float32Array(n * 3);
    let count = pts.length;
    pts.forEach((p, i) => { this.pos.set([p.x, p.y, p.z], i * 3); });
    this.cons = CONSTRAINTS.map((c) => [c[0], c[1]] as [number, number]);
    // segments: joint objects driven by point pairs
    const segs: Seg[] = [
      { obj: J.hips, a: P.pelvis, b: P.chest, up: true, refL: P.hipL, refR: P.hipR },
      { obj: J.spine, a: P.pelvis, b: P.chest, up: true, refL: P.shL, refR: P.shR },
      { obj: J.neck, a: P.chest, b: P.head, up: true, refL: P.shL, refR: P.shR },
      { obj: J.shoulderL, a: P.shL, b: P.elL, up: false, refL: P.shL, refR: P.shR },
      { obj: J.elbowL, a: P.elL, b: P.hL, up: false, refL: P.shL, refR: P.shR },
      { obj: J.shoulderR, a: P.shR, b: P.elR, up: false, refL: P.shL, refR: P.shR },
      { obj: J.elbowR, a: P.elR, b: P.hR, up: false, refL: P.shL, refR: P.shR },
      { obj: J.thighL, a: P.hipL, b: P.knL, up: false, refL: P.hipL, refR: P.hipR },
      { obj: J.kneeL, a: P.knL, b: P.ftL, up: false, refL: P.hipL, refR: P.hipR },
      { obj: J.thighR, a: P.hipR, b: P.knR, up: false, refL: P.hipL, refR: P.hipR },
      { obj: J.kneeR, a: P.knR, b: P.ftR, up: false, refL: P.hipL, refR: P.hipR },
    ];
    // dismemberment: duplicate the attachment point so the limb chain becomes independent
    const split = (attach: number, child: number, segIdx: number[]) => {
      const np = count++;
      this.pos.set([this.pos[attach * 3], this.pos[attach * 3 + 1], this.pos[attach * 3 + 2]], np * 3);
      this.cons = this.cons.filter(([a, b]) => !((a === attach && b === child) || (a === child && b === attach)));
      this.cons.push([np, child]);
      for (const si of segIdx) if (segs[si].a === attach) segs[si].a = np;
    };
    if (cut.head) { split(P.chest, P.head, [2]); this.cons = this.cons.filter(([a, b]) => !(a === P.head && b === P.pelvis)); }
    if (cut.armL) split(P.shL, P.elL, [3]);
    if (cut.armR) split(P.shR, P.elR, [5]);
    if (cut.legL) split(P.hipL, P.knL, [7]);
    if (cut.legR) split(P.hipR, P.knR, [9]);
    this.pos = this.pos.slice(0, count * 3);
    this.prev = new Float32Array(this.pos);
    for (const [a, b] of this.cons) this.rest.push(Math.hypot(this.pos[a * 3] - this.pos[b * 3], this.pos[a * 3 + 1] - this.pos[b * 3 + 1], this.pos[a * 3 + 2] - this.pos[b * 3 + 2]));
    // initial velocity: impulse (applied as prev offset)
    const dt = 1 / 60;
    for (let i = 0; i < count; i++) {
      const falloff = i === P.head || i === P.chest ? 1.2 : i >= P.hipL ? 0.5 : 0.9;
      const jitter = 0.4;
      this.prev[i * 3] -= (impulse.x * falloff + (Math.random() - 0.5) * jitter) * dt;
      this.prev[i * 3 + 1] -= (impulse.y * falloff + Math.random() * jitter) * dt;
      this.prev[i * 3 + 2] -= (impulse.z * falloff + (Math.random() - 0.5) * jitter) * dt;
    }
    for (const s of segs) {
      this.group.attach(s.obj);
      this.segs.push(s);
    }
    // keep remaining root children (none) and drop the rig root
    rig.root.removeFromParent();
  }

  update(dt: number) {
    this.age += dt;
    if (this.settled) return;
    const h = Math.min(dt, 1 / 30);
    const n = this.pos.length / 3;
    const g = -20 * h * h;
    let motion = 0;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const x = this.pos[k], y = this.pos[k + 1], z = this.pos[k + 2];
      let vx = (x - this.prev[k]) * 0.985, vy = (y - this.prev[k + 1]) * 0.985, vz = (z - this.prev[k + 2]) * 0.985;
      this.prev[k] = x; this.prev[k + 1] = y; this.prev[k + 2] = z;
      this.pos[k] = x + vx; this.pos[k + 1] = y + vy + g; this.pos[k + 2] = z + vz;
      motion += Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
    }
    for (let it = 0; it < 6; it++) {
      for (let c = 0; c < this.cons.length; c++) {
        const [a, b] = this.cons[c];
        const ka = a * 3, kb = b * 3;
        const dx = this.pos[kb] - this.pos[ka], dy = this.pos[kb + 1] - this.pos[ka + 1], dz = this.pos[kb + 2] - this.pos[ka + 2];
        const dist = Math.hypot(dx, dy, dz) || 1e-6;
        const diff = ((dist - this.rest[c]) / dist) * 0.5;
        this.pos[ka] += dx * diff; this.pos[ka + 1] += dy * diff; this.pos[ka + 2] += dz * diff;
        this.pos[kb] -= dx * diff; this.pos[kb + 1] -= dy * diff; this.pos[kb + 2] -= dz * diff;
      }
      // collisions
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const body = { x: this.pos[k], y: this.pos[k + 1], z: this.pos[k + 2] };
        const fl = this.world.floorAt(body.x, body.z) + 0.07;
        if (body.y < fl) {
          body.y = fl;
          // friction
          this.prev[k] += (body.x - this.prev[k]) * 0.35;
          this.prev[k + 2] += (body.z - this.prev[k + 2]) * 0.35;
        }
        if (it === 5) this.world.collide(body, 0.1, 0.2, 0.2);
        this.pos[k] = body.x; this.pos[k + 1] = body.y; this.pos[k + 2] = body.z;
      }
    }
    if (motion < 0.004 * n && this.age > 0.6) {
      this.sleepT += dt;
      if (this.sleepT > 0.6) this.settled = true;
    } else this.sleepT = 0;
    this.apply();
  }

  private pt(i: number, out: THREE.Vector3) {
    return out.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
  }

  apply() {
    for (const s of this.segs) {
      const a = this.pt(s.a, v1), b = this.pt(s.b, v2);
      const yAxis = v3.subVectors(b, a).normalize();
      if (!s.up) yAxis.negate();
      const l = this.pt(s.refL, new THREE.Vector3()), r = this.pt(s.refR, new THREE.Vector3());
      const xAxis = l.sub(r);
      xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis));
      if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0).addScaledVector(yAxis, -yAxis.x);
      xAxis.normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      mtx.makeBasis(xAxis, yAxis, zAxis);
      s.obj.quaternion.setFromRotationMatrix(mtx);
      s.obj.position.copy(this.pt(s.a, v1));
      s.obj.scale.setScalar(s.obj.scale.x);
    }
  }

  dispose() {
    this.group.removeFromParent();
  }
}
