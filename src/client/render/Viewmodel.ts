import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from '../../shared/constants';
import { TIER_COLOR } from '../../shared/weapons';
import type { Materials } from './materials';
import { rbox } from './rig';
import { Facets } from './lowpoly';
import { SURVIVOR_LOOKS, survivorHand } from './survivorModel';
import { buildWeapon, type AnimKind, type WeaponModel } from './weaponModels';
import { RevolverAnim, partPoint, type PropKind } from './revolverAnim';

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

/** How each family of weapons moves: recoil impulse, spring, sprint carry, flash size. */
interface Handling {
  kick: number; // backwards impulse (m/s; peak travel ≈ kick / sqrt(spring))
  rise: number; // muzzle climb impulse (rad/s)
  roll: number; side: number; // random roll / yaw impulse
  shake: number; // sustained-fire jitter
  spring: number; damp: number; // recoil spring
  slide: number; // slide / carrier travel per shot
  flash: number; // muzzle flash size
  sprint: [number, number, number, number, number, number]; // pos xyz, rot xyz
}
const HANDLING: Record<AnimKind, Handling> = {
  pistol: { kick: 0.5, rise: 2.0, roll: 0.4, side: 0.25, shake: 0, spring: 260, damp: 22, slide: 0.03, flash: 0.075, sprint: [-0.04, -0.07, 0.05, -0.75, 0.25, 0.3] },
  smg: { kick: 0.14, rise: 0.36, roll: 0.2, side: 0.2, shake: 0.0022, spring: 320, damp: 26, slide: 0, flash: 0.08, sprint: [-0.07, -0.04, 0.03, -0.35, 0.8, 0.3] },
  rifle: { kick: 0.2, rise: 0.5, roll: 0.22, side: 0.16, shake: 0.0018, spring: 260, damp: 22, slide: 0, flash: 0.11, sprint: [-0.07, -0.04, 0.03, -0.35, 0.75, 0.25] },
  bullpup: { kick: 0.18, rise: 0.45, roll: 0.2, side: 0.15, shake: 0.0016, spring: 270, damp: 22, slide: 0, flash: 0.1, sprint: [-0.07, -0.045, 0.03, -0.38, 0.75, 0.25] },
  pump: { kick: 0.6, rise: 1.7, roll: 0.5, side: 0.3, shake: 0, spring: 150, damp: 15, slide: 0, flash: 0.2, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.3] },
  autoShotgun: { kick: 0.42, rise: 1.1, roll: 0.4, side: 0.3, shake: 0.004, spring: 190, damp: 17, slide: 0, flash: 0.17, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.3] },
  bolt: { kick: 0.68, rise: 1.4, roll: 0.35, side: 0.2, shake: 0, spring: 130, damp: 14, slide: 0, flash: 0.2, sprint: [-0.08, -0.06, 0.04, -0.45, 0.85, 0.3] },
  lmg: { kick: 0.17, rise: 0.35, roll: 0.3, side: 0.3, shake: 0.0035, spring: 200, damp: 20, slide: 0, flash: 0.14, sprint: [-0.09, -0.07, 0.04, -0.4, 0.85, 0.3] },
  launcher: { kick: 0.5, rise: 1.2, roll: 0.3, side: 0.2, shake: 0, spring: 150, damp: 15, slide: 0, flash: 0.1, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.3] },
  energy: { kick: 0.22, rise: 0.6, roll: 0.25, side: 0.2, shake: 0.0015, spring: 220, damp: 20, slide: 0, flash: 0, sprint: [-0.07, -0.045, 0.03, -0.38, 0.8, 0.28] },
  // revolvers: no slide, a heavier single kick and climb; each model tunes these (weaponModels handling)
  revolver: { kick: 0.6, rise: 2.4, roll: 0.45, side: 0.28, shake: 0, spring: 220, damp: 19, slide: 0, flash: 0.1, sprint: [-0.04, -0.07, 0.05, -0.75, 0.25, 0.3] },
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
/** 0 -> 1 between a and b, back to 0 between c and d. */
const hold = (t: number, a: number, b: number, c: number, d: number) => ease(seg(t, a, b)) * (1 - ease(seg(t, c, d)));

type Key = [number, number, number, number, number, number, number]; // t, pos xyz, rot xyz
const INSPECT: Key[] = [
  [0, 0, 0, 0, 0, 0, 0],
  [0.14, -0.06, 0.05, 0.06, 0.12, -0.95, 0.4],
  [0.4, -0.055, 0.055, 0.06, 0.16, -1.05, 0.45],
  [0.55, -0.02, 0.04, 0.04, 0.05, 0.55, -0.6],
  [0.78, -0.025, 0.045, 0.045, 0.02, 0.65, -0.65],
  [1, 0, 0, 0, 0, 0, 0],
];
function sampleKeys(keys: Key[], t: number, out: number[]) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1];
  const u = ease(seg(t, a[0], b[0]));
  for (let c = 0; c < 6; c++) out[c] = a[c + 1] + (b[c + 1] - a[c + 1]) * u;
  return out;
}

/** First-person hands + weapon, rendered in a separate depth-cleared pass (layer 1). */
export class Viewmodel {
  readonly root = new THREE.Group();
  /** rotates about the weapon's rear sight (anchor) */
  private pivot = new THREE.Group();
  private inner = new THREE.Group();
  private model: WeaponModel | null = null;
  private modelKey = '';
  private handR: THREE.Group;
  private handL: THREE.Group;
  private handFore: THREE.Group;
  private handCup: THREE.Group;
  private armR: THREE.Mesh;
  private armL: THREE.Mesh;
  private knife: THREE.Group;
  private grenade: THREE.Mesh;
  private shell: THREE.Mesh;
  private flash: THREE.Group;
  private time = 0;
  private bob = 0;
  private sway = new THREE.Vector2();
  private rec = { z: 0, vz: 0, rx: 0, vrx: 0, ry: 0, vry: 0, rz: 0, vrz: 0 };
  private heat = 0;
  private shake = new THREE.Vector3();
  private reloadT = -1;
  private reloadDur = 1;
  private reloadShell = false;
  private emptyReload = false;
  private switchT = 1;
  private pendingModel: { id: string; tier: number } | null = null;
  private meleeT = -1;
  private throwT = -1;
  private inspectT = -1;
  private cycleT = -1; // pump / bolt cycle after a shot
  private dryT = -1;
  private landKick = 0;
  private sprintAmt = 0;
  private adsPrev = 0;
  private slideZ = 0;
  private locked = false; // slide / bolt locked back on an empty magazine
  private triggerPull = 0;
  private hammerT = 1;
  private cylAngle = 0;
  private cylTarget = 0;
  private cylBase = 0;
  private flashT = 0;
  private glowBoost = 0;
  private ammo = 1;
  private ejects = 0;
  private fovRatio = 1;
  readonly muzzleWorld = new THREE.Vector3();
  readonly ejectWorld = new THREE.Vector3();
  private tierLight: THREE.PointLight;
  /** handling of the current weapon (family defaults + per-model tweaks) */
  private H: Handling = HANDLING.rifle;
  private rev: RevolverAnim | null = null;
  private props: Record<PropKind, THREE.Group> | null = null;
  private gapFlash: THREE.Group;
  private revEjectDir = new THREE.Vector3(1, 1, 0.3);
  private cues: string[] = [];
  private tmpV = new THREE.Vector3();
  private tmpM2 = new THREE.Matrix4();
  private tmpM = new THREE.Matrix4();
  private keyOut = [0, 0, 0, 0, 0, 0];

