import * as THREE from 'three';
import type { GunOut, ScrapCtx, ScrapPose, ScrapScript } from './weaponModels';
import { frontPost, glowMat, paintMat, rearNotch } from './weaponModels';
import { boreDisc, cartridges, chamberAt, cradle, cylinderBody, gripLoft, lt, screw, type CylSpec, type RevolverOut } from './revolverModels';
import { hollow, loop, ring } from './gunKit';
import { PAINT_COLORS } from '../../shared/protocol';
import {
  V, barrel, body, box, darkMat, lathe, ngon, pin, pistolGrip, profile, rod, section, shell, stock, type K, type P,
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
function stretch(part: THREE.Object3D, to: THREE.Vector3, thin = 1, base = 1) {
  TV.copy(to).sub(part.position);
  const len = Math.max(1e-4, TV.length());
  part.quaternion.copy(Q.setFromUnitVectors(ZA, TV.divideScalar(len)));
  part.scale.set(thin, thin, len / base);
}
/** Coil spring along Z from z0 to z1 (wire `w`, coil radius `r`, `turns`). */
function coil(r: number, w: number, z0: number, z1: number, turns: number, y = 0, x = 0) {
  const pts: THREE.Vector3[] = [];
  const n = Math.round(turns * 14);
  for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * Math.PI * 2; pts.push(V(x + Math.cos(a) * r, y + Math.sin(a) * r, z0 + (z1 - z0) * u)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, w, 6, false);
}
/** A Y-axis cylinder (grips, posts) tilted by `rake` about X (top forward for a positive rake). */
const upright = (r: number, h: number, x: number, y: number, z: number, rake = 0, seg = 14, r2 = r) =>
  new THREE.CylinderGeometry(r2, r, h, seg).rotateX(-rake).translate(x, y, z);
/** Tape turns round an upright (raked) handle centred at (x, y, z). */
function tapeUpright(k: K, fin: string, r: number, h: number, x: number, y: number, z: number, rake = 0, width = 0.012) {
  const n = Math.max(1, Math.round(h / (width * 0.8)));
  for (let i = 0; i < n; i++) {
    const v = -h / 2 + (h * (i + 0.5)) / n;
    k.add(fin, new THREE.CylinderGeometry(r + 0.0012 + (i % 2) * 0.0003, r + 0.0012 + (i % 2) * 0.0003, (h / n) * 1.12, 16, 1, true).translate(0, v, 0).rotateX(-rake).translate(x, y, z));
  }
}
/** Turns of tape / rope / cloth wound round a lofted grip: short proud lofts along its spine. */
function gripWraps(k: K, fin: string, spine: [number, number][], front: (s: number) => number, back: (s: number) => number, half: (s: number) => number, n: number, s0: number, s1: number, width: number, proud = 0.0011) {
  const C = new THREE.CatmullRomCurve3(spine.map(([z, y]) => V(0, y, z)), false, 'centripetal');
  for (let i = 0; i < n; i++) {
    const a0 = s0 + ((s1 - s0) * i) / n, a1 = Math.min(1, a0 + width);
    const a = C.getPointAt(a0), b = C.getPointAt(a1);
    const at = (u: number) => a0 + u * (a1 - a0);
    const bump = proud * (1 + (i % 2) * 0.25);
    k.add(fin, gripLoft({ spine: [[a.z, a.y], [b.z, b.y]], front: (u) => front(at(u)) + bump, back: (u) => back(at(u)) + bump, half: (u) => half(at(u)) + bump, n: 2.3, rings: 3, cap: 0 }).geo);
  }
}
/** Coconut: fibrous husk, slightly egg-shaped, three eyes at the stem end (facing -Z). */
function nutGeo(k: K, r: number, x: number, y: number, z: number, into?: THREE.Object3D) {
  k.add('husk', new THREE.IcosahedronGeometry(r, 2).scale(1, 0.93, 1.1).translate(x, y, z), into);
  for (const [a, d] of [[0.4, 0.3], [2.5, 0.3], [4.6, 0.3]] as [number, number][]) {
    k.mesh(new THREE.SphereGeometry(r * 0.12, 8, 6).scale(1, 1, 0.4).translate(x + Math.cos(a) * r * d, y + Math.sin(a) * r * d, z - r * 1.06), darkMat(), into);
  }
  // a few loose fibre tufts
  for (let i = 0; i < 6; i++) {
    const a = i * 1.7, b = i * 0.9;
    k.add('husk', box(0.0012, 0.0012, r * 0.5, 0, 0, 0, 0).rotateY(a).rotateX(b).translate(x + Math.cos(a) * r * 0.95, y + Math.sin(b) * r * 0.8, z + Math.sin(a) * r * 0.6), into);
  }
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
  // spout (front top corner) and its hinged cap; the hinge is at the back edge of the cap
  const sp = V(cx, cy + 0.083, cz - 0.095);
  k.add('jerry', new THREE.CylinderGeometry(0.0125, 0.014, 0.026, 16).translate(sp.x, sp.y, sp.z));
  k.add('galv', hollow(0.0145, 0.012, -0.003, 0.003, 0, 0, 16).rotateX(Math.PI / 2).translate(sp.x, sp.y + 0.011, sp.z));
  k.mesh(new THREE.CircleGeometry(0.0115, 14).rotateX(-Math.PI / 2).translate(sp.x, sp.y + 0.0135, sp.z), darkMat());
  const lid = k.part('lid', { x: cx, y: sp.y + 0.016, z: sp.z + 0.017 });
  k.add('galv', new THREE.CylinderGeometry(0.0165, 0.0165, 0.007, 16).translate(sp.x, sp.y + 0.017, sp.z), lid);
  k.add('galv', box(0.008, 0.006, 0.01, sp.x, sp.y + 0.016, sp.z + 0.018, 0.001), lid); // hinge knuckle
  k.add('galv', box(0.006, 0.01, 0.006, sp.x, sp.y + 0.023, sp.z - 0.014, 0.001), lid); // thumb tab
  k.in(k.root);
  k.add('galv', pin(0.0025, 0.014, sp.x, sp.y + 0.016, sp.z + 0.018, 8));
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
  // hose from the nozzle butt round under the grip to the bottom of the can (the junk feed line)
  const hose = new THREE.CatmullRomCurve3([V(0, -0.14, 0.122), V(0, -0.17, 0.1), V(-0.03, -0.15, 0.06), V(-0.06, -0.09, 0.05), V(cx, cy - 0.075, cz + 0.05)]);
  k.add('hose', new THREE.TubeGeometry(hose, 24, 0.0085, 10, false));
  for (const u of [0.0, 1.0]) { const q = hose.getPoint(u); k.add('galv', ball(0.011, q.x, q.y, q.z, 10, 8)); }
  const trigger = k.part('trigger', { x: 0, y: -0.06, z: 0.04 });
  k.add('nozzle', profile([[0.04, -0.06], [0.085, -0.074, 0.004], [0.1, -0.084], [0.098, -0.09], [0.08, -0.084], [0.036, -0.068]], 0.012, { bevel: 0.0015 }), trigger);
  k.in(k.root);
  k.add('nozzle', profile([[0.03, -0.058], [0.02, -0.1, 0.01], [0.06, -0.112, 0.01], [0.1, -0.1], [0.096, -0.094], [0.058, -0.104, 0.006], [0.03, -0.094, 0.006], [0.036, -0.062]], 0.014, { bevel: 0.0015 })); // lever guard
  // ---- stock: a pipe welded to the breech cap, bent down into a T of pipe with a rubber butt pad
  const stockC = new THREE.CatmullRomCurve3([V(0, -0.006, 0.12), V(0, -0.012, 0.22), V(0, -0.03, 0.29), V(0, -0.05, 0.322)]);
  k.add('rust', new THREE.TubeGeometry(stockC, 20, 0.012, 14, false));
  weldRing(k, 0.0125, -0.006, 0.128);
  tapeWrap(k, 'tape', 0.012, 0.15, 0.24, -0.009);
  k.add('rust', new THREE.CylinderGeometry(0.0135, 0.0135, 0.13, 14).translate(0, -0.06, 0.33)); // the T's upright
  k.add('rustDark', new THREE.CylinderGeometry(0.017, 0.017, 0.026, 14).translate(0, -0.05, 0.33)); // tee fitting
  for (const y of [0.005, -0.125]) k.add('rustDark', new THREE.CylinderGeometry(0.0155, 0.0155, 0.012, 14).translate(0, y, 0.33)); // end caps
  k.add('blackTape', body([
    { z: 0.338, top: 0.0, bot: -0.12, w: 0.036, n: 2.2 }, { z: 0.362, top: 0.004, bot: -0.124, w: 0.042, n: 2.2 },
  ], { per: 1, cap: 0.3 })); // rubber pad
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
  fist.visible = false;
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
            setL(o, toPocket ? 'pocket' : V(cx, cy + 0.125, cz - 0.095), toPocket ? ease(seg(L.ph, 0, 0.35)) : ease(seg(L.ph, 0.45, 0.7)) * (1 - ease(seg(L.ph, 0.86, 1))) , null, toPocket ? null : 'pocket');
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
        lidP.rotation.x = lidA * 1.9;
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
  spare.visible = false;
  // bands in their rest pose (the pouch at the cheek): aimed from the tips to the pouch ties
  bands.forEach((b, i) => stretch(b, pouchRest.clone().add(V(i ? 0.02 : -0.02, 0.002, 0))));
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
  // ---- magazine: the collated strip runs from the driver channel back and down to the handle butt. The
  // nails stay parallel to the bore (the driving axis); each one sits a step further down the strip, so
  // the channel is a raked parallelogram with the heads along its rear edge and the tips along its front.
  const NL = 0.052, mz0 = -0.122, my0 = -0.006, STEP = 0.0074, NN = 26;
  const ang = 0.56; // strip rake below the bore
  const dir0 = V(0, -Math.sin(ang), Math.cos(ang));
  const along = (u: number, off = 0) => V(0, my0, mz0).addScaledVector(dir0, u * NN * STEP).add(V(0, 0, -off));
  const mz1 = along(1).z, my1 = along(1).y;
  // channel side plates (front half: they cover the shanks; the heads show behind them) and the spine
  const plate = (x: number) => profile([
    [mz0 - NL * 0.45, my0 - 0.004], [mz0 - NL - 0.006, my0 - 0.004], [mz1 - NL - 0.006, my1 - 0.004], [mz1 - NL * 0.45, my1 - 0.004],
  ].map(([z, y]) => [z, y] as P), 0.003, { x, bevel: 0.0006 });
  for (const s2 of [-1, 1]) k.add('aluCast', plate(s2 * 0.0095));
  k.add('aluCast', profile([[mz0 - NL - 0.006, my0 - 0.002], [mz0 - NL - 0.012, my0 - 0.002], [mz1 - NL - 0.012, my1 - 0.002], [mz1 - NL - 0.006, my1 - 0.002]], 0.022, { bevel: 0.001 }));
  k.add('blackTape', profile([[mz1 + 0.012, my1 + 0.01], [mz1 - NL - 0.012, my1 + 0.01], [mz1 - NL - 0.012, my1 - 0.012, 0.004], [mz1 + 0.012, my1 - 0.012, 0.004]], 0.026, { bevel: 0.002 })); // butt cap of the channel
  const mag = k.part('mag', along(0.5));
  for (let i = 1; i < NN; i++) {
    const h = along(i / NN);
    k.add('bare', rod(0.0013, h.z - NL, h.z - 0.001, h.y, 0, 6), mag);
    k.add('bare', new THREE.CylinderGeometry(0.0034, 0.0034, 0.0012, 10).rotateX(Math.PI / 2).translate(0, h.y, h.z), mag);
  }
  // the paper collation tape across the shanks
  k.add('rope', profile([[mz0 - 0.012, my0 + 0.0015], [mz0 - 0.022, my0 + 0.0015], [mz1 - 0.022, my1 + 0.0015], [mz1 - 0.012, my1 + 0.0015]].map(([z, y]) => [z, y - 0.003] as P), 0.0032, { bevel: 0.0004 }), mag);
  k.in(k.root);
  const follower = k.part('follower', along(1, -0.006));
  const fp = along(1);
  k.add('steel', box(0.016, 0.012, NL * 0.8, 0, fp.y - 0.006, fp.z - NL * 0.5 + 0.004, 0.002), follower);
  k.add('blackTape', box(0.024, 0.008, 0.014, 0, fp.y - 0.012, fp.z + 0.006, 0.002), follower); // pull tab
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
  strip.visible = false;
  const script: ScrapScript = {
    style: 'pistol',
    reloadMarks: (empty) => [[0.12, 'followerBack'], [0.22, 'stripOut'], [0.4, 'grab'], [0.62, 'stripIn'], [0.72, 'followerSnap'], ...(empty ? [[0.86, 'pumpBack'], [0.92, 'hiss']] as [number, string][] : [])],
    bind(find) {
      const noseP = find('nose')!, capP = find('cap')!, magP = find('mag')!, folP = find('follower')!, stripP = find('strip')!;
      const nr = rest(noseP).clone(), mr = rest(magP).clone(), fr = rest(folP).clone();
      const dir = dir0.clone();
      const folGrab = V(0.0, my1 - 0.016, mz1 + 0.012), railEnd = V(0, my1 - 0.01, mz1 + 0.02);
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
        magP.position.copy(mr).addScaledVector(dir, magOff);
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

// ==================================================================================== LANÇA-COCO
/**
 * Coconut mortar: a bell-mouthed barrel rolled from copper sheet (riveted seam, iron bands) welded to
 * a cage of tie rods round a big compression spring. A side lever cranks the spring back against its
 * plunger; the coconut is pushed down the bell from the muzzle. Shotgun-style wooden stock and grip,
 * forend lashed under the barrel, a tall welded sight bracket so the bell does not hide the target.
 */
export function coconut(k: K): GunOut {
  finishes(k);
  k.define('husk', 'coconut:husk', { color: 0x5a3a1e, metalness: 0, roughness: 1, wearColor: 0x8a6440, wear: 0.7, grime: 0.4, scratches: 0, grain: 1, scale: 50, vein: 1 });
  const RB = 0.064, RO = 0.07, ys = 0.112, HR = 0.046;
  // ---- barrel: closed lathe outline (outer skin, flared bell, inner bore) and its back plate
  k.add('agedCopper', lathe([[RB, -0.05], [RO + 0.006, -0.05], [RO + 0.006, -0.075], [RO, -0.08], [RO, -0.46], [RO + 0.012, -0.53], [RO + 0.03, -0.6], [RO + 0.037, -0.616], [RO + 0.03, -0.622], [RB + 0.027, -0.617], [RB + 0.007, -0.55], [RB, -0.5], [RB, -0.05]], 0, 0, 36));
  k.add('rustDark', lathe([[0, -0.034], [RO + 0.008, -0.034], [RO + 0.008, -0.05], [0, -0.05]], 0, 0, 32));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; hexNut(k, 'galv', Math.cos(a) * (RO + 0.002), Math.sin(a) * (RO + 0.002), -0.032, 0.0042, 0.005, 'z'); }
  for (let i = 0; i < 18; i++) k.add('rustDark', ball(0.0026, 0, -RO - 0.0006, -0.09 - i * 0.021, 8, 6)); // rivets along the seam
  k.add('agedCopper', box(0.012, 0.003, 0.39, 0, -RO + 0.0005, -0.27, 0.0008)); // seam lap
  for (const z of [-0.2, -0.4]) {
    k.add('rustDark', hollow(RO + 0.005, RO - 0.001, z - 0.012, z + 0.012, 0, 0, 30));
    hexNut(k, 'galv', RO + 0.008, 0, z, 0.005, 0.006, 'x');
  }
  // ---- spring cage: tie rods from the back plate to the rear plate, spring and plunger inside
  k.add('rustDark', lathe([[0, 0.115], [HR + 0.004, 0.115], [HR + 0.004, 0.128], [0, 0.128]], 0, 0, 28));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
    k.add('galv', rod(0.0042, -0.034, 0.115, Math.sin(a) * 0.04, Math.cos(a) * 0.04, 10));
    for (const z of [-0.03, 0.12]) hexNut(k, 'galv', Math.cos(a) * 0.04, Math.sin(a) * 0.04, z + (z < 0 ? 0 : 0.01), 0.005, 0.005, 'z');
  }
  weldRing(k, HR + 0.004, 0, 0.115);
  const spring = k.part('spring', V(0, 0, 0.115));
  k.add('steel', coil(0.03, 0.0032, -0.028, 0.115, 9), spring);
  k.in(k.root);
  const plunger = k.part('plunger', V(0, 0, -0.03));
  k.add('galv', lathe([[0, -0.036], [0.034, -0.036], [0.034, -0.026], [0.012, -0.022], [0, -0.022]], 0, 0, 24), plunger);
  k.add('galv', rod(0.007, -0.022, 0.1, 0, 0, 12), plunger); // guide rod inside the coil
  k.in(k.root);
  // ---- cocking lever (right): pivots at the rear plate, its link pushes the plunger back
  const lever = k.part('lever', V(0.055, -0.01, 0.112));
  k.add('rustDark', box(0.008, 0.014, 0.16, 0.055, -0.01, 0.036, 0.002), lever);
  k.add('blackTape', rod(0.009, -0.06, -0.025, -0.01, 0.058, 12), lever); // taped handle
  k.add('rustDark', ball(0.01, 0.058, -0.01, -0.064, 12, 8), lever);
  k.in(k.root);
  k.add('galv', pin(0.005, 0.03, 0.045, -0.01, 0.112, 12));
  // ---- the coconut in the bell (and the spare one the loading hand fetches)
  const nut = k.part('nut', V(0, 0, -0.545));
  nutGeo(k, 0.058, 0, 0, -0.545, nut);
  k.in(k.root);
  const spareNut = k.part('spareNut', V(0, 0, 0.35));
  nutGeo(k, 0.058, 0, 0, 0.35, spareNut);
  k.in(k.root);
  spareNut.visible = false;
  // ---- stock, grip block, trigger and guard
  k.add('rustDark', box(0.04, 0.022, 0.13, 0, -0.056, 0.06, 0.003)); // mounting block under the cage
  k.add('plank', pistolGrip(0.1, -0.064, 0.09, 0.32, 0.016, 0.02, 0.003));
  k.add('plank', stock({ z0: 0.128, z1: 0.44, topWrist: 0.012, topHeel: 0.03, botWrist: -0.062, botToe: -0.13, wWrist: 0.034, wButt: 0.044, wristAt: 0.15, n: 2.6 }));
  k.add('blackTape', box(0.046, 0.165, 0.016, 0, -0.048, 0.446, 0.006));
  ropeWrap(k, 0.03, 0.16, 0.24, -0.016, 0, 0.003);
  const trigger = k.part('trigger', V(0, -0.068, 0.07));
  k.add('rustDark', profile([[0.07, -0.066], [0.066, -0.08, 0.004], [0.07, -0.096, 0.005], [0.077, -0.097], [0.076, -0.08, 0.004], [0.078, -0.066]], 0.007, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('rustDark', profile([[0.045, -0.067], [0.044, -0.098, 0.008], [0.07, -0.112, 0.01], [0.098, -0.104], [0.098, -0.098], [0.072, -0.105, 0.006], [0.05, -0.094, 0.006], [0.05, -0.067]], 0.01, { bevel: 0.0012 }));
  // ---- forend lashed under the barrel
  k.add('plank', body([
    { z: -0.09, top: -RO + 0.004, bot: -RO - 0.042, w: 0.05, n: 2.6 }, { z: -0.12, top: -RO + 0.004, bot: -RO - 0.046, w: 0.054, n: 2.6 },
    { z: -0.3, top: -RO + 0.004, bot: -RO - 0.044, w: 0.052, n: 2.6 }, { z: -0.33, top: -RO + 0.004, bot: -RO - 0.036, w: 0.046, n: 2.6 },
  ], { per: 2, cap: 0.3 }));
  for (const z of [-0.13, -0.3]) for (let i = 0; i < 4; i++) k.add('rope', new THREE.TorusGeometry(RO + 0.02, 0.0028, 6, 30).scale(0.8, 1.05, 1).translate(0, -0.022, z + i * 0.006));
  // ---- sights: notch on a tall tab off the rear plate, post on a bracket welded to the rear band
  k.add('rustDark', box(0.03, ys - 0.012 - 0.046, 0.006, 0, (ys - 0.012 + 0.046) / 2, 0.122, 0.001));
  rearNotch(k, 0.122, ys, ys - 0.013, 'rustDark', 0.0056, 0.009, 0.006, 0.006);
  weld(k, V(-0.012, 0.047, 0.122), V(0.012, 0.047, 0.122));
  k.add('rustDark', profile([[-0.39, RO + 0.003], [-0.41, RO + 0.003], [-0.407, ys - 0.012, 0.002], [-0.393, ys - 0.012, 0.002]], 0.008, { bevel: 0.001 }));
  frontPost(k, -0.4, ys, ys - 0.013, 'rustDark', 0.0034);
  const script: ScrapScript = {
    style: 'heavy',
    reloadMarks: () => [[0.1, 'lift'], [0.22, 'grab'], [0.5, 'nutIn'], [0.57, 'thump'], [0.68, 'grab'], [0.74, 'crank'], [0.8, 'springLock'], [0.9, 'crankHome']],
    bind(find) {
      const nutP = find('nut')!, spareP = find('spareNut')!, springP = find('spring')!, plP = find('plunger')!, leverP = find('lever')!;
      const plRest = rest(plP).clone(), nutRest = rest(nutP).clone();
      const mouth = V(-0.01, 0.0, -0.62), push = V(-0.004, 0.0, -0.57), knob = V(0.058, -0.01, -0.05);
      return (c: ScrapCtx, o: ScrapPose) => {
        let comp = c.ammo > 0 ? 1 : 0, crank = 0, snap = 0;
        vis(spareP, false);
        nutP.visible = c.ammo > 0; nutP.position.copy(nutRest);
        if (c.fire < 0.25) snap = bell(c.fire, 0, 0.2) * Math.cos(c.fire * 60) * 0.1; // the spring rings after the shot
        if (c.reload >= 0) {
          const t = c.reload;
          // muzzle up and the bell pulled in for the coconut, then level and canted to crank the lever
          const up = hold(t, 0.06, 0.2, 0.56, 0.66);
          o.r[0] += 0.8 * up; o.p[1] += 0.02 * up; o.p[2] += 0.1 * up; o.p[0] -= 0.04 * up; o.r[1] += 0.25 * up;
          const ck = hold(t, 0.6, 0.68, 0.92, 1);
          o.r[2] -= 0.35 * ck; o.r[1] += 0.25 * ck; o.p[0] -= 0.03 * ck; o.p[1] += 0.03 * ck;
          if (t < 0.36) {
            setL(o, 'pocket', ease(seg(t, 0.08, 0.24)));
            o.lPose = t > 0.2 ? 'grab' : 'open';
            if (t > 0.22) { o.held = spareP; vis(spareP, true); }
          } else if (t < 0.6) {
            const toMouth = ease(seg(t, 0.36, 0.5));
            if (t < 0.52) { setL(o, mouth, toMouth, null, 'pocket'); o.held = spareP; vis(spareP, true); o.lPose = 'grab'; }
            else {
              // the palm pushes it down the bell and comes away
              setL(o, push, 1 - ease(seg(t, 0.56, 0.6)) * 0.0001, null, null);
              o.left = TV.copy(mouth).lerp(push, ease(seg(t, 0.52, 0.56))).clone();
              o.lPose = 'open';
              nutP.visible = true;
              nutP.position.copy(nutRest).add(TV.set(0, 0, -0.075 * (1 - ease(seg(t, 0.52, 0.57)))));
            }
            if (c.empty) comp = 0;
          } else {
            setL(o, knob, hold(t, 0.6, 0.67, 0.9, 0.98), leverP);
            o.lPose = 'grab';
            crank = hold(t, 0.68, 0.78, 0.84, 0.92);
            comp = c.empty ? ease(seg(t, 0.68, 0.79)) : 1;
            nutP.visible = true;
          }
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 1.1);
          // a look down the bell
          const look = hold(c.inspect, 0.6, 0.7, 0.85, 0.95);
          o.r[0] += 0.5 * look; o.p[2] += 0.08 * look;
        }
        springP.scale.z = 1 - 0.55 * comp + snap;
        plP.position.set(plRest.x, plRest.y, plRest.z + 0.143 * (0.55 * comp - snap));
        leverP.rotation.x = -crank * 1.15;
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.122, zFront: -0.4, relief: 0.32 },
    grip: V(0, -0.082, 0.11), fore: V(0, -0.11, -0.2), hip: V(0.17, -0.2, -0.46), length: 1.06,
    muzzle: V(0, 0, -0.622), eject: V(0, 0, -0.6),
    handling: { kick: 1.0, rise: 2.6, roll: 0.7, side: 0.4, spring: 110, damp: 12, flash: 0.0 },
  };
}

// ================================================================================ CANHÃO DE CANO
/**
 * Pipe cannon: one length of galvanised water pipe with a welded collar at the muzzle, a bell reducer
 * at the breech closed by a threaded hex cap (on a chain), a gas line from a camping canister under the
 * barrel through a valve wheel and gauge into the breech, and a sprung striker on a side plate that
 * falls on a nipple. Tee-fitting grip wrapped in tape, a brake-lever trigger and a rebar stock.
 */
export function pipecannon(k: K): GunOut {
  finishes(k);
  k.define('canister', 'pipe:canister', { color: 0x1f4f9a, metalness: 0.4, roughness: 0.5, wearColor: 0xb0b4b8, wear: 0.5, grime: 0.5, scratches: 0.6, grain: 0.8, scale: 12 });
  const R = 0.024, ys = 0.052, CR = R + 0.01;
  // ---- barrel, muzzle collar, mid coupling with its threads
  barrel(k, 'galv', [[R, -0.03], [R, -0.5]], 0, R - 0.005, 0, 28);
  k.add('galv', hollow(R + 0.004, R - 0.001, -0.468, -0.5, 0, 0, 26));
  weldRing(k, R + 0.004, 0, -0.466);
  boreDisc(k, 0, 0, -0.44, R - 0.005);
  k.add('galv', section(ngon(0, 0, R + 0.0075, 8, Math.PI / 8), -0.26, -0.2, { holes: [ngon(0, 0, R - 0.001, 24)], bevel: 0.0015 }));
  for (const z0 of [-0.27, -0.19]) for (let i = 0; i < 3; i++) k.add('galv', hollow(R + 0.0016, R - 0.001, z0 + i * 0.0035, z0 + i * 0.0035 + 0.0018, 0, 0, 24));
  // ---- breech: bell reducer, exposed thread, the hex cap on its chain
  k.add('galv', lathe([[R - 0.001, -0.035], [R + 0.004, -0.035], [CR, -0.015], [CR, 0.026], [R + 0.006, 0.03], [R - 0.001, 0.03], [R - 0.001, -0.035]], 0, 0, 28));
  for (let i = 0; i < 6; i++) k.add('galv', hollow(R + 0.0028, R - 0.001, 0.03 + i * 0.0035, 0.0318 + i * 0.0035, 0, 0, 24));
  boreDisc(k, 0, 0, 0.02, R - 0.005);
  const cap = k.part('cap', V(0, 0, 0.052));
  k.add('galv', section(ngon(0, 0, CR + 0.002, 6, Math.PI / 6), 0.034, 0.074, { bevel: 0.002 }), cap);
  k.add('galv', lathe([[0, 0.074], [0.014, 0.074], [0.012, 0.079], [0, 0.079]], 0, 0, 16), cap);
  k.add('galv', box(0.006, 0.008, 0.008, 0, -CR + 0.001, 0.07, 0.001), cap); // chain eye
  k.in(k.root);
  k.add('galv', box(0.006, 0.008, 0.008, 0, -CR + 0.001, -0.012, 0.001)); // chain anchor on the bell
  const chain = k.part('chain', V(0, -CR - 0.002, -0.012));
  for (let i = 0; i < 7; i++) {
    const g = new THREE.TorusGeometry(0.0034, 0.0009, 5, 10).scale(1, 1, 1.5);
    if (i % 2) g.rotateZ(Math.PI / 2);
    k.add('steel', g.rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, -CR - 0.002, -0.012 + 0.0045 + i * 0.0085), chain);
  }
  k.in(k.root);
  // ---- striker: side plate, nipple bracket, sprung hammer (modelled down on the nipple)
  k.add('rustDark', profile([[-0.03, -0.012], [0.042, -0.012], [0.042, 0.028, 0.004], [-0.03, 0.028, 0.004]], 0.004, { x: CR + 0.004, bevel: 0.0008 }));
  weld(k, V(CR, -0.012, -0.025), V(CR, -0.012, 0.03));
  k.add('rustDark', box(0.008, 0.026, 0.008, CR + 0.01, 0.026, 0.012, 0.001));
  k.add('galv', rod(0.0026, 0.016, 0.024, 0.036, CR + 0.01, 8)); // nipple
  k.add('copper', rod(0.0034, 0.023, 0.026, 0.036, CR + 0.01, 10)); // percussion cap on it
  const hammer = k.part('hammer', V(CR + 0.01, 0.006, 0.036));
  k.add('rustDark', profile([[0.03, 0.0], [0.027, 0.038, 0.004], [0.022, 0.044, 0.003], [0.026, 0.05], [0.034, 0.05, 0.003], [0.04, 0.04], [0.042, 0.0, 0.004], [0.036, -0.004]], 0.008, { x: CR + 0.01, bevel: 0.001 }), hammer);
  for (let i = 0; i < 4; i++) k.add('rustDark', box(0.009, 0.0012, 0.003, CR + 0.01, 0.046 + i * 0.0001, 0.03 + i * 0.003, 0.0002), hammer); // spur grooves
  k.in(k.root);
  k.add('galv', pin(0.004, 0.016, CR + 0.01, 0.006, 0.036, 10));
  k.add('steel', coil(0.004, 0.0009, 0.036, 0.06, 6, 0.0, CR + 0.016)); // hammer spring
  // ---- gas: canister under the barrel, line to the valve and gauge, into the breech
  k.add('canister', lathe([[0, -0.32], [0.018, -0.318], [0.024, -0.306], [0.024, -0.13], [0.018, -0.112], [0.008, -0.104], [0.008, -0.094], [0, -0.094]], -0.056, 0, 24));
  for (const z of [-0.29, -0.15]) {
    k.add('galv', box(0.006, 0.03, 0.012, 0, -0.028, z, 0.001));
    hoseClamp(k, 0.024, -0.056, z, 0, 1);
    hoseClamp(k, R, 0, z, 0, -1);
  }
  const line = new THREE.CatmullRomCurve3([V(0, -0.056, -0.094), V(0, -0.05, -0.07), V(-0.02, -0.03, -0.05), V(-0.045, -0.01, -0.03), V(-0.048, 0.0, -0.012)]);
  k.add('copper', new THREE.TubeGeometry(line, 20, 0.0022, 8, false));
  k.add('galv', box(0.018, 0.02, 0.026, -0.044, 0.0, 0.0, 0.002)); // valve body
  k.add('copper', rod(0.0024, -0.0, 0.01, 0.0, -0.038, 8).rotateY(0)); // into the breech
  k.add('galv', pin(0.003, 0.018, -0.06, 0.0, 0.0, 8)); // valve stem
  const valve = k.part('valve', V(-0.07, 0.0, 0.0));
  k.add('rustDark', new THREE.TorusGeometry(0.013, 0.0024, 6, 18).rotateY(Math.PI / 2).translate(-0.07, 0, 0), valve);
  for (let i = 0; i < 3; i++) k.add('rustDark', box(0.003, 0.024, 0.003, 0, 0, 0, 0.0005).rotateX((i / 3) * Math.PI).translate(-0.07, 0, 0), valve);
  k.add('rustDark', pin(0.004, 0.006, -0.07, 0, 0, 10), valve);
  k.in(k.root);
  gauge(k, -0.044, 0.016, 0.0, 0.011, 'needle', 'up');
  k.add('galv', rod(0.003, 0.0, 0.0, 0.012, -0.044, 8));
  // ---- tee grip wrapped in tape, brake-lever trigger, bent rod guard
  k.add('galv', lathe([[0, -0.018], [0.017, -0.018], [0.017, 0.018], [0, 0.018]], -CR + 0.004, 0, 18).rotateX(0)); // tee run
  k.add('galv', upright(0.016, 0.03, 0, -0.04, 0.022, 0.25, 18));
  k.add('galv', upright(0.013, 0.1, 0, -0.095, 0.035, 0.25, 16));
  tapeUpright(k, 'blackTape', 0.013, 0.085, 0, -0.098, 0.036, 0.25);
  k.add('galv', upright(0.0155, 0.012, 0, -0.148, 0.048, 0.25, 16)); // end cap
  const trigger = k.part('trigger', V(0, -0.032, 0.0));
  k.add('galv', profile([[-0.0, -0.032], [-0.01, -0.05, 0.006], [-0.01, -0.078, 0.008], [-0.002, -0.084], [0.003, -0.078], [0.002, -0.052, 0.006], [0.006, -0.034]], 0.008, { bevel: 0.0012 }), trigger);
  k.in(k.root);
  k.add('galv', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.034, -0.04), V(0, -0.075, -0.04), V(0, -0.098, -0.02), V(0, -0.1, 0.012)]), 14, 0.0032, 8, false));
  // ---- rebar stock: two bent bars welded to the bell, round the cap, a pipe butt with a rubber pad
  for (const s2 of [-1, 1]) {
    const c2 = new THREE.CatmullRomCurve3([V(s2 * (CR - 0.004), -0.012, -0.005), V(s2 * 0.044, -0.018, 0.05), V(s2 * 0.034, -0.03, 0.17), V(s2 * 0.022, -0.055, 0.31)]);
    k.add('rustDark', new THREE.TubeGeometry(c2, 22, 0.0055, 8, false));
    weld(k, V(s2 * (CR - 0.002), -0.016, -0.012), V(s2 * (CR - 0.002), -0.008, 0.004), 0.003);
  }
  k.add('rust', pin(0.012, 0.07, 0, -0.06, 0.318, 14));
  k.add('blackTape', box(0.072, 0.03, 0.012, 0, -0.06, 0.33, 0.005));
  ropeWrap(k, 0.022, 0.2, 0.24, -0.04, 0, 0.0028);
  // ---- sights: notch on a strap clamped ahead of the breech, post on a nut welded to the collar
  k.add('galv', hollow(R + 0.0016, R - 0.001, -0.052, -0.044, 0, 0, 24));
  k.add('galv', box(0.024, ys - 0.006 - R, 0.006, 0, (ys - 0.006 + R) / 2, -0.048, 0.001));
  rearNotch(k, -0.048, ys, ys - 0.007, 'galv', 0.0046, 0.008, 0.005, 0.006);
  hexNut(k, 'rustDark', 0, R + 0.007, -0.48, 0.0058, 0.007, 'y');
  frontPost(k, -0.48, ys, R + 0.009, 'rustDark', 0.003);
  // ---- the charge the loading hand fetches (a paper-wrapped plug of bolts and nails)
  const charge = k.part('charge', V(0, 0, 0.35));
  k.add('rope', rod(0.018, 0.325, 0.375, 0, 0, 14), charge);
  for (let i = 0; i < 5; i++) k.add('galv', rod(0.0018, 0.37, 0.38, Math.sin(i * 1.3) * 0.01, Math.cos(i * 1.3) * 0.01, 6), charge);
  k.in(k.root);
  charge.visible = false;
  const script: ScrapScript = {
    style: 'shotgun',
    reloadMarks: () => [[0.07, 'grab'], [0.13, 'capTurn'], [0.21, 'capTurn'], [0.29, 'capOff'], [0.35, 'case'], [0.44, 'grab'], [0.58, 'chargeIn'], [0.64, 'capOn'], [0.7, 'capTurn'], [0.78, 'capTurn'], [0.88, 'valve'], [0.95, 'hammerCock']],
    bind(find) {
      const capP = find('cap')!, chainP = find('chain')!, hamP = find('hammer')!, valveP = find('valve')!, needleP = find('needle')!, chargeP = find('charge')!;
      const capRest = rest(capP).clone(), anchor = rest(chainP).clone();
      const capEye = V(0, -CR + 0.001, 0.07), dangle = V(0.006, -0.085, 0.03), breech = V(0, 0.0, 0.035), valveGrip = V(-0.07, 0.0, 0.0);
      const capEyeLocal = capEye.clone().sub(capRest);
      let gas = 1;
      return (c: ScrapCtx, o: ScrapPose) => {
        let off = 0, turn = 0, hang = 0, cocked = c.ammo > 0 ? 1 : 0, spin = 0;
        vis(chargeP, false);
        if (c.fire < 0.3) gas = Math.max(0.1, gas - c.dt * 12);
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.03, 0.06, 0.06, 0.05, 0.3, 0.25);
          if (t < 0.34) {
            setL(o, V(0, 0, 0.076), ease(seg(t, 0.03, 0.09)), capP); o.lPose = 'pinch';
            turn = ease(seg(t, 0.09, 0.28)) * Math.PI * 4; off = ease(seg(t, 0.09, 0.28)) * 0.02;
            if (t > 0.28) { hang = ease(seg(t, 0.28, 0.34)); o.leftAmt = 1 - hang; o.lPose = 'open'; }
            o.r[0] += bell(t, 0.28, 0.4) * 0.45; // muzzle up: the spent wad drops out of the breech
          } else if (t < 0.6) {
            hang = 1;
            const away = t < 0.46;
            setL(o, away ? 'pocket' : breech, away ? ease(seg(t, 0.34, 0.44)) : ease(seg(t, 0.46, 0.56)), null, away ? null : 'pocket');
            o.lPose = 'grab';
            if (t > 0.42 && t < 0.58) { o.held = chargeP; vis(chargeP, true); }
          } else if (t < 0.84) {
            // the cap is fetched off its chain and screwed home
            hang = 1 - ease(seg(t, 0.6, 0.65));
            setL(o, V(0, 0, 0.076), ease(seg(t, 0.58, 0.62)), capP); o.lPose = 'pinch';
            turn = (1 - ease(seg(t, 0.65, 0.82))) * Math.PI * 4; off = (1 - ease(seg(t, 0.65, 0.82))) * 0.02;
          } else {
            setL(o, valveGrip, hold(t, 0.83, 0.87, 0.92, 0.97), valveP); o.lPose = 'grab';
            spin = ease(seg(t, 0.87, 0.92)) * 2.4;
            gas = Math.min(1, 0.1 + ease(seg(t, 0.87, 0.95)));
            cocked = ease(seg(t, 0.93, 0.97));
            o.r[2] -= bell(t, 0.92, 0.99) * 0.08;
          }
          if (t < 0.93) cocked = c.ammo > 0 ? 1 : 0;
        }
        if (c.inspect >= 0) inspectSway(o, c.inspect, 0.9);
        // cap: screwed (turning along the thread) or hanging on its chain
        capP.position.copy(capRest).add(TV.set(0, 0, off)).lerp(dangle, hang);
        capP.rotation.set(hang * 1.3, 0, -turn);
        const eye = capEyeLocal.clone().applyEuler(capP.rotation).add(capP.position);
        chainP.position.copy(anchor);
        stretch(chainP, eye, 1, 0.065);
        hamP.rotation.x = cocked * 0.95 - (c.fire < 0.06 ? 0 : 0);
        valveP.rotation.x = spin;
        needleP.rotation.z = 1.2 - gas * 2.2 + Math.sin(c.time * 19) * 0.01;
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: -0.048, zFront: -0.48, relief: 0.3 },
    grip: V(0, -0.066, 0.034), fore: V(0, -0.082, -0.2), hip: V(0.15, -0.15, -0.38), length: 0.84,
    muzzle: V(0, 0, -0.5), eject: V(0, 0.0, 0.04),
    handling: { kick: 1.1, rise: 3.2, roll: 0.7, side: 0.45, spring: 120, damp: 12, flash: 0.26 },
  };
}

