import * as THREE from 'three';
import { GunBuilder, box, lathe, loft, ngon, pin, profile, rod, section, type LoftRing, type P } from './gunKit';
import { boreDisc, gripLoft, lt, type GripSpec } from './revolverModels';

/**
 * Shared parts for the long guns of the arsenal expansion. Everything is authored in metres in weapon
 * space (-Z muzzle, +Y up, +X right) like the rest of the arsenal, and built from shaped geometry:
 * turned barrels with a real bore, lofted stocks and forends that flow from section to section,
 * curved magazines sampled along their spine, cartridges with case, rim and bullet.
 */

export type K = GunBuilder;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------------------------ barrels
/**
 * Turned barrel: outer contour `[radius, z]` from the breech to the muzzle, a recessed crown and a
 * bore that runs all the way in (dark disc deep inside so it always reads hollow).
 */
export function barrel(k: K, fin: string, outer: [number, number][], y: number, boreR: number, x = 0, seg = 22, into?: THREE.Object3D) {
  const z0 = outer[0][1], zM = outer[outer.length - 1][1];
  const rM = outer[outer.length - 1][0];
  const pts: [number, number][] = [[boreR, z0], ...outer, [Math.min(rM * 0.8, boreR * 1.35), zM], [boreR, zM + 0.003], [boreR, z0]];
  k.add(fin, lathe(pts, y, x, seg), into);
  boreDisc(k, x, y, zM + 0.03, boreR * 0.97, into);
}
/** Octagonal barrel (flats along its whole length) with a real round bore. */
export function octBarrel(k: K, fin: string, flat: number, z0: number, z1: number, y: number, boreR: number, x = 0, into?: THREE.Object3D) {
  const r = flat / Math.cos(Math.PI / 8);
  k.add(fin, section(ngon(x, y, r, 8, Math.PI / 8), z0, z1, { holes: [ngon(x, y, boreR, 18)], bevel: 0.0005, curve: 2 }), into);
  boreDisc(k, x, y, z1 + 0.03, boreR * 0.97, into);
}
/** Cooling fins turned into a barrel (Thompson / machine-gun style). */
export function finnedSleeve(k: K, fin: string, z0: number, z1: number, y: number, rCore: number, rFin: number, pitch: number, x = 0) {
  const pts: [number, number][] = [[rCore * 0.6, z0], [rCore, z0]];
  for (let z = z0 - pitch * 0.25; z > z1 + pitch * 0.5; z -= pitch) {
    pts.push([rCore, z], [rFin, z - pitch * 0.08], [rFin, z - pitch * 0.42], [rCore, z - pitch * 0.5]);
  }
  pts.push([rCore, z1], [rCore * 0.6, z1]);
  k.add(fin, lathe(pts, y, x, 24));
}

// --------------------------------------------------------------------------------- lofted solids
export interface Station { z: number; top: number; bot: number; w: number; n?: number; x?: number; f?: number }
/** Catmull-Rom resampling of a list of stations so a loft bends smoothly between them. */
export function smooth(st: Station[], per = 3): Station[] {
  if (st.length < 3) return st;
  const out: Station[] = [];
  const keys: (keyof Station)[] = ['z', 'top', 'bot', 'w', 'n', 'x', 'f'];
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(st.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const s: Station = { z: 0, top: 0, bot: 0, w: 0 };
      for (const key of keys) {
        const p0 = (a[key] ?? (key === 'n' ? 2.6 : 0)) as number, p1 = (b[key] ?? (key === 'n' ? 2.6 : 0)) as number;
        const p2 = (c[key] ?? (key === 'n' ? 2.6 : 0)) as number, p3 = (d[key] ?? (key === 'n' ? 2.6 : 0)) as number;
        (s as unknown as Record<string, number>)[key] = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
      }
      out.push(s);
    }
  }
  out.push(st[st.length - 1]);
  return out;
}
/**
 * Solid lofted along Z through stations (top / bottom edge, width, squareness): stocks, forends,
 * handguards, receivers with rounded tops. `cap` domes the two ends (0 = flat).
 */
