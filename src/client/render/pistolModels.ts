import * as THREE from 'three';
import { GunBuilder, ngon, pin, profile, section, type P } from './gunKit';
import { boreDisc, gripLoft, inlay, lt, screw } from './revolverModels';
import type { HandlingTweak, PistolRig, SightInfo } from './weaponModels';

/**
 * The survivors' pistol line: three self-loading pistols, each its own build (not a recolour).
 *  - Marshal .45T: full-size tactical .45 with an external skeleton hammer, flat-dark-earth polymer
 *    frame, optic cover plate, front and rear cocking serrations, threaded barrel with a knurled
 *    thread protector, accessory rail and ambidextrous decocker levers.
 *  - Wraith 9 SD: suppressed 9 mm with the rounded-crown slide, the squared trigger guard with a
 *    finger hook, grooved dust cover, rounded spur hammer, suppressor-height sights and a long
 *    can on the threaded barrel; darkened, moderately worn.
 *  - Lancet 9A: compact all-steel select-fire machine pistol whose slide rides inside the frame
 *    rails, with a ported compensator, extended magazine, a spare magazine clamped under the dust
 *    cover as a foregrip, rubber grip panels and exposed fire controls; dark and worn hard.
 *
 * Modelling (weapon space, metres; -Z = muzzle, +Y = up, +X = right, bore on y = 0):
 *  - slides are front cross-sections (crowned / chamfered, stepped where they ride in the frame)
 *    extruded along the bore in segments: the ejection port is a real opening onto the barrel hood,
 *    cocking serrations are cut as alternating full and inset slices, the nose tapers;
 *  - barrels are lathed with a real bore; thread protectors, compensators and the suppressor collar
 *    are knurled / ported cross-sections with the bore cut through them;
 *  - frames are bevelled side profiles (dust cover, trigger guard with its opening cut out,
 *    beavertail); grips are lofted through ergonomic sections along the raked grip axis;
 *  - magazines are detachable bodies with feed lips, witness holes, a visible round on top and
 *    the base pad, built on the grip axis so they drop out along it.
 * Moving parts: slide (recoils along +Z), trigger, hammer, magazine.
 */

type K = GunBuilder;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface PistolOut {
  kind: 'pistol';
  sight: SightInfo;
  grip: THREE.Vector3; fore: THREE.Vector3; hip: THREE.Vector3; length: number;
  muzzle: THREE.Vector3; eject: THREE.Vector3; magDrop: THREE.Vector3; chargeKnob: THREE.Vector3;
  slide: THREE.Object3D; trigger: THREE.Object3D; hammer: THREE.Object3D; mag: THREE.Object3D;
  pistol: PistolRig;
  handling: HandlingTweak;
}

// ------------------------------------------------------------------------------- slides
interface SlideSpec {
  hw: number; yb: number; yt: number; // half width, bottom, top
  c: number; r: number; // top edge chamfer (0 = rounded crown of radius r)
  lower?: { hw: number; y: number }; // narrower lower part riding inside the frame rails
}
const STEP = 0.0009;
/** Front cross-section ([x, y], counter-clockwise from bottom left); `inset` cuts the sides in. */
function outline(s: SlideSpec, inset = 0): P[] {
  const hw = s.hw - inset, c = s.c;
  const top: P[] = c > 0
    ? [[hw, s.yt - c, s.r], [hw - c, s.yt, s.r], [-(hw - c), s.yt, s.r], [-hw, s.yt - c, s.r]]
    : [[hw, s.yt, s.r], [-hw, s.yt, s.r]];
  if (!s.lower) return [[-hw, s.yb, 0.0006], [hw, s.yb, 0.0006], ...top];
  const lw = s.lower.hw, ly = s.lower.y;
  return [[-lw, s.yb, 0.0005], [lw, s.yb, 0.0005], [lw, ly], [hw, ly + STEP], ...top, [-hw, ly + STEP], [-lw, ly]];
}
/** Section through the ejection port: the right wall stops at `yP`, the top is open from `xTop`. */
function portOutline(s: SlideSpec, yP: number, t: number, xTop: number): P[] {
  const hw = s.hw, c = s.c, inner = hw - t;
  const floor = s.lower ? s.lower.y + 0.0025 : s.yb + t;
  const leftTop: P[] = c > 0 ? [[-(hw - c), s.yt, s.r], [-hw, s.yt - c, s.r]] : [[-hw, s.yt, s.r]];
  const bottom: P[] = s.lower ? [[-s.lower.hw, s.yb, 0.0005], [s.lower.hw, s.yb, 0.0005], [s.lower.hw, s.lower.y], [hw, s.lower.y + STEP]] : [[-hw, s.yb, 0.0006], [hw, s.yb, 0.0006]];
  const tail: P[] = s.lower ? [[-hw, s.lower.y + STEP], [-s.lower.hw, s.lower.y]] : [];
  return [...bottom, [hw, yP], [inner, yP], [inner, floor], [-inner, floor], [-inner, s.yt - t], [xTop, s.yt - t], [xTop, s.yt], ...leftTop, ...tail];
}
/** Slide segment between z0 (rear) and z1 (front); neighbours overlap by 2 bevels so no seam shows. */
function slab(k: K, fin: string, o: P[], z0: number, z1: number, into: THREE.Object3D, bevel = 0.0005, holes?: P[][]) {
  k.add(fin, section(o, z0 + bevel, z1 - bevel, { bevel, curve: 3, holes }), into);
}
/** Cocking serrations from `z0` towards the muzzle: `n` grooves cut `depth` into both sides. */
function serrate(k: K, fin: string, s: SlideSpec, z0: number, n: number, ridge: number, groove: number, depth: number, into: THREE.Object3D) {
  let z = z0;
  const full = outline(s), cut = outline(s, depth);
  for (let i = 0; i < n; i++) {
    k.add(fin, section(full, z, z - ridge, { bevel: 0.0003, curve: 2 }), into);
    z -= ridge;
    k.add(fin, section(cut, z + 0.0002, z - groove - 0.0002, { bevel: 0, curve: 2 }), into);
    z -= groove;
  }
  k.add(fin, section(full, z, z - ridge, { bevel: 0.0003, curve: 2 }), into);
  return z - ridge;
}
/** Knurled ring outline (front view) of `n` teeth. */
function knurl(r: number, n: number, depth: number): P[] {
  return Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r - depth : r; return [Math.cos(a) * rr, Math.sin(a) * rr] as P; });
}