// ======================================================================== LANÇA-FOGUETES DE GARRAFA
/**
 * Bottle-rocket launcher: four launch tubes (two cardboard mailing tubes, two of soda cans stacked and
 * taped) bundled two-by-two with tape bands, a stick rocket in each, a broom-handle grip on a perforated
 * strap, a doorbell button for a trigger wired to a 9 V battery and a wind-proof lighter clipped on the
 * left that lights the ignition wick after loading. Coat-hanger sights.
 */
export function bottlerocket(k: K): GunOut {
  finishes(k);
  k.define('card', 'bottle:card', { color: 0x9a7a52, metalness: 0, roughness: 0.9, wearColor: 0x6a5032, wear: 0.6, grime: 0.6, scratches: 0.2, grain: 1, scale: 16 });
  k.define('can', 'bottle:can', { color: 0xa8acb0, metalness: 0.9, roughness: 0.35, wearColor: 0x6e7276, wear: 0.4, grime: 0.5, scratches: 0.6, grain: 0.6, scale: 18 });
  k.define('canPaint', 'bottle:canPaint', { color: 0x8a1414, metalness: 0.5, roughness: 0.4, wearColor: 0xa8acb0, wear: 0.55, grime: 0.5, scratches: 0.6, grain: 0.6, scale: 14 });
  const cols = [0xc8281c, 0x2050b8, 0xe0b020, 0x2a9a44];
  cols.forEach((c, i) => k.define('rk' + i, 'bottle:rk' + i, { color: c, metalness: 0, roughness: 0.55, wearColor: 0xe0c8a0, wear: 0.3, grime: 0.3, scratches: 0.1, grain: 0.5, scale: 20 }));
  const TR = 0.021, ys = 0.064, T0 = 0.15, T1 = -0.42;
  const TUBES: [number, number][] = [[-0.0225, 0.0225], [0.0225, 0.0225], [-0.0225, -0.0225], [0.0225, -0.0225]];
  TUBES.forEach(([x, y], i) => {
    if (i < 2) {
      k.add('card', hollow(TR, TR - 0.0018, T1, T0, y, x, 20));
      k.add('card', hollow(TR + 0.0006, TR - 0.0018, T1, T1 + 0.004, y, x, 20)); // rolled lip
    } else {
      // stacked cans: body, necked rims every 0.115
      for (let z = T0; z > T1 + 0.01; z -= 0.115) {
        const z1 = Math.max(T1, z - 0.115);
        k.add(i === 2 ? 'canPaint' : 'can', hollow(TR, TR - 0.0008, z1 + 0.006, z - 0.006, y, x, 20));
        k.add('can', hollow(TR - 0.002, TR - 0.003, z - 0.006, z, y, x, 20));
        k.add('can', hollow(TR - 0.002, TR - 0.003, z1, z1 + 0.006, y, x, 20));
      }
    }
    boreDisc(k, x, y, T0 - 0.04, TR - 0.003);
    // a twist of wick out of the back of each tube
    k.add('blackTape', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x * 0.7, y * 0.7, T0 - 0.02), V(x * 0.6, y * 0.6 - 0.004, T0 + 0.012), V(x * 0.3, -0.03, T0 + 0.03)]), 8, 0.0011, 5, false));
  });
  // tape bands round the bundle
  for (const z of [-0.37, -0.12, 0.1]) {
    k.add('tape', body([{ z: z - 0.014, top: 0.0455, bot: -0.0455, w: 0.0915, n: 3.4 }, { z: z + 0.014, top: 0.0455, bot: -0.0455, w: 0.0915, n: 3.4 }], { per: 1, cap: 0.02 }));
  }
  // ---- rockets: paper nose cones and bodies just inside the tube mouths
  TUBES.forEach(([x, y], i) => {
    const rk = k.part('rk' + i, V(x, y, T1 + 0.03));
    k.add('rk' + i, lathe([[0, T1 - 0.04], [0.004, T1 - 0.034], [0.012, T1 - 0.012], [0.015, T1 + 0.0], [0.015, T1 + 0.004], [0, T1 + 0.004]], y, x, 14), rk);
    k.add('rk' + i, rod(0.0155, T1 + 0.004, T1 + 0.08, y, x, 14), rk);
    k.add('plank', rod(0.0022, T1 + 0.08, T1 + 0.3, y - 0.008, x, 6), rk); // the guide stick
    k.in(k.root);
  });
  // ---- grip: broom handle on a perforated strap round the bundle; doorbell trigger and its battery
  k.add('galv', body([{ z: 0.018, top: 0.048, bot: -0.048, w: 0.096, n: 3.4 }, { z: 0.042, top: 0.048, bot: -0.048, w: 0.096, n: 3.4 }], { per: 1, cap: 0.02 }));
  for (let i = 0; i < 6; i++) k.mesh(new THREE.CircleGeometry(0.0022, 8).rotateY(Math.PI / 2).translate(0.0485, -0.03 + i * 0.012, 0.03), darkMat());
  k.add('galv', box(0.03, 0.02, 0.03, 0, -0.054, 0.03, 0.002));
  k.add('plank', upright(0.015, 0.11, 0, -0.115, 0.05, 0.28, 16));
  tapeUpright(k, 'tape', 0.015, 0.05, 0, -0.098, 0.044, 0.28);
  const trigger = k.part('trigger', V(0, -0.07, 0.008));
  k.add('rk0', box(0.012, 0.016, 0.01, 0, -0.072, 0.008, 0.003), trigger); // the red button
  k.in(k.root);
  k.add('blackTape', box(0.02, 0.026, 0.016, 0, -0.064, 0.018, 0.003)); // button housing
  k.add('blackTape', box(0.026, 0.048, 0.017, 0.052, -0.03, -0.06, 0.002)); // 9 V battery (right)
  k.add('galv', box(0.016, 0.005, 0.012, 0.052, -0.004, -0.06, 0.001));
  for (const [c2, dx] of [[0xb3180e, 0.004], [0x111111, -0.004]] as [number, number][]) {
    k.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.052 + dx, -0.002, -0.06), V(0.05 + dx, 0.0, -0.02), V(0.05, -0.04, 0.01), V(0.008, -0.064, 0.018)]), 16, 0.0011, 5, false), paintMat(c2));
  }
  // ---- lighter clipped on the left: chrome case, hinged lid, flint wheel, the pilot flame
  const LX = -0.058, LY = -0.012, LZ = 0.1;
  k.add('can', box(0.013, 0.04, 0.036, LX, LY, LZ, 0.003));
  k.add('galv', box(0.006, 0.03, 0.02, LX + 0.009, LY, LZ, 0.001)); // clip
  const zlid = k.part('zlid', V(LX, LY + 0.02, LZ + 0.018));
  k.add('can', box(0.013, 0.014, 0.036, LX, LY + 0.027, LZ, 0.003), zlid);
  k.in(k.root);
  k.add('steel', box(0.011, 0.012, 0.022, LX, LY + 0.026, LZ - 0.004, 0.001)); // chimney
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) k.mesh(new THREE.CircleGeometry(0.0011, 6).rotateY(-Math.PI / 2).translate(LX - 0.0056, LY + 0.022 + i * 0.0035, LZ - 0.012 + j * 0.006), darkMat());
  const flint = k.part('flint', V(LX, LY + 0.026, LZ + 0.011));
  k.add('steel', pin(0.004, 0.006, LX, LY + 0.026, LZ + 0.011, 12), flint);
  k.in(k.root);
  const pilot = k.part('pilot', V(LX, LY + 0.034, LZ - 0.004));
  const flame = k.mesh(new THREE.ConeGeometry(0.004, 0.018, 8).translate(LX, LY + 0.042, LZ - 0.004), glowMat(0xff8a2a, 4), pilot);
  k.mesh(new THREE.SphereGeometry(0.0032, 8, 6).translate(LX, LY + 0.035, LZ - 0.004), glowMat(0x3a7aff, 3), pilot);
  k.in(k.root);
  // ---- coat-hanger sights
  k.add('galv', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.02, 0.046, 0.13), V(-0.008, ys - 0.012, 0.13), V(0.008, ys - 0.012, 0.13), V(0.02, 0.046, 0.13)]), 10, 0.0016, 6, false));
  rearNotch(k, 0.13, ys, ys - 0.011, 'galv', 0.0044, 0.007, 0.005, 0.004);
  k.add('galv', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.016, 0.046, -0.37), V(-0.006, ys - 0.006, -0.37), V(0.006, ys - 0.006, -0.37), V(0.016, 0.046, -0.37)]), 10, 0.0016, 6, false));
  frontPost(k, -0.37, ys, ys - 0.008, 'galv', 0.0026);
  // the rocket the loading hand fetches
  const spare = k.part('spare', V(0, 0, 0.35));
  k.add('rk1', lathe([[0, 0.3], [0.012, 0.322], [0.015, 0.334], [0.015, 0.4], [0, 0.4]], 0, 0, 12), spare);
  k.add('plank', rod(0.0022, 0.4, 0.5, -0.008, 0, 6), spare);
  k.in(k.root);
  spare.visible = false;
  const script: ScrapScript = {
    style: 'heavy',
    reloadMarks: (empty, rounds) => {
      const n = Math.max(1, Math.min(4, empty ? 4 : rounds));
      return [...marksLoop(0.1, 0.74, n, 'grab', 'rocketIn', 0.82), [0.8, 'zippoOpen'], [0.86, 'flick'], [0.89, 'ignite'], [0.96, 'zippoClose']];
    },
    bind(find) {
      const rks = [0, 1, 2, 3].map((i) => find('rk' + i)!), rRest = rks.map((r) => rest(r).clone());
      const lidP = find('zlid')!, flintP = find('flint')!, pilotP = find('pilot')!, spareP = find('spare')!;
      const lighter = V(LX - 0.004, LY + 0.03, LZ + 0.012);
      let spinV = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        let shown = Math.max(0, Math.min(4, c.ammo)), lid = 0, lit = c.ammo > 0, slide = -1, slideU = 0;
        vis(spareP, false);
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.04, 0.05, 0.08, -0.25, 0.3, -0.18);
          const n = Math.max(1, Math.min(4, c.empty ? 4 : c.rounds));
          const base = Math.max(0, 4 - n);
          const L = loopPhase(t, 0.1, 0.74, n);
          shown = t < 0.1 ? Math.max(0, c.ammo) : Math.min(4, base + L.i + (L.ph > 0.82 ? 1 : 0));
          lit = false;
          if (L.on) {
            const j = Math.min(3, base + L.i);
            const [x, y] = TUBES[j];
            const mouth = V(x, y, T1 - 0.05);
            const away = L.ph < 0.42;
            setL(o, away ? 'pocket' : mouth, away ? ease(seg(L.ph, 0, 0.36)) : ease(seg(L.ph, 0.42, 0.66)) * (1 - ease(seg(L.ph, 0.9, 1)) * 0.0001), null, away ? null : 'pocket');
            if (!away && L.ph > 0.9) o.leftAmt = 1 - ease(seg(L.ph, 0.9, 1)) * 0.5;
            o.lPose = L.ph > 0.3 && L.ph < 0.66 ? 'grab' : 'open';
            if (L.ph > 0.3 && L.ph < 0.66) { o.held = spareP; vis(spareP, true); }
            if (L.ph >= 0.66) { slide = j; slideU = ease(seg(L.ph, 0.66, 0.82)); shown = Math.max(shown, j + 1); }
          }
          if (t > 0.76) {
            setL(o, lighter, hold(t, 0.76, 0.8, 0.95, 0.99), lidP); o.lPose = 'pinch';
            lid = hold(t, 0.79, 0.82, 0.94, 0.97);
            if (t > 0.85 && t < 0.87) spinV = 40;
            lit = t > 0.88;
          }
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 1);
          lid = Math.max(lid, hold(c.inspect, 0.3, 0.36, 0.6, 0.66));
        }
        spinV *= Math.exp(-c.dt * 6);
        flintP.rotation.x += spinV * c.dt;
        for (let i = 0; i < 4; i++) {
          rks[i].visible = i < shown;
          rks[i].position.copy(rRest[i]);
          if (i === slide) rks[i].position.z -= (1 - slideU) * 0.09;
        }
        lidP.rotation.x = lid * 2.1;
        pilotP.visible = lit && lid < 0.2 ? true : lit;
        const f = 0.8 + Math.sin(c.time * 31) * 0.12 + Math.sin(c.time * 17.3) * 0.1;
        pilotP.scale.set(1, f, 1);
        if (c.fire < 0.08) pilotP.scale.set(1.4, 0.5, 1.4); // the flame ducks in the back-blast
      };
    },
  };
  void flame;
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.13, zFront: -0.37, relief: 0.3 },
    grip: V(0, -0.088, 0.045), fore: V(0, -0.052, -0.2), hip: V(0.15, -0.14, -0.38), length: 0.62,
    muzzle: V(0, 0, T1 - 0.02), eject: V(0, 0, T0),
    handling: { kick: 0.5, rise: 1.2, roll: 0.4, side: 0.3, spring: 140, damp: 14, flash: 0.12 },
  };
}

