import * as THREE from 'three';
import type { GunOut, ScrapCtx, ScrapPose, ScrapScript } from './weaponModels';
import { frontPost, glowMat, paintMat, rearNotch } from './weaponModels';
import { boreDisc, screw } from './revolverModels';
import { hollow, loop, ring } from './gunKit';
import { PAINT_COLORS } from '../../shared/protocol';
import {
  V, barrel, body, box, darkMat, lathe, ngon, pin, pistolGrip, profile, rod, section, shell, type K, type P,
} from './longGunKit';

/**
 * The scrap line: twelve improvised weapons built from junk, each its own build. Pipes are lathed with
 * real bores, welds are beads laid along the seams, tape and rope are wrapped turn by turn, and every
 * gun has the working parts its mechanism needs (pump, pouch and bands, follower, spring, breech cap,
 * lighter, air pump, capacitor cell, harpoon bands, hopper lid, hammers). Each one also carries its
 * own choreography (ScrapScript): the shot, the hand-worked action after it, the reload and what the
 * hands hold, with the foley cues the sound bank answers to.
 */

// ------------------------------------------------------------------------------- timing helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const hold = (t: number, a: number, b: number, c: number, d: number) => ease(seg(t, a, b)) * (1 - ease(seg(t, c, d)));
/** Gun brought up and canted for a reload (eased in / out over the whole reload). */
function present(o: ScrapPose, t: number, px: number, py: number, pz: number, rx: number, ry: number, rz: number) {
  const k = hold(t, 0, 0.14, 0.86, 1) + bell(t, 0.08, 0.3) * 0.06;
  o.p[0] += px * k; o.p[1] += py * k; o.p[2] += pz * k; o.r[0] += rx * k; o.r[1] += ry * k; o.r[2] += rz * k;
}
/** One-by-one loading loop: phase 0..1 of round `i` of `n` over [t0, t1]. */
function loopPhase(t: number, t0: number, t1: number, n: number) {
  const u = seg(t, t0, t1) * n;
  const i = Math.min(n - 1, Math.floor(u));
  return { i, ph: u >= n ? 1 : u - i, on: t > t0 && t < t1 };
}
function marksLoop(t0: number, t1: number, n: number, grab: string, put: string, at = 0.8): [number, string][] {
  const out: [number, string][] = [];
  for (let k = 0; k < n; k++) out.push([t0 + ((k + 0.25) / n) * (t1 - t0), grab], [t0 + ((k + at) / n) * (t1 - t0), put]);
  return out;
}
const Q = new THREE.Quaternion();
const ZA = new THREE.Vector3(0, 0, 1);
const TV = new THREE.Vector3();
/** Points a unit-length (+Z) part from where it sits to `to` (weapon space), stretching it. */
function stretch(part: THREE.Object3D, to: THREE.Vector3, thin = 1) {
  TV.copy(to).sub(part.position);
  const len = Math.max(1e-4, TV.length());
  part.quaternion.copy(Q.setFromUnitVectors(ZA, TV.divideScalar(len)));
  part.scale.set(thin, thin, len);
}
/** Inspection sway (turned to one flank, then the other) for guns that do not choreograph their own. */
function inspectSway(o: ScrapPose, t: number, heavy = 1) {
  const a = hold(t, 0.02, 0.18, 0.4, 0.55), b = hold(t, 0.45, 0.6, 0.85, 1);
  o.r[1] += (-0.85 * a + 0.6 * b) * heavy; o.r[2] += (0.35 * a - 0.55 * b) * heavy; o.r[0] += 0.12 * (a + b);
  o.p[0] -= 0.045 * (a + b) * heavy; o.p[1] += 0.04 * (a + b); o.p[2] += 0.04 * (a + b);
}

// ---------------------------------------------------------------------------------- finishes
function finishes(k: K) {
  k.define('rust', 'scrap:rust', { color: 0x5e3622, metalness: 0.5, roughness: 0.86, wearColor: 0x9a7356, wear: 0.65, grime: 0.8, scratches: 0.3, grain: 1, scale: 9 });
  k.define('rustDark', 'scrap:rustDark', { color: 0x3a2a22, metalness: 0.6, roughness: 0.78, wearColor: 0x8c5a3a, wear: 0.7, grime: 0.7, scratches: 0.4, grain: 1, scale: 11 });
  k.define('galv', 'scrap:galv', { color: 0x7d8286, metalness: 0.85, roughness: 0.5, wearColor: 0xb4b8bb, wear: 0.4, grime: 0.6, scratches: 0.5, grain: 0.9, scale: 12 });
  k.define('weld', 'scrap:weld', { color: 0x2f2a27, metalness: 0.75, roughness: 0.6, wearColor: 0x8a6c52, wear: 0.5, grime: 0.8, scratches: 0.2, grain: 1, scale: 30 });
  k.define('tape', 'scrap:tape', { color: 0x6e7072, metalness: 0.2, roughness: 0.62, wearColor: 0x9a9c9e, wear: 0.5, grime: 0.7, scratches: 0.15, grain: 1, scale: 30 });
  k.define('blackTape', 'scrap:blackTape', { color: 0x141414, metalness: 0.05, roughness: 0.45, wearColor: 0x2c2c2c, wear: 0.3, grime: 0.5, scratches: 0.1, grain: 0.8, scale: 30 });
  k.define('plank', 'scrap:plank', { color: 0x6b4a2c, metalness: 0, roughness: 0.82, wearColor: 0x9c7a56, wear: 0.7, grime: 0.7, scratches: 0.5, grain: 1, scale: 6, vein: 1, veinAlongZ: true });
  k.define('leather', 'scrap:leather', { color: 0x4a2c18, metalness: 0, roughness: 0.7, wearColor: 0x7a5434, wear: 0.6, grime: 0.6, scratches: 0.3, grain: 1, scale: 18 });
  k.define('rope', 'scrap:rope', { color: 0x9a8258, metalness: 0, roughness: 0.95, wearColor: 0x6a5634, wear: 0.4, grime: 0.7, scratches: 0, grain: 1, scale: 60, vein: 0.8 });
  k.define('latex', 'scrap:latex', { color: 0xb26a26, metalness: 0, roughness: 0.42, wearColor: 0x7a4418, wear: 0.3, grime: 0.4, scratches: 0, grain: 0.5, scale: 20 });
}