export function body(st: Station[], o: { per?: number; seg?: number; cap?: number } = {}) {
  const s = smooth(st, o.per ?? 3);
  const rings: LoftRing[] = s.map((q) => ({ c: [q.x ?? 0, (q.top + q.bot) / 2, q.z], a: q.w / 2, b: Math.max(0.0005, (q.top - q.bot) / 2), n: q.n ?? 2.6, f: q.f ?? 0 }));
  return loft(rings, o.seg ?? 26, o.cap ?? 0.12);
}
/** Lofted pistol grip on a raked spine (see revolverModels.gripLoft). */
export function grip(spec: GripSpec) { return gripLoft(spec).geo; }
/** A rifle pistol grip: raked, finger-swelled, palm-filled, flat base. */
export function pistolGrip(z: number, y: number, len = 0.1, rake = 0.3, half = 0.0145, depth = 0.0175, swell = 0.0035) {
  const ang = -rake;
  const spine: [number, number][] = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4; spine.push([z + Math.sin(-ang) * len * t + 0.006 * t * t, y - Math.cos(ang) * len * t]); }
  return grip({
    spine,
    front: (s) => depth * (0.92 + 0.12 * Math.sin(s * Math.PI * 3.2 + 0.4) * (s > 0.15 && s < 0.85 ? 1 : 0.3)),
    back: (s) => depth * (1.02 + 0.18 * Math.sin(s * Math.PI)) + swell * (s < 0.2 ? (0.2 - s) * 5 : 0),
    half: (s) => half * (0.94 + 0.1 * Math.sin(s * Math.PI)),
    n: 2.4, rings: 20, cap: 0.18,
  });
}

// ------------------------------------------------------------------------------------- stocks
export interface StockSpec {
  /** z where the stock meets the receiver / tang and where the butt ends */
  z0: number; z1: number;
  /** top line (comb) at the wrist and at the heel */
  topWrist: number; topHeel: number;
  /** bottom line at the wrist and at the toe */
  botWrist: number; botToe: number;
  /** width at the wrist and at the butt */
  wWrist: number; wButt: number;
  /** z where the wrist (narrowest part) is, as a fraction of the length */
  wristAt?: number;
  /** cheek-piece bulge on the left side */
  cheek?: number;
  /** drop of the comb nose */
  nose?: number;
  n?: number;
}
/** Traditional straight-grip / semi-pistol-grip shoulder stock as one lofted piece. */
export function stock(s: StockSpec) {
  const L = s.z1 - s.z0, wa = s.wristAt ?? 0.18, n = s.n ?? 2.7;
  const st: Station[] = [];
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = s.z0 + L * t;
    const top = t < wa ? s.topWrist - (s.nose ?? 0) * Math.sin((t / wa) * Math.PI) * 0.5 : s.topWrist + (s.topHeel - s.topWrist) * Math.pow((t - wa) / (1 - wa), 0.9);
    const bot = t < wa ? s.botWrist : s.botWrist + (s.botToe - s.botWrist) * Math.pow((t - wa) / (1 - wa), 1.25);
    const w = t < wa ? s.wWrist * (1.15 - 0.15 * t / wa) : s.wWrist + (s.wButt - s.wWrist) * Math.min(1, Math.pow((t - wa) / (1 - wa), 0.6));
    st.push({ z, top, bot, w, n, f: -0.04 });
  }
  return body(st, { per: 3, cap: 0.06 });
}
/** Butt plate / recoil pad that follows the end of a stock (front-view outline extruded along z). */
export function buttPlate(z: number, top: number, bot: number, w: number, t: number, tilt = 0) {
  const o: P[] = [];
  const h = (top - bot) / 2, cy = (top + bot) / 2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    o.push([Math.sign(c) * Math.pow(Math.abs(c), 0.7) * w / 2, cy + Math.sign(sn) * Math.pow(Math.abs(sn), 0.7) * h]);
  }
  const g = section(o, z, z + t, { bevel: Math.min(0.002, t * 0.3), curve: 3 });
  if (tilt) g.translate(0, -cy, -z).rotateX(tilt).translate(0, cy, z);
  return g;
}