// ============================================================================ ZARABATANA INDUSTRIAL
/**
 * Industrial dart gun: a long brass blowpipe inside a perforated curtain-rod shroud, an aluminium valve
 * block for a receiver with a shuttling piston stud, a side-fed stick of steel darts (Sten-style, from
 * the left), a fire-extinguisher accumulator under the barrel with a hand pump and gauge, a rubber
 * pistol grip and a bent-wire skeleton stock.
 */
export function dartgun(k: K): GunOut {
  finishes(k);
  k.define('canPaintRed', 'dart:tank', { color: 0xa01a12, metalness: 0.4, roughness: 0.45, wearColor: 0xb4b8bc, wear: 0.5, grime: 0.5, scratches: 0.6, grain: 0.7, scale: 12 });
  const ys = 0.046;
  // ---- barrel and shroud
  barrel(k, 'brass', [[0.0075, -0.07], [0.0075, -0.6]], 0, 0.0042, 0, 16);
  k.add('brass', lathe([[0.0042, -0.6], [0.0095, -0.6], [0.0095, -0.612], [0.0042, -0.612]], 0, 0, 16)); // muzzle crown
  k.add('galv', hollow(0.0135, 0.0122, -0.08, -0.52, 0, 0, 24));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) {
    const a = -0.4 + r * 0.4 + (i % 2) * 0.2, z = -0.11 - i * 0.036;
    k.mesh(new THREE.CircleGeometry(0.0032, 10).rotateY(Math.PI / 2).translate(0.0137, 0, 0).rotateZ(a + (r === 1 ? 0 : 0)).translate(0, 0, z), darkMat());
    k.mesh(new THREE.CircleGeometry(0.0032, 10).rotateY(-Math.PI / 2).translate(-0.0137, 0, 0).rotateZ(-a).translate(0, 0, z), darkMat());
  }
  for (const z of [-0.08, -0.52]) k.add('galv', hollow(0.0148, 0.0074, z - 0.006, z + 0.006, 0, 0, 24));
  // ---- receiver: aluminium valve block with milled pockets and the piston stud slot (right)
  k.add('alu', body([
    { z: 0.11, top: 0.024, bot: -0.03, w: 0.034, n: 3.4 }, { z: 0.095, top: 0.028, bot: -0.034, w: 0.04, n: 3.6 },
    { z: -0.06, top: 0.028, bot: -0.034, w: 0.04, n: 3.6 }, { z: -0.075, top: 0.02, bot: -0.026, w: 0.032, n: 3.2 },
  ], { per: 2, cap: 0.2 }));
  for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) k.add('steel', box(0.002, 0.02, 0.026, s2 * 0.0205, -0.004, 0.06 - i * 0.042, 0.0015));
  k.mesh(new THREE.PlaneGeometry(0.05, 0.006).rotateY(Math.PI / 2).translate(0.0212, 0.012, 0.03), darkMat()); // stud slot
  const piston = k.part('piston', V(0.026, 0.012, 0.045));
  k.add('steel', pin(0.004, 0.012, 0.027, 0.012, 0.045, 10), piston);
  k.add('blackTape', ball(0.0062, 0.035, 0.012, 0.045, 10, 8), piston);
  k.in(k.root);
  for (const [x, y, z] of [[0.0205, 0.02, 0.09], [0.0205, -0.026, 0.09], [0.0205, 0.02, -0.05], [0.0205, -0.026, -0.05]]) screw(k, 'steel', 1, y, z, x);
  // ---- side-feed magazine well (left) and the dart stick
  k.add('alu', box(0.03, 0.03, 0.052, -0.034, 0.0, -0.02, 0.002));
  k.add('steel', box(0.006, 0.012, 0.01, -0.05, -0.02, -0.02, 0.001)); // catch
  const mag = k.part('mag', V(-0.05, 0.0, -0.02));
  k.add('steel', box(0.11, 0.024, 0.0015, -0.098, 0.0, -0.0425, 0.0004), mag);
  k.add('steel', box(0.11, 0.024, 0.0015, -0.098, 0.0, 0.0025, 0.0004), mag);
  k.add('steel', box(0.11, 0.0015, 0.046, -0.098, -0.0115, -0.02, 0.0004), mag);
  k.add('steel', box(0.006, 0.026, 0.048, -0.155, 0.0, -0.02, 0.001), mag); // base plate
  for (let i = 0; i < 12; i++) {
    const x = -0.048 - i * 0.0088;
    k.add('bare', rod(0.0016, -0.038, -0.008, 0.002, x, 6), mag);
    k.add('bare', lathe([[0, -0.044], [0.0016, -0.038], [0, -0.038]], 0.002, x, 6), mag);
    k.mesh(box(0.0006, 0.009, 0.008, x, 0.004, -0.004, 0).rotateZ(0), paintMat(i % 3 === 0 ? 0xd8301e : i % 3 === 1 ? 0xe8e0d0 : 0x2a6ad8), mag); // fletching
  }
  k.in(k.root);
  // ---- accumulator, pump and gauge
  k.add('canPaintRed', lathe([[0, -0.34], [0.012, -0.338], [0.019, -0.326], [0.019, -0.1], [0.014, -0.088], [0.006, -0.082], [0, -0.082]], -0.042, 0, 22));
  k.add('galv', rod(0.007, -0.082, -0.06, -0.042, 0, 10));
  for (const z of [-0.13, -0.3]) { k.add('galv', box(0.006, 0.022, 0.01, 0, -0.022, z, 0.001)); hoseClamp(k, 0.019, -0.042, z, 0, 1); }
  const pump = k.part('pump', V(0, -0.042, -0.24));
  k.add('rubber', body([{ z: -0.2, top: -0.02, bot: -0.066, w: 0.046, n: 2.4 }, { z: -0.215, top: -0.018, bot: -0.07, w: 0.05, n: 2.4 }, { z: -0.27, top: -0.018, bot: -0.07, w: 0.05, n: 2.4 }, { z: -0.285, top: -0.02, bot: -0.066, w: 0.046, n: 2.4 }], { per: 2, cap: 0.3 }), pump);
  for (let i = 0; i < 6; i++) k.add('rubber', box(0.052, 0.003, 0.004, 0, -0.07, -0.222 - i * 0.01, 0.001), pump);
  k.in(k.root);
  gauge(k, 0.028, 0.008, 0.075, 0.011, 'needle');
  k.add('alu', rod(0.003, 0.072, 0.07, 0.008, 0.022, 8));
  // ---- grip, trigger, guard
  k.add('rubber', pistolGrip(0.088, -0.03, 0.095, 0.32, 0.0145, 0.018, 0.003));
  const trigger = k.part('trigger', V(0, -0.034, 0.05));
  k.add('steel', profile([[0.052, -0.034], [0.048, -0.05, 0.004], [0.052, -0.066, 0.004], [0.058, -0.066], [0.058, -0.05, 0.004], [0.06, -0.034]], 0.006, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('steel', profile([[0.028, -0.032], [0.026, -0.064, 0.008], [0.05, -0.078, 0.01], [0.082, -0.07], [0.08, -0.064], [0.052, -0.07, 0.006], [0.032, -0.06, 0.006], [0.034, -0.032]], 0.008, { bevel: 0.001 }));
  // ---- wire skeleton stock
  for (const s2 of [-1, 1]) {
    k.add('galv', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s2 * 0.012, 0.012, 0.1), V(s2 * 0.012, 0.008, 0.22), V(s2 * 0.012, 0.004, 0.36)]), 12, 0.0035, 8, false));
    k.add('galv', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s2 * 0.012, -0.03, 0.11), V(s2 * 0.012, -0.065, 0.24), V(s2 * 0.012, -0.1, 0.36)]), 12, 0.0035, 8, false));
  }
  k.add('rubber', body([{ z: 0.355, top: 0.016, bot: -0.11, w: 0.036, n: 2.6 }, { z: 0.375, top: 0.018, bot: -0.112, w: 0.04, n: 2.6 }], { per: 1, cap: 0.3 }));
  // ---- sights
  k.add('alu', box(0.018, ys - 0.006 - 0.026, 0.01, 0, (ys - 0.006 + 0.026) / 2, 0.1, 0.0012));
  rearNotch(k, 0.1, ys, ys - 0.007, 'steel', 0.0042, 0.007, 0.005, 0.006);
  k.add('steel', box(0.008, ys - 0.012, 0.012, 0, (ys - 0.006 + 0.0135) / 2 - 0.003, -0.5, 0.001));
  frontPost(k, -0.5, ys, ys - 0.008, 'steel', 0.0026);
  // the stick the loading hand brings
  const spare = k.part('spareMag', V(-0.1, 0, 0.3));
  k.add('steel', box(0.11, 0.024, 0.048, -0.1, 0.0, 0.3, 0.001), spare);
  k.in(k.root);
  spare.visible = false;
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: (empty) => [[0.1, 'magOut'], [0.28, 'grab'], [0.46, 'magIn'], [0.52, 'magSlap'], ...(empty ? [[0.64, 'pumpBack'], [0.71, 'pumpFwd'], [0.78, 'pumpBack'], [0.85, 'pumpFwd'], [0.92, 'hiss']] as [number, string][] : [])],
    bind(find) {
      const magP = find('mag')!, spareP = find('spareMag')!, pistonP = find('piston')!, pumpP = find('pump')!, needleP = find('needle')!;
      const mr = rest(magP).clone(), pr = rest(pistonP).clone(), pumpR = rest(pumpP).clone();
      const magGrab = V(-0.12, 0.0, -0.02), foreG = V(0, -0.07, -0.24);
      let pressure = 1;
      return (c: ScrapCtx, o: ScrapPose) => {
        let off = 0, pumpZ = 0;
        vis(spareP, false);
        magP.visible = true;
        if (c.fire < 0.06) pressure = Math.max(0.2, pressure - c.dt * 2.5);
        else pressure = Math.min(c.ammo > 0 ? 1 : 0.3, pressure + c.dt * 0.6);
        pistonP.position.copy(pr).add(TV.set(0, 0, c.fire < 0.05 ? bell(c.fire, 0, 0.05) * 0.014 : 0));
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.01, 0.04, 0.04, 0.08, 0.4, -0.3);
          if (t < 0.22) { setL(o, magGrab, ease(seg(t, 0.03, 0.1)), magP); o.lPose = 'grab'; off = ease(seg(t, 0.1, 0.2)) * 0.16; }
          else if (t < 0.5) {
            const away = t < 0.34;
            setL(o, away ? 'pocket' : magGrab, away ? ease(seg(t, 0.22, 0.32)) : ease(seg(t, 0.34, 0.44)), away ? null : magP, away ? null : 'pocket');
            o.lPose = 'grab';
            if (away) { o.held = magP; magP.visible = t < 0.3; if (t >= 0.3) { o.held = spareP; vis(spareP, true); } }
            else { off = 0.16 * (1 - ease(seg(t, 0.42, 0.48))); if (t < 0.42) { o.held = spareP; vis(spareP, true); magP.visible = false; } }
          } else if (t < 0.56) { setL(o, magGrab, 1 - ease(seg(t, 0.52, 0.56)) * 0.6, magP); o.lPose = 'open'; o.r[2] += bell(t, 0.5, 0.56) * 0.06; }
          if (c.empty && t > 0.58) {
            pumpZ = (t < 0.74 ? hold(t, 0.62, 0.66, 0.68, 0.72) : hold(t, 0.76, 0.8, 0.82, 0.86));
            pressure = Math.min(1, 0.2 + ease(seg(t, 0.62, 0.92)) * 0.8);
          } else if (t > 0.12) pressure = Math.min(pressure, c.empty ? 0.2 : 1);
        }
        if (c.inspect >= 0) inspectSway(o, c.inspect, 0.9);
        if (o.held !== magP) magP.position.copy(mr).add(TV.set(-off, 0, 0));
        pumpP.position.set(pumpR.x, pumpR.y, pumpR.z + pumpZ * 0.07);
        needleP.rotation.z = 1.2 - pressure * 2.2 + Math.sin(c.time * 27) * 0.012;
        if (o.leftAmt === 0) setL(o, foreG, 1, pumpP);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.1, zFront: -0.5, relief: 0.24 },
    grip: V(0, -0.064, 0.1), fore: V(0, -0.07, -0.24), hip: V(0.14, -0.14, -0.4), length: 0.98,
    muzzle: V(0, 0, -0.612), eject: V(0, 0.02, 0.0),
    handling: { kick: 0.12, rise: 0.35, roll: 0.12, side: 0.12, spring: 300, damp: 24, flash: 0.0 },
  };
}

