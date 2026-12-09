import * as THREE from 'three';
import { TIER_COLOR } from '../../shared/weapons';
import type { Materials } from './materials';
import { GunBuilder, setDetail, box, hollow, lathe, loop, pin, plan, post, profile, rail, ring, rod, section, type P } from './gunKit';
import { gunMaterial } from './gunMaterials';
import { drifter, lodestar, sovereign, undertaker } from './revolverModels';
import { lancet, marshal, wraith } from './pistolModels';
import { bazooka, bulwark, ravager } from './heavyModels';
import { bastion, huntsman, requiem } from './sniperModels';
import { deadwood, ferryman, trench, vanguard } from './shotgunModels';
import { ak47, garrison, parafal, scar, talon } from './rifleModels';
import { frontier, goldcrest, pilgrim } from './repeaterModels';
import { hush, tempest, thompson, viper } from './smgModels';
import { acid, gaslauncher, incinerator, nailgun, railgun, ricochet, sawlauncher, sonic } from './labModels';
import { bottlerocket, coconut, dartgun, doublebarrel, harpoon, junk, nailer, paint, pipecannon, scraprevolver, shock, sling } from './scrapModels';
export { camoTime } from './gunMaterials';

/**
 * The arsenal. Every weapon is modelled from real geometry (bevelled profiles with cut-outs, lathed
 * barrels and muzzle devices, separate moving parts) in metres, weapon-local axes: -Z = muzzle,
 * +Y = up, +X = right. Static parts are merged per finish by GunBuilder.
 *
 * SIGHTS: each weapon declares its sight line `sight.y` (height above the weapon origin, on x = 0)
 * and the z of its rear element. Iron sights are built so the top of the front post and the top of
 * the rear ears/notch (or the centre of the rear aperture) lie exactly on that line; optics are
 * hollow (open window / tube) with the reticle on the same line. The viewmodel's ADS pose puts this
 * line on the camera axis, which is also the shot direction sent to the server.
 */

export type AnimKind = 'pistol' | 'revolver' | 'smg' | 'rifle' | 'bullpup' | 'pump' | 'autoShotgun' | 'bolt' | 'lmg' | 'launcher' | 'energy'
  | 'lever' | 'break' | 'tubeAuto' | 'rocket' | 'scrap';

/** What a scrap-line weapon's own choreography is asked to pose this frame (see Viewmodel). */
export interface ScrapCtx {
  dt: number;
  time: number;
  /** after-shot action 0..1 (-1: none running) */
  cycle: number;
  /** reload 0..1 (-1: not reloading), whether it started on an empty gun, rounds going in */
  reload: number;
  empty: boolean;
  rounds: number;
  /** inspection 0..1 (-1: none) */
  inspect: number;
  /** rounds in the gun now */
  ammo: number;
  /** seconds since the last shot / since the last dry pull (large when none) */
  fire: number;
  dry: number;
  ads: number;
  /** draw / holster 0..1 (1 = settled in the hands) */
  draw: number;
  /** experimental line: trigger held, coil charge 0..1, barrel spin 0..1, a continuous stream running */
  held: boolean;
  charge: number;
  spin: number;
  stream: boolean;
}
/** The pose a scrap choreography returns: gun offset, where each hand goes, what the hands hold. */
export interface ScrapPose {
  p: [number, number, number];
  r: [number, number, number];
  /** support hand: target (weapon space, in `leftPart`'s frame when given) or the pocket; amount 0..1 */
  left: THREE.Vector3 | 'pocket' | null;
  leftPart: THREE.Object3D | null;
  leftFrom: 'pocket' | null;
  leftAmt: number;
  /** shooting hand off the grip (charging lever, pouch, ramrod...) */
  right: THREE.Vector3 | 'pocket' | null;
  rightPart: THREE.Object3D | null;
  rightAmt: number;
  lPose: 'support' | 'open' | 'grab' | 'pinch' | null;
  rPose: 'grip' | 'fire' | 'grab' | null;
  /** parts carried in the support / shooting hand this frame (moved there by the viewmodel) */
  held: THREE.Object3D | null;
  heldR: THREE.Object3D | null;
  /** extra glow of emissive parts */
  glow: number;
}
/**
 * Choreography of a scrap-line weapon: each of the twelve improvised guns works its own parts (pouch and
 * bands, hopper lid, harpoon bands, breech cap...) for the shot, the reload and the inspection.
 */
export interface ScrapScript {
  /** inspection / draw style and how the gun is carried (one hand, two hands, a heavy piece) */
  style: 'pistol' | 'long' | 'heavy' | 'shotgun';
  /** hand-worked action after each shot (base seconds; shortened to the fire interval), with its foley */
  cycle?: number;
  cycleMarks?: [number, string][];
  /** foley of the reload at normalised times; 'case' throws a spent piece from the eject point */
  reloadMarks(empty: boolean, rounds: number): [number, string][];
  /** binds to one built copy of the model (parts looked up by name) and returns its per-frame animator */
  bind(find: (name: string) => THREE.Object3D | null): (c: ScrapCtx, out: ScrapPose) => void;
}

/** Per-weapon override of its family's recoil feel (see Viewmodel HANDLING). */
export interface HandlingTweak { kick?: number; rise?: number; roll?: number; side?: number; shake?: number; spring?: number; damp?: number; flash?: number; slide?: number }

/** Choreography choices of a self-loading pistol built with its own rig (the survivors' pistol line). */
export interface PistolRig {
  /** 'drop': the empty magazine falls free; 'machine': long magazine stripped out, palm-seated, overhand rack */
  reload: 'drop' | 'machine';
  /** the support hand holds the model's `fore` point (a spare-magazine foregrip) instead of cupping the grip */
  foregrip: boolean;
  /** how far the cocked hammer falls on a shot (rad) */
  hammerFall: number;
  /** an empty reload ends by racking the slide at the rear serrations (`chargeKnob`) */
  rack: boolean;
}

/** Mechanism of a long gun from the arsenal expansion (drives its cycling and reload choreography). */
export interface LongRig {
  /**
   * How rounds go in: detachable magazine, side loading gate, magazine tube filled at the muzzle end,
   * through the top of the open action, loading port under the receiver, open breech, stripper clip
   * pressed down through the open bolt, en-bloc clip pressed down into the receiver.
   */
  load: 'mag' | 'gate' | 'tube' | 'top' | 'port' | 'breech' | 'stripper' | 'enbloc';
  /** lever throw (rad, opening downward about the lever pivot) */
  leverOpen?: number;
  /** travel of the bolt a lever / slide drives (m) */
  boltTravel?: number;
  /** hinge travel of a break-open breech (barrels drop about X) or a swinging venturi (about Y) */
  breechOpen?: number;
  breechAxis?: 'x' | 'y';
  /** straight-pull bolt: no rotation, straight back and forward */
  straightPull?: boolean;
  /** the magazine rocks out about its front lug (rad, + = rear swings down first) */
  magRock?: number;
  /** cartridge carried by the loading hand */
  round?: 'shell' | 'rifle' | 'magnum';
}

/** A point fixed to a moving part (part-local coordinates; part '' = the weapon root). */
export interface PartPoint { part: string; p: THREE.Vector3 }

/** Moving parts and choreography choices of a revolver. */
export interface RevolverRig {
  /** swing-out crane, loading gate (one round at a time) or hinged top-break frame */
  action: 'swing' | 'gate' | 'break';
  /** reload style: speedloader, full moon clip, single rounds through the gate, stripper strip */
  load: 'speedloader' | 'moonclip' | 'single' | 'strip';
  /** equip flourish */
  draw: 'roll' | 'cock' | 'present' | 'twirl';
  /** single action: hammer rests cocked and is thumbed back after every shot */
  singleAction: boolean;
  chambers: number;
  crane: THREE.Object3D | null;
  gate: THREE.Object3D | null;
  breakTop: THREE.Object3D | null;
  latch: THREE.Object3D | null;
  ejector: THREE.Object3D | null;
  ejectorTravel: number;
  ejRod: THREE.Object3D | null;
  /** one part per chamber (cartridge), in chamber order starting at the top */
  rounds: THREE.Object3D[];
  clip: THREE.Object3D | null;
  /** open angle of the crane / gate / barrel (radians) */
  craneOpen: number;
  /** angle of the chamber behind the loading gate (around the cylinder axis, 0 = +X) */
  gateChamber: number;
  /** hammer travel between down and cocked (radians, + = rearward) */
  hammerCock: number;
  /** cartridge diameter (spent cases) */
  caliber: number;
  points: { cylRear: PartPoint; gap: PartPoint };
}
export type SightKind = 'iron' | 'aperture' | 'dot' | 'holo' | 'prism' | 'scope';

export interface SightInfo {
  kind: SightKind;
  y: number; // sight line height (weapon space, x = 0)
  zRear: number; // rear-most sight element
  zFront: number; // front sight / objective
  relief: number; // eye distance behind zRear when aiming
}

export interface WeaponModel {
  id: string;
  kind: AnimKind;
  group: THREE.Group;
  muzzle: THREE.Object3D;
  eject: THREE.Object3D; // ejection port (casings)
  mag: THREE.Object3D | null;
  slide: THREE.Object3D | null; // pistol slide / bolt carrier (recoils every shot)
  pump: THREE.Object3D | null;
  bolt: THREE.Object3D | null; // manual bolt (sniper)
  trigger: THREE.Object3D | null;
  charge: THREE.Object3D | null; // charging handle
  cover: THREE.Object3D | null; // LMG feed cover
  hammer: THREE.Object3D | null;
  cylinder: THREE.Object3D | null;
  reticle: THREE.Object3D | null;
  grip: THREE.Vector3; // right hand
  fore: THREE.Vector3; // left hand
  chargeKnob: THREE.Vector3 | null; // where the left hand grabs to charge
  boltKnob: THREE.Vector3 | null; // bolt handle knob (rest position)
  magDrop: THREE.Vector3; // unit direction the magazine leaves the gun
  sight: SightInfo;
  sightY: number;
  hip: THREE.Vector3;
  length: number;
  glow: THREE.Object3D[];
  tris: number;
  revolver: RevolverRig | null;
  pistol: PistolRig | null;
  handling: HandlingTweak | null;
  /** lever of a lever action (pivots at its own origin) */
  lever: THREE.Object3D | null;
  /** break-open barrels / swinging venturi (pivots on its hinge) */
  breech: THREE.Object3D | null;
  long: LongRig | null;
  /** where the loading hand puts rounds in (gate, tube mouth, open action, port), weapon space */
  loadPoint: THREE.Vector3 | null;
  /** scrap line: the weapon's own choreography */
  script: ScrapScript | null;
}

// --------------------------------------------------------------------------------- materials
const reticleMats = new Map<number, THREE.MeshBasicMaterial>();
export function reticleMat(color: number) {
  let m = reticleMats.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false, side: THREE.DoubleSide });
    reticleMats.set(color, m);
  }
  return m;
}
export function lensMat() {
  return gunMaterial('lens', { color: 0x16242c, metalness: 0.9, roughness: 0.05, wear: 0, grime: 0, scratches: 0, grain: 0, transparent: true, opacity: 0.22 });
}
export function paintMat(color: number, glow = 0) {
  return gunMaterial('paint' + color.toString(16) + glow, { color, metalness: 0, roughness: 0.6, wear: 0.2, grime: 0.2, scratches: 0.1, grain: 0.2, emissive: glow ? color : 0, emissiveIntensity: glow });
}
export function glowMat(color: number, intensity = 3) {
  return gunMaterial('glow' + color.toString(16) + intensity, { color: 0x05080a, metalness: 0.2, roughness: 0.4, wear: 0, grime: 0, scratches: 0, grain: 0, emissive: color, emissiveIntensity: intensity });
}

// ------------------------------------------------------------------------------- components
type K = GunBuilder;
const Y = (v: number) => v;