// ------------------------------------------------------------------------------ build helpers
/** Weld bead: overlapping flattened blobs laid along a seam from a to b. */
function weld(k: K, a: THREE.Vector3, b: THREE.Vector3, r = 0.0032, fin = 'weld') {
  const n = Math.max(3, Math.round(a.distanceTo(b) / (r * 1.1)));
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n);
    const s = r * (0.85 + 0.3 * Math.abs(Math.sin(i * 2.7)));
    geos.push(new THREE.SphereGeometry(s, 7, 5).scale(1, 0.75, 1).translate(p.x, p.y, p.z));
  }
  k.add(fin, geos);
}
/** Weld ring around a pipe joint (bead running round the pipe at z). */
function weldRing(k: K, r: number, y: number, z: number, x = 0, bead = 0.003) {
  const geos: THREE.BufferGeometry[] = [];
  const n = Math.round((Math.PI * 2 * r) / (bead * 1.15));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = bead * (0.8 + 0.35 * Math.abs(Math.sin(i * 1.9)));
    geos.push(new THREE.SphereGeometry(s, 6, 4).translate(x + Math.cos(a) * r, y + Math.sin(a) * r, z + Math.sin(i * 3.1) * bead * 0.3));
  }
  k.add('weld', geos);
}
/** Tape wrapped turn by turn round a tube along Z (each turn a slightly proud, overlapping band). */
function tapeWrap(k: K, fin: string, r: number, z0: number, z1: number, y: number, x = 0, width = 0.012, into?: THREE.Object3D) {
  const n = Math.max(1, Math.round(Math.abs(z1 - z0) / (width * 0.8)));
  for (let i = 0; i < n; i++) {
    const za = z0 + ((z1 - z0) * i) / n, zb = za + (z1 - z0) / n * 1.15;
    const rr = r + 0.0009 + (i % 2) * 0.0003;
    k.add(fin, hollow(rr, r - 0.0005, za, zb, y, x, 18), into);
  }
  // the loose end of the last turn
  k.add(fin, box(0.0008, 0.012, 0.016, x + r + 0.0012, y - 0.004, z1 - 0.004, 0.0003).rotateZ(0.1), into);
}
/** Rope binding: thick turns round a tube along Z. */
function ropeWrap(k: K, r: number, z0: number, z1: number, y: number, x = 0, cord = 0.0032) {
  const n = Math.max(2, Math.round(Math.abs(z1 - z0) / (cord * 2.05)));
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
    geos.push(new THREE.TorusGeometry(r + cord, cord, 6, 22).rotateZ(i * 0.7).translate(x, y, z));
  }
  k.add('rope', geos);
}
/** Hose clamp: steel band with its worm-screw housing. */
function hoseClamp(k: K, r: number, y: number, z: number, x = 0, screwSide = 1) {
  k.add('galv', hollow(r + 0.0012, r, z - 0.0045, z + 0.0045, y, x, 22));
  k.add('galv', box(0.008, 0.007, 0.011, x + screwSide * (r + 0.003), y + 0.002, z, 0.001));
  k.add('galv', rod(0.0022, z - 0.006, z + 0.006, y + 0.006, x + screwSide * (r + 0.004), 8));
}
/** Hex nut / bolt head on a face, its axis along X (s = side) or Z. */
function hexNut(k: K, fin: string, x: number, y: number, z: number, r: number, h: number, axis: 'x' | 'z' | 'y' = 'x') {
  const g = section(ngon(0, 0, r, 6, Math.PI / 6), -h / 2, h / 2, { holes: [ngon(0, 0, r * 0.45, 10)], bevel: 0.0004 });
  if (axis === 'x') g.rotateY(Math.PI / 2);
  else if (axis === 'y') g.rotateX(Math.PI / 2);
  k.add(fin, g.translate(x, y, z));
}
/** A sphere (stones, balls, paint pods, coconuts). */
const ball = (r: number, x: number, y: number, z: number, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs).translate(x, y, z);
/** Unit-length band along +Z from its part origin (stretched each frame toward its anchor). */
const unitBand = (r: number, origin: THREE.Vector3) => rod(r, origin.z, origin.z + 1, origin.y, origin.x, 8);
/** Small gauge: bezel, dial face, needle part (rotates about the dial axis, +Z facing back toward the eye). */
function gauge(k: K, x: number, y: number, z: number, r: number, name: string, facing: 'back' | 'up' = 'back') {
  const bez = hollow(r + 0.002, r * 0.86, -0.006, 0.003, 0, 0, 18);
  const face = new THREE.CircleGeometry(r * 0.9, 18).translate(0, 0, 0.0005);
  const needleGeo = box(0.0012, r * 0.8, 0.0008, 0, r * 0.38, 0.0012, 0.0002);
  const place = (geo: THREE.BufferGeometry) => { if (facing === 'up') geo.rotateX(-Math.PI / 2); return geo.translate(x, y, z); };
  k.add('galv', place(bez));
  k.mesh(place(face), paintMat(0xd8d2c2));
  k.add('galv', place(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.01, 8).rotateX(Math.PI / 2).translate(0, 0, -0.01)));
  const part = k.part(name, { x, y, z });
  k.add('blackTape', place(needleGeo), part);
  for (let i = 0; i < 7; i++) { const a = -1.2 + (i / 6) * 2.4; k.mesh(place(box(0.0006, 0.0028, 0.0003, Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.0007, 0)), paintMat(i > 4 ? 0xb3180e : 0x222222)); }
  return part;
}

/** Pose scratch object reused by the binders. */
function setL(o: ScrapPose, target: THREE.Vector3 | 'pocket' | null, amt: number, part: THREE.Object3D | null = null, from: 'pocket' | null = null) {
  o.left = target; o.leftAmt = amt; o.leftPart = part; o.leftFrom = from;
}
function setR(o: ScrapPose, target: THREE.Vector3 | 'pocket' | null, amt: number, part: THREE.Object3D | null = null) {
  o.right = target; o.rightAmt = amt; o.rightPart = part;
}
const vis = (o: THREE.Object3D | null, v: boolean) => { if (o) o.visible = v; };
const rest = (o: THREE.Object3D) => o.userData.rest as THREE.Vector3;

// =============================================================================== ATIRADOR DE LIXO
/**
 * Junk launcher: a rusty water pipe for a barrel with a flared muzzle, a jerrycan hopper on the left
 * that feeds the breech through a funnel, a fuel-pump nozzle for a grip (its lever is the trigger), a
 * bicycle pump under the barrel that pressurises the breech (worked after every shot), a pressure gauge
 * and a bent-pipe stock with a rubber pad.
 */