// ================================================================================= CHOQUE DE BOLSO
/**
 * Pocket shocker: the yellow shell of a cordless tool cut down round a bank of three photo-flash
 * capacitors in heat-shrink, an ignition coil wound in copper, two electrode prongs with a live arc
 * between them, a charge dial on the side, a charge LED on the back and a two-cell battery pack that
 * slides up into the grip.
 */
export function shock(k: K): GunOut {
  finishes(k);
  k.define('toolShell', 'shock:shell', { color: 0xd8a818, metalness: 0.05, roughness: 0.5, wearColor: 0x5a4a20, wear: 0.5, grime: 0.55, scratches: 0.45, grain: 1, scale: 18 });
  k.define('capSleeve', 'shock:cap', { color: 0x1d3f8a, metalness: 0.1, roughness: 0.35, wearColor: 0x6a8ad0, wear: 0.2, grime: 0.3, scratches: 0.2, grain: 0.4, scale: 20 });
  k.define('cell', 'shock:cell', { color: 0x2a7a3a, metalness: 0.1, roughness: 0.4, wearColor: 0x9ad0a0, wear: 0.3, grime: 0.3, scratches: 0.3, grain: 0.4, scale: 20 });
  const ys = 0.06;
  // ---- shell: the tool's yellow housing, black over-moulded nose
  k.add('toolShell', body([
    { z: 0.058, top: 0.016, bot: -0.03, w: 0.036, n: 3 }, { z: 0.044, top: 0.022, bot: -0.035, w: 0.042, n: 3.2 },
    { z: -0.04, top: 0.022, bot: -0.035, w: 0.042, n: 3.2 }, { z: -0.056, top: 0.016, bot: -0.028, w: 0.036, n: 3 },
  ], { per: 2, cap: 0.25 }));
  k.add('rubber', body([{ z: -0.054, top: 0.018, bot: -0.03, w: 0.038, n: 3 }, { z: -0.072, top: 0.014, bot: -0.024, w: 0.032, n: 2.8 }], { per: 1, cap: 0.3 }));
  for (const s2 of [-1, 1]) for (let i = 0; i < 5; i++) k.add('blackTape', box(0.002, 0.016, 0.0024, s2 * 0.0212, -0.008, 0.03 - i * 0.008, 0.0005)); // vents
  for (const [y, z] of [[0.012, 0.04], [-0.026, 0.04], [0.012, -0.04], [-0.026, -0.04]]) screw(k, 'steel', 1, y, z, 0.021, 0.0018);
  // ---- capacitor bank on top, strapped, with leads to a copper bus bar
  for (const x of [-0.015, 0, 0.015]) {
    k.add('capSleeve', rod(0.0074, 0.034, -0.032, 0.03, x, 16));
    k.add('alu', lathe([[0, -0.032], [0.0068, -0.032], [0.0068, -0.035], [0, -0.035]], 0.03, x, 14));
    k.add('blackTape', box(0.0008, 0.0062, 0.0006, x, 0.03, -0.0352, 0.0001)); // K-vent
    k.add('blackTape', box(0.0062, 0.0008, 0.0006, x, 0.03, -0.0352, 0.0001));
    k.add('copper', rod(0.0007, 0.034, 0.046, 0.032, x - 0.003, 5));
    k.add('copper', rod(0.0007, 0.034, 0.046, 0.032, x + 0.003, 5));
  }
  k.add('copper', box(0.04, 0.002, 0.004, 0, 0.032, 0.048, 0.0004));
  for (const z of [0.018, -0.018]) k.add('blackTape', body([{ z: z - 0.004, top: 0.039, bot: 0.021, w: 0.048, n: 3 }, { z: z + 0.004, top: 0.039, bot: 0.021, w: 0.048, n: 3 }], { per: 1, cap: 0.02 }));
  // ---- ignition coil at the nose: copper winding turn by turn on a bobbin
  k.add('blackTape', lathe([[0.006, -0.074], [0.017, -0.074], [0.017, -0.077], [0.012, -0.078], [0.012, -0.1], [0.017, -0.101], [0.017, -0.104], [0.006, -0.104]], 0, 0, 20));
  for (let i = 0; i < 14; i++) k.add('copper', new THREE.TorusGeometry(0.0138, 0.0011, 5, 22).translate(0, 0, -0.079 - i * 0.0016));
  // ---- electrodes and the arc between them
  for (const s2 of [-1, 1]) {
    k.add('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s2 * 0.008, 0.0, -0.104), V(s2 * 0.013, 0.0, -0.12), V(s2 * 0.011, 0.0, -0.138)]), 8, 0.0018, 6, false));
    k.add('steel', ball(0.003, s2 * 0.011, 0, -0.139, 10, 8));
  }
  const glow: THREE.Object3D[] = [];
  const arc = k.part('arc', V(0, 0, -0.139));
  const arcPts = [V(-0.009, 0, -0.139), V(-0.004, 0.004, -0.141), V(0.0, -0.003, -0.138), V(0.004, 0.003, -0.14), V(0.009, 0, -0.139)];
  glow.push(k.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 16, 0.0009, 5, false), glowMat(0x8ad8ff, 6), arc));
  glow.push(k.mesh(new THREE.SphereGeometry(0.005, 10, 8).scale(1.8, 1, 1).translate(0, 0, -0.139), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }), arc));
  k.in(k.root);
  // ---- charge dial (right side) and LED on the back
  const dial = k.part('dial', V(0.024, 0.0, 0.01));
  k.add('blackTape', pin(0.009, 0.006, 0.024, 0.0, 0.01, 18), dial);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add('blackTape', box(0.006, 0.0016, 0.0016, 0.024, Math.sin(a) * 0.0095, 0.01 + Math.cos(a) * 0.0095, 0.0003).rotateX(0)); }
  k.mesh(box(0.0008, 0.006, 0.0016, 0.0272, 0.004, 0.01, 0), paintMat(0xf0f0f0), dial);
  k.in(k.root);
  const led = k.part('led', V(0.012, 0.012, 0.059));
  glow.push(k.mesh(new THREE.SphereGeometry(0.0022, 8, 6).translate(0.012, 0.012, 0.059), glowMat(0x4aff6a, 4), led));
  k.in(k.root);
  // ---- grip, rocker trigger, battery pack sliding up into the grip
  k.add('rubber', pistolGrip(0.036, -0.03, 0.1, 0.28, 0.0155, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.036, 0.004));
  k.add('rk0', profile([[0.004, -0.034], [-0.004, -0.042, 0.004], [-0.004, -0.062, 0.006], [0.004, -0.066], [0.01, -0.05, 0.004], [0.012, -0.036]], 0.012, { bevel: 0.002 }), trigger);
  k.in(k.root);
  k.define('rk0', 'bottle:rk0', { color: 0xc8281c, metalness: 0, roughness: 0.55, wearColor: 0xe0c8a0, wear: 0.3, grime: 0.3, scratches: 0.1, grain: 0.5, scale: 20 });
  const gripAng = 0.28, gb = V(0, -0.03 - Math.cos(gripAng) * 0.1, 0.036 + Math.sin(gripAng) * 0.1);
  const mag = k.part('mag', gb.clone());
  for (const x of [-0.0058, 0.0058]) k.add('cell', rod(0.0055, -0.034, 0.0, 0, x, 12).rotateX(Math.PI / 2 - gripAng).translate(gb.x, gb.y, gb.z), mag);
  k.add('blackTape', box(0.03, 0.01, 0.042, 0, 0, 0, 0.003).rotateX(-gripAng).translate(gb.x, gb.y - 0.004, gb.z + 0.006), mag); // base pad
  k.in(k.root);
  const spare = k.part('spareCell', V(0, -0.2, 0.2));
  for (const x of [-0.0058, 0.0058]) k.add('cell', rod(0.0055, -0.017, 0.017, -0.2, x, 12).rotateX(0), spare);
  k.add('blackTape', box(0.03, 0.01, 0.04, 0, -0.208, 0.2, 0.003), spare);
  k.in(k.root);
  spare.visible = false;
  // ---- sights: notch on a strap ahead of the LED, post on a bracket over the coil
  k.add('blackTape', box(0.02, ys - 0.006 - 0.039, 0.006, 0, (ys - 0.006 + 0.039) / 2, 0.05, 0.001));
  rearNotch(k, 0.05, ys, ys - 0.007, 'steel', 0.0042, 0.007, 0.005, 0.005);
  k.add('steel', profile([[-0.08, 0.017], [-0.09, 0.017], [-0.088, ys - 0.008, 0.002], [-0.082, ys - 0.008, 0.002]], 0.004, { bevel: 0.0005 }));
  frontPost(k, -0.085, ys, ys - 0.009, 'steel', 0.0026);
  const script: ScrapScript = {
    style: 'pistol',
    reloadMarks: (empty) => [[0.1, 'cellOut'], [0.3, 'grab'], [0.5, 'cellIn'], [0.56, 'click'], ...(empty ? [[0.68, 'crank'], [0.76, 'crank']] as [number, string][] : []), [0.86, 'charge']],
    bind(find) {
      const arcP = find('arc')!, dialP = find('dial')!, ledP = find('led')!, magP = find('mag')!, spareP = find('spareCell')!;
      const mr = rest(magP).clone(), drop = V(0, -Math.cos(gripAng), Math.sin(gripAng));
      const cellGrab = mr.clone().addScaledVector(drop, 0.02), dialGrip = V(0.03, 0, 0.01);
      let crackle = 0, next = 1.5, spin = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        let off = 0, charge = c.ammo > 0 ? 1 : 0;
        vis(spareP, false);
        magP.visible = true;
        // idle crackle every few seconds while charged; a full arc on every shot
        next -= c.dt;
        if (next <= 0 && c.ammo > 0) { crackle = 0.12; next = 2 + ((c.time * 7.31) % 3); }
        crackle = Math.max(0, crackle - c.dt);
        const live = (c.fire < 0.09 || crackle > 0) && (c.ammo > 0 || c.fire < 0.09);
        arcP.visible = live;
        if (live) {
          const j = Math.sin(c.time * 97) * 0.5 + 0.5;
          arcP.rotation.z = (Math.sin(c.time * 211) * 0.6);
          arcP.scale.set(1, 0.6 + j * 1.2, 1);
          if (c.fire < 0.09) o.glow = 2.5;
        }
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.02, 0.05, 0.04, 0.2, 0.15, 0.5);
          if (t < 0.24) { off = ease(seg(t, 0.06, 0.16)) * 0.06; setL(o, cellGrab, hold(t, 0.12, 0.17, 0.22, 0.3), magP); o.lPose = 'grab'; }
          else if (t < 0.5) {
            const away = t < 0.36;
            setL(o, away ? 'pocket' : cellGrab, away ? ease(seg(t, 0.22, 0.32)) : ease(seg(t, 0.36, 0.46)), away ? null : magP, away ? null : 'pocket');
            o.lPose = 'grab';
            if (away) { o.held = t < 0.3 ? magP : spareP; magP.visible = t < 0.3; vis(spareP, t >= 0.3); }
            else { o.held = t < 0.44 ? spareP : null; vis(spareP, t < 0.44); magP.visible = t >= 0.44; off = 0.06 * (1 - ease(seg(t, 0.44, 0.5))); }
            charge = 0;
          } else if (t < 0.58) { off = 0; setL(o, cellGrab, 1 - ease(seg(t, 0.52, 0.58)), magP); o.lPose = 'open'; o.p[1] += bell(t, 0.5, 0.56) * 0.01; charge = 0; }
          else {
            // the dial is cranked up and the capacitors whine to full charge
            if (c.empty) { setL(o, dialGrip, hold(t, 0.6, 0.64, 0.8, 0.86), dialP); o.lPose = 'pinch'; if (t > 0.64 && t < 0.8) spin += c.dt * 9; }
            charge = ease(seg(t, 0.62, 0.94));
            if (t > 0.86 && t < 0.9) arcP.visible = true;
          }
          if (t > 0.1 && t < 0.5) charge = 0;
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 1);
          if (c.inspect > 0.55 && c.inspect < 0.62) { arcP.visible = true; o.glow = 1.5; } // a test zap
        }
        if (o.held !== magP) magP.position.copy(mr).addScaledVector(drop, off);
        dialP.rotation.x = -spin;
        ledP.visible = charge > 0.05 && (charge > 0.95 || Math.sin(c.time * 20) > 0);
        ledP.scale.setScalar(0.6 + charge * 0.4);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script, glow,
    sight: { kind: 'iron', y: ys, zRear: 0.05, zFront: -0.085, relief: 0.34 },
    grip: V(0, -0.064, 0.06), fore: V(-0.024, -0.08, 0.06), hip: V(0.13, -0.1, -0.38), length: 0.22,
    muzzle: V(0, 0, -0.142), eject: V(0, 0.03, 0.0),
    handling: { kick: 0.18, rise: 0.5, roll: 0.15, side: 0.12, spring: 300, damp: 24, flash: 0.0 },
  };
}