/** Rear notch sight: ear tops on the sight line, square notch between them. */
export function rearNotch(k: K, z: number, ys: number, baseY: number, fin: string = 'blued', notch = 0.0036, earW = 0.0065, earH = 0.0045, depth = 0.008, into?: THREE.Object3D) {
  const w = notch + 2 * earW;
  k.add(fin, box(w, ys - earH - baseY, depth, 0, (baseY + ys - earH) / 2, z, 0.0008), into);
  for (const s of [-1, 1]) k.add(fin, box(earW, earH, depth, s * (notch / 2 + earW / 2), ys - earH / 2, z, 0.0005), into);
}
/** Front post whose top sits exactly on the sight line, with optional protective ears. */
export function frontPost(k: K, z: number, ys: number, baseY: number, fin: string = 'blued', w = 0.0026, ears = 0, into?: THREE.Object3D) {
  k.add(fin, box(w, ys - baseY, 0.0045, 0, (ys + baseY) / 2, z, 0.0003), into);
  if (ears > 0) {
    for (const s of [-1, 1]) k.add(fin, box(0.0035, ys + 0.004 - baseY, 0.008, s * ears, (ys + 0.004 + baseY) / 2, z, 0.0006), into);
    k.add(fin, box(ears * 2 + 0.0035, 0.004, 0.009, 0, baseY + 0.002, z, 0.0006), into);
  }
}
/** Peep / ghost ring: aperture centred on the sight line. */
export function aperture(k: K, z: number, ys: number, baseY: number, rIn: number, rOut: number, fin: string = 'blued', ears = true) {
  k.add(fin, hollow(rOut, rIn, z - 0.0025, z + 0.0025, ys, 0, 22));
  k.add(fin, box(rOut * 1.3, ys - rOut + 0.001 - baseY, 0.009, 0, (ys - rOut + 0.001 + baseY) / 2, z, 0.0008));
  if (ears) for (const s of [-1, 1]) k.add(fin, box(0.004, rOut * 2 + 0.004, 0.01, s * (rOut + 0.003), ys, z, 0.0008));
}
function dotOnPost(k: K, z: number, y: number, color = 0xe8e6dc, glow = 0) {
  k.mesh(new THREE.CircleGeometry(0.0009, 10).translate(0, y, z), paintMat(color, glow));
}
/** Rifle trigger guard + moving trigger. Returns the trigger part. */
export function triggerGroup(k: K, z: number, y: number, fin: string = 'polymer', len = 0.046) {
  const outer: P[] = [[z + 0.012, y], [z - len + 0.006, y], [z - len, y - 0.006, 0.004], [z - len, y - 0.024, 0.007], [z - len + 0.008, y - 0.028, 0.004], [z + 0.014, y - 0.028, 0.004], [z + 0.016, y - 0.02]];
  const hole: P[] = [[z + 0.01, y - 0.004], [z - len + 0.007, y - 0.004], [z - len + 0.004, y - 0.008, 0.003], [z - len + 0.004, y - 0.021, 0.005], [z - len + 0.01, y - 0.024, 0.003], [z + 0.012, y - 0.024]];
  k.add(fin, profile(outer, 0.011, { holes: [hole], bevel: 0.0012 }));
  const t = k.part('trigger', { x: 0, y: y - 0.003, z: z - 0.014 });
  k.add('blued', profile([[z - 0.011, y - 0.002], [z - 0.013, y - 0.009], [z - 0.019, y - 0.017, 0.004], [z - 0.016, y - 0.019], [z - 0.008, y - 0.011, 0.003], [z - 0.005, y - 0.002]], 0.0055, { bevel: 0.0008 }), t);
  return t;
}
/** Polymer pistol grip, raked back, with a finger swell and palm swell. */
export function rifleGrip(k: K, z: number, y: number, fin: 'polymer' | 'wood' | 'olive' | 'tan' = 'polymer', rake = 0.32, len = 0.1, w = 0.03) {
  const g = profile([[-0.015, 0.002], [0.017, 0.002], [0.021, -0.018, 0.01], [0.019, -len, 0.009], [-0.014, -len, 0.008], [-0.015, -len * 0.62, 0.012], [-0.019, -len * 0.42, 0.01], [-0.016, -len * 0.2, 0.012]], w, { bevel: 0.003, curve: 5 });
  g.rotateX(-rake).translate(0, y, z);
  k.add(fin, g);
  // base cap
  k.add('polymer', box(w * 0.92, 0.005, 0.034, 0, y - len * Math.cos(rake) - 0.001, z + len * Math.sin(rake) + 0.002, 0.0015).rotateX(0));
}
/** Curved / straight box magazine as its own part. `curve` = forward sweep at the bottom. */
export function boxMag(k: K, zFront: number, zBack: number, yTop: number, len: number, curve: number, w: number, fin: 'polymer' | 'steel' | 'blued' | 'olive' | 'tan', ribs = 0, rake = 0) {
  const pivot = { x: 0, y: yTop, z: (zFront + zBack) / 2 };
  const m = k.part('mag', pivot);
  const N = 8, front: P[] = [], back: P[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, yy = yTop - len * t, off = curve * t * t + rake * len * t;
    front.push([zFront - off, yy]); back.push([zBack - off, yy]);
  }
  back[N] = [back[N][0], back[N][1], 0.003]; front[N] = [front[N][0], front[N][1], 0.003];
  k.add(fin, profile([...back, ...front.reverse()], w, { bevel: 0.0016 }), m);
  const endOff = curve + rake * len, slope = Math.atan2(2 * curve / len + rake, 1);
  // floor plate
  const fp = box(w + 0.003, 0.007, zBack - zFront + 0.008, 0, 0, 0, 0.0014).rotateX(-slope).translate(0, yTop - len - 0.002, (zFront + zBack) / 2 - endOff);
  k.add(fin === 'steel' || fin === 'blued' ? 'polymer' : fin, fp, m);
  for (let r = 0; r < ribs; r++) {
    const t = 0.2 + (r / Math.max(1, ribs - 1)) * 0.55, yy = yTop - len * t, off = curve * t * t + rake * len * t;
    const sl = Math.atan2(2 * curve * t / len + rake, 1);
    for (const s of [-1, 1]) k.add(fin, box(0.0016, 0.0035, (zBack - zFront) * 0.62, 0, 0, 0, 0.0005).rotateX(-sl).translate(s * (w / 2 + 0.0004), yy, (zFront + zBack) / 2 - off), m);
  }
  // top round visible at the feed lips
  k.add('brass', rod(0.0042, zFront + 0.004, zBack - 0.006, yTop + 0.002, 0, 10), m);
  return m;
}
/** Collapsible-stock buffer tube with castle nut. */
export function bufferTube(k: K, z0: number, z1: number, y: number, r = 0.0145) {
  k.add('alu', rod(r, z0, z1, y, 0, 18));
  k.add('blued', hollow(r + 0.0035, r, z0, z0 + 0.008, y, 0, 12));
}
/** Muzzle brake built from separate baffles (real ports between them). */
export function brake(k: K, z0: number, len: number, y: number, r: number, baffles = 3, fin: 'steel' | 'blued' = 'blued') {
  const step = len / (baffles * 2 - 1);
  for (let b = 0; b < baffles; b++) k.add(fin, hollow(r, r * 0.5, z0 - b * 2 * step, z0 - b * 2 * step - step, y, 0, 16));
  for (const s of [-1, 1]) k.add(fin, box(r * 1.1, 0.004, len, 0, y + s * (r - 0.002), z0 - len / 2, 0.0008));
}
/** Birdcage-style flash hider: base collar + prongs with real slots. */
export function flashHider(k: K, z0: number, len: number, y: number, r: number, prongs = 4) {
  k.add('blued', hollow(r, r * 0.55, z0, z0 - len * 0.35, y, 0, 16));
  for (let p = 0; p < prongs; p++) {
    const a = (p / prongs) * Math.PI * 2 + Math.PI / prongs;
    k.add('blued', box(0.0034, 0.0034, len * 0.65, 0, 0, 0, 0.0006).translate(Math.cos(a) * (r - 0.002), y + Math.sin(a) * (r - 0.002), z0 - len * 0.35 - len * 0.325));
  }
  k.add('blued', hollow(r, r - 0.0025, z0 - len + 0.004, z0 - len, y, 0, 16));
}
/** Bore: dark disc a little inside the muzzle so the barrel reads hollow. */
export function bore(k: K, z: number, y: number, r: number) {
  k.mesh(new THREE.CircleGeometry(r, 14).translate(0, y, z + 0.006), new THREE.MeshBasicMaterial({ color: 0x020202 }));
}

// ----------------------------------------------------------------------------------- optics
/** Tube red dot: hollow body, front/rear lenses, turrets; dot reticle on the axis. */
export function tubeDot(k: K, z0: number, z1: number, ys: number, railY: number, color = 0xff2a1a) {
  const rO = 0.0165, rI = 0.0136;
  k.add('alu', hollow(rO, rI, z0, z1, ys, 0, 24));
  k.add('alu', hollow(rO + 0.002, rI, z1 + 0.012, z1, ys, 0, 24)); // objective hood
  k.add('alu', hollow(rO + 0.0015, rI, z0, z0 - 0.008, ys, 0, 24)); // eyepiece ring
  k.add('alu', post(0.007, 0.007, 0, ys + rO - 0.002, (z0 + z1) / 2, 14)); // elevation turret
  k.add('alu', pin(0.007, 0.007, rO + 0.0015, ys, (z0 + z1) / 2, 14)); // windage turret
  k.add('alu', box(0.016, ys - rO - railY + 0.003, Math.abs(z1 - z0) * 0.5, 0, (ys - rO + 0.003 + railY) / 2, (z0 + z1) / 2, 0.001)); // mount
  k.add('blued', pin(0.0025, 0.03, 0.002, railY + 0.004, (z0 + z1) / 2, 8)); // cross bolt
  k.mesh(new THREE.CircleGeometry(rI, 24).translate(0, ys, z1 + 0.006), lensMat());
  const ret = k.mesh(new THREE.CircleGeometry(0.00055, 12).translate(0, ys, z1 + 0.009), reticleMat(color));
  ret.name = 'reticle';
  return ret;
}
/** Mini reflex: open frame window on a low base. */
export function miniReflex(k: K, z: number, ys: number, railY: number) {
  const hw = 0.0125, top = ys + 0.0095, bot = railY;
  const outer: P[] = [[-hw, bot], [hw, bot], [hw, top - 0.004, 0.004], [hw - 0.004, top, 0.004], [-hw + 0.004, top, 0.004], [-hw, top - 0.004, 0.004]];
  const win: P[] = [[-0.0095, ys - 0.0072, 0.002], [0.0095, ys - 0.0072, 0.002], [0.0095, ys + 0.0072, 0.003], [-0.0095, ys + 0.0072, 0.003]];
  k.add('alu', section(outer, z - 0.004, z + 0.004, { holes: [win], bevel: 0.0008 }));
  k.add('alu', box(hw * 2, 0.008, 0.03, 0, railY + 0.004, z + 0.01, 0.0012)); // base with emitter
  k.add('blued', box(0.005, 0.0025, 0.004, 0, railY + 0.009, z + 0.02, 0.0005));
  k.mesh(new THREE.PlaneGeometry(0.019, 0.0144).translate(0, ys, z - 0.001), lensMat());
  const ret = k.mesh(new THREE.CircleGeometry(0.0005, 12).translate(0, ys, z - 0.0025), reticleMat(0xff2a1a));
  ret.name = 'reticle';
  return ret;
}
/** Box holographic sight: rectangular window, hood, battery cap; ring-and-dot reticle. */
export function holoSight(k: K, z0: number, z1: number, ys: number, railY: number, color = 0xff3020) {
  const hw = 0.019, top = ys + 0.017, bot = ys - 0.019;
  const win: P[] = [[-0.0135, ys - 0.011, 0.002], [0.0135, ys - 0.011, 0.002], [0.0135, ys + 0.0115, 0.003], [-0.0135, ys + 0.0115, 0.003]];
  const outer: P[] = [[-hw, bot, 0.003], [hw, bot, 0.003], [hw, top, 0.006], [-hw, top, 0.006]];
  k.add('alu', section(outer, z0, z0 - 0.006, { holes: [win], bevel: 0.001 })); // rear frame
  k.add('alu', section(outer, z1 + 0.006, z1, { holes: [win], bevel: 0.001 })); // front frame
  for (const s of [-1, 1]) k.add('alu', box(0.003, top - bot - 0.004, Math.abs(z1 - z0), s * (hw - 0.0015), (top + bot) / 2, (z0 + z1) / 2, 0.0008)); // hood sides
  k.add('alu', box(hw * 2, 0.003, Math.abs(z1 - z0), 0, top - 0.0015, (z0 + z1) / 2, 0.0008)); // hood top
  k.add('alu', box(hw * 2, bot - railY, Math.abs(z1 - z0) + 0.022, 0, (bot + railY) / 2, (z0 + z1) / 2 + 0.008, 0.0015)); // body/base
  k.add('rubber', box(0.006, 0.006, 0.006, hw + 0.002, bot - 0.004, z0 - 0.004, 0.001)); // buttons
  k.add('rubber', box(0.006, 0.006, 0.006, hw + 0.002, bot - 0.004, z0 - 0.013, 0.001));
  k.add('alu', pin(0.006, 0.012, -hw - 0.004, bot - 0.004, (z0 + z1) / 2 + 0.01, 14)); // battery cap
  k.add('blued', pin(0.003, hw * 2 + 0.012, 0, railY + 0.004, (z0 + z1) / 2, 8));
  k.mesh(new THREE.PlaneGeometry(0.027, 0.0225).translate(0, ys, z1 + 0.007), lensMat());
  const g = new THREE.Group();
  g.name = 'reticle';
  const m = reticleMat(color);
  g.add(new THREE.Mesh(new THREE.RingGeometry(0.0042, 0.0047, 40), m));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.00045, 12), m));
  for (let q = 0; q < 4; q++) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.0004, 0.0012), m);
    const a = (q / 4) * Math.PI * 2;
    t.position.set(Math.sin(a) * 0.0052, Math.cos(a) * 0.0052, 0);
    t.rotation.z = -a;
    g.add(t);
  }
  g.position.set(0, ys, z1 + 0.0085);
  k.root.add(g);
  return g;
}
/** Fixed-power prism optic: hollow tube, chevron reticle. */
export function prismSight(k: K, z0: number, z1: number, ys: number, railY: number) {
  const rI = 0.0142;
  k.add('alu', hollow(0.019, rI, z0, z0 - 0.024, ys, 0, 24)); // ocular
  k.add('alu', hollow(0.0175, rI, z0 - 0.024, z1 + 0.026, ys, 0, 24));
  k.add('alu', hollow(0.023, rI + 0.004, z1 + 0.026, z1, ys, 0, 24)); // objective bell
  k.add('alu', box(0.03, 0.016, 0.046, 0, ys - 0.0228, (z0 + z1) / 2, 0.003)); // prism housing, under the tube (clear bore)
  k.add('alu', post(0.0065, 0.006, 0, ys + 0.015, (z0 + z1) / 2, 12));
  k.add('alu', pin(0.0065, 0.008, 0.019, ys - 0.004, (z0 + z1) / 2, 12));
  k.add('alu', box(0.02, ys - 0.026 - railY, 0.05, 0, (ys - 0.026 + railY) / 2, (z0 + z1) / 2, 0.0012));
  for (const s of [-1, 1]) k.add('blued', pin(0.004, 0.006, s * 0.013, railY + 0.006, (z0 + z1) / 2 + s * 0.015, 10));
  k.mesh(new THREE.CircleGeometry(rI + 0.003, 24).translate(0, ys, z1 + 0.004), lensMat());
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.lineTo(0.0022, -0.0024); sh.lineTo(0.0016, -0.0024); sh.lineTo(0, -0.00065); sh.lineTo(-0.0016, -0.0024); sh.lineTo(-0.0022, -0.0024); sh.closePath();
  const g = new THREE.Group();
  g.name = 'reticle';
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), reticleMat(0xff3a10)));
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.0003, 0.006).translate(0, -0.0055, 0), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide })));
  g.position.set(0, ys, z1 + 0.01);
  k.root.add(g);
  return g;
}
/** Long-range scope: eyepiece, turret saddle, objective bell, rings. (Aiming uses the HUD reticle.) */
export function riflescope(k: K, z0: number, z1: number, ys: number, railY: number) {
  k.add('alu', lathe([[0.012, z0], [0.0205, z0], [0.0215, z0 - 0.012], [0.019, z0 - 0.04], [0.0155, z0 - 0.06], [0.0155, z1 + 0.11], [0.0175, z1 + 0.085], [0.0285, z1 + 0.04], [0.0285, z1], [0.024, z1]], ys, 0, 28));
  for (let r = 0; r < 3; r++) k.add('rubber', hollow(0.0222, 0.019, z0 - 0.004 - r * 0.006, z0 - 0.007 - r * 0.006, ys, 0, 24)); // eyepiece grip
  const zs = (z0 + z1) / 2 + 0.02;
  // turret saddle: a block around the tube with the bore left open
  const bore: P[] = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.cos(a) * 0.0152, ys + Math.sin(a) * 0.0152] as P; });
  k.add('alu', section([[-0.019, ys - 0.0175, 0.005], [0.019, ys - 0.0175, 0.005], [0.019, ys + 0.0175, 0.005], [-0.019, ys + 0.0175, 0.005]], zs + 0.025, zs - 0.025, { holes: [bore], bevel: 0.0008 }));
  k.add('alu', lathe([[0, 0], [0.011, 0], [0.011, 0.016], [0.0095, 0.018], [0, 0.018]], 0, 0, 22).rotateX(-Math.PI / 2).translate(0, ys + 0.014, zs)); // elevation
  for (let r = 0; r < 10; r++) { const a = (r / 10) * Math.PI * 2; k.add('alu', box(0.0016, 0.012, 0.0016, Math.cos(a) * 0.0112, ys + 0.024, zs + Math.sin(a) * 0.0112, 0.0003)); }
  k.add('alu', lathe([[0, 0], [0.009, 0], [0.009, 0.013], [0, 0.013]], 0, 0, 20).rotateX(-Math.PI / 2).rotateZ(-Math.PI / 2).translate(0.016, ys, zs)); // windage
  k.add('alu', lathe([[0, 0], [0.008, 0], [0.008, 0.011], [0, 0.011]], 0, 0, 20).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(-0.016, ys, zs)); // parallax
  for (const zr of [z0 - 0.075, z1 + 0.135]) {
    k.add('steel', hollow(0.0195, 0.0155, zr + 0.009, zr - 0.009, ys, 0, 22));
    k.add('steel', box(0.018, ys - 0.016 - railY, 0.018, 0, (ys - 0.016 + railY) / 2, zr, 0.0015));
    k.add('blued', pin(0.003, 0.03, 0, railY + 0.005, zr, 8));
  }
  k.mesh(new THREE.CircleGeometry(0.0235, 26).translate(0, ys, z1 + 0.004), lensMat());
  k.mesh(new THREE.CircleGeometry(0.012, 20).translate(0, ys, z0 - 0.002), lensMat());
}

