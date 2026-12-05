import * as THREE from 'three';
import { ENEMY_DEFS, EnemyType } from '../../shared/enemies';
import type { MapData } from '../../shared/mapgen';
import {
  EF_CRAWLING, EF_PHASE2, EF_PHASE3, EF_RUNNER, ES_ATTACK, ES_CHARGE, ES_LEAP, ES_RETREAT, ES_ROAR, ES_SLAM, ES_SPAWN, ES_STAGGER, ES_THROW, ES_VENT,
} from '../../shared/protocol';
import type { World } from '../../shared/world';
import type { Effects } from './effects';
import type { Materials } from './materials';
import { HUMAN, Ragdoll, buildHumanoid, joint, rbox, resetPose, type Rig, type RigDims, type RigMaterials } from './rig';

const DIMS: Record<number, RigDims> = {
  [EnemyType.Common]: HUMAN,
  [EnemyType.Brute]: { thigh: 0.6, shin: 0.6, torso: 0.95, neck: 0.1, head: 0.3, upperArm: 0.55, foreArm: 0.58, shoulderW: 0.95, hipW: 0.45, torsoW: 0.92, torsoD: 0.58, limbW: 0.3, armW: 0.27, headW: 0.3 },
  [EnemyType.Leaper]: { thigh: 0.46, shin: 0.5, torso: 0.5, neck: 0.12, head: 0.24, upperArm: 0.38, foreArm: 0.42, shoulderW: 0.36, hipW: 0.18, torsoW: 0.3, torsoD: 0.18, limbW: 0.1, armW: 0.08, headW: 0.2 },
  [EnemyType.Crawler]: { thigh: 0.38, shin: 0.38, torso: 0.58, neck: 0.1, head: 0.25, upperArm: 0.42, foreArm: 0.45, shoulderW: 0.42, hipW: 0.22, torsoW: 0.38, torsoD: 0.24, limbW: 0.12, armW: 0.1, headW: 0.23 },
  [EnemyType.Hunter]: { thigh: 0.47, shin: 0.48, torso: 0.58, neck: 0.08, head: 0.25, upperArm: 0.32, foreArm: 0.33, shoulderW: 0.4, hipW: 0.2, torsoW: 0.36, torsoD: 0.2, limbW: 0.13, armW: 0.1, headW: 0.22 },
  [EnemyType.Boss]: { thigh: 0.8, shin: 0.8, torso: 1.25, neck: 0.12, head: 0.42, upperArm: 0.75, foreArm: 0.82, shoulderW: 1.45, hipW: 0.62, torsoW: 1.25, torsoD: 0.78, limbW: 0.44, armW: 0.42, headW: 0.42 },
};

const SHIRTS = [0x2b3442, 0x4a4a32, 0x553030, 0x3a3a3a, 0x6b6150, 0x1f2a26, 0x8a8a84];
const PANTS = [0x23262e, 0x3d3a2e, 0x1a1a1a, 0x2f3d4d];
const SKINS = [0x9aa392, 0x8c9a86, 0xa8a088, 0x7e8a80];

interface View {
  id: number;
  type: EnemyType;
  rig: Rig;
  root: THREE.Group;
  shadow: THREE.Mesh;
  phase: number;
  speed: number;
  lastX: number; lastZ: number;
  state: number;
  stateT: number;
  flags: number;
  variant: number;
  flinch: number;
  flinchHead: number;
  flinchSide: number;
  seen: boolean;
  spawnKind: string;
  spawnNx: number; spawnNz: number;
  lostArm: 0 | 1 | 2;
  cores: THREE.Mesh[];
  hpFrac: number;
  growl: number;
}

export class EnemyViews {
  readonly group = new THREE.Group();
  private views = new Map<number, View>();
  private ragdolls: Ragdoll[] = [];
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  private eyeMats: Record<number, THREE.MeshBasicMaterial>;
  private shadowGeo: THREE.PlaneGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  onGrowl: ((v: { id: number; type: number; x: number; y: number; z: number }) => void) | null = null;

