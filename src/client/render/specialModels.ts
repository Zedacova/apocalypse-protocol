import * as THREE from 'three';
import type { BodyDims } from '../../shared/body';
import { EnemyType } from '../../shared/enemies';
import { Facets, hash3, noise3, type PaintFn } from './lowpoly';
import { joint, type Rig } from './rig';
import { buildZombie, type ZombieSpec } from './zombieModel';

/**
 * The seven special infected (and the Hospedeiro's parasites): faceted low-poly bodies with their own anatomy.
 *
 * Each one is built on the shared humanoid skeleton (same joints, so the server hitboxes, the gore, the severed
 * limbs and the ragdoll all keep working) with its own proportions (shared/body.ts ENEMY_DIMS) and its own
 * deformities. Parts that move on their own (the Inchado's belly, the Gritador's throat sac, the parasites under
 * the Hospedeiro's skin) hang from extra named joints the animation drives.
 */

type Mats = { body: THREE.Material; eyes: THREE.Material };

/** Extra animated pieces of a special body: named joints under the skeleton (found again on every clone by name). */
export const EXTRA = { belly: 'xBelly', throat: 'xThroat', bulge: 'xBulge', tendon: 'xTendon' } as const;
export const HOST_BULGES = 7;

/** Skin with veins and blotches: noise picks the darker patches (deterministic per seed). */
function veinySkin(base: number, vein: number, seed: number, amount = 0.2): PaintFn {
  return ((x: number, y: number, z: number) => {
    const n = noise3(x * 11, y * 11, z * 11, seed);
    if (n > 1 - amount * 0.5) return { color: vein, tone: 0.5, vary: 0.08 };
    if (n > 1 - amount) return { color: base, tone: 1, dark: 0.8 };
    return { color: base, tone: 1, vary: 0.05, dark: 0.92 + hash3(x * 7, y * 7, z * 7, seed) * 0.14 };
  }) as PaintFn;
}

/** Facets hung from a new named joint of the skeleton (meshed right away with the body material). */
function extraPart(rnd: () => number, parent: THREE.Object3D, name: string, x: number, y: number, z: number, mats: Mats, draw: (f: Facets) => void) {
  const g = joint(name, parent, x, y, z);
  const f = new Facets(rnd);
  draw(f);
  f.mesh(g, mats.body);
  return g;
}

/** More glowing eyes (on the neck joint, where buildZombie puts the first pair). */
function extraEyes(rnd: () => number, rig: Rig, mats: Mats, spots: [number, number, number, number][]) {
  const f = new Facets(rnd);
  for (const [x, y, z, r] of spots) f.plate(x, y, z, r, r * 0.8, r * 0.4, 5);
  const m = f.mesh(rig.joints.neck, mats.eyes, false);
  if (m) { m.userData.eyes = true; rig.eyes.push(m); }
}