// ----------------------------------------------------------------------------------- weapons
export interface GunOut {
  kind: AnimKind; sight: SightInfo; grip: THREE.Vector3; fore: THREE.Vector3; hip: THREE.Vector3; length: number;
  muzzle: THREE.Vector3; eject: THREE.Vector3; magDrop?: THREE.Vector3; chargeKnob?: THREE.Vector3; boltKnob?: THREE.Vector3;
  mag?: THREE.Object3D | null; slide?: THREE.Object3D | null; pump?: THREE.Object3D | null; bolt?: THREE.Object3D | null; trigger?: THREE.Object3D | null;
  charge?: THREE.Object3D | null; cover?: THREE.Object3D | null; hammer?: THREE.Object3D | null; cylinder?: THREE.Object3D | null; reticle?: THREE.Object3D | null;
  glow?: THREE.Object3D[];
  revolver?: RevolverRig; pistol?: PistolRig; handling?: HandlingTweak;
  lever?: THREE.Object3D | null; breech?: THREE.Object3D | null; long?: LongRig; loadPoint?: THREE.Vector3;
  script?: ScrapScript;
}
type Out = GunOut;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Semi-automatic pistol (polymer frame or all-steel), notch-and-post sights. */
function pistol(k: K, big: boolean): Out {
  const L = big ? 0.235 : 0.188, top = big ? 0.021 : 0.018, bot = -0.012, W = big ? 0.03 : 0.026;
  const zr = big ? 0.034 : 0.03, zf = zr - L;
  const slideFin = big ? 'bare' : 'steel';
  const slide = k.part('slide');
  const port0 = zr - 0.05, port1 = port0 - (big ? 0.05 : 0.036);
  k.add(slideFin, profile([
    [zr, bot, 0.002], [zr, top - 0.004, 0.003], [zr - 0.004, top, 0.002], [port0, top], [port0, top - 0.007], [port1, top - 0.007], [port1, top],
    [zf + 0.012, top, 0.003], [zf, top - 0.007, 0.007], [zf, bot, 0.002],
  ], W, { bevel: 0.0022 }), slide);
  // chamfered top edges
  for (const s of [-1, 1]) k.add(slideFin, box(0.004, 0.004, L - 0.02, s * (W / 2 - 0.0012), top - 0.0012, zr - L / 2 - 0.006, 0.0012).rotateZ(0), slide);
  // cocking serrations (raised ribs) rear and front
  for (let i = 0; i < 8; i++) k.add(slideFin, box(W + 0.0008, top - bot - 0.006, 0.0014, 0, (top + bot) / 2 - 0.001, zr - 0.006 - i * 0.0034, 0.0004), slide);
  for (let i = 0; i < 5; i++) k.add(slideFin, box(W + 0.0008, top - bot - 0.008, 0.0014, 0, (top + bot) / 2 - 0.002, zf + 0.03 + i * 0.0034, 0.0004), slide);
  // extractor + slide markings plate
  k.add('blued', box(0.0015, 0.004, 0.018, W / 2 + 0.0004, top - 0.009, port0 - 0.01, 0.0004), slide);
  // sights (on the slide)
  const ys = top + (big ? 0.0085 : 0.0075);
  rearNotch(k, zr - 0.008, ys, top, 'blued', 0.0036, 0.0068, 0.0045, 0.008, slide);
  frontPost(k, zf + 0.01, ys, top - 0.001, 'blued', 0.0028, 0, slide);
  if (big) k.mesh(new THREE.BoxGeometry(0.0012, 0.004, 0.0035).translate(0, ys - 0.0025, zf + 0.01), glowMat(0xff3010, 1.4), slide);
  else dotOnPost(k, zf + 0.0123, ys - 0.0022, 0x7dff9a, 1.2);
  for (const s of [-1, 1]) {
    const d = new THREE.CircleGeometry(0.0009, 10).translate(s * (0.0018 + 0.0034), ys - 0.0022, zr - 0.0039);
    k.mesh(d, paintMat(0x7dff9a, 1.2), slide);
  }
  // barrel hood visible through the port + crown
  k.in(k.root);
  k.add('bare', box(W * 0.68, 0.012, port0 - port1 + 0.01, 0, top - 0.0075, (port0 + port1) / 2, 0.001));
  if (big) {
    brake(k, zf - 0.001, 0.038, 0.0, 0.012, 2, 'blued');
    k.add('bare', rod(0.006, zf, zf - 0.002, 0));
  } else k.add('bare', hollow(0.0062, 0.0045, zf + 0.004, zf - 0.003, 0, 0, 16));
  bore(k, big ? zf - 0.036 : zf - 0.003, 0, 0.0045);
  // frame: dust cover with accessory rail, trigger guard
  const fFin = big ? 'steel' : 'polymer';
  k.add(fFin, profile([[zr - 0.006, bot], [zf + 0.008, bot], [zf + 0.006, bot - 0.012, 0.003], [-0.05, bot - 0.012], [-0.035, bot - 0.008], [zr - 0.006, bot - 0.008]], W - 0.002, { bevel: 0.0016 }));
  for (let i = 0; i < 3; i++) k.add(fFin, box(W - 0.004, 0.0025, 0.004, 0, bot - 0.0128, zf + 0.022 + i * 0.012, 0.0005));
  const gz = -0.004, gy = bot - 0.01;
  k.add(fFin, profile([[gz + 0.01, gy], [gz - 0.042, gy], [gz - 0.05, gy - 0.008, 0.005], [gz - 0.048, gy - 0.03, 0.009], [gz - 0.04, gy - 0.034, 0.005], [gz + 0.008, gy - 0.034]], 0.02, {
    holes: [[[gz + 0.004, gy - 0.004], [gz - 0.038, gy - 0.004], [gz - 0.044, gy - 0.01, 0.005], [gz - 0.042, gy - 0.026, 0.006], [gz - 0.036, gy - 0.029, 0.003], [gz + 0.004, gy - 0.029]]], bevel: 0.0015,
  }));
  // grip with beavertail
  const gripFin = big ? 'wood' : 'polymer';
  const gp: P[] = [[0.004, bot - 0.006], [0.0, gy - 0.034], [0.012, gy - 0.07, 0.01], [0.02, gy - 0.098, 0.005], [0.054, gy - 0.1, 0.005], [0.05, gy - 0.06, 0.012], [0.044, bot - 0.012, 0.01], [zr + 0.012, bot - 0.004, 0.004], [zr + 0.008, bot + 0.002, 0.003], [zr - 0.004, bot - 0.002]];
  k.add(big ? 'steel' : 'polymer', profile(gp, W - 0.002, { bevel: 0.003, curve: 5 }));
  if (big) for (const s of [-1, 1]) k.add('wood', profile([[0.008, gy - 0.008], [0.014, gy - 0.07, 0.008], [0.02, gy - 0.09, 0.004], [0.048, gy - 0.092, 0.004], [0.044, gy - 0.06, 0.01], [0.038, gy - 0.008, 0.006]], 0.004, { x: s * (W / 2), bevel: 0.0012 }));
  else for (let i = 0; i < 4; i++) k.add('polymer', box(W + 0.001, 0.003, 0.006, 0, gy - 0.045 - i * 0.012, 0.009 + i * 0.0026, 0.0008)); // finger grooves texture
  void gripFin;
  // hammer (exposed on the heavy pistol)
  let hammer: THREE.Object3D | null = null;
  if (big) {
    hammer = k.part('hammer', { x: 0, y: bot - 0.002, z: zr + 0.002 });
    k.add('blued', profile([[zr + 0.002, bot - 0.002], [zr + 0.004, bot + 0.012], [zr + 0.012, bot + 0.02, 0.004], [zr + 0.016, bot + 0.016], [zr + 0.008, bot + 0.004]], 0.008, { bevel: 0.001 }), hammer);
    k.in(k.root);
  }
  // controls
  k.add('blued', box(0.0022, 0.0045, 0.026, -W / 2 - 0.0008, bot - 0.002, port1 + 0.004, 0.0006)); // slide stop
  k.add('blued', box(0.0022, 0.004, 0.009, -W / 2 - 0.0008, bot - 0.006, zf + 0.05, 0.0006)); // takedown
  k.add('blued', pin(0.0034, W + 0.003, 0, gy - 0.008, gz + 0.012, 10)); // mag release
  k.add('bare', pin(0.0017, W + 0.0008, 0, bot - 0.006, gz - 0.002, 8));
  k.add('bare', pin(0.0017, W + 0.0008, 0, bot - 0.006, zr - 0.012, 8));
  const trigger = k.part('trigger', { x: 0, y: gy - 0.002, z: gz - 0.016 });
  k.add('blued', profile([[gz - 0.012, gy - 0.002], [gz - 0.015, gy - 0.012], [gz - 0.021, gy - 0.022, 0.004], [gz - 0.017, gy - 0.025], [gz - 0.009, gy - 0.014, 0.003], [gz - 0.006, gy - 0.002]], 0.0055, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  // magazine (steel body inside the grip, polymer floor plate)
  const mag = k.part('mag', { x: 0, y: bot - 0.01, z: 0.03 });
  const mz0 = 0.012, mz1 = 0.042, m0 = bot - 0.008, m1 = gy - 0.1;
  k.add('blued', profile([[mz0, m0], [mz1, m0], [mz1 + 0.012, m1], [mz0 + 0.012, m1]], W - 0.008, { bevel: 0.0008 }), mag);
  k.add('polymer', profile([[mz0 + 0.008, m1 + 0.002], [mz1 + 0.016, m1 + 0.002], [mz1 + 0.016, m1 - 0.006, 0.003], [mz0 + 0.008, m1 - 0.006, 0.002]], W - 0.002, { bevel: 0.0012 }), mag);
  k.add('brass', rod(0.0044, mz0 + 0.002, mz1 - 0.006, m0 + 0.001, 0, 10), mag);
  k.in(k.root);
  return {
    kind: 'pistol', slide, trigger, hammer, mag,
    sight: { kind: 'iron', y: ys, zRear: zr - 0.008, zFront: zf + 0.01, relief: big ? 0.25 : 0.24 },
    grip: V(0, gy - 0.03, 0.026), fore: V(-0.02, gy - 0.05, 0.0), hip: V(0.12, -0.088, -0.4), length: L,
    muzzle: V(0, 0, big ? zf - 0.04 : zf - 0.004), eject: V(W / 2, top - 0.004, (port0 + port1) / 2), magDrop: V(0, -1, 0.32).normalize(),
  };
}

function wasp(k: K): Out {
  // stamped steel receiver with cocking tube; diopter + hooded post
  const top = 0.024;
  k.add('steel', profile([[0.105, -0.019, 0.002], [0.105, top - 0.004, 0.004], [0.098, top, 0.003], [-0.086, top, 0.003], [-0.09, top - 0.01, 0.004], [-0.09, -0.019, 0.002]], 0.036, { bevel: 0.002 }));
  for (const s of [-1, 1]) k.add('steel', box(0.002, 0.0035, 0.16, s * 0.0185, 0.011, 0.0, 0.0008)); // pressed ribs
  k.add('blued', box(0.002, 0.012, 0.034, 0.0185, 0.002, -0.032, 0.0006)); // ejection port
  k.add('bare', box(0.0012, 0.008, 0.026, 0.0193, 0.002, -0.032, 0.0004)); // bolt face
  k.add('steel', rod(0.0118, -0.088, -0.232, 0.012, 0, 18)); // cocking tube
  k.add('blued', hollow(0.0128, 0.006, -0.226, -0.236, 0.012, 0, 18));
  const charge = k.part('charge', { x: -0.016, y: 0.016, z: -0.168 });
  k.add('blued', box(0.012, 0.0055, 0.008, -0.019, 0.016, -0.168, 0.001), charge);
  k.add('rubber', pin(0.0045, 0.008, -0.028, 0.016, -0.168, 12), charge);
  k.in(k.root);
  // barrel + three-lug muzzle
  k.add('steel', rod(0.0072, -0.2, -0.27, 0, 0, 16));
  k.add('blued', hollow(0.0098, 0.0058, -0.252, -0.272, 0, 0, 16));
  for (let l = 0; l < 3; l++) { const a = (l / 3) * Math.PI * 2 + Math.PI / 2; k.add('blued', box(0.004, 0.004, 0.012, Math.cos(a) * 0.0102, Math.sin(a) * 0.0102, -0.258, 0.0006)); }
  bore(k, -0.272, 0, 0.0045);
  // front sight: hood + post on a block over the tube
  const ys = 0.042;
  k.add('steel', box(0.014, 0.008, 0.016, 0, top + 0.004, -0.222, 0.0012));
  frontPost(k, -0.222, ys, top + 0.008, 'blued', 0.0024);
  k.add('steel', ring(0.0112, 0.0022, ys, -0.222, 0, Math.PI * 2, 24));
  // rear diopter
  aperture(k, 0.088, ys, top, 0.0042, 0.0105, 'steel');
  // handguard (polymer) with grip ridges
  k.add('polymer', profile([[-0.094, 0.012], [-0.218, 0.012], [-0.222, -0.01, 0.008], [-0.214, -0.03, 0.01], [-0.1, -0.03, 0.01], [-0.094, -0.012]], 0.046, { bevel: 0.004, curve: 5 }));
  for (let i = 0; i < 6; i++) k.add('polymer', box(0.0472, 0.0025, 0.009, 0, -0.012 - i * 0.003, -0.13 - i * 0.012, 0.001));
  // trigger housing + grip
  k.add('polymer', profile([[0.075, -0.018], [-0.04, -0.018], [-0.046, -0.026, 0.004], [0.075, -0.026]], 0.034, { bevel: 0.002 }));
  const trigger = triggerGroup(k, 0.0, -0.026, 'polymer');
  rifleGrip(k, 0.03, -0.028, 'polymer', 0.3, 0.092, 0.031);
  // magwell + curved mag
  k.add('steel', profile([[-0.042, -0.018], [-0.078, -0.018], [-0.08, -0.042, 0.003], [-0.04, -0.042, 0.003]], 0.028, { bevel: 0.0015 }));
  const mag = boxMag(k, -0.075, -0.046, -0.03, 0.15, 0.04, 0.022, 'steel', 6);
  k.in(k.root);
  // collapsed stock
  for (const s of [-1, 1]) k.add('steel', rod(0.0042, 0.1, 0.205, -0.002, s * 0.0155, 10));
  k.add('steel', profile([[0.2, 0.026, 0.006], [0.214, 0.026, 0.006], [0.214, -0.05, 0.008], [0.2, -0.05, 0.006]], 0.042, { bevel: 0.003 }));
  k.add('rubber', profile([[0.213, 0.024, 0.006], [0.222, 0.024, 0.006], [0.222, -0.048, 0.007], [0.213, -0.048, 0.006]], 0.044, { bevel: 0.003 }));
  k.add('blued', loop(0.008, 0.0022, -0.022, -0.004, 0.11)); // sling loop
  return {
    kind: 'smg', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.088, zFront: -0.222, relief: 0.13 },
    grip: V(0, -0.062, 0.042), fore: V(0, -0.024, -0.168), hip: V(0.12, -0.09, -0.41), length: 0.49,
    muzzle: V(0, 0, -0.274), eject: V(0.02, 0.004, -0.032), magDrop: V(0, -1, -0.2).normalize(), chargeKnob: V(-0.028, 0.016, -0.168),
  };
}

function stinger(k: K): Out {
  const top = 0.024;
  // aluminium upper with full-length rail
  k.add('alu', profile([[0.092, -0.012, 0.002], [0.092, top, 0.003], [-0.14, top, 0.003], [-0.14, -0.012, 0.002]], 0.034, { bevel: 0.0022 }));
  k.add('alu', rail(0.088, -0.135, top, 0.021));
  k.add('blued', box(0.002, 0.011, 0.03, 0.0172, 0.006, 0.0, 0.0006));
  k.add('bare', box(0.0012, 0.007, 0.024, 0.018, 0.006, 0.0, 0.0004));
  const charge = k.part('charge', { x: 0, y: top - 0.004, z: 0.09 });
  k.add('blued', box(0.03, 0.006, 0.01, 0, top - 0.004, 0.096, 0.0012), charge);
  k.in(k.root);
  // handguard with real slots, barrel inside
  const hz0 = -0.14, hz1 = -0.29;
  const holes: P[][] = [];
  for (let i = 0; i < 4; i++) holes.push([[hz0 - 0.018 - i * 0.032, -0.006, 0.003], [hz0 - 0.04 - i * 0.032, -0.006, 0.003], [hz0 - 0.04 - i * 0.032, 0.006, 0.003], [hz0 - 0.018 - i * 0.032, 0.006, 0.003]]);
  k.add('alu', profile([[hz0, top - 0.002], [hz1, top - 0.002], [hz1, -0.022, 0.006], [hz0, -0.022, 0.004]], 0.04, { holes, bevel: 0.002 }));
  k.add('alu', rail(hz0 - 0.004, hz1 + 0.004, top - 0.002, 0.021));
  k.add('steel', rod(0.0075, hz0, -0.3, 0, 0, 14));
  // suppressor
  k.add('steel', lathe([[0.006, -0.3], [0.017, -0.302], [0.018, -0.31], [0.018, -0.418], [0.016, -0.424], [0.006, -0.425]], 0, 0, 24));
  for (const zz of [-0.312, -0.318, -0.41, -0.416]) k.add('blued', hollow(0.0188, 0.017, zz, zz - 0.003, 0, 0, 24));
  bore(k, -0.425, 0, 0.005);
  // angled foregrip
  k.add('polymer', profile([[-0.2, -0.022], [-0.262, -0.022], [-0.256, -0.034, 0.006], [-0.214, -0.058, 0.008], [-0.204, -0.05, 0.005]], 0.028, { bevel: 0.003 }));
  // polymer lower
  k.add('polymer', profile([[0.092, -0.012], [-0.062, -0.012], [-0.066, -0.034, 0.004], [0.04, -0.03], [0.092, -0.024, 0.004]], 0.03, { bevel: 0.002 }));
  const trigger = triggerGroup(k, 0.004, -0.028, 'polymer', 0.044);
  rifleGrip(k, 0.034, -0.03, 'polymer', 0.26, 0.094, 0.03);
  const mag = boxMag(k, -0.064, -0.034, -0.03, 0.17, 0.004, 0.022, 'polymer', 0, 0.08);
  // witness windows with rounds inside
  k.add('brass', box(0.012, 0.11, 0.018, 0, -0.1, -0.055, 0.001).rotateX(-0.08), mag);
  k.in(k.root);
  // skeleton stock (extended)
  const sh: P[][] = [[[0.13, 0.008, 0.006], [0.25, 0.008, 0.006], [0.25, -0.028, 0.006], [0.13, -0.02, 0.006]]];
  k.add('polymer', profile([[0.092, 0.018], [0.27, 0.018, 0.006], [0.276, 0.024, 0.004], [0.284, 0.024, 0.004], [0.284, -0.07, 0.006], [0.27, -0.07, 0.006], [0.25, -0.04, 0.008], [0.092, -0.022]], 0.026, { holes: sh, bevel: 0.003 }));
  k.add('rubber', profile([[0.283, 0.022, 0.004], [0.292, 0.022, 0.004], [0.292, -0.068, 0.006], [0.283, -0.068, 0.004]], 0.03, { bevel: 0.002 }));
  const ys = top + 0.0085 + 0.022;
  const reticle = miniReflex(k, -0.025, ys, top + 0.0085);
  return {
    kind: 'smg', trigger, charge, mag, reticle,
    sight: { kind: 'dot', y: ys, zRear: -0.021, zFront: -0.029, relief: 0.21 },
    grip: V(0, -0.062, 0.05), fore: V(0, -0.036, -0.232), hip: V(0.15, -0.17, -0.37), length: 0.72,
    muzzle: V(0, 0, -0.427), eject: V(0.018, 0.006, 0.0), magDrop: V(0, -1, -0.06).normalize(), chargeKnob: V(0, top - 0.004, 0.1),
  };
}

function deacon(k: K): Out {
  // battle rifle: steel receiver, cocking tube, ribbed wood handguard, wood stock, prism optic
  const top = 0.022;
  k.add('steel', profile([[0.13, -0.026, 0.002], [0.13, top - 0.004, 0.004], [0.124, top, 0.003], [-0.2, top, 0.003], [-0.205, top - 0.012, 0.004], [-0.205, -0.026, 0.002]], 0.04, { bevel: 0.0022 }));
  for (const s of [-1, 1]) k.add('steel', box(0.002, 0.004, 0.25, s * 0.0205, 0.006, -0.03, 0.0008));
  k.add('blued', box(0.002, 0.013, 0.04, 0.0205, 0.004, -0.03, 0.0006));
  k.add('bare', box(0.0012, 0.008, 0.032, 0.0212, 0.004, -0.03, 0.0004));
  k.add('steel', rod(0.0105, -0.2, -0.43, 0.02, 0, 16));
  const charge = k.part('charge', { x: -0.016, y: 0.02, z: -0.3 });
  k.add('blued', box(0.014, 0.006, 0.008, -0.018, 0.022, -0.3, 0.001), charge);
  k.add('blued', pin(0.004, 0.01, -0.028, 0.022, -0.3, 10), charge);
  k.in(k.root);
  // front sight tower (folded flat under the optic line) + barrel
  k.add('steel', profile([[-0.43, 0.034], [-0.445, 0.034], [-0.452, -0.01, 0.003], [-0.43, -0.012]], 0.022, { bevel: 0.0015 }));
  k.add('steel', rod(0.0092, -0.2, -0.66, 0, 0, 16));
  flashHider(k, -0.655, 0.05, 0, 0.0112, 4);
  bore(k, -0.705, 0, 0.0055);
  // wood handguard with real ventilation slots
  const holes: P[][] = [];
  for (let i = 0; i < 5; i++) holes.push([[-0.226 - i * 0.04, 0.0, 0.003], [-0.252 - i * 0.04, 0.0, 0.003], [-0.252 - i * 0.04, 0.007, 0.003], [-0.226 - i * 0.04, 0.007, 0.003]]);
  k.add('wood', profile([[-0.205, 0.014], [-0.425, 0.014], [-0.432, -0.006, 0.006], [-0.425, -0.034, 0.01], [-0.205, -0.034, 0.008]], 0.05, { holes, bevel: 0.004, curve: 5 }));
  for (const zz of [-0.208, -0.422]) k.add('blued', box(0.052, 0.05, 0.006, 0, -0.01, zz, 0.0015)); // retaining bands
  // trigger group, grip, magazine
  k.add('steel', profile([[0.09, -0.026], [-0.06, -0.026], [-0.064, -0.034, 0.004], [0.09, -0.034]], 0.034, { bevel: 0.002 }));
  const trigger = triggerGroup(k, 0.02, -0.034, 'steel');
  rifleGrip(k, 0.05, -0.036, 'wood', 0.33, 0.096, 0.03);
  const mag = boxMag(k, -0.072, -0.026, -0.03, 0.12, 0.0, 0.026, 'steel', 5, 0.06);
  k.in(k.root);
  // wood stock with steel butt plate and sling swivel
  k.add('wood', profile([[0.128, 0.018], [0.2, 0.018], [0.44, 0.022, 0.006], [0.452, 0.024, 0.004], [0.452, -0.098, 0.008], [0.43, -0.1, 0.008], [0.24, -0.05, 0.02], [0.128, -0.03]], 0.042, { bevel: 0.006, curve: 6 }));
  k.add('steel', profile([[0.45, 0.024, 0.004], [0.462, 0.024, 0.004], [0.462, -0.1, 0.006], [0.45, -0.1, 0.006]], 0.044, { bevel: 0.002 }));
  k.add('blued', loop(0.009, 0.0024, 0, -0.104, 0.4));
  // optic on a steel scope mount
  k.add('steel', box(0.03, 0.01, 0.13, 0, top + 0.005, -0.02, 0.0015));
  k.add('alu', rail(0.04, -0.08, top + 0.01, 0.021));
  const ys = top + 0.01 + 0.0085 + 0.032;
  const reticle = prismSight(k, 0.032, -0.088, ys, top + 0.0185);
  return {
    kind: 'rifle', trigger, charge, mag, reticle,
    sight: { kind: 'prism', y: ys, zRear: 0.032, zFront: -0.088, relief: 0.085 },
    grip: V(0, -0.066, 0.064), fore: V(0, -0.034, -0.33), hip: V(0.15, -0.165, -0.42), length: 1.16,
    muzzle: V(0, 0, -0.707), eject: V(0.021, 0.006, -0.03), magDrop: V(0, -1, -0.05).normalize(), chargeKnob: V(-0.028, 0.022, -0.3),
  };
}

function ranger(k: K): Out {
  // modern AR-pattern rifle: forged upper/lower, free-float slotted handguard, tube red dot
  const top = 0.026;
  k.add('alu', profile([[0.118, -0.002, 0.002], [0.118, top, 0.003], [-0.12, top, 0.002], [-0.12, -0.002]], 0.032, { bevel: 0.0022 }));
  k.add('alu', rail(0.114, -0.118, top, 0.021));
  k.add('alu', pin(0.0055, 0.014, 0.019, 0.012, 0.075, 12)); // forward assist housing
  k.add('bare', pin(0.0042, 0.006, 0.027, 0.012, 0.075, 12));
  k.add('alu', box(0.008, 0.012, 0.012, 0.018, 0.016, 0.04, 0.002)); // brass deflector
  k.add('blued', box(0.0016, 0.012, 0.046, 0.0166, 0.008, 0.0, 0.0005)); // dust cover (open look)
  k.add('bare', box(0.0012, 0.008, 0.036, 0.0172, 0.008, 0.0, 0.0004)); // bolt carrier
  const charge = k.part('charge', { x: 0, y: top - 0.006, z: 0.12 });
  k.add('alu', plan([[0.112, -0.004], [0.13, -0.004], [0.13, -0.022, 0.004], [0.124, -0.024, 0.004], [0.124, 0.024, 0.004], [0.13, 0.022, 0.004], [0.13, 0.004], [0.112, 0.004]], 0.006, top - 0.006), charge);
  k.in(k.root);
  // lower: magwell, trigger guard, grip, buffer tube, stock
  k.add('alu', profile([[0.118, -0.002], [-0.075, -0.002], [-0.08, -0.044, 0.003], [-0.034, -0.044, 0.003], [-0.03, -0.024], [0.07, -0.024], [0.118, -0.012, 0.006]], 0.03, { bevel: 0.0018 }));
  k.add('alu', profile([[-0.03, -0.044], [-0.084, -0.044], [-0.084, -0.052, 0.002], [-0.03, -0.052, 0.002]], 0.034, { bevel: 0.0015 })); // flared magwell
  k.add('blued', pin(0.0032, 0.033, 0, -0.012, 0.03, 8)); // takedown pins
  k.add('blued', pin(0.0032, 0.033, 0, -0.012, 0.1, 8));
  k.add('blued', box(0.004, 0.008, 0.012, -0.0168, -0.012, 0.06, 0.001)); // selector
  k.add('blued', pin(0.004, 0.034, 0, -0.03, -0.024, 10)); // mag release
  const trigger = triggerGroup(k, 0.034, -0.024, 'alu');
  rifleGrip(k, 0.072, -0.026, 'polymer', 0.34, 0.098, 0.03);
  bufferTube(k, 0.118, 0.3, 0.008);
  k.add('polymer', profile([[0.19, 0.03, 0.004], [0.31, 0.03, 0.006], [0.318, 0.022, 0.004], [0.318, -0.07, 0.008], [0.302, -0.074, 0.006], [0.27, -0.035, 0.012], [0.19, -0.012, 0.006]], 0.036, {
    holes: [[[0.215, 0.018, 0.004], [0.258, 0.018, 0.004], [0.258, -0.004, 0.004], [0.215, -0.004, 0.004]]], bevel: 0.003,
  }));
  k.add('rubber', profile([[0.316, 0.03, 0.004], [0.328, 0.03, 0.004], [0.328, -0.072, 0.006], [0.316, -0.072, 0.004]], 0.04, { bevel: 0.002 }));
  k.add('polymer', box(0.024, 0.01, 0.03, 0, -0.03, 0.25, 0.002)); // adjustment lever
  // free-float handguard with M-LOK-style slots, barrel visible through them
  const hz0 = -0.12, hz1 = -0.41;
  const holes: P[][] = [];
  for (let i = 0; i < 7; i++) holes.push([[hz0 - 0.022 - i * 0.04, -0.008, 0.0025], [hz0 - 0.05 - i * 0.04, -0.008, 0.0025], [hz0 - 0.05 - i * 0.04, -0.001, 0.0025], [hz0 - 0.022 - i * 0.04, -0.001, 0.0025]]);
  k.add('alu', profile([[hz0, top - 0.001], [hz1, top - 0.001], [hz1, -0.02, 0.005], [hz1 + 0.008, -0.028, 0.006], [hz0 - 0.004, -0.028, 0.006], [hz0, -0.02]], 0.044, { holes, bevel: 0.0035 }));
  k.add('alu', rail(hz0 - 0.004, hz1 + 0.004, top - 0.001, 0.021));
  k.add('steel', rod(0.0085, hz0, -0.475, 0.004, 0, 16));
  flashHider(k, -0.47, 0.055, 0.004, 0.0108, 4);
  bore(k, -0.525, 0.004, 0.005);
  k.add('steel', box(0.008, 0.008, 0.016, 0, -0.008, -0.36, 0.0015)); // QD sling mount
  const mag = boxMag(k, -0.08, -0.034, -0.044, 0.16, 0.042, 0.023, 'polymer', 5);
  k.in(k.root);
  const ys = top + 0.0085 + 0.034;
  const reticle = tubeDot(k, 0.008, -0.064, ys, top + 0.0085);
  return {
    kind: 'rifle', trigger, charge, mag, reticle,
    sight: { kind: 'dot', y: ys, zRear: 0.0, zFront: -0.064, relief: 0.13 },
    grip: V(0, -0.062, 0.084), fore: V(0, -0.03, -0.3), hip: V(0.15, -0.17, -0.42), length: 0.86,
    muzzle: V(0, 0.004, -0.527), eject: V(0.018, 0.008, 0.0), magDrop: V(0, -1, -0.15).normalize(), chargeKnob: V(0.02, top - 0.003, 0.128),
  };
}

function kestrel(k: K): Out {
  // bullpup: magazine behind the grip, long polymer shell, holographic sight
  const top = 0.026;
  k.add('tan', profile([
    [0.24, 0.024, 0.006], [0.18, 0.026, 0.01], [0.1, top, 0.004], [-0.3, top, 0.006], [-0.306, 0.0, 0.006], [-0.3, -0.036, 0.008], [-0.2, -0.036, 0.008],
    [-0.19, -0.03], [-0.06, -0.03], [0.05, -0.044, 0.01], [0.13, -0.044], [0.22, -0.11, 0.008], [0.255, -0.108, 0.008], [0.256, 0.018, 0.006],
  ], 0.05, { bevel: 0.006, curve: 6 }));
  k.add('rubber', profile([[0.253, 0.02, 0.006], [0.265, 0.02, 0.006], [0.265, -0.108, 0.008], [0.253, -0.108, 0.006]], 0.052, { bevel: 0.003 }));
  k.add('tan', profile([[0.16, 0.05, 0.012], [0.235, 0.044, 0.012], [0.24, 0.024], [0.16, 0.026]], 0.03, { bevel: 0.004 })); // cheek rest
  k.add('blued', box(0.002, 0.016, 0.05, 0.026, 0.004, 0.12, 0.0008)); // ejection port
  k.add('bare', box(0.0012, 0.01, 0.04, 0.0265, 0.004, 0.12, 0.0004));
  k.add('alu', rail(0.1, -0.2, top, 0.021));
  // barrel + brake
  k.add('steel', rod(0.009, -0.3, -0.4, 0.002, 0, 16));
  brake(k, -0.4, 0.05, 0.002, 0.0125, 3);
  bore(k, -0.45, 0.002, 0.0055);
  const charge = k.part('charge', { x: -0.028, y: 0.012, z: -0.2 });
  k.add('blued', box(0.01, 0.007, 0.012, -0.03, 0.012, -0.2, 0.0012), charge);
  k.in(k.root);
  // grip + long guard
  k.add('tan', profile([[-0.08, -0.03], [-0.196, -0.03], [-0.2, -0.04, 0.004], [-0.2, -0.062, 0.008], [-0.19, -0.066, 0.004], [-0.1, -0.066, 0.004], [-0.08, -0.044]], 0.022, {
    holes: [[[-0.1, -0.036], [-0.19, -0.036], [-0.194, -0.042, 0.004], [-0.194, -0.058, 0.005], [-0.188, -0.061, 0.003], [-0.104, -0.061]]], bevel: 0.002,
  }));
  const trigger = k.part('trigger', { x: 0, y: -0.034, z: -0.168 });
  k.add('blued', profile([[-0.165, -0.032], [-0.168, -0.042], [-0.174, -0.05, 0.004], [-0.17, -0.052], [-0.162, -0.044, 0.003], [-0.159, -0.032]], 0.0055, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  rifleGrip(k, -0.13, -0.04, 'tan', 0.28, 0.09, 0.03);
  const mag = boxMag(k, 0.062, 0.106, -0.044, 0.15, 0.036, 0.023, 'polymer', 5);
  k.in(k.root);
  const ys = top + 0.0085 + 0.033;
  const reticle = holoSight(k, -0.04, -0.085, ys, top + 0.0085);
  return {
    kind: 'bullpup', trigger, charge, mag, reticle,
    sight: { kind: 'holo', y: ys, zRear: -0.04, zFront: -0.085, relief: 0.16 },
    grip: V(0, -0.072, -0.118), fore: V(0, -0.04, -0.27), hip: V(0.15, -0.16, -0.36), length: 0.72,
    muzzle: V(0, 0.002, -0.452), eject: V(0.027, 0.004, 0.12), magDrop: V(0, -1, -0.15).normalize(), chargeKnob: V(-0.036, 0.012, -0.2),
  };
}

function breacher(k: K): Out {
  // pump shotgun: steel receiver, barrel + tube magazine, grooved wood pump, wood stock
  const top = 0.016;
  k.add('steel', profile([[0.075, -0.036, 0.003], [0.075, 0.0, 0.006], [0.06, top, 0.012], [-0.16, top, 0.003], [-0.162, -0.036, 0.003]], 0.042, { bevel: 0.0025, curve: 5 }));
  k.add('blued', box(0.002, 0.016, 0.054, 0.0212, 0.0, -0.065, 0.0006)); // ejection port
  k.add('blued', box(0.026, 0.002, 0.05, 0, -0.0362, -0.06, 0.0006)); // loading port
  k.add('bare', pin(0.0022, 0.0428, 0, -0.026, 0.04, 8));
  k.add('bare', pin(0.0022, 0.0428, 0, -0.026, -0.04, 8));
  // receiver-top sight groove: two rails with a gap
  const ys = 0.0215;
  for (const s of [-1, 1]) k.add('steel', box(0.006, ys - top + 0.001, 0.05, s * 0.0055, (ys + top) / 2, 0.0, 0.0012));
  k.add('steel', hollow(0.0118, 0.0092, -0.16, -0.66, 0, 0, 22));
  bore(k, -0.66, 0, 0.009);
  k.add('steel', rod(0.0105, -0.16, -0.565, -0.025, 0, 18)); // magazine tube
  k.add('steel', lathe([[0, -0.565], [0.0108, -0.565], [0.0112, -0.572], [0.009, -0.582], [0, -0.582]], -0.025, 0, 16)); // cap
  k.add('steel', box(0.022, 0.04, 0.014, 0, -0.012, -0.56, 0.003)); // barrel clamp
  // front sight: bead on a short post, top on the sight line
  k.add('steel', post(0.0018, ys - 0.0118 - 0.0016, 0, 0.0118, -0.645, 8));
  k.mesh(new THREE.SphereGeometry(0.0021, 12, 10).translate(0, ys - 0.0021, -0.645), paintMat(0xe0d8b0, 0.3));
  // pump on the magazine tube (lathe with grooves) + action bars
  const pump = k.part('pump', { x: 0, y: -0.025, z: -0.28 });
  const pr: [number, number][] = [[0.011, -0.2]];
  for (let i = 0; i < 10; i++) { const z = -0.206 - i * 0.014; pr.push([0.024, z], [0.024, z - 0.009], [0.0215, z - 0.011], [0.0215, z - 0.014]); }
  pr.push([0.024, -0.35], [0.02, -0.358], [0.011, -0.358]);
  k.add('wood', lathe(pr, -0.025, 0, 18).scale(1, 0.85, 1).translate(0, -0.0038, 0), pump);
  for (const s of [-1, 1]) k.add('bare', box(0.002, 0.005, 0.15, s * 0.0135, -0.016, -0.14, 0.0006), pump);
  k.in(k.root);
  // trigger guard, stock with a traditional grip
  const trigger = triggerGroup(k, 0.05, -0.036, 'steel', 0.05);
  k.add('wood', profile([
    // comb dropped ~3.5 cm under the sight line where the cheek rests, so it stays out of the sight picture
    [0.075, -0.002], [0.115, -0.03, 0.012], [0.38, -0.012, 0.004], [0.392, -0.01, 0.004], [0.392, -0.13, 0.006], [0.37, -0.134, 0.006],
    [0.18, -0.07, 0.03], [0.13, -0.098, 0.012], [0.098, -0.098, 0.012], [0.088, -0.05, 0.012], [0.075, -0.036],
  ], 0.042, { bevel: 0.007, curve: 7 }));
  k.add('rubber', profile([[0.39, -0.01, 0.004], [0.406, -0.01, 0.004], [0.406, -0.134, 0.006], [0.39, -0.134, 0.004]], 0.046, { bevel: 0.003 }));
  k.add('blued', loop(0.009, 0.0024, 0, -0.118, 0.33));
  return {
    kind: 'pump', trigger, pump,
    sight: { kind: 'iron', y: ys, zRear: 0.0, zFront: -0.645, relief: 0.25 },
    grip: V(0, -0.06, 0.108), fore: V(0, -0.046, -0.28), hip: V(0.15, -0.16, -0.42), length: 1.06,
    muzzle: V(0, 0, -0.662), eject: V(0.022, 0.0, -0.065),
  };
}

function hellhound(k: K): Out {
  // drum-fed auto shotgun: stamped receiver, vent rib, ghost-ring sights
  const top = 0.022;
  k.add('steel', profile([[0.12, -0.034, 0.002], [0.12, 0.006, 0.004], [0.11, top, 0.006], [-0.18, top, 0.003], [-0.185, -0.034, 0.002]], 0.042, { bevel: 0.0022 }));
  k.add('steel', lathe([[0.0, 0.11], [0.02, 0.11], [0.021, 0.1], [0.021, -0.12], [0.0, -0.12]], top - 0.012, 0, 20).scale(1, 0.55, 1)); // dust cover hump
  for (const zz of [0.09, 0.03, -0.05, -0.15]) for (const s of [-1, 1]) k.add('bare', pin(0.0022, 0.003, s * 0.0215, -0.026, zz, 8)); // rivets
  k.add('blued', box(0.002, 0.014, 0.05, 0.0212, 0.004, -0.04, 0.0006));
  k.add('blued', box(0.003, 0.012, 0.09, 0.022, -0.01, 0.06, 0.0008)); // selector lever
  const charge = k.part('charge', { x: 0.024, y: 0.008, z: -0.02 });
  k.add('blued', box(0.008, 0.006, 0.012, 0.026, 0.008, -0.02, 0.001), charge);
  k.add('blued', pin(0.004, 0.012, 0.034, 0.008, -0.02, 10), charge);
  k.in(k.root);
  k.add('steel', hollow(0.0118, 0.0092, -0.18, -0.58, 0, 0, 20));
  // ventilated rib: plate on posts (real gaps)
  k.add('steel', box(0.008, 0.003, 0.36, 0, 0.0175, -0.38, 0.0008));
  for (let i = 0; i < 12; i++) k.add('steel', box(0.006, 0.006, 0.006, 0, 0.0135, -0.205 - i * 0.03, 0.0008));
  brake(k, -0.58, 0.05, 0, 0.016, 3);
  bore(k, -0.63, 0, 0.009);
  // handguard with vents
  const holes: P[][] = [];
  for (let i = 0; i < 4; i++) holes.push([[-0.2 - i * 0.038, -0.014, 0.003], [-0.222 - i * 0.038, -0.014, 0.003], [-0.222 - i * 0.038, -0.004, 0.003], [-0.2 - i * 0.038, -0.004, 0.003]]);
  k.add('polymer', profile([[-0.185, 0.01], [-0.36, 0.01], [-0.366, -0.01, 0.006], [-0.355, -0.034, 0.01], [-0.185, -0.034, 0.006]], 0.048, { holes, bevel: 0.004 }));
  // ghost ring + protected front post
  const ys = 0.046;
  aperture(k, 0.104, ys, top, 0.0048, 0.009, 'steel');
  k.add('steel', box(0.014, ys - 0.019 - 0.006, 0.016, 0, (ys - 0.006 + 0.019) / 2, -0.555, 0.0015));
  frontPost(k, -0.555, ys, ys - 0.007, 'blued', 0.0026, 0.0068);
  // trigger + grip + skeleton stock
  const trigger = triggerGroup(k, 0.05, -0.034, 'steel');
  rifleGrip(k, 0.088, -0.036, 'polymer', 0.32, 0.095, 0.03);
  k.add('polymer', profile([[0.12, 0.012], [0.36, 0.008, 0.006], [0.372, 0.01, 0.004], [0.372, -0.11, 0.006], [0.352, -0.112, 0.006], [0.2, -0.04, 0.012], [0.12, -0.03]], 0.03, {
    holes: [[[0.15, 0.0, 0.005], [0.33, -0.004, 0.006], [0.33, -0.085, 0.006], [0.21, -0.03, 0.006], [0.15, -0.02, 0.005]]], bevel: 0.003,
  }));
  k.add('rubber', profile([[0.37, 0.012, 0.004], [0.384, 0.012, 0.004], [0.384, -0.112, 0.006], [0.37, -0.112, 0.004]], 0.036, { bevel: 0.002 }));
  // drum magazine (axis along X) with feed tower
  const mag = k.part('mag', { x: 0, y: -0.04, z: -0.06 });
  k.add('polymer', box(0.03, 0.03, 0.05, 0, -0.045, -0.06, 0.003), mag);
  k.add('polymer', lathe([[0, -0.032], [0.07, -0.032], [0.074, -0.026], [0.074, 0.026], [0.07, 0.032], [0, 0.032]], 0, 0, 30).rotateY(Math.PI / 2).translate(0, -0.12, -0.07), mag);
  for (const s of [-1, 1]) for (const r of [0.03, 0.052]) k.add('polymer', ring(r, 0.0025, 0, 0, 0, Math.PI * 2, 28).rotateY(Math.PI / 2).translate(s * 0.0325, -0.12, -0.07), mag);
  k.add('steel', pin(0.012, 0.068, 0, -0.12, -0.07, 18), mag);
  k.in(k.root);
  return {
    kind: 'autoShotgun', trigger, charge, mag,
    sight: { kind: 'aperture', y: ys, zRear: 0.104, zFront: -0.555, relief: 0.14 },
    grip: V(0, -0.072, 0.1), fore: V(0, -0.038, -0.29), hip: V(0.15, -0.16, -0.42), length: 1.0,
    muzzle: V(0, 0, -0.632), eject: V(0.022, 0.004, -0.04), magDrop: V(-0.2, -1, 0.0).normalize(), chargeKnob: V(0.034, 0.008, -0.02),
  };
}

function longshot(k: K): Out {
  // bolt-action precision rifle: tan aluminium chassis, round receiver, fluted barrel, large scope
  const by = 0.006;
  k.add('steel', rod(0.0165, 0.1, -0.13, by, 0, 22)); // receiver
  k.add('steel', lathe([[0.0, -0.13], [0.0165, -0.13], [0.0175, -0.14], [0.0, -0.14]], by, 0, 22));
  k.add('blued', box(0.003, 0.012, 0.05, 0.0155, by + 0.006, 0.04, 0.0006)); // ejection port
  const railY = by + 0.016;
  k.add('alu', box(0.022, 0.006, 0.25, 0, railY - 0.003, -0.02, 0.0012));
  k.add('alu', rail(0.1, -0.14, railY, 0.021));
  // fluted barrel + brake
  k.add('steel', rod(0.0095, -0.14, -0.7, by, 0, 18, 0.0125));
  for (let f = 0; f < 6; f++) { const a = (f / 6) * Math.PI * 2; k.add('blued', box(0.0028, 0.0028, 0.3, 0, 0, 0, 0.0005).translate(Math.cos(a) * 0.0108, by + Math.sin(a) * 0.0108, -0.36)); }
  brake(k, -0.7, 0.075, by, 0.0155, 3, 'steel');
  bore(k, -0.775, by, 0.005);
  // bolt (handle on the right, knob)
  const bolt = k.part('bolt', { x: 0, y: by, z: 0.0 });
  k.add('bare', rod(0.0092, 0.07, 0.148, by, 0, 18), bolt);
  k.add('steel', lathe([[0, 0.148], [0.0125, 0.148], [0.0125, 0.168], [0.008, 0.176], [0, 0.176]], by, 0, 18), bolt); // shroud
  k.add('bare', box(0.04, 0.0055, 0.006, 0.024, by - 0.004, 0.1, 0.0012).rotateZ(-0.35).translate(0.006, -0.008, 0), bolt);
  k.add('polymer', new THREE.SphereGeometry(0.0085, 14, 10).scale(1, 1, 1.25).translate(0.046, by - 0.022, 0.1), bolt);
  k.in(k.root);
  // chassis: forend with lightening holes, grip, stock with cheek riser
  const holes: P[][] = [];
  for (let i = 0; i < 4; i++) holes.push([[-0.16 - i * 0.05, -0.012, 0.006], [-0.195 - i * 0.05, -0.012, 0.006], [-0.195 - i * 0.05, -0.026, 0.006], [-0.16 - i * 0.05, -0.026, 0.006]]);
  k.add('tan', profile([[0.105, -0.01], [-0.38, -0.01], [-0.385, -0.03, 0.008], [-0.375, -0.042, 0.008], [0.06, -0.042], [0.105, -0.03]], 0.05, { holes, bevel: 0.004 }));
  k.add('tan', box(0.054, 0.024, 0.24, 0, -0.002, -0.02, 0.004));
  const trigger = triggerGroup(k, 0.08, -0.042, 'alu', 0.052);
  rifleGrip(k, 0.13, -0.044, 'polymer', 0.12, 0.1, 0.032);
  k.add('tan', profile([[0.105, 0.0], [0.17, 0.0], [0.42, 0.004, 0.006], [0.43, 0.004, 0.004], [0.43, -0.12, 0.008], [0.4, -0.124, 0.008], [0.32, -0.07, 0.012], [0.25, -0.07, 0.012], [0.19, -0.04], [0.105, -0.042]], 0.04, {
    holes: [[[0.215, -0.012, 0.008], [0.4, -0.012, 0.008], [0.4, -0.06, 0.008], [0.33, -0.05, 0.008], [0.215, -0.03, 0.008]]], bevel: 0.004,
  }));
  k.add('tan', profile([[0.26, 0.03, 0.006], [0.4, 0.03, 0.006], [0.4, 0.004], [0.26, 0.004]], 0.03, { bevel: 0.003 })); // cheek riser
  k.add('alu', post(0.004, 0.026, 0, 0.004, 0.36, 10));
  k.add('rubber', profile([[0.428, 0.006, 0.004], [0.444, 0.006, 0.004], [0.444, -0.124, 0.008], [0.428, -0.124, 0.004]], 0.044, { bevel: 0.003 }));
  // folded bipod under the forend
  k.add('alu', box(0.02, 0.012, 0.024, 0, -0.048, -0.36, 0.002));
  for (const s of [-1, 1]) {
    k.add('alu', rod(0.0045, -0.35, -0.16, -0.056, s * 0.008, 10));
    k.add('rubber', new THREE.SphereGeometry(0.006, 10, 8).translate(s * 0.008, -0.056, -0.155));
  }
  const mag = boxMag(k, -0.04, 0.03, -0.034, 0.05, 0.0, 0.03, 'steel', 0);
  k.in(k.root);
  const ys = railY + 0.0085 + 0.028;
  riflescope(k, 0.13, -0.3, ys, railY + 0.0085);
  return {
    kind: 'bolt', trigger, bolt, mag,
    sight: { kind: 'scope', y: ys, zRear: 0.13, zFront: -0.3, relief: 0.08 },
    grip: V(0, -0.074, 0.142), fore: V(0, -0.05, -0.34), hip: V(0.155, -0.17, -0.45), length: 1.22,
    muzzle: V(0, by, -0.777), eject: V(0.016, by + 0.01, 0.04), magDrop: V(0, -1, 0).normalize(), boltKnob: V(0.046, by - 0.022, 0.1),
  };
}

function grinder(k: K): Out {
  // belt-fed LMG: big steel receiver, hinged feed cover, perforated heat shield, ammo box
  const top = 0.036;
  k.add('steel', profile([[0.15, -0.042, 0.003], [0.15, top, 0.006], [-0.17, top, 0.003], [-0.175, -0.042, 0.003]], 0.054, { bevel: 0.003 }));
  for (const zz of [0.12, 0.04, -0.06, -0.15]) for (const s of [-1, 1]) k.add('bare', pin(0.0025, 0.004, s * 0.0275, -0.03, zz, 8));
  k.add('blued', box(0.002, 0.02, 0.06, 0.0275, -0.004, -0.02, 0.0008));
  const cover = k.part('cover', { x: 0, y: top, z: 0.1 });
  k.add('steel', profile([[0.1, top], [-0.12, top], [-0.12, top + 0.01, 0.004], [-0.1, top + 0.016, 0.006], [0.09, top + 0.016, 0.006], [0.1, top + 0.01, 0.004]], 0.05, { bevel: 0.0025 }), cover);
  k.add('blued', box(0.014, 0.008, 0.012, 0.0, top + 0.02, -0.09, 0.0015), cover); // cover latch
  k.in(k.root);
  k.add('steel', pin(0.005, 0.056, 0, top + 0.002, 0.1, 12)); // hinge
  const charge = k.part('charge', { x: 0.03, y: 0.0, z: -0.08 });
  k.add('blued', box(0.012, 0.008, 0.014, 0.033, 0.0, -0.08, 0.0012), charge);
  k.add('blued', pin(0.0045, 0.012, 0.042, 0.0, -0.08, 10), charge);
  k.in(k.root);
  // barrel inside perforated shield
  k.add('steel', rod(0.0115, -0.17, -0.63, 0.0, 0, 18));
  const holes: P[][] = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) holes.push([[-0.2 - i * 0.034 - r * 0.017, -0.006 + r * 0.014, 0.004], [-0.214 - i * 0.034 - r * 0.017, -0.006 + r * 0.014, 0.004], [-0.214 - i * 0.034 - r * 0.017, 0.002 + r * 0.014, 0.004], [-0.2 - i * 0.034 - r * 0.017, 0.002 + r * 0.014, 0.004]]);
  k.add('steel', profile([[-0.175, 0.026], [-0.52, 0.026], [-0.53, 0.012, 0.008], [-0.52, -0.022, 0.008], [-0.175, -0.022]], 0.046, { holes, bevel: 0.003 }));
  flashHider(k, -0.63, 0.06, 0.0, 0.013, 5);
  bore(k, -0.69, 0, 0.0055);
  // folded carry handle on the left side
  k.add('steel', profile([[-0.06, 0.0, 0.004], [-0.2, 0.0, 0.004], [-0.2, -0.028, 0.006], [-0.06, -0.028, 0.006]], 0.008, { x: -0.036, holes: [[[-0.075, -0.007, 0.004], [-0.185, -0.007, 0.004], [-0.185, -0.021, 0.004], [-0.075, -0.021, 0.004]]], bevel: 0.0015 }));
  // sights: tall front post on a tower, notch on the receiver rear
  const ys = 0.072;
  k.add('steel', profile([[-0.525, 0.026], [-0.548, 0.026], [-0.552, ys - 0.01, 0.003], [-0.528, ys - 0.01, 0.003]], 0.018, { bevel: 0.0015 }));
  frontPost(k, -0.539, ys, ys - 0.011, 'blued', 0.003, 0.008);
  rearNotch(k, 0.135, ys, top, 'steel', 0.004, 0.008, 0.006, 0.012);
  // folded bipod
  k.add('steel', box(0.024, 0.014, 0.02, 0, -0.03, -0.5, 0.002));
  for (const s of [-1, 1]) k.add('steel', rod(0.0055, -0.49, -0.24, -0.032, s * 0.012, 10));
  // trigger, grip, stock
  const trigger = triggerGroup(k, 0.08, -0.042, 'steel', 0.05);
  rifleGrip(k, 0.122, -0.044, 'polymer', 0.3, 0.1, 0.032);
  k.add('polymer', profile([[0.15, 0.026], [0.42, 0.02, 0.008], [0.432, 0.02, 0.004], [0.432, -0.11, 0.008], [0.41, -0.112, 0.008], [0.26, -0.08, 0.02], [0.15, -0.042]], 0.046, { bevel: 0.006, curve: 6 }));
  k.add('rubber', profile([[0.43, 0.02, 0.004], [0.446, 0.02, 0.004], [0.446, -0.112, 0.006], [0.43, -0.112, 0.004]], 0.05, { bevel: 0.003 }));
  // ammo box with the belt feeding up into the left side
  const mag = k.part('mag', { x: -0.03, y: -0.06, z: -0.04 });
  k.add('olive', box(0.07, 0.11, 0.12, -0.03, -0.11, -0.04, 0.004), mag);
  k.add('olive', box(0.072, 0.012, 0.122, -0.03, -0.054, -0.04, 0.002), mag);
  k.add('blued', box(0.008, 0.012, 0.06, -0.068, -0.08, -0.04, 0.002), mag);
  for (let i = 0; i < 7; i++) {
    const t = i / 6, yy = -0.052 + t * 0.05, xx = -0.03 + t * 0.006;
    k.add('brass', rod(0.0045, 0.022, -0.022, 0, 0, 10).translate(xx - 0.008 + i * 0.006, yy, -0.04), mag);
    k.add('blued', box(0.006, 0.006, 0.012, xx - 0.008 + i * 0.006, yy, -0.04, 0.001), mag);
  }
  k.in(k.root);
  return {
    kind: 'lmg', trigger, charge, cover, mag,
    sight: { kind: 'iron', y: ys, zRear: 0.135, zFront: -0.539, relief: 0.17 },
    grip: V(0, -0.074, 0.136), fore: V(0, -0.03, -0.3), hip: V(0.16, -0.18, -0.44), length: 1.14,
    muzzle: V(0, 0, -0.692), eject: V(0.028, -0.004, -0.02), magDrop: V(-0.25, -1, 0).normalize(), chargeKnob: V(0.042, 0.0, -0.08),
  };
}

function thumper(k: K): Out {
  // six-shot revolving grenade launcher
  const cy0 = -0.035; // cylinder axis height (top chamber on the bore line)
  k.add('steel', profile([[0.12, -0.03, 0.004], [0.12, 0.026, 0.006], [0.06, 0.03, 0.004], [0.058, -0.03]], 0.05, { bevel: 0.003 })); // rear frame
  k.add('steel', profile([[-0.12, 0.03, 0.004], [-0.15, 0.03, 0.004], [-0.15, -0.08, 0.006], [-0.12, -0.08, 0.006]], 0.05, { bevel: 0.003 })); // front frame
  for (const s of [-1, 1]) k.add('steel', box(0.006, 0.01, 0.18, s * 0.026, -0.075, -0.03, 0.0015)); // top/bottom straps
  k.add('steel', box(0.02, 0.008, 0.18, 0, 0.034, -0.03, 0.0015));
  k.add('steel', rod(0.006, 0.058, -0.12, cy0, 0, 12)); // cylinder axle
  const cyl = k.part('cylinder', { x: 0, y: cy0, z: -0.03 });
  const plate = (z: number) => {
    const holes: P[][] = [];
    for (let c = 0; c < 6; c++) { const a = (c / 6) * Math.PI * 2 + Math.PI / 2; const hx = Math.cos(a) * 0.035, hy = cy0 + Math.sin(a) * 0.035; holes.push([[hx - 0.0145, hy - 0.0145, 0.0145], [hx + 0.0145, hy - 0.0145, 0.0145], [hx + 0.0145, hy + 0.0145, 0.0145], [hx - 0.0145, hy + 0.0145, 0.0145]]); }
    const o: P[] = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o.push([Math.cos(a) * 0.056, cy0 + Math.sin(a) * 0.056, 0.012]); }
    return section(o, z, z - 0.008, { holes, bevel: 0.0012, curve: 4 });
  };
  k.add('steel', plate(0.052), cyl);
  k.add('steel', plate(-0.104), cyl);
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2 + Math.PI / 2, hx = Math.cos(a) * 0.035, hy = cy0 + Math.sin(a) * 0.035;
    k.add('blued', hollow(0.0172, 0.0145, 0.048, -0.104, hy, hx, 16), cyl);
    k.add('olive', lathe([[0, 0.04], [0.0135, 0.04], [0.0135, 0.0], [0.011, -0.012], [0.0, -0.016]], hy, hx, 14), cyl); // grenade noses
  }
  k.add('steel', rod(0.012, 0.044, -0.1, cy0, 0, 14), cyl);
  k.in(k.root);
  // barrel with rifled bore and sight rail
  k.add('steel', hollow(0.024, 0.0205, -0.15, -0.43, 0, 0, 26));
  k.add('steel', hollow(0.027, 0.0205, -0.41, -0.432, 0, 0, 26));
  bore(k, -0.43, 0, 0.02);
  k.add('steel', box(0.012, 0.004, 0.27, 0, 0.026, -0.29, 0.001));
  // ladder (leaf) rear sight with aperture + front post
  const ys = 0.052;
  k.add('steel', box(0.03, 0.006, 0.02, 0, 0.03, -0.125, 0.0015));
  k.add('steel', section([[-0.013, 0.032], [0.013, 0.032], [0.013, ys + 0.012, 0.004], [-0.013, ys + 0.012, 0.004]], -0.122, -0.126, { holes: [[[-0.0042, ys - 0.0042, 0.0042], [0.0042, ys - 0.0042, 0.0042], [0.0042, ys + 0.0042, 0.0042], [-0.0042, ys + 0.0042, 0.0042]]], bevel: 0.0008, curve: 6 }));
  k.add('steel', box(0.016, ys - 0.006 - 0.028, 0.012, 0, (ys - 0.006 + 0.028) / 2, -0.41, 0.0015));
  frontPost(k, -0.41, ys, ys - 0.007, 'blued', 0.003, 0.0075);
  // grip, trigger, vertical foregrip, folding stock tubes
  const trigger = triggerGroup(k, 0.08, -0.03, 'steel', 0.05);
  rifleGrip(k, 0.11, -0.032, 'polymer', 0.3, 0.098, 0.032);
  k.add('polymer', profile([[-0.27, -0.024], [-0.31, -0.024], [-0.312, -0.12, 0.012], [-0.276, -0.12, 0.012], [-0.268, -0.06, 0.01]], 0.032, { bevel: 0.004 }));
  k.add('steel', box(0.03, 0.01, 0.06, 0, -0.022, -0.29, 0.002));
  for (const s of [-1, 1]) k.add('steel', rod(0.0055, 0.12, 0.36, -0.004, s * 0.016, 10));
  k.add('steel', rod(0.0055, 0.12, 0.34, -0.06, 0, 10).rotateX(0.0));
  k.add('rubber', profile([[0.35, 0.012, 0.006], [0.366, 0.012, 0.006], [0.366, -0.1, 0.008], [0.35, -0.1, 0.006]], 0.046, { bevel: 0.003 }));
  return {
    kind: 'launcher', trigger, cylinder: cyl, mag: null,
    sight: { kind: 'aperture', y: ys, zRear: -0.124, zFront: -0.41, relief: 0.18 },
    grip: V(0, -0.064, 0.124), fore: V(0, -0.07, -0.29), hip: V(0.16, -0.17, -0.42), length: 0.8,
    muzzle: V(0, 0, -0.435), eject: V(0, 0, 0),
  };
}