export function junk(k: K): GunOut {
  finishes(k);
  k.define('jerry', 'junk:jerry', { color: 0x8a1c12, metalness: 0.35, roughness: 0.62, wearColor: 0x6a5a4a, wear: 0.75, grime: 0.7, scratches: 0.55, grain: 0.9, scale: 9 });
  k.define('nozzle', 'junk:nozzle', { color: 0x9da0a2, metalness: 0.85, roughness: 0.45, wearColor: 0xd0d2d4, wear: 0.4, grime: 0.6, scratches: 0.5, grain: 0.7, scale: 14 });
  k.define('hose', 'junk:hose', { color: 0x161616, metalness: 0.05, roughness: 0.7, wearColor: 0x3a3a3a, wear: 0.4, grime: 0.6, scratches: 0.1, grain: 1, scale: 30 });
  const ys = 0.072, R = 0.026;
  // ---- barrel: threaded water pipe, coupling, flared muzzle with a welded ring
  barrel(k, 'rust', [[R, -0.02], [R, -0.3], [R - 0.001, -0.56]], 0, R - 0.0045, 0, 26);
  k.add('rustDark', hollow(R + 0.005, R - 0.001, -0.25, -0.31, 0, 0, 24)); // coupling
  for (let i = 0; i < 6; i++) k.add('rustDark', box(0.004, 0.006, 0.05, Math.cos(i * 1.047) * (R + 0.0055), Math.sin(i * 1.047) * (R + 0.0055), -0.28, 0.0008).rotateZ(0));
  k.add('rust', lathe([[R - 0.0045, -0.555], [R, -0.555], [R + 0.004, -0.6], [R + 0.014, -0.64], [R + 0.016, -0.646], [R + 0.01, -0.646], [R - 0.001, -0.6], [R - 0.0045, -0.575]], 0, 0, 28));
  weldRing(k, R + 0.0005, 0, -0.556);
  boreDisc(k, 0, 0, -0.5, R - 0.005);
  // ---- breech: a fat pressure chamber made from a fire-extinguisher body, end cap bolted on
  k.add('jerry', lathe([[0, 0.12], [0.03, 0.12], [0.036, 0.11], [0.038, 0.06], [0.038, 0.0], [0.032, -0.022], [R + 0.002, -0.03], [0, -0.03]], 0, 0, 28));
  k.add('galv', lathe([[0, 0.128], [0.026, 0.128], [0.03, 0.12], [0.0, 0.118]], 0, 0, 22));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; hexNut(k, 'galv', Math.cos(a) * 0.024, Math.sin(a) * 0.024, 0.128, 0.0034, 0.004, 'z'); }
  weldRing(k, R + 0.001, 0, -0.03);
  // ---- jerrycan hopper (left), X-pressed panels, carry handles, hinged lid on its spout
  const cx = -0.07, cy = 0.035, cz = 0.0;
  k.add('jerry', body([
    { z: cz + 0.085, top: cy + 0.065, bot: cy - 0.07, w: 0.05, n: 5, x: cx }, { z: cz + 0.07, top: cy + 0.072, bot: cy - 0.075, w: 0.056, n: 6, x: cx },
    { z: cz - 0.07, top: cy + 0.072, bot: cy - 0.075, w: 0.056, n: 6, x: cx }, { z: cz - 0.085, top: cy + 0.065, bot: cy - 0.07, w: 0.05, n: 5, x: cx },
  ], { per: 2, cap: 0.05 }));
  // the X of a jerrycan's side panels, pressed out in two ribs (rotated about the panel centre)
  k.add('jerry', [
    box(0.004, 0.006, 0.17, 0, 0, 0, 0.0015).rotateX(0.7).translate(cx + 0.0292, cy, cz),
    box(0.004, 0.006, 0.17, 0, 0, 0, 0.0015).rotateX(-0.7).translate(cx + 0.0292, cy, cz),
    box(0.004, 0.006, 0.17, 0, 0, 0, 0.0015).rotateX(0.7).translate(cx - 0.0292, cy, cz),
    box(0.004, 0.006, 0.17, 0, 0, 0, 0.0015).rotateX(-0.7).translate(cx - 0.0292, cy, cz),
  ]);
  for (const hz of [-0.04, 0.0, 0.04]) k.add('jerry', box(0.012, 0.016, 0.01, cx, cy + 0.08, cz + hz, 0.002));
  k.add('jerry', box(0.012, 0.008, 0.1, cx, cy + 0.092, cz, 0.003));
  // spout and hinged lid
  k.add('jerry', rod(0.014, cz - 0.07, cz - 0.1, cy + 0.05, cx, 16).rotateX(-0.6).translate(0, 0.04, -0.05));
  const lid = k.part('lid', { x: cx, y: cy + 0.086, z: cz - 0.08 });
  k.add('galv', box(0.034, 0.008, 0.034, cx, cy + 0.09, cz - 0.098, 0.002), lid);
  k.add('galv', pin(0.003, 0.03, cx, cy + 0.088, cz - 0.08, 8), lid);
  k.add('galv', box(0.004, 0.012, 0.012, cx + 0.012, cy + 0.098, cz - 0.11, 0.001), lid);
  k.in(k.root);
  k.mesh(new THREE.CircleGeometry(0.012, 14).rotateX(-Math.PI / 2).translate(cx, cy + 0.087, cz - 0.098), darkMat());
  // feed funnel from the can into the top of the breech, with clamps
  k.add('galv', lathe([[0.006, 0], [0.016, 0.0], [0.009, 0.03], [0.008, 0.06], [0.006, 0.06]], 0, 0, 14).rotateY(Math.PI / 2).rotateZ(0.5).translate(cx + 0.025, cy - 0.025, cz + 0.03));
  hoseClamp(k, 0.009, cy - 0.016, cz + 0.03, cx + 0.05, 1);
  // ---- pressure: bike pump cylinder under the barrel (its handle is the forend), gauge and valve
  k.add('galv', rod(0.012, -0.08, -0.4, -0.045, 0, 18));
  k.add('galv', lathe([[0, -0.4], [0.013, -0.4], [0.013, -0.41], [0.006, -0.42], [0, -0.42]], -0.045, 0, 16));
  for (const z of [-0.12, -0.36]) { k.add('galv', box(0.006, 0.024, 0.012, 0, -0.022, z, 0.0015)); hoseClamp(k, R, 0, z, 0, -1); }
  const pump = k.part('pump', { x: 0, y: -0.045, z: -0.2 });
  k.add('blackTape', body([
    { z: -0.16, top: -0.028, bot: -0.07, w: 0.042, n: 2.4 }, { z: -0.18, top: -0.026, bot: -0.074, w: 0.046, n: 2.4 },
    { z: -0.26, top: -0.026, bot: -0.074, w: 0.046, n: 2.4 }, { z: -0.28, top: -0.028, bot: -0.07, w: 0.042, n: 2.4 },
  ], { per: 2, cap: 0.2 }), pump);
  for (let i = 0; i < 8; i++) k.add('blackTape', box(0.048, 0.004, 0.004, 0, -0.072, -0.17 - i * 0.014, 0.001), pump);
  k.add('galv', rod(0.004, -0.14, -0.2, -0.045, 0, 10), pump); // pump rod
  k.in(k.root);
  const needle = gauge(k, 0.034, 0.03, 0.06, 0.016, 'needle');
  k.add('galv', rod(0.004, 0.04, 0.07, 0.022, 0.03, 10)); // gauge stem
  // valve wheel on the breech, right
  k.add('galv', pin(0.004, 0.03, 0.05, 0.0, 0.09, 10));
  k.add('rustDark', new THREE.TorusGeometry(0.014, 0.0025, 6, 18).rotateY(Math.PI / 2).translate(0.066, 0.0, 0.09));
  for (let i = 0; i < 4; i++) k.add('rustDark', box(0.003, 0.026, 0.003, 0, 0, 0, 0.0005).rotateX((i / 4) * Math.PI).translate(0.066, 0.0, 0.09)); // spokes
  // ---- grip: a fuel-pump nozzle bolted under the breech; its lever is the trigger; hose to the can
  k.add('nozzle', body([
    { z: 0.04, top: -0.03, bot: -0.06, w: 0.032, n: 2.6 }, { z: 0.08, top: -0.034, bot: -0.07, w: 0.034, n: 2.6 },
    { z: 0.11, top: -0.05, bot: -0.12, w: 0.032, n: 2.8 }, { z: 0.125, top: -0.09, bot: -0.15, w: 0.03, n: 2.8 },
  ], { per: 3, cap: 0.3 }));
  k.add('nozzle', rod(0.008, 0.04, -0.02, -0.048, 0, 14)); // spout into the breech
  k.add('hose', lathe([[0, 0], [0.011, 0], [0.011, 0.14], [0, 0.14]], 0, 0, 12).rotateX(-0.9).translate(0, -0.14, 0.12));
  const trigger = k.part('trigger', { x: 0, y: -0.06, z: 0.04 });
  k.add('nozzle', profile([[0.04, -0.06], [0.085, -0.074, 0.004], [0.1, -0.084], [0.098, -0.09], [0.08, -0.084], [0.036, -0.068]], 0.012, { bevel: 0.0015 }), trigger);
  k.in(k.root);
  k.add('nozzle', profile([[0.03, -0.058], [0.02, -0.1, 0.01], [0.06, -0.112, 0.01], [0.1, -0.1], [0.096, -0.094], [0.058, -0.104, 0.006], [0.03, -0.094, 0.006], [0.036, -0.062]], 0.014, { bevel: 0.0015 })); // lever guard
  // ---- stock: bent pipe elbow with a rubber pad, taped where the cheek goes
  k.add('rust', rod(0.012, 0.12, 0.3, -0.02, 0, 16));
  k.add('rust', lathe([[0, 0.29], [0.016, 0.29], [0.016, 0.33], [0, 0.33]], -0.03, 0, 16).rotateX(0.5).translate(0, -0.13, 0.17));
  k.add('rust', rod(0.012, 0.3, 0.33, -0.08, 0, 14).rotateX(-0.2).translate(0, -0.06, 0.06));
  k.add('blackTape', box(0.04, 0.13, 0.03, 0, -0.06, 0.36, 0.006));
  tapeWrap(k, 'tape', 0.012, 0.16, 0.26, -0.02);
  weldRing(k, 0.0125, -0.02, 0.12);
  // ---- sights: a bent tab notch on the breech cap and a nut-and-nail post on the coupling
  k.add('rustDark', box(0.03, ys - 0.044, 0.006, 0, (ys + 0.044) / 2 - 0.004, 0.1, 0.001));
  rearNotch(k, 0.1, ys, 0.044, 'rustDark', 0.0045, 0.008, 0.005, 0.006);
  k.add('rustDark', box(0.008, ys - 0.03 - 0.006, 0.008, 0, (ys - 0.006 + R) / 2, -0.28, 0.001));
  frontPost(k, -0.28, ys, ys - 0.008, 'rustDark', 0.003);
  // ---- a fistful of scrap for the loading hand (bolt, bottle neck, nut, a twist of sheet)
  const fist = k.part('fist', { x: 0, y: 0, z: 0.2 });
  k.add('galv', rod(0.004, 0.19, 0.215, 0.0, 0.0, 8), fist);
  hexNut(k, 'galv', 0.0, 0.0, 0.188, 0.006, 0.004, 'z');
  k.in(fist);
  k.add('rust', box(0.018, 0.002, 0.014, 0.008, 0.008, 0.204, 0.0006).rotateY(0.4).translate(0, 0, 0), fist);
  k.mesh(lathe([[0.004, 0.19], [0.007, 0.2], [0.006, 0.212], [0.004, 0.212]], -0.006, -0.008, 10), paintMat(0x2f5a2a), fist); // green glass neck
  k.add('galv', new THREE.TorusGeometry(0.005, 0.0018, 6, 10).translate(-0.004, 0.008, 0.2), fist);
  k.in(k.root);
  // ---- moving lid / needle / pump behaviour
  const script: ScrapScript = {
    style: 'heavy', cycle: 0.5, cycleMarks: [[0.12, 'pumpBack'], [0.5, 'pumpFwd'], [0.8, 'hiss']],
    reloadMarks: () => [[0.1, 'lidOpen'], ...marksLoop(0.18, 0.72, 3, 'grab', 'pour', 0.72), [0.76, 'lidClose'], [0.84, 'pumpBack'], [0.9, 'pumpFwd'], [0.97, 'hiss']],
    bind(find) {
      const lidP = find('lid')!, needleP = find('needle')!, pumpP = find('pump')!, fistP = find('fist')!;
      const pumpRest = rest(pumpP).clone(), spout = V(cx, cy + 0.1, cz - 0.1), foreGrip = V(0, -0.075, -0.22);
      let pressure = 1;
      return (c: ScrapCtx, o: ScrapPose) => {
        let lidA = 0, pumpZ = 0;
        vis(fistP, false);
        if (c.fire < 0.08) pressure = Math.max(0.25, pressure - c.dt * 9);
        if (c.cycle >= 0) {
          const t = c.cycle;
          pumpZ = t < 0.45 ? ease(seg(t, 0.05, 0.4)) : 1 - ease(seg(t, 0.45, 0.82));
          if (t > 0.45) pressure = Math.min(1, pressure + c.dt * 3);
          o.r[0] -= bell(t, 0.05, 0.85) * 0.02; o.r[2] += bell(t, 0.1, 0.8) * 0.03;
        }
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.03, 0.04, 0.05, 0.06, 0.38, -0.28);
          lidA = hold(t, 0.08, 0.14, 0.74, 0.8);
          if (t < 0.17) setL(o, spout, hold(t, 0.02, 0.08, 0.12, 0.18), lidP);
          const L = loopPhase(t, 0.18, 0.72, 3);
          if (L.on) {
            const toPocket = L.ph < 0.45;
            setL(o, toPocket ? 'pocket' : V(cx, cy + 0.12, cz - 0.098), toPocket ? ease(seg(L.ph, 0, 0.35)) : ease(seg(L.ph, 0.45, 0.7)) * (1 - ease(seg(L.ph, 0.86, 1))) , null, toPocket ? null : 'pocket');
            if (!toPocket && L.ph < 0.86) { o.held = fistP; vis(fistP, true); }
            if (toPocket && L.ph > 0.3) { o.held = fistP; vis(fistP, true); }
            o.lPose = L.ph > 0.3 && L.ph < 0.8 ? 'grab' : 'open';
            o.r[0] += bell(L.ph, 0.75, 0.95) * 0.02; // the can settles as the scrap drops in
          }
          if (t > 0.72 && t < 0.8) setL(o, spout, bell(t, 0.72, 0.8), lidP);
          // two pumps to bring it up to pressure
          if (t > 0.8) {
            setL(o, foreGrip, 1, pumpP);
            pumpZ = hold(t, 0.81, 0.86, 0.87, 0.92) * 0.9;
            pressure = Math.min(1, 0.3 + seg(t, 0.8, 0.98) * 0.7);
          } else if (t > 0.12) pressure = Math.min(pressure, 0.3);
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 0.8);
          lidA = Math.max(lidA, hold(c.inspect, 0.5, 0.56, 0.7, 0.76) * 0.6);
          if (c.inspect > 0.48 && c.inspect < 0.78) setL(o, spout, hold(c.inspect, 0.48, 0.52, 0.74, 0.78), lidP);
        }
        lidP.rotation.x = -lidA * 1.9;
        pumpP.position.set(pumpRest.x, pumpRest.y, pumpRest.z + pumpZ * 0.11);
        needleP.rotation.z = 1.2 - pressure * 2.2 + Math.sin(c.time * 23) * 0.015 * pressure;
        if (o.leftAmt === 0) setL(o, foreGrip, 1, pumpP);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.1, zFront: -0.28, relief: 0.3 },
    grip: V(0, -0.092, 0.08), fore: V(0, -0.075, -0.22), hip: V(0.15, -0.15, -0.4), length: 0.98,
    muzzle: V(0, 0, -0.645), eject: V(cx, cy + 0.1, cz - 0.1),
    handling: { kick: 0.55, rise: 1.6, roll: 0.5, side: 0.32, spring: 150, damp: 15, flash: 0.18 },
  };
}