// ================================================================================= ARPÃO IMPROVISADO
/**
 * Improvised speargun: a teak rail with a spear groove, an aluminium muzzle head with two latex power
 * bands looped through it, a steel wishbone that hooks the spear's notch, a flopper-barbed steel spear,
 * a line reel under the rail, a pneumatic assist tank, rubber grip and a chest pad on the butt.
 */
export function harpoon(k: K): GunOut {
  finishes(k);
  k.define('teak', 'harpoon:teak', { color: 0x6a4224, metalness: 0, roughness: 0.6, wearColor: 0x9a7048, wear: 0.6, grime: 0.5, scratches: 0.4, grain: 1, scale: 8, vein: 1, veinAlongZ: true });
  k.define('tankYel', 'harpoon:tank', { color: 0xd8b818, metalness: 0.3, roughness: 0.45, wearColor: 0x8a8a8a, wear: 0.5, grime: 0.5, scratches: 0.6, grain: 0.6, scale: 12 });
  const ys = 0.042, sy = 0.012, HZ = -0.64, NOTCH = -0.12;
  // ---- rail: teak beam with the spear groove (two lips), butt pad
  k.add('teak', body([
    { z: 0.21, top: 0.004, bot: -0.032, w: 0.03, n: 3 }, { z: 0.19, top: 0.006, bot: -0.034, w: 0.034, n: 3 },
    { z: HZ + 0.02, top: 0.006, bot: -0.03, w: 0.032, n: 3 }, { z: HZ, top: 0.004, bot: -0.026, w: 0.028, n: 3 },
  ], { per: 2, cap: 0.15 }));
  for (const s2 of [-1, 1]) k.add('teak', box(0.006, 0.012, 0.8, s2 * 0.0085, 0.01, -0.22, 0.002));
  k.add('rubber', body([{ z: 0.205, top: 0.012, bot: -0.07, w: 0.05, n: 2.4 }, { z: 0.235, top: 0.014, bot: -0.074, w: 0.056, n: 2.4 }], { per: 1, cap: 0.4 }));
  // ---- muzzle head: cast block, band holes either side, spear guide
  k.add('alu', profile([[HZ + 0.02, 0.03], [HZ - 0.03, 0.03, 0.008], [HZ - 0.04, 0.008, 0.008], [HZ - 0.035, -0.03, 0.006], [HZ + 0.02, -0.03]], 0.03, { bevel: 0.003 }));
  for (const s2 of [-1, 1]) {
    k.add('alu', lathe([[0.006, -0.012], [0.014, -0.012], [0.014, 0.012], [0.006, 0.012]], 0, 0, 18).rotateZ(Math.PI / 2).rotateY(0).translate(s2 * 0.026, 0.004, HZ - 0.012).rotateX(0));
  }
  k.add('alu', hollow(0.008, 0.0045, HZ - 0.036, HZ - 0.042, sy, 0, 16)); // guide ring
  // ---- power bands (stretched from the head to the wishbone) and the wishbone itself
  const bands: THREE.Object3D[] = [];
  for (const s2 of [-1, 1]) {
    const a = V(s2 * 0.026, 0.004, HZ - 0.012);
    const b = k.part(s2 < 0 ? 'bandL' : 'bandR', a);
    k.add('latex', unitBand(0.0062, a), b);
    bands.push(b);
    k.in(k.root);
  }
  const wish = k.part('wish', V(0, sy + 0.006, NOTCH));
  k.add('steel', new THREE.TorusGeometry(0.02, 0.0018, 6, 16, Math.PI).translate(0, sy + 0.004, NOTCH), wish);
  for (const s2 of [-1, 1]) k.add('latex', rod(0.0072, NOTCH - 0.006, NOTCH + 0.014, sy + 0.004, s2 * 0.02, 12), wish); // band ends crimped on it
  k.in(k.root);
  // ---- spear: shaft, shark-fin notches, barbed tip and the flopper
  const spear = k.part('spear', V(0, sy, -0.3));
  k.add('steel', rod(0.0034, 0.17, -0.86, sy, 0, 10), spear);
  for (const z of [NOTCH, NOTCH - 0.06]) k.add('steel', profile([[z + 0.01, sy], [z - 0.006, sy], [z - 0.004, sy + 0.007, 0.001]], 0.003, { bevel: 0.0004 }), spear);
  k.add('steel', lathe([[0, -0.9], [0.0016, -0.89], [0.0046, -0.866], [0.0046, -0.86], [0, -0.86]], sy, 0, 12), spear);
  k.add('steel', profile([[-0.862, sy + 0.002], [-0.832, sy + 0.009], [-0.83, sy + 0.006], [-0.856, sy + 0.001]], 0.002, { bevel: 0.0003 }), spear); // flopper
  k.add('galv', rod(0.0055, 0.165, 0.175, sy, 0, 10), spear); // line slider
  k.in(k.root);
  // ---- reel and line, pneumatic assist tank, grip and trigger
  const reel = k.part('reel', V(0, -0.05, 0.02));
  k.add('blackTape', pin(0.024, 0.004, -0.013, -0.05, 0.02, 24), reel);
  k.add('blackTape', pin(0.024, 0.004, 0.013, -0.05, 0.02, 24), reel);
  k.add('rope', pin(0.017, 0.022, 0, -0.05, 0.02, 20), reel);
  k.add('blackTape', box(0.006, 0.026, 0.006, 0.017, -0.064, 0.02, 0.001), reel); // crank arm
  k.add('blackTape', pin(0.004, 0.012, 0.024, -0.075, 0.02, 10), reel);
  k.in(k.root);
  k.add('alu', box(0.008, 0.024, 0.016, 0, -0.036, 0.02, 0.001));
  k.add('rope', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.033, 0.02), V(0.004, -0.02, 0.08), V(0.002, sy, 0.168)]), 12, 0.0008, 4, false));
  k.add('tankYel', lathe([[0, -0.44], [0.012, -0.438], [0.019, -0.426], [0.019, -0.1], [0.012, -0.088], [0.005, -0.082], [0, -0.082]], -0.052, 0, 22));
  k.add('galv', rod(0.005, -0.082, -0.06, -0.052, 0, 10));
  for (const z of [-0.14, -0.38]) k.add('galv', box(0.026, 0.03, 0.01, 0, -0.04, z, 0.002));
  k.add('rubber', pistolGrip(0.12, -0.03, 0.1, 0.32, 0.015, 0.019, 0.003));
  const trigger = k.part('trigger', V(0, -0.034, 0.08));
  k.add('steel', profile([[0.082, -0.034], [0.078, -0.05, 0.004], [0.082, -0.066, 0.004], [0.088, -0.066], [0.088, -0.05, 0.004], [0.09, -0.034]], 0.006, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('steel', profile([[0.058, -0.032], [0.056, -0.066, 0.008], [0.08, -0.08, 0.01], [0.112, -0.072], [0.11, -0.066], [0.082, -0.072, 0.006], [0.062, -0.062, 0.006], [0.064, -0.032]], 0.008, { bevel: 0.001 }));
  // ---- sights
  k.add('teak', box(0.02, ys - 0.007 - 0.016, 0.01, 0, (ys - 0.007 + 0.016) / 2, 0.19, 0.0015));
  rearNotch(k, 0.19, ys, ys - 0.008, 'steel', 0.0048, 0.008, 0.005, 0.006);
  k.add('alu', box(0.01, ys - 0.008 - 0.03, 0.01, 0, (ys - 0.008 + 0.03) / 2, HZ - 0.01, 0.0012));
  frontPost(k, HZ - 0.01, ys, ys - 0.009, 'steel', 0.003);
  // the spare spear (fetched from the back, carried at its middle)
  const spare = k.part('spareSpear', V(0, 0, 0.2));
  k.add('steel', rod(0.0034, 0.2 + 0.4, 0.2 - 0.4, 0, 0, 8), spare);
  k.add('steel', lathe([[0, 0.2 - 0.43], [0.0046, 0.2 - 0.406], [0.0046, 0.2 - 0.4], [0, 0.2 - 0.4]], 0, 0, 10), spare);
  k.in(k.root);
  spare.visible = false;
  const rearN = V(0, sy + 0.006, NOTCH);
  bands.forEach((b, i) => stretch(b, rearN.clone().add(V(i ? 0.02 : -0.02, -0.002, 0))));
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: () => [[0.08, 'grab'], [0.3, 'spearSlide'], [0.44, 'spearSeat'], [0.54, 'grab'], [0.66, 'bandStretch'], [0.78, 'bandLock'], [0.9, 'reel']],
    bind(find) {
      const spearP = find('spear')!, wishP = find('wish')!, bandsP = [find('bandL')!, find('bandR')!], reelP = find('reel')!, spareP = find('spareSpear')!;
      const sr = rest(spearP).clone(), tips = bandsP.map((b) => rest(b).clone());
      const notch = rest(wishP).clone(), slack = V(0, -0.02, HZ - 0.05);
      let reelSpin = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        let spearOff = 0, spearVis = c.ammo > 0, pull = c.ammo > 0 ? 1 : 0;
        vis(spareP, false);
        if (c.fire < 0.08 && c.ammo <= 0 && c.reload < 0) {
          // the spear leaves down the rail and the bands snap forward to the head
          spearVis = c.fire < 0.03; spearOff = -c.fire * 30;
          pull = 1 - ease(seg(c.fire, 0, 0.035));
          if (c.fire < 0.3) reelSpin += c.dt * 60;
        }
        if (c.reload >= 0) {
          const t = c.reload;
          // butt braced against the chest, muzzle low and swung across for the hands
          const k2 = hold(t, 0, 0.12, 0.86, 1);
          o.p[0] -= 0.06 * k2; o.p[1] += 0.03 * k2; o.p[2] += 0.12 * k2; o.r[0] -= 0.25 * k2; o.r[1] += 0.45 * k2; o.r[2] -= 0.2 * k2;
          pull = 0; spearVis = false;
          if (t < 0.3) {
            setL(o, 'pocket', ease(seg(t, 0.04, 0.16))); o.lPose = t > 0.14 ? 'grab' : 'open';
            if (t > 0.15) { o.held = spareP; vis(spareP, true); }
            if (t > 0.18) { setL(o, V(0, sy, -0.55), ease(seg(t, 0.18, 0.3)), null, 'pocket'); }
          } else if (t < 0.48) {
            // tail through the guide, slid back down the groove to the trigger mechanism
            spearVis = true;
            const u = ease(seg(t, 0.3, 0.44));
            spearOff = -(1 - u) * 0.32;
            setL(o, V(0, sy + 0.004, -0.5 - (1 - u) * 0.32 + u * 0.12), 1); o.lPose = 'grab';
          } else {
            spearVis = true;
            // both bands taken from the head, pulled back and hooked into the notch
            const grab = ease(seg(t, 0.48, 0.56));
            pull = ease(seg(t, 0.58, 0.76));
            const hand = TV.copy(slack).lerp(notch, pull).add(V(0, 0.01, 0)).clone();
            setL(o, hand, t < 0.56 ? grab : 1 - ease(seg(t, 0.8, 0.9)) * 0.999); o.lPose = t < 0.8 ? 'grab' : 'open';
            o.r[2] += bell(t, 0.76, 0.82) * 0.06;
            if (t > 0.86) reelSpin += c.dt * 18;
          }
        }
        if (c.inspect >= 0) inspectSway(o, c.inspect, 1.1);
        spearP.visible = spearVis;
        spearP.position.set(sr.x, sr.y, sr.z + spearOff);
        // wishbone: in the notch when drawn, dangling under the head when slack
        const w = TV.copy(slack).lerp(notch, pull);
        wishP.position.copy(w);
        wishP.rotation.x = (1 - pull) * 1.2;
        for (let i = 0; i < 2; i++) {
          bandsP[i].position.copy(tips[i]);
          const end = w.clone().add(V(i ? 0.02 : -0.02, -0.002, 0));
          stretch(bandsP[i], end, 1 - pull * 0.35);
        }
        reelP.rotation.x = reelSpin;
        if (o.leftAmt === 0) setL(o, null, 0);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.19, zFront: HZ - 0.01, relief: 0.24 },
    grip: V(0, -0.066, 0.13), fore: V(0, -0.05, -0.18), hip: V(0.14, -0.15, -0.38), length: 1.1,
    muzzle: V(0, sy, -0.9), eject: V(0, 0, 0),
    handling: { kick: 0.45, rise: 1.0, roll: 0.25, side: 0.2, spring: 160, damp: 15, flash: 0.0 },
  };
}