function plasmaGun(k: K, tier: number): Out {
  const col = tier > 0 ? TIER_COLOR[tier] : 0x22ddff;
  const core = glowMat(col, 3);
  // shell with real side vents showing the core
  const holes: P[][] = [];
  for (let i = 0; i < 5; i++) holes.push([[-0.06 - i * 0.045, 0.0, 0.004], [-0.09 - i * 0.045, 0.0, 0.004], [-0.09 - i * 0.045, 0.014, 0.004], [-0.06 - i * 0.045, 0.014, 0.004]]);
  k.add('alu', profile([[0.14, 0.018, 0.012], [0.02, 0.036, 0.02], [-0.3, 0.03, 0.02], [-0.33, 0.006, 0.012], [-0.3, -0.026, 0.01], [0.05, -0.03], [0.14, -0.026, 0.01]], 0.06, { holes, bevel: 0.006, curve: 6 }));
  k.add('steel', box(0.066, 0.006, 0.3, 0, -0.008, -0.12, 0.002));
  const glow = [k.mesh(rod(0.013, 0.08, -0.32, 0.007, 0, 14), core)];
  for (let r = 0; r < 4; r++) k.add('copper', ring(0.028, 0.0055, 0.004, -0.36 - r * 0.022, 0, Math.PI * 2, 24));
  k.add('steel', hollow(0.02, 0.012, -0.33, -0.46, 0.004, 0, 22));
  glow.push(k.mesh(rod(0.0115, -0.33, -0.455, 0.004, 0, 14), core));
  for (const s of [-1, 1]) k.add('steel', box(0.005, 0.006, 0.08, s * 0.022, 0.004, -0.5, 0.0012).rotateY(-s * 0.08));
  // energy cell (magazine) in a cradle under the receiver
  k.add('steel', box(0.03, 0.014, 0.09, 0, -0.034, -0.04, 0.002));
  const mag = k.part('mag', { x: 0, y: -0.04, z: -0.03 });
  k.add('steel', hollow(0.016, 0.012, 0.0, -0.08, -0.046, 0, 16), mag);
  glow.push(k.mesh(rod(0.012, -0.004, -0.076, -0.046, 0, 14), core, mag));
  k.in(k.root);
  const trigger = triggerGroup(k, 0.07, -0.03, 'alu', 0.05);
  rifleGrip(k, 0.1, -0.03, 'polymer', 0.3, 0.096, 0.032);
  k.add('alu', profile([[0.14, 0.018], [0.32, 0.012, 0.01], [0.33, -0.09, 0.012], [0.3, -0.092, 0.01], [0.14, -0.026]], 0.044, {
    holes: [[[0.17, 0.004, 0.008], [0.29, 0.0, 0.008], [0.29, -0.066, 0.008], [0.17, -0.014, 0.008]]], bevel: 0.004,
  }));
  // holographic projector sight
  const ys = 0.072;
  k.add('alu', box(0.016, 0.012, 0.03, 0, 0.042, -0.04, 0.003));
  k.add('alu', section([[-0.018, 0.046], [0.018, 0.046], [0.018, ys + 0.014, 0.006], [-0.018, ys + 0.014, 0.006]], -0.052, -0.058, { holes: [[[-0.0135, ys - 0.011, 0.004], [0.0135, ys - 0.011, 0.004], [0.0135, ys + 0.01, 0.005], [-0.0135, ys + 0.01, 0.005]]], bevel: 0.001 }));
  const ret = new THREE.Group();
  ret.name = 'reticle';
  const rm = reticleMat(col);
  ret.add(new THREE.Mesh(new THREE.RingGeometry(0.0034, 0.0039, 3, 1, Math.PI / 2), rm));
  ret.add(new THREE.Mesh(new THREE.CircleGeometry(0.0005, 10), rm));
  ret.position.set(0, ys, -0.058);
  k.root.add(ret);
  return {
    kind: 'energy', trigger, mag, reticle: ret, glow,
    sight: { kind: 'holo', y: ys, zRear: -0.052, zFront: -0.058, relief: 0.2 },
    grip: V(0, -0.066, 0.112), fore: V(0, -0.032, -0.25), hip: V(0.155, -0.165, -0.4), length: 0.8,
    muzzle: V(0, 0.004, -0.47), eject: V(0, 0, 0), magDrop: V(0, -1, 0),
  };
}