// ============================================================================ ESTILINGUE REFORÇADO
/**
 * Braced slingshot: a forked hardwood frame with a wrist brace of bent aluminium rod, surgical-tube
 * bands tied to the fork tips, a leather pouch, a ball magazine strapped along the handle and an aiming
 * pin on a wire between the fork arms. The pouch rides in the shooting hand: drawn to the cheek it is
 * the "rear sight"; on the shot it snaps forward through the fork and the hand fetches the next stone.
 */
export function sling(k: K): GunOut {
  finishes(k);
  k.define('hardwood', 'sling:hardwood', { color: 0x7a4e2c, metalness: 0, roughness: 0.5, wearColor: 0xa27a52, wear: 0.6, grime: 0.45, scratches: 0.35, grain: 1, scale: 9, vein: 1 });
  k.define('aluRod', 'sling:alu', { color: 0x8e9296, metalness: 0.9, roughness: 0.38, wearColor: 0xc4c8cc, wear: 0.35, grime: 0.4, scratches: 0.5, grain: 0.6, scale: 14 });
  const ys = 0.03, fz = -0.36, tipY = 0.035, tipX = 0.05;
  // ---- fork: handle and two arms swept up and out (tubes along curves)
  const arm = (s: number) => new THREE.CatmullRomCurve3([V(0, -0.04, fz), V(s * 0.012, -0.012, fz), V(s * 0.034, 0.008, fz + 0.004), V(s * tipX, tipY, fz + 0.006)]);
  for (const s of [-1, 1]) k.add('hardwood', new THREE.TubeGeometry(arm(s), 14, 0.0085, 10, false));
  for (const s of [-1, 1]) k.add('hardwood', ball(0.0088, s * tipX, tipY, fz + 0.006, 10, 8)); // rounded tips
  k.add('hardwood', body([
    { z: fz + 0.016, top: -0.03, bot: -0.13, w: 0.026, n: 2.2 }, { z: fz, top: -0.026, bot: -0.135, w: 0.03, n: 2.2 }, { z: fz - 0.016, top: -0.03, bot: -0.13, w: 0.026, n: 2.2 },
  ], { per: 2, cap: 0.4 }));
  // finger grooves in the handle front
  for (let i = 0; i < 3; i++) k.add('hardwood', box(0.031, 0.006, 0.004, 0, -0.055 - i * 0.024, fz - 0.017, 0.0015));
  // tied-on band seats: grooves on the tips wrapped with thread
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add('rope', new THREE.TorusGeometry(0.0095, 0.0011, 5, 14).rotateX(Math.PI / 2).translate(s * (tipX - 0.004), tipY - 0.012 + i * 0.0026, fz + 0.006));
  // ---- wrist brace: bent aluminium rod from the handle bottom back over the forearm, foam pad
  const brace = new THREE.CatmullRomCurve3([V(0, -0.125, fz + 0.01), V(0, -0.15, fz + 0.06), V(0, -0.13, fz + 0.14), V(0, -0.09, fz + 0.17)]);
  for (const s of [-1, 1]) k.add('aluRod', new THREE.TubeGeometry(brace, 16, 0.0035, 8, false).translate(s * 0.011, 0, 0));
  k.add('blackTape', body([{ z: fz + 0.15, top: -0.085, bot: -0.115, w: 0.04, n: 2 }, { z: fz + 0.19, top: -0.08, bot: -0.11, w: 0.04, n: 2 }], { per: 1, cap: 0.5 }));
  for (const z of [fz + 0.03, fz + 0.09]) k.add('aluRod', box(0.026, 0.004, 0.006, 0, -0.14 + (z - fz) * 0.1, z, 0.001));
  // ---- ball magazine along the right of the handle: clear tube in a clamp, steel balls inside
  const magX = 0.022, magZ = fz - 0.004;
  // (a clear tube: built along Z then stood up)
  const tube = hollow(0.0072, 0.0062, -0.05, 0.05, 0, 0, 14).rotateX(Math.PI / 2).translate(magX, -0.075, magZ);
  k.mesh(tube, gunMaterialLens());
  for (const y of [-0.035, -0.11]) k.add('aluRod', hollow(0.0084, 0.0072, -0.004, 0.004, 0, 0, 14).rotateX(Math.PI / 2).translate(magX, y, magZ));
  const cap = k.part('magCap', { x: magX, y: -0.024, z: magZ });
  k.add('blackTape', lathe([[0, -0.006], [0.0085, -0.006], [0.0085, 0.004], [0, 0.006]], 0, 0, 14).rotateX(Math.PI / 2).translate(magX, -0.024, magZ), cap);
  k.in(k.root);
  const balls = k.part('balls', { x: magX, y: -0.075, z: magZ });
  for (let i = 0; i < 8; i++) k.add('bare', ball(0.0058, magX, -0.118 + i * 0.0115, magZ, 10, 8), balls);
  k.in(k.root);
  // ---- aiming wire with its pin (the front sight) between the arms
  k.add('aluRod', pin(0.0011, tipX * 1.7, 0, ys - 0.006, fz + 0.005, 6));
  frontPost(k, fz + 0.005, ys, ys - 0.007, 'bare', 0.0022);
  // ---- bands: two surgical tubes stretched from the tips to the pouch (unit length, aimed each frame)
  const bands: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const tip = V(s * tipX, tipY - 0.004, fz + 0.006);
    const b = k.part(s < 0 ? 'bandL' : 'bandR', tip);
    k.add('latex', unitBand(0.0034, tip), b);
    bands.push(b);
    k.in(k.root);
  }
  // ---- pouch: leather saddle with its tie-offs, a stone in it
  const pouchRest = V(0, ys - 0.018, 0.0);
  const pouch = k.part('pouch', pouchRest);
  k.add('leather', body([
    { z: 0.008, top: ys - 0.012, bot: ys - 0.026, w: 0.03, n: 2, x: 0 }, { z: 0.0, top: ys - 0.01, bot: ys - 0.03, w: 0.042, n: 2 }, { z: -0.008, top: ys - 0.012, bot: ys - 0.026, w: 0.03, n: 2 },
  ], { per: 2, cap: 0.4 }), pouch);
  for (const s of [-1, 1]) k.add('rope', new THREE.TorusGeometry(0.004, 0.0013, 5, 10).rotateY(Math.PI / 2).translate(s * 0.022, ys - 0.018, 0), pouch);
  const stone = k.part('stone', V(0, ys - 0.012, 0), pouch);
  k.add('rustDark', new THREE.IcosahedronGeometry(0.0085, 1).scale(1, 0.85, 1.1).translate(0, ys - 0.012, 0), stone);
  k.in(k.root);
  // spare stone for the fetching hand
  const spare = k.part('spare', V(0, 0, 0.2));
  k.add('bare', ball(0.0058, 0, 0, 0.2, 10, 8), spare);
  k.in(k.root);
  const script: ScrapScript = {
    style: 'long', cycle: 0.7, cycleMarks: [[0.3, 'stoneLoad'], [0.62, 'stretch']],
    reloadMarks: (empty) => [[0.08, 'capOpen'], ...marksLoop(0.14, 0.62, 2, 'grab', 'pour', 0.7), [0.68, 'capClose'], ...(empty ? [[0.8, 'stoneLoad'], [0.92, 'stretch']] as [number, string][] : [])],
    bind(find) {
      const pouchP = find('pouch')!, stoneP = find('stone')!, bandsP = [find('bandL')!, find('bandR')!], capP = find('magCap')!, ballsP = find('balls')!, spareP = find('spare')!;
      const tips = bandsP.map((b) => rest(b).clone());
      const fork = V(0, 0.01, fz + 0.03), magTop = V(magX, -0.02, magZ), slack = V(0, ys - 0.03, fz + 0.09);
      const anchor = pouchRest.clone();
      let flight = 1; // pouch released: 0 → flies to the fork
      return (c: ScrapCtx, o: ScrapPose) => {
        // where the pouch is: in the hand (anchor, or wherever the hand takes it), or flung forward after the shot
        let inHand = true, drawn = 1;
        vis(spareP, false);
        vis(stoneP, c.ammo > 0);
        if (c.fire < 0.1 && c.cycle < 0.08) {
          inHand = false; flight = seg(c.fire, 0, 0.05);
          vis(stoneP, false);
          const k2 = ease(flight);
          pouchP.position.lerpVectors(anchor, fork, k2).add(TV.set(0, -0.01 * Math.sin(k2 * 3), 0));
          o.rPose = 'fire';
        }
        if (c.cycle >= 0) {
          const t = c.cycle;
          vis(stoneP, t > 0.32);
          // hand forward to the slack pouch, a stone from the magazine top, back to the cheek
          if (t < 0.2) { inHand = false; pouchP.position.lerpVectors(fork, slack, ease(seg(t, 0, 0.12))); setR(o, slack, ease(seg(t, 0.02, 0.2))); o.rPose = 'grab'; }
          else if (t < 0.36) { setR(o, magTop, ease(seg(t, 0.2, 0.3)) * (1 - ease(seg(t, 0.32, 0.36))) + 0.0001); inHand = false; pouchP.position.copy(slack); o.heldR = t > 0.27 ? spareP : null; vis(spareP, t > 0.27 && t < 0.34); o.rPose = 'grab'; if (o.rightAmt < 0.2) setR(o, slack, 1); }
          else { drawn = ease(seg(t, 0.36, 0.92)); setR(o, slack, 1 - drawn); o.rPose = 'grab'; }
          o.r[2] += bell(t, 0.3, 0.9) * 0.04;
        }
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.02, 0.05, 0.02, 0.18, -0.25, 0.25);
          vis(stoneP, c.ammo > 0 || t > 0.8);
          const capA = hold(t, 0.06, 0.12, 0.64, 0.7);
          capP.rotation.z = capA * 2.4;
          capP.position.copy(rest(capP)).add(TV.set(0, capA * 0.012, 0));
          const L = loopPhase(t, 0.14, 0.62, 2);
          inHand = !(t > 0.04 && t < 0.78);
          if (!inHand) pouchP.position.copy(slack);
          if (t > 0.03 && t < 0.14) setR(o, magTop, hold(t, 0.03, 0.07, 0.11, 0.15));
          if (L.on) {
            const away = L.ph < 0.45;
            setR(o, away ? 'pocket' : magTop, away ? ease(seg(L.ph, 0, 0.4)) : ease(seg(L.ph, 0.45, 0.72)) * (1 - ease(seg(L.ph, 0.9, 1))));
            if (!away) { o.right = magTop; o.rightAmt = Math.max(o.rightAmt, 0.001); }
            o.heldR = L.ph > 0.35 && L.ph < 0.85 ? spareP : null; vis(spareP, !!o.heldR);
            o.rPose = 'grab';
          }
          if (t > 0.62 && t < 0.78) setR(o, t < 0.7 ? magTop : slack, t < 0.7 ? 1 - ease(seg(t, 0.66, 0.7)) : 1);
          if (t >= 0.78) { drawn = ease(seg(t, 0.82, 0.98)); setR(o, slack, 1 - drawn); inHand = true; }
          ballsP.scale.y = Math.max(0.15, c.empty ? seg(t, 0.2, 0.62) : 0.6 + seg(t, 0.2, 0.62) * 0.4);
        } else ballsP.scale.y = Math.max(0.12, Math.min(1, c.ammo / 8));
        if (c.inspect >= 0) {
          const t = c.inspect;
          inspectSway(o, t, 0.7);
          // the bands are tested: a half draw and let back
          drawn = 1 - bell(t, 0.55, 0.85) * 0.6;
        }
        if (inHand) {
          // drawn back by the shooting hand: from slack to the anchor at the cheek
          o.heldR = pouchP;
          if (drawn < 1 && c.reload < 0 && c.cycle < 0) setR(o, slack, 1 - drawn);
        }
        // bands: from the fork tips to the pouch ties
        for (let i = 0; i < 2; i++) {
          const tie = TV.copy(pouchP.position).add(new THREE.Vector3(i ? 0.02 : -0.02, 0.002, 0));
          stretch(bandsP[i], tie.clone(), 1 - Math.min(0.35, bandsP[i].position.distanceTo(tie) * 0.6));
          bandsP[i].position.copy(tips[i]);
        }
        void flight;
        o.lPose = 'support';
        if (o.leftAmt === 0) setL(o, null, 0);
      };
    },
  };
  return {
    kind: 'scrap', script,
    sight: { kind: 'iron', y: ys, zRear: 0.0, zFront: fz + 0.005, relief: 0.13 },
    grip: V(0, ys - 0.032, 0.012), fore: V(0, -0.07, fz + 0.012), hip: V(0.09, -0.11, -0.22), length: 0.42,
    muzzle: V(0, ys - 0.012, fz - 0.01), eject: V(0, 0, 0),
    handling: { kick: 0.08, rise: 0.25, roll: 0.15, side: 0.1, spring: 260, damp: 22, flash: 0 },
  };
}
let lensM: THREE.Material | null = null;
function gunMaterialLens() {
  return (lensM ??= new THREE.MeshStandardMaterial({ color: 0xc8d8dc, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.35 }));
}