// -------------------------------------------------------------------------------- magazines
export interface MagSpec {
  /** top of the magazine (feed lips) front / back z, top y */
  zf: number; zb: number; y: number;
  len: number; w: number;
  /** forward sweep of the bottom (curved magazines) */
  curve: number;
  /** pivot of the part */
  ribs?: 'side' | 'none' | 'waffle';
  plate?: number; // floor plate thickness
  round?: { r: number; fin?: string };
  fin: string; plateFin?: string;
  /** windows (witness holes) count along the back */
  holes?: number;
}
/** Point on the front / back spine of a curved magazine at parameter t (0 = top, 1 = bottom). */
function magAt(m: MagSpec, t: number, front: boolean): [number, number] {
  const off = m.curve * t * t;
  return [(front ? m.zf : m.zb) - off, m.y - m.len * t];
}
/** Curved (or straight) box magazine with reinforcing ribs, floor plate and the top round. */
export function curvedMag(k: K, m: MagSpec, into: THREE.Object3D) {
  const N = 12, fr: P[] = [], bk: P[] = [];
  for (let i = 0; i <= N; i++) { fr.push(magAt(m, i / N, true)); bk.push(magAt(m, i / N, false)); }
  bk[N] = [bk[N][0], bk[N][1], 0.003]; fr[N] = [fr[N][0], fr[N][1], 0.003];
  const holes: P[][] = [];
  k.add(m.fin, profile([...bk, ...fr.reverse()], m.w, { bevel: 0.0016, holes }), into);
  if (m.ribs === 'side') {
    // pressed stiffening ribs following the curve, both sides
    for (const side of [-1, 1]) {
      for (const tt of [0.32, 0.5]) {
        const strip: P[] = [], back: P[] = [];
        for (let i = 2; i <= N - 1; i++) {
          const t = i / N, [zf] = magAt(m, t, true), [zb, yy] = magAt(m, t, false);
          const zc = zf + (zb - zf) * tt;
          strip.push([zc - 0.002, yy]); back.push([zc + 0.002, yy]);
        }
        k.add(m.fin, profile([...back, ...strip.reverse()], 0.0022, { x: side * (m.w / 2 + 0.0004), bevel: 0.0007 }), into);
      }
    }
  } else if (m.ribs === 'waffle') {
    for (let i = 2; i < N - 1; i += 2) {
      const t = i / N, [zf, yy] = magAt(m, t, true), [zb] = magAt(m, t, false);
      for (const side of [-1, 1]) k.add(m.fin, box(0.0018, 0.004, (zb - zf) * 0.72, side * (m.w / 2 + 0.0004), yy, (zf + zb) / 2, 0.0005), into);
    }
  }
  if (m.holes) {
    for (let i = 0; i < m.holes; i++) {
      const t = 0.18 + (i / Math.max(1, m.holes - 1)) * 0.6, [zb, yy] = magAt(m, t, false);
      for (const side of [-1, 1]) k.mesh(new THREE.CircleGeometry(0.0019, 10).rotateY(side * Math.PI / 2).translate(side * (m.w / 2 + 0.0006), yy, zb - 0.006), darkMat(), into);
    }
  }
  // floor plate tilted with the curve's end
  const [zfE, yE] = magAt(m, 1, true), [zbE] = magAt(m, 1, false);
  const slope = Math.atan2(2 * m.curve / m.len, 1);
  const pt = m.plate ?? 0.007;
  k.add(m.plateFin ?? m.fin, box(m.w + 0.004, pt, zbE - zfE + 0.01, 0, 0, 0, 0.0018).rotateX(-slope).translate(0, yE - pt / 2 + 0.001, (zfE + zbE) / 2), into);
  // top round in the feed lips
  if (m.round) {
    const r = m.round.r, zf = m.zf + 0.004, zb = m.zb - 0.004;
    k.add(m.round.fin ?? 'brass', lathe([[0, zb], [r * 1.02, zb], [r, zb - 0.002], [r, zf + (zb - zf) * 0.35], [r * 0.82, zf + (zb - zf) * 0.22], [r * 0.82, zf + (zb - zf) * 0.12], [0.0, zf + (zb - zf) * 0.12]], m.y + r * 0.6, 0, 12), into);
    k.add('copper', lathe([[0, zf + (zb - zf) * 0.12], [r * 0.8, zf + (zb - zf) * 0.12], [r * 0.62, zf + (zb - zf) * 0.04], [0.0, zf]], m.y + r * 0.6, 0, 12), into);
  }
}
/**
 * Ejection / charging port cut into a side face (`side` ±1 at x = xFace): a raised rim around the
 * opening, the dark cavity, and the bolt's polished flank seen through it.
 */