function arcGun(k: K, tier: number): Out {
  const col = tier > 0 ? TIER_COLOR[tier] : 0x66aaff;
  k.add('steel', profile([[0.12, -0.03, 0.006], [0.12, 0.02, 0.01], [0.08, 0.03, 0.008], [-0.22, 0.03, 0.006], [-0.23, -0.03, 0.006]], 0.056, { bevel: 0.004 }));
  for (let r = 0; r < 9; r++) k.add('copper', ring(0.034, 0.0065, 0.0, -0.25 - r * 0.022, 0, Math.PI * 2, 22));
  k.add('steel', rod(0.016, -0.23, -0.47, 0.0, 0, 16));
  k.add('steel', lathe([[0, -0.47], [0.02, -0.47], [0.012, -0.5], [0.004, -0.52], [0, -0.52]], 0, 0, 16));
  for (const s of [-1, 1]) k.add('copper', rod(0.0018, -0.47, -0.56, 0.0, s * 0.024, 8, 0.0035));
  // glass capacitor bulb, offset to the left of the sight line
  const bulb = new THREE.MeshStandardMaterial({ color: 0x0a1a24, emissive: col, emissiveIntensity: 0.45, transparent: true, opacity: 0.55, toneMapped: false, roughness: 0.1 });
  const glow = [k.mesh(new THREE.SphereGeometry(0.03, 18, 14).translate(-0.05, 0.048, -0.05), bulb)];
  k.add('copper', hollow(0.026, 0.02, -0.03, -0.07, 0.018, -0.05, 16).rotateX(0));
  k.add('steel', box(0.03, 0.02, 0.05, -0.05, 0.022, -0.05, 0.003));
  glow.push(k.mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 6).translate(-0.05, 0.05, -0.05), glowMat(col, 4)));
  const mag = k.part('mag', { x: 0, y: -0.04, z: -0.1 });
  k.add('copper', box(0.044, 0.07, 0.07, 0, -0.07, -0.1, 0.006), mag);
  glow.push(k.mesh(new THREE.BoxGeometry(0.046, 0.008, 0.06).translate(0, -0.05, -0.1), glowMat(col, 2.5), mag));
  k.in(k.root);
  const trigger = triggerGroup(k, 0.06, -0.03, 'steel', 0.05);
  rifleGrip(k, 0.095, -0.032, 'polymer', 0.3, 0.096, 0.032);
  k.add('steel', profile([[0.12, 0.016], [0.32, 0.01, 0.01], [0.33, -0.09, 0.012], [0.3, -0.092, 0.01], [0.12, -0.026]], 0.04, {
    holes: [[[0.15, 0.002, 0.008], [0.29, -0.002, 0.008], [0.29, -0.066, 0.008], [0.15, -0.014, 0.008]]], bevel: 0.004,
  }));
  // sights: aperture on a bridge, protected post between the prongs
  const ys = 0.07;
  aperture(k, 0.06, ys, 0.03, 0.0046, 0.009, 'steel');
  k.add('steel', box(0.012, ys - 0.006 - 0.034, 0.012, 0, (ys - 0.006 + 0.034) / 2, -0.46, 0.0015));
  k.add('steel', box(0.01, 0.006, 0.02, 0, 0.032, -0.46, 0.0015));
  frontPost(k, -0.46, ys, ys - 0.007, 'blued', 0.003, 0.007);
  return {
    kind: 'energy', trigger, mag, glow,
    sight: { kind: 'aperture', y: ys, zRear: 0.06, zFront: -0.46, relief: 0.14 },
    grip: V(0, -0.066, 0.108), fore: V(0, -0.03, -0.2), hip: V(0.155, -0.165, -0.4), length: 0.88,
    muzzle: V(0, 0, -0.56), eject: V(0, 0, 0), magDrop: V(0, -1, 0),
  };
}