export function buildSpecial(type: EnemyType, z: ZombieSpec, d: BodyDims, mats: Mats): Rig {
  const rnd = z.rnd;
  const W = d.torsoW, D = d.torsoD, T = d.torso, H = d.head, HW = d.headW, aw = d.armW;
  const hy = d.neck + H * 0.45; // head centre on the neck joint
  switch (type) {
    // ======================================================================= Inchado
    case EnemyType.Bloater: {
      Object.assign(z, { skin: 0xa4ad6c, shirt: 0x8d8670, sleeves: 0, legs: 'pants', pants: 0x3b3a33, shoes: 0x1d1c1b, hair: 0, gape: 1.15, ribs: false, gut: false, deform: 0.55, blood: 0.7, tatters: 4, tornCheek: rnd() < 0.5 });
      return buildZombie(d, z, mats, ({ F, P }, rig) => {
        const veins = veinySkin(z.skin, 0x5b3b58, z.seed + 11, 0.26);
        // the belly: a taut, veined, blistered sack bulging out of the torn shirt (its own joint: it heaves and swells)
        extraPart(rnd, rig.joints.spine, EXTRA.belly, 0, T * 0.3, D * 0.16, mats, (f) => {
          f.paint = veins;
          f.blob(0, 0, D * 0.16, W * 0.6, T * 0.52, D * 0.62, 1, 0.1);
          f.blob(W * 0.12, -T * 0.22, D * 0.42, W * 0.36, T * 0.24, D * 0.34, 0, 0.14); // sagging lower lobe
          // split navel and stretch tears oozing
          f.paint = P.flesh;
          f.at(0, -T * 0.04, D * 0.76, 0, 0, 0.3).plate(0, 0, 0, W * 0.08, T * 0.05, D * 0.03, 5).pop();
          for (let k = 0; k < 3; k++) f.at(W * (0.3 - k * 0.24), T * (0.18 - k * 0.12), D * (0.6 + rnd() * 0.08), 0, (k - 1) * 0.5, 0.9).plate(0, 0, 0, W * 0.06, T * 0.016, D * 0.02, 4).pop();
          // pustules
          f.paint = { color: 0xc9be63, tone: 0.4, vary: 0.12 };
          for (let k = 0; k < 7; k++) {
            const a = rnd() * Math.PI * 1.6 - 0.8, h = (rnd() - 0.5) * T * 0.6;
            f.blob(Math.sin(a) * W * 0.58, h, D * 0.16 + Math.cos(a) * D * 0.6, W * 0.05, W * 0.05, W * 0.04, 0, 0.25);
          }
        });
        // fat rolls at the neck burying the chin, boils on the back and shoulders
        F.neck.paint = veins;
        F.neck.blob(0, -d.neck * 0.1, 0, aw * 1.25, d.neck * 1.3, aw * 1.3, 0, 0.15);
        F.spine.paint = veins;
        F.spine.blob(0, T * 0.72, -D * 0.32, W * 0.46, T * 0.24, D * 0.34, 0, 0.14);
        F.spine.paint = { color: 0xb8a857, tone: 0.4, vary: 0.1 };
        for (let k = 0; k < 6; k++) F.spine.blob((rnd() - 0.5) * W * 0.7, T * (0.5 + rnd() * 0.4), -D * 0.55, W * 0.05, W * 0.05, W * 0.04, 0, 0.25);
        // pudgy upper arms, distended jowls
        for (const j of ['shoulderL', 'shoulderR'] as const) { F[j].paint = veins; F[j].blob(0, -d.upperArm * 0.45, 0, aw * 0.9, d.upperArm * 0.45, aw * 0.9, 0, 0.12); }
        F.jaw.paint = veins;
        F.jaw.blob(0, -H * 0.16, HW * 0.08, HW * 0.42, H * 0.14, HW * 0.36, 0, 0.15);
        // bile running down from the mouth
        F.jaw.paint = { color: 0x6f7a2a, tone: 0.3, vary: 0.1 };
        F.jaw.shard([0, -H * 0.12, HW * 0.36], [HW * 0.04, -H * 0.42, HW * 0.38], HW * 0.05, 3);
      });
    }

    // ======================================================================= Gritador
    case EnemyType.Screamer: {
      Object.assign(z, { skin: 0xb3bfb0, shirt: 0x9db7ad, sleeves: 0, skirt: { color: 0x9db7ad, len: 0.34 }, legs: 'shorts', pants: 0x9db7ad, shoes: null, hair: 2, ribs: true, gut: false, gape: 1.95, deform: 0.35, tornCheek: true, blood: 0.6, tatters: 4 });
      return buildZombie(d, z, mats, ({ F, P }, rig) => {
        // swollen, ribbed throat sac under the jaw (its own joint: it fills before the scream)
        extraPart(rnd, rig.joints.neck, EXTRA.throat, 0, d.neck * 0.55, aw * 0.42, mats, (f) => {
          f.paint = veinySkin(0xc79a93, 0x6a2a35, z.seed + 3, 0.35);
          f.blob(0, 0, aw * 0.3, aw * 0.9, d.neck * 0.42, aw * 0.75, 1, 0.1);
          f.paint = P.skinDark(0.8);
          for (let k = 0; k < 3; k++) f.at(0, (k - 1) * d.neck * 0.22, aw * 0.95, 0, 0, 0).blob(0, 0, 0, aw * 0.8, d.neck * 0.04, aw * 0.12, 0, 0.1).pop();
        });
        // tendons straining along the stretched neck
        F.neck.paint = P.skinDark(0.86);
        for (const s of [1, -1]) F.neck.shard([s * aw * 0.4, -d.neck * 0.3, -aw * 0.1], [s * aw * 0.25, d.neck * 0.95, aw * 0.15], aw * 0.14, 3);
        // the skull bulges at the back, the cheeks are torn open to the hinge of the jaw
        F.neck.paint = P.skinDark(0.95);
        F.neck.blob(0, hy + H * 0.2, -HW * 0.3, HW * 0.44, H * 0.38, HW * 0.38, 0, 0.12);
        F.neck.paint = P.flesh;
        for (const s of [1, -1]) F.neck.at(s * HW * 0.36, hy - H * 0.3, HW * 0.18, 0, s * 1.0, 0).plate(0, 0, 0, HW * 0.14, H * 0.1, HW * 0.03, 6).pop();
        // the huge lower jaw: a second row of long teeth, ragged lip flaps hanging off it
        const g = z.gape;
        F.jaw.paint = P.skinDark(0.9);
        F.jaw.loft([{ y: -H * 0.1 * g, rx: HW * 0.36, rz: HW * 0.36, z: HW * 0.05 }, { y: -H * 0.3 * g, rx: HW * 0.24, rz: HW * 0.3, z: HW * 0.1 }], 6, 0.12, { capPoint: 0.3 });
        F.jaw.paint = P.teeth;
        for (let i = 0; i < 6; i++) {
          const t = i / 5 - 0.5, x = t * HW * 0.4, zz = HW * 0.3 * (1 - t * t);
          F.jaw.shard([x, -H * 0.06 * g, zz], [x * 1.1, H * 0.12, zz + HW * 0.04], HW * 0.03, 3, rnd() * 3);
        }
        F.jaw.paint = P.mouth;
        for (const s of [1, -1]) F.jaw.shard([s * HW * 0.3, -H * 0.05, HW * 0.2], [s * HW * 0.34, -H * 0.4 * g, HW * 0.24], HW * 0.05, 3);
        // stringy hair, thin bloodied fingers
        F.neck.paint = { color: 0x23201c, tone: 0.2, vary: 0.15 };
        for (let k = 0; k < 5; k++) { const x = (rnd() - 0.5) * HW * 0.7; F.neck.shard([x, hy + H * 0.4, -HW * 0.25], [x * 1.4, hy - H * 0.3, -HW * 0.55], HW * 0.04, 3); }
      });
    }

    // ======================================================================= Aberração
    case EnemyType.Aberration: {
      Object.assign(z, { skin: 0x7e8c87, shirt: null, ribs: true, gut: false, legs: 'torn', pants: 0x2b2924, shoes: null, hair: 0, gape: 1.35, deform: 0.7, blood: 0.6, tatters: 2 });
      return buildZombie(d, z, mats, ({ F, P }) => {
        // hunched back: shoulder blades and vertebrae tear through the skin
        F.spine.paint = P.horn;
        for (let k = 0; k < 6; k++) F.spine.shard([0, T * (0.25 + k * 0.13), -D * 0.5], [0, T * (0.3 + k * 0.13), -D * 0.5 - 0.14], 0.035, 4);
        F.spine.paint = P.bone;
        for (const s of [1, -1]) F.spine.shard([s * W * 0.3, T * 0.7, -D * 0.42], [s * W * 0.5, T * 0.98, -D * 0.75], 0.06, 4);
        // overgrown shoulders feeding the arms
        for (const j of ['shoulderL', 'shoulderR'] as const) {
          F[j].paint = veinySkin(z.skin, 0x3c2a33, z.seed + 7, 0.3);
          F[j].blob(0, -d.upperArm * 0.22, 0, aw * 1.05, d.upperArm * 0.3, aw * 1.0, 0, 0.14);
          F[j].paint = P.flesh;
          F[j].shard([0, -d.upperArm * 0.35, aw * 0.5], [0, -d.upperArm * 0.92, aw * 0.42], aw * 0.22, 3); // raw muscle seam
        }
        // the forearms: bone spurs at the elbow, exposed tendons, the hands (oversized by the dims) end in hooks
        for (const j of ['elbowL', 'elbowR'] as const) {
          F[j].paint = P.bone;
          F[j].shard([0, -0.02, -aw * 0.3], [0, 0.16, -aw * 0.8], aw * 0.3, 4);
          F[j].paint = P.flesh;
          for (let k = 0; k < 2; k++) F[j].shard([(k - 0.5) * aw * 0.4, -d.foreArm * 0.15, aw * 0.38], [(k - 0.5) * aw * 0.3, -d.foreArm * 0.85, aw * 0.3], aw * 0.12, 3);
        }
        for (const j of ['wristL', 'wristR'] as const) {
          F[j].paint = P.horn;
          for (let k = 0; k < 3; k++) F[j].shard([(k - 1) * 0.06, -d.hand! * 0.9, 0.02], [(k - 1) * 0.075, -d.hand! * 1.45, -0.08], 0.022, 3);
        }
        // eyeless brow sealed over by a scar, lipless snout
        F.neck.paint = P.skinDark(0.8);
        F.neck.blob(0, hy + H * 0.02, HW * 0.42, HW * 0.42, H * 0.08, HW * 0.12, 0, 0.15);
      });
    }

    // ======================================================================= Espectro
    case EnemyType.Spectre: {
      Object.assign(z, { skin: 0x262a2c, shirt: 0x15171a, sleeves: 2, legs: 'torn', pants: 0x111316, shoes: null, hair: 2, ribs: true, gut: false, gape: 1.25, deform: 0.3, blood: 0.15, tatters: 7, tornCheek: false });
      return buildZombie(d, z, mats, ({ F, P }) => {
        const rag = { color: 0x121416, tone: 0.2, vary: 0.12 };
        // shredded shroud hanging from the shoulders and arms (low contrast, soaks up light)
        F.spine.paint = rag;
        for (let k = 0; k < 7; k++) {
          const a = (k / 6 - 0.5) * 2.6;
          F.spine.shard([Math.sin(a) * W * 0.5, T * 0.95, Math.cos(a) * -D * 0.55], [Math.sin(a) * W * 0.62, -T * (0.3 + rnd() * 0.5), Math.cos(a) * -D * 0.8], 0.05, 3, rnd() * 3);
        }
        for (const j of ['elbowL', 'elbowR'] as const) {
          F[j].paint = rag;
          for (let k = 0; k < 2; k++) F[j].shard([0, -d.foreArm * (0.2 + k * 0.3), -aw * 0.4], [0, -d.foreArm * (0.7 + k * 0.4), -aw * 1.6], 0.03, 3);
        }
        // long dark hair over the face, hollow cheeks, gaunt spine
        F.neck.paint = { color: 0x0c0d0f, tone: 0.1, vary: 0.1 };
        for (let k = 0; k < 9; k++) { const x = (rnd() - 0.5) * HW * 0.8; F.neck.shard([x, hy + H * 0.45, (rnd() - 0.2) * HW * 0.4], [x * 1.2, hy - H * (0.4 + rnd() * 0.5), HW * (0.3 + rnd() * 0.25)], HW * 0.05, 3); }
        F.spine.paint = P.skinDark(1.1);
        for (let k = 0; k < 7; k++) F.spine.blob(0, T * (0.12 + k * 0.13), -D * 0.46, W * 0.06, T * 0.03, D * 0.08, 0, 0.1);
        // needle fingers
        for (const j of ['wristL', 'wristR'] as const) {
          F[j].paint = { color: 0x0d0e10, tone: 0.1, vary: 0.05 };
          for (let k = 0; k < 4; k++) F[j].shard([(k - 1.5) * 0.03, -d.hand! * 0.9, 0], [(k - 1.5) * 0.035, -d.hand! * 1.55, -0.06], 0.012, 3);
        }
      });
    }

    // ======================================================================= Hospedeiro
    case EnemyType.Host: {
      Object.assign(z, { skin: 0xb5ad86, shirt: 0x56656e, sleeves: 1, legs: 'pants', pants: 0x373936, shoes: 0x2a2e33, hair: 1, ribs: false, gut: false, gape: 1.2, deform: 0.75, blood: 0.75, tatters: 3 });
      return buildZombie(d, z, mats, ({ F, P }, rig) => {
        const sick = veinySkin(z.skin, 0x6b2f52, z.seed + 5, 0.32);
        // a swollen hump bursting out of the back of the shirt, the belly hard and lumpy
        F.spine.paint = sick;
        F.spine.blob(0, T * 0.62, -D * 0.38, W * 0.52, T * 0.32, D * 0.5, 1, 0.12);
        F.spine.blob(W * 0.05, T * 0.25, D * 0.3, W * 0.42, T * 0.22, D * 0.34, 0, 0.14);
        // purple veins crawl up the neck into the face
        F.neck.paint = { color: 0x6b2f52, tone: 0.4, vary: 0.1 };
        for (const s of [1, -1]) {
          F.neck.shard([s * aw * 0.35, -d.neck * 0.3, aw * 0.25], [s * HW * 0.3, hy - H * 0.1, HW * 0.42], aw * 0.06, 3);
          F.neck.shard([s * aw * 0.4, -d.neck * 0.2, -aw * 0.1], [s * HW * 0.4, hy + H * 0.3, -HW * 0.1], aw * 0.05, 3);
        }
        // thin feelers poking out of the mouth
        F.jaw.paint = { color: 0x8e3340, tone: 0.4, vary: 0.1 };
        for (let k = 0; k < 3; k++) F.jaw.shard([(k - 1) * HW * 0.08, -H * 0.02, HW * 0.2], [(k - 1) * HW * 0.2, -H * (0.2 + rnd() * 0.15), HW * (0.55 + rnd() * 0.2)], HW * 0.025, 3);
        // the parasites under the skin: domes that crawl and pulse (one joint each)
        const spots: [THREE.Object3D, number, number, number, number][] = [
          [rig.joints.spine, -W * 0.3, T * 0.72, -D * 0.7, 1.1], [rig.joints.spine, W * 0.25, T * 0.55, -D * 0.76, 1.0],
          [rig.joints.spine, 0, T * 0.4, -D * 0.68, 0.9], [rig.joints.spine, W * 0.2, T * 0.22, D * 0.55, 0.9],
          [rig.joints.spine, -W * 0.26, T * 0.38, D * 0.5, 0.8], [rig.joints.shoulderL, aw * 0.4, -d.upperArm * 0.45, aw * 0.3, 0.6],
          [rig.joints.neck, -aw * 0.6, d.neck * 0.3, aw * 0.4, 0.5],
        ];
        spots.slice(0, HOST_BULGES).forEach(([parent, x, y, zz, s], i) => {
          extraPart(rnd, parent, EXTRA.bulge + i, x, y, zz, mats, (f) => {
            const r = W * 0.13 * s;
            f.paint = sick;
            f.blob(0, 0, 0, r, r * 0.85, r * 0.6, 0, 0.18);
            f.paint = { color: 0x40172e, tone: 0.3, vary: 0.1 };
            f.at(0, 0, r * 0.5, 0, 0, 0).plate(0, 0, 0, r * 0.35, r * 0.3, r * 0.15, 5).pop(); // the dark shape showing through
          });
        });
      });
    }

    // ======================================================================= Aracnídeo
    case EnemyType.Arachnid: {
      Object.assign(z, { skin: 0x8f9c86, shirt: null, ribs: true, gut: false, legs: 'torn', pants: 0x2a2b28, shoes: null, hair: 0, gape: 1.4, deform: 0.65, blood: 0.55, tatters: 2 });
      return buildZombie(d, z, mats, ({ F, P }, rig) => {
        // a row of bone hooks along the back (on top when it crawls), spurs on every joint like a spider's legs
        F.spine.paint = P.horn;
        for (let k = 0; k < 7; k++) F.spine.shard([0, T * (0.12 + k * 0.13), -D * 0.45], [0, T * (0.18 + k * 0.13), -D * 0.45 - 0.13], 0.03, 4);
        for (const j of ['kneeL', 'kneeR'] as const) { F[j].paint = P.bone; F[j].shard([0, 0.02, d.limbW * 0.3], [0, 0.2, d.limbW * 0.9], d.limbW * 0.25, 4); }
        for (const j of ['elbowL', 'elbowR'] as const) { F[j].paint = P.bone; F[j].shard([0, 0.0, -aw * 0.3], [0, 0.18, -aw * 1.2], aw * 0.3, 4); }
        // long hooked toes on the bare feet (it grips walls with them)
        for (const j of ['ankleL', 'ankleR'] as const) {
          F[j].paint = P.horn;
          for (let k = 0; k < 3; k++) F[j].shard([(k - 1) * d.limbW * 0.25, -0.03, d.limbW * 1.3], [(k - 1) * d.limbW * 0.35, -0.08, d.limbW * 2.4], d.limbW * 0.09, 3);
        }
        // split lower jaw (mandible halves)
        F.jaw.paint = P.horn;
        for (const s of [1, -1]) F.jaw.shard([s * HW * 0.2, -H * 0.1, HW * 0.3], [s * HW * 0.35, -H * 0.2, HW * 0.62], HW * 0.05, 3);
        // a cluster of extra eyes on the forehead
        extraEyes(rnd, rig, mats, [[HW * 0.1, hy + H * 0.17, HW * 0.47, HW * 0.04], [-HW * 0.12, hy + H * 0.2, HW * 0.45, HW * 0.035], [0, hy + H * 0.3, HW * 0.42, HW * 0.03], [HW * 0.25, hy + H * 0.08, HW * 0.44, HW * 0.03]]);
      });
    }

    // ======================================================================= Desmembrado
    case EnemyType.Dismembered: {
      Object.assign(z, { skin: 0xa0a593, shirt: null, ribs: true, gut: true, legs: 'torn', pants: 0x34322b, shoes: null, hair: 1, gape: 1.5, deform: 0.85, blood: 1, tatters: 3, tornCheek: true });
      return buildZombie(d, z, mats, ({ F, P }) => {
        // the spine and shoulder blades stick out of a flayed back
        F.spine.paint = P.flesh;
        F.spine.at(0, T * 0.55, -D * 0.46, 0, 0, 0).plate(0, 0, 0, W * 0.2, T * 0.38, D * 0.05, 7).pop();
        F.spine.paint = P.bone;
        for (let k = 0; k < 8; k++) F.spine.blob(0, T * (0.1 + k * 0.11), -D * 0.55, W * 0.07, T * 0.04, D * 0.1, 0, 0.12);
        for (const s of [1, -1]) F.spine.shard([s * W * 0.28, T * 0.62, -D * 0.5], [s * W * 0.42, T * 0.92, -D * 0.82], 0.05, 4);
        // broken bones through the elbows (the arms bend the wrong way), knuckles worn to the bone
        for (const j of ['elbowL', 'elbowR'] as const) {
          F[j].paint = P.blood;
          F[j].blob(0, 0, aw * 0.2, aw * 0.6, aw * 0.5, aw * 0.5, 0, 0.2);
          F[j].paint = P.bone;
          F[j].shard([0, -0.02, aw * 0.3], [0, 0.12, aw * 1.4], aw * 0.3, 4);
          F[j].shard([aw * 0.2, -0.05, aw * 0.2], [aw * 0.5, 0.05, aw * 1.0], aw * 0.18, 3);
        }
        for (const j of ['wristL', 'wristR'] as const) { F[j].paint = P.bone; F[j].blob(0, -d.hand! * 0.4, aw * 0.15, aw * 0.7, aw * 0.3, aw * 0.3, 0, 0.2); }
        // withered legs (thin dims) wrapped in rags, entrails trailing behind
        F.hips.paint = P.flesh;
        for (let k = 0; k < 4; k++) F.hips.shard([(k - 1.5) * W * 0.1, -0.08, D * 0.3], [(k - 1.5) * W * 0.18, -0.25 - rnd() * 0.25, -D * (0.6 + rnd() * 0.8)], 0.035, 4, rnd() * 3);
        // the jaw hangs by one hinge
        F.jaw.paint = P.flesh;
        F.jaw.at(HW * 0.3, -H * 0.05, HW * 0.1, 0, 0, 0).blob(0, 0, 0, HW * 0.1, H * 0.12, HW * 0.1, 0, 0.2).pop();
      });
    }

    // ======================================================================= Parasita
    case EnemyType.Parasite:
    default: {
      Object.assign(z, { skin: 0xa1525a, shirt: null, ribs: false, gut: false, legs: 'shorts', pants: 0x7b343c, shoes: null, hair: 0, gape: 1.7, deform: 0.9, blood: 0.9, tatters: 0, tornCheek: false });
      return buildZombie(d, z, mats, ({ F, P }) => {
        // segmented carapace along the back, spiny tail, extra legs down the flanks
        const shell = { color: 0x4a2228, tone: 0.3, vary: 0.12 };
        F.spine.paint = shell;
        for (let k = 0; k < 4; k++) F.spine.at(0, T * (0.15 + k * 0.24), -D * 0.35, 0, 0, 0).blob(0, 0, 0, W * 0.56, T * 0.13, D * 0.36, 0, 0.12).pop();
        F.spine.paint = P.horn;
        for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
          const y = T * (0.25 + k * 0.25);
          F.spine.shard([s * W * 0.45, y, 0], [s * W * 1.6, y - T * 0.1, D * 0.8], 0.014, 3);
        }
        F.hips.paint = shell;
        F.hips.shard([0, 0, -D * 0.2], [0, -0.05, -D * 2.6], 0.035, 4);
        // mandibles
        F.jaw.paint = P.horn;
        for (const s of [1, -1]) F.jaw.shard([s * HW * 0.25, -H * 0.05, HW * 0.3], [s * HW * 0.1, -H * 0.15, HW * 0.85], HW * 0.07, 3);
      });
    }
  }
}

/** Eye glow (RGB, above 1 for bloom) per creature. */
export const SPECIAL_EYES: Record<number, [number, number, number]> = {
  [EnemyType.Bloater]: [2.6, 2.6, 0.4],
  [EnemyType.Screamer]: [3.2, 0.9, 0.9],
  [EnemyType.Aberration]: [3.3, 0.5, 0.2],
  [EnemyType.Spectre]: [0.55, 0.62, 0.7], // barely there: it hides in the dark
  [EnemyType.Host]: [2.4, 0.5, 2.6],
  [EnemyType.Arachnid]: [3.4, 0.25, 0.15],
  [EnemyType.Dismembered]: [3.0, 1.6, 0.25],
  [EnemyType.Parasite]: [3.0, 2.6, 0.3],
};

