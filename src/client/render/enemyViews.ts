import * as THREE from 'three';
import type { GfxProfile } from './gfx';
import { BARRICADE, aggression } from '../../shared/balance';
import { Build, PART_COUNT, Part, bodyBuild, enemyDims, SEVER_MASK, bit, legsLost, woundLevel } from '../../shared/body';
import { ENEMY_DEFS, EnemyType } from '../../shared/enemies';
import { zombieDance } from '../../shared/dances';
import type { MapData } from '../../shared/mapgen';
import {
  EF_ACID, EF_ACID_SHIFT, EF_BURN, EF_GAS, EF_STUN, EF_CRAWLING, EF_LIMP, EF_MARKED, EF_PAINT, EF_PAINT_SHIFT, EF_SHOCK, PAINT_COLORS, EF_PHASE2, EF_PHASE3, EF_RUNNER, ES_ATTACK, ES_CHARGE, ES_FALL, ES_LEAP, ES_RETREAT, ES_ROAR, ES_SLAM, ES_SPAWN, ES_STAGGER,
  ES_THROW, ES_VENT, FALL_CRAWL, ES_BREACH, ES_TEAR, ES_CLIMB, ES_SPECIAL, ES_WIND,
} from '../../shared/protocol';
import { Rng } from '../../shared/rng';
import type { World } from '../../shared/world';
import type { Effects } from './effects';
import { BoneDecals, GoreMeshes, LimbPieces, W_GASH, W_HOLE, W_SOAK, W_WOUND, projectWound } from './gore';
import type { Materials } from './materials';
import { Ragdoll, joint, partLayout, resetPose, rigFromClone, type JointName, type PartLayout, type Rig, type RigDims } from './rig';
import { CreatureCoats } from './coats';

/** statuses of the experimental line that have particles of their own */
const STATUS_MASK = EF_BURN | EF_ACID | (2 << EF_ACID_SHIFT) | EF_GAS | EF_STUN;
import { MarkOutlines } from './outline';
import { danceClip, poseDance } from './dance';
import { buildZombie, type ZombieSpec } from './zombieModel';
import { EXTRA, HOST_BULGES, SPECIAL_EYES, buildSpecial } from './specialModels';
import { isLowType, isSpecialType, newSpecialState, specialAction, specialBase, specialStride, type SpecialState } from './specialAnim';

/** sickly greens, teals and pale cyans (low-poly palette) */
const SKINS = [0x8fbf7a, 0x6fae9c, 0x9cc9bf, 0xa9c17d, 0x93a88e, 0x5d9a8e, 0xb3cfc3, 0x7fa86c];
const SHIRTS = [0xc9cbc4, 0xa7aaa6, 0xb3a88e, 0x7d8fa3, 0x7c8060, 0x8e4f48, 0x4f5458, 0x9aa39a];
const PANTS = [0x2f3550, 0x3c4048, 0x5a4a3a, 0x232427, 0x4a5d7a];
const OUTFITS = ['tee', 'coat', 'tank', 'jumpsuit', 'shirtless', 'gown', 'office', 'tee'] as const;
/** templates of the common infected: every (build, outfit) pair */
const COMMON_TEMPLATES = 40;