// ----------------------------------------------------------------------------- build + cache
const templates = new Map<string, WeaponModel>();
/** Distant version of a weapon: details smaller than this radius (m) are dropped. */
const LOW_DETAIL_MIN = 0.008;
/** Distances (m) where a weapon seen in the world switches to the low-detail version, then disappears. */
export const WEAPON_LOD = { low: 7, cull: 45 };

function construct(id: string, tier: number, low = false): WeaponModel {
  const k = new GunBuilder(tier, low ? LOW_DETAIL_MIN : 0);
  let o: Out;
  switch (id) {
    case 'drifter': o = drifter(k); break;
    case 'undertaker': o = undertaker(k); break;
    case 'sovereign': o = sovereign(k); break;
    case 'lodestar': o = lodestar(k); break;
    case 'marshal': o = marshal(k); break;
    case 'wraith': o = wraith(k); break;
    case 'lancet': o = lancet(k); break;
    case 'warden': o = pistol(k, false); break;
    case 'bazooka': o = bazooka(k); break;
    case 'bulwark': o = bulwark(k); break;
    case 'ravager': o = ravager(k); break;
    case 'huntsman': o = huntsman(k); break;
    case 'bastion': o = bastion(k); break;
    case 'requiem': o = requiem(k); break;
    case 'trench': o = trench(k); break;
    case 'ferryman': o = ferryman(k); break;
    case 'vanguard': o = vanguard(k); break;
    case 'deadwood': o = deadwood(k); break;
    case 'garrison': o = garrison(k); break;
    case 'talon': o = talon(k); break;
    case 'ak47': o = ak47(k); break;
    case 'parafal': o = parafal(k); break;
    case 'scar': o = scar(k); break;
    case 'frontier': o = frontier(k); break;
    case 'pilgrim': o = pilgrim(k); break;
    case 'goldcrest': o = goldcrest(k); break;
    case 'viper': o = viper(k); break;
    case 'hush': o = hush(k); break;
    case 'tempest': o = tempest(k); break;
    case 'thompson': o = thompson(k); break;
    case 'revenant': o = pistol(k, true); break;
    case 'wasp': o = wasp(k); break;
    case 'stinger': o = stinger(k); break;
    case 'deacon': o = deacon(k); break;
    case 'ranger': o = ranger(k); break;
    case 'kestrel': o = kestrel(k); break;
    case 'breacher': o = breacher(k); break;
    case 'hellhound': o = hellhound(k); break;
    case 'longshot': o = longshot(k); break;
    case 'grinder': o = grinder(k); break;
    case 'thumper': o = thumper(k); break;
    case 'plasma': o = plasmaGun(k, tier); break;
    case 'arc': o = arcGun(k, tier); break;
    case 'junk': o = junk(k); break;
    case 'sling': o = sling(k); break;
    case 'nailer': o = nailer(k); break;
    case 'coconut': o = coconut(k); break;
    case 'pipecannon': o = pipecannon(k); break;
    case 'bottlerocket': o = bottlerocket(k); break;
    case 'dartgun': o = dartgun(k); break;
    case 'shock': o = shock(k); break;
    case 'harpoon': o = harpoon(k); break;
    case 'paint': o = paint(k); break;
    case 'scraprevolver': o = scraprevolver(k); break;
    case 'doublebarrel': o = doublebarrel(k); break;
    case 'acid': o = acid(k); break;
    case 'nailgun': o = nailgun(k); break;
    case 'incinerator': o = incinerator(k); break;
    case 'railgun': o = railgun(k); break;
    case 'gaslauncher': o = gaslauncher(k); break;
    case 'ricochet': o = ricochet(k); break;
    case 'sonic': o = sonic(k); break;
    case 'sawlauncher': o = sawlauncher(k); break;
    default: o = ranger(k);
  }
  const glow = o.glow ?? [];
  if (tier >= 3) {
    // tier 3: energy fins along the receiver and a muzzle shard (kept below the sight line)
    const en = new THREE.MeshBasicMaterial({ color: new THREE.Color(TIER_COLOR[tier]).multiplyScalar(3), toneMapped: false });
    for (const s of [-1, 1]) glow.push(k.mesh(new THREE.BoxGeometry(0.0025, 0.012, o.length * 0.35).translate(s * 0.03, -0.01, -o.length * 0.3), en, k.root));
  }
  const g = k.build();
  g.name = 'weapon:' + id;
  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.copy(o.muzzle); g.add(muzzle);
  const eject = new THREE.Object3D(); eject.name = 'eject'; eject.position.copy(o.eject); g.add(eject);
  for (const m of glow) m.userData.glow = true;
  g.traverse((c) => { (c as THREE.Mesh).castShadow = false; });
  return {
    id, kind: o.kind, group: g, muzzle, eject,
    mag: o.mag ?? null, slide: o.slide ?? null, pump: o.pump ?? null, bolt: o.bolt ?? null, trigger: o.trigger ?? null,
    charge: o.charge ?? null, cover: o.cover ?? null, hammer: o.hammer ?? null, cylinder: o.cylinder ?? null, reticle: o.reticle ?? null,
    grip: o.grip, fore: o.fore, chargeKnob: o.chargeKnob ?? null, boltKnob: o.boltKnob ?? null, magDrop: o.magDrop ?? V(0, -1, 0),
    sight: o.sight, sightY: o.sight.y, hip: o.hip, length: o.length, glow, tris: k.tris,
    revolver: o.revolver ?? null, pistol: o.pistol ?? null, handling: o.handling ?? null,
    lever: o.lever ?? null, breech: o.breech ?? null, long: o.long ?? null, loadPoint: o.loadPoint ?? null,
    script: o.script ?? null,
  };
}