  constructor(private M: Materials, camera: THREE.Camera, character: CharacterId) {
    camera.add(this.root);
    this.root.add(this.pivot);
    this.pivot.add(this.inner);
    const ch = CHARACTERS.find((c) => c.id === character) ?? CHARACTERS[0];
    const look = SURVIVOR_LOOKS[ch.id];
    // faceted hands and sleeves in the character's own outfit (same low-poly style as the bodies)
    // hand-local frame (see survivorHand): fingers -Y, palm -Z, knuckle row along X
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const mkHand = (right: boolean, cup = false) => {
      const h = new THREE.Group();
      const f = new Facets(() => 0.5);
      const m = cup
        // support hand on a pistol: palm pressed against the gun hand's fingers, fingers wrapping down and under
        ? new THREE.Matrix4().makeBasis(V(0, -0.96, 0.29), V(0, 0.29, 0.96), V(-1, 0, 0))
        : right
        // palm against the grip's right side, knuckles up the (raked) grip, fingers wrapping its front
        ? new THREE.Matrix4().makeRotationX(-0.3).multiply(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)))
        // palm up under the handguard, fingers forward curling around its left side
        : new THREE.Matrix4().makeRotationZ(-0.35).multiply(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)));
      m.setPosition(cup ? V(-0.008, -0.035, 0.07) : right ? V(0.03, -0.012, 0.04) : V(0.004, -0.03, 0.045));
      f.push(m);
      survivorHand(f, look, right ? -1 : 1, 0.075, 0.17, right || cup ? 1 : 0.75);
      f.mesh(h, M.facetBody, false);
      return h;
    };
    this.handR = mkHand(true);
    this.handL = new THREE.Group();
    this.handFore = mkHand(false);
    this.handCup = mkHand(false, true);
    this.handL.add(this.handFore, this.handCup);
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
    // shell / cartridge carried by the left hand while loading
    this.shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.07, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a1d16, roughness: 0.5 }));
    const brassCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 12).rotateX(Math.PI / 2).translate(0, 0, 0.03), new THREE.MeshStandardMaterial({ color: 0xb08a3e, metalness: 1, roughness: 0.3 }));
    this.shell.add(brassCap);
    this.shell.visible = false;
    this.root.add(this.shell);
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
    // muzzle flash: crossed additive cards + a front star
    this.flash = new THREE.Group();
    const fm = new THREE.MeshBasicMaterial({ map: M.sprites.flash, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    for (const r of [0, Math.PI / 2]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.4).rotateX(Math.PI / 2).translate(0, 0, -1), fm); c.rotation.z = r; this.flash.add(c); }
    this.flash.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), fm));
    this.flash.visible = false;
    // revolvers also spit a sideways sheet of fire from the barrel / cylinder gap
    this.gapFlash = new THREE.Group();
    const gm = fm.clone(); gm.color.setHex(0xffb060);
    this.gapFlash.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.22), gm), new THREE.Mesh(new THREE.PlaneGeometry(1, 0.22).rotateX(Math.PI / 2), gm));
    this.gapFlash.visible = false;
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
    if (this.model) { this.inner.remove(this.model.group); this.model.muzzle.remove(this.flash); this.model.group.remove(this.gapFlash); }
    if (this.props) for (const g of Object.values(this.props)) {
      this.inner.remove(g);
      g.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.geometry.dispose(); (mm.material as THREE.Material).dispose(); } });
    }
    this.model = null; this.rev = null; this.props = null;
    this.locked = false; this.cycleT = -1; this.inspectT = -1; this.slideZ = 0; this.cylAngle = this.cylTarget = 0;
    if (!id) return;
    const m = buildWeapon(id, this.M, tier);
    this.model = m;
    this.H = { ...HANDLING[m.kind], ...(m.handling ?? {}) };
    this.setLayers(m.group);
    this.inner.add(m.group);
    if (m.revolver) {
      this.rev = new RevolverAnim(m);
      this.props = this.buildProps(m, id);
      for (const g of Object.values(this.props)) { g.visible = false; this.inner.add(g); this.setLayers(g); }
      m.group.add(this.gapFlash);
      this.gapFlash.position.copy(m.revolver.points.gap.p);
      this.setLayers(this.gapFlash);
    }
    // the weapon rotates about its rear sight so aiming recoil keeps the sight picture on the axis
    this.inner.position.set(0, -m.sight.y, -m.sight.zRear);
    m.muzzle.add(this.flash);
    this.setLayers(this.flash);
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
    this.inspectT = -1;
  }

  get currentKey() { return this.pendingModel ? this.pendingModel.id + ':' + this.pendingModel.tier : this.modelKey; }
  get kind(): AnimKind | null { return this.model?.kind ?? null; }
  get sight() { return this.model?.sight ?? null; }

  /** tan(worldFov / 2) / tan(viewmodelFov / 2), for screen-matched effect positions. */
  setFovRatio(k: number) { this.fovRatio = k; }
  /** Rounds left in the magazine (drives slide lock and empty reloads). */
  setAmmo(n: number) { this.ammo = n; }

  /** One shot. `ammoAfter`: rounds left in the magazine after it. */
  fire(recoilDeg: number, ammoAfter = 1) {
    const m = this.model;
    if (!m) return;
    const h = this.H;
    const k = 0.7 + recoilDeg * 0.08;
    const r = this.rec;
    r.vz += h.kick * k;
    r.vrx += h.rise * k;
    r.vry += (Math.random() - 0.5) * h.side * k;
    r.vrz += (Math.random() - 0.5) * h.roll * k;
    this.heat = Math.min(1, this.heat + 0.12);
    this.triggerPull = 1;
    this.flashT = h.flash > 0 ? 0.04 : 0;
    this.inspectT = -1;
    if (m.slide) this.slideZ = h.slide;
    if (this.rev) { this.rev.fire(); this.ammo = ammoAfter; return; } // revolvers keep their cases in the cylinder
    if (m.hammer) this.hammerT = 0;
    if (m.cylinder) this.cylTarget += Math.PI / 3;
    if (m.kind === 'energy') this.glowBoost = 1;
    // last round fired: slide / bolt stays open
    this.ammo = ammoAfter;
    if (ammoAfter <= 0 && m.kind === 'pistol') this.locked = true;
    if (m.kind === 'pump' || m.kind === 'bolt') this.cycleT = 0;
    else if (m.kind !== 'launcher' && m.kind !== 'energy') this.ejects++;
  }

  /** Trigger pulled on an empty chamber. */
  dryFire() { this.dryT = 0; this.triggerPull = 0.7; this.rev?.dryFire(); }

  /** `rounds`: cartridges going in (single-loading revolvers animate each one). */
  reload(duration: number, shell: boolean, rounds = 0) {
    if (this.rev) { this.rev.startReload(duration, rounds); this.inspectT = -1; return; }
    this.reloadT = 0; this.reloadDur = Math.max(0.3, duration); this.reloadShell = shell;
    this.emptyReload = this.ammo <= 0;
    this.cylBase = this.cylTarget;
    this.inspectT = -1; this.cycleT = -1;
  }
  cancelReload() {
    this.rev?.cancelReload();
    this.reloadT = -1;
    if (this.locked) this.locked = false;
  }
  melee() { this.meleeT = 0; this.inspectT = -1; }
  throwGrenade() { this.throwT = 0; this.inspectT = -1; }
  inspect() {
    if (!this.model || this.reloadT >= 0 || this.switchT < 1 || this.cycleT >= 0) return;
    if (this.rev) this.rev.inspect();
    else this.inspectT = 0;
  }
  land(v: number) { this.landKick = Math.min(0.08, v * 0.008); }
  get busy() { return this.switchT < 1 || this.meleeT >= 0 || this.throwT >= 0 || !!this.rev?.busy; }
  /** Mechanical sound cues from the revolver choreography since the last call. */
  takeCues() { const c = this.cues; this.cues = []; return c; }
  /** Casings ejected since the last call (spawned by the game in world space). */
  takeEjects() { const n = this.ejects; this.ejects = 0; return n; }
  /** World-space velocity for a fresh casing (to the right, up, slightly back). */
  ejectVelocity(out: THREE.Vector3) {
    const kind = this.model?.kind;
    if (this.rev) {
      // cases fall out of the cylinder (or are thrown by the top-break extractor) along the choreography's direction
      const d = this.revEjectDir;
      out.set(d.x * 1.3 + (Math.random() - 0.5) * 0.5, d.y * 1.4 + (Math.random() - 0.5) * 0.4, d.z * 1.2 + (Math.random() - 0.5) * 0.4);
      out.applyEuler(this.pivot.rotation);
      return out.applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
    }
    const s = kind === 'pump' || kind === 'bolt' ? 0.8 : 1;
    out.set((2.2 + Math.random() * 0.8) * s, (1.6 + Math.random() * 0.8) * s, 0.4 + Math.random() * 0.5);
    return out.applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
  }

  update(dt: number, inp: VmInput) {
    this.time += dt;
    const m = this.model;
    const H = m ? this.H : HANDLING.rifle;
    // ---------------------------------------------------------------- switching
    if (this.switchT < 1) {
      this.switchT = Math.min(1, this.switchT + dt / 0.5);
      if (this.switchT >= 0.5 && this.pendingModel) {
        this.setWeapon(this.pendingModel.id || null, this.pendingModel.tier);
        this.pendingModel = null;
        this.rev?.draw();
      }
    }
    const sw = this.switchT < 1 ? Math.sin(this.switchT * Math.PI) : 0;
    // ---------------------------------------------------------------- ADS (eased, per-weapon eye relief)
    const adsRaw = inp.ads;
    const ads = ease(clamp01(adsRaw));
    const adsVel = (adsRaw - this.adsPrev) / Math.max(dt, 1e-4);
    this.adsPrev = adsRaw;
    if (adsRaw > 0.2 || inp.sprint) { this.inspectT = -1; this.rev?.stopInspect(); }
    const reloadingNow = this.reloadT >= 0 || !!this.rev?.reloading;
    this.sprintAmt += ((inp.sprint && adsRaw < 0.1 && !reloadingNow ? 1 : 0) - this.sprintAmt) * Math.min(1, dt * 9);
    // ---------------------------------------------------------------- bob, sway, breathing
    const moving = inp.grounded ? Math.min(1, inp.speed / 4.5) : 0;
    this.bob += dt * (inp.sprint ? 13 : 9) * moving;
    const steady = 1 - ads * 0.88;
    const bobAmt = steady * moving * (inp.sprint ? 2 : 1);
    const bx = Math.sin(this.bob) * 0.012 * bobAmt;
    const by = -Math.abs(Math.cos(this.bob)) * 0.01 * bobAmt;
    this.sway.x += (-inp.lookDX * 0.0006 - this.sway.x) * Math.min(1, dt * 10);
    this.sway.y += (inp.lookDY * 0.0006 - this.sway.y) * Math.min(1, dt * 10);
    this.sway.clampLength(0, 0.05);
    const breathe = Math.sin(this.time * 1.3) * 0.0016 * steady;
    // ---------------------------------------------------------------- recoil springs
    const r = this.rec;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      r.vz += (-r.z * H.spring - r.vz * H.damp) * h; r.z += r.vz * h;
      r.vrx += (-r.rx * H.spring - r.vrx * H.damp) * h; r.rx += r.vrx * h;
      r.vry += (-r.ry * H.spring - r.vry * H.damp) * h; r.ry += r.vry * h;
      r.vrz += (-r.rz * H.spring - r.vrz * H.damp) * h; r.rz += r.vrz * h;
    }
    this.heat = Math.max(0, this.heat - dt * 1.6);
    if (H.shake > 0 && this.heat > 0) {
      const a = H.shake * this.heat;
      this.shake.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 2);
    } else this.shake.set(0, 0, 0);
    this.landKick *= Math.exp(-dt * 8);
    // ---------------------------------------------------------------- base pose
    const hip = m ? m.hip.clone().add(new THREE.Vector3(0, m.sight.y, m.sight.zRear)) : new THREE.Vector3(0.17, -0.14, -0.38);
    if (inp.crouch) hip.add(new THREE.Vector3(-0.01, 0.006, 0.01));
    const aim = new THREE.Vector3(0, 0, m ? -m.sight.relief : -0.3);
    const pos = hip.lerp(aim, ads);
    pos.y -= Math.sin(ads * Math.PI) * 0.012; // dip through the transition
    let rx = 0, ry = 0, rz = Math.sin(ads * Math.PI) * 0.1 * Math.sign(adsVel || 1); // cant in / out
    const sp = H.sprint, sa = this.sprintAmt;
    pos.x += sp[0] * sa; pos.y += sp[1] * sa; pos.z += sp[2] * sa;
    rx += sp[3] * sa; ry += sp[4] * sa; rz += sp[5] * sa;
    if (inp.downed) { pos.add(new THREE.Vector3(-0.02, -0.03, 0.04)); rz += 0.35; }
    pos.x += bx + this.sway.x * steady + this.shake.x;
    pos.y += by + this.sway.y * steady + breathe - this.landKick - sw * 0.35 + this.shake.y;
    const recT = 1 - ads * 0.35, recR = 1 - ads * 0.6;
    pos.z += r.z * recT + this.shake.z;
    rx += r.rx * recR - sw * 1.2;
    ry += r.ry * recR;
    rz += r.rz * recR + sw * 0.4;
    // ---------------------------------------------------------------- dry fire
    if (this.dryT >= 0) { this.dryT += dt / 0.18; rx += bell(this.dryT, 0, 1) * 0.012; if (this.dryT >= 1) this.dryT = -1; }
    // ---------------------------------------------------------------- reload
    let magOff = 0, magHidden = false, leftTo: 'fore' | 'mag' | 'charge' | 'pocket' | 'cover' | 'pump' = 'fore', leftAmt = 0;
    let chargePull = 0, coverOpen = 0, boltHand = 0, shellHeld = false;
    let boltRot = 0, boltBack = 0, slideHeld = -1;
    if (this.reloadT >= 0 && m) {
      this.reloadT += dt / this.reloadDur;
      const t = Math.min(1, this.reloadT);
      if (this.reloadT >= 1) { this.reloadT = -1; this.locked = false; }
      const R = this.reloadPose(m, t);
      pos.x += R.p[0]; pos.y += R.p[1]; pos.z += R.p[2];
      rx += R.r[0]; ry += R.r[1]; rz += R.r[2];
      magOff = R.magOff; magHidden = R.magHidden; leftTo = R.leftTo; leftAmt = R.leftAmt;
      chargePull = R.charge; coverOpen = R.cover; boltHand = R.boltHand; shellHeld = R.shell;
      boltRot = R.boltRot; boltBack = R.boltBack; slideHeld = R.slide;
      if (R.slideRelease) this.locked = false;
      if (R.cylSpin >= 0) this.cylTarget = this.cylBase + R.cylSpin;
      if (R.glow > 0) this.glowBoost = Math.max(this.glowBoost, R.glow);
    }
    // ---------------------------------------------------------------- pump / bolt cycle after a shot
    let pumpZ = 0;
    if (this.cycleT >= 0 && m) {
      const dur = m.kind === 'bolt' ? 0.82 : 0.5;
      const prev = this.cycleT;
      this.cycleT += dt / dur;
      const t = Math.min(1, this.cycleT);
      if (m.kind === 'pump') {
        const back = t < 0.3 ? 0 : t < 0.55 ? ease(seg(t, 0.3, 0.55)) : 1 - ease(seg(t, 0.6, 0.85));
        pumpZ = back * 0.075;
        rz += bell(t, 0.25, 0.9) * 0.05; rx -= bell(t, 0.3, 0.9) * 0.03;
        if (prev < 0.55 && t >= 0.55) this.ejects++;
        leftTo = 'pump'; leftAmt = 1;
      } else {
        const c = this.boltCycle(t, 0.2, 1);
        boltRot = c.rot; boltBack = c.back; boltHand = c.hand;
        rz += bell(t, 0.15, 1) * 0.14; rx += bell(t, 0.15, 1) * 0.05; pos.y -= bell(t, 0.15, 1) * 0.015;
        if (prev < 0.55 && t >= 0.55) this.ejects++;
      }
      if (this.cycleT >= 1) this.cycleT = -1;
    }
    // ---------------------------------------------------------------- inspect
    if (this.inspectT >= 0 && m) {
      this.inspectT += dt / 2.8;
      const k = sampleKeys(INSPECT, Math.min(1, this.inspectT), this.keyOut);
      pos.x += k[0]; pos.y += k[1]; pos.z += k[2]; rx += k[3]; ry += k[4]; rz += k[5];
      if (m.mag) { const tap = bell(this.inspectT, 0.6, 0.74); magOff = -0.004 * tap; leftTo = 'mag'; leftAmt = hold(this.inspectT, 0.56, 0.62, 0.74, 0.8); }
      if (this.inspectT >= 1) this.inspectT = -1;
    }
    // ---------------------------------------------------------------- melee / throw
    if (this.meleeT >= 0) {
      this.meleeT += dt / 0.45;
      const a = Math.sin(Math.min(1, this.meleeT) * Math.PI);
      if (this.meleeT >= 1) this.meleeT = -1;
      pos.x += a * 0.12; pos.y -= a * 0.12; rz -= a * 0.6;
    }
    if (this.throwT >= 0) {
      this.throwT += dt / 0.6;
      const a = Math.sin(Math.min(1, this.throwT) * Math.PI);
      if (this.throwT >= 1) this.throwT = -1;
      pos.y -= a * 0.15; rx -= a * 0.4;
    }
    // ---------------------------------------------------------------- revolver choreography
    const RP = this.rev ? this.rev.update(dt) : null;
    if (RP) {
      const k = 1 - ads * 0.85;
      pos.x += RP.p[0] * k; pos.y += RP.p[1] * k; pos.z += RP.p[2] * k;
      rx += RP.r[0] * k; ry += RP.r[1] * k; rz += RP.r[2] * k;
      if (RP.ejects > 0) { this.ejects += RP.ejects; this.revEjectDir.copy(RP.ejectDir); }
      for (const c of RP.cues) this.cues.push(c);
    }
    this.pivot.position.copy(pos);
    this.pivot.rotation.set(rx, ry, rz);
    // ---------------------------------------------------------------- moving parts
    if (m) {
      this.slideZ *= Math.exp(-dt * 26);
      const slideOpen = slideHeld >= 0 ? slideHeld : this.locked ? (m.kind === 'pistol' ? H.slide * 0.95 : 0) : this.slideZ;
      if (m.slide) m.slide.position.z = slideOpen;
      this.triggerPull = Math.max(0, this.triggerPull - dt * 9);
      if (m.trigger) m.trigger.rotation.x = this.rev || m.pistol ? -this.triggerPull * 0.42 : this.triggerPull * 0.35;
      if (this.rev) { /* hammer and cylinder are driven by the revolver animator */ }
      else if (m.hammer) {
        // the hammer falls on the shot and the recoiling slide cocks it again
        const fall = m.pistol?.hammerFall ?? 0.9;
        this.hammerT = Math.min(1, this.hammerT + dt * 14);
        m.hammer.rotation.x = this.hammerT < 0.4 ? -fall * (this.hammerT / 0.4) : -fall * (1 - (this.hammerT - 0.4) / 0.6);
      }
      if (m.cylinder && !this.rev) { this.cylAngle += (this.cylTarget - this.cylAngle) * Math.min(1, dt * 16); m.cylinder.rotation.z = this.cylAngle; }
      if (m.pump) m.pump.position.z = (m.pump.userData.rest as THREE.Vector3).z + pumpZ;
      if (m.charge) m.charge.position.z = (m.charge.userData.rest as THREE.Vector3).z + chargePull * 0.065;
      if (m.cover) m.cover.rotation.x = coverOpen * 1.15;
      if (m.bolt) { m.bolt.rotation.z = boltRot * 1.05; m.bolt.position.z = (m.bolt.userData.rest as THREE.Vector3).z + boltBack * 0.085; }
      if (m.mag) {
        const rest = m.mag.userData.rest as THREE.Vector3;
        m.mag.position.copy(rest).addScaledVector(m.magDrop, magOff);
        m.mag.visible = !magHidden;
      }
      this.glowBoost = Math.max(0, this.glowBoost - dt * 3);
      for (const g of m.glow) g.scale.setScalar(1 + Math.sin(this.time * 8) * 0.06 + this.glowBoost * 0.25);
      // muzzle flash
      this.flashT -= dt;
      this.flash.visible = this.flashT > 0;
      if (this.flash.visible) {
        const s = H.flash * (0.8 + Math.random() * 0.5);
        this.flash.scale.set(s, s, s);
        this.flash.rotation.z = Math.random() * Math.PI;
      }
      this.gapFlash.visible = !!this.rev && this.flash.visible;
      if (this.gapFlash.visible) { const s = H.flash * (0.3 + Math.random() * 0.15); this.gapFlash.scale.set(s, s, s); }
      // forward twirl around the trigger finger (equip flourish)
      if (RP && m.trigger) {
        const T = m.trigger.position;
        m.group.rotation.x = RP.twirl;
        m.group.position.set(0, T.y - (T.y * Math.cos(RP.twirl) - T.z * Math.sin(RP.twirl)), T.z - (T.y * Math.sin(RP.twirl) + T.z * Math.cos(RP.twirl)));
      }
    }
    // ---------------------------------------------------------------- hands
    this.pivot.updateMatrix();
    this.inner.updateMatrix();
    const W = this.tmpM.multiplyMatrices(this.pivot.matrix, this.inner.matrix); // weapon -> root space
    const toRoot = (v: THREE.Vector3, part?: THREE.Object3D | null) => {
      const p = v.clone();
      if (part) { part.updateMatrix(); const rest = part.userData.rest as THREE.Vector3; p.sub(rest).applyMatrix4(part.matrix); }
      return p.applyMatrix4(W);
    };
    const gripW = m ? toRoot(m.grip) : pos.clone();
    let foreW = m ? toRoot(m.fore, m.pump) : pos.clone();
    const cupGrip = !!m && (inp.downed || ((m.kind === 'pistol' || m.kind === 'revolver') && !m.pistol?.foregrip));
    if (cupGrip) foreW = toRoot(m!.grip).add(new THREE.Vector3(-0.03, 0, 0)); // two-handed pistol grip
    if (m && leftAmt > 0) {
      let target = foreW;
      if (leftTo === 'mag' && m.mag) target = toRoot((m.mag.userData.rest as THREE.Vector3).clone().addScaledVector(m.magDrop, magOff + (m.kind === 'pistol' ? 0.09 : 0.1))).add(new THREE.Vector3(-0.022, 0.0, 0.0));
      else if (leftTo === 'charge' && m.chargeKnob && m.pistol) target = toRoot(m.chargeKnob, m.slide).add(new THREE.Vector3(-0.03, -0.008, 0.022)); // fingers pinching the rear serrations
      else if (leftTo === 'charge' && m.chargeKnob) target = toRoot(m.chargeKnob, m.charge).add(new THREE.Vector3(-0.03, -0.02, 0.03));
      else if (leftTo === 'cover' && m.cover) target = toRoot(new THREE.Vector3(0, m.sight.y, -0.02), m.cover).add(new THREE.Vector3(-0.03, 0.0, 0.02));
      else if (leftTo === 'pocket') target = new THREE.Vector3(-0.12, -0.42, -0.12);
      else if (leftTo === 'pump') target = foreW;
      foreW = foreW.clone().lerp(target, leftAmt);
    }
    let propHand: THREE.Vector3 | null = null;
    if (m && RP && RP.left && RP.leftAmt > 0) {
      const target = RP.left === 'pocket' ? new THREE.Vector3(-0.12, -0.42, -0.12)
        : toRoot(partPoint(m, RP.left, this.tmpV)).add(new THREE.Vector3(-0.03, -0.012, 0.012));
      foreW = foreW.clone().lerp(target, Math.min(1, RP.leftAmt));
      leftAmt = Math.max(leftAmt, RP.leftAmt);
    }
    if (RP) propHand = foreW.clone().add(new THREE.Vector3(0.022, 0.012, -0.012));
    let gripHand = gripW;
    if (m && RP && RP.twirl !== 0 && m.trigger) gripHand = gripW.clone().lerp(toRoot(m.trigger.position).add(new THREE.Vector3(0.012, -0.012, 0.03)), Math.min(1, Math.abs(Math.sin(RP.twirl / 2)) * 3));
    if (m && boltHand > 0 && m.boltKnob) gripHand = gripW.clone().lerp(toRoot(m.boltKnob, m.bolt).add(new THREE.Vector3(0.01, -0.02, 0.035)), boltHand);
    this.handR.position.copy(gripHand);
    this.handR.rotation.copy(this.pivot.rotation);
    this.handL.position.copy(foreW);
    this.handL.rotation.copy(this.pivot.rotation);
    const cup = cupGrip && leftAmt < 0.5;
    this.handCup.visible = cup; this.handFore.visible = !cup;
    this.placeArm(this.armR, gripHand.clone().add(new THREE.Vector3(0, -0.02, 0.04)), new THREE.Vector3(0.32, -0.42, 0.28));
    this.placeArm(this.armL, foreW.clone().add(new THREE.Vector3(0, -0.02, 0.03)), new THREE.Vector3(-0.28, -0.45, 0.25));
    // shell in the loading hand
    this.shell.visible = shellHeld;
    if (shellHeld) { this.shell.position.copy(foreW).add(new THREE.Vector3(0.01, 0.01, -0.03)); this.shell.rotation.copy(this.pivot.rotation); }
    if (m && RP && this.props) this.placeProps(m, RP, propHand!, W);
    const hideArms = ads > 0.95 && m?.sight.kind === 'scope';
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
    if (this.knife.visible) { this.handCup.visible = false; this.handFore.visible = true; }
    this.grenade.visible = this.throwT >= 0 && this.throwT < 0.55;
    if (this.grenade.visible) {
      const t = this.throwT;
      this.grenade.position.set(-0.15, -0.15 + t * 0.3, -0.3 - t * 0.2);
      this.handL.position.copy(this.grenade.position).add(new THREE.Vector3(0, -0.04, 0.02));
      this.handCup.visible = false; this.handFore.visible = true;
      this.placeArm(this.armL, this.handL.position.clone(), new THREE.Vector3(-0.28, -0.45, 0.25));
    }
    // world positions for effects. The viewmodel has its own narrower FOV, so a point is mapped to
    // the world position that projects to the SAME screen pixel through the world camera.
    if (m) {
      this.root.updateWorldMatrix(true, false);
      const match = (v: THREE.Vector3, out: THREE.Vector3) => {
        const p = v.clone().applyMatrix4(W);
        p.x *= this.fovRatio; p.y *= this.fovRatio;
        return out.copy(p.applyMatrix4(this.root.matrixWorld));
      };
      match(m.muzzle.position, this.muzzleWorld);
      if (this.rev) match(partPoint(m, this.rev.rig.points.cylRear, this.tmpV), this.ejectWorld);
      else match(m.eject.position, this.ejectWorld);
      this.tierLight.position.copy(m.muzzle.position).applyMatrix4(W).add(new THREE.Vector3(0, 0.05, 0.15));
    }
  }

  /** Manual bolt: up, back, forward, down over [a, b] of t. */
  private boltCycle(t: number, a: number, b: number) {
    const u = seg(t, a, b);
    const rot = ease(seg(u, 0, 0.18)) * (1 - ease(seg(u, 0.78, 0.94)));
    const back = ease(seg(u, 0.2, 0.42)) * (1 - ease(seg(u, 0.52, 0.74)));
    const hand = hold(t, a - 0.12, a, b - 0.04, b + 0.1);
    return { rot, back, hand };
  }

  /** Per-family reload choreography at normalised time t. */
  private reloadPose(m: WeaponModel, t: number) {
    const o = {
      p: [0, 0, 0], r: [0, 0, 0], magOff: 0, magHidden: false, leftTo: 'fore' as 'fore' | 'mag' | 'charge' | 'pocket' | 'cover' | 'pump', leftAmt: 0,
      charge: 0, cover: 0, boltHand: 0, boltRot: 0, boltBack: 0, shell: false, slideRelease: false, cylSpin: -1, glow: 0, slide: -1,
    };
    const empty = this.emptyReload;
    const tilt = (a: number, rzA: number, rxA: number, py: number, px = 0, ry = 0) => {
      const k = hold(t, 0, 0.12, 0.86, 1) * a;
      o.r[2] += rzA * k; o.r[0] += rxA * k; o.r[1] += ry * k; o.p[1] -= py * k; o.p[0] -= px * k;
    };
    /** standard detachable magazine swap: grab, pull, stow, fetch, insert, seat */
    const magSwap = (t0: number, t1: number, drop = false) => {
      const u = seg(t, t0, t1);
      if (u <= 0 || u >= 1) return;
      if (drop) {
        // pistol: the empty one falls free, the hand fetches a new one
        if (u < 0.3) { o.magOff = 0.35 * ease(seg(u, 0.05, 0.3)); o.leftTo = 'pocket'; o.leftAmt = ease(seg(u, 0, 0.3)); }
        else if (u < 0.85) { o.magOff = 0.3 * (1 - ease(seg(u, 0.4, 0.85))); o.magHidden = u < 0.4; o.leftTo = 'mag'; o.leftAmt = ease(seg(u, 0.3, 0.45)); }
        else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(u, 0.88, 1)); }
        if (u > 0.82 && u < 0.92) o.p[1] += bell(u, 0.82, 0.92) * 0.008;
        return;
      }
      if (u < 0.18) { o.leftTo = 'mag'; o.leftAmt = ease(seg(u, 0, 0.18)); }
      else if (u < 0.34) { o.leftTo = 'mag'; o.leftAmt = 1; o.magOff = 0.1 * ease(seg(u, 0.18, 0.34)); }
      else if (u < 0.5) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(u, 0.34, 0.5)); o.magOff = 0.1 + 0.4 * seg(u, 0.34, 0.5); o.magHidden = u > 0.46; }
      else if (u < 0.82) { o.leftTo = 'mag'; o.leftAmt = 1; o.magOff = 0.32 * (1 - ease(seg(u, 0.5, 0.82))) + 0.008; o.magHidden = u < 0.56; }
      else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(u, 0.88, 1)); o.magOff = 0.008 * (1 - seg(u, 0.82, 0.88)); o.p[1] += bell(u, 0.82, 0.92) * 0.012; o.r[0] -= bell(u, 0.82, 0.92) * 0.04; }
    };
    const chargeAt = (t0: number, t1: number) => {
      const u = seg(t, t0, t1);
      if (u <= 0 || u >= 1) return;
      o.leftTo = 'charge'; o.leftAmt = hold(u, 0, 0.25, 0.8, 1);
      o.charge = u < 0.62 ? ease(seg(u, 0.3, 0.6)) : 1 - ease(seg(u, 0.62, 0.68));
      o.r[2] -= bell(u, 0.6, 0.8) * 0.04;
    };
    switch (m.kind) {
      case 'pistol': {
        const rig = m.pistol;
        /** overhand rack: grab the rear serrations, run the slide to the stop, let it fly home */
        const rack = (t0: number, t1: number) => {
          const u = seg(t, t0, t1);
          if (u <= 0 || u >= 1) return;
          o.leftTo = 'charge'; o.leftAmt = hold(u, 0, 0.3, 0.7, 1);
          const travel = this.H.slide;
          if (u < 0.62) o.slide = travel * (0.95 + 0.25 * ease(seg(u, 0.3, 0.56)));
          else o.slideRelease = true;
          o.r[2] -= bell(u, 0.25, 0.8) * 0.1; o.r[1] += bell(u, 0.25, 0.8) * 0.06; o.p[2] -= bell(u, 0.5, 0.75) * 0.012;
        };
        if (rig?.reload === 'machine') {
          // long magazine: gun canted up and in, the support hand strips it out, fetches a fresh one, palms it home
          tilt(1, 0.58, 0.24, 0.036, 0.028, -0.14);
          magSwap(0.06, empty ? 0.64 : 0.86);
          o.p[1] += bell(t, empty ? 0.56 : 0.76, empty ? 0.64 : 0.84) * 0.01; // palm slap
          if (empty) rack(0.67, 0.95);
          break;
        }
        tilt(1, 0.42, 0.14, 0.03, 0.02);
        magSwap(0.1, 0.68, true);
        if (empty && rig?.rack) { rack(0.7, 0.92); break; }
        if (empty) {
          const u = seg(t, 0.7, 0.84);
          if (u > 0 && u < 1) { o.leftTo = 'charge'; o.leftAmt = bell(u, 0, 1); }
          if (t > 0.78) o.slideRelease = true;
          o.r[0] -= bell(t, 0.77, 0.86) * 0.06;
        }
        break;
      }
      case 'smg': case 'rifle': case 'autoShotgun':
        tilt(1, m.kind === 'smg' ? 0.42 : 0.55, 0.16, 0.04, 0.02);
        magSwap(0.1, empty ? 0.62 : 0.8);
        if (empty) chargeAt(0.64, 0.86);
        break;
      case 'bullpup':
        tilt(1, 0.3, 0.22, 0.03, 0.03, -0.35);
        magSwap(0.1, empty ? 0.62 : 0.8);
        if (empty) chargeAt(0.64, 0.86);
        break;
      case 'lmg': {
        tilt(1, 0.25, 0.2, 0.02, 0.01);
        o.cover = hold(t, 0.12, 0.2, 0.74, 0.8);
        const a = seg(t, 0.08, 0.2);
        if (a > 0 && a < 1) { o.leftTo = 'cover'; o.leftAmt = bell(a, 0, 1); }
        magSwap(0.2, 0.64);
        const b = seg(t, 0.64, 0.8);
        if (b > 0 && b < 1) { o.leftTo = 'cover'; o.leftAmt = hold(b, 0, 0.3, 0.8, 1); }
        if (empty) chargeAt(0.8, 0.95);
        break;
      }
      case 'pump': {
        // loading port up, one shell per cycle
        tilt(1, -0.55, 0.12, 0.02, -0.01);
        const n = Math.max(1, Math.round(this.reloadDur / 0.45));
        const u = seg(t, 0.08, empty ? 0.8 : 0.95) * n, ph = u - Math.floor(u);
        if (u > 0 && u < n) {
          o.leftTo = 'pocket';
          o.leftAmt = ph < 0.45 ? 1 - ease(seg(ph, 0.05, 0.45)) : ease(seg(ph, 0.6, 1));
          o.shell = ph < 0.55;
          o.p[2] += bell(ph, 0.4, 0.62) * 0.008;
        }
        if (empty) {
          const c = seg(t, 0.82, 0.98);
          if (c > 0 && c < 1) { o.leftTo = 'pump'; o.leftAmt = 1; }
        }
        break;
      }
      case 'bolt':
        tilt(1, 0.35, 0.12, 0.03, 0.01);
        magSwap(0.08, empty ? 0.6 : 0.82);
        if (empty) { const c = this.boltCycle(t, 0.64, 0.92); o.boltRot = c.rot; o.boltBack = c.back; o.boltHand = c.hand; }
        break;
      case 'launcher': {
        tilt(1, 0.5, 0.2, 0.03, 0.02);
        const u = seg(t, 0.16, 0.86) * 6, ph = u - Math.floor(u);
        if (u > 0 && u < 6) {
          o.leftTo = 'pocket'; o.leftAmt = ph < 0.5 ? 1 - ease(seg(ph, 0.05, 0.5)) : ease(seg(ph, 0.6, 1));
          o.shell = ph < 0.55;
        }
        // index the cylinder one chamber per loaded round
        o.cylSpin = (Math.PI / 3) * Math.max(0, Math.min(6, Math.floor(u + 0.45)));
        break;
      }
      case 'energy': {
        tilt(1, 0.32, 0.12, 0.03, 0.01);
        const u = seg(t, 0.1, 0.72);
        if (u > 0 && u < 1) {
          if (u < 0.25) { o.magOff = 0.3 * ease(seg(u, 0.02, 0.25)); o.magHidden = u > 0.2; o.leftTo = 'pocket'; o.leftAmt = ease(seg(u, 0, 0.25)); }
          else { o.leftTo = 'mag'; o.leftAmt = u < 0.9 ? 1 : 1 - seg(u, 0.9, 1); o.magOff = 0.25 * (1 - ease(seg(u, 0.3, 0.75))); o.magHidden = u < 0.32; }
        }
        o.glow = bell(t, 0.7, 0.95) * 1.5;
        break;
      }
    }
    return o;
  }

  /** Speedloader, moon clip, loose round and loading strip for the support hand, sized to the gun. */
  private buildProps(m: WeaponModel, id: string): Record<PropKind, THREE.Group> {
    const rig = m.revolver!;
    const c = rig.caliber, n = rig.chambers;
    // radius of the chamber circle, measured from two neighbouring cartridges of the model itself
    m.group.updateWorldMatrix(true, true);
    let ringR = c * 1.25;
    if (rig.rounds.length >= 2) {
      const a = rig.rounds[0].getWorldPosition(new THREE.Vector3()), b = rig.rounds[1].getWorldPosition(new THREE.Vector3());
      const ws = m.group.getWorldScale(new THREE.Vector3()).x || 1;
      ringR = a.distanceTo(b) / ws / (2 * Math.sin(Math.PI / n));
    }
    const brass = new THREE.MeshStandardMaterial({ color: 0xb58a42, metalness: 1, roughness: 0.32 });
    const bullet = new THREE.MeshStandardMaterial(id === 'sovereign' ? { color: 0xb8673e, metalness: 1, roughness: 0.3 } : { color: 0x6e6e72, metalness: 0.6, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, metalness: 0.7, roughness: 0.45 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x5b3a22, metalness: 0, roughness: 0.85 });
    // one cartridge: rim at z = 0, case forward (-z), bullet nose in front
    const L = c * 2.7, nose = c * 0.8;
    const caseGeo = new THREE.LatheGeometry([new THREE.Vector2(0.0001, 0), new THREE.Vector2(c * 0.6, 0), new THREE.Vector2(c * 0.6, c * 0.12), new THREE.Vector2(c * 0.46, c * 0.16), new THREE.Vector2(c * 0.5, c * 0.24), new THREE.Vector2(c * 0.5, L), new THREE.Vector2(0.0001, L)], 14).rotateX(-Math.PI / 2);
    const noseGeo = new THREE.LatheGeometry([new THREE.Vector2(c * 0.47, 0), new THREE.Vector2(c * 0.47, nose * 0.3), new THREE.Vector2(c * 0.38, nose * 0.75), new THREE.Vector2(c * 0.2, nose), new THREE.Vector2(0.0001, nose)], 14).rotateX(-Math.PI / 2).translate(0, 0, -L);
    const round = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(caseGeo, brass), new THREE.Mesh(noseGeo, bullet)); return g; };
    const ring = (g: THREE.Group) => {
      const rs: THREE.Object3D[] = [];
      for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / n; const r = round(); r.position.set(Math.cos(a) * ringR, Math.sin(a) * ringR, 0); g.add(r); rs.push(r); }
      g.userData.rounds = rs;
      return g;
    };
    // speedloader: blued body behind the rims, knurled release knob
    const loader = ring(new THREE.Group());
    loader.add(new THREE.Mesh(new THREE.CylinderGeometry(ringR + c * 0.55, ringR + c * 0.45, c * 0.75, 24).rotateX(Math.PI / 2).translate(0, 0, c * 0.4), dark));
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(c * 0.62, c * 0.62, c * 1.2, 10).rotateX(Math.PI / 2).translate(0, 0, c * 1.35), dark);
    loader.add(knob); loader.userData.knob = knob;
    // full moon clip: thin star-shaped plate holding every rim
    const clip = ring(new THREE.Group());
    clip.add(new THREE.Mesh(new THREE.RingGeometry(ringR * 0.45, ringR + c * 0.5, 8 * 3, 1), dark).translateZ(c * 0.02));
    // loose round
    const single = new THREE.Group(); const r1 = round(); single.add(r1); single.userData.rounds = [r1];
    // leather loading strip, rounds side by side
    const strip = new THREE.Group();
    const pitch = c * 1.3, rs: THREE.Object3D[] = [];
    strip.add(new THREE.Mesh(new THREE.BoxGeometry(pitch * 6 + c * 0.4, c * 1.1, c * 0.5).translate(0, 0, -L * 0.45), leather));
    for (let i = 0; i < 6; i++) { const r = round(); r.position.set((i - 2.5) * pitch, 0, 0); strip.add(r); rs.push(r); }
    strip.userData.rounds = rs;
    return { loader, clip, round: single, strip };
  }

  private placeProps(m: WeaponModel, RP: ReturnType<RevolverAnim['update']>, hand: THREE.Vector3, W: THREE.Matrix4) {
    const props = this.props!;
    for (const g of Object.values(props)) g.visible = false;
    if (!RP.prop) return;
    const g = props[RP.prop];
    g.visible = true;
    const rounds = g.userData.rounds as THREE.Object3D[];
    if (RP.prop === 'strip') rounds.forEach((r, i) => { r.visible = i >= 6 - RP.propCount; });
    else {
      // once the cartridges are in the chambers the empty loader / clip comes away without them
      const seated = RP.propAt === 'cyl' && RP.prop !== 'round' && !!this.rev!.rig.rounds[0]?.visible;
      rounds.forEach((r) => { r.visible = !seated; });
    }
    if (g.userData.knob) (g.userData.knob as THREE.Object3D).rotation.z = RP.propSpin;
    if (RP.propAt === 'hand') {
      // held in the fingertips, rounds pointing forward
      g.position.copy(hand).applyMatrix4(this.tmpM2.copy(W).invert());
      g.quaternion.identity();
      g.scale.setScalar(1);
      return;
    }
    // seated on the cylinder face: follow the crane / barrel the cylinder rides in
    const cp = this.rev!.rig.points.cylRear;
    const M = this.tmpM2.identity();
    let o: THREE.Object3D | null | undefined = cp.part ? m.group.getObjectByName(cp.part) : null;
    while (o && o !== m.group) { o.updateMatrix(); M.premultiply(o.matrix); o = o.parent; }
    const back = 0.022 * (1 - Math.min(1, RP.leftAmt * 1.15));
    const local = new THREE.Matrix4().makeTranslation(cp.p.x, cp.p.y, cp.p.z + back);
    if (RP.prop === 'strip') local.multiply(new THREE.Matrix4().makeTranslation(-0.012, 0.004, 0)); // held beside the open chambers
    M.multiply(local).decompose(g.position, g.quaternion, g.scale);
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
