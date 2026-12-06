import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from '../../shared/constants';
import { TIER_COLOR, WEAPONS } from '../../shared/weapons';
import type { Materials } from './materials';
import { rbox } from './rig';
import { Facets } from './lowpoly';
import { SURVIVOR_LOOKS, survivorHand } from './survivorModel';
import { buildWeapon, type WeaponModel } from './weaponModels';

export const VM_LAYER = 1;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

export interface VmInput {
  ads: number; // 0..1
  sprint: boolean;
  speed: number; // horizontal speed m/s
  grounded: boolean;
  crouch: boolean;
  downed: boolean;
  lookDX: number; lookDY: number; // mouse delta this frame
}

/** First-person hands + weapon, rendered in a separate depth-cleared pass (layer 1). */
export class Viewmodel {
  readonly root = new THREE.Group();
  private pivot = new THREE.Group();
  private model: WeaponModel | null = null;
  private modelKey = '';
  private handR: THREE.Group;
  private handL: THREE.Group;
  private armR: THREE.Mesh;
  private armL: THREE.Mesh;
  private knife: THREE.Group;
  private grenade: THREE.Mesh;
  private time = 0;
  private bob = 0;
  private sway = new THREE.Vector2();
  private recoil = { z: 0, rx: 0, rz: 0, vz: 0, vrx: 0 };
  private reloadT = -1;
  private reloadDur = 1;
  private reloadShell = false;
  private switchT = 1;
  private pendingModel: { id: string; tier: number } | null = null;
  private meleeT = -1;
  private throwT = -1;
  private inspectFlash = 0;
  private landKick = 0;
  readonly muzzleWorld = new THREE.Vector3();
  private tierLight: THREE.PointLight;