const JOINTS: JointName[] = ['hips', 'spine', 'neck', 'jaw', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'];

interface View {
  id: number;
  type: EnemyType;
  rig: Rig;
  root: THREE.Group;
  shadow: THREE.Mesh;
  layout: PartLayout[];
  phase: number;
  speed: number;
  lastX: number; lastY: number; lastZ: number;
  state: number;
  stateT: number;
  flags: number;
  variant: number;
  seen: boolean;
  spawnKind: string;
  spawnNx: number; spawnNz: number;
  cores: THREE.Mesh[];
  hpFrac: number;
  growl: number;
  // injuries
  severed: number;
  wounds: number;
  chunks: number; // parts showing exposed flesh geometry
  craters: number; // parts with a torn crater
  bleeders: THREE.Object3D[];
  spurts: { obj: THREE.Object3D; t: number }[];
  drip: number;
  // reactions
  flinch: number; flinchSide: number; flinchHead: number; flinchHeadSide: number;
  armFlinchL: number; armFlinchR: number; legFlinch: number; legSide: number;
  lastPart: number;
  sinceFall: number;
  /** resting jaw opening of this body */
  jawOpen: number;
  /** body meshes (shadow casting is dropped at a distance) */
  meshes: THREE.Mesh[];
  detailOn: boolean;
  // pose blending
  prev: Float32Array;
  posed: boolean;
  animAcc: number;
  /** animation memory of the special infected */
  sp: SpecialState;
}

/** The Aberração's arm stretched out to a survivor (or to where it missed). */
interface Lash { id: number; mesh: THREE.Mesh; x: number; z: number; p: number; t: number }

export class EnemyViews {
  readonly group = new THREE.Group();
  private views = new Map<number, View>();
  private ragdolls: { r: Ragdoll; id: number }[] = [];
  private templates = new Map<string, { root: THREE.Group; dims: RigDims }>();
  private eyeMats: Record<number, THREE.MeshBasicMaterial>;
  private shadowGeo: THREE.PlaneGeometry;
  private lashGeo: THREE.BufferGeometry;
  private lashMat: THREE.Material;
  private lashes: Lash[] = [];
  /** dead Inchados swelling up before they burst */
  private swelling: { id: number; v: View; t: number }[] = [];
  private shadowMat: THREE.MeshBasicMaterial;
  readonly decals: BoneDecals;
  readonly pieces: LimbPieces;
  private gore: GoreMeshes;
  /** outlines of the last zombies of the round */
  readonly marks = new MarkOutlines();
  /** paint and stun-gun shells of the scrap line */
  readonly coats = new CreatureCoats();
  /** particles of the experimental line's statuses (burning, corroding, choking, stunned): Game hooks LabFx in */
  statusFx: ((flags: number, pos: THREE.Vector3, height: number, dt: number) => void) | null = null;
  private coatTime = 0;
  private splatBudget = 0;
  onGrowl: ((v: { id: number; type: number; x: number; y: number; z: number }) => void) | null = null;
  /** a special infected changed state (its tells are heard: inhale, creak, hiss...) */
  onState: ((v: { id: number; type: number; state: number; prev: number; x: number; y: number; z: number }) => void) | null = null;

  /** level of detail from the graphics profile: animation rates by distance, bleeding range, corpses kept */
  private lod = { near: 30, mid: 60, midHz: 30, farHz: 0, bleed: 40, ragdolls: 14, ragdollLife: 14 };
  setProfile(P: GfxProfile) {
    this.lod = { near: P.animNear, mid: P.animMid, midHz: P.animMidHz, farHz: P.animFarHz, bleed: Math.min(40, P.animMid), ragdolls: P.ragdolls, ragdollLife: P.ragdollLife };
  }

  constructor(private M: Materials, private world: World, private fx: Effects, private map: MapData) {
    this.eyeMats = {
      [EnemyType.Common]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.85, 0.25), toneMapped: false }),
      [EnemyType.Brute]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.5, 0.25), toneMapped: false }),
      [EnemyType.Leaper]: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 3, 0.6), toneMapped: false }),
      [EnemyType.Crawler]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.2), toneMapped: false }),
      [EnemyType.Hunter]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.25, 0.15), toneMapped: false }),
      [EnemyType.Boss]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.6, 0.3), toneMapped: false }),
    };
    for (const [t, c] of Object.entries(SPECIAL_EYES)) this.eyeMats[+t] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false });
    this.lashGeo = new THREE.CylinderGeometry(0.035, 0.07, 1, 6, 4, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    {
      // knotted, wet sinew: a lumpy tube
      const pa = this.lashGeo.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const k = 1 + Math.sin(pa.getZ(i) * 31) * 0.25;
        pa.setX(i, pa.getX(i) * k); pa.setY(i, pa.getY(i) * k);
      }
      this.lashGeo.computeVertexNormals();
    }
    this.lashMat = new THREE.MeshStandardMaterial({ color: 0x7a4a44, roughness: 0.45, metalness: 0, flatShading: true });
    this.shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: M.sprites.glow, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.NormalBlending });
    this.shadowMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D( map, vMapUv ); diffuseColor = vec4(0.0, 0.0, 0.0, sampledDiffuseColor.r * opacity);');
    };
    this.decals = new BoneDecals(M.wounds);
    this.pieces = new LimbPieces(world, fx, this.decals);
    this.gore = new GoreMeshes(M);
    this.group.add(this.decals.mesh, this.pieces.group, this.marks.group, this.coats.group);
  }

  // ------------------------------------------------------------------ models

  /** Look of an infected body for a variant number (deterministic, so every client sees the same zombie). */
  private spec(type: EnemyType, variant: number): ZombieSpec {
    const rng = new Rng(variant * 7919 + type * 131 + 17);
    const rnd = () => rng.next();
    const pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];
    const build = bodyBuild(type, variant);
    const z: ZombieSpec = {
      rnd, build, seed: variant + type * 1000, skin: pick(SKINS), shirt: pick(SHIRTS), sleeves: 1, pants: pick(PANTS),
      legs: rnd() < 0.55 ? 'shorts' : rnd() < 0.5 ? 'pants' : 'torn', shoes: rnd() < 0.55 ? null : pick([0x1d1c1b, 0x3a3128, 0x2a2e33]),
      deform: build === Build.Deformed ? 0.95 : rnd() * 0.35, gape: build === Build.Gaping ? 1.5 : 1 + rnd() * 0.15,
      hair: rnd() < 0.6 ? 0 : rnd() < 0.6 ? 1 : 2, ribs: rnd() < 0.2, gut: rnd() < 0.14, tornCheek: rnd() < 0.3,
      blood: 0.35 + rnd() * 0.65, tatters: 1 + Math.floor(rnd() * 4),
    };
    if (type !== EnemyType.Common) return z;
    switch (OUTFITS[variant % OUTFITS.length]) {
      case 'tank': z.sleeves = 0; z.shirt = pick([0xc9cbc4, 0x6f7270, 0x8a7f6a]); break;
      case 'coat': z.sleeves = 2; z.skirt = { color: pick([0x8d8a7c, 0x4a4e44, 0x6c5a44]), len: 0.42 }; z.legs = 'pants'; z.shoes = 0x1d1c1b; break;
      case 'jumpsuit': z.shirt = z.pants = 0xc0652a; z.sleeves = 2; z.legs = rnd() < 0.5 ? 'pants' : 'torn'; z.shoes = 0x222222; break;
      case 'shirtless': z.shirt = null; z.ribs = true; z.legs = rnd() < 0.5 ? 'torn' : 'shorts'; z.hair = 0; break;
      case 'gown': z.shirt = 0x9cc0b4; z.skirt = { color: 0x9cc0b4, len: 0.4 }; z.pants = 0x9cc0b4; z.legs = 'shorts'; z.shoes = null; z.sleeves = 1; break;
      case 'office': z.shirt = 0xd0d2cc; z.sleeves = 2; z.pants = 0x25272e; z.legs = rnd() < 0.6 ? 'pants' : 'torn'; z.shoes = 0x141414; break;
    }
    return z;
  }

  private buildTemplate(type: EnemyType, variant: number): { root: THREE.Group; dims: RigDims } {
    const z = this.spec(type, variant);
    const d = enemyDims(type, z.build);
    const mats = { body: this.M.facetBody, eyes: this.eyeMats[type] };
    let rig: Rig;
    const hw = d.headW, hh = d.head;
    if (isSpecialType(type)) return { root: buildSpecial(type, z, d, mats).root, dims: d };
    switch (type) {
      case EnemyType.Brute: {
        Object.assign(z, { skin: 0x4f7d5c, shirt: null, legs: 'torn', pants: 0x26282a, shoes: 0x1a1a1a, muscle: 1, ribs: false, gut: false, hair: 0, deform: 0.4, gape: 1.15 });
        rig = buildZombie(d, z, mats, ({ F, P }) => {
          F.spine.paint = P.metal;
          for (let k = 0; k < 3; k++) F.spine.at(0, d.torso * (0.32 + k * 0.2), d.torsoD * 0.56, -0.08, 0, (k - 1) * 0.06).blob(0, 0, 0, d.torsoW * 0.44, 0.07, 0.05, 0, 0.1).pop();
          F.spine.blob(0, d.torso * 1.0, 0, d.torsoW * 0.55, 0.07, d.torsoD * 0.62, 0, 0.1); // collar plate
          F.spine.paint = { color: 0x5a3a22, tone: 0.3, vary: 0.1 };
          F.spine.at(d.torsoW * 0.15, d.torso * 0.55, 0, 0, 0, 0.5).loft([{ y: d.torso * 0.6, rx: 0.04, rz: d.torsoD * 0.6 }, { y: -d.torso * 0.6, rx: 0.04, rz: d.torsoD * 0.6 }], 6, 0.05).pop();
          for (const j of ['shoulderL', 'shoulderR'] as const) { F[j].paint = P.metal; F[j].blob(0, 0.03, 0, d.armW * 0.95, 0.12, d.armW * 0.95, 0, 0.12); }
          for (const j of ['elbowL', 'elbowR'] as const) { F[j].paint = P.metal; F[j].loft([{ y: -d.foreArm * 0.15, rx: d.armW * 0.62, rz: d.armW * 0.62 }, { y: -d.foreArm * 0.72, rx: d.armW * 0.55, rz: d.armW * 0.55 }], 6, 0.08); }
          // iron jaw brace
          F.jaw.paint = P.metal; F.jaw.blob(0, -hh * 0.1, hw * 0.3, hw * 0.3, hh * 0.08, hw * 0.12, 0, 0.1);
        });
        break;
      }
      case EnemyType.Leaper:
        Object.assign(z, { skin: 0x8cc5bf, shirt: null, ribs: true, legs: 'torn', pants: 0x2e3a40, shoes: null, hair: 0, gut: false });
        rig = buildZombie(d, z, mats, ({ F, P }) => {
          F.spine.paint = P.horn;
          for (let k = 0; k < 5; k++) F.spine.shard([0, d.torso * (0.2 + k * 0.17), -d.torsoD * 0.45], [0, d.torso * (0.26 + k * 0.17), -d.torsoD * 0.45 - 0.09], 0.03, 3);
          for (const j of ['wristL', 'wristR'] as const) {
            F[j].paint = P.bone;
            for (let k = -1; k <= 1; k++) F[j].shard([k * 0.03, -0.02, 0.02], [k * 0.035, -0.26, 0.06], 0.016, 3);
          }
        });
        break;
      case EnemyType.Crawler:
        Object.assign(z, { skin: 0xb3c4a4, shirt: null, ribs: true, gut: true, legs: 'torn', pants: 0x3a3a34, shoes: null, hair: 0 });
        rig = buildZombie(d, z, mats, ({ F, P }) => {
          F.spine.paint = P.horn;
          for (let k = 0; k < 6; k++) F.spine.shard([0, d.torso * (0.15 + k * 0.15), -d.torsoD * 0.45], [0, d.torso * (0.2 + k * 0.15), -d.torsoD * 0.45 - 0.16], 0.04, 4);
        });
        break;
      case EnemyType.Hunter:
        Object.assign(z, { skin: 0x5f8a86, shirt: 0x1b1e20, sleeves: 2, legs: 'pants', pants: 0x15171a, shoes: 0x111111, hair: 0, tatters: 5, ribs: false, gut: false });
        rig = buildZombie(d, z, mats, ({ F }) => {
          const cloak = { color: 0x1d2022, tone: 0.3, vary: 0.1 };
          // hood framing the face, cloak hanging down the back
          F.neck.paint = cloak;
          const hy = d.neck + hh * 0.45;
          F.neck.blob(0, hy + hh * 0.14, -hw * 0.2, hw * 0.66, hh * 0.62, hw * 0.55, 1, 0.12);
          for (const s of [1, -1]) F.neck.at(s * hw * 0.48, hy, hw * 0.08, 0, 0, s * 0.1).blob(0, 0, 0, hw * 0.12, hh * 0.5, hw * 0.3, 0, 0.12).pop();
          F.spine.paint = cloak;
          F.spine.loft([{ y: d.torso * 1.02, rx: d.torsoW * 0.5, rz: 0.03, z: -d.torsoD * 0.6 }, { y: -d.torso * 0.35, rx: d.torsoW * 0.66, rz: 0.03, z: -d.torsoD * 0.85 }], 6, 0.12);
          for (const j of ['elbowL', 'elbowR'] as const) {
            F[j].paint = { color: 0x6d7378, tone: 0.2, vary: 0.12 };
            F[j].shard([0, -d.foreArm * 0.6, d.armW * 0.4], [0, -d.foreArm - 0.55, d.armW * 0.55], 0.03, 3);
          }
        });
        break;
      case EnemyType.Boss:
        Object.assign(z, { skin: 0x56665a, shirt: null, legs: 'torn', pants: 0x2b2a27, shoes: null, muscle: 1.2, hair: 0, ribs: false, gut: false, deform: 0.6, gape: 1.3 });
        rig = buildZombie(d, z, mats, ({ F, P }) => {
          F.spine.paint = P.metal;
          for (let k = 0; k < 4; k++) F.spine.at(0, d.torso * (0.2 + k * 0.24), -d.torsoD * 0.25, 0, 0, (k % 2 ? 0.04 : -0.04)).blob(0, 0, 0, d.torsoW * 0.56, 0.1, d.torsoD * 0.42, 0, 0.12).pop();
          F.spine.paint = P.horn;
          for (let k = 0; k < 7; k++) F.spine.shard([0, d.torso * (0.15 + k * 0.13), -d.torsoD * 0.6], [0, d.torso * (0.2 + k * 0.13), -d.torsoD * 0.6 - 0.45], 0.08, 4);
          const hy = d.neck + hh * 0.45;
          F.neck.paint = P.horn;
          for (const s of [1, -1]) F.neck.shard([s * hw * 0.35, hy + hh * 0.3, -hw * 0.05], [s * hw * 0.85, hy + hh * 1.2, -hw * 0.4], 0.07, 4);
          for (const j of ['shoulderL', 'shoulderR'] as const) {
            F[j].paint = P.metal; F[j].blob(0, 0.06, 0, d.armW * 0.95, 0.16, d.armW * 0.95, 0, 0.12);
            F[j].paint = P.horn;
            for (let k = 0; k < 3; k++) F[j].shard([(k - 1) * 0.15, 0.15, 0], [(k - 1) * 0.2, 0.6, -0.05], 0.06, 4);
          }
        });
        {
          const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.4, 0.25), toneMapped: false });
          const coreGeo = new THREE.IcosahedronGeometry(0.32, 1);
          // weak points: front (chest) and back cores — must match server hitbox heights
          for (const [y, zz] of [[2.05, d.torsoD * 0.52], [2.35, -d.torsoD * 0.55]]) {
            const c = new THREE.Mesh(coreGeo, coreMat);
            c.position.set(0, y - (d.thigh + d.shin) - 0.06, zz);
            c.userData.keep = c.userData.core = true;
            rig.joints.spine.add(c);
          }
        }
        break;
      default:
        rig = buildZombie(d, z, mats, ({ F }) => {
          if (OUTFITS[variant % OUTFITS.length] === 'office') {
            F.spine.paint = { color: 0x5a1a1a, tone: 0.3, vary: 0.1 };
            F.spine.shard([0, d.torso * 0.95, d.torsoD * 0.6], [d.torsoW * 0.05, d.torso * 0.42, d.torsoD * 0.66], 0.035, 3);
          }
        });
    }
    return { root: rig.root, dims: d };
  }

  private instantiate(type: EnemyType, variant: number): { rig: Rig; cores: THREE.Mesh[] } {
    const v = type === EnemyType.Common ? variant % COMMON_TEMPLATES : variant % 6;
    const key = `${type}:${v}`;
    let tpl = this.templates.get(key);
    if (!tpl) { tpl = this.buildTemplate(type, v); this.templates.set(key, tpl); }
    const root = tpl.root.clone(true);
    const rig = rigFromClone(root, tpl.dims);
    root.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.eyes) rig.eyes.push(o); });
    const cores: THREE.Mesh[] = [];
    root.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.core) cores.push(o); });
    return { rig, cores };
  }

  // ------------------------------------------------------------------ sync

  /** Synchronise with interpolated snapshot entries. */
  /** current round: attack wind-ups shorten with it (same table the simulation uses) */
  round = 1;
  sync(list: number[][], dt: number, cam: THREE.Vector3) {
    for (const v of this.views.values()) v.seen = false;
    this.splatBudget = Math.min(4, this.splatBudget + dt * 3);
    for (const e of list) {
      const [id, type, x, y, z, yaw, hp, state, flags, animRaw] = e;
      const sev = e[10] ?? 0, wounds = e[11] ?? 0;
      let v = this.views.get(id);
      if (!v) v = this.create(id, type as EnemyType, x, z, state, animRaw < 0 ? -1 - animRaw : animRaw);
      v.seen = true;
      v.hpFrac = hp / 1000;
      if (state !== v.state) {
        if (v.state === ES_FALL) v.sinceFall = 0;
        const prev = v.state;
        v.state = state; v.stateT = 0;
        if (isSpecialType(v.type)) this.onState?.({ id, type: v.type, state, prev, x, y, z });
      }
      v.flags = flags;
      // limbs lost while we were not looking (late join / missed events)
      if (sev !== v.severed) {
        for (let p = 0; p < PART_COUNT; p++) {
          if ((sev & bit(p)) && !(v.severed & bit(p))) this.sever(v, p, null, false, sev);
        }
        v.severed = sev;
      }
      if (wounds !== v.wounds) {
        for (let p = 0; p < PART_COUNT; p++) {
          const lv = woundLevel(wounds, p);
          if (lv > woundLevel(v.wounds, p) && this.decals.count(id) < 3) this.genericWound(v, p, lv);
        }
        v.wounds = wounds;
      }
      v.root.position.set(x, y, z);
      v.root.rotation.y = yaw;
      const dist = Math.hypot(x - cam.x, z - cam.z);
      // (climbing a wall counts as moving: the Aracnídeo's legs keep going)
      const sp = Math.hypot(x - v.lastX, z - v.lastZ, isSpecialType(v.type) ? y - v.lastY : 0) / Math.max(dt, 1e-4);
      v.speed += (Math.min(sp, 12) - v.speed) * Math.min(1, dt * 8);
      v.lastX = x; v.lastY = y; v.lastZ = z;
      v.stateT += dt;
      v.sinceFall += dt;
      v.root.visible = state !== ES_VENT || v.stateT < 0.3;
      // animation LOD: full rate nearby, a lower rate at mid range, slower or frozen far away (the body always stands
      // where the server puts it: only how often the limbs are posed changes)
      v.animAcc += dt;
      const L = this.lod;
      if (dist < L.near || (dist < L.mid ? v.animAcc >= 1 / L.midHz : L.farHz > 0 && v.animAcc >= 1 / L.farHz)) { this.animate(v, v.animAcc); v.animAcc = 0; }
      const det = dist < 22;
      if (det !== v.detailOn) { v.detailOn = det; for (const m of v.meshes) m.castShadow = det; }
      v.shadow.position.set(x, this.world.floorAt(x, z) + 0.02, z);
      v.shadow.visible = v.root.visible;
      if (dist < L.bleed) this.bleed(v, dt);
      // ambient growls
      v.growl -= dt;
      if (v.growl <= 0) {
        v.growl = 2.5 + Math.random() * 5;
        if (dist < 25) this.onGrowl?.({ id, type, x, y: y + 1.5, z });
      }
    }
    for (const [id, v] of this.views) {
      if (!v.seen) { this.disposeView(v); this.views.delete(id); this.decals.removeOwner(id); }
    }
    this.updateSwelling(dt);
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const { r, id } = this.ragdolls[i];
      r.update(dt);
      const life = this.lod.ragdollLife;
      if (r.age > life - 3) r.group.position.y -= dt * 0.25;
      if (r.age > life || (this.ragdolls.length > this.lod.ragdolls && i === 0)) { r.dispose(); this.decals.removeOwner(id); this.ragdolls.splice(i, 1); }
    }
    this.pieces.update(dt);
    // wounds follow the bones: world matrices must be current before the decals read them
    this.group.updateMatrixWorld(true);
    this.decals.update();
    for (const v of this.views.values()) this.marks.update(v.id, v.meshes, v.root, (v.flags & EF_MARKED) !== 0);
    this.coatTime += dt;
    this.coats.tick(this.coatTime);
    for (const v of this.views.values()) {
      this.coats.update(v.id, v.meshes, v.root, v.flags);
      // the stun gun's charge spits sparks off the creature now and then
      if ((v.flags & EF_SHOCK) !== 0 && v.root.visible && Math.random() < dt * 9) {
        const p = v.root.position;
        this.fx.sparks(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.4 + Math.random() * 1.2, p.z + (Math.random() - 0.5) * 0.5, 2 + Math.floor(Math.random() * 3), [0.45, 0.7, 1.4], 3.5);
      }
      if ((v.flags & STATUS_MASK) !== 0 && v.root.visible && this.statusFx) this.statusFx(v.flags, v.root.position, ENEMY_DEFS[v.type].height, dt);
      // fresh paint drips off
      if ((v.flags & EF_PAINT) !== 0 && v.root.visible && Math.random() < dt * 4) {
        const c = new THREE.Color(PAINT_COLORS[(v.flags >> EF_PAINT_SHIFT) & 3]);
        const p = v.root.position;
        this.fx.alpha.spawn({ x: p.x + (Math.random() - 0.5) * 0.4, y: p.y + 0.6 + Math.random() * 0.9, z: p.z + (Math.random() - 0.5) * 0.4, vy: -0.5, max: 0.7, size: 0.035, r: c.r, g: c.g, b: c.b, a: 0.9, grav: 9, collide: true });
      }
    }
  }

  private create(id: number, type: EnemyType, x: number, z: number, state: number, variant: number): View {
    const { rig, cores } = this.instantiate(type, variant);
    const root = new THREE.Group();
    root.add(rig.root);
    this.group.add(root);
    const def = ENEMY_DEFS[type];
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.scale.setScalar(def.radius * 4.2);
    this.group.add(shadow);
    let spawnKind = 'none', snx = 0, snz = 0;
    if (state === ES_SPAWN) {
      let best = 3;
      for (const s of this.map.spawners) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < best) { best = d; spawnKind = s.kind; snx = s.nx; snz = s.nz; }
      }
    }
    const v: View = {
      id, type, rig, root, shadow, layout: partLayout(rig.dims), phase: Math.random() * 6, speed: 0, lastX: x, lastY: 0, lastZ: z, state, stateT: 0, flags: 0, variant,
      seen: true, spawnKind, spawnNx: snx, spawnNz: snz, cores, hpFrac: 1, growl: Math.random() * 3,
      severed: 0, wounds: 0, chunks: 0, craters: 0, bleeders: [], spurts: [], drip: Math.random(),
      flinch: 0, flinchSide: 0, flinchHead: 0, flinchHeadSide: 0, armFlinchL: 0, armFlinchR: 0, legFlinch: 0, legSide: 1, lastPart: -1, sinceFall: 9, jawOpen: (rig.root.userData.jawOpen as number | undefined) ?? 0,
      prev: new Float32Array(JOINTS.length * 3 + 2), posed: false, animAcc: 0, meshes: [], detailOn: true, sp: newSpecialState(),
    };
    rig.root.traverse((o) => { if (o instanceof THREE.Mesh && o.castShadow) v.meshes.push(o); });
    this.views.set(id, v);
    return v;
  }

  private disposeView(v: View) {
    this.marks.remove(v.id);
    this.coats.remove(v.id);
    v.root.removeFromParent();
    v.shadow.removeFromParent();
  }

  // ------------------------------------------------------------------ injuries

  /** Severs part `p`: hides the joint subtree, leaves a torn stump and launches the limb as a rigid body. */
  private sever(v: View, p: number, impulse: THREE.Vector3 | null, burst: boolean, mask: number) {
    const lay = v.layout[p];
    if (!lay?.sever || !lay.stump) return;
    const J = v.rig.joints[lay.sever];
    if (J.scale.x < 0.01) return; // already gone with a parent part
    // a child part severed in the same update rides along with its parent
    for (let q = 0; q < PART_COUNT; q++) if (q !== p && (SEVER_MASK[q] & bit(p)) && (mask & bit(q))) return;
    v.root.updateMatrixWorld(true);
    const wp = J.getWorldPosition(new THREE.Vector3());
    const imp = impulse ?? new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2);
    if (burst) {
      // the flying limb keeps a torn, faceted end where it was cut
      const piece = this.pieces.spawn(J, v.id, imp, 7 + imp.length());
      this.gore.stump(piece, [0, 0, 0], lay.stump.r * 0.95, false);
    }
    J.scale.setScalar(0.001);
    const parent = v.rig.joints[lay.stump.joint];
    const stump = this.gore.stump(parent, lay.stump.pos, lay.stump.r * 1.05, lay.stump.down, lay.stump.side);
    v.bleeders.push(stump);
    if (burst) {
      v.spurts.push({ obj: stump, t: 1.8 });
      const n = imp.clone().normalize();
      this.fx.gibs(wp.x, wp.y, wp.z, 7, 3, n.x, n.z);
      this.fx.bloodHit(wp.x, wp.y, wp.z, n.x, 0.2, n.z, 12);
    }
    if (p >= Part.ThighL && p <= Part.ShinR) v.legFlinch = 0;
  }

  /** Wound marks for injuries we only know from the snapshot (late join). */
  private genericWound(v: View, p: number, lv: number) {
    const lay = v.layout[p];
    if (!lay || (v.severed & bit(p))) return;
    const obj = v.rig.joints[lay.joint];
    const n = new THREE.Vector3(0, 0, 1);
    const pos = new THREE.Vector3(lay.center[0], lay.center[1], lay.center[2] + lay.half[2]);
    this.decals.add(v.id, obj, pos, n, Math.min(lay.half[0] * 1.6, 0.05 + lv * 0.02), lv >= 3 ? W_GASH : lv === 2 ? W_WOUND : W_HOLE);
  }

  /** Server says a projectile wounded a body part. */
  onWound(id: number, p: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, lv: number, big: boolean, melee: boolean) {
    const v = this.views.get(id);
    const amount = (melee ? 3 : 1.5) + lv * 1.3 + (big ? 4 : 0) + (p === Part.Head ? 2 : 0);
    if (!v) { this.fx.bloodHit(x, y, z, dx, dy, dz, amount); return; }
    const lay = v.layout[p];
    if (!lay || (v.severed & bit(p))) return;
    const obj = v.rig.joints[lay.joint];
    v.root.updateMatrixWorld(true);
    const w = projectWound(obj, lay, x, y, z, dx, dy, dz);
    const lim = w.maxSize * 0.95;
    // progressive damage: small perforation -> open wound -> gash with bone
    const variant = melee ? W_WOUND : lv >= 3 ? W_GASH : lv === 2 ? W_WOUND : W_HOLE;
    const size = Math.min(lim, (melee ? 0.11 : 0.05) + lv * 0.022 + (big ? 0.03 : 0)) * (p === Part.Head ? 0.85 : 1);
    if (lv >= 2 || Math.random() < 0.4) this.decals.add(id, obj, w.pos, w.normal, Math.min(lim * 1.3, size * (lv >= 2 ? 2.6 : 1.9)), W_SOAK); // soaked cloth / smeared skin
    this.decals.add(id, obj, w.pos, w.normal, size, variant);
    if (big) this.decals.add(id, obj, w.exitPos, w.exitNormal, Math.min(lim, size * 1.6), lv >= 2 ? W_GASH : W_WOUND);
    // deformation: bulging torn flesh (and bone on limbs) once a part is badly hurt
    if (lv === 2 && !(v.craters & bit(p))) {
      v.craters |= bit(p);
      v.bleeders.push(this.gore.crater(obj, w.pos, w.normal, Math.min(0.1, lay.half[0] * 1.3)));
    }
    if (lv >= 3 && !(v.chunks & bit(p))) {
      v.chunks |= bit(p);
      const chunk = this.gore.chunk(obj, w.pos, w.normal, Math.min(0.12, lay.half[0] * 1.5), p >= Part.UpperArmL);
      v.bleeders.push(chunk);
    }
    // world-space blood: spray along the shot, exit spray, wall / floor splats behind
    const wp = obj.localToWorld(w.pos.clone());
    this.fx.bloodHit(wp.x, wp.y, wp.z, -dx * 0.6, 0.15, -dz * 0.6, amount * 0.5);
    if (big || lv >= 2) this.fx.bloodHit(wp.x + dx * 0.2, wp.y, wp.z + dz * 0.2, dx, dy, dz, amount);
    if (p === Part.Head && big) this.fx.gibs(wp.x, wp.y, wp.z, 3, 2.5, dx, dz);
  }

  onSever(id: number, p: number, dx: number, dy: number, dz: number, explosive: boolean) {
    const v = this.views.get(id);
    if (!v) return;
    const l = Math.hypot(dx, dz) || 1;
    const f = explosive ? 7 : 3.5;
    const imp = new THREE.Vector3((dx / l) * f + (Math.random() - 0.5), (explosive ? 5 : 2) + Math.max(0, dy) * 2, (dz / l) * f + (Math.random() - 0.5));
    this.sever(v, p, imp, true, v.severed | SEVER_MASK[p]);
    v.severed |= SEVER_MASK[p];
  }

  /** Continuous bleeding from stumps and severe wounds; spurts right after a limb comes off. */
  private bleed(v: View, dt: number) {
    if (!v.bleeders.length && !v.spurts.length) return;
    const tmp = new THREE.Vector3();
    for (let i = v.spurts.length - 1; i >= 0; i--) {
      const s = v.spurts[i];
      s.t -= dt;
      if (s.t <= 0) { v.spurts.splice(i, 1); continue; }
      const pulse = Math.max(0, Math.sin(s.t * 14));
      if (pulse < 0.3) continue;
      s.obj.getWorldPosition(tmp);
      const dir = new THREE.Vector3(0, s.obj.userData.down ? -1 : 1, 0).applyQuaternion(s.obj.getWorldQuaternion(new THREE.Quaternion()));
      for (let k = 0; k < 2; k++) {
        this.fx.alpha.spawn({
          x: tmp.x, y: tmp.y, z: tmp.z, vx: dir.x * 2.5 + (Math.random() - 0.5), vy: dir.y * 2.5 + 1 + Math.random(), vz: dir.z * 2.5 + (Math.random() - 0.5),
          max: 0.6, size: 0.04 + pulse * 0.04, grow: 0.3, r: 0.35, g: 0.02, b: 0.02, a: 0.95, grav: 12, drag: 0.8,
        });
      }
    }
    v.drip -= dt;
    if (v.drip <= 0 && v.bleeders.length) {
      v.drip = 0.18 + Math.random() * 0.2;
      const src = v.bleeders[Math.floor(Math.random() * v.bleeders.length)];
      if (!src.parent || src.parent.scale.x < 0.01) return;
      src.getWorldPosition(tmp);
      this.fx.alpha.spawn({ x: tmp.x, y: tmp.y - 0.05, z: tmp.z, vx: (Math.random() - 0.5) * 0.2, vy: -0.3, vz: (Math.random() - 0.5) * 0.2, max: 0.7, size: 0.03, grow: 0.2, r: 0.3, g: 0.02, b: 0.02, a: 0.95, grav: 9, drag: 0.5 });
      if (this.splatBudget >= 1 && Math.random() < 0.18) {
        this.splatBudget -= 1;
        this.fx.splat(tmp.x + (Math.random() - 0.5) * 0.2, tmp.z + (Math.random() - 0.5) * 0.2, 0.2 + Math.random() * 0.3);
      }
    }
  }

  // ------------------------------------------------------------------ animation

  private animate(v: View, dt: number) {
    const r = v.rig;
    const J = r.joints;
    const d = r.dims;
    resetPose(r);
    const legH = d.thigh + d.shin;
    const runner = (v.flags & EF_RUNNER) !== 0;
    const sev = v.severed;
    const legs = legsLost(sev);
    const crawling = (v.flags & EF_CRAWLING) !== 0 || (legs >= 2 && v.type !== EnemyType.Crawler);
    const limp = (v.flags & EF_LIMP) !== 0;
    const lostL = !!(sev & (bit(Part.ThighL) | bit(Part.ShinL)));
    const lostR = !!(sev & (bit(Part.ThighR) | bit(Part.ShinR)));
    const armL = !(sev & (bit(Part.UpperArmL) | bit(Part.ForeArmL)));
    const armR = !(sev & (bit(Part.UpperArmR) | bit(Part.ForeArmR)));
    const wl = (p: number) => woundLevel(v.wounds, p);
    const sp = v.speed;
    const special = isSpecialType(v.type);
    const stride = special ? specialStride(v.type) : v.type === EnemyType.Boss ? 0.9 : v.type === EnemyType.Brute ? 1.1 : crawling ? 0.5 : limp ? 0.75 : 1.6;
    v.phase += dt * (sp / stride) * Math.PI * (v.type === EnemyType.Boss ? 0.8 : 1);
    const ph = v.phase;
    const amp = Math.min(1, sp / (crawling ? 0.6 : 2.5));
    const t = v.stateT;
    const now = performance.now();
    const twitch = Math.sin(now * 0.013 + v.id) > 0.97 ? 0.3 : 0;

    const footFlat = () => {
      J.ankleL.rotation.x = -(J.thighL.rotation.x + J.kneeL.rotation.x + J.hips.rotation.x + J.spine.rotation.x * 0) * 0.8;
      J.ankleR.rotation.x = -(J.thighR.rotation.x + J.kneeR.rotation.x + J.hips.rotation.x) * 0.8;
    };

    // ---------------- base locomotion
    const walk = () => {
      const a = (runner ? 0.85 : 0.5) * amp;
      // badly hurt (not severed) legs shorten the stride on that side
      const hurtL = wl(Part.ThighL) + wl(Part.ShinL) >= 3 ? 0.55 : 1, hurtR = wl(Part.ThighR) + wl(Part.ShinR) >= 3 ? 0.55 : 1;
      J.thighL.rotation.x = -Math.sin(ph) * a * hurtL;
      J.thighR.rotation.x = Math.sin(ph) * a * hurtR;
      J.kneeL.rotation.x = Math.max(0, Math.sin(ph - 1.2)) * a * 1.6 + 0.05;
      J.kneeR.rotation.x = Math.max(0, -Math.sin(ph - 1.2)) * a * 1.6 + 0.05;
      J.hips.position.y = legH - Math.abs(Math.cos(ph)) * 0.05 * amp - (runner ? 0.05 : 0);
      J.hips.rotation.y = Math.sin(ph) * 0.12 * amp;
      J.hips.rotation.z = Math.sin(ph) * 0.05 * amp + (v.variant % 3 === 1 ? 0.08 : 0) + (hurtL < 1 ? 0.07 : 0) - (hurtR < 1 ? 0.07 : 0);
      J.spine.rotation.y = -Math.sin(ph) * 0.15 * amp;
      J.neck.rotation.z = Math.sin(ph * 0.5 + v.id) * 0.15 + twitch;
      J.neck.rotation.x = 0.1 + Math.sin(ph) * 0.05;
      J.jaw.rotation.x = 0.15 + Math.max(0, Math.sin(now * 0.004 + v.id)) * 0.3;
      if (runner || v.type === EnemyType.Hunter || v.type === EnemyType.Leaper) {
        J.spine.rotation.x = 0.35 * amp + 0.1;
        J.shoulderL.rotation.x = Math.sin(ph) * 0.9 * amp - 0.3;
        J.shoulderR.rotation.x = -Math.sin(ph) * 0.9 * amp - 0.3;
        J.elbowL.rotation.x = -1.1;
        J.elbowR.rotation.x = -1.1;
        if (v.type === EnemyType.Hunter) { J.shoulderL.rotation.x += 0.6; J.shoulderR.rotation.x += 0.6; J.spine.rotation.x += 0.15; }
      } else {
        J.spine.rotation.x = 0.18;
        J.shoulderL.rotation.x = -1.35 + Math.sin(ph + 0.5) * 0.18;
        J.shoulderR.rotation.x = -1.25 + Math.sin(ph + 2.2) * 0.18;
        J.shoulderL.rotation.z = 0.12; J.shoulderR.rotation.z = -0.12;
        J.elbowL.rotation.x = -0.25; J.elbowR.rotation.x = -0.35;
        J.wristL.rotation.x = J.wristR.rotation.x = 0.3; // drooping claws
      }
      footFlat();
    };

    /** One leg gone: hops on the good leg, body tilts over it, arms flail for balance. */
    const limpWalk = () => {
      const good = lostL ? J.thighR : J.thighL, goodKnee = lostL ? J.kneeR : J.kneeL;
      const bad = lostL ? J.thighL : J.thighR;
      const side = lostL ? -1 : 1; // towards the good leg
      const footOnly = !lostL && !lostR;
      const cyc = Math.sin(ph);
      const lurch = Math.max(0, cyc);
      if (footOnly) {
        // missing foot: uneven step
        walk();
        const hurtSide = sev & bit(Part.FootL) ? 1 : -1;
        J.hips.position.y -= Math.max(0, Math.sin(ph * (hurtSide > 0 ? 1 : -1))) * 0.07;
        J.hips.rotation.z += hurtSide * 0.06 * Math.max(0, Math.sin(ph));
        return;
      }
      good.rotation.x = -cyc * 0.45 * amp - 0.1;
      goodKnee.rotation.x = 0.15 + Math.max(0, -cyc) * 0.7 * amp;
      bad.rotation.x = 0.25 + cyc * 0.2; // stump swings
      J.hips.position.y = legH - 0.07 - lurch * 0.12 * amp;
      J.hips.rotation.z = -side * (0.16 + lurch * 0.08);
      J.hips.rotation.y = cyc * 0.18 * amp;
      J.spine.rotation.x = 0.3 + lurch * 0.18;
      J.spine.rotation.z = side * (0.22 + lurch * 0.1);
      J.neck.rotation.x = -0.15; J.neck.rotation.z = -side * 0.2 + twitch;
      J.jaw.rotation.x = 0.25 + Math.max(0, Math.sin(now * 0.005 + v.id)) * 0.35;
      J.shoulderL.rotation.x = -1.0 + Math.sin(ph * 1.3) * 0.45; J.shoulderL.rotation.z = 0.45 + lurch * 0.3;
      J.shoulderR.rotation.x = -1.1 - Math.sin(ph * 1.3) * 0.45; J.shoulderR.rotation.z = -0.45 - lurch * 0.3;
      J.elbowL.rotation.x = J.elbowR.rotation.x = -0.5;
      footFlat();
    };

    /** Both legs gone: drags itself on its arms, chest on the floor, head up towards the prey. */
    const armCrawl = (move: number) => {
      J.hips.position.y = 0.2;
      J.hips.position.z = -0.08;
      J.hips.rotation.x = 1.42;
      J.spine.rotation.x = 0.06 + Math.sin(ph * 2) * 0.03 * move;
      J.spine.rotation.z = Math.sin(ph) * 0.1 * move;
      J.hips.rotation.y = Math.sin(ph) * 0.12 * move;
      J.neck.rotation.x = -1.25 + Math.sin(ph * 2) * 0.08;
      J.neck.rotation.z = twitch * 0.5;
      J.jaw.rotation.x = 0.35 + Math.max(0, Math.sin(now * 0.009 + v.id)) * 0.4;
      // each arm: reach far forward, plant, pull the body
      const arm = (sh: THREE.Group, el: THREE.Group, wr: THREE.Group, off: number) => {
        const c = Math.sin(ph + off);
        const reach = (c + 1) / 2; // 1 = fully reached
        sh.rotation.x = -1.25 - reach * 1.6 * Math.max(0.35, move) - (1 - move) * 0.4;
        el.rotation.x = -0.25 - (1 - reach) * 1.0;
        wr.rotation.x = 0.5;
      };
      arm(J.shoulderL, J.elbowL, J.wristL, 0);
      arm(J.shoulderR, J.elbowR, J.wristR, Math.PI);
      J.shoulderL.rotation.z = 0.35; J.shoulderR.rotation.z = -0.35;
      // remaining stumps / legs trail behind
      J.thighL.rotation.x = 0.12 + Math.sin(ph) * 0.08; J.thighR.rotation.x = 0.12 - Math.sin(ph) * 0.08;
      J.kneeL.rotation.x = J.kneeR.rotation.x = 0.1;
    };

    /** The quadruped crawler type. */
    const quadCrawl = () => {
      const low = 0.62;
      J.hips.position.y = low;
      J.spine.rotation.x = 1.45;
      J.neck.rotation.x = -1.2 + Math.sin(ph) * 0.1;
      J.jaw.rotation.x = 0.3 + Math.sin(now * 0.01) * 0.1;
      J.shoulderL.rotation.x = -1.45 + Math.sin(ph) * 0.7 * amp;
      J.shoulderR.rotation.x = -1.45 - Math.sin(ph) * 0.7 * amp;
      J.elbowL.rotation.x = 0.5 + Math.max(0, Math.sin(ph)) * 0.6;
      J.elbowR.rotation.x = 0.5 + Math.max(0, -Math.sin(ph)) * 0.6;
      J.thighL.rotation.x = -1.0 - Math.sin(ph) * 0.5 * amp;
      J.thighR.rotation.x = -1.0 + Math.sin(ph) * 0.5 * amp;
      J.kneeL.rotation.x = 1.9; J.kneeR.rotation.x = 1.9;
      if (v.state === ES_VENT) J.hips.position.y = low - t * 2;
    };

    /** Lying prone after a knockdown, struggling. */
    const prone = () => {
      armCrawl(0);
      J.hips.position.y = 0.16;
      J.shoulderL.rotation.x = -1.0 + Math.sin(now * 0.012 + v.id) * 0.25;
      J.shoulderR.rotation.x = -1.1 + Math.sin(now * 0.011) * 0.25;
      J.shoulderL.rotation.z = 0.8; J.shoulderR.rotation.z = -0.8;
      J.elbowL.rotation.x = J.elbowR.rotation.x = -1.2;
      J.neck.rotation.x = -0.9;
      J.thighL.rotation.x = 0.05 + Math.sin(now * 0.008) * 0.1; J.thighR.rotation.x = 0.1;
    };

    const standingType = v.type !== EnemyType.Crawler && !isLowType(v.type);
    const sctx = special ? {
      type: v.type, J: J as unknown as Record<string, THREE.Group>, root: r.root, d, state: v.state, t, ph, amp, speed: sp, flags: v.flags, id: v.id, now, dt,
      wind: this.windup(v.type), armL, armR, holding: v.state === ES_SPECIAL && this.holders.has(v.id), st: v.sp, walk: () => (limp ? limpWalk() : walk()),
    } : null;
    if (v.state === ES_FALL && standingType) {
      // knockdown: buckle -> lie & struggle -> push up -> stand (or keep crawling)
      const willCrawl = crawling;
      const dur = willCrawl ? FALL_CRAWL : 2.1;
      if (t < 0.22) {
        walk();
        J.hips.position.y = legH * 0.55;
        J.thighL.rotation.x = J.thighR.rotation.x = -1.2;
        J.kneeL.rotation.x = J.kneeR.rotation.x = 2.0;
        J.spine.rotation.x = 0.7;
        J.shoulderL.rotation.x = J.shoulderR.rotation.x = -0.4;
      } else if (willCrawl || t < dur - 1.0) {
        if (willCrawl && t > 0.7) armCrawl(0.3); else prone();
      } else if (t < dur - 0.42) {
        // pushing up on the arms with the remaining leg folded under
        J.hips.position.y = 0.48;
        J.hips.rotation.x = 0.55;
        J.spine.rotation.x = 0.55;
        J.thighL.rotation.x = -1.5; J.kneeL.rotation.x = 2.2;
        J.thighR.rotation.x = -0.25; J.kneeR.rotation.x = 1.5;
        if (lostL) { J.thighR.rotation.x = -1.5; J.kneeR.rotation.x = 2.2; }
        J.shoulderL.rotation.x = J.shoulderR.rotation.x = -0.75;
        J.elbowL.rotation.x = J.elbowR.rotation.x = -0.2;
        J.neck.rotation.x = -0.6;
        footFlat();
      } else {
        if (limp) limpWalk(); else walk();
        J.spine.rotation.x += 0.35;
      }
    } else if (sctx && !(crawling && !isLowType(v.type))) {
      specialBase(sctx);
    } else if (v.type === EnemyType.Crawler) {
      quadCrawl();
    } else if (crawling) {
      armCrawl(amp);
    } else if (limp) {
      limpWalk();
    } else {
      walk();
    }

    // badly wounded arms dangle (less control over the limb)
    for (const [side, up, fore] of [[1, Part.UpperArmL, Part.ForeArmL], [-1, Part.UpperArmR, Part.ForeArmR]] as const) {
      const lvl = Math.max(wl(up), wl(fore));
      if (lvl < 2 || crawling || v.state === ES_FALL) continue;
      const sh = side > 0 ? J.shoulderL : J.shoulderR, el = side > 0 ? J.elbowL : J.elbowR, wr = side > 0 ? J.wristL : J.wristR;
      const k = lvl >= 3 ? 0.85 : 0.5;
      sh.rotation.x += (-0.15 + Math.sin(ph + side) * 0.3 - sh.rotation.x) * k;
      sh.rotation.z += (side * 0.08 - sh.rotation.z) * k;
      el.rotation.x += (-0.08 - el.rotation.x) * k;
      wr.rotation.x = 0.4 * k;
    }

    // ---------------- actions
    const def = ENEMY_DEFS[v.type];
    if (sctx && v.state !== ES_FALL && specialAction(sctx)) { /* the special's own pose */ } else switch (v.state) {
      case ES_SPAWN: {
        const dur = v.type === EnemyType.Boss ? 3 : 1.5;
        const k = Math.min(1, t / dur);
        if (v.type === EnemyType.Boss) {
          J.hips.position.y = legH * (0.2 + 0.8 * k);
          J.spine.rotation.x = -0.4 * (1 - k);
          J.shoulderL.rotation.z = 1.2; J.shoulderR.rotation.z = -1.2;
          J.neck.rotation.x = -0.5; J.jaw.rotation.x = 0.7;
        } else if (v.type === EnemyType.Crawler) {
          // crawls out
        } else if (v.spawnKind === 'hole') {
          v.root.position.y -= (1 - k) * (legH + d.torso);
          J.shoulderL.rotation.x = -2.6 + k; J.shoulderR.rotation.x = -2.4 + k;
        } else if (v.spawnKind === 'vent') {
          J.hips.position.y = legH * (0.3 + 0.7 * k);
          J.spine.rotation.x = 1.2 * (1 - k);
          J.shoulderL.rotation.x = -1.6; J.shoulderR.rotation.x = -1.6;
        } else {
          // climbing through the window
          J.spine.rotation.x = 0.8 * (1 - k);
          J.thighL.rotation.x = -1.2 * (1 - k); J.kneeL.rotation.x = 1.4 * (1 - k);
          J.shoulderL.rotation.x = -2.0; J.shoulderR.rotation.x = -1.8;
          v.root.position.y += Math.sin(k * Math.PI) * 0.5;
        }
        break;
      }
      case ES_ATTACK: {
        const wind = def.windup * aggression(this.round).windup;
        const k = Math.min(1, t / wind);
        const s = t > wind ? Math.min(1, (t - wind) / 0.2) : 0;
        if (v.type === EnemyType.Crawler) {
          J.shoulderL.rotation.x = -2.2 + Math.sin(t * 20) * 0.4; J.neck.rotation.x = -1.4; J.jaw.rotation.x = 0.6;
        } else if (crawling) {
          // rears up and grabs / bites at the legs
          J.spine.rotation.x -= 0.35 * k - s * 0.2;
          J.neck.rotation.x = -1.4 + s * 0.4;
          J.jaw.rotation.x = s > 0.5 ? 0.15 : 0.9 * k;
          if (armL) J.shoulderL.rotation.x = -2.9 + s * 1.2;
          if (armR) J.shoulderR.rotation.x = -2.8 + s * 1.1;
        } else if (v.type === EnemyType.Brute) {
          J.shoulderL.rotation.x = J.shoulderR.rotation.x = -2.8 * k + s * 2.6;
          J.elbowL.rotation.x = J.elbowR.rotation.x = -0.5;
          J.spine.rotation.x = -0.2 * k + s * 0.7;
          J.hips.position.y = legH - s * 0.25;
        } else if (!armL && !armR) {
          // no arms left: rears back and lunges to bite
          J.spine.rotation.x = 0.1 - 0.35 * k + s * 0.8;
          J.neck.rotation.x = 0.2 * k - s * 0.6;
          J.jaw.rotation.x = s > 0.55 ? 0.08 : 0.2 + k * 0.75;
          J.hips.position.y -= s * 0.1;
        } else if (v.type === EnemyType.Hunter) {
          const ss = Math.min(1, t / (wind + 0.2));
          J.shoulderR.rotation.x = -2.4 + ss * 2.4; J.shoulderL.rotation.x = -0.6 - ss * 1.5;
          J.spine.rotation.y = 0.6 - ss * 1.2;
        } else {
          // swing with an arm it still has
          const useL = armL && (!armR || v.id % 2 === 1);
          const side = useL ? J.shoulderL : J.shoulderR;
          side.rotation.x = -1.4 - k * 1.4 + s * 2.4;
          const other = useL ? J.shoulderR : J.shoulderL;
          other.rotation.x = -1.2 - k * 0.6 + s * 0.6;
          J.spine.rotation.x = 0.1 + s * 0.45;
          J.spine.rotation.y = (useL ? -1 : 1) * (0.3 * k - s * 0.5);
          J.jaw.rotation.x = 0.2 + k * 0.5;
          J.neck.rotation.x = -0.2 + s * 0.4;
        }
        break;
      }
      case ES_BREACH: {
        // in the passage: arms out towards the planks, clawing at the air while it waits its turn
        if (v.type === EnemyType.Crawler || crawling) break;
        const claw = Math.sin(now * 0.008 + v.id * 1.7);
        if (armL) { J.shoulderL.rotation.x = -1.65 + claw * 0.28; J.elbowL.rotation.x = -0.35 - Math.max(0, claw) * 0.4; }
        if (armR) { J.shoulderR.rotation.x = -1.55 - claw * 0.28; J.elbowR.rotation.x = -0.35 - Math.max(0, -claw) * 0.4; }
        J.spine.rotation.x += 0.12;
        J.jaw.rotation.x = 0.35 + Math.max(0, claw) * 0.35;
        break;
      }
      case ES_TEAR: {
        // reaches into the planks, grabs and yanks back (every third one shoves with both hands instead)
        const wind = BARRICADE.swingWindup * aggression(this.round).windup;
        const k = Math.min(1, t / wind);
        const s = t > wind ? Math.min(1, (t - wind) / 0.18) : 0;
        const back = t > wind + 0.18 ? Math.max(0, 1 - (t - wind - 0.18) / 0.35) : s;
        if (v.type === EnemyType.Crawler || crawling) {
          J.neck.rotation.x = -1.3 + s * 0.3; J.jaw.rotation.x = 0.4 + k * 0.4;
          if (armL) J.shoulderL.rotation.x = -2.6 + Math.sin(t * 22) * 0.5;
          if (armR) J.shoulderR.rotation.x = -2.5 - Math.sin(t * 22) * 0.5;
          break;
        }
        const shove = v.id % 3 === 0 || v.type === EnemyType.Brute;
        if (shove) {
          // both palms against the wood, body weight behind them
          const sh = -1.35 - k * 0.25 + s * 0.15;
          if (armL) { J.shoulderL.rotation.x = sh; J.elbowL.rotation.x = -1.1 * (1 - s) - 0.1; }
          if (armR) { J.shoulderR.rotation.x = sh; J.elbowR.rotation.x = -1.1 * (1 - s) - 0.1; }
          J.spine.rotation.x = 0.15 - k * 0.12 + s * 0.45;
          J.hips.position.z -= k * 0.12 - s * 0.22;
          J.neck.rotation.x = -0.3 + s * 0.2;
        } else {
          // reach high into the gaps, then pull with the whole back
          const reach = -2.25 * k;
          const pull = back;
          if (armL) { J.shoulderL.rotation.x = -1.2 + reach + pull * 1.7; J.elbowL.rotation.x = -0.15 - pull * 1.3; }
          if (armR) { J.shoulderR.rotation.x = -1.1 + reach * 0.9 + pull * 1.5; J.elbowR.rotation.x = -0.2 - pull * 1.2; }
          J.spine.rotation.x = 0.3 * k - pull * 0.45;
          J.hips.position.z += k * 0.1 - pull * 0.18;
          J.spine.rotation.y = Math.sin(v.id) * 0.25 * pull;
        }
        J.jaw.rotation.x = 0.25 + k * 0.55;
        break;
      }
      case ES_CLIMB: {
        // stepping over the splintered planks into the room
        if (v.type === EnemyType.Crawler || crawling) break;
        const c = Math.sin(t * 5.5);
        J.spine.rotation.x += 0.35;
        J.thighL.rotation.x = -0.9 * Math.max(0, c); J.kneeL.rotation.x = 1.3 * Math.max(0, c);
        J.thighR.rotation.x = -0.9 * Math.max(0, -c); J.kneeR.rotation.x = 1.3 * Math.max(0, -c);
        if (armL) J.shoulderL.rotation.x = -1.9; if (armR) J.shoulderR.rotation.x = -1.7;
        v.root.position.y += Math.abs(c) * 0.12;
        break;
      }
      case ES_STAGGER: {
        // region-specific stagger
        const f = Math.max(0, 1 - t * 3);
        const p = v.lastPart;
        if (p === Part.Head || p === Part.Neck) { J.neck.rotation.x -= 0.7 * f; J.spine.rotation.x -= 0.2 * f; }
        else if (p >= Part.ThighL) {
          const L = p % 2 === 0;
          J.hips.position.y -= 0.14 * f;
          (L ? J.kneeL : J.kneeR).rotation.x += 0.9 * f;
          (L ? J.thighL : J.thighR).rotation.x -= 0.4 * f;
          J.hips.rotation.z += (L ? 0.2 : -0.2) * f;
          J.spine.rotation.x += 0.3 * f;
        } else if (p >= Part.UpperArmL && p <= Part.HandR) {
          const L = p % 2 === 0;
          (L ? J.shoulderL : J.shoulderR).rotation.x += 0.9 * f;
          J.spine.rotation.y += (L ? 0.45 : -0.45) * f;
        } else { J.spine.rotation.x -= 0.4 * f; J.neck.rotation.x -= 0.3 * f; }
        break;
      }
      case ES_LEAP:
        if (t < 0.35) {
          J.hips.position.y = legH * 0.65;
          J.thighL.rotation.x = J.thighR.rotation.x = -1.1;
          J.kneeL.rotation.x = J.kneeR.rotation.x = 1.9;
          J.spine.rotation.x = 0.7;
          J.shoulderL.rotation.x = J.shoulderR.rotation.x = 0.6;
        } else {
          J.shoulderL.rotation.x = J.shoulderR.rotation.x = -2.5;
          J.thighL.rotation.x = 0.4; J.thighR.rotation.x = -0.3; J.kneeL.rotation.x = J.kneeR.rotation.x = 0.9;
          J.spine.rotation.x = 0.3;
          J.jaw.rotation.x = 0.7;
        }
        break;
      case ES_CHARGE: {
        const wind = v.type === EnemyType.Boss ? 0.9 : 0.7;
        if (t < wind) {
          J.spine.rotation.x = -0.35; J.neck.rotation.x = -0.6; J.jaw.rotation.x = 0.8;
          J.shoulderL.rotation.z = 1.0; J.shoulderR.rotation.z = -1.0;
        } else {
          v.phase += dt * 10;
          J.spine.rotation.x = 0.65;
          J.shoulderL.rotation.x = J.shoulderR.rotation.x = 0.7;
          J.neck.rotation.x = -0.5;
        }
        break;
      }
      case ES_SLAM: {
        const wind = 1.1;
        const k = Math.min(1, t / wind);
        const s = t > wind ? Math.min(1, (t - wind) / 0.2) : 0;
        J.shoulderL.rotation.x = J.shoulderR.rotation.x = -3.0 * k + s * 3.0;
        J.spine.rotation.x = -0.3 * k + s * 0.8;
        J.hips.position.y = legH - s * 0.4;
        J.jaw.rotation.x = 0.3 + k * 0.5;
        break;
      }
      case ES_THROW: {
        const k = Math.min(1, t / 0.9);
        const s = t > 0.9 ? Math.min(1, (t - 0.9) / 0.2) : 0;
        J.shoulderR.rotation.x = -2.8 * k + s * 2.2;
        J.spine.rotation.y = -0.6 * k + s * 1.0;
        break;
      }
      case ES_ROAR:
        J.spine.rotation.x = -0.35;
        J.neck.rotation.x = -0.7;
        J.jaw.rotation.x = 0.9;
        J.shoulderL.rotation.z = 1.3; J.shoulderR.rotation.z = -1.3;
        J.shoulderL.rotation.x = J.shoulderR.rotation.x = -0.3;
        break;
      case ES_RETREAT:
        J.spine.rotation.x = -0.1;
        break;
    }

    // ---------------- smooth transitions: every joint eases towards the new target pose
    const P = v.prev;
    const slow = v.state === ES_FALL || v.sinceFall < 0.6;
    const quick = v.state === ES_ATTACK || v.state === ES_LEAP || v.state === ES_TEAR || (special && (v.state === ES_SPECIAL || v.state === ES_WIND));
    const rate = slow ? 7 : quick ? 24 : 15;
    const kb = v.posed ? 1 - Math.exp(-dt * rate) : 1;
    for (let i = 0; i < JOINTS.length; i++) {
      const o = J[JOINTS[i]].rotation;
      const b = i * 3;
      o.x = P[b] + (o.x - P[b]) * kb; o.y = P[b + 1] + (o.y - P[b + 1]) * kb; o.z = P[b + 2] + (o.z - P[b + 2]) * kb;
      P[b] = o.x; P[b + 1] = o.y; P[b + 2] = o.z;
    }
    const hb = JOINTS.length * 3;
    const hy = J.hips.position.y, hz = J.hips.position.z;
    J.hips.position.y = P[hb] + (hy - P[hb]) * kb; J.hips.position.z = P[hb + 1] + (hz - P[hb + 1]) * kb;
    P[hb] = J.hips.position.y; P[hb + 1] = J.hips.position.z;
    v.posed = true;

    J.jaw.rotation.x += v.jawOpen;

    // ---------------- hit reactions (springs, applied on top)
    v.flinch *= Math.exp(-dt * 9);
    v.flinchHead *= Math.exp(-dt * 8);
    v.armFlinchL *= Math.exp(-dt * 7);
    v.armFlinchR *= Math.exp(-dt * 7);
    v.legFlinch *= Math.exp(-dt * 6);
    J.spine.rotation.x -= v.flinch;
    J.spine.rotation.z += v.flinch * v.flinchSide * 0.5;
    J.neck.rotation.x -= v.flinchHead;
    J.neck.rotation.z += v.flinchHead * v.flinchHeadSide * 0.6;
    J.shoulderL.rotation.x += v.armFlinchL; J.shoulderL.rotation.z += v.armFlinchL * 0.4;
    J.shoulderR.rotation.x += v.armFlinchR; J.shoulderR.rotation.z -= v.armFlinchR * 0.4;
    if (v.legFlinch > 0.01 && !crawling) {
      J.hips.position.y -= v.legFlinch * 0.12;
      (v.legSide > 0 ? J.kneeL : J.kneeR).rotation.x += v.legFlinch * 0.9;
      J.hips.rotation.z += v.legSide * v.legFlinch * 0.25;
    }
    // boss phases: cores intensify
    if (v.cores.length) {
      const p3 = (v.flags & EF_PHASE3) !== 0, p2 = (v.flags & EF_PHASE2) !== 0;
      const pulse = 1 + Math.sin(now * (p3 ? 0.02 : 0.006)) * 0.25;
      const c = p3 ? [4, 0.4, 0.2] : p2 ? [4, 1.0, 0.25] : [3.2, 1.5, 0.3];
      for (const m of v.cores) {
        (m.material as THREE.MeshBasicMaterial).color.setRGB(c[0] * pulse, c[1] * pulse, c[2] * pulse);
        m.scale.setScalar(pulse);
      }
    }
    // ---------------- the team fell: every zombie still on its feet dances (a random dance each, the same on all clients)
    if (this.partyTime !== null && !crawling && legs === 0 && v.type !== EnemyType.Crawler && v.state !== ES_FALL && v.state !== ES_SPAWN && v.state !== ES_VENT) {
      const zd = zombieDance(v.id);
      const clip = danceClip(zd.dance);
      if (clip) {
        const w = Math.min(1, this.partyTime / 0.6);
        poseDance(r, clip, this.partyTime + zd.offset * clip.duration, w * w * (3 - 2 * w));
      }
    }
  }

  /** Seconds since the game was lost (zombies dance), or null while the game is on. */
  partyTime: number | null = null;

  /** Attack wind-up of a creature this round (the same numbers the simulation uses). */
  private windup(type: EnemyType) {
    return ENEMY_DEFS[type].windup * aggression(this.round).windup;
  }

  /** creatures holding a survivor right now (from the players' snapshot), set by the game every frame */
  holders = new Set<number>();

  getView(id: number) {
    return this.views.get(id);
  }

  /** Position of a joint for attaching effects (approximate world point). */
  headPos(id: number): THREE.Vector3 | null {
    const v = this.views.get(id);
    if (!v) return null;
    return v.rig.joints.neck.localToWorld(new THREE.Vector3(0, v.rig.dims.neck + v.rig.dims.head * 0.5, 0));
  }

  /** Physical reaction to a hit, depending on the body part and the direction of the shot. */
  onHit(id: number, region: number, part: number, dmg: number, x: number, z: number, fromX: number, fromZ: number) {
    const v = this.views.get(id);
    if (!v) return;
    const dx = x - fromX, dz = z - fromZ;
    const l = Math.hypot(dx, dz) || 1;
    // shot direction relative to the body: side component decides which way it twists
    const yaw = v.root.rotation.y;
    const side = (dx / l) * Math.cos(yaw) - (dz / l) * Math.sin(yaw);
    const big = dmg > 60;
    v.lastPart = part;
    if (part === Part.Head || part === Part.Neck || region === 1) {
      v.flinchHead = Math.min(0.9, v.flinchHead + (big ? 0.65 : 0.32));
      v.flinchHeadSide = side > 0 ? -1 : 1;
    } else if (part >= Part.UpperArmL && part <= Part.HandR) {
      if (part % 2 === 0) v.armFlinchL = Math.min(1.2, v.armFlinchL + (big ? 0.8 : 0.45));
      else v.armFlinchR = Math.min(1.2, v.armFlinchR + (big ? 0.8 : 0.45));
      v.flinch = Math.min(0.6, v.flinch + 0.06);
      v.flinchSide = part % 2 === 0 ? 1 : -1;
    } else if (part >= Part.ThighL) {
      v.legFlinch = Math.min(1, v.legFlinch + (big ? 0.7 : 0.4));
      v.legSide = part % 2 === 0 ? 1 : -1;
    } else {
      v.flinch = Math.min(0.6, v.flinch + (big ? 0.35 : 0.15));
      v.flinchSide = side > 0 ? -1 : 1;
    }
    if (part < 0 && dmg > 0) this.fx.bloodHit(x, v.root.position.y + 1.1, z, dx / l, 0.1, dz / l, Math.min(6, dmg / 40));
  }

  onKill(id: number, region: number, ix: number, iy: number, iz: number, explosive: boolean, weaponForce: number, cutMask = 0, part = -1) {
    const v = this.views.get(id);
    if (!v) return;
    this.views.delete(id);
    this.marks.remove(id);
    this.coats.remove(id);
    v.shadow.removeFromParent();
    v.root.updateMatrixWorld(true);
    const l = Math.hypot(ix, iy, iz) || 1;
    const force = explosive ? 9 : weaponForce;
    const imp = new THREE.Vector3((ix / l) * force, (explosive ? 6 : 1.5) + (iy / l) * force * 0.3, (iz / l) * force);
    const headPos = this.headPos(id) ?? v.root.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    const cut: { head?: boolean; armL?: boolean; armR?: boolean; legL?: boolean; legR?: boolean } = {};
    const J = v.rig.joints;
    const d = v.rig.dims;
    const neckStump = () => { v.bleeders.push(this.gore.stump(J.spine, [0, d.torso + d.neck * 0.3, 0.01], d.armW * 0.55, false)); };
    if (cutMask & bit(Part.Head)) {
      // head bursts
      J.neck.scale.setScalar(0.001);
      neckStump();
      this.fx.gibs(headPos.x, headPos.y, headPos.z, 12, 4.5, ix / l, iz / l);
      this.fx.bloodHit(headPos.x, headPos.y, headPos.z, ix / l, 0.3, iz / l, 14);
    } else if (cutMask & bit(Part.Neck)) {
      // decapitated: the head flies off as its own body
      const head = this.pieces.spawn(J.neck, id, new THREE.Vector3((ix / l) * 4, 3.5, (iz / l) * 4), 12);
      this.gore.stump(head, [0, 0, 0], d.armW * 0.5, true);
      J.neck.scale.setScalar(0.001);
      neckStump();
      this.fx.bloodHit(headPos.x, headPos.y, headPos.z, ix / l, 0.5, iz / l, 10);
    }
    const limb = (p: number, key: 'armL' | 'armR' | 'legL' | 'legR') => {
      if (!(cutMask & bit(p)) || (v.severed & bit(p))) return;
      cut[key] = true;
      const lay = v.layout[p];
      if (lay.stump) v.bleeders.push(this.gore.stump(J[lay.stump.joint], lay.stump.pos, lay.stump.r, lay.stump.down, lay.stump.side));
    };
    limb(Part.UpperArmL, 'armL'); limb(Part.UpperArmR, 'armR'); limb(Part.ThighL, 'legL'); limb(Part.ThighR, 'legR');
    if (explosive) this.fx.gibs(v.root.position.x, v.root.position.y + 1, v.root.position.z, 14, 6);
    if (v.type === EnemyType.Boss) {
      for (let k = 0; k < 4; k++) this.fx.gibs(v.root.position.x, v.root.position.y + 1 + k * 0.6, v.root.position.z, 14, 7);
    }
    if (v.state === ES_VENT && !v.root.visible) { v.root.removeFromParent(); this.decals.removeOwner(id); return; }
    // the Inchado does not fall: it staggers, kneels and swells until it bursts (the server's 'burst' ends it)
    if (v.type === EnemyType.Bloater) { this.swelling.push({ id, v, t: 0 }); return; }
    // the Hospedeiro's parasites have torn their way out
    if (v.type === EnemyType.Host) for (let i = 0; i < HOST_BULGES; i++) (J as unknown as Record<string, THREE.Group>)[EXTRA.bulge + i]?.scale.setScalar(0.001);
    // the last hit decides how the body is thrown: head snaps back, legs get swept
    if (part === Part.Head) imp.y += 1;
    if (part >= Part.ThighL) imp.y -= 0.5;
    const rd = new Ragdoll(v.rig, this.world, this.group, imp, cut);
    v.root.removeFromParent();
    this.ragdolls.push({ r: rd, id });
    // blood pool where it falls
    setTimeout(() => this.fx.splat(rd.pos[0], rd.pos[2], 1.2 + Math.random() * 0.8), 700);
  }

  // ------------------------------------------------------------------ special deaths and abilities

  private updateSwelling(dt: number) {
    for (let i = this.swelling.length - 1; i >= 0; i--) {
      const w = this.swelling[i];
      w.t += dt;
      const J = w.v.rig.joints, d = w.v.rig.dims, legH = d.thigh + d.shin;
      const k = Math.min(1, w.t / 0.8), q = Math.sin(w.t * 45) * 0.05 * k;
      // buckles to its knees, arms out, the belly stretching and heaving (a clear "get away" moment)
      J.hips.position.y = legH * (1 - 0.42 * Math.min(1, w.t * 3));
      J.thighL.rotation.set(-1.3 * Math.min(1, w.t * 3), 0, 0.2); J.thighR.rotation.set(-1.3 * Math.min(1, w.t * 3), 0, -0.2);
      J.kneeL.rotation.x = J.kneeR.rotation.x = 2.1 * Math.min(1, w.t * 3);
      J.spine.rotation.set(-0.35 * k + q, 0, q);
      J.neck.rotation.x = -0.7 * k; J.jaw.rotation.x = 0.4 + 0.7 * k;
      J.shoulderL.rotation.set(-0.5, 0, 0.9 + q * 3); J.shoulderR.rotation.set(-0.5, 0, -0.9 - q * 3);
      const b = (J as unknown as Record<string, THREE.Group>)[EXTRA.belly];
      if (b) { const g = 1 + 0.75 * k * k; b.scale.set(g + q, g - q, g + q * 0.5); }
      if (w.t > 2.5) this.endSwell(i); // the burst never came (missed packet): it just collapses
    }
  }

  private endSwell(i: number) {
    const w = this.swelling[i];
    this.swelling.splice(i, 1);
    w.v.root.removeFromParent();
    this.decals.removeOwner(w.id);
  }

  /** An Inchado burst at (x, z): removes its swollen body. */
  burst(x: number, z: number) {
    let best = -1, bd = 3;
    for (let i = 0; i < this.swelling.length; i++) {
      const p = this.swelling[i].v.root.position;
      const dd = Math.hypot(p.x - x, p.z - z);
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best >= 0) this.endSwell(best);
  }

  /** The Aberração's arm shot out towards (x, z); `p` is the survivor it caught (-1: missed). */
  lash(id: number, x: number, z: number, p: number) {
    const mesh = new THREE.Mesh(this.lashGeo, this.lashMat);
    mesh.castShadow = false;
    mesh.visible = false;
    this.group.add(mesh);
    this.lashes.push({ id, mesh, x, z, p, t: 0 });
  }

  /** Lashes follow the reaching hand and the caught survivor (positions from the game). */
  updateLashes(dt: number, playerPos: (id: number) => THREE.Vector3 | null) {
    const from = new THREE.Vector3(), to = new THREE.Vector3();
    for (let i = this.lashes.length - 1; i >= 0; i--) {
      const l = this.lashes[i];
      l.t += dt;
      const v = this.views.get(l.id);
      const held = l.p >= 0 && this.holders.has(l.id);
      const life = l.p >= 0 ? (held || l.t < 0.5 ? 3 : 0) : 0.45;
      if (!v || l.t > life || l.t > 3) { l.mesh.removeFromParent(); this.lashes.splice(i, 1); continue; }
      const J = v.rig.joints;
      const hand = J.wristR.scale.x > 0.01 ? J.wristR : J.wristL;
      hand.updateWorldMatrix(true, false);
      hand.getWorldPosition(from);
      const pp = l.p >= 0 ? playerPos(l.p) : null;
      if (pp) to.copy(pp).setY(pp.y - 0.4); else to.set(l.x, from.y, l.z);
      // shoots out over the arm's travel time, snaps back when it misses
      const out = Math.min(1, l.t / 0.3) * (l.p < 0 ? Math.max(0, 1 - Math.max(0, l.t - 0.3) / 0.15) : 1);
      const len = from.distanceTo(to) * out;
      if (len < 0.05) { l.mesh.visible = false; continue; }
      l.mesh.visible = true;
      l.mesh.position.copy(from);
      l.mesh.lookAt(to);
      l.mesh.scale.set(1, 1, len);
    }
  }

  count() { return this.views.size; }
  positions() { return [...this.views.values()].map((v) => v.root.position); }
}

export { joint };