export function port(k: K, fin: string, side: number, xFace: number, y: number, z: number, len: number, h: number, bolt = true) {
  const o: P[] = [[z + len / 2 + 0.002, y - h / 2 - 0.002, 0.002], [z - len / 2 - 0.002, y - h / 2 - 0.002, 0.002], [z - len / 2 - 0.002, y + h / 2 + 0.002, 0.002], [z + len / 2 + 0.002, y + h / 2 + 0.002, 0.002]];
  const hole: P[] = [[z + len / 2, y - h / 2, 0.0012], [z - len / 2, y - h / 2, 0.0012], [z - len / 2, y + h / 2, 0.0012], [z + len / 2, y + h / 2, 0.0012]];
  k.add(fin, profile(o, 0.0014, { x: side * (xFace + 0.0006), holes: [hole], bevel: 0.0004 }));
  k.mesh(new THREE.PlaneGeometry(len, h).rotateY(side * Math.PI / 2).translate(side * (xFace - 0.0025), y, z), darkMat());
  if (bolt) k.add('steel', box(0.0012, h * 0.62, len * 0.7, side * (xFace - 0.0018), y - h * 0.08, z, 0.0004));
}
let dark: THREE.MeshBasicMaterial | null = null;
export function darkMat() { return (dark ??= new THREE.MeshBasicMaterial({ color: 0x050403 })); }

// -------------------------------------------------------------------------------- ammunition
/** Rifle / pistol cartridge lying along -Z with its head at `zHead`. */
export function cartridge(k: K, zHead: number, len: number, r: number, y: number, x = 0, into?: THREE.Object3D, bulletFin = 'copper', neck = 0.72) {
  const zs = zHead - len * 0.62, zn = zHead - len * 0.7;
  k.add('brass', lathe([[0, zHead], [r * 1.04, zHead], [r * 1.04, zHead - 0.0012], [r * 0.86, zHead - 0.0018], [r * 0.9, zHead - 0.003], [r, zHead - 0.004], [r * 0.96, zs], [r * neck, zn], [r * neck, zn - len * 0.06], [0, zn - len * 0.06]], y, x, 12), into);
  k.add(bulletFin, lathe([[0, zn], [r * neck * 0.97, zn], [r * neck * 0.97, zn - len * 0.1], [r * neck * 0.6, zHead - len * 0.94], [r * 0.2, zHead - len], [0, zHead - len]], y, x, 12), into);
}
/** Shotgun shell: brass head with rim, coloured hull, crimped end. */
export function shell(k: K, zHead: number, len: number, r: number, y: number, x = 0, into?: THREE.Object3D, hull = 'oxblood') {
  k.add('brass', lathe([[0, zHead], [r * 1.08, zHead], [r * 1.08, zHead - 0.0016], [r, zHead - 0.002], [r, zHead - len * 0.26], [0, zHead - len * 0.26]], y, x, 14), into);
  k.add(hull, lathe([[0, zHead - len * 0.26], [r * 0.985, zHead - len * 0.26], [r * 0.985, zHead - len * 0.95], [r * 0.7, zHead - len], [0, zHead - len]], y, x, 14), into);
}