// ------------------------------------------------------------------------------- sights
/** Rear sight block: ear tops on the sight line, U notch, two dots facing the eye; dovetail foot. */
function rearSight(k: K, fin: string, z: number, depth: number, ys: number, base: number, half: number, notch: number, notchD: number, dot: number | null, into: THREE.Object3D) {
  const n2 = notch / 2;
  k.add(fin, section([[-half, base], [half, base], [half, ys - 0.0012, 0.0012], [half - 0.0012, ys], [n2, ys], [n2, ys - notchD, 0.0006], [-n2, ys - notchD, 0.0006], [-n2, ys], [-(half - 0.0012), ys], [-half, ys - 0.0012, 0.0012]], z + depth / 2, z - depth / 2, { bevel: 0.0004, curve: 3 }), into);
  k.add(fin, section([[-half - 0.0012, base - 0.0022], [half + 0.0012, base - 0.0022], [half, base + 0.0002], [-half, base + 0.0002]], z + depth / 2 - 0.0005, z - depth / 2 + 0.0005, { bevel: 0.0003 }), into);
  if (dot !== null) for (const sx of [-1, 1]) k.mesh(new THREE.CircleGeometry(0.0010, 12).translate(sx * (n2 + (half - n2) / 2), ys - notchD * 0.55, z + depth / 2 + 0.0002), dotMat(dot), into);
}
/** Front post: its top on the sight line, with a glowing insert facing the eye. */
function frontSight(k: K, fin: string, z: number, depth: number, ys: number, base: number, w: number, dot: number | null, into: THREE.Object3D) {
  k.add(fin, profile([[z + depth / 2, base], [z + depth / 2, ys, 0.0004], [z - depth / 2 + 0.0015, ys, 0.0006], [z - depth / 2, base + 0.0016, 0.001], [z - depth / 2, base]], w, { bevel: 0.0004, curve: 3 }), into);
  k.add(fin, section([[-w / 2 - 0.0012, base - 0.0022], [w / 2 + 0.0012, base - 0.0022], [w / 2 + 0.0002, base + 0.0002], [-w / 2 - 0.0002, base + 0.0002]], z + depth / 2, z - depth / 2, { bevel: 0.0003 }), into);
  if (dot !== null) k.mesh(new THREE.CircleGeometry(0.0009, 12).translate(0, ys - 0.0022, z + depth / 2 + 0.0002), dotMat(dot), into);
}
const dotMats = new Map<number, THREE.MeshBasicMaterial>();
function dotMat(c: number) {
  let m = dotMats.get(c);
  if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), toneMapped: false }); dotMats.set(c, m); }
  return m;
}
const darkMat = new THREE.MeshBasicMaterial({ color: 0x040404, side: THREE.DoubleSide });

// ----------------------------------------------------------------------------- magazines
interface MagSpec {
  top: [number, number]; // [z, y] of the front top of the body, weapon space
  rake: number; // grip angle (rad, bottom towards +Z)
  len: number; h: number; w: number;
  fin: string; plate: { fin: string; h: number; over: number; extra?: number; w?: number };
  holes: number; cal: number; // witness holes on the back, case radius
}
/** Detachable box magazine on the grip axis: body with feed lips, witness holes, rounds, base pad. */
function magazine(k: K, m: MagSpec, into: THREE.Object3D) {
  const T = (g: THREE.BufferGeometry) => g.rotateX(-m.rake).translate(0, m.top[1], m.top[0]);
  const L = m.len, H = m.h;
  const holes = Array.from({ length: m.holes }, (_, i) => ngon(L - 0.0044, -0.012 - i * ((H - 0.024) / Math.max(1, m.holes - 1)), 0.0013, 10));
  // tube with feed lips stepping down at the front (rounds rise to the rear lips)
  k.add(m.fin, T(profile([[0.0006, -0.0034, 0.0012], [L * 0.38, -0.0008, 0.0014], [L, -0.0008, 0.0012], [L, -H], [0, -H], [0, -0.006]], m.w, { bevel: 0.0005, holes })), into);
  // the stack of rounds seen through the witness holes
  k.add('brass', T(profile([[0.002, -0.004], [L - 0.0022, -0.004], [L - 0.0022, -H + 0.003], [0.002, -H + 0.003]], m.w - 0.0026, { bevel: 0.0003 })), into);
  // top round: brass case and a copper-jacketed nose, sitting in the lips
  const cy = m.cal * 0.62, z0 = L * 0.3;
  k.add('brass', T(lt([[0, z0], [m.cal, z0], [m.cal, L - 0.0012], [m.cal * 0.9, L - 0.0006], [0, L - 0.0006]], cy, 0, 14)), into);
  k.add('copper', T(lt([[0, z0 + 0.0004], [m.cal * 0.92, z0 + 0.0004], [m.cal * 0.9, z0 - 0.004], [m.cal * 0.62, z0 - 0.0075], [m.cal * 0.25, z0 - 0.0088], [0, z0 - 0.009]], cy, 0, 14)), into);
  // base pad
  const o = m.plate.over, ph = m.plate.h, ex = m.plate.extra ?? 0;
  k.add(m.plate.fin, T(profile([[-o, -H + 0.0012], [L + o + 0.0015, -H + 0.0012], [L + o + 0.0025 + ex * 0.3, -H - ph * 0.55, 0.0015], [L + o + 0.0012, -H - ph, 0.0018], [-o - ex, -H - ph, 0.0018], [-o - ex * 0.6, -H - ph * 0.4, 0.002]], m.plate.w ?? m.w + 0.0034, { bevel: 0.0011, curve: 3 })), into);
}

/** Centre line of a magazine (and so of the grip around it): [z, y] at depth `d` below its top. */
function magAxis(top: [number, number], len: number, rake: number, d: number): [number, number] {
  return [top[0] + (len / 2) * Math.cos(rake) + d * Math.sin(rake), top[1] + (len / 2) * Math.sin(rake) - d * Math.cos(rake)];
}
/** Grip lofted coaxially with the magazine well, from `d0` to `d1` down the axis, flat at the well. */
function gripOnAxis(top: [number, number], len: number, rake: number, d0: number, d1: number, front: (s: number) => number, back: (s: number) => number, half: (s: number) => number, n: number) {
  const spine = [0, 0.25, 0.5, 0.75, 1].map((s) => magAxis(top, len, rake, d0 + (d1 - d0) * s));
  return gripLoft({ spine, front, back, half, n, rings: 28, cap: 0.14 });
}

