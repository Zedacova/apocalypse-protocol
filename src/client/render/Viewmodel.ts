import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from '../../shared/constants';
import { TIER_COLOR, WEAPONS, actionCycle } from '../../shared/weapons';
import type { Materials } from './materials';
import { rbox } from './rig';
import { Facets } from './lowpoly';
import { SURVIVOR_LOOKS, survivorHand } from './survivorModel';
import { buildWeapon, type AnimKind, type ScrapCtx, type ScrapPose, type WeaponModel } from './weaponModels';
import { FINISH_MAX_BEHIND, FINISH_CATCH_UP, RevolverAnim, partPoint, type PropKind } from './revolverAnim';
import { Glide, VmMotion, type Carry } from './vmMotion';

export const VM_LAYER = 1;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** Camera-space anatomy: shoulders below and behind the eye, elbow poles down and out, bone lengths. */
const SHOULDER_R = new THREE.Vector3(0.2, -0.3, 0.14);
const SHOULDER_L = new THREE.Vector3(-0.25, -0.33, 0.1);
const POLE_R = new THREE.Vector3(0.62, -0.75, 0.05);
const POLE_L = new THREE.Vector3(-0.62, -0.78, 0.0);
const ARM_UPPER = 0.31;
const ARM_FORE = 0.33;
/** belt / pocket the support hand fetches from, and where it waits while the gun is put away */
const POCKET = new THREE.Vector3(-0.12, -0.42, -0.12);
const REST_L = new THREE.Vector3(-0.17, -0.43, -0.16);

export interface VmInput {
  ads: number; // 0..1
  sprint: boolean;
  speed: number; // horizontal speed m/s
  grounded: boolean;
  crouch: boolean;
  downed: boolean;
  lookDX: number; lookDY: number; // mouse delta this frame
  /** camera-local horizontal velocity (m/s, x right, z forward), vertical speed */
  velX?: number; velZ?: number; vy?: number;
  /** the camera's footstep phase (PlayerController.bobPhase): the gun's gait locks to the real footfalls */
  gaitPhase?: number;
}

/** Finger poses of the two hands (swapped by what the hand is doing). */
type RightPose = 'grip' | 'fire' | 'grab';
type LeftPose = 'support' | 'open' | 'grab' | 'pinch';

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
  // handguns at a sprint: drawn in to the chest, muzzle up and across, canted ("high ready"); the free hand pumps
  pistol: { kick: 0.5, rise: 2.0, roll: 0.4, side: 0.25, shake: 0, spring: 260, damp: 22, slide: 0.03, flash: 0.075, sprint: [-0.045, -0.005, 0.08, 0.38, 0.5, 0.45] },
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
  // arsenal expansion: lever actions, break-open doubles, tube-fed semi-autos, recoilless rocket tube
  lever: { kick: 0.42, rise: 1.15, roll: 0.3, side: 0.18, shake: 0, spring: 170, damp: 16, slide: 0, flash: 0.15, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.28] },
  break: { kick: 0.66, rise: 1.9, roll: 0.5, side: 0.32, shake: 0, spring: 145, damp: 15, slide: 0, flash: 0.22, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.3] },
  tubeAuto: { kick: 0.46, rise: 1.25, roll: 0.42, side: 0.3, shake: 0.003, spring: 185, damp: 17, slide: 0, flash: 0.18, sprint: [-0.08, -0.05, 0.03, -0.4, 0.8, 0.3] },
  rocket: { kick: 0.55, rise: 0.8, roll: 0.25, side: 0.2, shake: 0, spring: 120, damp: 13, slide: 0, flash: 0.32, sprint: [-0.1, -0.08, 0.04, -0.45, 0.9, 0.3] },
  revolver: { kick: 0.6, rise: 2.4, roll: 0.45, side: 0.28, shake: 0, spring: 220, damp: 19, slide: 0, flash: 0.1, sprint: [-0.05, -0.01, 0.08, 0.34, 0.5, 0.42] },
  // scrap line: every one of the twelve tunes this with its own handling (weaponModels handling)
  scrap: { kick: 0.3, rise: 0.8, roll: 0.3, side: 0.2, shake: 0, spring: 220, damp: 19, slide: 0, flash: 0.06, sprint: [-0.07, -0.045, 0.03, -0.38, 0.8, 0.28] },
};
/** The family a scrap-line gun is carried, drawn and inspected like (its script's style). */
function carryKind(m: WeaponModel): AnimKind {
  if (m.kind !== 'scrap' || !m.script) return m.kind;
  return m.script.style === 'pistol' ? 'pistol' : m.script.style === 'heavy' ? 'launcher' : m.script.style === 'shotgun' ? 'break' : 'smg';
}
const newScrapPose = (): ScrapPose => ({
  p: [0, 0, 0], r: [0, 0, 0], left: null, leftPart: null, leftFrom: null, leftAmt: 0, right: null, rightPart: null, rightAmt: 0,
  lPose: null, rPose: null, held: null, heldR: null, glow: 0,
});

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
/** 0 -> 1 between a and b, back to 0 between c and d. */
const hold = (t: number, a: number, b: number, c: number, d: number) => ease(seg(t, a, b)) * (1 - ease(seg(t, c, d)));

/** Guns whose kick drives into the shoulder and lifts the whole weapon (not just the muzzle). */
/** Reload presentation per family: [dx, dy, dz, pitch, yaw] added to the gun over the reload. */
const PRESENT: Partial<Record<AnimKind, [number, number, number, number, number]>> & { rifle: [number, number, number, number, number] } = {
  rifle: [-0.04, 0.05, 0.05, 0.08, 0.5],
  smg: [-0.035, 0.045, 0.045, 0.08, 0.45],
  autoShotgun: [-0.04, 0.05, 0.05, 0.08, 0.48],
  bullpup: [-0.045, 0.05, 0.04, 0.08, 0.5],
  lmg: [-0.04, 0.04, 0.04, 0.06, 0.38],
  bolt: [-0.04, 0.05, 0.05, 0.08, 0.42],
  pump: [-0.035, 0.045, 0.045, 0.06, 0.4],
  lever: [-0.035, 0.045, 0.045, 0.06, 0.4],
  break: [-0.035, 0.04, 0.045, 0.0, 0.32],
  tubeAuto: [-0.035, 0.045, 0.045, 0.06, 0.4],
  rocket: [-0.02, 0.03, 0.02, 0.04, 0.12],
  launcher: [-0.035, 0.045, 0.045, 0.06, 0.35],
  energy: [-0.035, 0.045, 0.045, 0.08, 0.42],
  pistol: [-0.03, 0.04, 0.04, 0.06, 0.3],
};
const HEAVY_KICK = new Set<AnimKind>(['pump', 'bolt', 'break', 'lever', 'rocket', 'launcher', 'autoShotgun', 'tubeAuto']);
const ONE_HAND = new Set<AnimKind>(['pistol', 'revolver']);
/**
 * Where a gun goes when it is put away (and comes from when drawn): handguns drop to the right hip, muzzle
 * down; long guns swing down and across the body, muzzle low left; heavy ones sag lower and slower.
 */
function switchPose(kind: AnimKind): [number, number, number, number, number, number] {
  if (ONE_HAND.has(kind)) return [0.05, -0.3, 0.05, -1.05, -0.2, -0.35];
  if (kind === 'lmg' || kind === 'rocket') return [-0.08, -0.34, 0.08, -0.7, 0.45, 0.75];
  return [-0.07, -0.3, 0.07, -0.85, 0.55, 0.7];
}

type Key = [number, number, number, number, number, number, number]; // t, pos xyz, rot xyz
/**
 * Inspection, per kind of gun (t, pos xyz, rot xyz): a pistol is turned to one flank, rolled to the other and
 * press-checked; a long gun shows its left side, tips its muzzle up to look along the top, then its ejection
 * port while the magazine is tapped; a shotgun is rolled to show its loading port; heavy guns move less.
 */