// ==================================================================================== LANÇA-TINTA
/**
 * Paint launcher: an anodised paintball marker (milled body, two-piece ported barrel, ball detent),
 * a smoked gravity hopper hung off the left with a hinged lid and the paint pods visible inside, a CO2
 * bottle with regulator and gauge for a stock, rubber grip, vertical foregrip and a riser for the sights.
 */
export function paint(k: K): GunOut {
  finishes(k);
  k.define('anod', 'paint:anod', { color: 0x5a2a8a, metalness: 0.75, roughness: 0.32, wearColor: 0xc0c0c8, wear: 0.35, grime: 0.4, scratches: 0.5, grain: 0.6, scale: 14 });
  k.define('co2', 'paint:co2', { color: 0x1b1b1d, metalness: 0.6, roughness: 0.4, wearColor: 0x8a8a8e, wear: 0.4, grime: 0.4, scratches: 0.5, grain: 0.6, scale: 12 });
  const ys = 0.07, HX = -0.064, HY = 0.074, HZ0 = 0.06, HZ1 = -0.06;
  // ---- body: milled receiver, feed port on the left, the bolt knob behind
  k.add('anod', body([
    { z: 0.115, top: 0.024, bot: -0.03, w: 0.03, n: 3.6 }, { z: 0.1, top: 0.028, bot: -0.034, w: 0.034, n: 3.8 },
    { z: -0.06, top: 0.028, bot: -0.034, w: 0.034, n: 3.8 }, { z: -0.075, top: 0.02, bot: -0.026, w: 0.028, n: 3.4 },
  ], { per: 2, cap: 0.2 }));
  for (const s2 of [-1, 1]) for (let i = 0; i < 4; i++) k.add('co2', box(0.0016, 0.012, 0.022, s2 * 0.0172, 0.006, 0.08 - i * 0.04, 0.001)); // milled pockets
  const bolt = k.part('bolt', V(0, 0.004, 0.12));
  k.add('steel', rod(0.006, 0.112, 0.13, 0.004, 0, 14), bolt);
  k.add('anod', lathe([[0, 0.13], [0.009, 0.13], [0.009, 0.138], [0, 0.14]], 0.004, 0, 14), bolt);
  k.in(k.root);
  // ---- barrel: back piece with a grip ring, front piece with spiral ports
  k.add('anod', lathe([[0.006, -0.075], [0.0135, -0.075], [0.0135, -0.2], [0.0112, -0.205], [0.006, -0.205]], 0, 0, 22));
  for (let i = 0; i < 6; i++) k.add('co2', hollow(0.0142, 0.012, -0.09 - i * 0.012, -0.095 - i * 0.012, 0, 0, 22));
  barrel(k, 'anod', [[0.011, -0.205], [0.011, -0.5]], 0, 0.0088, 0, 22);
  for (let i = 0; i < 12; i++) {
    const a = i * 0.9, z = -0.42 - i * 0.006;
    k.mesh(new THREE.CircleGeometry(0.0024, 8).rotateY(Math.PI / 2).translate(0.0112, 0, 0).rotateZ(a).translate(0, 0, z), darkMat());
  }
  boreDisc(k, 0, 0, -0.46, 0.0086);
  // ---- feed neck and the hopper (smoked shell over the pods), hinged lid
  k.add('co2', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.016, 0.012, 0.0), V(-0.03, 0.022, 0.0), V(-0.048, 0.042, 0.0)]), 10, 0.011, 14, false));
  k.add('co2', hollow(0.013, 0.011, -0.008, 0.008, 0, 0, 16).rotateZ(-0.8).translate(-0.016, 0.012, 0.0));
  const hop = new THREE.MeshStandardMaterial({ color: 0x2a3034, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.5, depthWrite: false });
  k.mesh(body([
    { z: HZ0, top: HY + 0.028, bot: HY - 0.03, w: 0.05, n: 2.6, x: HX }, { z: HZ0 - 0.012, top: HY + 0.034, bot: HY - 0.036, w: 0.06, n: 2.6, x: HX },
    { z: HZ1 + 0.012, top: HY + 0.034, bot: HY - 0.036, w: 0.06, n: 2.6, x: HX }, { z: HZ1, top: HY + 0.028, bot: HY - 0.03, w: 0.05, n: 2.6, x: HX },
  ], { per: 2, cap: 0.3 }), hop);
  k.add('co2', body([{ z: HZ0 + 0.004, top: HY + 0.02, bot: HY - 0.034, w: 0.05, n: 2.6, x: HX }, { z: HZ0 - 0.002, top: HY + 0.022, bot: HY - 0.036, w: 0.054, n: 2.6, x: HX }], { per: 1, cap: 0.2 })); // back cap
  const balls = k.part('balls', V(HX, HY - 0.03, 0));
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = HX + (rnd() - 0.5) * 0.04, y = HY - 0.024 + Math.floor(i / 9) * 0.014 + rnd() * 0.004, z = (rnd() - 0.5) * 0.09;
    k.mesh(new THREE.SphereGeometry(0.0085, 10, 8).translate(x, y, z), paintMat(PAINT_COLORS[i % PAINT_COLORS.length], 0.15), balls);
  }
  k.in(k.root);
  const lid = k.part('lid', V(HX, HY + 0.034, HZ0 - 0.01));
  k.add('co2', body([{ z: HZ0 - 0.006, top: HY + 0.04, bot: HY + 0.032, w: 0.044, n: 2.4, x: HX }, { z: HZ1 + 0.012, top: HY + 0.04, bot: HY + 0.032, w: 0.044, n: 2.4, x: HX }], { per: 1, cap: 0.5 }), lid);
  k.add('co2', box(0.016, 0.006, 0.008, HX, HY + 0.04, HZ1 + 0.008, 0.002), lid);
  k.in(k.root);
  // ---- CO2 bottle stock, regulator, gauge
  k.add('co2', lathe([[0, 0.38], [0.014, 0.378], [0.026, 0.36], [0.027, 0.34], [0.027, 0.16], [0.02, 0.135], [0.009, 0.125], [0, 0.125]], -0.042, 0, 24));
  k.add('blackTape', lathe([[0, 0.39], [0.026, 0.388], [0.029, 0.37], [0.029, 0.355], [0, 0.355]], -0.042, 0, 24));
  k.add('anod', lathe([[0, 0.1], [0.012, 0.1], [0.012, 0.126], [0, 0.126]], -0.042, 0, 18));
  gauge(k, 0.016, -0.024, 0.112, 0.01, 'needle');
  // ---- grip, trigger, guard, foregrip
  k.add('rubber', pistolGrip(0.07, -0.03, 0.09, 0.26, 0.0145, 0.018, 0.003));
  const trigger = k.part('trigger', V(0, -0.034, 0.036));
  k.add('steel', profile([[0.038, -0.034], [0.032, -0.05, 0.004], [0.034, -0.072, 0.004], [0.04, -0.074], [0.044, -0.05, 0.004], [0.046, -0.034]], 0.007, { bevel: 0.001 }), trigger);
  k.in(k.root);
  k.add('anod', profile([[0.012, -0.032], [0.01, -0.07, 0.008], [0.034, -0.084, 0.01], [0.062, -0.076], [0.06, -0.07], [0.036, -0.076, 0.006], [0.016, -0.064, 0.006], [0.018, -0.032]], 0.008, { bevel: 0.001 }));
  k.add('rubber', upright(0.014, 0.075, 0, -0.07, -0.05, 0.12, 16));
  for (let i = 0; i < 3; i++) k.add('rubber', new THREE.TorusGeometry(0.0145, 0.002, 5, 16).rotateX(Math.PI / 2).rotateX(-0.12).translate(0, -0.05 - i * 0.02, -0.05 - i * 0.0024));
  // ---- sights on a riser
  k.add('co2', box(0.016, 0.018, 0.12, 0, 0.034, 0.04, 0.002));
  k.add('steel', box(0.016, ys - 0.007 - 0.043, 0.008, 0, (ys - 0.007 + 0.043) / 2, 0.095, 0.001));
  rearNotch(k, 0.095, ys, ys - 0.008, 'steel', 0.0044, 0.007, 0.005, 0.006);
  k.add('anod', hollow(0.0128, 0.0105, -0.45, -0.462, 0, 0, 22));
  k.add('anod', box(0.006, ys - 0.008 - 0.012, 0.008, 0, (ys - 0.008 + 0.012) / 2, -0.456, 0.001));
  frontPost(k, -0.456, ys, ys - 0.009, 'steel', 0.0026);
  // ---- pod (a tube of paint the loading hand pours)
  const pod = k.part('pod', V(0, 0, 0.3));
  k.mesh(rod(0.014, 0.26, 0.34, 0, 0, 14), hop, pod);
  k.add('co2', rod(0.0152, 0.335, 0.345, 0, 0, 14), pod);
  for (let i = 0; i < 4; i++) k.mesh(new THREE.SphereGeometry(0.0085, 8, 6).translate(0, 0, 0.27 + i * 0.017), paintMat(PAINT_COLORS[(i + 1) % 4], 0.15), pod);
  k.in(k.root);
  pod.visible = false;
  const script: ScrapScript = {
    style: 'long',
    reloadMarks: () => [[0.08, 'lidOpen'], [0.22, 'grab'], [0.4, 'pour'], [0.5, 'pour'], [0.6, 'pour'], [0.7, 'lidClose'], [0.8, 'shake'], [0.88, 'shake']],
    bind(find) {
      const boltP = find('bolt')!, lidP = find('lid')!, ballsP = find('balls')!, podP = find('pod')!, needleP = find('needle')!;
      const br = rest(boltP).clone(), ballR = rest(ballsP).clone();
      const lidGrab = V(HX, HY + 0.046, HZ1 + 0.01), pour = V(HX + 0.01, HY + 0.075, 0.0), foreG = V(0, -0.06, -0.05);
      let jig = 0;
      return (c: ScrapCtx, o: ScrapPose) => {
        let lid = 0, level = Math.max(0.15, Math.min(1, c.ammo / 40));
        vis(podP, false);
        podP.rotation.set(0, 0, 0);
        const kick = c.fire < 0.05 ? bell(c.fire, 0, 0.05) : 0;
        boltP.position.set(br.x, br.y, br.z + kick * 0.01);
        if (c.fire < 0.05) jig = 1;
        jig = Math.max(0, jig - c.dt * 8);
        ballsP.position.copy(ballR).add(TV.set(0, Math.sin(c.time * 90) * 0.0012 * jig, 0));
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, 0.0, 0.04, 0.04, 0.15, 0.32, -0.35);
          lid = hold(t, 0.06, 0.12, 0.66, 0.72);
          if (t < 0.16) { setL(o, lidGrab, hold(t, 0.02, 0.07, 0.12, 0.17), lidP); o.lPose = 'pinch'; }
          else if (t < 0.66) {
            const away = t < 0.3;
            setL(o, away ? 'pocket' : pour, away ? ease(seg(t, 0.16, 0.28)) : ease(seg(t, 0.3, 0.38)), null, away ? null : 'pocket');
            o.lPose = 'grab';
            if (t > 0.26) { o.held = podP; vis(podP, true); podP.rotation.z = -ease(seg(t, 0.36, 0.42)) * 1.9 * (1 - ease(seg(t, 0.6, 0.66))); }
            if (t > 0.4) level = Math.max(level, Math.min(1, (c.empty ? 0.15 : level) + ease(seg(t, 0.4, 0.62)) * 0.85));
            if (t > 0.6) { o.leftAmt = 1 - ease(seg(t, 0.6, 0.66)) * 0.5; }
          } else if (t < 0.76) { setL(o, lidGrab, hold(t, 0.64, 0.68, 0.72, 0.76), lidP); o.lPose = 'pinch'; level = 1; }
          else {
            level = 1;
            o.r[2] += Math.sin(seg(t, 0.78, 0.92) * Math.PI * 4) * 0.08 * bell(t, 0.78, 0.92); // shaken to settle the pods
            jig = Math.max(jig, bell(t, 0.78, 0.92));
          }
        }
        if (c.inspect >= 0) { inspectSway(o, c.inspect, 0.9); lid = Math.max(lid, hold(c.inspect, 0.55, 0.6, 0.72, 0.78) * 0.6); }
        lidP.rotation.x = -lid * 1.6;
        ballsP.scale.set(1, level, 1);
        needleP.rotation.z = 1.2 - (c.ammo > 0 ? 0.85 : 0.5) * 2.2 + (c.fire < 0.05 ? 0.25 : 0) + Math.sin(c.time * 23) * 0.01;
        if (o.leftAmt === 0) setL(o, foreG, 1);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.095, zFront: -0.456, relief: 0.24 },
    grip: V(0, -0.064, 0.082), fore: V(0, -0.06, -0.05), hip: V(0.14, -0.14, -0.4), length: 0.92,
    muzzle: V(0, 0, -0.5), eject: V(0, 0.02, 0.0),
    handling: { kick: 0.14, rise: 0.4, roll: 0.12, side: 0.12, spring: 280, damp: 23, flash: 0.0 },
  };
}