// ============================================================================== PISTOLA DE PREGOS
/**
 * Framing nailer on CO2: cast aluminium head and piston cylinder with its exhaust cap, an orange body
 * moulded round the handle with rubber over-mould, a CO2 bulb screwed into the butt, a safety nose that
 * slides back on each shot, a raked strip magazine with its spring follower, and a collated nail strip.
 */
export function nailer(k: K): GunOut {
  finishes(k);
  k.define('orange', 'nailer:body', { color: 0xc8561a, metalness: 0.05, roughness: 0.55, wearColor: 0x5a3a28, wear: 0.55, grime: 0.6, scratches: 0.4, grain: 1, scale: 18 });
  k.define('aluCast', 'nailer:alu', { color: 0x9a9da0, metalness: 0.8, roughness: 0.5, wearColor: 0xc8cacc, wear: 0.45, grime: 0.6, scratches: 0.45, grain: 0.9, scale: 12 });
  k.define('rubberG', 'nailer:grip', { color: 0x1a1a1a, metalness: 0, roughness: 0.9, wearColor: 0x333333, wear: 0.3, grime: 0.6, scratches: 0.1, grain: 1, scale: 26, checker: 0.5, pitch: 2 });
  const ys = 0.062;
  // ---- head: piston cylinder along the bore (cast, finned), exhaust cap on top, 4 cap screws
  k.add('aluCast', lathe([[0, 0.05], [0.028, 0.05], [0.032, 0.04], [0.034, -0.03], [0.03, -0.06], [0.022, -0.075], [0, -0.075]], 0.0, 0, 28));
  for (let i = 0; i < 7; i++) k.add('aluCast', hollow(0.0372, 0.03, 0.03 - i * 0.012, 0.034 - i * 0.012, 0.0, 0, 26));
  const capR = k.part('cap', { x: 0, y: 0.036, z: 0.0 });
  k.add('aluCast', lathe([[0, -0.02], [0.022, -0.02], [0.024, -0.012], [0.024, 0.02], [0, 0.02]], 0, 0, 24).rotateX(-Math.PI / 2).translate(0, 0.036, 0), capR);
  for (let i = 0; i < 8; i++) k.add('aluCast', box(0.004, 0.003, 0.03, 0, 0.0, 0, 0.0006).rotateY((i / 8) * Math.PI).translate(0, 0.045, 0), capR); // exhaust deflector ribs
  k.in(k.root);
  for (const [x, z] of [[0.022, 0.03], [-0.022, 0.03], [0.022, -0.05], [-0.022, -0.05]]) k.add('steel', lathe([[0, 0], [0.003, 0], [0.003, 0.004], [0, 0.004]], 0, 0, 10).rotateX(-Math.PI / 2).translate(x, 0.034, z));
  // ---- nose: driver guide with a work-contact safety tip that slides back on each shot
  k.add('aluCast', profile([[-0.06, 0.012], [-0.14, 0.004, 0.004], [-0.15, -0.006, 0.003], [-0.14, -0.016], [-0.06, -0.026, 0.004]], 0.026, { bevel: 0.002 }));
  const nose = k.part('nose', { x: 0, y: -0.006, z: -0.15 });
  k.add('steel', profile([[-0.13, 0.006], [-0.175, 0.002, 0.002], [-0.18, -0.008], [-0.175, -0.016, 0.002], [-0.13, -0.02]], 0.014, { bevel: 0.0012 }), nose);
  k.add('steel', rod(0.0025, -0.1, -0.14, 0.012, 0.009, 8), nose); // safety linkage
  k.in(k.root);
  boreDisc(k, 0, -0.006, -0.182, 0.004);
  // ---- body and handle: orange moulding with rubber over-mould, raked handle, trigger and guard
  k.add('orange', body([
    { z: 0.055, top: 0.012, bot: -0.04, w: 0.042, n: 2.6 }, { z: 0.0, top: 0.014, bot: -0.046, w: 0.048, n: 2.8 }, { z: -0.06, top: 0.01, bot: -0.034, w: 0.046, n: 2.8 },
  ], { per: 2, cap: 0.2 }));
  const handle = pistolGrip(0.05, -0.03, 0.12, 0.42, 0.017, 0.021, 0.003);
  k.add('rubberG', handle);
  k.add('orange', profile([[0.03, -0.035], [0.0, -0.04, 0.004], [0.004, -0.1, 0.01], [0.024, -0.112, 0.006], [0.03, -0.1], [0.02, -0.096, 0.004], [0.016, -0.05, 0.006], [0.04, -0.045]], 0.018, { bevel: 0.002 })); // guard
  const trigger = k.part('trigger', { x: 0, y: -0.045, z: 0.02 });
  k.add('blackTape', profile([[0.024, -0.044], [0.018, -0.06, 0.004], [0.012, -0.078, 0.004], [0.018, -0.08], [0.028, -0.062, 0.004], [0.03, -0.044]], 0.01, { bevel: 0.0012 }), trigger);
  k.in(k.root);
  // CO2 bulb screwed into the butt, knurled adapter
  const gb = V(0, -0.135, 0.1);
  k.add('galv', lathe([[0, 0], [0.012, 0], [0.012, 0.02], [0, 0.02]], 0, 0, 16).rotateX(-Math.PI / 2 - 0.42).translate(gb.x, gb.y + 0.01, gb.z - 0.004));
  k.add('steel', lathe([[0, 0.0], [0.011, 0.0], [0.0125, 0.02], [0.0125, 0.06], [0.009, 0.075], [0.003, 0.08], [0, 0.08]], 0, 0, 18).rotateX(-Math.PI / 2 - 0.42).translate(gb.x, gb.y - 0.006, gb.z + 0.008));
  // depth dial and belt hook
  k.add('orange', pin(0.008, 0.008, 0.026, -0.01, -0.03, 14));
  k.add('steel', profile([[0.03, -0.02], [0.06, -0.022], [0.07, -0.05, 0.004], [0.064, -0.05], [0.056, -0.028], [0.03, -0.028]], 0.003, { x: 0.026, bevel: 0.0006 }));
  // ---- magazine: raked strip rail from the nose to the butt, spring follower, nail strip
  const mz0 = -0.135, my0 = -0.03, mz1 = 0.04, my1 = -0.135;
  const ang = Math.atan2(my0 - my1, mz1 - mz0);
  const along = (u: number, off = 0) => V(0, my0 + (my1 - my0) * u - off * Math.cos(ang), mz0 + (mz1 - mz0) * u - off * Math.sin(ang));
  const railLen = Math.hypot(mz1 - mz0, my1 - my0);
  const railGeo = (w: number, h: number) => box(w, h, railLen, 0, 0, 0, 0.0012).rotateX(-ang + Math.PI).translate(0, (my0 + my1) / 2, (mz0 + mz1) / 2);
  k.add('aluCast', railGeo(0.022, 0.03).translate(0, -0.02, 0));
  k.add('blackTape', railGeo(0.024, 0.006).translate(0, -0.038, 0));
  const mag = k.part('mag', { x: 0, y: (my0 + my1) / 2 - 0.006, z: (mz0 + mz1) / 2 });
  // collated nails (paper tape): heads along the top of the strip, shanks down, the tape across them
  for (let i = 0; i < 24; i++) {
    const p = along(0.04 + i * 0.036, 0.0);
    k.add('bare', rod(0.0013, 0, 0.055, 0, 0, 6).rotateX(Math.PI / 2 - ang).translate(p.x, p.y - 0.004, p.z), mag);
    k.add('bare', new THREE.CylinderGeometry(0.0032, 0.0032, 0.001, 10).rotateX(-ang).translate(p.x, p.y + 0.0, p.z), mag);
  }
  k.add('rope', railGeo(0.008, 0.008).translate(0, -0.02, 0).scale(1, 1, 1), mag);
  k.in(k.root);
  const follower = k.part('follower', along(1.0, 0.004));
  const fp = along(0.98, 0.0);
  k.add('steel', box(0.03, 0.022, 0.014, 0, 0, 0, 0.002).rotateX(-ang + Math.PI).translate(fp.x, fp.y - 0.016, fp.z), follower);
  k.add('blackTape', box(0.034, 0.008, 0.01, 0, 0, 0, 0.002).rotateX(-ang + Math.PI).translate(fp.x, fp.y - 0.03, fp.z + 0.004), follower);
  k.in(k.root);
  // ---- sights: a notch cast in the cap rear, post on the head front
  k.add('aluCast', box(0.02, ys - 0.04, 0.008, 0, (ys + 0.04) / 2 - 0.004, 0.045, 0.001));
  rearNotch(k, 0.045, ys, 0.04, 'aluCast', 0.0042, 0.007, 0.005, 0.008);
  k.add('aluCast', box(0.008, ys - 0.03 - 0.006, 0.01, 0, (ys - 0.006 + 0.03) / 2, -0.06, 0.001));
  frontPost(k, -0.06, ys, ys - 0.008, 'blued', 0.0026);
  k.mesh(new THREE.CircleGeometry(0.0009, 10).translate(0, ys - 0.0018, -0.0575), paintMat(0x7dff9a, 0.8));
  // spare strip for the loading hand
  const strip = k.part('strip', V(0, 0, 0.2));
  for (let i = 0; i < 8; i++) k.add('bare', rod(0.0013, 0, 0.055, 0, 0, 6).rotateX(Math.PI / 2).translate(0, -0.02, 0.2 - 0.04 + i * 0.011), strip);
  k.add('rope', box(0.006, 0.008, 0.09, 0, -0.03, 0.2, 0.001), strip);
  k.in(k.root);
  const script: ScrapScript = {
    style: 'pistol',
    reloadMarks: (empty) => [[0.12, 'followerBack'], [0.22, 'stripOut'], [0.4, 'grab'], [0.62, 'stripIn'], [0.72, 'followerSnap'], ...(empty ? [[0.86, 'pumpBack'], [0.92, 'hiss']] as [number, string][] : [])],
    bind(find) {
      const noseP = find('nose')!, capP = find('cap')!, magP = find('mag')!, folP = find('follower')!, stripP = find('strip')!;
      const nr = rest(noseP).clone(), mr = rest(magP).clone(), fr = rest(folP).clone();
      const dir = V(0, (my1 - my0), (mz1 - mz0)).normalize();
      const folGrab = V(0.0, my1 - 0.02, mz1 + 0.01), railEnd = V(0, my1 - 0.01, mz1 + 0.02);
      return (c: ScrapCtx, o: ScrapPose) => {
        vis(stripP, false);
        // shot: the nose kicks back, the cap shudders with the exhaust
        const kick = c.fire < 0.12 ? bell(c.fire, 0, 0.1) : 0;
        noseP.position.set(nr.x, nr.y, nr.z + kick * 0.014);
        capP.position.copy(rest(capP)).add(TV.set(0, kick * 0.0015 * Math.sin(c.time * 180), 0));
        let folOff = 0, magOff = 0, magVis = true;
        if (c.dry < 0.2) noseP.position.z = nr.z + bell(c.dry, 0, 0.15) * 0.006;
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.02, 0.05, 0.04, 0.12, 0.2, 0.55);
          // follower pulled back and latched, the old strip slides out the back and falls
          if (t < 0.24) { setL(o, folGrab, hold(t, 0.04, 0.1, 0.18, 0.24), folP); o.lPose = 'pinch'; folOff = ease(seg(t, 0.08, 0.14)); }
          else folOff = t < 0.66 ? 1 : 1 - ease(seg(t, 0.68, 0.72));
          if (t > 0.16 && t < 0.36) { magOff = ease(seg(t, 0.18, 0.32)) * 0.2; magVis = t < 0.33; }
          else if (t >= 0.36 && t < 0.66) {
            magVis = t > 0.55;
            setL(o, t < 0.5 ? 'pocket' : railEnd, t < 0.5 ? ease(seg(t, 0.34, 0.46)) : 1, null, t < 0.5 ? null : 'pocket');
            if (t >= 0.5) o.leftAmt = ease(seg(t, 0.48, 0.56));
            o.held = t > 0.42 && t < 0.56 ? stripP : null; vis(stripP, !!o.held); o.lPose = 'grab';
            magOff = t > 0.55 ? (1 - ease(seg(t, 0.55, 0.64))) * 0.16 : 0.2;
          } else if (t >= 0.66 && t < 0.8) { setL(o, folGrab, hold(t, 0.62, 0.66, 0.72, 0.8), folP); o.lPose = 'pinch'; }
          if (c.empty && t > 0.82) o.r[2] += bell(t, 0.82, 0.96) * 0.12; // a shake to seat the first nail
        }
        if (c.inspect >= 0) inspectSway(o, c.inspect, 1);
        folP.position.copy(fr).addScaledVector(dir, folOff * 0.03);
        magP.position.copy(mr).addScaledVector(dir, magOff + (c.ammo <= 0 && c.reload < 0 ? 0.0 : 0));
        magP.visible = magVis;
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.045, zFront: -0.06, relief: 0.32 },
    grip: V(0, -0.075, 0.072), fore: V(-0.024, -0.085, 0.07), hip: V(0.13, -0.1, -0.4), length: 0.33,
    muzzle: V(0, -0.006, -0.184), eject: V(0, 0.05, 0.0),
    handling: { kick: 0.35, rise: 1.3, roll: 0.3, side: 0.2, spring: 280, damp: 22, flash: 0.0 },
  };
}