/** Re-binds a revolver rig to the parts of a cloned model (clones share geometry, not objects). */
function rebindRig(r: RevolverRig | null, g: THREE.Object3D): RevolverRig | null {
  if (!r) return null;
  const f = (o: THREE.Object3D | null) => (o ? g.getObjectByName(o.name) ?? null : null);
  const pp = (q: PartPoint): PartPoint => ({ part: q.part, p: q.p.clone() });
  return {
    ...r, crane: f(r.crane), gate: f(r.gate), breakTop: f(r.breakTop), latch: f(r.latch), ejector: f(r.ejector), ejRod: f(r.ejRod), clip: f(r.clip),
    rounds: r.rounds.map((o) => f(o)!).filter(Boolean), points: { cylRear: pp(r.points.cylRear), gap: pp(r.points.gap) },
  };
}

/** Build (or clone from cache) a weapon. Clones share geometry and materials. */
export function buildWeapon(id: string, _M: Materials | null, tier = 0, low = false): WeaponModel {
  const key = id + ':' + tier + (low ? ':low' : '');
  let t = templates.get(key);
  if (!t) {
    setDetail(low ? 0.5 : 1);
    try { t = construct(id, tier, low); } finally { setDetail(1); }
    templates.set(key, t);
  }
  const g = t.group.clone(true);
  const find = (o: THREE.Object3D | null) => (o ? g.getObjectByName(o.name) ?? null : null);
  const glow: THREE.Object3D[] = [];
  g.traverse((c) => { if (c.userData.glow) glow.push(c); });
  // userData is JSON-copied by clone(): restore the rest positions as vectors
  g.traverse((q) => { if (q.userData.rest) q.userData.rest = new THREE.Vector3().copy(q.userData.rest as THREE.Vector3Like); });
  return {
    ...t, group: g, muzzle: find(t.muzzle)!, eject: find(t.eject)!, mag: find(t.mag), slide: find(t.slide), pump: find(t.pump), bolt: find(t.bolt),
    trigger: find(t.trigger), charge: find(t.charge), cover: find(t.cover), hammer: find(t.hammer), cylinder: find(t.cylinder), reticle: find(t.reticle),
    grip: t.grip.clone(), fore: t.fore.clone(), hip: t.hip.clone(), magDrop: t.magDrop.clone(),
    chargeKnob: t.chargeKnob?.clone() ?? null, boltKnob: t.boltKnob?.clone() ?? null, sight: { ...t.sight }, glow,
    revolver: rebindRig(t.revolver, g), pistol: t.pistol ? { ...t.pistol } : null, handling: t.handling ? { ...t.handling } : null,
    lever: find(t.lever), breech: find(t.breech), long: t.long ? { ...t.long } : null, loadPoint: t.loadPoint?.clone() ?? null,
    script: t.script,
  };
}

/**
 * Weapon placed in the world (wall buys, the box, other players' hands): full model up close, the
 * low-detail version past `WEAPON_LOD.low`, nothing past `WEAPON_LOD.cull`. The grip point of the
 * full model is returned for attaching it to a hand.
 */
export function buildWorldWeapon(id: string, M: Materials | null, tier = 0): { group: THREE.LOD; grip: THREE.Vector3 } {
  const full = buildWeapon(id, M, tier);
  const lod = new THREE.LOD();
  lod.name = full.group.name;
  lod.addLevel(full.group, 0);
  lod.addLevel(buildWeapon(id, M, tier, true).group, WEAPON_LOD.low);
  lod.addLevel(new THREE.Object3D(), WEAPON_LOD.cull);
  return { group: lod, grip: full.grip };
}
void Y;