// ----------------------------------------------------------------------------------- fittings
/** Folding bipod clamped under the barrel / forend: yoke, two legs with adjusters and feet. */
export function bipod(k: K, fin: string, z: number, y: number, len: number, spread = 0.011) {
  k.add(fin, profile([[z + 0.012, y], [z - 0.012, y], [z - 0.014, y - 0.012, 0.004], [z + 0.014, y - 0.012, 0.004]], 0.026, { bevel: 0.0015 }));
  k.add('blued', pin(0.003, 0.03, 0, y - 0.008, z, 10));
  for (const s of [-1, 1]) {
    const x = s * spread;
    k.add(fin, rod(0.0042, z, z + len * 0.55, y - 0.014, x, 10));
    k.add('blued', rod(0.0033, z + len * 0.55, z + len, y - 0.014, x, 10));
    k.add(fin, rod(0.0052, z + len * 0.5, z + len * 0.58, y - 0.014, x, 10));
    k.add('rubber', lathe([[0, z + len], [0.0055, z + len], [0.0062, z + len + 0.008], [0.0035, z + len + 0.014], [0, z + len + 0.015]], y - 0.014, x, 12));
  }
}
/** Sling swivel: stud + loop. */
export function swivel(k: K, z: number, y: number, side = 0) {
  if (side === 0) {
    k.add('blued', box(0.005, 0.006, 0.01, 0, y - 0.002, z, 0.001));
    k.add('blued', new THREE.TorusGeometry(0.008, 0.0016, 6, 16).rotateY(Math.PI / 2).translate(0, y - 0.012, z));
  } else {
    k.add('blued', pin(0.0035, 0.006, side * 0.003, y, z, 10));
    k.add('blued', new THREE.TorusGeometry(0.0085, 0.0016, 6, 16).translate(side * 0.007, y, z));
  }
}
/** Barrel band: steel ring around barrel + forend (one front-view outline extruded). */
export function band(k: K, fin: string, z: number, len: number, yTop: number, yBot: number, w: number, hole?: { y: number; r: number }) {
  const o: P[] = [[-w / 2, yBot, 0.006], [w / 2, yBot, 0.006], [w / 2, yTop - w * 0.3, w * 0.45], [0, yTop + 0.001], [-w / 2, yTop - w * 0.3, w * 0.45]];
  k.add(fin, section(o, z, z - len, { holes: hole ? [ngon(0, hole.y, hole.r, 16)] : [], bevel: 0.0007, curve: 4 }));
}
/** Rivet / pin head on a side face. */
export function rivet(k: K, fin: string, x: number, y: number, z: number, r = 0.0024) {
  const s = Math.sign(x) || 1;
  k.add(fin, lt([[0, 0], [r, 0], [r * 0.8, 0.0008], [0, 0.0011]], 0, 0, 10).rotateY(s * Math.PI / 2).translate(x, y, z));
}
/** Simple lathe helper for knobs / caps in weapon space along -Z. */
export function knob(k: K, fin: string, pts: [number, number][], y: number, x: number, into?: THREE.Object3D) {
  k.add(fin, lathe(pts, y, x, 16), into);
}
/** Ladder of grip grooves cut across a forend (raised ribs between grooves). */
export function grooves(k: K, fin: string, z0: number, n: number, pitch: number, y: number, w: number, h: number) {
  for (let i = 0; i < n; i++) k.add(fin, box(w, h, pitch * 0.45, 0, y, z0 - i * pitch, 0.0006));
}
export { box, lathe, pin, profile, rod, section, ngon, lt, boreDisc };
export type { P };