const INSPECT: Record<'long' | 'pistol' | 'shotgun' | 'heavy', Key[]> = {
  long: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.13, -0.05, 0.045, 0.05, 0.1, -0.9, 0.35],
    [0.3, -0.052, 0.05, 0.05, 0.16, -0.98, 0.42],
    [0.42, -0.035, 0.065, 0.045, 0.42, -0.35, 0.12],
    [0.55, -0.02, 0.035, 0.04, 0.06, 0.55, -0.62],
    [0.8, -0.024, 0.04, 0.045, 0.02, 0.62, -0.7],
    [1, 0, 0, 0, 0, 0, 0],
  ],
  pistol: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.13, -0.035, 0.03, 0.045, 0.18, -0.75, 0.25],
    [0.3, -0.038, 0.034, 0.045, 0.22, -0.82, 0.3],
    [0.45, -0.03, 0.04, 0.04, 0.12, 0.45, -1.05],
    [0.6, -0.03, 0.04, 0.04, 0.1, 0.35, -0.5],
    [0.82, -0.022, 0.032, 0.036, 0.08, 0.3, -0.45],
    [1, 0, 0, 0, 0, 0, 0],
  ],
  shotgun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.14, -0.04, 0.04, 0.05, 0.18, -0.55, 0.95],
    [0.32, -0.045, 0.045, 0.05, 0.22, -0.6, 1.0],
    [0.46, -0.03, 0.05, 0.045, 0.3, 0.2, 0.2],
    [0.6, -0.02, 0.035, 0.045, 0.06, 0.55, -0.55],
    [0.82, -0.022, 0.038, 0.045, 0.03, 0.6, -0.6],
    [1, 0, 0, 0, 0, 0, 0],
  ],
  heavy: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.16, -0.03, 0.035, 0.04, 0.12, -0.5, 0.25],
    [0.36, -0.032, 0.038, 0.04, 0.16, -0.55, 0.3],
    [0.55, -0.02, 0.03, 0.035, 0.08, 0.35, -0.35],
    [0.82, -0.02, 0.03, 0.035, 0.05, 0.38, -0.4],
    [1, 0, 0, 0, 0, 0, 0],
  ],
};
function inspectStyle(kind: AnimKind): keyof typeof INSPECT {
  if (kind === 'pistol') return 'pistol';
  if (kind === 'pump' || kind === 'autoShotgun' || kind === 'tubeAuto' || kind === 'lever' || kind === 'break') return 'shotgun';
  if (kind === 'lmg' || kind === 'rocket' || kind === 'launcher') return 'heavy';
  return 'long';
}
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
  private handCup: THREE.Group;
  /** finger poses: one mesh each, the right one shown */
  private rPoses: Record<RightPose, THREE.Group>;
  private lPoses: Record<LeftPose, THREE.Group>;
  /** two-bone arms: forearm (wrist -> elbow) and upper arm (elbow -> shoulder) */
  private armR: THREE.Mesh;
  private armL: THREE.Mesh;
  private upperR: THREE.Mesh;
  private upperL: THREE.Mesh;
  /** body layer: breathing, gait, inertia, sprint / crouch / jump */
  private motion = new VmMotion();
  /** automatic weapon (recoil builds up over a burst) */
  private auto = false;
  /** muzzle climb accumulated by sustained automatic fire (rad), and its side drift */
  private climb = 0;
  private drift = 0;
  private shotN = 0;
  /** after an interrupted action the pose glides from where it was instead of snapping */
  private blendT = 0;
  // teleport guards: the gun (position + rotation) and each hand never jump, whatever the choreography asks
  private gGun = new Glide(4.5, 0.12, 0.01);
  private gL = new Glide(6, 0.14, 0.02);
  private gR = new Glide(6, 0.12, 0.02);
  private gv: number[] = [0, 0, 0, 0, 0, 0];
  private kickV = new THREE.Vector3();
  private lastPos = new THREE.Vector3();
  private lastRot = new THREE.Vector3();
  private lastL = new THREE.Vector3();
  private lastR = new THREE.Vector3();
  private hasLast = false;
  /** ADS eye-relief settle (the gun comes to the cheek and settles) */
  private adsZ = 0;
  private adsZv = 0;
  private knife: THREE.Group;
  private grenade: THREE.Mesh;
  private shell: THREE.Mesh;
  /** rifle cartridge carried by the left hand when loading a lever gun, a slide-action rifle... */
  private round: THREE.Group;
  private flash: THREE.Group;
  private time = 0;
  private bob = 0;
  private rec = { z: 0, vz: 0, rx: 0, vrx: 0, ry: 0, vry: 0, rz: 0, vrz: 0 };
  private heat = 0;
  private shake = new THREE.Vector3();
  private reloadT = -1;
  private reloadDur = 1;
  /** >1 while catching up with a reload the server already finished */
  private reloadRate = 1;
  private reloadShell = false;
  private emptyReload = false;
  /** rounds going in on this reload (single-loading long guns animate each one) */
  private reloadRounds = 0;
  private reloadPrevT = 0;
  /** length of the lever / pump / bolt cycle after a shot (never longer than the gun's fire interval) */
  private cycleDur = 0.5;
  private switchT = 1;
  private pendingModel: { id: string; tier: number } | null = null;
  private meleeT = -1;
  private throwT = -1;
  private inspectT = -1;
  private cycleT = -1; // pump / bolt cycle after a shot
  private dryT = -1;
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
  /** scrap line: the weapon's own animator, its pose this frame, time since the last shot / dry pull */
  private scrap: ((c: ScrapCtx, out: ScrapPose) => void) | null = null;
  private scrapPose = newScrapPose();
  private scrapCtx: ScrapCtx = { dt: 0, time: 0, cycle: -1, reload: -1, empty: false, rounds: 0, inspect: -1, ammo: 1, fire: 99, dry: 99, ads: 0, draw: 1, held: false, charge: 0, spin: 0, stream: false };
  private fireAge = 99;
  private dryAge = 99;
  private props: Record<PropKind, THREE.Group> | null = null;
  private gapFlash: THREE.Group;
  private revEjectDir = new THREE.Vector3(1, 1, 0.3);
  private cues: [string, string][] = [];
  private tmpV = new THREE.Vector3();
  private tmpInv = new THREE.Matrix4();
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
    const mkHand = (right: boolean, curl: number | number[], cup = false, thumb?: number) => {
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
      survivorHand(f, look, right ? -1 : 1, 0.075, 0.17, curl, thumb);
      f.mesh(h, M.facetBody, false);
      return h;
    };
    // right hand (index finger = knuckle 3): on the grip with the index along the trigger, pressing it,
    // or closed around a bolt knob / lever loop
    this.rPoses = { grip: mkHand(true, [1, 1, 1, 0.42]), fire: mkHand(true, [1, 1, 1, 0.86]), grab: mkHand(true, [1, 1, 1, 1], false, 0.9) };
    // left hand (index = knuckle 0): wrapped under the handguard, open while it travels, closed round a
    // magazine / shell, pinching a charging handle or slide
    this.lPoses = {
      support: mkHand(false, 0.75), open: mkHand(false, [0.22, 0.26, 0.3, 0.34], false, 0.15),
      grab: mkHand(false, [1, 1.05, 1.05, 1.1], false, 0.85), pinch: mkHand(false, [0.62, 0.95, 1.05, 1.1], false, 0.7),
    };
    this.handR = new THREE.Group();
    this.handR.add(...Object.values(this.rPoses));
    this.handL = new THREE.Group();
    this.handCup = mkHand(false, 0.75, true);
    this.handL.add(...Object.values(this.lPoses), this.handCup);
    // forearm along +Z from the wrist (0) to the elbow (1), upper arm from the elbow (0) to the shoulder (1):
    // scaled to length by placeSeg (two-bone IK in placeArm)
    const sleeve = { color: ch.id === 'marlow' ? look.trim : look.top, tone: 0.35, vary: 0.05 };
    const af = new Facets(() => 0.5);
    af.at(0, 0, 0, Math.PI / 2, 0, 0);
    if (look.gloves !== null) {
      af.paint = { color: look.gloves, tone: 0.35, vary: 0.05 };
      af.loft([{ y: -0.04, rx: 0.034, rz: 0.03 }, { y: 0.12, rx: 0.037, rz: 0.033 }], 7, 0);
    }
    if (look.rolled) {
      // sleeve rolled to the elbow: the forearm bare, the cuff just below the elbow
      af.paint = { color: look.skin, tone: 0.55, vary: 0.05 };
      af.loft([{ y: 0.08, rx: 0.031, rz: 0.027 }, { y: 0.45, rx: 0.039, rz: 0.034 }, { y: 0.86, rx: 0.042, rz: 0.037 }], 7, 0);
      af.paint = sleeve;
      af.loft([{ y: 0.82, rx: 0.05, rz: 0.046 }, { y: 1.02, rx: 0.052, rz: 0.048 }], 7, 0);
    } else {
      af.paint = sleeve;
      af.loft([{ y: 0.06, rx: 0.04, rz: 0.035 }, { y: 0.5, rx: 0.046, rz: 0.041 }, { y: 1.02, rx: 0.05, rz: 0.045 }], 7, 0);
    }
    const foreGeo = af.geometry();
    const uf = new Facets(() => 0.5);
    uf.at(0, 0, 0, Math.PI / 2, 0, 0);
    uf.paint = sleeve;
    uf.loft([{ y: -0.04, rx: 0.051, rz: 0.047 }, { y: 0.5, rx: 0.056, rz: 0.052 }, { y: 1, rx: 0.062, rz: 0.058 }], 7, 0);
    if (ch.id === 'vega' || ch.id === 'marlow') {
      uf.paint = { color: ch.id === 'vega' ? look.trim : 0xeeeeea, tone: 0.2, vary: 0.03 };
      uf.loft([{ y: 0.3, rx: 0.058, rz: 0.054 }, { y: 0.42, rx: 0.059, rz: 0.055 }], 7, 0);
    }
    const upperGeo = uf.geometry();
    this.armR = new THREE.Mesh(foreGeo, M.facetBody);
    this.armL = new THREE.Mesh(foreGeo, M.facetBody);
    this.upperR = new THREE.Mesh(upperGeo, M.facetBody);
    this.upperL = new THREE.Mesh(upperGeo, M.facetBody);
    this.root.add(this.handR, this.handL, this.armR, this.armL, this.upperR, this.upperL);
    // shell / cartridge carried by the left hand while loading
    this.shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.07, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a1d16, roughness: 0.5 }));
    const brassCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 12).rotateX(Math.PI / 2).translate(0, 0, 0.03), new THREE.MeshStandardMaterial({ color: 0xb08a3e, metalness: 1, roughness: 0.3 }));
    this.shell.add(brassCap);
    this.shell.visible = false;
    this.root.add(this.shell);
    this.round = new THREE.Group();
    const caseMat = new THREE.MeshStandardMaterial({ color: 0xb58a42, metalness: 1, roughness: 0.32 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xb8673e, metalness: 1, roughness: 0.35 });
    this.round.add(
      new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.0064, 0), new THREE.Vector2(0.0064, 0.002), new THREE.Vector2(0.0058, 0.003), new THREE.Vector2(0.006, 0.042), new THREE.Vector2(0.0046, 0.048), new THREE.Vector2(0.0001, 0.048)], 12).rotateX(-Math.PI / 2), caseMat),
      new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.0001, 0.046), new THREE.Vector2(0.0045, 0.046), new THREE.Vector2(0.004, 0.058), new THREE.Vector2(0.0015, 0.066), new THREE.Vector2(0.0001, 0.067)], 12).rotateX(-Math.PI / 2), tipMat),
    );
    this.round.visible = false;
    this.root.add(this.round);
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
    this.model = null; this.rev = null; this.props = null; this.scrap = null;
    this.locked = false; this.cycleT = -1; this.inspectT = -1; this.slideZ = 0; this.cylAngle = this.cylTarget = 0;
    if (!id) return;
    const m = buildWeapon(id, this.M, tier);
    this.model = m;
    const def = WEAPONS[id];
    const base = m.script ? m.script.cycle ?? 0.5 : m.kind === 'bolt' ? 0.82 : m.kind === 'lever' ? 0.56 : 0.5;
    this.cycleDur = def ? actionCycle(def, tier, base) : base;
    this.H = { ...HANDLING[m.kind], ...(m.handling ?? {}) };
    this.motion.setWeapon(carryKind(m), this.H.sprint as Carry);
    if (m.script) { const g = m.group; this.scrap = m.script.bind((n) => g.getObjectByName(n) ?? null); this.fireAge = this.dryAge = 99; }
    this.auto = !!def?.auto;
    this.climb = this.drift = 0;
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
    if (this.switchT >= 0.5 || !this.pendingModel) this.cue('holster');
    this.pendingModel = { id: id ?? '', tier };
    if (this.reloadT >= 0 || this.inspectT >= 0 || this.cycleT >= 0) this.blend(0.2);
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
    if (this.auto) {
      // automatic: each shot a shorter push (the spring has no time to recover between them), while the burst
      // as a whole walks the muzzle up and drifts it to one side, then to the other
      const burst = this.heat > 0.05;
      this.shotN = burst ? this.shotN + 1 : 0;
      const f = burst ? 0.72 : 1;
      r.vz += h.kick * k * f;
      r.vrx += h.rise * k * f;
      r.vry += (Math.random() - 0.5) * h.side * k;
      r.vrz += (Math.random() - 0.5) * h.roll * k * 0.8;
      this.climb = Math.min(0.11, this.climb + h.rise * k * 0.0065);
      const side = Math.sin(this.shotN * 0.55 + 0.6) * 0.6 + (Math.random() - 0.5) * 0.8;
      this.drift = Math.max(-0.04, Math.min(0.04, this.drift + side * h.side * k * 0.004));
    } else {
      // semi / single: one sharp kick, a snap of roll, and a full recovery before the next
      r.vz += h.kick * k;
      r.vrx += h.rise * k;
      r.vry += (Math.random() - 0.5) * h.side * k;
      r.vrz += (Math.random() - 0.5) * h.roll * k * 1.2;
    }
    this.heat = Math.min(1, this.heat + 0.12);
    this.triggerPull = 1;
    this.flashT = h.flash > 0 ? 0.04 : 0;
    if (this.inspectT >= 0) { this.inspectT = -1; this.blend(0.12); }
    if (m.slide) this.slideZ = h.slide;
    if (this.rev) { this.rev.fire(); this.ammo = ammoAfter; return; } // revolvers keep their cases in the cylinder
    if (m.hammer) this.hammerT = 0;
    if (m.cylinder) this.cylTarget += Math.PI / 3;
    if (m.kind === 'energy') this.glowBoost = 1;
    // last round fired: slide / bolt stays open
    this.ammo = ammoAfter;
    if (ammoAfter <= 0 && m.kind === 'pistol') this.locked = true;
    if (m.long?.load === 'enbloc' && ammoAfter <= 0) { this.locked = true; this.cue('ping'); } // the empty clip is thrown out with the last case
    this.fireAge = 0;
    if (m.kind === 'pump' || m.kind === 'bolt' || m.kind === 'lever' || (m.script?.cycle && ammoAfter > 0)) this.cycleT = 0;
    // break-open guns keep their cases in the chambers until opened; the rocket leaves nothing behind; the scrap
    // line throws out what it throws out from its own reload (nails, darts, stones and paint leave no case)
    else if (m.kind !== 'launcher' && m.kind !== 'energy' && m.kind !== 'break' && m.kind !== 'rocket' && m.kind !== 'scrap') this.ejects++;
  }

  /** Trigger pulled on an empty chamber. */
  /** Trigger state of the experimental guns (held, coil charge, barrel spin, stream), read by their choreography. */
  setTrigger(held: boolean, charge: number, spin: number, stream: boolean) {
    const c = this.scrapCtx;
    c.held = held; c.charge = charge; c.spin = spin; c.stream = stream;
  }

  dryFire() { this.dryT = 0; this.dryAge = 0; this.triggerPull = 0.7; this.rev?.dryFire(); }

  /** `rounds`: cartridges going in (single-loading revolvers animate each one). */
  reload(duration: number, shell: boolean, rounds = 0) {
    if (this.rev) { this.rev.startReload(duration, rounds); this.inspectT = -1; return; }
    this.reloadT = 0; this.reloadRate = 1; this.reloadDur = Math.max(0.3, duration); this.reloadShell = shell;
    this.emptyReload = this.ammo <= 0;
    this.reloadRounds = rounds; this.reloadPrevT = 0;
    this.cylBase = this.cylTarget;
    this.inspectT = -1; this.cycleT = -1;
  }
  /**
   * The server finished the reload. If the animation is only slightly behind (slow frames, snapshot timing) it
   * plays out its last part quickly, still cueing its foley; far behind, it stops like an interrupted reload.
   */
  finishReload() {
    if (this.rev) { this.rev.finishReload(); return; }
    if (this.reloadT < 0) return;
    const left = (1 - this.reloadT) * this.reloadDur;
    if (left > FINISH_MAX_BEHIND) { this.cancelReload(); return; }
    this.reloadRate = Math.max(1, left / FINISH_CATCH_UP);
  }
  get reloading() { return this.reloadT >= 0 || !!this.rev?.reloading; }
  cancelReload() {
    if (this.reloadT >= 0 || this.rev?.reloading) this.blend(0.22);
    this.rev?.cancelReload();
    this.reloadT = -1;
    if (this.locked) this.locked = false;
  }
  melee() { this.blend(0.1); this.meleeT = 0; this.inspectT = -1; }
  throwGrenade() { this.blend(0.1); this.throwT = 0; this.inspectT = -1; }
  /** Glide from the current pose over `sec` (an interrupted action never snaps). */
  private blend(sec: number) { this.blendT = Math.max(this.blendT, sec); }
  inspect() {
    if (!this.model || this.reloadT >= 0 || this.switchT < 1 || this.cycleT >= 0) return;
    if (this.rev) this.rev.inspect();
    else this.inspectT = 0;
  }
  land(v: number) { this.motion.land(v); }
  get busy() { return this.switchT < 1 || this.meleeT >= 0 || this.throwT >= 0 || !!this.rev?.busy; }
  /** Mechanical sound cues [weapon id, cue] of the choreography (reload, cycling, switching, inspecting) since the last call. */
  takeCues() { const c = this.cues; this.cues = []; return c; }
  /** Id of the weapon model currently held. */
  get modelId() { return this.modelKey.split(':')[0]; }
  private cue(c: string) { if (this.modelKey) this.cues.push([this.modelId, c]); }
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

  /** `clock`: real time elapsed this frame (dt is clamped for the motion; the reload follows the server clock) */
  update(dt: number, inp: VmInput, clock = dt) {
    this.time += dt;
    const m = this.model;
    const H = m ? this.H : HANDLING.rifle;
    // ---------------------------------------------------------------- switching
    if (this.switchT < 1) {
      this.switchT = Math.min(1, this.switchT + dt / 0.5);
      if (this.switchT >= 0.5 && this.pendingModel) {
        this.setWeapon(this.pendingModel.id || null, this.pendingModel.tier);
        this.pendingModel = null;
        this.cue('draw');
        this.rev?.draw();
      }
    }
    // ---------------------------------------------------------------- ADS (eased, per-weapon eye relief)
    const adsRaw = inp.ads;
    const ads = ease(clamp01(adsRaw));
    const adsVel = (adsRaw - this.adsPrev) / Math.max(dt, 1e-4);
    this.adsPrev = adsRaw;
    if (adsRaw > 0.2 || inp.sprint) { if (this.inspectT >= 0) this.blend(0.22); this.inspectT = -1; this.rev?.stopInspect(); }
    const reloadingNow = this.reloadT >= 0 || !!this.rev?.reloading;
    const busy = reloadingNow || this.inspectT >= 0 || this.switchT < 1 || this.meleeT >= 0 || this.throwT >= 0;
    // ---------------------------------------------------------------- body layer
    if (inp.gaitPhase === undefined) this.bob += dt * (inp.sprint ? 11.5 : 8.4) * Math.min(1, inp.speed / 3);
    const mo = this.motion.update({
      dt, ads, sprint: inp.sprint && !reloadingNow, speed: inp.speed, velX: inp.velX ?? 0, velZ: inp.velZ ?? inp.speed, vy: inp.vy ?? 0,
      grounded: inp.grounded, crouch: inp.crouch, downed: inp.downed, lookDX: inp.lookDX, lookDY: inp.lookDY,
      gaitPhase: inp.gaitPhase ?? this.bob, busy,
    });
    this.sprintAmt = mo.sprint;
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
    // sustained automatic fire walks the muzzle up and to a side; it settles back once the trigger rests
    const relax = Math.exp(-dt * (this.heat > 0.05 ? 2.2 : 5.5));
    this.climb *= relax; this.drift *= relax;
    if (H.shake > 0 && this.heat > 0) {
      const a = H.shake * this.heat;
      this.shake.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 2);
    } else this.shake.set(0, 0, 0);
    // ---------------------------------------------------------------- base pose
    const hip = m ? m.hip.clone().add(new THREE.Vector3(0, m.sight.y, m.sight.zRear)) : new THREE.Vector3(0.17, -0.14, -0.38);
    const aim = new THREE.Vector3(0, 0, m ? -m.sight.relief : -0.3);
    // the gun travels in to the cheek line a little ahead of rising to the eye (an arc, not a straight slide),
    // then settles on the eye relief with a short spring
    const ax = ease(clamp01(adsRaw * 1.15)), ay = ads;
    const pos = new THREE.Vector3(hip.x + (aim.x - hip.x) * ax, hip.y + (aim.y - hip.y) * ay, hip.z + (aim.z - hip.z) * ads);
    {
      const w = 2 * Math.PI * 5.5, n = Math.max(1, Math.ceil(dt / (1 / 240))), hh = dt / n;
      for (let i = 0; i < n; i++) { this.adsZv += (w * w * (ads - this.adsZ) - 2 * 0.62 * w * this.adsZv) * hh; this.adsZ += this.adsZv * hh; }
      pos.z += (ads - this.adsZ) * (hip.z - aim.z) * 0.12;
    }
    pos.y -= Math.sin(ads * Math.PI) * 0.012; // dip through the transition
    let rx = 0, ry = 0, rz = Math.sin(ads * Math.PI) * 0.1 * Math.sign(adsVel || 1); // cant in / out
    if (inp.downed) { pos.add(new THREE.Vector3(-0.02, -0.03, 0.04)); rz += 0.35; }
    pos.x += mo.p[0] + this.shake.x; pos.y += mo.p[1] + this.shake.y; pos.z += mo.p[2];
    rx += mo.r[0]; ry += mo.r[1]; rz += mo.r[2];
    // ---------------------------------------------------------------- recoil
    // (kept apart: the kick is meant to be sudden, the teleport guard below must not soften it)
    const recT = 1 - ads * 0.35, recR = 1 - ads * 0.6;
    const kick = this.kickV.set(0, 0, r.z * recT + this.shake.z);
    const kr = [(r.rx + this.climb) * recR, (r.ry + this.drift) * recR, r.rz * recR];
    // heavy kick (shotguns, rifles on a bolt, launchers): the shoulder takes it, the whole gun rides up and back
    if (m && HEAVY_KICK.has(carryKind(m))) { kick.y += r.rx * 0.05 * recT; kick.z += Math.max(0, r.rx) * 0.02 * recT; }
    // ---------------------------------------------------------------- draw / holster
    let support = 0; // support hand off the gun (0 = on it)
    if (this.switchT < 1 && m) {
      const S = switchPose(carryKind(m));
      if (this.switchT < 0.5) {
        // lowering: the support hand lets go first, the gun drops away (accelerating) turning its muzzle down
        const a = seg(this.switchT, 0.06, 0.5), k = a * a;
        pos.x += S[0] * k; pos.y += S[1] * k; pos.z += S[2] * k; rx += S[3] * k; ry += S[4] * k; rz += S[5] * k;
        support = ease(seg(this.switchT, 0, 0.22));
      } else {
        // raising: comes up decelerating, overshoots a touch and settles; the support hand joins it last
        const u = seg(this.switchT, 0.5, 1), d = 1 - u, k = d * d * d;
        pos.x += S[0] * k; pos.y += S[1] * k; pos.z += S[2] * k; rx += S[3] * k; ry += S[4] * k; rz += S[5] * k;
        rx += bell(u, 0.62, 1) * 0.045; rz += bell(u, 0.5, 0.95) * 0.06 * Math.sign(S[5] || 1); pos.y += bell(u, 0.62, 1) * 0.006;
        support = 1 - ease(seg(u, 0.55, 0.92));
      }
    } else if (this.switchT < 1) { pos.y -= Math.sin(this.switchT * Math.PI) * 0.35; rx -= Math.sin(this.switchT * Math.PI) * 1.2; }
    // one-handed guns at a sprint: the support hand lets go (and pumps with the stride, below)
    const pumpArm = m && ONE_HAND.has(carryKind(m)) && !reloadingNow && this.inspectT < 0 ? ease(clamp01((mo.sprint - 0.15) / 0.6)) : 0;
    support = Math.max(support, pumpArm);
    // ---------------------------------------------------------------- dry fire
    if (this.dryT >= 0) { this.dryT += dt / 0.18; rx += bell(this.dryT, 0, 1) * 0.012; if (this.dryT >= 1) this.dryT = -1; }
    // ---------------------------------------------------------------- reload
    let magOff = 0, magHidden = false, leftTo: 'fore' | 'mag' | 'charge' | 'pocket' | 'cover' | 'pump' | 'load' | 'follower' = 'fore', leftAmt = 0;
    let chargePull = 0, coverOpen = 0, boltHand = 0, shellHeld = false;
    let boltRot = 0, boltBack = 0, slideHeld = -1;
    let leverOpen = 0, breechOpen = 0, pumpBack = 0, collar = 0, magRot = 0, leftMix = 0, roundHeld = false, magCarry = 0, magTumble = 0, leftFrom: '' | 'pocket' | 'mag' = '';
    if (this.reloadT >= 0 && m) {
      this.reloadT += clock * this.reloadRate / this.reloadDur;
      const t = Math.min(1, this.reloadT);
      if (this.reloadT >= 1) { this.reloadT = -1; this.locked = false; }
      const R = this.reloadPose(m, t);
      // frame-exact foley and case ejection of the long-gun choreography
      // (in time order: a slow frame or the catch-up after the server finished can cross several at once)
      const crossed = R.marks.filter(([at]) => this.reloadPrevT < at && t >= at).sort((a, b) => a[0] - b[0]);
      for (const [, cue] of crossed) { if (cue === 'case') this.ejects++; else this.cue(cue); }
      this.reloadPrevT = t;
      leverOpen = R.lever; breechOpen = R.breech; pumpBack = R.pump; collar = R.collar; magRot = R.magRot; leftMix = R.leftMix; roundHeld = R.round;
      pos.x += R.p[0]; pos.y += R.p[1]; pos.z += R.p[2];
      rx += R.r[0]; ry += R.r[1]; rz += R.r[2];
      magOff = R.magOff; magHidden = R.magHidden; leftTo = R.leftTo; leftAmt = R.leftAmt; magCarry = R.magCarry; magTumble = R.magTumble; leftFrom = R.leftFrom;
      chargePull = R.charge; coverOpen = R.cover; boltHand = R.boltHand; shellHeld = R.shell;
      boltRot = R.boltRot; boltBack = R.boltBack; slideHeld = R.slide;
      if (R.slideRelease) this.locked = false;
      if (R.cylSpin >= 0) this.cylTarget = this.cylBase + R.cylSpin;
      if (R.glow > 0) this.glowBoost = Math.max(this.glowBoost, R.glow);
    }
    // ---------------------------------------------------------------- pump / bolt cycle after a shot
    let pumpZ = pumpBack * 0.075;
    if (this.cycleT >= 0 && m) {
      const dur = this.cycleDur;
      const prev = this.cycleT;
      this.cycleT += dt / dur;
      const t = Math.min(1, this.cycleT);
      // frame-exact foley of the hand-worked action (Audio: foleyMap.cycleScript has the same fractions)
      const marks: [number, string][] = m.script ? m.script.cycleMarks ?? [] : m.kind === 'pump' ? [[0.3, 'pumpBack'], [0.6, 'pumpFwd']]
        : m.kind === 'lever' ? [[0.1, 'leverOpen'], [0.5, 'leverClose']]
          : [[0.2, 'boltLift'], [0.36, 'boltPull'], [0.62, 'boltPush'], [0.84, 'boltLock']];
      for (const [at, c] of marks) if (prev < at && t >= at) this.cue(c);
      if (m.script) { /* the scrap animator works its own parts below */ }
      else if (m.kind === 'pump') {
        const back = t < 0.3 ? 0 : t < 0.55 ? ease(seg(t, 0.3, 0.55)) : 1 - ease(seg(t, 0.6, 0.85));
        pumpZ = back * 0.075;
        rz += bell(t, 0.25, 0.9) * 0.05; rx -= bell(t, 0.3, 0.9) * 0.03;
        if (prev < 0.55 && t >= 0.55) this.ejects++;
        leftTo = 'pump'; leftAmt = 1;
      } else if (m.kind === 'lever') {
        // the lever is thrown down and forward and snapped back: bolt out, case out, hammer cocked, bolt home
        // (its sound is part of the shot, Audio.shot, on the same cycle time)
        leverOpen = t < 0.1 ? 0 : t < 0.42 ? ease(seg(t, 0.1, 0.42)) : 1 - ease(seg(t, 0.5, 0.84));
        rx += bell(t, 0.08, 0.92) * 0.05; rz -= bell(t, 0.08, 0.92) * 0.06; pos.y -= bell(t, 0.1, 0.9) * 0.01;
        if (prev < 0.4 && t >= 0.4) this.ejects++;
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
      const prevI = this.inspectT;
      this.inspectT += dt / 2.8;
      const it = Math.min(1, this.inspectT);
      const style = inspectStyle(carryKind(m));
      const press = style === 'pistol' && !!m.slide;
      const pumpCheck = style === 'shotgun' && m.kind === 'pump' && !!m.pump;
      const beats: [number, string][] = [[0.02, 'handle'], [0.34, 'handle'], [0.665, press || pumpCheck ? 'handle' : m.mag ? 'magTap' : 'handle'], [0.88, 'handle']];
      for (const [at, c] of beats) if (prevI < at && this.inspectT >= at) this.cue(c);
      const k = sampleKeys(INSPECT[style], it, this.keyOut);
      pos.x += k[0]; pos.y += k[1]; pos.z += k[2]; rx += k[3]; ry += k[4]; rz += k[5];
      if (press) {
        // press-check: the support hand pinches the slide and eases it back to see brass in the chamber
        leftTo = 'charge'; leftAmt = hold(it, 0.56, 0.63, 0.76, 0.84);
        slideHeld = this.H.slide * 0.45 * hold(it, 0.62, 0.68, 0.72, 0.78);
      } else if (pumpCheck) {
        // the fore-end eased back a little and returned
        leftTo = 'pump'; leftAmt = 1; pumpZ = Math.max(pumpZ, 0.075 * 0.3 * hold(it, 0.6, 0.66, 0.72, 0.78));
      } else if (m.mag) { const tap = bell(it, 0.6, 0.74); magOff = -0.004 * tap; leftTo = 'mag'; leftAmt = hold(it, 0.56, 0.62, 0.74, 0.8); }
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
    const RP = this.rev ? this.rev.update(dt, clock) : null;
    if (RP) {
      const k = 1 - ads * 0.85;
      pos.x += RP.p[0] * k; pos.y += RP.p[1] * k; pos.z += RP.p[2] * k;
      rx += RP.r[0] * k; ry += RP.r[1] * k; rz += RP.r[2] * k;
      if (RP.ejects > 0) { this.ejects += RP.ejects; this.revEjectDir.copy(RP.ejectDir); }
      for (const c of RP.cues) this.cue(c);
    }
    // ---------------------------------------------------------------- scrap line: the gun's own choreography
    this.fireAge += dt; this.dryAge += dt;
    const SP = this.scrapPose;
    if (m && this.scrap) {
      const c = this.scrapCtx;
      c.dt = dt; c.time = this.time; c.cycle = this.cycleT >= 0 ? Math.min(1, this.cycleT) : -1;
      c.reload = this.reloadT >= 0 ? Math.min(1, this.reloadT) : -1; c.empty = this.emptyReload; c.rounds = Math.max(1, this.reloadRounds);
      c.inspect = this.inspectT >= 0 ? Math.min(1, this.inspectT) : -1; c.ammo = this.ammo; c.fire = this.fireAge; c.dry = this.dryAge; c.ads = ads;
      c.draw = this.switchT < 1 ? (this.switchT < 0.5 ? 1 - this.switchT * 2 : (this.switchT - 0.5) * 2) : 1;
      Object.assign(SP, newScrapPose());
      SP.p = [0, 0, 0]; SP.r = [0, 0, 0];
      this.scrap(c, SP);
      const k = 1 - ads * 0.8;
      pos.x += SP.p[0] * k; pos.y += SP.p[1] * k; pos.z += SP.p[2] * k;
      rx += SP.r[0] * k; ry += SP.r[1] * k; rz += SP.r[2] * k;
      if (SP.glow > 0) this.glowBoost = Math.max(this.glowBoost, SP.glow);
    }
    // an interrupted action (reload / inspect cut, switch mid-reload, melee) glides out instead of snapping
    if (this.blendT > 0 && this.hasLast) {
      // (exponential, but never slower than what is left of the window spread over the time left: no snap at its end)
      const k = Math.max(1 - Math.exp(-dt / 0.055), Math.min(1, dt / this.blendT));
      pos.lerpVectors(this.lastPos, pos, k);
      rx = this.lastRot.x + (rx - this.lastRot.x) * k; ry = this.lastRot.y + (ry - this.lastRot.y) * k; rz = this.lastRot.z + (rz - this.lastRot.z) * k;
    }
    {
      const g = this.gv; g.length = 6; g[0] = pos.x; g[1] = pos.y; g[2] = pos.z; g[3] = rx * 0.15; g[4] = ry * 0.15; g[5] = rz * 0.15; // 30 rad/s
      this.gGun.step(g, dt); pos.set(g[0], g[1], g[2]); rx = g[3] / 0.15; ry = g[4] / 0.15; rz = g[5] / 0.15;
    }
    pos.add(kick); rx += kr[0]; ry += kr[1]; rz += kr[2];
    this.lastPos.copy(pos); this.lastRot.set(rx, ry, rz);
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
        // the hammer falls on the shot and the recoiling slide cocks it again (lever guns: the opening bolt rolls it back)
        const fall = m.pistol?.hammerFall ?? 0.9;
        this.hammerT = Math.min(1, this.hammerT + dt * 14);
        m.hammer.rotation.x = (this.hammerT < 0.4 ? -fall * (this.hammerT / 0.4) : -fall * (1 - (this.hammerT - 0.4) / 0.6)) + leverOpen * 0.3;
      }
      const L = m.long;
      if (m.lever) m.lever.rotation.x = leverOpen * (L?.leverOpen ?? 0.8);
      if (m.breech) { const a = breechOpen * (L?.breechOpen ?? 0.5); if (L?.breechAxis === 'y') m.breech.rotation.y = -a; else m.breech.rotation.x = -a; }
      // the en-bloc rifle's operating rod stays back on an empty clip until the next one is thumbed in
      if (L?.load === 'enbloc' && this.locked) chargePull = Math.max(chargePull, 1);
      if (m.kind === 'lever') { boltRot = 0; boltBack = Math.max(boltBack, leverOpen); }
      if (m.cylinder && !this.rev) { this.cylAngle += (this.cylTarget - this.cylAngle) * Math.min(1, dt * 16); m.cylinder.rotation.z = this.cylAngle; }
      if (m.pump) m.pump.position.z = (m.pump.userData.rest as THREE.Vector3).z + pumpZ;
      if (m.charge && L?.load === 'tube') m.charge.rotation.z = collar * 1.3; // magazine collar turned to open the tube
      else if (m.charge) m.charge.position.z = (m.charge.userData.rest as THREE.Vector3).z + chargePull * 0.065;
      if (m.cover) m.cover.rotation.x = coverOpen * 1.15;
      if (m.bolt) { m.bolt.rotation.z = L?.straightPull ? 0 : boltRot * 1.05; m.bolt.position.z = (m.bolt.userData.rest as THREE.Vector3).z + boltBack * (L?.boltTravel ?? 0.085); }
      if (m.mag) {
        const rest = m.mag.userData.rest as THREE.Vector3;
        m.mag.position.copy(rest).addScaledVector(m.magDrop, magOff);
        m.mag.rotation.x = magRot * (L?.magRock ?? 0) + magTumble;
        let vis = !magHidden;
        const reloading = this.reloadT >= 0;
        if (L?.load === 'stripper' && !reloading) vis = false; // the clip only exists in the loading hand
        if (m.kind === 'rocket' && !reloading && this.ammo <= 0) vis = false; // tube empty after the shot
        if (L?.load === 'enbloc' && this.locked && !reloading) vis = false; // clip thrown out with the last round
        m.mag.visible = vis;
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
    const cupGrip = !!m && (inp.downed || ((carryKind(m) === 'pistol' || m.kind === 'revolver') && !m.pistol?.foregrip));
    if (cupGrip) foreW = toRoot(m!.grip).add(new THREE.Vector3(-0.03, 0, 0)); // two-handed pistol grip
    const home = foreW.clone();
    if (m && leftAmt > 0) {
      let target = foreW;
      const magGrab = () => toRoot((m.mag!.userData.rest as THREE.Vector3).clone().addScaledVector(m.magDrop, magOff + (m.kind === 'pistol' ? 0.09 : 0.1))).add(new THREE.Vector3(-0.022, 0.0, 0.0));
      if (leftTo === 'mag' && m.mag) target = magGrab();
      else if (leftTo === 'charge' && m.chargeKnob && m.pistol) target = toRoot(m.chargeKnob, m.slide).add(new THREE.Vector3(-0.03, -0.008, 0.022)); // fingers pinching the rear serrations
      else if (leftTo === 'charge' && m.chargeKnob) target = toRoot(m.chargeKnob, m.charge).add(new THREE.Vector3(-0.03, -0.02, 0.03));
      else if (leftTo === 'cover' && m.cover) target = toRoot(new THREE.Vector3(0, m.sight.y, -0.02), m.cover).add(new THREE.Vector3(-0.03, 0.0, 0.02));
      else if (leftTo === 'pocket') target = POCKET.clone();
      else if (leftTo === 'pump') target = foreW;
      else if (leftTo === 'load' && m.loadPoint) {
        // between the pocket (rounds) and the loading point (gate, port, chambers, tube mouth, clip guide)
        const inBreech = m.breech && m.long?.load === 'breech' && m.long.breechAxis !== 'y';
        target = toRoot(m.loadPoint, inBreech ? m.breech : null).add(new THREE.Vector3(-0.02, -0.012, 0.03)).lerp(POCKET, leftMix);
      } else if (leftTo === 'follower' && m.mag) target = toRoot((m.mag.userData.rest as THREE.Vector3).clone().addScaledVector(m.magDrop, magOff)).add(new THREE.Vector3(-0.026, -0.012, 0.01));
      const from = leftFrom === 'pocket' ? POCKET.clone() : leftFrom === 'mag' && m.mag ? magGrab() : foreW;
      foreW = from.clone().lerp(target, leftAmt);
      // the hand travels on an arc (in towards the body on the way to the belt, under and up onto a part)
      // rather than a straight line through the gun
      if (leftAmt > 0 && leftAmt < 1 && leftTo !== 'pump' && leftTo !== 'fore') {
        const b = Math.sin(leftAmt * Math.PI);
        if (leftTo === 'pocket') foreW.add(this.tmpV.set(-0.045, -0.02, 0.06).multiplyScalar(b));
        else foreW.add(this.tmpV.set(-0.025, -0.035, 0.025).multiplyScalar(b));
      }
    }
    // draw / holster: the support hand comes off the gun before it drops and joins it last when it comes up
    if (m && support > 0) foreW.lerp(REST_L, support).add(this.tmpV.set(-0.03, -0.02, 0.04).multiplyScalar(Math.sin(support * Math.PI)));
    // ... and swings forward and back opposite the legs, rising into view on the forward swing
    if (pumpArm > 0) {
      const ph = inp.gaitPhase ?? this.bob, sw = Math.sin(ph), fwd = Math.pow(Math.max(0, sw), 1.5), back = Math.max(0, -sw);
      foreW.add(this.tmpV.set(0.06 * fwd, 0.3 * fwd - 0.02 * back, -0.31 * fwd + 0.06 * back + 0.03).multiplyScalar(pumpArm));
    }
    let gripTarget: THREE.Vector3 | null = null;
    if (m && this.scrap) {
      if (SP.leftAmt > 0 && SP.left) {
        const target = SP.left === 'pocket' ? POCKET.clone() : toRoot(SP.left, SP.leftPart);
        const from = SP.leftFrom === 'pocket' ? POCKET.clone() : foreW;
        const k = Math.min(1, SP.leftAmt);
        foreW = from.clone().lerp(target, k);
        if (k < 1) foreW.add(this.tmpV.set(-0.03, -0.03, 0.035).multiplyScalar(Math.sin(k * Math.PI)));
        leftAmt = Math.max(leftAmt, k);
      }
      if (SP.rightAmt > 0 && SP.right) {
        const target = SP.right === 'pocket' ? new THREE.Vector3(0.14, -0.42, -0.1) : toRoot(SP.right, SP.rightPart);
        const k = Math.min(1, SP.rightAmt);
        gripTarget = gripW.clone().lerp(target, k);
        if (k < 1) gripTarget.add(this.tmpV.set(0.03, -0.025, 0.03).multiplyScalar(Math.sin(k * Math.PI)));
      }
    }
    let propHand: THREE.Vector3 | null = null;
    if (m && RP && RP.left && RP.leftAmt > 0) {
      const target = RP.left === 'pocket' ? POCKET.clone()
        : toRoot(partPoint(m, RP.left, this.tmpV)).add(new THREE.Vector3(-0.03, -0.012, 0.012));
      const k = Math.min(1, RP.leftAmt);
      foreW = foreW.clone().lerp(target, k);
      if (k < 1) foreW.add(this.tmpV.set(-0.03, -0.025, 0.04).multiplyScalar(Math.sin(k * Math.PI)));
      leftAmt = Math.max(leftAmt, RP.leftAmt);
    }
    if (RP) propHand = foreW.clone().add(new THREE.Vector3(0.022, 0.012, -0.012));
    let gripHand = gripTarget ?? gripW;
    if (m && RP && RP.twirl !== 0 && m.trigger) gripHand = gripW.clone().lerp(toRoot(m.trigger.position).add(new THREE.Vector3(0.012, -0.012, 0.03)), Math.min(1, Math.abs(Math.sin(RP.twirl / 2)) * 3));
    if (m && boltHand > 0 && m.boltKnob) gripHand = gripW.clone().lerp(toRoot(m.boltKnob, m.bolt).add(new THREE.Vector3(0.01, -0.02, 0.035)), boltHand);
    // lever guns: the shooting hand rides the lever loop down and back up
    if (m && m.lever && m.boltKnob && leverOpen > 0) gripHand = gripW.clone().lerp(toRoot(m.boltKnob, m.lever).add(new THREE.Vector3(0.012, 0.004, 0.012)), leverOpen * 0.75);
    // glide the hands too when an action was cut short
    if (this.blendT > 0 && this.hasLast) {
      const k = Math.max(1 - Math.exp(-dt / 0.09), Math.min(1, dt / this.blendT)); // the hands a little slower than the gun: they have further to come back
      foreW = this.lastL.clone().lerp(foreW, k);
      gripHand = this.lastR.clone().lerp(gripHand, k);
      this.blendT -= dt;
    }
    {
      const g = this.gv; g.length = 3;
      g[0] = foreW.x; g[1] = foreW.y; g[2] = foreW.z; this.gL.step(g, dt); foreW = foreW.clone().set(g[0], g[1], g[2]);
      g[0] = gripHand.x; g[1] = gripHand.y; g[2] = gripHand.z; this.gR.step(g, dt); gripHand = gripHand.clone().set(g[0], g[1], g[2]);
    }
    this.lastL.copy(foreW); this.lastR.copy(gripHand); this.hasLast = true;
    // scrap line: what the hands carry (a coconut, a harpoon, a fistful of scrap, a fresh cell...)
    if (m && this.scrap) {
      const inv = this.tmpInv.copy(W).invert();
      if (SP.held) SP.held.position.copy(foreW).add(this.tmpV.set(0.018, 0.012, -0.02)).applyMatrix4(inv);
      if (SP.heldR) SP.heldR.position.copy(gripHand).add(this.tmpV.set(-0.014, 0.014, -0.02)).applyMatrix4(inv);
    }
    this.handR.position.copy(gripHand);
    this.handR.rotation.copy(this.pivot.rotation);
    this.handL.position.copy(foreW);
    this.handL.rotation.copy(this.pivot.rotation);
    // the magazine pulled from the gun rides in the support hand to the pouch (instead of sliding on down its rail)
    if (m && m.mag && magCarry > 0) {
      const rest = m.mag.userData.rest as THREE.Vector3;
      const rail = toRoot(rest.clone().addScaledVector(m.magDrop, magOff));
      const drop = toRoot(rest.clone().addScaledVector(m.magDrop, magOff + (m.kind === 'pistol' ? 0.09 : 0.1))).sub(toRoot(rest.clone().addScaledVector(m.magDrop, magOff)));
      const held = foreW.clone().add(this.tmpV.set(0.022, 0, 0)).sub(drop);
      const p = rail.lerp(held, magCarry).applyMatrix4(this.tmpInv.copy(W).invert());
      m.mag.position.copy(p);
      // turned a little in the fingers as it is carried down and in
      m.mag.rotation.x += magCarry * Math.min(1, foreW.distanceTo(home) * 4) * 0.5;
    }
    // ---------------------------------------------------------------- fingers
    // right: index along the trigger, on it while firing, closed round a bolt knob / lever loop / during a twirl
    const rPose: RightPose = (boltHand > 0.5 || leverOpen > 0.3 || (RP && RP.twirl !== 0)) ? 'grab' : this.triggerPull > 0.3 ? 'fire' : 'grip';
    // left: wrapped round the handguard; open while it travels; closed on a magazine / shell / round / loader;
    // pinching a charging handle, slide or feed cover
    const cup = cupGrip && leftAmt < 0.5 && support < 0.5;
    let lPose: LeftPose = 'support';
    const holding = shellHeld || roundHeld || (!!RP && !!RP.prop) || ((leftTo === 'mag' || leftTo === 'follower') && leftAmt > 0.75 && !magHidden);
    if (holding || pumpArm > 0.6) lPose = 'grab'; // (a loose fist while it pumps)
    else if ((leftTo === 'charge' || leftTo === 'cover') && leftAmt > 0.75) lPose = 'pinch';
    else if ((leftAmt > 0.06 && leftAmt < 0.94 && leftTo !== 'pump' && leftTo !== 'fore') || support > 0.15 || (RP && RP.leftAmt > 0.06 && RP.leftAmt < 0.9)) lPose = 'open';
    else if (RP && RP.left && RP.left !== 'pocket' && RP.leftAmt >= 0.9) lPose = 'pinch';
    this.showPoses(this.scrap && SP.rPose ? SP.rPose : rPose, cup && !(this.scrap && SP.leftAmt > 0.3) ? null : this.scrap && SP.lPose ? SP.lPose : lPose);
    // ---------------------------------------------------------------- arms (two-bone IK, elbows down and out)
    this.placeArm(this.armR, this.upperR, gripHand.clone().add(this.tmpV.set(0, -0.02, 0.04)), SHOULDER_R, POLE_R);
    this.placeArm(this.armL, this.upperL, foreW.clone().add(this.tmpV.set(0, -0.02, 0.03)), SHOULDER_L, POLE_L);
    // shell in the loading hand
    const rifleRound = m?.long?.round === 'rifle';
    this.shell.visible = (shellHeld || roundHeld) && !rifleRound;
    this.round.visible = (shellHeld || roundHeld) && rifleRound;
    const prop = this.round.visible ? this.round : this.shell;
    if (prop.visible) { prop.position.copy(foreW).add(new THREE.Vector3(0.01, 0.01, -0.03)); prop.rotation.copy(this.pivot.rotation); }
    if (m && RP && this.props) this.placeProps(m, RP, propHand!, W);
    const hideArms = ads > 0.95 && m?.sight.kind === 'scope';
    this.pivot.visible = !hideArms;
    this.handR.visible = this.handL.visible = this.armR.visible = this.armL.visible = this.upperR.visible = this.upperL.visible = !hideArms;
    // knife
    this.knife.visible = this.meleeT >= 0;
    if (this.knife.visible) {
      const t = Math.min(1, this.meleeT);
      this.knife.position.set(0.25 - t * 0.4, -0.12 + Math.sin(t * Math.PI) * 0.05, -0.35 - Math.sin(t * Math.PI) * 0.1);
      this.knife.rotation.set(0, 0.8 - t * 1.6, -0.5);
      this.handL.position.copy(this.knife.position).add(new THREE.Vector3(0, -0.01, 0.05));
      this.showPoses(rPose, 'grab');
      this.placeArm(this.armL, this.upperL, this.handL.position.clone(), SHOULDER_L, POLE_L);
    }
    this.grenade.visible = this.throwT >= 0 && this.throwT < 0.55;
    if (this.grenade.visible) {
      const t = this.throwT;
      this.grenade.position.set(-0.15, -0.15 + t * 0.3, -0.3 - t * 0.2);
      this.handL.position.copy(this.grenade.position).add(new THREE.Vector3(0, -0.04, 0.02));
      this.showPoses(rPose, 'grab');
      this.placeArm(this.armL, this.upperL, this.handL.position.clone(), SHOULDER_L, POLE_L);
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
      p: [0, 0, 0], r: [0, 0, 0], magOff: 0, magHidden: false, leftTo: 'fore' as 'fore' | 'mag' | 'charge' | 'pocket' | 'cover' | 'pump' | 'load' | 'follower', leftAmt: 0,
      charge: 0, cover: 0, boltHand: 0, boltRot: 0, boltBack: 0, shell: false, slideRelease: false, cylSpin: -1, glow: 0, slide: -1,
      // long guns of the arsenal expansion
      lever: 0, breech: 0, pump: 0, collar: 0, magRot: 0, leftMix: 0, round: false, marks: [] as [number, string][],
      // magazine riding in the support hand (0 = on its rail in the gun), and its tumble as it falls free
      magCarry: 0, magTumble: 0,
      // where the support hand starts the move from when it is not the handguard (it never jumps there first)
      leftFrom: '' as '' | 'pocket' | 'mag',
    };
    const empty = this.emptyReload;
    const L = m.long;
    const n = Math.max(1, this.reloadRounds);
    /**
     * One round at a time over [t0, t1]: the support hand goes to the pocket, comes back with a round
     * (shell or cartridge) and thumbs it into the loading point (gate, port, chamber, tube mouth).
     */
    const loadLoop = (t0: number, t1: number, cue: string) => {
      if (t > t0 - 0.06 && t < t1 + 0.06) { o.leftTo = 'load'; o.leftAmt = hold(t, t0 - 0.06, t0, t1, t1 + 0.06); }
      const u = seg(t, t0, t1) * n, ph = u - Math.floor(u);
      if (u > 0 && u < n) {
        o.leftMix = ph < 0.42 ? ease(seg(ph, 0.04, 0.42)) : 1 - ease(seg(ph, 0.5, 0.86));
        o.round = ph > 0.36 && ph < 0.9;
        o.p[2] += bell(ph, 0.84, 1) * 0.006; o.r[0] -= bell(ph, 0.84, 1) * 0.015;
      }
      for (let k = 0; k < n; k++) o.marks.push([t0 + ((k + 0.2) / n) * (t1 - t0), 'shellGrab'], [t0 + ((k + 0.88) / n) * (t1 - t0), cue]);
    };
    /** Lever thrown and closed over [a, b] (chambers a round after an empty reload). */
    const leverCycle = (a: number, b: number) => {
      o.lever = Math.max(o.lever, hold(t, a, a + (b - a) * 0.35, b - (b - a) * 0.35, b));
      o.marks.push([a + (b - a) * 0.1, 'leverOpen'], [b - (b - a) * 0.15, 'leverClose']);
    };
    // the gun is brought up and in to the chest to be worked on (the magwell / port where the eyes and the support
    // hand meet it), canted, its muzzle swung off-line toward the support side; px/py fine-tune each family
    const present = PRESENT[m.kind] ?? PRESENT.rifle;
    const tilt = (a: number, rzA: number, rxA: number, py: number, px = 0, ry = 0) => {
      const u = hold(t, 0, 0.16, 0.84, 1) * a;
      // a lifted, settling curve: the gun overshoots its presentation a touch and settles under its weight
      const k = u + bell(t, 0.1, 0.3) * 0.08 * a;
      o.r[2] += rzA * k; o.r[0] += (rxA + present[3]) * k; o.r[1] += (ry + present[4]) * k;
      o.p[0] += (present[0] - px) * k; o.p[1] += (present[1] - py * 0.5) * k; o.p[2] += present[2] * k;
    };
    /** standard detachable magazine swap: grab, pull, stow, fetch, insert, seat */
    const magSwap = (t0: number, t1: number, drop = false) => {
      const at = (u: number) => t0 + (t1 - t0) * u;
      if (drop) o.marks.push([at(0.03), 'magRelease'], [at(0.06), 'magOut'], [at(0.3), 'magDrop'], [at(0.36), 'magPouch'], [at(0.62), 'magIn'], [at(0.85), 'magSeat']);
      else o.marks.push([at(0.14), 'magRelease'], [at(0.2), 'magOut'], [at(0.4), 'magPouch'], [at(0.66), 'magIn'], [at(0.83), 'magSeat']);
      const u = seg(t, t0, t1);
      if (u <= 0 || u >= 1) return;
      if (drop) {
        // pistol: the empty one falls free, the hand fetches a new one
        if (u < 0.3) { const f = seg(u, 0.05, 0.3); o.magOff = 0.012 * seg(u, 0.03, 0.05) + 0.34 * f * f; o.magTumble = 0.9 * f * f; o.leftTo = 'pocket'; o.leftAmt = ease(seg(u, 0, 0.3)); }
        else if (u < 0.85) { o.magOff = 0.3 * (1 - ease(seg(u, 0.4, 0.85))); o.magHidden = u < 0.33; o.leftTo = 'mag'; o.leftFrom = 'pocket'; o.leftAmt = ease(seg(u, 0.3, 0.45)); o.magCarry = 1; }
        else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(u, 0.88, 1)); }
        if (u > 0.82 && u < 0.92) o.p[1] += bell(u, 0.82, 0.92) * 0.008;
        return;
      }
      if (u < 0.18) { o.leftTo = 'mag'; o.leftAmt = ease(seg(u, 0, 0.18)); }
      else if (u < 0.34) { o.leftTo = 'mag'; o.leftAmt = 1; o.magOff = 0.1 * ease(seg(u, 0.18, 0.34)); }
      else if (u < 0.5) { o.leftTo = 'pocket'; o.leftFrom = 'mag'; o.leftAmt = ease(seg(u, 0.34, 0.5)); o.magOff = 0.1; o.magCarry = 1; o.magHidden = u > 0.47; }
      else if (u < 0.82) { o.leftTo = 'mag'; o.leftFrom = 'pocket'; o.leftAmt = ease(seg(u, 0.5, 0.64)); o.magOff = 0.14 * (1 - ease(seg(u, 0.6, 0.82))) + 0.008; o.magCarry = 1; o.magHidden = u < 0.53; }
      else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(u, 0.88, 1)); o.magOff = 0.008 * (1 - seg(u, 0.82, 0.88)); o.p[1] += bell(u, 0.82, 0.92) * 0.012; o.r[0] -= bell(u, 0.82, 0.92) * 0.04; }
    };
    const chargeAt = (t0: number, t1: number) => {
      o.marks.push([t0 + (t1 - t0) * 0.3, 'chargeBack'], [t0 + (t1 - t0) * 0.62, 'chargeFwd']);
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
          o.marks.push([t0 + (t1 - t0) * 0.3, 'slideBack'], [t0 + (t1 - t0) * 0.62, 'slideFwd']);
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
          o.marks.push([empty ? 0.6 : 0.8, 'magTap']);
          if (empty) rack(0.67, 0.95);
          break;
        }
        tilt(1, 0.42, 0.14, 0.03, 0.02);
        magSwap(0.1, 0.68, true);
        if (empty && rig?.rack) { rack(0.7, 0.92); break; }
        if (empty) {
          o.marks.push([0.78, 'slideLock']);
          const u = seg(t, 0.7, 0.84);
          if (u > 0 && u < 1) { o.leftTo = 'charge'; o.leftAmt = bell(u, 0, 1); }
          if (t > 0.78) o.slideRelease = true;
          o.r[0] -= bell(t, 0.77, 0.86) * 0.06;
        }
        break;
      }
      case 'smg': case 'rifle': case 'autoShotgun':
        if (L?.load === 'enbloc') {
          // en-bloc clip: (a partial clip is released with the op-rod held back) a full one pushed down
          // through the open top, thumb clear as the bolt slams home
          tilt(1, 0.32, 0.12, 0.03, 0.02);
          // op-rod: already locked back on an empty gun, pulled back by hand on a partial clip; released at 0.64
          o.charge = t >= 0.64 ? 1 - ease(seg(t, 0.64, 0.67)) : empty ? 1 : ease(seg(t, 0.08, 0.16));
          if (!empty) {
            const u = seg(t, 0.06, 0.2);
            if (u > 0 && u < 1) { o.leftTo = 'charge'; o.leftAmt = bell(u, 0, 1); }
            o.magOff = 0.3 * ease(seg(t, 0.18, 0.26)); o.magHidden = t > 0.25 && t < 0.4;
            o.marks.push([0.19, 'ping']);
          } else o.magHidden = t < 0.4;
          if (t > 0.22 && t < 0.4) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(t, 0.22, 0.36)); }
          else if (t >= 0.4 && t < 0.72) { o.leftTo = 'mag'; o.leftAmt = 1; o.magOff = 0.26 * (1 - ease(seg(t, 0.42, 0.58))); o.p[1] -= bell(t, 0.56, 0.66) * 0.012; }
          else if (t >= 0.72) { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(t, 0.72, 0.86)); }
          if (t > 0.64 && t < 0.72) o.p[1] += bell(t, 0.64, 0.72) * 0.014;
          o.slideRelease = t > 0.66;
          o.marks.push([0.32, 'magPouch'], [0.58, 'clipIn'], [0.655, 'boltFwd']);
          break;
        }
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
        o.marks.push([0.12, 'coverOpen'], [0.68, 'beltLay'], [0.77, 'coverClose']);
        const a = seg(t, 0.08, 0.2);
        if (a > 0 && a < 1) { o.leftTo = 'cover'; o.leftAmt = bell(a, 0, 1); }
        magSwap(0.2, 0.64);
        const b = seg(t, 0.64, 0.8);
        if (b > 0 && b < 1) { o.leftTo = 'cover'; o.leftAmt = hold(b, 0, 0.3, 0.8, 1); }
        if (empty) chargeAt(0.8, 0.95);
        break;
      }
      case 'pump': {
        if (L?.load === 'gate') {
          // slide-action rifle: rounds through the side gate, then the slide run to chamber one
          tilt(1, 0.42, 0.1, 0.03, 0.03, 0.3);
          const end = empty ? 0.8 : 0.95;
          loadLoop(0.1, end, 'roundIn');
          if (empty) {
            const c = seg(t, 0.82, 0.98);
            if (c > 0 && c < 1) { o.leftTo = 'pump'; o.leftAmt = 1; o.pump = hold(c, 0.1, 0.4, 0.55, 0.85); }
            o.marks.push([0.88, 'slideBack'], [0.95, 'slideFwd']);
          }
          break;
        }
        // loading port up, one shell per cycle
        tilt(1, -0.55, 0.12, 0.02, -0.01);
        const n = Math.max(1, Math.round(this.reloadDur / 0.45));
        for (let k = 0; k < n; k++) o.marks.push([0.08 + ((k + 0.08) / n) * ((empty ? 0.8 : 0.95) - 0.08), 'shellGrab'], [0.08 + ((k + 0.5) / n) * ((empty ? 0.8 : 0.95) - 0.08), 'shellIn']);
        if (empty) o.marks.push([0.86, 'pumpBack'], [0.93, 'pumpFwd']);
        const u = seg(t, 0.08, empty ? 0.8 : 0.95) * n, ph = u - Math.floor(u);
        if (t < 0.08) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(t, 0.0, 0.08)); } // off the forend for the first shell
        if (u > 0 && u < n) {
          o.leftTo = 'pocket';
          // back to the pouch after each shell, except the last: the hand stays on the gun
          o.leftAmt = ph < 0.45 ? 1 - ease(seg(ph, 0.05, 0.45)) : u >= n - 1 ? 0 : ease(seg(ph, 0.6, 1));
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
        if (L?.load === 'stripper') {
          // bolt open, a five-round clip set in the guide, thumbed down into the magazine, bolt closed
          tilt(1, 0.32, 0.14, 0.03, 0.015);
          o.boltRot = hold(t, 0.04, 0.09, 0.88, 0.93); o.boltBack = hold(t, 0.09, 0.15, 0.82, 0.88); o.boltHand = hold(t, 0.0, 0.04, 0.93, 0.99);
          o.marks.push([0.1, 'boltOpen'], [0.45, 'clipIn'], [0.6, 'strip'], [0.86, 'boltClose']);
          if (empty) o.marks.push([0.14, 'case']);
          if (t < 0.18) { o.leftTo = 'fore'; o.magHidden = true; }
          else if (t < 0.34) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(t, 0.18, 0.32)); o.magHidden = true; }
          else if (t < 0.7) {
            o.leftTo = 'mag'; o.leftAmt = 1;
            o.magOff = 0.22 * (1 - ease(seg(t, 0.36, 0.46))) - 0.05 * ease(seg(t, 0.5, 0.66));
            o.p[1] -= bell(t, 0.5, 0.68) * 0.01;
          } else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(t, 0.72, 0.84)); o.magOff = -0.05; o.magHidden = t > 0.8; }
          break;
        }
        tilt(1, 0.35, 0.12, 0.03, 0.01);
        magSwap(0.08, empty ? 0.6 : 0.82);
        if (empty) {
          const c = this.boltCycle(t, 0.64, 0.92); o.boltRot = c.rot; o.boltBack = c.back; o.boltHand = c.hand;
          o.marks.push([0.654, 'boltLift'], [0.702, 'boltPull'], [0.79, 'boltPush'], [0.864, 'boltLock']);
        }
        break;
      case 'lever': {
        if (L?.load === 'top') {
          // action held open, shells dropped through the top of the receiver, lever closed
          tilt(1, 0.28, -0.12, 0.035, 0.02, 0.12);
          o.lever = hold(t, 0.04, 0.12, 0.86, 0.95);
          o.marks.push([0.06, 'leverOpen'], [0.93, 'leverClose']);
          if (empty) o.marks.push([0.1, 'case']);
          loadLoop(0.15, 0.84, 'shellIn');
        } else if (L?.load === 'tube') {
          // muzzle up: follower run to the muzzle, collar turned, rounds dropped in, collar back, follower released
          tilt(1, 0.25, 0.6, 0.07, 0.05, 0.12);
          const end = empty ? 0.8 : 0.94;
          const a = seg(t, 0.06, 0.16), b = seg(t, end - 0.08, end);
          if (t > 0.06 && t < end) { o.leftTo = 'follower'; o.leftAmt = t < 0.24 ? ease(a) : 1; }
          o.magOff = 0.43 * ease(seg(t, 0.14, 0.24)) * (1 - ease(b));
          o.collar = hold(t, 0.24, 0.29, end - 0.12, end - 0.08);
          o.marks.push([0.16, 'follower'], [0.27, 'collar'], [end - 0.1, 'collar'], [end - 0.04, 'followerHome']);
          if (t > 0.3 && t < end - 0.12) loadLoop(0.32, end - 0.14, 'roundIn');
          if (t >= end - 0.12 && t < end) { o.leftTo = 'follower'; o.leftAmt = 1 - ease(seg(t, end - 0.04, end)); }
          if (empty) leverCycle(0.84, 0.98);
        } else {
          // side loading gate: the gun rolled to show its right flank, one round per push
          tilt(1, 0.42, 0.1, 0.03, 0.03, 0.3);
          const end = empty ? 0.8 : 0.95;
          loadLoop(0.1, end, 'roundIn');
          if (empty) leverCycle(0.83, 0.98);
        }
        break;
      }
      case 'break': {
        // muzzle dropped, barrels open, extractors lift the fired cases, fresh shells in, snapped shut
        tilt(1, 0.18, -0.38, 0.04, 0.02, 0.1);
        o.breech = hold(t, 0.06, 0.16, 0.86, 0.93);
        o.magOff = 0.05 * ease(seg(t, 0.16, 0.22));
        o.magHidden = t > 0.24 && t < 0.3 + 0.52 * ((n - 0.1) / n);
        o.marks.push([0.08, 'breakOpen'], [0.2, 'extract'], [0.9, 'breakClose']);
        for (let k = 0; k < n; k++) o.marks.push([0.235, 'case']);
        if (t > 0.3) o.magOff = 0;
        loadLoop(0.3, 0.82, 'shellIn');
        break;
      }
      case 'tubeAuto': {
        // loading port up; on an empty gun the bolt is run with its handle to chamber the first shell
        tilt(1, -0.55, 0.12, 0.02, -0.01);
        const end = empty ? 0.8 : 0.95;
        loadLoop(0.08, end, 'shellIn');
        if (empty) chargeAt(0.82, 0.98); // the bolt run by its handle: no separate bolt cue (it would double the sound)
        break;
      }
      case 'rocket': {
        // venturi swung open, a fresh round fetched and slid in from behind, venturi locked
        tilt(1, -0.25, 0.08, 0.05, -0.03, -0.3);
        o.breech = hold(t, 0.08, 0.2, 0.78, 0.88);
        o.marks.push([0.1, 'breechOpen'], [0.7, 'rocketIn'], [0.86, 'breechClose']);
        if (t < 0.2) { o.leftTo = 'fore'; }
        else if (t < 0.38) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(t, 0.2, 0.34)); o.magHidden = true; }
        else if (t < 0.72) { o.leftTo = 'mag'; o.leftAmt = 1; o.magOff = 0.62 * (1 - ease(seg(t, 0.46, 0.7))); }
        else { o.leftTo = 'mag'; o.leftAmt = 1 - ease(seg(t, 0.86, 1)); }
        break;
      }
      case 'launcher': {
        tilt(1, 0.5, 0.2, 0.03, 0.02);
        o.marks.push([0.1, 'breakOpen'], [0.9, 'breakClose']);
        for (let k = 0; k < 6; k++) o.marks.push([0.16 + ((k + 0.1) / 6) * 0.7, 'shellGrab'], [0.16 + ((k + 0.55) / 6) * 0.7, 'shellIn']);
        const u = seg(t, 0.16, 0.86) * 6, ph = u - Math.floor(u);
        if (t > 0.08 && t < 0.16) { o.leftTo = 'pocket'; o.leftAmt = ease(seg(t, 0.08, 0.16)); }
        if (u > 0 && u < 6) {
          o.leftTo = 'pocket'; o.leftAmt = ph < 0.5 ? 1 - ease(seg(ph, 0.05, 0.5)) : u >= 5 ? 0 : ease(seg(ph, 0.6, 1));
          o.shell = ph < 0.55;
        }
        // index the cylinder one chamber per loaded round
        o.cylSpin = (Math.PI / 3) * Math.max(0, Math.min(6, Math.floor(u + 0.45)));
        break;
      }
      case 'scrap':
        if (m.script) o.marks = m.script.reloadMarks(empty, n);
        break;
      case 'energy': {
        tilt(1, 0.32, 0.12, 0.03, 0.01);
        o.marks.push([0.12, 'cellOut'], [0.53, 'cellIn'], [0.72, 'chargeUp']);
        const u = seg(t, 0.1, 0.72);
        if (u > 0 && u < 1) {
          if (u < 0.25) { o.magOff = 0.3 * ease(seg(u, 0.02, 0.25)); o.magHidden = u > 0.2; o.leftTo = 'pocket'; o.leftAmt = ease(seg(u, 0, 0.25)); }
          else { o.leftTo = 'mag'; o.leftAmt = u < 0.9 ? 1 : 1 - seg(u, 0.9, 1); o.magOff = 0.25 * (1 - ease(seg(u, 0.3, 0.75))); o.magHidden = u < 0.32; }
        }
        o.glow = bell(t, 0.7, 0.95) * 1.5;
        break;
      }
    }
    // rock-in magazines (AK, FAL): the magazine tips about its front lug as it leaves and goes back in
    if (L?.magRock && o.magOff > 0 && !o.magHidden) o.magRot = Math.min(1, o.magOff / 0.06);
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

  private showPoses(r: RightPose, l: LeftPose | null) {
    for (const k of Object.keys(this.rPoses) as RightPose[]) this.rPoses[k].visible = k === r;
    for (const k of Object.keys(this.lPoses) as LeftPose[]) this.lPoses[k].visible = k === l;
    this.handCup.visible = l === null;
  }

  /**
   * Two-bone arm (all in root space): forearm from the wrist to the elbow, upper arm on to the shoulder. The
   * elbow sits on the circle the two bones allow, on the side of `pole` (down and out); a hand beyond reach
   * stretches both bones a little rather than detaching.
   */
  private placeArm(fore: THREE.Mesh, upper: THREE.Mesh, wrist: THREE.Vector3, shoulder: THREE.Vector3, pole: THREE.Vector3) {
    const d = this.tmpV.copy(wrist).sub(shoulder);
    const L = Math.max(1e-4, d.length());
    d.divideScalar(L);
    let a = ARM_UPPER, b = ARM_FORE;
    const reach = (a + b) * 0.985;
    if (L > reach) { const s = L / reach; a *= s; b *= s; }
    const x = Math.max(0, Math.min(a, (a * a - b * b + L * L) / (2 * L)));
    const hgt = Math.sqrt(Math.max(0, a * a - x * x));
    const pp = pole.clone().sub(shoulder);
    pp.addScaledVector(d, -pp.dot(d));
    if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0);
    pp.normalize();
    const elbow = shoulder.clone().addScaledVector(d, x).addScaledVector(pp, hgt);
    placeSeg(fore, wrist, elbow);
    placeSeg(upper, elbow, shoulder);
  }
}

/** A unit (+Z, 0..1) limb mesh stretched from `from` to `to`. */
function placeSeg(seg: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
  seg.position.copy(from);
  const dir = to.clone().sub(from);
  const len = dir.length();
  seg.scale.set(1, 1, len);
  seg.quaternion.setFromUnitVectors(Z_AXIS, dir.divideScalar(len || 1));
}