// --------------------------------------------------------------------------- frame bits
/** Picatinny rail hanging under the dust cover: base strip plus recoil-groove separated crossbars. */
function underRail(k: K, fin: string, z0: number, z1: number, yTop: number, hw: number) {
  k.add(fin, section([[-hw, yTop + 0.0012], [hw, yTop + 0.0012], [hw, yTop - 0.0022], [-hw, yTop - 0.0022]], z0, z1, { bevel: 0.0004 }));
  const bar: P[] = [[-hw, yTop - 0.0018], [hw, yTop - 0.0018], [hw + 0.0015, yTop - 0.0034], [hw, yTop - 0.0052, 0.0004], [-hw, yTop - 0.0052, 0.0004], [-hw - 0.0015, yTop - 0.0034]];
  for (let z = z0 - 0.0010; z - 0.0032 > z1; z -= 0.0052) k.add(fin, section(bar, z, z - 0.0032, { bevel: 0.0004, curve: 2 }));
}
/** Lever pressed flat against a frame side (`s` = side). */
function lever(k: K, fin: string, pts: P[], s: number, xFace: number, t = 0.0022) {
  k.add(fin, profile(pts, t, { x: s * (xFace + t / 2 - 0.0003), bevel: Math.min(0.0007, t * 0.3), curve: 3 }));
}
/** Hammer authored upright about its pivot, then cocked back by `cock` (rad). */
function hammerGeo(pts: P[], w: number, pivot: { y: number; z: number }, cock: number, holes: P[][] = []) {
  return profile(pts, w, { bevel: 0.0009, holes, curve: 4 }).translate(0, -pivot.y, -pivot.z).rotateX(cock).translate(0, pivot.y, pivot.z);
}