// ==================================================================================== DUPLA DE CANO
/**
 * Sawed-off side-by-side: two barrels hacked short (file marks on the crowns), solid rib with a brass
 * bead, a boxlock action with external hammers bolted on, top lever, splinter forend, the stock cut
 * down to a pistol grip and bound in rope. The barrels drop on their hinge to load; shells sit in the
 * chambers and the extractor lifts them.
 */
export function doublebarrel(k: K): GunOut {
  finishes(k);
  const BX = 0.0118, BR = 0.0112, ys = 0.024, BZ1 = -0.335, HY = -0.016;
  // ---- barrels, rib and bead, crude crowns; all on the hinged 'breech' part with the forend
  const brk = k.part('breech', V(0, HY, 0.004));
  for (const s2 of [-1, 1]) {
    barrel(k, 'blued', [[BR, -0.002], [BR, -0.08], [BR - 0.0012, BZ1]], 0, 0.0092, s2 * BX, 24, brk);
    k.add('bare', hollow(BR - 0.0011, 0.0092, BZ1, BZ1 - 0.002, 0, s2 * BX, 24), brk); // filed crown
    boreDisc(k, s2 * BX, 0, BZ1 + 0.03, 0.009, brk);
  }
  k.add('blued', box(0.008, 0.006, -BZ1 - 0.01, 0, 0.0125, BZ1 / 2, 0.0015), brk); // top rib
  k.add('blued', box(0.006, 0.006, -BZ1 - 0.02, 0, -0.0125, BZ1 / 2, 0.0012), brk); // bottom rib
  k.add('blued', box(0.034, 0.03, 0.06, 0, -0.012, -0.03, 0.003), brk); // lumps under the chambers
  k.add('walnut', body([
    { z: -0.02, top: -0.006, bot: -0.03, w: 0.038, n: 2.4 }, { z: -0.04, top: -0.004, bot: -0.032, w: 0.044, n: 2.4 },
    { z: -0.12, top: -0.004, bot: -0.03, w: 0.042, n: 2.4 }, { z: -0.135, top: -0.006, bot: -0.026, w: 0.036, n: 2.4 },
  ], { per: 2, cap: 0.3 }), brk);
  k.add('blued', box(0.012, 0.004, 0.03, 0, -0.031, -0.1, 0.001), brk); // forend latch
  const shells: THREE.Object3D[] = [];
  for (const s2 of [-1, 1]) {
    const sh = k.part(s2 < 0 ? 'shellL' : 'shellR', V(s2 * BX, 0, 0.0), brk);
    shell(k, 0.0, 0.065, 0.0091, 0, s2 * BX, sh, 'oxblood');
    shells.push(sh);
    k.in(brk);
  }
  k.in(k.root);
  // ---- action: boxlock body, standing breech, hinge pin, hammers, top lever
  k.add('blued', profile([[0.0, 0.016, 0.002], [0.05, 0.017, 0.004], [0.066, 0.01, 0.006], [0.072, -0.016, 0.006], [0.064, -0.036, 0.004], [0.0, -0.038, 0.004], [-0.006, -0.026], [-0.006, 0.0]], 0.047, { bevel: 0.0028 }));
  for (const s2 of [-1, 1]) k.add('casehard', profile([[0.004, 0.012], [0.046, 0.014, 0.004], [0.06, -0.01, 0.006], [0.056, -0.03, 0.004], [0.004, -0.032, 0.003]], 0.0012, { x: s2 * 0.0238, bevel: 0.0004 })); // colour-cased side panels
  k.add('blued', pin(0.0042, 0.05, 0, HY, 0.004, 14));
  for (const s2 of [-1, 1]) screw(k, 'steel', s2, -0.012, 0.03, s2 * 0.023, 0.0022);
  const hammers: THREE.Object3D[] = [];
  for (const s2 of [-1, 1]) {
    const hp = V(s2 * 0.016, 0.004, 0.056);
    const h = k.part(s2 < 0 ? 'hammerL' : 'hammerR', hp);
    k.add('casehard', profile([[0.05, 0.0], [0.046, 0.016, 0.003], [0.042, 0.03, 0.004], [0.05, 0.04, 0.003], [0.058, 0.04], [0.06, 0.034, 0.002], [0.054, 0.028, 0.004], [0.058, 0.01, 0.004], [0.062, 0.0, 0.003]], 0.0066, { x: hp.x, bevel: 0.0009 }), h);
    for (let i = 0; i < 4; i++) k.add('casehard', box(0.007, 0.0008, 0.0016, hp.x, 0.0398, 0.051 + i * 0.002, 0.0001), h);
    k.in(k.root);
    hammers.push(h);
    k.add('steel', pin(0.0026, 0.009, hp.x, hp.y, hp.z, 10));
  }
  const tl = k.part('tlever', V(0, 0.018, 0.05));
  k.add('blued', profile([[0.046, 0.0178], [0.074, 0.019, 0.003], [0.084, 0.0212, 0.002], [0.083, 0.0172], [0.074, 0.0164, 0.002], [0.05, 0.0158]], 0.008, { bevel: 0.0008 }), tl);
  k.in(k.root);
  // ---- trigger(s), guard, the sawn pistol grip bound in rope
  const trigger = k.part('trigger', V(0, -0.034, 0.03));
  for (const z of [0.026, 0.04]) k.add('casehard', profile([[z, -0.034], [z - 0.004, -0.048, 0.003], [z - 0.002, -0.06, 0.003], [z + 0.003, -0.06], [z + 0.004, -0.046, 0.003], [z + 0.004, -0.034]], 0.005, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  k.add('blued', profile([[0.008, -0.034], [0.006, -0.066, 0.008], [0.03, -0.078, 0.01], [0.064, -0.07], [0.062, -0.064], [0.034, -0.07, 0.006], [0.012, -0.06, 0.006], [0.014, -0.034]], 0.009, { bevel: 0.0012 }));
  const dbSpine: [number, number][] = [[0.064, -0.012], [0.078, -0.05], [0.094, -0.09], [0.11, -0.118]];
  const gripG = gripLoft({
    spine: dbSpine,
    front: (s2) => 0.012 + 0.002 * Math.sin(s2 * Math.PI),
    back: (s2) => 0.014 + 0.003 * Math.sin(s2 * Math.PI) + (s2 > 0.8 ? (s2 - 0.8) * 0.03 : 0),
    half: (s2) => 0.0165 + 0.0012 * Math.sin(s2 * Math.PI),
    n: 2.4,
  });
  k.add('walnut', gripG.geo);
  k.add('walnut', box(0.036, 0.022, 0.012, 0, -0.123, 0.114, 0.002).rotateX(0)); // the saw cut, left raw
  gripWraps(k, 'rope', dbSpine, (u) => 0.012 + 0.002 * Math.sin(u * Math.PI), (u) => 0.014 + 0.003 * Math.sin(u * Math.PI) + (u > 0.8 ? (u - 0.8) * 0.03 : 0), (u) => 0.0165 + 0.0012 * Math.sin(u * Math.PI), 11, 0.08, 0.8, 0.062, 0.0026);
  // ---- sights: groove in the rib's rear, brass bead at the muzzle
  rearNotch(k, 0.048, ys, 0.016, 'blued', 0.0036, 0.006, 0.0035, 0.008);
  frontPost(k, BZ1 + 0.008, ys, 0.015, 'brass', 0.0034, 0, brk);
  k.in(k.root);
  // a pair of fresh shells for the loading hand
  const pair = k.part('pair', V(0, 0, 0.3));
  for (const s2 of [-1, 1]) shell(k, 0.33, 0.065, 0.0091, 0, s2 * BX, pair, 'oxblood');
  k.in(k.root);
  pair.visible = false;
  const script: ScrapScript = {
    style: 'shotgun',
    reloadMarks: (empty) => [[0.07, 'leverOpen'], [0.16, 'breechOpen'], [0.24, 'case'], ...(empty ? [[0.27, 'case']] as [number, string][] : []), [0.42, 'grab'], [0.58, 'shellIn'], ...(empty ? [[0.64, 'shellIn']] as [number, string][] : []), [0.76, 'breechClose'], [0.86, 'hammerCock'], ...(empty ? [[0.93, 'hammerCock']] as [number, string][] : [])],
    bind(find) {
      const brkP = find('breech')!, hamL = find('hammerL')!, hamR = find('hammerR')!, tlP = find('tlever')!, pairP = find('pair')!;
      const shL = find('shellL')!, shR = find('shellR')!;
      const shLr = rest(shL).clone(), shRr = rest(shR).clone();
      const chambers = V(0, 0.002, 0.02), lever = V(0.006, 0.024, 0.08), foreG = V(0, -0.036, -0.08), spur = V(0.016, 0.045, 0.106);
      // cocked hammers: 1, down on the pin: 0
      let cockR = 1, cockL = 1;
      let lastAmmo = -1;
      return (c: ScrapCtx, o: ScrapPose) => {
        let open = 0, ext = 0, lev = 0, loadedL = c.ammo >= 1, loadedR = c.ammo >= 2;
        vis(pairP, false);
        if (lastAmmo >= 0 && c.ammo < lastAmmo && c.reload < 0) { if (c.ammo === 1) cockR = 0; else cockL = 0; }
        lastAmmo = c.ammo;
        if (c.reload < 0 && c.ammo >= 2 && c.fire > 1) { cockR = 1; cockL = 1; }
        if (c.reload >= 0) {
          const t = c.reload;
          present(o, t, -0.02, 0.05, 0.04, 0.0, 0.25, 0.3);
          // right thumb works the top lever; the barrels drop under their own weight
          if (t < 0.16) { setR(o, lever, hold(t, 0.02, 0.06, 0.12, 0.17)); o.rPose = 'grab'; lev = hold(t, 0.05, 0.08, 0.14, 0.18); }
          open = ease(seg(t, 0.08, 0.18)) * (1 - ease(seg(t, 0.7, 0.77)));
          o.r[0] -= open * 0.28;
          ext = ease(seg(t, 0.18, 0.22)) * (t < 0.3 ? 1 : 0);
          // spent shells (the fired barrels) leave; the live one stays
          const firedR = c.empty || cockR === 0 || !loadedR, firedL = c.empty;
          loadedR = !(firedR && t > 0.25); loadedL = !(firedL && t > 0.27);
          o.r[0] += bell(t, 0.2, 0.3) * 0.25; // flicked up to throw the cases
          if (t < 0.56 && t > 0.26) {
            const away = t < 0.42;
            setL(o, away ? 'pocket' : chambers, away ? ease(seg(t, 0.26, 0.38)) : ease(seg(t, 0.42, 0.52)), away ? null : brkP, away ? null : 'pocket');
            o.lPose = 'grab';
            if (t > 0.36) { o.held = pairP; vis(pairP, true); }
          } else if (t >= 0.52 && t < 0.7) {
            setL(o, chambers, 1, brkP); o.lPose = 'pinch';
            if (t > 0.58) loadedR = true;
            if (t > 0.64) loadedL = true;
            if (t < 0.58) { o.held = pairP; vis(pairP, true); }
          } else if (t >= 0.7) {
            loadedR = loadedL = true;
            setL(o, foreG, 1, brkP); o.lPose = 'support';
            o.r[0] += bell(t, 0.7, 0.78) * 0.2; // flicked shut
          }
          if (t > 0.82) {
            setR(o, spur, hold(t, 0.82, 0.85, 0.94, 0.98)); o.rPose = 'grab';
            if (t > 0.86) cockR = 1;
            if (t > 0.92) cockL = 1;
          }
        }
        if (c.inspect >= 0) {
          inspectSway(o, c.inspect, 0.9);
          open = Math.max(open, hold(c.inspect, 0.3, 0.38, 0.55, 0.62) * 0.7); // a peek into the chambers
          lev = Math.max(lev, hold(c.inspect, 0.26, 0.3, 0.34, 0.38));
        }
        brkP.rotation.x = -open * 0.62;
        tlP.rotation.y = -lev * 0.6;
        shR.visible = loadedR; shL.visible = loadedL;
        shR.position.set(shRr.x, shRr.y, shRr.z + ext * 0.014);
        shL.position.set(shLr.x, shLr.y, shLr.z + ext * 0.014);
        hamR.rotation.x = (cockR - 1) * 0.72;
        hamL.rotation.x = (cockL - 1) * 0.72;
        if (o.leftAmt === 0) setL(o, foreG, 1, brkP);
      };
    },
  };
  return {
    kind: 'scrap', trigger, script,
    sight: { kind: 'iron', y: ys, zRear: 0.048, zFront: BZ1 + 0.008, relief: 0.3 },
    grip: V(0, -0.052, 0.086), fore: V(0, -0.036, -0.08), hip: V(0.14, -0.13, -0.36), length: 0.48,
    muzzle: V(0, 0, BZ1 - 0.003), eject: V(0, 0.0, 0.01),
    handling: { kick: 1.05, rise: 3.4, roll: 0.8, side: 0.5, spring: 130, damp: 13, flash: 0.28 },
  };
}

// ================================================================================ REVÓLVER DE SUCATA
/**
 * Scrap revolver: a frame cut from plate and welded (beads on every seam), a five-shot cylinder turned
 * from bar stock, a heavy pipe barrel inside a drilled cooling jacket, a loading gate and an ejector rod
 * in a tube along the barrel, a bent-bolt hammer and a grip wound in cloth tape. Double action: the
 * trigger cocks and drops the hammer; the gate loads one round at a time.
 */
export function scraprevolver(k: K): RevolverOut {
  finishes(k);
  k.define('bandage', 'srev:bandage', { color: 0x8a8270, metalness: 0, roughness: 0.95, wearColor: 0x4a4436, wear: 0.6, grime: 0.8, scratches: 0, grain: 1, scale: 50, vein: 0.6 });
  const B = 'rustDark';
  const W = 0.034, cy = -0.0135, R = 0.0222, rp = 0.0136, rc = 0.0063, chambers = 5;
  const zf = -0.016, zm = -0.17, ys = 0.0175, zRear = 0.055;
  const phiG = -0.4;
  // ---- frame: two side plates and a top strap, welded; the window cut through
  k.add(B, profile([
    [zf, 0.0112, 0.002], [0.0, 0.0112], [0.0, -0.036, 0.001], [0.0516, -0.036], [0.0516, 0.0112], [0.06, 0.0112, 0.002], [0.066, 0.006, 0.003],
    [0.066, -0.004, 0.004], [0.062, -0.02, 0.006], [0.054, -0.038, 0.004], [0.044, -0.044, 0.002], [-0.008, -0.044, 0.004], [zf, -0.034, 0.003],
  ], W, { bevel: 0.0012 }));
  cradle(k, B, W, -0.036, cy, R, 0.0002, 0.0416, true);
  for (const s2 of [-1, 1]) { weld(k, V(s2 * W / 2, 0.0112, zf), V(s2 * W / 2, 0.0112, 0.064), 0.0018); weld(k, V(s2 * W / 2, -0.044, -0.008), V(s2 * W / 2, -0.044, 0.044), 0.0018); }
  // recoil shield with the gate notch
  const [gx, gy] = chamberAt(cy, rp, phiG);
  const nr = rc + 0.0008, ylo = gy - nr, yhi = gy + nr;
  const notchPath: P[] = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 - (i / 12) * Math.PI; notchPath.push([gx + Math.cos(a) * nr, gy + Math.sin(a) * nr]); }
  k.add(B, section([[-W / 2, -0.036], [W / 2, -0.036], [W / 2, ylo], ...notchPath, [W / 2, yhi], [W / 2, 0.0088], [-W / 2, 0.0088]], 0.0416, 0.0516, { bevel: 0.0006 }));
  // top strap: a flat bar welded on, the rear sight a hacksaw notch in a bent tab
  k.add(B, box(0.018, 0.0046, zRear - zf, 0, 0.0128, (zRear + zf) / 2, 0.001));
  weld(k, V(-0.009, 0.0106, zf + 0.004), V(-0.009, 0.0106, zRear - 0.004), 0.0014);
  rearNotch(k, zRear, ys, 0.014, B, 0.0036, 0.0055, 0.0034, 0.005);
  for (const [y, z] of [[-0.026, 0.028], [-0.002, 0.058], [cy, -0.008]]) { hexNut(k, 'galv', W / 2 + 0.0015, y, z, 0.0034, 0.003, 'x'); hexNut(k, 'galv', -W / 2 - 0.0015, y, z, 0.0034, 0.003, 'x'); }
  // ---- barrel: thick pipe, drilled jacket, welded front post
  k.add('rust', lt([[0.0058, zf], [0.0102, zf], [0.0102, zm], [0.0058, zm], [0.0058, zf]], 0, 0, 24));
  boreDisc(k, 0, 0, zm + 0.016, 0.0058);
  k.add('galv', hollow(0.0148, 0.0132, zf - 0.004, zm + 0.008, 0, 0, 26));
  k.add('galv', lathe([[0.0102, zf - 0.004], [0.0155, zf - 0.004], [0.0155, zf - 0.012], [0.0102, zf - 0.012]], 0, 0, 24));
  k.add('galv', lathe([[0.0102, zm + 0.008], [0.0155, zm + 0.008], [0.0155, zm + 0.016], [0.0102, zm + 0.016]], 0, 0, 24));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
    const a = -0.9 + r * 0.6 + Math.PI / 2 + (r < 2 ? 0 : Math.PI);
    k.mesh(new THREE.CircleGeometry(0.0028, 10).rotateY(Math.PI / 2).translate(0.0149, 0, 0).rotateZ(a - Math.PI / 2 + (r % 2) * 0.3).translate(0, 0, -0.035 - i * 0.02), darkMat());
  }
  k.add(B, box(0.006, ys - 0.0148 + 0.0005, 0.008, 0, (ys + 0.0148) / 2, zm + 0.02, 0.0008));
  frontPost(k, zm + 0.02, ys, 0.0148, B, 0.003);
  // ejector tube alongside the barrel (right, low) and its rod
  const hx = gx, hy = gy, hz0 = zf - 0.002, hz1 = zf - 0.1;
  k.add('galv', lt([[0.0026, hz0], [0.0044, hz0], [0.0044, hz1], [0.0026, hz1], [0.0026, hz0]], hy, hx, 14));
  weld(k, V(hx - 0.004, hy + 0.003, hz0 - 0.01), V(hx - 0.004, hy + 0.003, hz1 + 0.01), 0.0016);
  const ejRod = k.part('ejRod', { x: hx, y: hy, z: hz1 });
  k.add('steel', rod(0.0021, hz1 + 0.004, hz0 - 0.004, hy, hx, 10), ejRod);
  hexNut(k, 'galv', hx, hy, hz1 - 0.002, 0.0038, 0.004, 'z');
  k.in(k.root);
  // ---- cylinder: five chambers, turned plain with a bolt band, rounds
  const cylSpec: CylSpec = { cy, R, z0: 0.001, z1: 0.0406, chambers, rp, rc, fin: 'galv', notch: { z0: 0.03, z1: 0.0352, depth: 0.0012 } };
  const cyl = k.part('cylinder', { x: 0, y: cy, z: 0.021 });
  cylinderBody(k, cylSpec, cyl);
  k.add('galv', rod(0.0052, 0.0406, 0.0414, cy, 0, 16), cyl);
  const rounds = cartridges(k, cylSpec, cyl, { rim: 0.0072, rimT: 0.0012, caseZ0: 0.0095, noseZ: 0.0034, nose: 'flat', bullet: 'lead' });
  for (let i = 0; i < chambers; i++) { const [x, y] = chamberAt(cy, rp, Math.PI / 2 + (i / chambers) * Math.PI * 2); boreDisc(k, x, y, 0.016, rc * 0.95, cyl); }
  k.in(k.root);
  // ---- loading gate (a bent tab on a pin)
  const gate = k.part('gate', { x: W / 2 - 0.001, y: ylo + 0.0004, z: 0.0466 });
  const gatePath: P[] = [[W / 2 - 0.0002, ylo + 0.0003]];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 - (i / 12) * Math.PI; gatePath.push([gx + Math.cos(a) * (nr - 0.0003), gy + Math.sin(a) * (nr - 0.0003)]); }
  gatePath.push([W / 2 - 0.0002, yhi - 0.0003]);
  k.add('galv', section(gatePath, 0.0418, 0.0514, { bevel: 0.0004 }), gate);
  k.in(k.root);
  // ---- hammer: a bent bolt with its head ground into a spur (modelled down, double action)
  const hp = { y: -0.006, z: 0.058 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  k.add('steel', profile([[0.052, -0.006], [0.052, 0.004], [0.056, 0.008, 0.002], [0.064, 0.011, 0.003], [0.072, 0.012], [0.074, 0.009, 0.002], [0.066, 0.004, 0.003], [0.064, -0.006, 0.004]], 0.0076, { bevel: 0.001 }), hammer);
  hexNut(k, 'galv', 0, 0.0098, 0.0715, 0.0034, 0.0075, 'x');
  k.in(k.root);
  k.add('galv', pin(0.0019, W + 0.002, 0, hp.y, hp.z, 10));
  const trigger = k.part('trigger', { x: 0, y: -0.04, z: 0.018 });
  k.add('galv', profile([[0.015, -0.04], [0.013, -0.05, 0.003], [0.016, -0.062, 0.004], [0.021, -0.065], [0.022, -0.054, 0.004], [0.021, -0.04]], 0.006, { bevel: 0.0008 }), trigger);
  k.in(k.root);
  k.add('galv', pin(0.0016, W + 0.001, 0, -0.04, 0.018, 10));
  // guard: a bent strap welded on
  k.add('galv', profile([[0.004, -0.0434], [0.002, -0.05, 0.004], [0.006, -0.068, 0.01], [0.024, -0.074, 0.01], [0.042, -0.068, 0.008], [0.048, -0.05, 0.005], [0.046, -0.0434]], 0.008, {
    holes: [[[0.0066, -0.0446], [0.0046, -0.05, 0.003], [0.0084, -0.0646, 0.008], [0.024, -0.0696, 0.008], [0.039, -0.065, 0.007], [0.0436, -0.05, 0.004], [0.0416, -0.0446]]], bevel: 0.001,
  }));
  // ---- grip: a hardwood core wound in cloth tape, turn over turn
  const spine: [number, number][] = [[0.052, -0.034], [0.058, -0.064], [0.066, -0.092], [0.074, -0.114]];
  const G = gripLoft({ spine, front: (s2) => 0.0118 + 0.0012 * Math.sin(s2 * Math.PI), back: (s2) => 0.013 + 0.002 * Math.sin(s2 * Math.PI), half: (s2) => 0.0145 + 0.0008 * Math.sin(s2 * Math.PI), n: 2.3 });
  k.add('bandage', G.geo);
  // proud turns of the tape over the core
  gripWraps(k, 'bandage', spine, (u) => 0.0118 + 0.0012 * Math.sin(u * Math.PI), (u) => 0.013 + 0.002 * Math.sin(u * Math.PI), (u) => 0.0145 + 0.0008 * Math.sin(u * Math.PI), 7, 0.06, 0.94, 0.075);
  k.add('galv', box(0.03, 0.006, 0.03, 0, -0.118, 0.076, 0.002).rotateX(0)); // butt plate (a washer)
  return {
    kind: 'revolver', trigger, hammer, cylinder: cyl,
    sight: { kind: 'iron', y: ys, zRear, zFront: zm + 0.02, relief: 0.26 },
    grip: V(0, -0.058, 0.06), fore: V(-0.02, -0.07, 0.03), hip: V(0.12, -0.09, -0.42), length: 0.28,
    muzzle: V(0, 0, zm - 0.002), eject: V(gx + 0.01, gy, 0.056),
    revolver: {
      action: 'gate', load: 'single', draw: 'present', singleAction: false, chambers, gate, latch: null, breakTop: null,
      crane: null, ejector: null, ejectorTravel: 0, ejRod, rounds, clip: null,
      craneOpen: 1.3, gateChamber: phiG, hammerCock: 0.7, caliber: 0.0124,
      points: { cylRear: { part: '', p: V(gx + 0.004, gy, 0.052) }, gap: { part: '', p: V(0, 0.002, 0.0006) } },
    },
    handling: { kick: 0.9, rise: 3.8, roll: 0.6, side: 0.38, spring: 150, damp: 14, flash: 0.15 },
  };
}