  constructor(private M: Materials, camera: THREE.Camera, character: CharacterId) {
    camera.add(this.root);
    this.root.add(this.pivot);
    const ch = CHARACTERS.find((c) => c.id === character) ?? CHARACTERS[0];
    const look = SURVIVOR_LOOKS[ch.id];
    // faceted hands and sleeves in the character's own outfit (same low-poly style as the bodies)
    // hand-local frame (see survivorHand): fingers -Y, palm -Z, knuckle row along X
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const mkHand = (right: boolean) => {
      const h = new THREE.Group();
      const f = new Facets(() => 0.5);
      const m = right
        // palm against the grip's right side, knuckles up the (raked) grip, fingers wrapping its front
        ? new THREE.Matrix4().makeRotationX(-0.3).multiply(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)))
        // palm up under the handguard, fingers forward curling around its left side
        : new THREE.Matrix4().makeRotationZ(-0.35).multiply(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)));
      m.setPosition(right ? V(0.03, -0.012, 0.04) : V(0.004, -0.03, 0.045));
      f.push(m);
      survivorHand(f, look, right ? -1 : 1, 0.075, 0.17, right ? 1 : 0.75);
      f.mesh(h, M.facetBody, false);
      return h;
    };
    this.handR = mkHand(true);
    this.handL = mkHand(false);
    // arm along +Z from the wrist (0) to the shoulder (1); scaled to length by placeArm
    const af = new Facets(() => 0.5);
    const sleeve = { color: ch.id === 'marlow' ? look.trim : look.top, tone: 0.35, vary: 0.05 };
    af.at(0, 0, 0, Math.PI / 2, 0, 0);
    if (look.gloves !== null) {
      af.paint = { color: look.gloves, tone: 0.35, vary: 0.05 };
      af.loft([{ y: -0.02, rx: 0.036, rz: 0.034 }, { y: 0.08, rx: 0.038, rz: 0.036 }], 6, 0);
    }
    if (look.rolled) {
      af.paint = { color: look.skin, tone: 0.55, vary: 0.05 };
      af.loft([{ y: 0.06, rx: 0.033, rz: 0.031 }, { y: 0.4, rx: 0.042, rz: 0.04 }], 6, 0);
      af.paint = sleeve;
      af.loft([{ y: 0.38, rx: 0.05, rz: 0.048 }, { y: 0.5, rx: 0.052, rz: 0.05 }], 6, 0);
      af.loft([{ y: 0.5, rx: 0.047, rz: 0.045 }, { y: 1, rx: 0.056, rz: 0.054 }], 6, 0);
    } else {
      af.paint = sleeve;
      af.loft([{ y: 0.04, rx: 0.042, rz: 0.04 }, { y: 0.45, rx: 0.048, rz: 0.046 }, { y: 1, rx: 0.056, rz: 0.054 }], 6, 0);
      if (ch.id === 'vega' || ch.id === 'marlow') {
        af.paint = { color: ch.id === 'vega' ? look.trim : 0xeeeeea, tone: 0.2, vary: 0.03 };
        af.loft([{ y: 0.62, rx: 0.051, rz: 0.049 }, { y: 0.7, rx: 0.052, rz: 0.05 }], 6, 0);
      }
    }
    const armGeo = af.geometry();
    this.armR = new THREE.Mesh(armGeo, M.facetBody);
    this.armL = new THREE.Mesh(armGeo, M.facetBody);
    this.root.add(this.handR, this.handL, this.armR, this.armL);
    // knife
    this.knife = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.035, 0.24), new THREE.MeshStandardMaterial({ color: 0xbfc4c8, metalness: 1, roughness: 0.25 }));
    blade.position.z = -0.15;
    const handle = new THREE.Mesh(rbox(0.025, 0.035, 0.1, 0.01), M.polymer);
    this.knife.add(blade, handle);
    this.knife.visible = false;
    this.root.add(this.knife);
    this.grenade = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), M.darkMetal);
    this.grenade.visible = false;
    this.root.add(this.grenade);
    this.tierLight = new THREE.PointLight(0xffffff, 0, 1.2, 2);
    this.tierLight.layers.set(VM_LAYER);
    this.root.add(this.tierLight);
    this.root.traverse((o) => o.layers.set(VM_LAYER));
  }

  private setLayers(o: THREE.Object3D) {
    o.traverse((c) => { c.layers.set(VM_LAYER); c.frustumCulled = false; if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = false; });
  }

  /** Instantly show a weapon (no animation). */
  setWeapon(id: string | null, tier: number) {
    const key = id ? id + ':' + tier : '';
    if (key === this.modelKey) return;
    this.modelKey = key;
    if (this.model) this.pivot.remove(this.model.group);
    this.model = null;
    if (!id) return;
    this.model = buildWeapon(id, this.M, tier);
    this.setLayers(this.model.group);
    this.pivot.add(this.model.group);
    this.tierLight.color.setHex(TIER_COLOR[tier]);
    this.tierLight.intensity = tier >= 2 ? 0.6 + tier * 0.4 : 0;
  }

  /** Lower current weapon then raise the new one. */
  switchTo(id: string | null, tier: number) {
    const key = id ? id + ':' + tier : '';
    if (key === this.modelKey && !this.pendingModel) return;
    this.pendingModel = { id: id ?? '', tier };
    this.switchT = 0;
    this.reloadT = -1;
  }

  get currentKey() { return this.pendingModel ? this.pendingModel.id + ':' + this.pendingModel.tier : this.modelKey; }

  fire(kick: number) {
    const k = kick * 0.012;
    this.recoil.vz += 1.4 + k * 30;
    this.recoil.vrx += 2 + kick * 0.9;
    this.recoil.rz += (Math.random() - 0.5) * 0.04 * kick;
    if (this.model?.slide) this.model.slide.position.z = 0.04;
    if (this.model?.pump) this.model.pump.userData.kick = 1;
  }

  reload(duration: number, shell: boolean) { this.reloadT = 0; this.reloadDur = duration; this.reloadShell = shell; }
  cancelReload() { this.reloadT = -1; }
  melee() { this.meleeT = 0; }
  throwGrenade() { this.throwT = 0; }
  land(v: number) { this.landKick = Math.min(0.08, v * 0.008); }
  get busy() { return this.switchT < 1 || this.meleeT >= 0 || this.throwT >= 0; }

  update(dt: number, inp: VmInput) {
    this.time += dt;
    const ads = inp.ads;
    // switching
    if (this.switchT < 1) {
      this.switchT = Math.min(1, this.switchT + dt / 0.5);
      if (this.switchT >= 0.5 && this.pendingModel) {
        this.setWeapon(this.pendingModel.id || null, this.pendingModel.tier);
        this.pendingModel = null;
      }
    }
    const sw = this.switchT < 1 ? Math.sin(this.switchT * Math.PI) : 0;
    // bob
    const moving = inp.grounded ? Math.min(1, inp.speed / 4.5) : 0;
    this.bob += dt * (inp.sprint ? 13 : 9) * moving;
    const bobAmt = (1 - ads * 0.85) * moving;
    const bx = Math.sin(this.bob) * 0.012 * bobAmt * (inp.sprint ? 2 : 1);
    const by = -Math.abs(Math.cos(this.bob)) * 0.01 * bobAmt * (inp.sprint ? 2 : 1);
    // sway (lag behind look)
    this.sway.x += (-inp.lookDX * 0.0006 - this.sway.x) * Math.min(1, dt * 10);
    this.sway.y += (inp.lookDY * 0.0006 - this.sway.y) * Math.min(1, dt * 10);
    this.sway.clampLength(0, 0.05);
    // recoil springs
    const r = this.recoil;
    r.vz += (-r.z * 160 - r.vz * 18) * dt;
    r.z += r.vz * dt;
    r.vrx += (-r.rx * 140 - r.vrx * 16) * dt;
    r.rx += r.vrx * dt * 0.02;
    r.rz *= Math.exp(-dt * 10);
    this.landKick *= Math.exp(-dt * 8);
    if (this.model?.slide) this.model.slide.position.z *= Math.exp(-dt * 30);
    if (this.model?.pump) {
      const k = (this.model.pump.userData.kick ?? 0) as number;
      this.model.pump.userData.kick = Math.max(0, k - dt * 3);
      this.model.pump.position.z = Math.sin(Math.min(1, (1 - k) * 1.2) * Math.PI) * 0.08 * (k > 0 ? 1 : 0);
    }
    // base poses
    const m = this.model;
    const sightY = m ? m.sightY : 0.05;
    const hip = new THREE.Vector3(0.17, -0.19, -0.38);
    const aim = new THREE.Vector3(0, -sightY, -0.3 + (m && WEAPONS[this.modelKey.split(':')[0]]?.scope ? 0.05 : 0));
    const pos = hip.clone().lerp(aim, ads);
    let rx = 0, ry = 0, rz = 0;
    if (inp.sprint && ads < 0.1) { pos.add(new THREE.Vector3(-0.06, -0.04, 0.02)); rx = -0.35; ry = 0.75; rz = 0.25; }
    if (inp.downed) { pos.add(new THREE.Vector3(-0.02, -0.03, 0.04)); rz = 0.35; }
    pos.x += bx + this.sway.x;
    pos.y += by + this.sway.y - this.landKick - sw * 0.35;
    pos.z += r.z * 0.6;
    rx += r.rx * (1 - ads * 0.6) - sw * 1.2;
    rz += r.rz;
    // reload animation
    let magOff = 0;
    let leftToMag = 0;
    if (this.reloadT >= 0) {
      this.reloadT += dt / this.reloadDur;
      const t = this.reloadT;
      if (t >= 1) this.reloadT = -1;
      else if (this.reloadShell) {
        const s = Math.sin(t * Math.PI);
        rz += s * 0.4; rx += s * 0.2; pos.y -= s * 0.04;
        leftToMag = Math.abs(Math.sin(t * Math.PI * Math.max(1, this.reloadDur / 0.45))) * s;
      } else {
        const tilt = Math.sin(Math.min(1, t * 1.25) * Math.PI);
        rz += tilt * 0.55; rx += tilt * 0.25; pos.y -= tilt * 0.05; pos.x -= tilt * 0.03;
        if (t > 0.18 && t < 0.42) magOff = -((t - 0.18) / 0.24) * 0.35;
        else if (t >= 0.42 && t < 0.72) magOff = -0.35 + ((t - 0.42) / 0.3) * 0.35;
        leftToMag = t > 0.15 && t < 0.78 ? 1 : 0;
        if (t > 0.82 && t < 0.95) { rx -= Math.sin(((t - 0.82) / 0.13) * Math.PI) * 0.15; }
      }
    }
    // melee
    let meleeAmt = 0;
    if (this.meleeT >= 0) {
      this.meleeT += dt / 0.45;
      meleeAmt = Math.sin(Math.min(1, this.meleeT) * Math.PI);
      if (this.meleeT >= 1) this.meleeT = -1;
      pos.x += meleeAmt * 0.12; pos.y -= meleeAmt * 0.12; rz -= meleeAmt * 0.6;
    }
    let throwAmt = 0;
    if (this.throwT >= 0) {
      this.throwT += dt / 0.6;
      throwAmt = Math.sin(Math.min(1, this.throwT) * Math.PI);
      if (this.throwT >= 1) this.throwT = -1;
      pos.y -= throwAmt * 0.15; rx -= throwAmt * 0.4;
    }
    this.pivot.position.copy(pos);
    this.pivot.rotation.set(rx, ry, rz);
    if (m && m.mag) {
      if (m.mag.userData.base === undefined) m.mag.userData.base = m.mag.position.y;
      m.mag.position.y = (m.mag.userData.base as number) + magOff;
    }
    for (const gl of m?.glow ?? []) gl.scale.setScalar(1 + Math.sin(this.time * 8) * 0.06);
    // hands
    this.pivot.updateMatrix();
    const gripW = m ? m.grip.clone().applyMatrix4(this.pivot.matrix) : pos.clone();
    let foreW = m ? m.fore.clone().applyMatrix4(this.pivot.matrix) : pos.clone();
    if (leftToMag > 0 && m) {
      const magPos = (m.mag ? m.mag.position.clone() : m.fore.clone()).add(new THREE.Vector3(0, -0.06, 0)).applyMatrix4(this.pivot.matrix);
      foreW = foreW.lerp(magPos, Math.min(1, leftToMag));
    }
    if (inp.downed || (m && WEAPONS[this.modelKey.split(':')[0]]?.category === 'pistol')) {
      // two-handed pistol grip
      foreW = gripW.clone().add(new THREE.Vector3(-0.035, -0.01, 0.02));
    }
    this.handR.position.copy(gripW);
    this.handR.rotation.copy(this.pivot.rotation);
    this.handL.position.copy(foreW);
    this.handL.rotation.copy(this.pivot.rotation);
    this.placeArm(this.armR, gripW.clone().add(new THREE.Vector3(0, -0.02, 0.04)), new THREE.Vector3(0.32, -0.42, 0.28));
    this.placeArm(this.armL, foreW.clone().add(new THREE.Vector3(0, -0.02, 0.03)), new THREE.Vector3(-0.28, -0.45, 0.25));
    const hideArms = ads > 0.95 && !!(m && WEAPONS[this.modelKey.split(':')[0]]?.scope);
    this.pivot.visible = !hideArms;
    this.handR.visible = this.handL.visible = this.armR.visible = this.armL.visible = !hideArms;
    // knife
    this.knife.visible = this.meleeT >= 0;
    if (this.knife.visible) {
      const t = Math.min(1, this.meleeT);
      this.knife.position.set(0.25 - t * 0.4, -0.12 + Math.sin(t * Math.PI) * 0.05, -0.35 - Math.sin(t * Math.PI) * 0.1);
      this.knife.rotation.set(0, 0.8 - t * 1.6, -0.5);
      this.handL.position.copy(this.knife.position).add(new THREE.Vector3(0, -0.01, 0.05));
      this.placeArm(this.armL, this.handL.position.clone(), new THREE.Vector3(0.1, -0.45, 0.25));
    }
    this.grenade.visible = this.throwT >= 0 && this.throwT < 0.55;
    if (this.grenade.visible) {
      const t = this.throwT;
      this.grenade.position.set(-0.15, -0.15 + t * 0.3, -0.3 - t * 0.2);
      this.handL.position.copy(this.grenade.position).add(new THREE.Vector3(0, -0.04, 0.02));
      this.placeArm(this.armL, this.handL.position.clone(), new THREE.Vector3(-0.28, -0.45, 0.25));
    }
    // muzzle world position
    if (m) {
      m.muzzle.updateWorldMatrix(true, false);
      m.muzzle.getWorldPosition(this.muzzleWorld);
      this.tierLight.position.copy(m.muzzle.position).applyMatrix4(this.pivot.matrix).add(new THREE.Vector3(0, 0.05, 0.15));
    }
    void this.inspectFlash;
  }

  private placeArm(arm: THREE.Mesh, hand: THREE.Vector3, shoulder: THREE.Vector3) {
    // all in root-local space (independent of the camera's world matrix)
    arm.position.copy(hand);
    const dir = shoulder.clone().sub(hand);
    const len = dir.length();
    arm.scale.set(1, 1, len);
    arm.quaternion.setFromUnitVectors(Z_AXIS, dir.divideScalar(len || 1));
  }
}