  constructor(private M: Materials, private world: World, private fx: Effects, private map: MapData) {
    this.eyeMats = {
      [EnemyType.Common]: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.4, 2.0), toneMapped: false }),
      [EnemyType.Brute]: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6), toneMapped: false }),
      [EnemyType.Leaper]: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 3, 0.6), toneMapped: false }),
      [EnemyType.Crawler]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.2), toneMapped: false }),
      [EnemyType.Hunter]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.25, 0.15), toneMapped: false }),
      [EnemyType.Boss]: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.6, 0.3), toneMapped: false }),
    };
    this.shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: M.sprites.glow, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.NormalBlending });
    this.shadowMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D( map, vMapUv ); diffuseColor = vec4(0.0, 0.0, 0.0, sampledDiffuseColor.r * opacity);');
    };
  }

  private tinted(base: THREE.MeshStandardMaterial, color: number, key: string) {
    const k = key + color;
    let m = this.matCache.get(k);
    if (!m) { m = base.clone(); m.color = new THREE.Color(color); this.matCache.set(k, m); }
    return m;
  }

  private build(type: EnemyType, variant: number): { rig: Rig; cores: THREE.Mesh[] } {
    const M = this.M;
    const d = DIMS[type];
    const skinCol = SKINS[variant % SKINS.length];
    const rm: RigMaterials = {
      skin: this.tinted(M.skin, skinCol, 'skin'),
      shirt: this.tinted(M.fabric, SHIRTS[variant % SHIRTS.length], 'shirt'),
      pants: this.tinted(M.fabric, PANTS[(variant >> 2) % PANTS.length], 'pants'),
      shoes: M.rubber,
      eyes: this.eyeMats[type],
      hair: variant % 3 === 0 ? undefined : this.tinted(M.fabric, 0x1a1612, 'hair'),
    };
    const cores: THREE.Mesh[] = [];
    let rig: Rig;
    switch (type) {
      case EnemyType.Brute: {
        rm.skin = this.tinted(M.skin, 0x5d655a, 'skin');
        rm.shirt = this.tinted(M.skin, 0x4a4f48, 'skin');
        rm.pants = this.tinted(M.fabric, 0x262622, 'pants');
        rig = buildHumanoid(d, rm, { torn: true });
        const J = rig.joints;
        const armor = M.darkMetal;
        const plate = (parent: THREE.Object3D, w: number, h: number, dd: number, x: number, y: number, z: number, rx = 0) => {
          const m = new THREE.Mesh(rbox(w, h, dd, 0.03), armor);
          m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; parent.add(m);
        };
        for (let k = 0; k < 3; k++) plate(J.spine, d.torsoW * 0.9, 0.18, 0.06, 0, d.torso * (0.35 + k * 0.22), d.torsoD * 0.56, -0.05);
        plate(J.spine, d.torsoW * 1.05, 0.12, d.torsoD * 1.2, 0, d.torso * 1.0, 0);
        plate(J.shoulderL, d.armW * 1.7, 0.18, d.armW * 1.7, 0, 0.02, 0);
        plate(J.shoulderR, d.armW * 1.7, 0.18, d.armW * 1.7, 0, 0.02, 0);
        plate(J.elbowL, d.armW * 1.25, d.foreArm * 0.6, d.armW * 1.25, 0, -d.foreArm * 0.45, 0);
        plate(J.elbowR, d.armW * 1.25, d.foreArm * 0.6, d.armW * 1.25, 0, -d.foreArm * 0.45, 0);
        plate(J.neck, d.headW * 1.1, d.head * 0.45, 0.05, 0, d.neck + d.head * 0.3, d.headW * 0.53);
        // chains / straps
        const strap = new THREE.Mesh(rbox(0.06, d.torso * 1.1, d.torsoD * 1.15, 0.02), M.rust);
        strap.position.set(d.torsoW * 0.2, d.torso * 0.55, 0); strap.rotation.z = 0.5; J.spine.add(strap);
        break;
      }
      case EnemyType.Leaper: {
        rm.shirt = rm.skin;
        rig = buildHumanoid(d, rm, { torn: true });
        const J = rig.joints;
        for (const el of [J.elbowL, J.elbowR]) {
          for (let k = -1; k <= 1; k++) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.2, 5), M.bark);
            c.position.set(k * 0.03, -d.foreArm - 0.18, 0.02); c.rotation.x = Math.PI; el.add(c);
          }
        }
        // exposed spine ridge
        for (let k = 0; k < 5; k++) {
          const s = new THREE.Mesh(rbox(0.05, 0.06, 0.08, 0.02), M.bark);
          s.position.set(0, d.torso * (0.2 + k * 0.17), -d.torsoD * 0.55); J.spine.add(s);
        }
        break;
      }
      case EnemyType.Crawler: {
        rm.shirt = this.tinted(M.skin, 0x6e6a5c, 'skin');
        rig = buildHumanoid(d, rm, { torn: true });
        const J = rig.joints;
        for (let k = 0; k < 6; k++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 5), M.bark);
          sp.position.set(0, d.torso * (0.15 + k * 0.15), -d.torsoD * 0.6); sp.rotation.x = -Math.PI / 2 - 0.4; J.spine.add(sp);
        }
        break;
      }
      case EnemyType.Hunter: {
        rm.shirt = this.tinted(M.fabric, 0x1b1d1f, 'cloak');
        rm.pants = this.tinted(M.fabric, 0x15161a, 'pants');
        rm.hair = undefined;
        rig = buildHumanoid(d, rm);
        const J = rig.joints;
        const hood = new THREE.Mesh(rbox(d.headW * 1.35, d.head * 1.1, d.headW * 1.35, 0.06), rm.shirt);
        hood.position.set(0, d.neck + d.head * 0.55, -0.03); J.neck.add(hood);
        const cloak = new THREE.Mesh(rbox(d.torsoW * 1.1, d.torso * 1.2, 0.04, 0.01), rm.shirt);
        cloak.position.set(0, d.torso * 0.3, -d.torsoD * 0.6); cloak.rotation.x = 0.12; J.spine.add(cloak);
        for (const el of [J.elbowL, J.elbowR]) {
          const blade = new THREE.Mesh(rbox(0.02, 0.6, 0.07, 0.005), M.gunMetal);
          blade.position.set(0, -d.foreArm - 0.25, 0.04); el.add(blade);
        }
        break;
      }
      case EnemyType.Boss: {
        rm.skin = this.tinted(M.skin, 0x4d4a44, 'skin');
        rm.shirt = rm.skin;
        rm.pants = this.tinted(M.skin, 0x3a3833, 'skin');
        rm.hair = undefined;
        rig = buildHumanoid(d, rm, { torn: true });
        const J = rig.joints;
        const armor = M.darkMetal;
        const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
          const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; parent.add(m); return m;
        };
        for (let k = 0; k < 4; k++) add(J.spine, rbox(d.torsoW * 1.05, 0.2, d.torsoD * 1.15, 0.04), armor, 0, d.torso * (0.2 + k * 0.24), 0);
        add(J.shoulderL, rbox(d.armW * 2, 0.3, d.armW * 2, 0.05), armor, 0, 0.05, 0);
        add(J.shoulderR, rbox(d.armW * 2, 0.3, d.armW * 2, 0.05), armor, 0, 0.05, 0);
        for (const s of [-1, 1]) {
          add(J.neck, new THREE.ConeGeometry(0.08, 0.55, 6), M.bark, s * d.headW * 0.45, d.neck + d.head * 0.95, 0, -0.3, s * 0.6);
          for (let k = 0; k < 3; k++) add(s > 0 ? J.shoulderL : J.shoulderR, new THREE.ConeGeometry(0.07, 0.4, 5), M.bark, (k - 1) * 0.15, 0.3, 0, 0, 0);
        }
        for (let k = 0; k < 7; k++) add(J.spine, new THREE.ConeGeometry(0.08, 0.5, 5), M.bark, 0, d.torso * (0.15 + k * 0.13), -d.torsoD * 0.62, -Math.PI / 2 - 0.5, 0);
        const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.4, 0.25), toneMapped: false });
        // weak points: front (chest) and back cores — must match server hitbox heights
        const front = add(J.spine, new THREE.SphereGeometry(0.32, 16, 12), coreMat, 0, 2.05 - (d.thigh + d.shin) - 0.06, d.torsoD * 0.52);
        const back = add(J.spine, new THREE.SphereGeometry(0.32, 16, 12), coreMat, 0, 2.35 - (d.thigh + d.shin) - 0.06, -d.torsoD * 0.55);
        cores.push(front, back);
        break;
      }
      default:
        rig = buildHumanoid(d, rm, { torn: variant % 2 === 0 });
        if (variant % 5 === 1) {
          // lab coat variant
          const coat = new THREE.Mesh(rbox(d.torsoW * 1.08, d.torso * 0.9, d.torsoD * 1.15, 0.02), this.tinted(M.fabric, 0xb8b6ad, 'coat'));
          coat.position.set(0, d.torso * 0.35, 0); rig.joints.spine.add(coat);
        }
    }
    rig.root.traverse((o) => { o.frustumCulled = true; });
    return { rig, cores };
  }

  /** Synchronise with interpolated snapshot entries. */
  sync(list: number[][], dt: number, cam: THREE.Vector3) {
    for (const v of this.views.values()) v.seen = false;
    for (const e of list) {
      const [id, type, x, y, z, yaw, hp, state, flags, animRaw] = e;
      let v = this.views.get(id);
      if (!v) v = this.create(id, type as EnemyType, x, z, state, animRaw < 0 ? -1 - animRaw : animRaw);
      v.seen = true;
      v.hpFrac = hp / 1000;
      if (state !== v.state) { v.state = state; v.stateT = 0; }
      v.flags = flags;
      v.root.position.set(x, y, z);
      v.root.rotation.y = yaw;
      const dist = Math.hypot(x - cam.x, z - cam.z);
      const sp = Math.hypot(x - v.lastX, z - v.lastZ) / Math.max(dt, 1e-4);
      v.speed += (Math.min(sp, 12) - v.speed) * Math.min(1, dt * 8);
      v.lastX = x; v.lastZ = z;
      v.stateT += dt;
      v.root.visible = state !== ES_VENT || v.stateT < 0.3;
      if (dist < 60) this.animate(v, dt);
      v.shadow.position.set(x, this.world.floorAt(x, z) + 0.02, z);
      v.shadow.visible = v.root.visible;
      // ambient growls
      v.growl -= dt;
      if (v.growl <= 0) {
        v.growl = 2.5 + Math.random() * 5;
        if (dist < 25) this.onGrowl?.({ id, type, x, y: y + 1.5, z });
      }
    }
    for (const [id, v] of this.views) {
      if (!v.seen) { this.disposeView(v); this.views.delete(id); }
    }
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const r = this.ragdolls[i];
      r.update(dt);
      if (r.age > 9) r.group.position.y -= dt * 0.25;
      if (r.age > 12 || (this.ragdolls.length > 14 && i === 0)) { r.dispose(); this.ragdolls.splice(i, 1); }
    }
  }

  private create(id: number, type: EnemyType, x: number, z: number, state: number, variant: number): View {
    const { rig, cores } = this.build(type, variant);
    const root = new THREE.Group();
    root.add(rig.root);
    this.group.add(root);
    const def = ENEMY_DEFS[type];
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.scale.setScalar(def.radius * 4.2);
    this.group.add(shadow);
    // which kind of spawner did it come from?
    let spawnKind = 'none', snx = 0, snz = 0;
    if (state === ES_SPAWN) {
      let best = 3;
      for (const s of this.map.spawners) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < best) { best = d; spawnKind = s.kind; snx = s.nx; snz = s.nz; }
      }
    }
    const v: View = {
      id, type, rig, root, shadow, phase: Math.random() * 6, speed: 0, lastX: x, lastZ: z, state, stateT: 0, flags: 0, variant,
      flinch: 0, flinchHead: 0, flinchSide: 0, seen: true, spawnKind, spawnNx: snx, spawnNz: snz, lostArm: 0, cores, hpFrac: 1, growl: Math.random() * 3,
    };
    this.views.set(id, v);
    return v;
  }

  private disposeView(v: View) {
    v.root.removeFromParent();
    v.shadow.removeFromParent();
  }

  private animate(v: View, dt: number) {
    const r = v.rig;
    const J = r.joints;
    const d = r.dims;
    resetPose(r);
    const legH = d.thigh + d.shin;
    const runner = (v.flags & EF_RUNNER) !== 0;
    const crawling = (v.flags & EF_CRAWLING) !== 0;
    const sp = v.speed;
    const stride = v.type === EnemyType.Boss ? 0.9 : v.type === EnemyType.Brute ? 1.1 : 1.6;
    v.phase += dt * (sp / stride) * Math.PI * (v.type === EnemyType.Boss ? 0.8 : 1);
    const ph = v.phase;
    const amp = Math.min(1, sp / 2.5);
    const t = v.stateT;
    const twitch = Math.sin(performance.now() * 0.013 + v.id) > 0.97 ? 0.3 : 0;

    // base locomotion
    const walk = () => {
      const a = (runner ? 0.85 : 0.5) * amp;
      J.thighL.rotation.x = -Math.sin(ph) * a;
      J.thighR.rotation.x = Math.sin(ph) * a;
      J.kneeL.rotation.x = Math.max(0, Math.sin(ph - 1.2)) * a * 1.6 + 0.05;
      J.kneeR.rotation.x = Math.max(0, -Math.sin(ph - 1.2)) * a * 1.6 + 0.05;
      J.hips.position.y = legH - Math.abs(Math.cos(ph)) * 0.05 * amp - (runner ? 0.05 : 0);
      J.hips.rotation.y = Math.sin(ph) * 0.12 * amp;
      J.hips.rotation.z = Math.sin(ph) * 0.05 * amp + (v.variant % 3 === 1 ? 0.08 : 0);
      J.spine.rotation.y = -Math.sin(ph) * 0.15 * amp;
      J.neck.rotation.z = Math.sin(ph * 0.5 + v.id) * 0.15 + twitch;
      J.neck.rotation.x = 0.1 + Math.sin(ph) * 0.05;
      J.jaw.rotation.x = 0.15 + Math.max(0, Math.sin(performance.now() * 0.004 + v.id)) * 0.3;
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
      }
    };

    if (v.type === EnemyType.Crawler || crawling) {
      // quadruped / dragging gait
      const low = v.type === EnemyType.Crawler ? 0.62 : 0.28;
      J.hips.position.y = low;
      J.spine.rotation.x = 1.45;
      J.neck.rotation.x = -1.2 + Math.sin(ph) * 0.1;
      J.jaw.rotation.x = 0.3 + Math.sin(performance.now() * 0.01) * 0.1;
      J.shoulderL.rotation.x = -1.45 + Math.sin(ph) * 0.7 * amp;
      J.shoulderR.rotation.x = -1.45 - Math.sin(ph) * 0.7 * amp;
      J.elbowL.rotation.x = 0.5 + Math.max(0, Math.sin(ph)) * 0.6;
      J.elbowR.rotation.x = 0.5 + Math.max(0, -Math.sin(ph)) * 0.6;
      if (v.type === EnemyType.Crawler) {
        J.thighL.rotation.x = -1.0 - Math.sin(ph) * 0.5 * amp;
        J.thighR.rotation.x = -1.0 + Math.sin(ph) * 0.5 * amp;
        J.kneeL.rotation.x = 1.9; J.kneeR.rotation.x = 1.9;
      } else {
        J.thighL.visible = J.thighR.visible = false;
      }
      if (v.state === ES_ATTACK) { J.shoulderL.rotation.x = -2.2 + Math.sin(t * 20) * 0.4; J.neck.rotation.x = -1.4; J.jaw.rotation.x = 0.6; }
      if (v.state === ES_VENT) { J.hips.position.y = low - t * 2; }
    } else {
      J.thighL.visible = J.thighR.visible = true;
      walk();
    }

    const def = ENEMY_DEFS[v.type];
    switch (v.state) {
      case ES_SPAWN: {
        const dur = v.type === EnemyType.Boss ? 3 : 1.5;
        const k = Math.min(1, t / dur);
        if (v.type === EnemyType.Boss) {
          // rises from the ground with a roar
          J.hips.position.y = legH * (0.2 + 0.8 * k);
          J.spine.rotation.x = -0.4 * (1 - k);
          J.shoulderL.rotation.z = 1.2; J.shoulderR.rotation.z = -1.2;
          J.neck.rotation.x = -0.5; J.jaw.rotation.x = 0.7;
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
        const wind = def.windup;
        if (v.type === EnemyType.Brute) {
          const k = Math.min(1, t / wind);
          const s = t > wind ? Math.min(1, (t - wind) / 0.25) : 0;
          J.shoulderL.rotation.x = J.shoulderR.rotation.x = -2.8 * k + s * 2.6;
          J.elbowL.rotation.x = J.elbowR.rotation.x = -0.5;
          J.spine.rotation.x = -0.2 * k + s * 0.7;
          J.hips.position.y = legH - s * 0.25;
        } else if (v.type === EnemyType.Hunter) {
          const s = Math.min(1, t / (wind + 0.2));
          J.shoulderR.rotation.x = -2.4 + s * 2.4; J.shoulderL.rotation.x = -0.6 - s * 1.5;
          J.spine.rotation.y = 0.6 - s * 1.2;
        } else {
          const k = Math.min(1, t / wind);
          const s = t > wind ? Math.min(1, (t - wind) / 0.2) : 0;
          const side = v.id % 2 ? J.shoulderL : J.shoulderR;
          side.rotation.x = -1.4 - k * 1.4 + s * 2.4;
          (side === J.shoulderL ? J.shoulderR : J.shoulderL).rotation.x = -1.2 - k * 0.6 + s * 0.6;
          J.spine.rotation.x = 0.1 + s * 0.45;
          J.jaw.rotation.x = 0.2 + k * 0.5;
          J.neck.rotation.x = -0.2 + s * 0.4;
        }
        break;
      }
      case ES_STAGGER:
        J.spine.rotation.x -= 0.35 * Math.max(0, 1 - t * 3);
        J.neck.rotation.x -= 0.4 * Math.max(0, 1 - t * 3);
        break;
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
    // hit reactions (springs)
    v.flinch *= Math.exp(-dt * 9);
    v.flinchHead *= Math.exp(-dt * 8);
    J.spine.rotation.x -= v.flinch;
    J.spine.rotation.z += v.flinch * v.flinchSide * 0.5;
    J.neck.rotation.x -= v.flinchHead;
    if (v.lostArm === 1) J.elbowL.scale.setScalar(0.001);
    if (v.lostArm === 2) J.elbowR.scale.setScalar(0.001);
    // boss phases: cores intensify
    if (v.cores.length) {
      const p3 = (v.flags & EF_PHASE3) !== 0, p2 = (v.flags & EF_PHASE2) !== 0;
      const pulse = 1 + Math.sin(performance.now() * (p3 ? 0.02 : 0.006)) * 0.25;
      const c = p3 ? [4, 0.4, 0.2] : p2 ? [4, 1.0, 0.25] : [3.2, 1.5, 0.3];
      for (const m of v.cores) {
        (m.material as THREE.MeshBasicMaterial).color.setRGB(c[0] * pulse, c[1] * pulse, c[2] * pulse);
        m.scale.setScalar(pulse);
      }
    }
  }

  getView(id: number) {
    return this.views.get(id);
  }

  /** Position of a joint for attaching effects (approximate world point). */
  headPos(id: number): THREE.Vector3 | null {
    const v = this.views.get(id);
    if (!v) return null;
    return v.rig.joints.neck.localToWorld(new THREE.Vector3(0, v.rig.dims.neck + v.rig.dims.head * 0.5, 0));
  }

  onHit(id: number, region: number, dmg: number, x: number, y: number, z: number, fromX: number, fromZ: number) {
    const v = this.views.get(id);
    const dx = x - fromX, dz = z - fromZ;
    const l = Math.hypot(dx, dz) || 1;
    this.fx.bloodHit(x, y, z, dx / l, 0.1, dz / l, Math.min(10, dmg / 30));
    if (!v) return;
    const big = dmg > 60;
    if (region === 1) v.flinchHead = Math.min(0.8, v.flinchHead + (big ? 0.6 : 0.3));
    else v.flinch = Math.min(0.6, v.flinch + (big ? 0.35 : 0.15));
    v.flinchSide = Math.random() < 0.5 ? -1 : 1;
    // cosmetic arm loss on heavy body hits
    if (v.lostArm === 0 && v.type === EnemyType.Common && dmg > 140 && region === 0 && Math.random() < 0.25) {
      v.lostArm = Math.random() < 0.5 ? 1 : 2;
      const el = v.lostArm === 1 ? v.rig.joints.elbowL : v.rig.joints.elbowR;
      const p = el.localToWorld(new THREE.Vector3(0, -0.15, 0));
      this.fx.gibs(p.x, p.y, p.z, 4, 3, dx / l, dz / l);
    }
  }

  onKill(id: number, region: number, ix: number, iy: number, iz: number, explosive: boolean, weaponForce: number) {
    const v = this.views.get(id);
    if (!v) return;
    this.views.delete(id);
    v.shadow.removeFromParent();
    const l = Math.hypot(ix, iy, iz) || 1;
    const force = explosive ? 9 : weaponForce;
    const imp = new THREE.Vector3((ix / l) * force, (explosive ? 6 : 1.5) + (iy / l) * force * 0.3, (iz / l) * force);
    const headPos = this.headPos(id) ?? v.root.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    const cut: { head?: boolean; armL?: boolean; armR?: boolean; legL?: boolean; legR?: boolean } = {};
    let headExplode = false;
    if (region === 1) {
      if (Math.random() < 0.65 || force > 6) headExplode = true; else cut.head = true;
    }
    if (explosive) {
      cut.armL = Math.random() < 0.5; cut.armR = Math.random() < 0.5; cut.legL = Math.random() < 0.4; cut.legR = Math.random() < 0.4;
      if (Math.random() < 0.3) cut.head = true;
    }
    if (v.lostArm === 1) v.rig.joints.elbowL.scale.setScalar(0.001);
    if (v.lostArm === 2) v.rig.joints.elbowR.scale.setScalar(0.001);
    if (headExplode) {
      v.rig.joints.neck.scale.setScalar(0.001);
      this.fx.gibs(headPos.x, headPos.y, headPos.z, 10, 4, ix / l, iz / l);
    }
    if (explosive) this.fx.gibs(v.root.position.x, v.root.position.y + 1, v.root.position.z, 14, 6);
    if (v.type === EnemyType.Boss) {
      for (let k = 0; k < 4; k++) this.fx.gibs(v.root.position.x, v.root.position.y + 1 + k * 0.6, v.root.position.z, 14, 7);
    }
    if (v.state === ES_VENT && !v.root.visible) { v.root.removeFromParent(); return; }
    const rd = new Ragdoll(v.rig, this.world, this.group, imp, cut);
    v.root.removeFromParent();
    this.ragdolls.push(rd);
    // blood pool where it falls
    setTimeout(() => this.fx.splat(rd.pos[0], rd.pos[2], 1.2 + Math.random() * 0.8), 700);
  }

  count() { return this.views.size; }
  positions() { return [...this.views.values()].map((v) => v.root.position); }
}

export { joint };
