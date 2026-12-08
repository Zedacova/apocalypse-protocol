import * as THREE from 'three';
import { CHARACTERS } from '../../shared/constants';
import { NO_DANCE } from '../../shared/dances';
import { PS_ALIVE, PS_DEAD, PS_DOWNED, type PlayerSnap } from '../../shared/protocol';
import { danceClip, poseDance } from './dance';
import type { Materials } from './materials';
import { resetPose, type Rig } from './rig';
import { buildSurvivor } from './survivorModel';
import { labelTex } from './textures';
import { buildWorldWeapon } from './weaponModels';

interface PView { rig: Rig; root: THREE.Group; weapon: THREE.Object3D | null; weaponKey: string; tag: THREE.Sprite; bar: THREE.Sprite; phase: number; lx: number; lz: number; speed: number;
  /** dance shown (kept while easing out), its start time on the server clock and its blend weight */
  dance: number; danceT0: number; danceW: number }

/** The local player's own dance, applied without waiting for the server echo. */
export interface SelfDance { x: number; y: number; z: number; yaw: number; dance: number; t0: number }

/** Third-person survivor models for teammates (and for the local player while dancing). */
export class PlayerViews {
  readonly group = new THREE.Group();
  private views = new Map<number, PView>();
  constructor(private M: Materials) {}

  private create(p: PlayerSnap): PView {
    const ch = CHARACTERS.find((c) => c.id === p.ch) ?? CHARACTERS[0];
    const rig = buildSurvivor(ch.id, this.M.facetBody);
    const root = new THREE.Group();
    root.add(rig.root);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex([p.name], '#ffffff', 'rgba(0,0,0,0.5)', 256, 64), depthTest: false, transparent: true }));
    tag.scale.set(0.9, 0.22, 1);
    tag.position.y = 2.15;
    tag.renderOrder = 50;
    root.add(tag);
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3333, depthTest: false }));
    bar.scale.set(0.8, 0.06, 1);
    bar.position.y = 1.95;
    bar.visible = false;
    bar.renderOrder = 51;
    root.add(bar);
    this.group.add(root);
    const v: PView = { rig, root, weapon: null, weaponKey: '', tag, bar, phase: 0, lx: p.x, lz: p.z, speed: 0, dance: NO_DANCE, danceT0: 0, danceW: 0 };
    this.views.set(p.id, v);
    return v;
  }

  /**
   * `clock` is the server time being shown (dances are played from it, so every client sees the same step);
   * `self` makes the local player's own body visible, posed from local state (third-person dance camera).
   */
  update(players: PlayerSnap[], myId: number, dt: number, spectating: number, clock = 0, self: SelfDance | null = null) {
    const seen = new Set<number>();
    for (const snap of players) {
      const mine = snap.id === myId;
      if (mine && !self) continue;
      const p = mine && self ? { ...snap, x: self.x, y: self.y, z: self.z, yaw: self.yaw, pitch: 0, crouch: false, emo: self.dance, emt: self.t0 } : snap;
      seen.add(p.id);
      const v = this.views.get(p.id) ?? this.create(p);
      v.root.visible = p.st !== PS_DEAD && p.id !== spectating;
      v.tag.visible = !mine;
      v.root.position.set(p.x, p.y, p.z);
      v.root.rotation.y = p.yaw + Math.PI;
      const sp = Math.hypot(p.x - v.lx, p.z - v.lz) / Math.max(dt, 1e-4);
      v.speed += (Math.min(sp, 9) - v.speed) * Math.min(1, dt * 8);
      v.lx = p.x; v.lz = p.z;
      v.phase += dt * v.speed * 2.2;
      const J = v.rig.joints;
      resetPose(v.rig);
      const a = Math.min(1, v.speed / 4) * 0.7;
      J.thighL.rotation.x = -Math.sin(v.phase) * a; J.thighR.rotation.x = Math.sin(v.phase) * a;
      J.kneeL.rotation.x = Math.max(0, Math.sin(v.phase - 1)) * a * 1.4; J.kneeR.rotation.x = Math.max(0, -Math.sin(v.phase - 1)) * a * 1.4;
      // aiming pose
      J.shoulderR.rotation.x = -1.35 - p.pitch * 0.8; J.elbowR.rotation.x = -0.3;
      J.shoulderL.rotation.x = -1.2 - p.pitch * 0.8; J.shoulderL.rotation.z = -0.5; J.elbowL.rotation.x = -0.6;
      J.neck.rotation.x = -p.pitch * 0.6;
      if (p.crouch) { J.hips.position.y -= 0.35; J.thighL.rotation.x -= 1; J.thighR.rotation.x -= 1; J.kneeL.rotation.x += 1.6; J.kneeR.rotation.x += 1.6; }
      if (p.st === PS_DOWNED) {
        J.hips.position.y = 0.25; J.spine.rotation.x = -1.2; J.neck.rotation.x = 0.9;
        J.thighL.rotation.x = -0.2; J.thighR.rotation.x = 0.1;
        J.shoulderR.rotation.x = -2.5;
        v.bar.visible = true;
        v.bar.scale.x = 0.8 * Math.max(0.02, p.rv > 0 ? p.rv : p.bleed / 30);
        (v.bar.material as THREE.SpriteMaterial).color.set(p.rv > 0 ? 0x44ff66 : 0xff3333);
      } else v.bar.visible = false;
      // dance on top of the procedural pose, eased in and out
      const dancing = p.st === PS_ALIVE && p.emo !== undefined && p.emo !== NO_DANCE;
      if (dancing && (p.emo !== v.dance || p.emt !== v.danceT0)) { if (p.emo !== v.dance) v.danceW = Math.min(v.danceW, 0.3); v.dance = p.emo; v.danceT0 = p.emt; }
      v.danceW = Math.max(0, Math.min(1, v.danceW + (dancing ? dt : -dt) / 0.25));
      const clip = v.dance !== NO_DANCE && v.danceW > 0 ? danceClip(v.dance) : null;
      if (clip) poseDance(v.rig, clip, Math.max(0, clock - v.danceT0), v.danceW * v.danceW * (3 - 2 * v.danceW));
      if (v.danceW <= 0) v.dance = NO_DANCE;
      // held weapon (put away while dancing)
      if (v.weapon) v.weapon.visible = v.danceW <= 0;
      const w = p.w[p.slot];
      const key = w ? w.id + ':' + w.tier : '';
      if (key !== v.weaponKey) {
        v.weaponKey = key;
        if (v.weapon) v.weapon.removeFromParent();
        v.weapon = null;
        if (w) {
          const wm = buildWorldWeapon(w.id, this.M, w.tier);
          const m = wm.group;
          // muzzle along the forearm (-Y), top of the gun toward +Z; the grip point sits in the fist
          m.rotation.set(Math.PI / 2, Math.PI, 0);
          const fist = new THREE.Vector3(0, -(v.rig.dims.foreArm + 0.065), 0.0);
          m.position.copy(fist).sub(wm.grip.clone().applyEuler(m.rotation));
          J.elbowR.add(m);
          m.visible = v.danceW <= 0;
          v.weapon = m;
        }
      }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.root.removeFromParent(); this.views.delete(id); }
  }
}