// =========================================================================== Marshal .45T
export function marshal(k: K): PistolOut {
  k.define('mSlide', 'marshal:slide', { color: 0x1c1d20, metalness: 0.82, roughness: 0.44, wearColor: 0x9a9ea4, wear: 0.85, grime: 0.45, scratches: 0.5, grain: 0.5, scale: 11 });
  k.define('mFrame', 'marshal:frame', { color: 0x76664a, metalness: 0.05, roughness: 0.64, wearColor: 0xa8977a, wear: 0.6, grime: 0.6, scratches: 0.3, grain: 1, scale: 20 });
  k.define('mGrip', 'marshal:grip', { color: 0x6f5f44, metalness: 0.04, roughness: 0.76, wearColor: 0x9e8e70, wear: 0.4, grime: 0.7, scratches: 0.2, grain: 1, scale: 22, checker: 0.8, pitch: 0.75 });
  k.define('mBarrel', 'marshal:barrel', { color: 0x585b60, metalness: 1, roughness: 0.34, wearColor: 0xb5b9bf, wear: 0.4, grime: 0.5, scratches: 0.6, grain: 0.7, scale: 14 });
  const S: SlideSpec = { hw: 0.0135, yb: -0.0100, yt: 0.0180, c: 0.0026, r: 0.0008 };
  const zr = 0.040, zf = -0.160, ys = S.yt + 0.0115;
  const p1 = zr - 0.050, p0 = zr - 0.094; // ejection port (rear, front)
  const FW = 0.0245; // frame width
  // ---- slide
  const slide = k.part('slide');
  const full = outline(S);
  slab(k, 'mSlide', full, zr - 0.0009, zr - 0.005, slide, 0.0009);
  let z = serrate(k, 'mSlide', S, zr - 0.005 + 0.0003, 9, 0.0016, 0.0014, 0.0009, slide);
  slab(k, 'mSlide', full, z + 0.0004, p1 - 0.0004, slide, 0.0004);
  slab(k, 'mSlide', portOutline(S, 0.0035, 0.0022, -0.0045), p1 + 0.0004, p0 - 0.0004, slide, 0.0004);
  slab(k, 'mSlide', full, p0 + 0.0004, zf + 0.046, slide, 0.0004);
  z = serrate(k, 'mSlide', S, zf + 0.046 + 0.0003, 6, 0.0018, 0.0016, 0.0009, slide);
  const bh = [ngon(0, 0, 0.0076, 24)];
  slab(k, 'mSlide', full, z + 0.0004, zf + 0.0045, slide, 0.0004, bh);
  slab(k, 'mSlide', outline({ ...S, hw: S.hw - 0.0007, yb: S.yb + 0.0026, c: S.c + 0.0008 }), zf + 0.0053, zf, slide, 0.0009, bh); // tapered nose
  // optic cover plate with its screws, extractor, firing-pin port on the rear face
  k.add('mSlide', section([[-0.0098, S.yt - 0.0006], [0.0098, S.yt - 0.0006], [0.0098, S.yt + 0.0022, 0.0012], [-0.0098, S.yt + 0.0022, 0.0012]], zr - 0.013, zr - 0.046, { bevel: 0.0006, curve: 3 }), slide);
  for (const pz of [zr - 0.018, zr - 0.041]) k.add('mBarrel', lt([[0, 0], [0.0017, 0], [0.0017, 0.0006], [0.0011, 0.0011], [0, 0.0012]], 0, 0, 12).rotateX(-Math.PI / 2).translate(0, S.yt + 0.0021, pz), slide);
  k.add('mBarrel', profile([[p1 + 0.016, 0.0070], [p1 - 0.001, 0.0070], [p1 - 0.001, 0.0105, 0.001], [p1 + 0.016, 0.0105]], 0.0012, { x: S.hw + 0.0003, bevel: 0.0003 }), slide);
  k.mesh(new THREE.CircleGeometry(0.0018, 12).translate(0, 0.0030, zr + 0.0002), darkMat, slide);
  rearSight(k, 'mSlide', zr - 0.0075, 0.0085, ys, S.yt - 0.0006, 0.0088, 0.0037, 0.0036, 0x8dff8a, slide);
  frontSight(k, 'mSlide', zf + 0.013, 0.0062, ys, S.yt - 0.0006, 0.0032, 0x8dff8a, slide);
  k.in(k.root);
  // ---- barrel: hood in the port, threaded muzzle under a knurled protector, real bore
  k.add('mBarrel', section([[-0.0105, 0.0030], [0.0105, 0.0030], [0.0105, S.yt - 0.0026, 0.0008], [-0.0105, S.yt - 0.0026, 0.0008]], zr - 0.012, p0 - 0.002, { bevel: 0.0005 }));
  k.add('mBarrel', lt([[0.0057, p0 - 0.002], [0.0072, p0 - 0.002], [0.0072, zf + 0.001], [0.0068, zf - 0.0015], [0.0057, zf - 0.0015], [0.0057, p0 - 0.002]], 0, 0, 24));
  k.add('mBarrel', section(knurl(0.0088, 30, 0.00045), zf - 0.0015, zf - 0.0175, { holes: [ngon(0, 0, 0.0061, 20)], bevel: 0.0005, curve: 1 }));
  k.add('mBarrel', lt([[0.0061, zf - 0.0174], [0.0086, zf - 0.0174], [0.0080, zf - 0.0186], [0.0061, zf - 0.0186], [0.0061, zf - 0.0174]], 0, 0, 24));
  boreDisc(k, 0, 0, zf + 0.004, 0.0058);
  // ---- frame: receiver with beavertail, dust cover, rail, trigger guard
  k.add('mFrame', profile([
    [zf + 0.020, -0.0080, 0.002], [zr + 0.003, -0.0080], [zr + 0.011, -0.0104, 0.003], [zr + 0.019, -0.0160, 0.004], [zr + 0.013, -0.0215, 0.005],
    [zr - 0.002, -0.0290], [0.004, -0.0290], [-0.002, -0.0245], [zf + 0.028, -0.0245, 0.002], [zf + 0.020, -0.0205, 0.003],
  ], FW, { bevel: 0.0016, curve: 4 }));
  underRail(k, 'mFrame', zf + 0.072, zf + 0.030, -0.0245, 0.0098);
  k.add('mFrame', profile([[0.004, -0.0200], [0.004, -0.0540, 0.004], [-0.006, -0.0590, 0.006], [-0.060, -0.0590, 0.006], [-0.069, -0.0545, 0.004], [-0.072, -0.0440, 0.002], [-0.069, -0.0380, 0.002], [-0.066, -0.0200]], 0.0105, {
    holes: [[[-0.001, -0.0262], [-0.001, -0.0500, 0.004], [-0.008, -0.0545, 0.004], [-0.057, -0.0545, 0.005], [-0.0635, -0.0500, 0.004], [-0.0655, -0.0400, 0.003], [-0.0625, -0.0262, 0.003]]], bevel: 0.0014, curve: 4,
  }));
  for (let i = 0; i < 5; i++) k.add('mFrame', section([[-0.0040, 0], [0.0040, 0], [0.0040, 0.0007], [-0.0040, 0.0007]], 0, -0.0012, { bevel: 0.0002 }).rotateX(-1.2).translate(0, -0.0545 + i * 0.0021, -0.0705 + i * 0.0007)); // finger-rest serrations
  // ---- grip: palm swell, deep backstrap, flared mag well; stippled panels
  const rake = 0.314, mTop: [number, number] = [0.0045, -0.0110], mLen = 0.0340, gEnd = 0.1120;
  const mHalf = (s: number) => 0.0146 + 0.0013 * Math.sin(s * Math.PI) + (s > 0.9 ? (s - 0.9) * 0.008 : 0);
  const G = gripOnAxis(mTop, mLen, rake, 0.016, gEnd,
    (s) => 0.0198 + 0.0012 * Math.sin(s * Math.PI) + (s > 0.9 ? (s - 0.9) * 0.012 : 0),
    (s) => 0.0205 + 0.0032 * Math.sin(Math.min(1, s * 1.2) * Math.PI) + (s > 0.9 ? (s - 0.9) * 0.01 : 0),
    mHalf, 2.7);
  k.add('mGrip', G.geo);
  // ---- controls: ambidextrous decockers, slide stop, mag release, takedown lever, pins
  for (const s of [-1, 1]) {
    lever(k, 'mSlide', [[0.0240, -0.0094], [0.0395, -0.0094, 0.002], [0.0440, -0.0118, 0.002], [0.0410, -0.0150, 0.002], [0.0300, -0.0138], [0.0240, -0.0128, 0.002]], s, FW / 2);
    k.add('mBarrel', pin(0.0022, 0.0012, s * (FW / 2 + 0.0018), -0.0112, 0.0285, 12));
  }
  lever(k, 'mSlide', [[-0.0470, -0.0086], [-0.0215, -0.0086, 0.002], [-0.0175, -0.0110, 0.002], [-0.0205, -0.0142, 0.002], [-0.0280, -0.0132], [-0.0470, -0.0118, 0.002]], -1, FW / 2);
  k.add('mBarrel', pin(0.0020, FW + 0.0012, 0, -0.0150, -0.0430, 12));
  lever(k, 'mSlide', [[-0.0640, -0.0110], [-0.0560, -0.0110, 0.001], [-0.0560, -0.0160, 0.001], [-0.0640, -0.0160]], 1, FW / 2, 0.0016);
  k.add('mSlide', lt([[0, 0], [0.0036, 0], [0.0036, 0.0018], [0.0030, 0.0024], [0, 0.0024]], 0, 0, 16).rotateY(-Math.PI / 2).translate(-0.0146, -0.0320, 0.0090));
  for (const [py, pz] of [[-0.0160, -0.0100], [-0.0200, 0.0300], [-0.0120, 0.0090]] as const) k.add('mBarrel', pin(0.0015, FW + 0.0008, 0, py, pz, 10));
  // ---- hammer (skeletonised ring), trigger
  const hp = { y: -0.0092, z: 0.0442 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  k.add('mSlide', hammerGeo([[0.0402, -0.0130], [0.0402, 0.0030, 0.001], [0.0408, 0.0118, 0.002], [0.0445, 0.0152, 0.004], [0.0490, 0.0136, 0.003], [0.0494, 0.0050, 0.002], [0.0476, -0.0030], [0.0484, -0.0130, 0.002]], 0.0082, hp, 0.62, [ngon(0.0446, 0.0092, 0.0017, 14)]), hammer);
  k.in(k.root);
  const trigger = k.part('trigger', { x: 0, y: -0.0255, z: -0.0290 });
  k.add('mSlide', profile([[-0.0275, -0.0255], [-0.0325, -0.0330, 0.003], [-0.0355, -0.0430, 0.005], [-0.0330, -0.0490, 0.002], [-0.0290, -0.0485], [-0.0272, -0.0400, 0.004], [-0.0250, -0.0300]], 0.0058, { bevel: 0.0008, curve: 4 }), trigger);
  k.add('mSlide', profile([[-0.0322, -0.0360], [-0.0300, -0.0360], [-0.0300, -0.0440], [-0.0322, -0.0440]], 0.0018, { bevel: 0.0003 }).translate(0, 0, 0), trigger); // safety blade
  k.in(k.root);
  // ---- magazine: .45 double stack, polymer pad
  const mag = k.part('mag', { x: 0, y: mTop[1], z: mTop[0] });
  magazine(k, { top: mTop, rake, len: mLen, h: gEnd + 0.0016, w: 0.0225, fin: 'blued', plate: { fin: 'polymer', h: 0.0068, over: 0.0030, w: 2 * mHalf(1) - 0.0004 }, holes: 5, cal: 0.0060 }, mag);
  k.in(k.root);
  return {
    kind: 'pistol', slide, trigger, hammer, mag,
    sight: { kind: 'iron', y: ys, zRear: zr - 0.0075, zFront: zf + 0.013, relief: 0.25 },
    grip: V(0, -0.054, 0.034), fore: V(-0.02, -0.07, 0.004), hip: V(0.12, -0.09, -0.4), length: 0.218,
    muzzle: V(0, 0, zf - 0.019), eject: V(S.hw, 0.010, (p0 + p1) / 2), magDrop: V(0, -Math.cos(rake), Math.sin(rake)),
    chargeKnob: V(0, 0.004, zr - 0.016),
    pistol: { reload: 'drop', foregrip: false, hammerFall: 0.56, rack: true },
    handling: { kick: 0.55, rise: 2.2, roll: 0.4, side: 0.25, spring: 250, damp: 21, flash: 0.08, slide: 0.032 },
  };
}

// ============================================================================ Wraith 9 SD
export function wraith(k: K): PistolOut {
  k.define('wSlide', 'wraith:slide', { color: 0x17181b, metalness: 0.78, roughness: 0.5, wearColor: 0x80858c, wear: 0.65, grime: 0.5, scratches: 0.45, grain: 0.6, scale: 11 });
  k.define('wFrame', 'wraith:frame', { color: 0x1b1b1c, metalness: 0.03, roughness: 0.74, wearColor: 0x3f3e3b, wear: 0.5, grime: 0.55, scratches: 0.25, grain: 1, scale: 22 });
  k.define('wGrip', 'wraith:grip', { color: 0x1d1d1e, metalness: 0.02, roughness: 0.82, wearColor: 0x403f3c, wear: 0.35, grime: 0.6, scratches: 0.15, grain: 1, scale: 22, checker: 1, pitch: 0.9 });
  k.define('wCan', 'wraith:can', { color: 0x1a1b1d, metalness: 0.45, roughness: 0.58, wearColor: 0x6e7278, wear: 0.55, grime: 0.55, scratches: 0.5, grain: 0.7, scale: 12 });
  k.define('wSteel', 'wraith:steel', { color: 0x25272a, metalness: 0.9, roughness: 0.4, wearColor: 0x9aa0a6, wear: 0.6, grime: 0.4, scratches: 0.5, grain: 0.5, scale: 12 });
  const S: SlideSpec = { hw: 0.0142, yb: -0.0105, yt: 0.0185, c: 0, r: 0.0052 };
  const zr = 0.036, zf = -0.148, ys = S.yt + 0.0125;
  const p1 = zr - 0.050, p0 = zr - 0.094;
  const FW = 0.0255;
  // ---- slide: rounded crown, rear serrations only, chamfered nose
  const slide = k.part('slide');
  const full = outline(S);
  slab(k, 'wSlide', full, zr - 0.0012, zr - 0.006, slide, 0.0012);
  let z = serrate(k, 'wSlide', S, zr - 0.006 + 0.0004, 8, 0.0020, 0.0016, 0.0010, slide);
  slab(k, 'wSlide', full, z + 0.0004, p1 - 0.0004, slide, 0.0004);
  slab(k, 'wSlide', portOutline(S, 0.0040, 0.0023, -0.0050), p1 + 0.0004, p0 - 0.0004, slide, 0.0004);
  const bh = [ngon(0, 0, 0.0070, 24)];
  slab(k, 'wSlide', full, p0 + 0.0004, zf + 0.012, slide, 0.0004);
  z = zf + 0.012;
  slab(k, 'wSlide', full, z + 0.0004, zf + 0.006, slide, 0.0004, bh);
  slab(k, 'wSlide', outline({ ...S, hw: S.hw - 0.0009, yb: S.yb + 0.0042, r: S.r + 0.0006 }), zf + 0.0068, zf, slide, 0.0011, bh);
  k.add('wSteel', profile([[p1 + 0.017, 0.0080], [p1 - 0.001, 0.0080], [p1 - 0.001, 0.0118, 0.001], [p1 + 0.017, 0.0118]], 0.0012, { x: S.hw + 0.0002, bevel: 0.0003 }), slide);
  k.mesh(new THREE.CircleGeometry(0.0017, 12).translate(0, 0.0032, zr + 0.0002), darkMat, slide);
  rearSight(k, 'wSteel', zr - 0.0085, 0.0090, ys, S.yt - 0.0008, 0.0090, 0.0038, 0.0038, 0xfff0a0, slide);
  frontSight(k, 'wSteel', zf + 0.012, 0.0066, ys, S.yt - 0.0008, 0.0034, 0xfff0a0, slide);
  k.in(k.root);
  // ---- barrel, hood, threads; the suppressor: knurled collar, tube, ringed end cap, open bore
  k.add('wSteel', section([[-0.0112, 0.0032], [0.0112, 0.0032], [0.0112, S.yt - 0.0028, 0.0018], [-0.0112, S.yt - 0.0028, 0.0018]], zr - 0.012, p0 - 0.002, { bevel: 0.0005, curve: 3 }));
  k.add('wSteel', lt([[0.0045, p0 - 0.002], [0.0066, p0 - 0.002], [0.0066, zf - 0.001], [0.0060, zf - 0.0025], [0.0045, zf - 0.0025], [0.0045, p0 - 0.002]], 0, 0, 22));
  const c0 = zf - 0.0030, c1 = zf - 0.1740, R = 0.0172;
  k.add('wCan', section(knurl(R + 0.0004, 40, 0.0005), c0, c0 - 0.0170, { holes: [ngon(0, 0, 0.0062, 20)], bevel: 0.0006, curve: 1 }));
  k.add('wCan', lt([[0.0062, c0 + 0.0001], [R - 0.0016, c0 + 0.0001], [R - 0.0004, c0 - 0.0010], [0.0062, c0 - 0.0010], [0.0062, c0 + 0.0001]], 0, 0, 32));
  k.add('wCan', lt([
    [0.0050, c0 - 0.0168], [R - 0.0004, c0 - 0.0168], [R - 0.0004, c0 - 0.0185], [R, c0 - 0.0190], [R, c0 - 0.0600], [R - 0.0007, c0 - 0.0605], [R - 0.0007, c0 - 0.0625], [R, c0 - 0.0630],
    [R, c0 - 0.1200], [R - 0.0007, c0 - 0.1205], [R - 0.0007, c0 - 0.1225], [R, c0 - 0.1230], [R, c1 + 0.0040], [R - 0.0012, c1 + 0.0012], [R - 0.0040, c1],
    [0.0060, c1], [0.0050, c1 + 0.0012], [0.0050, c0 - 0.0168],
  ], 0, 0, 40));
  for (let i = 0; i < 8; i++) { // wrench flats on the end cap
    const a = (i / 8) * Math.PI * 2;
    k.add('wCan', section([[-0.0015, -0.0004], [0.0015, -0.0004], [0.0015, 0.0004], [-0.0015, 0.0004]], c1 + 0.0060, c1 + 0.0016, { bevel: 0.0002 }).translate(0, R - 0.0004, 0).rotateZ(a));
  }
  boreDisc(k, 0, 0, c1 + 0.012, 0.0050);
  boreDisc(k, 0, 0, zf + 0.006, 0.0046);
  // ---- frame: grooved dust cover, receiver, squared trigger guard with hook
  k.add('wFrame', section([[-FW / 2, -0.0080, 0.0006], [FW / 2, -0.0080, 0.0006], [FW / 2, -0.0198], [FW / 2 - 0.0012, -0.0204], [FW / 2 - 0.0012, -0.0222], [FW / 2, -0.0228], [FW / 2, -0.0250, 0.0014],
    [-FW / 2, -0.0250, 0.0014], [-FW / 2, -0.0228], [-FW / 2 + 0.0012, -0.0222], [-FW / 2 + 0.0012, -0.0204], [-FW / 2, -0.0198]], -0.058, zf + 0.020, { bevel: 0.0008, curve: 3 }));
  k.add('wFrame', section(outline({ hw: FW / 2, yb: -0.0250, yt: -0.0080, c: 0, r: 0.002 }).map(([x, y]) => [x * 0.9, y] as P), zf + 0.0205, zf + 0.0150, { bevel: 0.0012, curve: 3 }));
  k.add('wFrame', profile([
    [-0.060, -0.0080], [zr + 0.003, -0.0080], [zr + 0.010, -0.0106, 0.003], [zr + 0.0150, -0.0160, 0.004], [zr + 0.0105, -0.0210, 0.004],
    [zr - 0.004, -0.0290], [0.004, -0.0290], [-0.003, -0.0250], [-0.060, -0.0250],
  ], FW, { bevel: 0.0015, curve: 4 }));
  k.add('wFrame', profile([[0.004, -0.0200], [0.004, -0.0550, 0.004], [-0.008, -0.0610, 0.006], [-0.064, -0.0610, 0.004], [-0.0705, -0.0560, 0.003], [-0.0745, -0.0480, 0.002], [-0.0700, -0.0440, 0.002], [-0.0690, -0.0300, 0.004], [-0.0660, -0.0200]], 0.0112, {
    holes: [[[-0.001, -0.0262], [-0.001, -0.0515, 0.004], [-0.009, -0.0565, 0.004], [-0.061, -0.0565, 0.004], [-0.0655, -0.0510, 0.004], [-0.0655, -0.0310, 0.004], [-0.0610, -0.0262]]], bevel: 0.0014, curve: 4,
  }));
  // ambidextrous magazine release paddle at the back of the guard
  k.add('wSteel', profile([[-0.0045, -0.0505], [0.0030, -0.0505], [0.0040, -0.0585, 0.002], [-0.0020, -0.0605, 0.002], [-0.0040, -0.0560]], 0.0152, { bevel: 0.0006, curve: 3 }));
  // ---- grip: checkered polymer with a rounded backstrap
  const rake = 0.314, mTop: [number, number] = [0.0062, -0.0110], mLen = 0.0310, gEnd = 0.1040;
  const wHalf = (s: number) => 0.0150 + 0.0008 * Math.sin(s * Math.PI);
  const G = gripOnAxis(mTop, mLen, rake, 0.016, gEnd,
    (s) => 0.0182 + 0.0008 * Math.sin(s * Math.PI),
    (s) => 0.0190 + 0.0026 * Math.sin(Math.min(1, s * 1.15) * Math.PI),
    wHalf, 2.4);
  k.add('wGrip', G.geo);
  // ---- controls: control lever (safety / decocker), slide stop, pins
  lever(k, 'wSteel', [[0.0180, -0.0102], [0.0300, -0.0102, 0.002], [0.0365, -0.0124, 0.003], [0.0355, -0.0176, 0.003], [0.0262, -0.0162], [0.0180, -0.0140, 0.002]], -1, FW / 2, 0.0024);
  k.add('wSteel', pin(0.0024, 0.0012, -(FW / 2 + 0.0024), -0.0122, 0.0210, 12));
  lever(k, 'wSteel', [[-0.0440, -0.0090], [-0.0200, -0.0090, 0.002], [-0.0165, -0.0115, 0.002], [-0.0195, -0.0150, 0.002], [-0.0280, -0.0138], [-0.0440, -0.0122, 0.002]], -1, FW / 2);
  k.add('wSteel', pin(0.0020, FW + 0.0012, 0, -0.0150, -0.0405, 12));
  for (const [py, pz] of [[-0.0160, -0.0080], [-0.0200, 0.0260]] as const) k.add('wSteel', pin(0.0015, FW + 0.0008, 0, py, pz, 10));
  // ---- hammer (round spur with a hole), trigger
  const hp = { y: -0.0095, z: 0.0402 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  k.add('wSteel', hammerGeo([[0.0362, -0.0140], [0.0362, 0.0040, 0.002], [0.0368, 0.0088, 0.004], [0.0412, 0.0120, 0.005], [0.0466, 0.0098, 0.004], [0.0474, 0.0040, 0.003], [0.0440, -0.0030], [0.0440, -0.0140]], 0.0076, hp, 0.55, [ngon(0.0418, 0.0064, 0.0019, 14)]), hammer);
  k.in(k.root);
  const trigger = k.part('trigger', { x: 0, y: -0.0260, z: -0.0300 });
  k.add('wSteel', profile([[-0.0290, -0.0260], [-0.0340, -0.0340, 0.003], [-0.0372, -0.0440, 0.006], [-0.0340, -0.0505, 0.002], [-0.0300, -0.0495], [-0.0285, -0.0400, 0.004], [-0.0262, -0.0300]], 0.0062, { bevel: 0.0009, curve: 4 }), trigger);
  k.in(k.root);
  // ---- magazine: 9 mm double stack, polymer pad
  const mag = k.part('mag', { x: 0, y: mTop[1], z: mTop[0] });
  magazine(k, { top: mTop, rake, len: mLen, h: gEnd + 0.0016, w: 0.0215, fin: 'blued', plate: { fin: 'polymer', h: 0.0062, over: 0.0028, w: 2 * wHalf(1) - 0.0004 }, holes: 5, cal: 0.0050 }, mag);
  k.in(k.root);
  return {
    kind: 'pistol', slide, trigger, hammer, mag,
    sight: { kind: 'iron', y: ys, zRear: zr - 0.0085, zFront: zf + 0.012, relief: 0.25 },
    grip: V(0, -0.054, 0.032), fore: V(-0.02, -0.07, 0.004), hip: V(0.12, -0.09, -0.4), length: 0.36,
    muzzle: V(0, 0, c1 - 0.002), eject: V(S.hw, 0.011, (p0 + p1) / 2), magDrop: V(0, -Math.cos(rake), Math.sin(rake)),
    chargeKnob: V(0, 0.005, zr - 0.017),
    pistol: { reload: 'drop', foregrip: false, hammerFall: 0.5, rack: true },
    handling: { kick: 0.45, rise: 1.6, roll: 0.3, side: 0.2, spring: 270, damp: 23, flash: 0.025, slide: 0.03 },
  };
}

// ============================================================================= Lancet 9A
export function lancet(k: K): PistolOut {
  k.define('lSteel', 'lancet:steel', { color: 0x1d1e20, metalness: 0.88, roughness: 0.42, wearColor: 0xa3a7ac, wear: 0.95, grime: 0.6, scratches: 0.6, grain: 0.55, scale: 11 });
  k.define('lFrame', 'lancet:frame', { color: 0x202124, metalness: 0.86, roughness: 0.46, wearColor: 0x969ba1, wear: 0.9, grime: 0.65, scratches: 0.55, grain: 0.55, scale: 10 });
  k.define('lPanel', 'lancet:panel', { color: 0x161616, metalness: 0, roughness: 0.86, wearColor: 0x343331, wear: 0.4, grime: 0.6, scratches: 0.15, grain: 1, scale: 24, checker: 1, pitch: 0.85 });
  k.define('lBarrel', 'lancet:barrel', { color: 0x5b5e62, metalness: 1, roughness: 0.38, wearColor: 0xa9adb3, wear: 0.45, grime: 0.6, scratches: 0.6, grain: 0.7, scale: 14 });
  k.define('lSpur', 'lancet:spur', { color: 0x1d1e20, metalness: 0.88, roughness: 0.45, wearColor: 0xa3a7ac, wear: 0.8, grime: 0.5, scratches: 0.4, grain: 0.5, scale: 12, checker: 1, pitch: 1.1 });
  const S: SlideSpec = { hw: 0.0125, yb: -0.0085, yt: 0.0165, c: 0.0016, r: 0.0012, lower: { hw: 0.0100, y: -0.0030 } };
  const zr = 0.032, zf = -0.140, ys = S.yt + 0.0075;
  const p1 = zr - 0.044, p0 = zr - 0.084;
  const FW = 0.0250;
  // ---- slide: rides inside the frame rails; fine rear serrations
  const slide = k.part('slide');
  const full = outline(S);
  slab(k, 'lSteel', full, zr - 0.0008, zr - 0.004, slide, 0.0008);
  let z = serrate(k, 'lSteel', S, zr - 0.004 + 0.0003, 11, 0.0013, 0.0012, 0.0008, slide);
  slab(k, 'lSteel', full, z + 0.0004, p1 - 0.0004, slide, 0.0004);
  slab(k, 'lSteel', portOutline(S, 0.0030, 0.0021, -0.0040), p1 + 0.0004, p0 - 0.0004, slide, 0.0004);
  const bh = [ngon(0, 0, 0.0068, 24)];
  slab(k, 'lSteel', full, p0 + 0.0004, zf + 0.010, slide, 0.0004);
  slab(k, 'lSteel', full, zf + 0.0104, zf + 0.0050, slide, 0.0004, bh);
  slab(k, 'lSteel', outline({ ...S, hw: S.hw - 0.0008, c: S.c + 0.0012, r: 0.0018 }), zf + 0.0058, zf, slide, 0.0010, bh);
  k.add('lBarrel', profile([[p1 + 0.015, 0.0060], [p1 - 0.001, 0.0060], [p1 - 0.001, 0.0095, 0.001], [p1 + 0.015, 0.0095]], 0.0012, { x: S.hw + 0.0002, bevel: 0.0003 }), slide);
  k.mesh(new THREE.CircleGeometry(0.0016, 12).translate(0, 0.0030, zr + 0.0002), darkMat, slide);
  rearSight(k, 'lSteel', zr - 0.0070, 0.0080, ys, S.yt - 0.0006, 0.0080, 0.0034, 0.0032, 0xffffff, slide);
  frontSight(k, 'lSteel', zf + 0.010, 0.0058, ys, S.yt - 0.0006, 0.0030, 0xff6a3a, slide);
  k.in(k.root);
  // ---- barrel + three-port compensator (static, on the barrel)
  k.add('lBarrel', section([[-0.0098, 0.0028], [0.0098, 0.0028], [0.0098, S.yt - 0.0024, 0.0008], [-0.0098, S.yt - 0.0024, 0.0008]], zr - 0.010, p0 - 0.002, { bevel: 0.0005 }));
  k.add('lBarrel', lt([[0.0045, p0 - 0.002], [0.0064, p0 - 0.002], [0.0064, zf - 0.0010], [0.0045, zf - 0.0010], [0.0045, p0 - 0.002]], 0, 0, 22));
  const comp: P[] = [[-0.0115, -0.0118, 0.0034], [0.0115, -0.0118, 0.0034], [0.0115, 0.0128, 0.0030], [-0.0115, 0.0128, 0.0030]];
  const port: P[] = [[-0.0115, -0.0118, 0.0034], [0.0115, -0.0118, 0.0034], [0.0115, 0.0128, 0.0030], [0.0034, 0.0128], [0.0034, 0.0064, 0.0008], [-0.0034, 0.0064, 0.0008], [-0.0034, 0.0128], [-0.0115, 0.0128, 0.0030]];
  const ch = [ngon(0, 0, 0.0052, 22)];
  let cz = zf - 0.0010;
  const cseg = (o: P[], len: number, bev: number) => { k.add('lSteel', section(o, cz, cz - len, { bevel: bev, curve: 3, holes: ch })); cz -= len; };
  cseg(comp, 0.0060, 0.0009);
  for (let i = 0; i < 3; i++) { cseg(port, 0.0036, 0.0003); k.mesh(new THREE.PlaneGeometry(0.0062, 0.0036).rotateX(-Math.PI / 2).translate(0, 0.0066, cz + 0.0018), darkMat); cseg(comp, 0.0046, 0.0003); }
  k.add('lSteel', section(comp.map(([x, y, r]) => [x * 0.93, y * 0.93 + 0.0004, r] as P), cz + 0.0004, cz - 0.0030, { bevel: 0.0012, curve: 3, holes: ch }));
  cz -= 0.0030;
  for (const s of [-1, 1]) k.add('lBarrel', pin(0.0013, 0.0008, s * 0.0118, -0.0060, zf - 0.010, 10)); // set screws
  boreDisc(k, 0, 0, zf + 0.004, 0.0046);
  // ---- frame: wraps the slide rails, full-length dust cover, round guard
  k.add('lFrame', profile([
    [zf + 0.006, -0.0032, 0.002], [zr + 0.002, -0.0032], [zr + 0.008, -0.0062, 0.003], [zr + 0.0145, -0.0122, 0.004], [zr + 0.0100, -0.0182, 0.004],
    [zr - 0.004, -0.0270], [0.004, -0.0270], [-0.002, -0.0225], [zf + 0.014, -0.0225, 0.002], [zf + 0.006, -0.0180, 0.003],
  ], FW, { bevel: 0.0013, curve: 4 }));
  k.add('lFrame', profile([[0.004, -0.0185], [0.004, -0.0520, 0.004], [-0.006, -0.0575, 0.006], [-0.054, -0.0575, 0.010], [-0.066, -0.0460, 0.008], [-0.066, -0.0300, 0.006], [-0.062, -0.0185]], 0.0100, {
    holes: [[[-0.001, -0.0240], [-0.001, -0.0485, 0.004], [-0.007, -0.0530, 0.004], [-0.052, -0.0530, 0.008], [-0.0615, -0.0440, 0.006], [-0.0615, -0.0310, 0.005], [-0.0570, -0.0240]]], bevel: 0.0013, curve: 5,
  }));
  // spare-magazine foregrip: clamp on the dust cover, a short well, the spare magazine base down
  k.add('lFrame', section([[-0.0140, -0.0060], [0.0140, -0.0060], [0.0140, -0.0250, 0.002], [0.0060, -0.0300, 0.002], [-0.0060, -0.0300, 0.002], [-0.0140, -0.0250, 0.002]], -0.0860, -0.1180, { bevel: 0.0010, curve: 3 }));
  for (const s of [-1, 1]) for (const pz of [-0.0920, -0.1120]) screw(k, 'lBarrel', s, -0.0175, pz, s * 0.0140, 0.0019);
  k.add('lFrame', profile([[-0.0880, -0.0290], [-0.1160, -0.0290], [-0.1175, -0.0420, 0.002], [-0.0865, -0.0420, 0.002]], 0.0236, { bevel: 0.0010 }));
  magazine(k, { top: [-0.1150, -0.0290], rake: -0.10, len: 0.0280, h: 0.0920, w: 0.0198, fin: 'blued', plate: { fin: 'polymer', h: 0.0060, over: 0.0016 }, holes: 6, cal: 0.0050 }, k.root);
  // ---- grip: steel frame with checkered rubber panels screwed on
  const rake = 0.314, mTop: [number, number] = [0.0062, -0.0095], mLen = 0.0300, gEnd = 0.1020;
  const G = gripOnAxis(mTop, mLen, rake, 0.015, gEnd,
    (s) => 0.0174 + 0.0006 * Math.sin(s * Math.PI),
    (s) => 0.0182 + 0.0024 * Math.sin(Math.min(1, s * 1.15) * Math.PI),
    (s) => 0.0122 + 0.0004 * Math.sin(s * Math.PI), 2.6);
  k.add('lFrame', G.geo);
  const [pz, py] = magAxis(mTop, mLen, rake, 0.058);
  const panel: P[] = [[-0.42, -1, 0.18], [0.42, -1, 0.3], [0.46, 0.82, 0.22], [0.2, 1, 0.12], [-0.42, 1, 0.18]];
  inlay(k, 'lPanel', G.rings, panel, [ngon(0.0, 0.0, 0.07, 10)], pz, py, 0.0380, rake, 0.0024);
  for (const s of [-1, 1]) screw(k, 'lBarrel', s, py, pz, s * 0.0127, 0.0024);
  // ---- controls: thumb safety, slide stop, fire selector, mag release, pins
  lever(k, 'lSteel', [[0.0200, -0.0060], [0.0330, -0.0060, 0.002], [0.0360, -0.0090, 0.002], [0.0330, -0.0110], [0.0260, -0.0105], [0.0200, -0.0092, 0.002]], -1, FW / 2, 0.0024);
  lever(k, 'lSteel', [[-0.0420, -0.0048], [-0.0170, -0.0048, 0.002], [-0.0135, -0.0076, 0.002], [-0.0168, -0.0112, 0.002], [-0.0250, -0.0100], [-0.0420, -0.0080, 0.002]], -1, FW / 2);
  k.add('lBarrel', pin(0.0020, FW + 0.0012, 0, -0.0120, -0.0400, 12));
  lever(k, 'lSteel', [[-0.0150, -0.0135], [-0.0080, -0.0135, 0.002], [-0.0060, -0.0175, 0.002], [-0.0085, -0.0200, 0.002], [-0.0150, -0.0172]], 1, FW / 2, 0.0022);
  k.add('lBarrel', pin(0.0026, 0.0012, FW / 2 + 0.0030, -0.0155, -0.0120, 12));
  k.add('lSteel', lt([[0, 0], [0.0034, 0], [0.0034, 0.0016], [0.0028, 0.0022], [0, 0.0022]], 0, 0, 16).rotateY(-Math.PI / 2).translate(-0.0128, -0.0290, 0.0080));
  for (const [py, pz] of [[-0.0150, -0.0080], [-0.0185, 0.0260], [-0.0100, 0.0120]] as const) k.add('lBarrel', pin(0.0015, FW + 0.0008, 0, py, pz, 10));
  // ---- hammer (checkered spur with a ring), trigger
  const hp = { y: -0.0075, z: 0.0360 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  k.add('lSpur', hammerGeo([[0.0322, -0.0120], [0.0322, 0.0040, 0.001], [0.0335, 0.0098, 0.003], [0.0400, 0.0132, 0.003], [0.0448, 0.0126, 0.002], [0.0444, 0.0090, 0.003], [0.0398, 0.0040], [0.0402, -0.0120]], 0.0070, hp, 0.58, [ngon(0.0366, 0.0060, 0.0017, 12)]), hammer);
  k.in(k.root);
  const trigger = k.part('trigger', { x: 0, y: -0.0225, z: -0.0250 });
  k.add('lSteel', profile([[-0.0235, -0.0225], [-0.0285, -0.0300, 0.003], [-0.0315, -0.0400, 0.006], [-0.0285, -0.0465, 0.002], [-0.0245, -0.0455], [-0.0228, -0.0360, 0.004], [-0.0208, -0.0260]], 0.0060, { bevel: 0.0009, curve: 4 }), trigger);
  k.in(k.root);
  // ---- extended magazine: long body below the grip with numbered witness holes, big base pad
  const mag = k.part('mag', { x: 0, y: mTop[1], z: mTop[0] });
  magazine(k, { top: mTop, rake, len: mLen, h: 0.1520, w: 0.0205, fin: 'blued', plate: { fin: 'polymer', h: 0.0095, over: 0.0026, extra: 0.004 }, holes: 9, cal: 0.0050 }, mag);
  k.in(k.root);
  return {
    kind: 'pistol', slide, trigger, hammer, mag,
    sight: { kind: 'iron', y: ys, zRear: zr - 0.0070, zFront: zf + 0.010, relief: 0.24 },
    grip: V(0, -0.052, 0.030), fore: V(-0.004, -0.072, -0.101), hip: V(0.12, -0.092, -0.4), length: 0.21,
    muzzle: V(0, 0, cz - 0.001), eject: V(S.hw, 0.009, (p0 + p1) / 2), magDrop: V(0, -Math.cos(rake), Math.sin(rake)),
    chargeKnob: V(0, 0.004, zr - 0.014),
    pistol: { reload: 'machine', foregrip: true, hammerFall: 0.52, rack: true },
    handling: { kick: 0.3, rise: 0.9, roll: 0.25, side: 0.26, shake: 0.0028, spring: 300, damp: 24, flash: 0.085, slide: 0.026 },
  };
}
