import * as THREE from 'three';
import { GunBuilder, box, flutedOutline, lathe, loft, loop, ngon, orientOutward, pin, profile, rod, section, type LoftRing, type P } from './gunKit';
import { gunMaterial } from './gunMaterials';
import type { HandlingTweak, RevolverRig, SightInfo } from './weaponModels';

/**
 * The revolver line. Each gun is its own build, not a recolour: the frames differ in construction
 * (double-action swing-out K-frame, single-action loading-gate frame, 8-shot N-frame, top-break),
 * and so do barrels, cylinders, hammers, sights and grips.
 *
 * Modelling approach (weapon space, metres; -Z = muzzle, +Y = up, +X = right):
 *  - frames are bevelled side profiles with the cylinder window cut through them, topstraps are
 *    front sections extruded along the bore so their crown is rounded like a forging;
 *  - barrels are lathed with crown, taper, forcing-cone shoulder and a real bore; ribs and lugs are
 *    profiles fused onto them;
 *  - cylinders are front sections extruded along the axis with every chamber cut through, true
 *    concave flutes, bolt notches and chamfered ends; cartridges sit in the chambers;
 *  - grips are lofted through ergonomic cross-sections along a raked spine (palm swell, finger
 *    grooves, butt flare); inlays and medallions are conformed onto that curved surface.
 * Moving parts (hammer, trigger, crane / gate / hinged barrel, ejector, latch, rounds) are separate
 * pivoted parts of the same model.
 */

type K = GunBuilder;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const X = new THREE.Vector3(1, 0, 0);

export interface RevolverOut {
  kind: 'revolver';
  sight: SightInfo;
  grip: THREE.Vector3; fore: THREE.Vector3; hip: THREE.Vector3; length: number;
  muzzle: THREE.Vector3; eject: THREE.Vector3;
  trigger: THREE.Object3D; hammer: THREE.Object3D; cylinder: THREE.Object3D;
  revolver: RevolverRig;
  handling: HandlingTweak;
}

// ------------------------------------------------------------------------------- helpers
/** Sub-part whose pivot is given in weapon space, nested under `parent`. */
export function sub(k: K, name: string, at: THREE.Vector3, parent: THREE.Object3D) {
  k.root.updateWorldMatrix(true, true);
  const local = parent.worldToLocal(k.root.localToWorld(at.clone()));
  return k.part(name, local, parent);
}
/** Weapon-space point expressed in a part's local space (parts are unrotated at build time). */
export function localIn(k: K, part: THREE.Object3D, p: THREE.Vector3) {
  k.root.updateWorldMatrix(true, true);
  return part.worldToLocal(k.root.localToWorld(p.clone()));
}
export const chamberAt = (cy: number, rp: number, a: number) => [Math.cos(a) * rp, cy + Math.sin(a) * rp] as const;
const darkMat = new THREE.MeshBasicMaterial({ color: 0x030303, side: THREE.DoubleSide });
/** Lathed solid (closed profile) with outward winding whatever the order the profile was drawn in. */
export function lt(pts: [number, number][], y = 0, x = 0, seg = 18) {
  const g = orientOutward(lathe(pts, y, x, seg));
  g.computeVertexNormals();
  return g;
}
/** Dark disc deep in a bore / chamber so it reads hollow. */
export function boreDisc(k: K, x: number, y: number, z: number, r: number, into?: THREE.Object3D) {
  k.mesh(new THREE.CircleGeometry(r, 16).translate(x, y, z), darkMat, into);
}
/** Slotted screw head on a side face (dome + slot), `s` = side (+1 right, -1 left). */
export function screw(k: K, fin: string, s: number, y: number, z: number, xFace: number, r = 0.0024) {
  const g = lt([[0, 0], [r, 0], [r, 0.0004], [r * 0.7, 0.0009], [0, 0.0011]], 0, 0, 14).rotateY(s * Math.PI / 2).translate(xFace, y, z);
  k.add(fin, g);
  k.add('blued', box(0.0006, r * 1.7, 0.0007, xFace + s * 0.0009, y, z, 0.0001));
}

// --------------------------------------------------------------------------------- grips
export interface GripSpec {
  spine: [number, number][]; // [z, y] from the top of the grip to the butt
  front: (s: number) => number; // distance from the spine to the front strap (fingers)
  back: (s: number) => number; // distance to the back strap (web of the hand)
  half: (s: number) => number; // half width across X
  n: number | ((s: number) => number); // section squareness
  bias?: number;
  rings?: number;
  cap?: number; // dome of the end caps (fraction of the section; small = flat magazine well)
}
/** Grip as a loft: sections perpendicular to a raked, curved spine. Returns the rings too (for inlays). */
export function gripLoft(spec: GripSpec): { geo: THREE.BufferGeometry; rings: LoftRing[] } {
  const curve = new THREE.CatmullRomCurve3(spec.spine.map(([z, y]) => V(0, y, z)), false, 'centripetal');
  const n = spec.rings ?? 26;
  const rings: LoftRing[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const p = curve.getPointAt(s), t = curve.getTangentAt(s);
    const up = new THREE.Vector3().crossVectors(t, X).normalize(); // towards the back strap
    const fr = spec.front(s), bk = spec.back(s);
    const c = p.clone().addScaledVector(up, (bk - fr) / 2);
    rings.push({ c: [c.x, c.y, c.z], a: spec.half(s), b: (bk + fr) / 2, n: typeof spec.n === 'number' ? spec.n : spec.n(s), f: spec.bias ?? 0 });
  }
  return { geo: loft(rings, 24, spec.cap ?? 0.5), rings };
}
/** Half width of a lofted grip at (y, z): used to lay inlays onto its curved side. */
function gripSurfaceX(rings: LoftRing[], y: number, z: number): number {
  let best = { d: Infinity, x: 0 };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    const ay = A.c[1], az = A.c[2], by = B.c[1], bz = B.c[2];
    const dy = by - ay, dz = bz - az, L2 = dy * dy + dz * dz || 1e-9;
    let u = ((y - ay) * dy + (z - az) * dz) / L2;
    u = Math.max(0, Math.min(1, u));
    const cy = ay + dy * u, cz = az + dz * u;
    const tl = Math.sqrt(L2), ty = dy / tl, tz = dz / tl;
    const along = (y - cy) * ty + (z - cz) * tz;
    const upY = tz, upZ = -ty; // cross(t, X)
    const py = (y - cy) * upY + (z - cz) * upZ;
    if (Math.abs(along) > tl * 0.75 && u > 0 && u < 1) continue;
    const a = A.a + (B.a - A.a) * u, b = A.b + (B.b - A.b) * u, nn = (A.n ?? 2) + ((B.n ?? 2) - (A.n ?? 2)) * u, f = A.f ?? 0;
    const q = Math.min(0.999, Math.abs(py / b));
    const x = a * Math.pow(1 - Math.pow(q, nn), 1 / nn) * (1 + f * (py / b));
    const d = Math.abs(along);
    if (d < best.d) best = { d, x };
  }
  return best.x;
}
/** Bends a flat inlay (authored with x in [0, t]) onto the grip side `s` (±1), sunk by `sink`. */
function conform(g: THREE.BufferGeometry, rings: LoftRing[], s: number, sink: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const xs = gripSurfaceX(rings, p.getY(i), p.getZ(i));
    p.setX(i, s * (xs - sink + p.getX(i)));
  }
  p.needsUpdate = true;
  if (s < 0) { // mirrored: restore outward winding
    const idx = g.index;
    if (idx) { const a = idx.array as Uint16Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
    else {
      for (const key of Object.keys(g.attributes)) {
        const at = g.attributes[key] as THREE.BufferAttribute, sz = at.itemSize, arr = at.array as Float32Array;
        for (let i = 0; i < at.count; i += 3) for (let c = 0; c < sz; c++) { const t = arr[(i + 1) * sz + c]; arr[(i + 1) * sz + c] = arr[(i + 2) * sz + c]; arr[(i + 2) * sz + c] = t; }
      }
    }
  }
  g.computeVertexNormals();
  return g;
}
/** A flat 2D outline ([u, v], v up the grip) placed on the grip side, rotated by the rake. */
export function inlay(k: K, fin: string, rings: LoftRing[], outline: P[], holes: P[][], cz: number, cy: number, scale: number, rake: number, t = 0.0014) {
  const toZY = (pts: P[]) => pts.map(([u, v, r]) => {
    const zz = u * Math.cos(rake) - v * Math.sin(rake), yy = u * Math.sin(rake) + v * Math.cos(rake);
    return [cz + zz * scale, cy + yy * scale, (r ?? 0) * scale] as P;
  });
  for (const s of [-1, 1]) {
    const g = profile(toZY(outline), t, { x: t / 2, holes: holes.map(toZY), bevel: Math.min(0.0004, t * 0.3), curve: 3 });
    k.add(fin, conform(g.index ? g.toNonIndexed() : g, rings, s, t * 0.45));
  }
}

// ------------------------------------------------------------------------------ cylinders
export interface CylSpec {
  cy: number; R: number; z0: number; z1: number; chambers: number; rp: number; rc: number;
  flute?: { rf: number; depth: number; z0: number; z1: number };
  notch?: { z0: number; z1: number; depth: number; lead?: boolean };
  fin: string;
  a0?: number; // angle of chamber 0 (top = PI/2, on the bore line)
}
const chamberHoles = (c: CylSpec, rc: number, seg = 14): P[][] =>
  Array.from({ length: c.chambers }, (_, i) => { const [x, y] = chamberAt(c.cy, c.rp, (c.a0 ?? Math.PI / 2) + (i / c.chambers) * Math.PI * 2); return ngon(x, y, rc, seg); });

/** Cylinder body: front band, fluted (or plain) middle, notched bolt band, rear band; chambers cut through. */
export function cylinderBody(k: K, c: CylSpec, into: THREE.Object3D) {
  const a0 = c.a0 ?? Math.PI / 2;
  const circle = (r: number, n = 60) => ngon(0, c.cy, r, n);
  const L = c.z1 - c.z0, bev = 0.0009;
  const fz0 = c.flute?.z0 ?? c.z0 + L * 0.12, fz1 = c.flute?.z1 ?? c.z1 - L * 0.32;
  const nz0 = c.notch?.z0 ?? c.z1 - L * 0.3, nz1 = c.notch?.z1 ?? c.z1 - L * 0.12;
  // front band
  k.add(c.fin, section(circle(c.R), c.z0, fz0 + 0.0016, { holes: chamberHoles(c, c.rc), bevel: bev }), into);
  // middle: true concave flutes between the chambers (or plain)
  const mid = c.flute ? flutedOutline(c.cy, c.R, c.chambers, c.flute.rf, c.R - c.flute.depth + c.flute.rf, a0, 96) : circle(c.R);
  k.add(c.fin, section(mid, fz0, Math.max(nz0, fz1) + 0.0016, { holes: chamberHoles(c, c.rc + 0.00012, 10), bevel: 0.0005 }), into);
  if (c.flute && fz1 < nz0 - 0.001) k.add(c.fin, section(circle(c.R), fz1 - 0.0016, nz0 + 0.0016, { holes: chamberHoles(c, c.rc + 0.00006, 10), bevel: 0.0004 }), into);
  // bolt band: stop notches cut over each chamber (and the lead-in groove a single action drags)
  const notch: P[] = [];
  const nd = c.notch?.depth ?? 0.0011, n = 108;
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2;
    let r = c.R;
    for (let j = 0; j < c.chambers; j++) {
      let da = phi - (a0 + (j / c.chambers) * Math.PI * 2);
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 0.085) r = c.R - nd;
    }
    notch.push([Math.cos(phi) * r, c.cy + Math.sin(phi) * r]);
  }
  k.add(c.fin, section(notch, nz0, nz1, { holes: chamberHoles(c, c.rc + 0.00003, 10), bevel: 0.0004 }), into);
  if (c.notch?.lead) {
    // lead-in grooves: shallow tracks ahead of each notch (rotation direction)
    for (let j = 0; j < c.chambers; j++) {
      const a = a0 + (j / c.chambers) * Math.PI * 2 + 0.16;
      k.add('blued', box(0.0018, 0.0004, (nz1 - nz0) * 0.7, 0, 0, 0, 0.0001).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (c.R - 0.00005), c.cy + Math.sin(a) * (c.R - 0.00005), (nz0 + nz1) / 2), into);
    }
  }
  // rear band
  k.add(c.fin, section(circle(c.R), nz1 - 0.0016, c.z1, { holes: chamberHoles(c, c.rc - 0.00005), bevel: bev }), into);
  // chamber throats: dark discs behind the bullet noses
}

/** Cartridges: one part per chamber (brass case, rim and primer; bullet nose visible in the chamber mouth). */
export function cartridges(k: K, c: CylSpec, into: THREE.Object3D, o: { rim: number; rimT: number; caseZ0: number; noseZ: number; nose: 'flat' | 'round' | 'hollow'; bullet: 'lead' | 'copper' }) {
  const a0 = c.a0 ?? Math.PI / 2;
  const out: THREE.Object3D[] = [];
  for (let i = 0; i < c.chambers; i++) {
    const [x, y] = chamberAt(c.cy, c.rp, a0 + (i / c.chambers) * Math.PI * 2);
    const part = sub(k, 'round' + i, V(x, y, c.z1), into);
    const rr = c.rc - 0.00025;
    const rear = c.z1 + o.rimT;
    // case: primer pocket ring, rim, extractor groove, body
    k.add('brass', lt([[0, rear - 0.0002], [0.0021, rear - 0.0002], [0.0022, rear], [o.rim, rear], [o.rim, rear - o.rimT], [rr * 0.9, rear - o.rimT - 0.0004], [rr, rear - o.rimT - 0.0012], [rr, o.caseZ0], [rr * 0.96, o.caseZ0 - 0.0006], [0, o.caseZ0 - 0.0006]], y, x, 14), part);
    k.add('bare', lt([[0, rear + 0.00005], [0.00195, rear + 0.00005], [0.00195, rear - 0.0003], [0, rear - 0.0003]], y, x, 12), part);
    // bullet: ogive / semi-wadcutter / hollow point
    const bz0 = o.caseZ0 - 0.0005, bz1 = o.noseZ, r0 = rr * 0.97;
    const pts: [number, number][] = o.nose === 'round'
      ? [[0, bz1], [r0 * 0.45, bz1 + 0.0006], [r0 * 0.8, bz1 + 0.002], [r0, bz1 + 0.0045], [r0, bz0], [0, bz0]]
      : o.nose === 'hollow'
        ? [[0, bz1 + 0.0018], [r0 * 0.35, bz1 + 0.0016], [r0 * 0.38, bz1], [r0 * 0.75, bz1 + 0.0004], [r0, bz1 + 0.0028], [r0, bz0], [0, bz0]]
        : [[0, bz1], [r0 * 0.62, bz1], [r0 * 0.72, bz1 + 0.0016], [r0, bz1 + 0.0036], [r0, bz0], [0, bz0]];
    k.add(o.bullet === 'copper' ? 'copper' : 'lead', lt(pts, y, x, 12), part);
    out.push(part);
  }
  return out;
}

/** Ejector star / extractor (sits in the rear face of the cylinder, petals under the rims) + ratchet. */
function extractorStar(k: K, c: CylSpec, into: THREE.Object3D, z: number, fin = 'bare') {
  const a0 = c.a0 ?? Math.PI / 2, n = 96;
  const outline: P[] = [];
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2;
    let r = c.rp - c.rc * 0.35;
    for (let j = 0; j < c.chambers; j++) {
      let da = phi - (a0 + (j / c.chambers) * Math.PI * 2);
      da = Math.atan2(Math.sin(da), Math.cos(da));
      r = Math.max(r, c.rp + c.rc * 0.25 - Math.abs(da) * c.rp * 0.9);
    }
    outline.push([Math.cos(phi) * r, c.cy + Math.sin(phi) * r]);
  }
  k.add(fin, section(outline, z - 0.0016, z, { holes: chamberHoles(c, c.rc * 0.86, 12), bevel: 0.0003 }), into);
  // ratchet: saw-toothed hub the hand indexes
  const teeth: P[] = [];
  for (let i = 0; i < c.chambers * 6; i++) {
    const u = i / (c.chambers * 6), saw = (i % 6) / 6;
    const phi = a0 + u * Math.PI * 2;
    const r = 0.0034 + 0.0013 * saw;
    teeth.push([Math.cos(phi) * r, c.cy + Math.sin(phi) * r]);
  }
  k.add(fin, section(teeth, z - 0.0005, z + 0.0012, { bevel: 0.0002 }), into);
}

/** Curved cradle under the cylinder: the window floor rises in a concave arc that follows the cylinder,
 *  so the frame reads as forged around it instead of a flat-floored box. `left`: also on the left side
 *  (swing-out guns keep the crane side flat so the cylinder can swing out). */
export function cradle(k: K, fin: string, W: number, floor: number, cy: number, R: number, z0: number, z1: number, left: boolean) {
  const rr = R + 0.0009, pts: P[] = [];
  const xs = left ? -W / 2 : 0;
  pts.push([W / 2, floor]);
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const x = W / 2 - (i / n) * (W / 2 - xs);
    const y = Math.max(floor, cy - Math.sqrt(Math.max(0, rr * rr - x * x)));
    pts.push([x, y]);
  }
  pts.push([xs, floor]);
  // drop duplicate floor points where the arc touches the floor
  const clean = pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1][0]) > 1e-6 || Math.abs(p[1] - pts[i - 1][1]) > 1e-6);
  k.add(fin, section(clean, z0 + 0.0004, z1 - 0.0004, { bevel: 0.0005 }));
}

// ================================================================================ DRIFTER
/** Drifter .357 — double-action swing-out: vented rib, full underlug, adjustable rear sight, worn
 *  hot blue, dark walnut target grips with finger grooves. Speedloader reload. */
export function drifter(k: K): RevolverOut {
  const B = 'gunBlue';
  const W = 0.031, cy = -0.0125, R = 0.0186, rp = 0.0125, rc = 0.0049;
  const zf = -0.0125, zm = -0.1125;
  const ys = 0.0215, zRear = 0.0565;
  // ---- frame: front post, bottom strap, recoil shield, hammer housing; window cut through
  k.add(B, profile([[zf, 0.0105, 0.003], [zf, -0.004], [0.0002, -0.004], [0.0002, 0.0105]], W, { bevel: 0.0024 }));
  k.add(B, profile([
    [0.0002, -0.0322, 0.0012], [0.0432, -0.0322, 0.0012], [0.0432, 0.0105], [0.0575, 0.0105, 0.003], [0.0640, 0.0062, 0.004], [0.0642, -0.004, 0.006],
    [0.0612, -0.020, 0.008], [0.0545, -0.034, 0.006], [0.0452, -0.0385, 0.003], [0.0002, -0.0385],
  ], W, { bevel: 0.0024 }));
  cradle(k, B, W, -0.0322, cy, R, 0.0002, 0.0432, false);
  // topstrap with a rounded crown; frame shoulders flow into it
  const ts: P[] = [[-0.0092, 0.0070], [0.0092, 0.0070], [0.0092, 0.0112, 0.0035], [0.0055, 0.0150, 0.004], [-0.0055, 0.0150, 0.004], [-0.0092, 0.0112, 0.0035]];
  k.add(B, section(ts, zf, 0.0625, { bevel: 0.0012, curve: 5 }));
  for (const s of [-1, 1]) k.add(B, profile([[zf + 0.002, 0.0072], [0.062, 0.0072], [0.062, 0.0108, 0.003], [zf + 0.002, 0.0108, 0.002]], 0.0066, { x: s * 0.0108, bevel: 0.0024 }));
  // grip frame (inside the target grips; its top shows above them)
  k.add(B, profile([[0.0455, -0.036], [0.0495, -0.052, 0.006], [0.0585, -0.098, 0.01], [0.0745, -0.103, 0.006], [0.0705, -0.058, 0.012], [0.0645, -0.016, 0.008], [0.0610, -0.020]], 0.019, { bevel: 0.002 }));
  // trigger guard, one with the frame
  k.add(B, profile([[0.002, -0.0380], [-0.0012, -0.0455, 0.004], [0.002, -0.0645, 0.011], [0.0205, -0.0702, 0.011], [0.0405, -0.0662, 0.009], [0.0482, -0.050, 0.007], [0.0472, -0.0380]], 0.0106, {
    holes: [[[0.0045, -0.0402], [0.0032, -0.0462, 0.003], [0.0062, -0.0602, 0.0075], [0.0205, -0.0652, 0.0075], [0.0362, -0.0622, 0.0065], [0.0425, -0.0502, 0.0045], [0.0425, -0.0402]]], bevel: 0.0014,
  }));
  // cylinder release latch (left), side plate screws (right), crane screw
  k.add(B, profile([[0.0465, -0.0005], [0.0598, -0.0005], [0.0606, 0.0045, 0.0018], [0.0465, 0.0045, 0.0018]], 0.0028, { x: -W / 2 - 0.0011, bevel: 0.0006 }));
  for (let i = 0; i < 6; i++) k.add('blued', box(0.0008, 0.0042, 0.0007, -W / 2 - 0.0026, 0.002, 0.0485 + i * 0.0019, 0.0002));
  screw(k, B, 1, -0.0255, 0.0505, W / 2);
  screw(k, B, 1, 0.0006, 0.0585, W / 2);
  screw(k, B, 1, -0.0262, -0.0066, W / 2, 0.0021);
  // ---- barrel: one forging — lathed tube, vented rib, full underlug
  k.add(B, lt([[0.0047, zf], [0.0093, zf], [0.0093, zf - 0.0015], [0.0088, zf - 0.0095], [0.0084, zm + 0.0045], [0.0083, zm + 0.0008], [0.0068, zm], [0.0047, zm + 0.0008], [0.0047, zf]], 0, 0, 26));
  boreDisc(k, 0, 0, zm + 0.012, 0.0047);
  const vents: P[][] = [];
  for (let i = 0; i < 4; i++) { const c = zf - 0.022 - i * 0.0205; vents.push([[c + 0.0062, 0.0094, 0.0016], [c - 0.0062, 0.0094, 0.0016], [c - 0.0062, 0.0137, 0.0016], [c + 0.0062, 0.0137, 0.0016]]); }
  k.add(B, profile([[zf, 0.0062], [zm + 0.0035, 0.0062], [zm + 0.0018, 0.0112, 0.002], [zm + 0.0042, 0.0158], [zf, 0.0158]], 0.0068, { holes: vents, bevel: 0.0009 }));
  k.add(B, profile([[zf, -0.0035], [zm + 0.0065, -0.0035], [zm + 0.0018, -0.0095, 0.005], [zm + 0.0034, -0.0262, 0.007], [zm + 0.012, -0.0300, 0.005], [zf, -0.0300]], 0.0172, { bevel: 0.0034, curve: 5 }));
  // ramp front sight with a red insert; rear: adjustable sight on the topstrap
  k.add(B, profile([[zm + 0.016, 0.0156], [zm + 0.0098, ys], [zm + 0.0062, ys], [zm + 0.0052, 0.0156]], 0.0032, { bevel: 0.0004 }));
  k.mesh(new THREE.PlaneGeometry(0.0024, 0.0060).rotateX(-0.76).translate(0, 0.01862, zm + 0.0131), paintRed(), k.root); // red insert on the ramp
  k.add(B, profile([[0.0448, 0.0148], [0.0628, 0.0148], [0.0634, 0.0168, 0.0012], [0.0612, 0.0178], [0.0448, 0.0172, 0.001]], 0.0118, { bevel: 0.0007 }));
  rearBlade(k, B, zRear, ys, 0.0176, 0.0032, 0.0046, 0.0035);
  k.add('blued', pin(0.0016, 0.004, 0.0072, 0.0198, zRear, 10)); // windage screw
  k.add('blued', lt([[0, 0], [0.0018, 0], [0.0018, 0.0012], [0, 0.0012]], 0, 0, 12).rotateX(-Math.PI / 2).translate(0, 0.0175, 0.0478)); // elevation screw
  // ---- crane + cylinder + ejector + rounds
  const crane = k.part('crane', { x: -0.0105, y: -0.0300, z: 0 });
  k.add(B, profile([[zf, -0.0040], [0, -0.0040], [0, -0.0385], [zf, -0.0385, 0.003]], W, { bevel: 0.0022 }), crane);
  k.add(B, rod(0.0042, -0.0005, 0.0005, cy, 0, 16), crane); // crane hub in the window front
  const cylSpec: CylSpec = { cy, R, z0: 0.0010, z1: 0.0420, chambers: 6, rp, rc, fin: B, flute: { rf: 0.0041, depth: 0.0024, z0: 0.0062, z1: 0.0290 }, notch: { z0: 0.0298, z1: 0.0352, depth: 0.0011 } };
  const cyl = sub(k, 'cylinder', V(0, cy, 0.0215), crane);
  cylinderBody(k, cylSpec, cyl);
  const ej = sub(k, 'ejector', V(0, cy, 0.0420), cyl);
  extractorStar(k, cylSpec, ej, 0.0423);
  k.add('bare', rod(0.0026, 0.001, -0.050, cy, 0, 12), ej);
  k.add('bare', lt([[0, -0.0565], [0.0026, -0.0566], [0.0034, -0.0558], [0.0034, -0.0508], [0.0026, -0.050], [0, -0.050]], cy, 0, 14), ej);
  const rounds = cartridges(k, cylSpec, ej, { rim: 0.0055, rimT: 0.0011, caseZ0: 0.0102, noseZ: 0.0042, nose: 'flat', bullet: 'lead' });
  for (let i = 0; i < 6; i++) { const [x, y] = chamberAt(cy, rp, Math.PI / 2 + (i / 6) * Math.PI * 2); boreDisc(k, x, y, 0.016, rc * 0.95, cyl); }
  // ---- hammer (double action: rests down), trigger
  const hammer = k.part('hammer', { x: 0, y: -0.0035, z: 0.0600 });
  k.add(B, profile([[0.0566, -0.0080], [0.0566, 0.0090], [0.0584, 0.0128, 0.002], [0.0665, 0.0152, 0.004], [0.0785, 0.0166, 0.004], [0.0875, 0.0146, 0.0025], [0.0858, 0.0098, 0.002], [0.0742, 0.0078, 0.004], [0.0672, 0.0000, 0.004], [0.0652, -0.0085, 0.003]], 0.0074, { bevel: 0.0011 }), hammer);
  k.define('spur', 'drifter:spur', { color: 0x15181e, metalness: 0.92, roughness: 0.36, wearColor: 0x9aa0a8, wear: 0.8, grime: 0.35, scratches: 0.4, grain: 0.3, scale: 11, checker: 1, pitch: 2.2 });
  k.add('spur', box(0.0118, 0.0022, 0.0165, 0, 0, 0, 0.0008).rotateX(-0.08).translate(0, 0.0158, 0.0792), hammer);
  k.add('casehard', pin(0.0017, W + 0.001, 0, -0.0035, 0.0600, 12));
  const trigger = k.part('trigger', { x: 0, y: -0.0395, z: 0.0160 });
  k.add(B, profile([[0.0128, -0.0380], [0.0118, -0.0462], [0.0136, -0.0562, 0.004], [0.0176, -0.0612, 0.003], [0.0206, -0.0596], [0.0190, -0.0522, 0.005], [0.0196, -0.0430], [0.0202, -0.0380]], 0.0096, { bevel: 0.0012 }), trigger);
  k.in(k.root);
  // ---- walnut target grips: finger grooves, palm swell, checkered panels, medallions
  const grooves = (s: number) => s < 0.2 || s > 0.86 ? 0 : Math.abs(Math.sin(((s - 0.2) / 0.66) * Math.PI * 3));
  const G = gripLoft({
    spine: [[0.0515, -0.0300], [0.0565, -0.0560], [0.0628, -0.0850], [0.0690, -0.1180]],
    front: (s) => 0.0118 + 0.0010 * Math.sin(s * Math.PI) - 0.0024 * grooves(s) + (s < 0.12 ? 0.0012 * (1 - s / 0.12) : 0),
    back: (s) => 0.0150 + 0.0042 * Math.sin(Math.min(1, s * 1.25) * Math.PI) + 0.0012 * s,
    half: (s) => 0.0150 + 0.0022 * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.95),
    n: 2.7, bias: -0.05,
  });
  k.define('grip', 'drifter:grip', { color: 0x2a170c, metalness: 0, roughness: 0.5, wearColor: 0x5e3c22, wear: 0.65, grime: 0.6, scratches: 0.3, grain: 0.8, scale: 8, vein: 1, checker: 1, pitch: 1.1, panel: [0.0628, -0.0760, 0.0115, 0.0245, 0.21] });
  k.add('grip', G.geo);
  inlay(k, 'gold', G.rings, ngon(0, 0, 1, 18), [], 0.0590, -0.0455, 0.0034, 0.21, 0.0009);
  inlay(k, B, G.rings, ngon(0, 0, 1, 14), [], 0.0675, -0.1035, 0.0028, 0.21, 0.0011); // grip screw escutcheon
  return {
    kind: 'revolver', trigger, hammer, cylinder: cyl,
    sight: { kind: 'iron', y: ys, zRear, zFront: zm + 0.008, relief: 0.25 },
    grip: V(0, -0.058, 0.060), fore: V(-0.02, -0.07, 0.03), hip: V(0.12, -0.09, -0.41), length: 0.235,
    muzzle: V(0, 0, zm - 0.002), eject: V(-0.02, cy, 0.05),
    revolver: {
      action: 'swing', load: 'speedloader', draw: 'roll', singleAction: false, chambers: 6, gate: null, latch: null, breakTop: null,
      crane, ejector: ej, ejectorTravel: 0.017, ejRod: null, rounds, clip: null,
      craneOpen: 1.7, gateChamber: Math.PI / 2, hammerCock: 0.62, caliber: 0.0105,
      points: { cylRear: { part: 'crane', p: localIn(k, crane, V(0, cy, 0.046)) }, gap: { part: '', p: V(0, 0.002, 0.0006) } },
    },
    handling: { kick: 0.62, rise: 2.5, roll: 0.45, side: 0.3, spring: 220, damp: 19, flash: 0.1 },
  };
}

/** Rear sight blade with a square notch whose ear tops sit on the sight line. */
export function rearBlade(k: K, fin: string, z: number, ys: number, base: number, notch: number, earW: number, depth: number, into?: THREE.Object3D) {
  const w = notch + earW * 2, nb = ys - 0.0032;
  k.add(fin, box(w, nb - base, depth, 0, (nb + base) / 2, z, 0.0004), into);
  for (const s of [-1, 1]) k.add(fin, box(earW, ys - nb, depth, s * (notch / 2 + earW / 2), (ys + nb) / 2, z, 0.0003), into);
}
let red: THREE.Material | null = null;
function paintRed() { return (red ??= gunMaterial('ramp-red', { color: 0xb3180e, metalness: 0, roughness: 0.4, wear: 0.1, grime: 0.15, scratches: 0, grain: 0.2, emissive: 0x3a0503, emissiveIntensity: 1 })); }

// ============================================================================= UNDERTAKER
/** Undertaker .44 — single-action, loading gate: blackened steel, unfluted heavy cylinder,
 *  case-coloured hammer / trigger / gate, aged brass guard and backstrap, oxblood plow-handle grip
 *  with carved bone skulls. Loaded one round at a time through the gate. */
export function undertaker(k: K): RevolverOut {
  const B = 'blackened';
  const W = 0.0330, cy = -0.0137, R = 0.0206, rp = 0.0137, rc = 0.0058;
  const zf = -0.0140, zm = -0.1540, ys = 0.0135, zRear = 0.0505;
  const phiG = -0.36; // loading gate chamber (right, a little below the axis)
  // ---- frame (side profile; cylinder window runs back through the recoil-shield zone)
  k.add(B, profile([
    [zf, 0.0092, 0.004], [0.0002, 0.0092], [0.0002, -0.0352, 0.0014], [0.0526, -0.0352], [0.0526, 0.0092], [0.0590, 0.0092, 0.003], [0.0632, 0.0066, 0.004],
    [0.0642, -0.0020, 0.005], [0.0620, -0.0180, 0.008], [0.0532, -0.0360, 0.006], [0.0440, -0.0420, 0.003], [-0.0080, -0.0420, 0.006], [zf, -0.0320, 0.004],
  ], W, { bevel: 0.0026 }));
  cradle(k, B, W, -0.0352, cy, R, 0.0002, 0.0426, true);
  // recoil shield: front section with the loading notch opening to the right
  const [gx, gy] = chamberAt(cy, rp, phiG);
  const nr = rc + 0.0008, ylo = gy - nr, yhi = gy + nr;
  const notchPath: P[] = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 - (i / 12) * Math.PI; notchPath.push([gx + Math.cos(a) * nr, gy + Math.sin(a) * nr]); }
  k.add(B, section([[-W / 2, -0.0352], [W / 2, -0.0352], [W / 2, ylo], ...notchPath, [W / 2, yhi], [W / 2, 0.0068], [-W / 2, 0.0068]], 0.0426, 0.0526, { bevel: 0.0008 }));
  // topstrap: full-length sighting groove (the rear sight of a single action)
  const ts: P[] = [[-0.0098, 0.0070], [0.0098, 0.0070], [0.0098, 0.0100, 0.003], [0.0066, ys, 0.0016], [0.0017, ys], [0.0017, ys - 0.0024], [-0.0017, ys - 0.0024], [-0.0017, ys], [-0.0066, ys, 0.0016], [-0.0098, 0.0098, 0.003]];
  k.add(B, section(ts, zf + 0.0004, zRear + 0.0010, { bevel: 0.0008, curve: 4 }));
  for (const s of [-1, 1]) k.add(B, profile([[zf + 0.002, 0.0062], [0.054, 0.0062], [0.054, 0.0098, 0.002], [zf + 0.002, 0.0098, 0.002]], 0.0068, { x: s * 0.0121, bevel: 0.0016 }));
  // base pin through the frame front, its latch screw on the left
  k.add('bare', lt([[0, zf - 0.0085], [0.0028, zf - 0.0086], [0.0042, zf - 0.0078], [0.0042, zf - 0.0012], [0.0030, zf], [0, zf]], cy, 0, 18));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add('bare', box(0.0006, 0.0006, 0.0055, Math.cos(a) * 0.0042, cy + Math.sin(a) * 0.0042, zf - 0.0045, 0.0001)); }
  screw(k, 'casehard', -1, cy, -0.0080, -W / 2, 0.0026);
  screw(k, 'casehard', -1, -0.0300, 0.0300, -W / 2);
  screw(k, 'casehard', -1, -0.0200, 0.0520, -W / 2);
  screw(k, 'casehard', -1, -0.0010, 0.0600, -W / 2, 0.0021);
  // ---- barrel: round, crowned, with the ejector housing alongside (stud + web to the barrel)
  k.add(B, lt([[0.0055, zf], [0.0100, zf], [0.0100, zf - 0.0045], [0.0097, zf - 0.0060], [0.0095, zm + 0.004], [0.0093, zm + 0.0008], [0.0074, zm], [0.0055, zm + 0.0010], [0.0055, zf]], 0, 0, 28));
  boreDisc(k, 0, 0, zm + 0.014, 0.0055);
  const hx = gx, hy = gy, hz0 = zf - 0.002, hz1 = zf - 0.096;
  k.add(B, lt([[0.0026, hz0], [0.0046, hz0], [0.0046, hz1 + 0.006], [0.0040, hz1 + 0.001], [0.0026, hz1], [0.0026, hz0]], hy, hx, 18));
  // solid web from the barrel to the housing (no daylight between them)
  const hd = Math.hypot(hx, hy);
  const web = box(0.0068, hd - 0.0060, Math.abs(hz1 - hz0) - 0.006, 0, 0, 0, 0.0014).rotateZ(Math.atan2(hy, hx) - Math.PI / 2).translate(hx * 0.5, hy * 0.5, (hz0 + hz1) / 2 + 0.001);
  k.add(B, web);
  k.add('casehard', lt([[0, 0], [0.0030, 0], [0.0030, 0.0016], [0.0022, 0.0026], [0, 0.0028]], 0, 0, 14).rotateY(Math.PI / 2).translate(hx + 0.0040, hy - 0.0014, hz1 + 0.012)); // housing screw
  // half-moon front blade, peak on the sight line
  k.add(B, profile([[zm + 0.0175, 0.0088], [zm + 0.0145, 0.0104, 0.003], [zm + 0.0100, ys, 0.0016], [zm + 0.0078, ys], [zm + 0.0052, 0.0088]], 0.0026, { bevel: 0.0004, curve: 5 }));
  // ---- cylinder (unfluted, notched with lead-ins), rounds, no extractor star (gate loading)
  const cylSpec: CylSpec = { cy, R, z0: 0.0010, z1: 0.0412, chambers: 6, rp, rc, fin: B, notch: { z0: 0.0300, z1: 0.0352, depth: 0.0012, lead: true } };
  const cyl = k.part('cylinder', { x: 0, y: cy, z: 0.0211 });
  cylinderBody(k, cylSpec, cyl);
  k.add(B, rod(0.0050, 0.0412, 0.0420, cy, 0, 18), cyl); // hub
  const rounds = cartridges(k, cylSpec, cyl, { rim: 0.0066, rimT: 0.0012, caseZ0: 0.0090, noseZ: 0.0032, nose: 'round', bullet: 'lead' });
  for (let i = 0; i < 6; i++) { const [x, y] = chamberAt(cy, rp, Math.PI / 2 + (i / 6) * Math.PI * 2); boreDisc(k, x, y, 0.016, rc * 0.95, cyl); }
  k.in(k.root);
  // ---- loading gate: fills the notch, hinged at its lower outer edge, swings out to the right
  const gate = k.part('gate', { x: W / 2 - 0.0010, y: ylo + 0.0004, z: 0.0476 });
  const gatePath: P[] = [[W / 2 - 0.0002, ylo + 0.0003]];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 - (i / 12) * Math.PI; gatePath.push([gx + Math.cos(a) * (nr - 0.0003), gy + Math.sin(a) * (nr - 0.0003)]); }
  gatePath.push([W / 2 - 0.0002, yhi - 0.0003]);
  // the gate's inner face is cut back to the chamber circle so a case can pass when it is open
  k.add('casehard', section(gatePath.map(([x, y]) => [x, y] as P).concat([]), 0.0428, 0.0524, { bevel: 0.0005 }).translate(0, 0, 0), gate);
  for (let i = 0; i < 5; i++) k.add('casehard', box(0.0005, 0.0050, 0.0006, W / 2 + 0.0001, gy, 0.0446 + i * 0.0016, 0.0001), gate); // thumb serrations
  k.in(k.root);
  // ---- ejector rod (slides back through the housing to punch a case out of the gate chamber)
  const ejRod = k.part('ejRod', { x: hx, y: hy, z: hz1 });
  k.add('bare', rod(0.0022, hz1 + 0.004, hz0 - 0.004, hy, hx, 10), ejRod);
  k.add('casehard', lt([[0, 0], [0.0036, 0], [0.0036, 0.0022], [0.0024, 0.0034], [0, 0.0036]], 0, 0, 16).rotateY(Math.PI / 2).translate(hx + 0.0042, hy, hz1 + 0.007), ejRod); // crescent button
  k.add('casehard', box(0.0040, 0.0020, 0.0030, hx + 0.0026, hy, hz1 + 0.007, 0.0004), ejRod);
  k.in(k.root);
  // ---- hammer: single action, modelled cocked (rest pose); fires by falling forward
  const hp = { y: -0.0060, z: 0.0580 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  const hg = profile([[0.0532, -0.0045], [0.0532, 0.0090], [0.0560, 0.0140, 0.003], [0.0640, 0.0176, 0.004], [0.0760, 0.0232, 0.005], [0.0852, 0.0247, 0.004], [0.0858, 0.0208, 0.003], [0.0742, 0.0166, 0.006], [0.0672, 0.0082, 0.005], [0.0652, -0.0040], [0.0592, -0.0112, 0.004]], 0.0080, { bevel: 0.0012, curve: 5 });
  hg.translate(0, -hp.y, -hp.z).rotateX(0.66).translate(0, hp.y, hp.z);
  k.add('casehard', hg, hammer);
  k.define('spurSA', 'undertaker:spur', { color: 0x3a3a3e, metalness: 0.9, roughness: 0.4, wearColor: 0x7e8186, wear: 0.25, grime: 0.4, scratches: 0.3, grain: 0.4, scale: 9, mottle: 0.7, checker: 1, pitch: 2.4 });
  const sp = box(0.0084, 0.0016, 0.0105, 0, 0, 0, 0.0005).rotateX(-0.18).translate(0, 0.0242, 0.0802);
  sp.translate(0, -hp.y, -hp.z).rotateX(0.66).translate(0, hp.y, hp.z);
  k.add('spurSA', sp, hammer);
  k.add('casehard', pin(0.0019, W + 0.001, 0, hp.y, hp.z, 12));
  const trigger = k.part('trigger', { x: 0, y: -0.0405, z: 0.0180 });
  k.add('casehard', profile([[0.0150, -0.0400], [0.0142, -0.0490], [0.0160, -0.0590, 0.004], [0.0198, -0.0636, 0.0025], [0.0212, -0.0620], [0.0196, -0.0540, 0.005], [0.0196, -0.0440], [0.0200, -0.0400]], 0.0060, { bevel: 0.0010 }), trigger);
  k.add('casehard', pin(0.0016, W + 0.001, 0, -0.0405, 0.0180, 10));
  k.in(k.root);
  // ---- aged brass trigger guard (oval) and backstrap
  k.add('brass', profile([[0.0040, -0.0418], [0.0010, -0.0490, 0.004], [0.0050, -0.0670, 0.011], [0.0230, -0.0730, 0.011], [0.0420, -0.0680, 0.009], [0.0478, -0.0500, 0.006], [0.0452, -0.0418]], 0.0098, {
    holes: [[[0.0062, -0.0430], [0.0036, -0.0498, 0.003], [0.0074, -0.0638, 0.008], [0.0230, -0.0684, 0.008], [0.0388, -0.0646, 0.007], [0.0428, -0.0500, 0.004], [0.0408, -0.0430]]], bevel: 0.0014,
  }));
  screw(k, 'brass', -1, -0.0420, 0.0060, -0.0049, 0.0018);
  // ---- plow-handle grip: slim, then flaring back into the heel
  const spine: [number, number][] = [[0.0520, -0.0330], [0.0572, -0.0600], [0.0640, -0.0880], [0.0760, -0.1110]];
  const G = gripLoft({
    spine,
    front: (s) => 0.0112 + 0.0016 * Math.sin(s * Math.PI * 0.9) + (s > 0.8 ? (s - 0.8) * 0.006 : 0),
    back: (s) => 0.0122 + 0.0012 * Math.sin(s * Math.PI) + 0.0062 * Math.pow(Math.max(0, s - 0.55) / 0.45, 2),
    half: (s) => 0.0142 + 0.0010 * Math.sin(s * Math.PI),
    n: 2.35,
  });
  k.add('oxblood', G.geo);
  // backstrap: brass strip wrapping the back of the grip, from the frame to the butt
  const back: P[] = [], inner: P[] = [];
  const curve = new THREE.CatmullRomCurve3(spine.map(([z, y]) => V(0, y, z)), false, 'centripetal');
  for (let i = 0; i <= 16; i++) {
    const s = i / 16, p = curve.getPointAt(s), t = curve.getTangentAt(s);
    const up = new THREE.Vector3().crossVectors(t, X).normalize();
    const bk = 0.0122 + 0.0012 * Math.sin(s * Math.PI) + 0.0062 * Math.pow(Math.max(0, s - 0.55) / 0.45, 2);
    back.push([p.z + up.z * (bk + 0.0016), p.y + up.y * (bk + 0.0016)]);
    inner.push([p.z + up.z * (bk - 0.0030), p.y + up.y * (bk - 0.0030)]);
  }
  k.add('brass', profile([[0.0600, -0.0030], ...back, ...inner.reverse(), [0.0560, -0.0060]], 0.0118, { bevel: 0.0015, curve: 4 }));
  screw(k, 'brass', 1, -0.0080, 0.0640, 0.0062, 0.0019);
  // carved bone skulls inlaid in both sides of the grip
  const skull: P[] = [[0, 1.0], [0.42, 0.93], [0.66, 0.68], [0.71, 0.32], [0.6, 0.06], [0.5, -0.08], [0.43, -0.26], [0.38, -0.5], [0.2, -0.6], [0, -0.62], [-0.2, -0.6], [-0.38, -0.5], [-0.43, -0.26], [-0.5, -0.08], [-0.6, 0.06], [-0.71, 0.32], [-0.66, 0.68], [-0.42, 0.93]];
  const eye = (cx: number): P[] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [cx + Math.cos(a) * 0.19, 0.27 + Math.sin(a) * 0.16] as P; });
  const holes: P[][] = [eye(-0.27), eye(0.27), [[0, 0.1], [0.09, -0.08], [0, -0.13], [-0.09, -0.08]]];
  for (const tx of [-0.18, -0.06, 0.06, 0.18]) holes.push([[tx - 0.022, -0.27], [tx + 0.022, -0.27], [tx + 0.022, -0.44], [tx - 0.022, -0.44]]);
  inlay(k, 'bone', G.rings, skull, holes, 0.0602, -0.0705, 0.0128, 0.26, 0.0016);
  return {
    kind: 'revolver', trigger, hammer, cylinder: cyl,
    sight: { kind: 'iron', y: ys, zRear, zFront: zm + 0.0089, relief: 0.25 },
    grip: V(0, -0.058, 0.060), fore: V(-0.02, -0.07, 0.03), hip: V(0.12, -0.09, -0.42), length: 0.265,
    muzzle: V(0, 0, zm - 0.002), eject: V(gx + 0.01, gy, 0.056),
    revolver: {
      action: 'gate', load: 'single', draw: 'cock', singleAction: true, chambers: 6, gate, latch: null, breakTop: null,
      crane: null, ejector: null, ejectorTravel: 0, ejRod, rounds, clip: null,
      craneOpen: 1.35, gateChamber: phiG, hammerCock: 0.66, caliber: 0.0118,
      points: { cylRear: { part: '', p: V(gx + 0.004, gy, 0.0530) }, gap: { part: '', p: V(0, 0.002, 0.0006) } },
    },
    handling: { kick: 0.85, rise: 3.6, roll: 0.6, side: 0.35, spring: 150, damp: 14, flash: 0.13 },
  };
}

// ============================================================================== SOVEREIGN
/** Sovereign .45 — 8-shot N-frame swing-out: bright engraved nickel, tapered barrel under a solid
 *  serrated rib with a full ejector shroud, gold bands and bead, case-coloured target hammer,
 *  rosewood square-butt grip with checkering and a gold crest. Full moon clip reload. */
export function sovereign(k: K): RevolverOut {
  const E = 'engraved';
  const W = 0.0345, cy = -0.0152, R = 0.0226, rp = 0.0154, rc = 0.0053;
  const zf = -0.0140, zm = -0.1660, ys = 0.0232, zRear = 0.0605;
  // ---- N-frame (sweeping rear, integral guard)
  k.add(E, profile([[zf, 0.0118, 0.004], [zf, -0.0060], [0.0002, -0.0060], [0.0002, 0.0118]], W, { bevel: 0.0026 }));
  k.add(E, profile([
    [0.0002, -0.0390, 0.0014], [0.0464, -0.0390, 0.0014], [0.0464, 0.0118], [0.0618, 0.0118, 0.004], [0.0688, 0.0070, 0.005], [0.0692, -0.0040, 0.007],
    [0.0660, -0.0210, 0.009], [0.0585, -0.0372, 0.007], [0.0485, -0.0460, 0.003], [0.0002, -0.0460],
  ], W, { bevel: 0.0026 }));
  cradle(k, E, W, -0.0390, cy, R, 0.0002, 0.0464, false);
  const ts: P[] = [[-0.0102, 0.0084], [0.0102, 0.0084], [0.0102, 0.0124, 0.0035], [0.0062, 0.0168, 0.004], [-0.0062, 0.0168, 0.004], [-0.0102, 0.0124, 0.0035]];
  k.add(E, section(ts, zf, 0.0680, { bevel: 0.0012, curve: 5 }));
  for (const s of [-1, 1]) k.add(E, profile([[zf + 0.002, 0.0082], [0.067, 0.0082], [0.067, 0.0122, 0.003], [zf + 0.002, 0.0122, 0.002]], 0.0072, { x: s * 0.0118, bevel: 0.0018 }));
  k.add(E, profile([[0.0490, -0.0440], [0.0532, -0.0560, 0.006], [0.0610, -0.1080, 0.01], [0.0810, -0.1120, 0.006], [0.0770, -0.0620, 0.012], [0.0700, -0.0180, 0.008], [0.0660, -0.0220]], 0.0205, { bevel: 0.002 }));
  k.add(E, profile([[0.0020, -0.0455], [-0.0016, -0.0530, 0.004], [0.0020, -0.0735, 0.012], [0.0225, -0.0800, 0.012], [0.0445, -0.0757, 0.010], [0.0525, -0.0580, 0.007], [0.0512, -0.0455]], 0.0112, {
    holes: [[[0.0048, -0.0475], [0.0032, -0.0537, 0.003], [0.0066, -0.0690, 0.008], [0.0225, -0.0747, 0.008], [0.0398, -0.0713, 0.007], [0.0465, -0.0583, 0.0048], [0.0465, -0.0475]]], bevel: 0.0015,
  }));
  k.add('gold', profile([[0.0505, -0.0012], [0.0650, -0.0012], [0.0658, 0.0040, 0.0018], [0.0505, 0.0040, 0.0018]], 0.0028, { x: -W / 2 - 0.0011, bevel: 0.0006 })); // latch
  for (let i = 0; i < 7; i++) k.add('casehard', box(0.0008, 0.0040, 0.0007, -W / 2 - 0.0026, 0.0014, 0.0525 + i * 0.0018, 0.0002));
  screw(k, 'gold', 1, -0.0290, 0.0545, W / 2);
  screw(k, 'gold', 1, 0.0000, 0.0625, W / 2);
  screw(k, 'gold', 1, -0.0300, -0.0070, W / 2, 0.0021);
  screw(k, 'gold', 1, -0.0080, 0.0590, W / 2, 0.0021);
  // ---- tapered barrel, solid serrated rib, full ejector shroud, gold muzzle band
  k.add(E, lt([[0.0050, zf], [0.0104, zf], [0.0104, zf - 0.0020], [0.0100, zf - 0.0120], [0.0090, zm + 0.0060], [0.0089, zm + 0.0010], [0.0072, zm], [0.0050, zm + 0.0010], [0.0050, zf]], 0, 0, 28));
  k.add('gold', lt([[0.00905, zm + 0.0062], [0.0094, zm + 0.0060], [0.0094, zm + 0.0050], [0.00905, zm + 0.0048]], 0, 0, 28));
  boreDisc(k, 0, 0, zm + 0.014, 0.0050);
  k.add(E, profile([[zf, 0.0060], [zm + 0.0030, 0.0060], [zm + 0.0016, 0.0120, 0.002], [zm + 0.0040, 0.0176], [zf, 0.0176]], 0.0082, { bevel: 0.0012 }));
  k.define('ribTop', 'sovereign:rib', { color: 0x8f9192, metalness: 1, roughness: 0.4, wearColor: 0x8c8780, wear: 0.2, grime: 0.3, scratches: 0.2, grain: 0.4, scale: 12, checker: 1, pitch: 2.6 });
  k.add('ribTop', box(0.0058, 0.0008, Math.abs(zm - zf) - 0.02, 0, 0.0177, (zf + zm) / 2 + 0.006, 0.0002));
  k.add(E, profile([[zf, -0.0040], [zm + 0.0080, -0.0040], [zm + 0.0025, -0.0100, 0.006], [zm + 0.0060, -0.0236, 0.008], [zm + 0.0180, -0.0262, 0.006], [zf, -0.0262]], 0.0158, { bevel: 0.0036, curve: 5 }));
  // Patridge front blade with a gold bead, micrometer rear sight
  k.add(E, profile([[zm + 0.0190, 0.0175], [zm + 0.0150, 0.0185, 0.002], [zm + 0.0094, ys], [zm + 0.0064, ys], [zm + 0.0058, 0.0175]], 0.0030, { bevel: 0.0004 }));
  k.mesh(new THREE.SphereGeometry(0.0007, 12, 8).translate(0, ys - 0.0011, zm + 0.0098), gunMaterial('bead', { color: 0xd9a944, metalness: 1, roughness: 0.2, wear: 0, grime: 0, scratches: 0, grain: 0, emissive: 0x2a1a05, emissiveIntensity: 1 }), k.root);
  k.add(E, profile([[0.0500, 0.0166], [0.0690, 0.0166], [0.0698, 0.0188, 0.0012], [0.0676, 0.0198], [0.0500, 0.0190, 0.001]], 0.0126, { bevel: 0.0008 }));
  rearBlade(k, 'blued', zRear, ys, 0.0194, 0.0032, 0.0050, 0.0036);
  for (const s of [-1, 1]) k.mesh(new THREE.PlaneGeometry(0.0004, 0.0030).translate(s * 0.0021, ys - 0.0017, zRear + 0.00185), gunMaterial('outline', { color: 0xe8e4d8, metalness: 0, roughness: 0.6, wear: 0, grime: 0.2, scratches: 0, grain: 0 }), k.root);
  k.add('gold', pin(0.0017, 0.0042, 0.0078, 0.0214, zRear, 10));
  // ---- crane, cylinder (8 chambers, short flutes, gold band), moon clip + rounds
  const crane = k.part('crane', { x: -0.0118, y: -0.0345, z: 0 });
  k.add(E, profile([[zf, -0.0060], [0, -0.0060], [0, -0.0460], [zf, -0.0460, 0.003]], W, { bevel: 0.0024 }), crane);
  k.add(E, rod(0.0046, -0.0005, 0.0005, cy, 0, 16), crane);
  const cylSpec: CylSpec = { cy, R, z0: 0.0010, z1: 0.0450, chambers: 8, rp, rc, fin: E, a0: Math.PI / 2, flute: { rf: 0.0036, depth: 0.0022, z0: 0.0090, z1: 0.0285 }, notch: { z0: 0.0318, z1: 0.0372, depth: 0.0011 } };
  const cyl = sub(k, 'cylinder', V(0, cy, 0.0230), crane);
  cylinderBody(k, cylSpec, cyl);
  k.add('gold', lt([[R - 0.0003, 0.0052], [R + 0.0002, 0.0054], [R + 0.0002, 0.0062], [R - 0.0003, 0.0064]], cy, 0, 64), cyl);
  const ej = sub(k, 'ejector', V(0, cy, 0.0450), cyl);
  extractorStar(k, cylSpec, ej, 0.0453);
  k.add('bare', rod(0.0028, 0.001, -0.056, cy, 0, 12), ej);
  k.add('bare', lt([[0, -0.0625], [0.0028, -0.0626], [0.0037, -0.0617], [0.0037, -0.0565], [0.0028, -0.056], [0, -0.056]], cy, 0, 14), ej);
  // moon clip: thin blued star that carries all eight rounds out together
  const clip = sub(k, 'clip', V(0, cy, 0.0462), ej);
  const clipOut: P[] = [];
  for (let i = 0; i < 96; i++) {
    const phi = (i / 96) * Math.PI * 2;
    let r = rp - rc * 0.2;
    for (let j = 0; j < 8; j++) { let da = phi - (Math.PI / 2 + (j / 8) * Math.PI * 2); da = Math.atan2(Math.sin(da), Math.cos(da)); r = Math.max(r, rp + rc * 0.62 - Math.abs(da) * rp * 1.1); }
    clipOut.push([Math.cos(phi) * r, cy + Math.sin(phi) * r]);
  }
  k.add('blued', section(clipOut, 0.0458, 0.0464, { holes: [ngon(0, cy, 0.0042, 14), ...chamberHoles(cylSpec, rc * 0.82, 12)], bevel: 0.0001 }), clip);
  const rounds = cartridges(k, cylSpec, clip, { rim: 0.0050, rimT: 0.0009, caseZ0: 0.0120, noseZ: 0.0046, nose: 'hollow', bullet: 'copper' });
  for (let i = 0; i < 8; i++) { const [x, y] = chamberAt(cy, rp, Math.PI / 2 + (i / 8) * Math.PI * 2); boreDisc(k, x, y, 0.018, rc * 0.95, cyl); }
  // ---- target hammer (double action), gold target trigger
  const hammer = k.part('hammer', { x: 0, y: -0.0040, z: 0.0650 });
  k.add('casehard', profile([[0.0612, -0.0080], [0.0612, 0.0100], [0.0632, 0.0142, 0.002], [0.0716, 0.0170, 0.004], [0.0840, 0.0186, 0.004], [0.0940, 0.0164, 0.003], [0.0920, 0.0108, 0.002], [0.0792, 0.0090, 0.004], [0.0722, 0.0000, 0.004], [0.0702, -0.0085, 0.003]], 0.0080, { bevel: 0.0012 }), hammer);
  k.define('spurT', 'sovereign:spur', { color: 0x3a3a3e, metalness: 0.9, roughness: 0.34, wearColor: 0xa3a6aa, wear: 0.4, grime: 0.3, scratches: 0.3, grain: 0.4, scale: 9, mottle: 0.85, checker: 1, pitch: 2.4 });
  k.add('spurT', box(0.0150, 0.0024, 0.0190, 0, 0, 0, 0.0009).rotateX(-0.08).translate(0, 0.0178, 0.0850), hammer);
  k.add('gold', pin(0.0018, W + 0.001, 0, -0.0040, 0.0650, 12));
  const trigger = k.part('trigger', { x: 0, y: -0.0470, z: 0.0170 });
  k.define('trigT', 'sovereign:trigger', { color: 0xc89b3c, metalness: 1, roughness: 0.3, wearColor: 0xe6c27a, wear: 0.3, grime: 0.3, scratches: 0.2, grain: 0.3, scale: 14, checker: 0.8, pitch: 2.8 });
  k.add('trigT', profile([[0.0138, -0.0455], [0.0128, -0.0543], [0.0146, -0.0647, 0.004], [0.0190, -0.0699, 0.003], [0.0222, -0.0683], [0.0204, -0.0605, 0.005], [0.0210, -0.0505], [0.0216, -0.0455]], 0.0112, { bevel: 0.0013 }), trigger);
  k.in(k.root);
  // ---- rosewood square-butt target grip, checkered panel, gold crest
  const G = gripLoft({
    spine: [[0.0548, -0.0340], [0.0605, -0.0640], [0.0668, -0.0960], [0.0712, -0.1250]],
    front: (s) => 0.0128 + 0.0012 * Math.sin(s * Math.PI) - (s > 0.25 && s < 0.45 ? 0.0012 * Math.sin(((s - 0.25) / 0.2) * Math.PI) : 0),
    back: (s) => 0.0160 + 0.0040 * Math.sin(Math.min(1, s * 1.3) * Math.PI) + 0.0016 * s,
    half: (s) => 0.0162 + 0.0022 * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.95),
    n: (s) => 2.6 + 1.3 * s * s, bias: 0.04,
  });
  k.define('grip', 'sovereign:grip', { color: 0x47140e, metalness: 0, roughness: 0.38, wearColor: 0x7a3424, wear: 0.4, grime: 0.35, scratches: 0.2, grain: 0.7, scale: 8, vein: 0.6, checker: 1, pitch: 1.3, panel: [0.0640, -0.0810, 0.0105, 0.0235, 0.2] });
  k.add('grip', G.geo);
  const crest: P[] = [[0, 1], [0.32, 0.86], [0.62, 0.9], [0.86, 0.6], [0.8, 0.1], [0.5, -0.55], [0, -1], [-0.5, -0.55], [-0.8, 0.1], [-0.86, 0.6], [-0.62, 0.9], [-0.32, 0.86]];
  inlay(k, 'gold', G.rings, crest, [], 0.0592, -0.0480, 0.0050, 0.2, 0.0011);
  inlay(k, 'gold', G.rings, ngon(0, 0, 1, 14), [], 0.0688, -0.1095, 0.0026, 0.2, 0.0010);
  return {
    kind: 'revolver', trigger, hammer, cylinder: cyl,
    sight: { kind: 'iron', y: ys, zRear, zFront: zm + 0.0079, relief: 0.26 },
    grip: V(0, -0.064, 0.064), fore: V(-0.02, -0.075, 0.032), hip: V(0.125, -0.095, -0.43), length: 0.29,
    muzzle: V(0, 0, zm - 0.002), eject: V(-0.02, cy, 0.05),
    revolver: {
      action: 'swing', load: 'moonclip', draw: 'present', singleAction: false, chambers: 8, gate: null, latch: null, breakTop: null,
      crane, ejector: ej, ejectorTravel: 0.02, ejRod: null, rounds, clip,
      craneOpen: 1.75, gateChamber: Math.PI / 2, hammerCock: 0.6, caliber: 0.0108,
      points: { cylRear: { part: 'crane', p: localIn(k, crane, V(0, cy, 0.049)) }, gap: { part: '', p: V(0, 0.002, 0.0006) } },
    },
    handling: { kick: 0.72, rise: 2.9, roll: 0.35, side: 0.22, spring: 205, damp: 18, flash: 0.12 },
  };
}

// =============================================================================== LODESTAR
/** Lodestar .45 — Vega's top-break: long ribbed barrel hinged at the frame front, stirrup latch
 *  carrying the rear notch, automatic extractor, satin nickel with copper fittings (her trade),
 *  dark walnut round-butt grip with a gold star and a copper lanyard ring. */
export function lodestar(k: K): RevolverOut {
  const N = 'nickel';
  const W = 0.0300, cy = -0.0135, R = 0.0198, rp = 0.0135, rc = 0.0056;
  const zf = -0.0140, zm = -0.1790, ys = 0.0158, zRear = 0.0520;
  const hinge = V(0, -0.0345, -0.0060);
  // ---- lower frame (static): hinge knuckles, bottom strap, recoil shield, hammer housing, guard
  k.add(N, profile([
    [-0.0130, -0.0280, 0.004], [-0.0012, -0.0300], [0.0004, -0.0342], [0.0408, -0.0342], [0.0408, 0.0010, 0.0015], [0.0500, 0.0022, 0.002],
    [0.0575, 0.0055, 0.004], [0.0630, -0.0020, 0.006], [0.0610, -0.0200, 0.008], [0.0540, -0.0370, 0.006], [0.0440, -0.0412, 0.003], [-0.0040, -0.0412, 0.004], [-0.0130, -0.0370, 0.005],
  ], W, { bevel: 0.0024 }));
  cradle(k, N, W, -0.0342, cy, R, 0.0004, 0.0408, true);
  for (const s of [-1, 1]) k.add(N, pin(0.0040, 0.0058, s * 0.0121, hinge.y, hinge.z, 16)); // hinge knuckles
  k.add('agedCopper', pin(0.0018, W + 0.0012, 0, hinge.y, hinge.z, 12)); // hinge pin
  k.add(N, profile([[0.0462, -0.0380], [0.0500, -0.0520, 0.006], [0.0570, -0.0880, 0.01], [0.0700, -0.0960, 0.008], [0.0690, -0.0560, 0.012], [0.0628, -0.0150, 0.008], [0.0600, -0.0180]], 0.0185, { bevel: 0.002 }));
  k.add(N, profile([[0.0040, -0.0408], [0.0012, -0.0485, 0.004], [0.0050, -0.0655, 0.011], [0.0215, -0.0713, 0.011], [0.0390, -0.0665, 0.009], [0.0452, -0.0505, 0.006], [0.0440, -0.0408]], 0.0096, {
    holes: [[[0.0062, -0.0425], [0.0040, -0.0493, 0.003], [0.0076, -0.0621, 0.0075], [0.0215, -0.0667, 0.0075], [0.0356, -0.0629, 0.0065], [0.0400, -0.0505, 0.004], [0.0398, -0.0425]]], bevel: 0.0014,
  }));
  screw(k, 'agedCopper', -1, -0.0220, 0.0520, -W / 2);
  screw(k, 'agedCopper', -1, -0.0370, 0.0020, -W / 2, 0.0020);
  // ---- hinged upper: barrel, rib, topstrap extension, latch post; carries the cylinder
  const brk = k.part('breakTop', hinge);
  k.add(N, lt([[0.0056, zf + 0.0010], [0.0098, zf + 0.0010], [0.0098, zf - 0.0040], [0.0094, zf - 0.0090], [0.0090, zm + 0.0040], [0.0089, zm + 0.0008], [0.0070, zm], [0.0056, zm + 0.0010], [0.0056, zf + 0.0010]], 0, 0, 28), brk);
  boreDisc(k, 0, 0, zm + 0.014, 0.0056, brk);
  // tall rounded rib with a copper inlay line, running back as the topstrap
  const rib: P[] = [[-0.0044, 0.0040], [0.0044, 0.0040], [0.0044, 0.0094, 0.0014], [0.0030, 0.0112, 0.0014], [-0.0030, 0.0112, 0.0014], [-0.0044, 0.0094, 0.0014]];
  k.add(N, section(rib, zm + 0.0040, zf, { bevel: 0.0007 }), brk);
  k.add('agedCopper', box(0.0012, 0.0006, Math.abs(zm - zf) - 0.03, 0, 0.0113, (zm + zf) / 2 + 0.008, 0.0002), brk);
  const ts: P[] = [[-0.0090, 0.0066], [0.0090, 0.0066], [0.0090, 0.0096, 0.0026], [0.0050, 0.0122, 0.0030], [-0.0050, 0.0122, 0.0030], [-0.0090, 0.0096, 0.0026]];
  k.add(N, section(ts, zf, 0.0500, { bevel: 0.0009, curve: 5 }), brk);
  k.add(N, profile([[zf, 0.0110, 0.003], [zf, -0.0085], [0.0002, -0.0085], [0.0002, 0.0122], [zf + 0.002, 0.0122]], 0.0300, { bevel: 0.0024 }), brk); // breech face
  k.add(N, box(0.0170, 0.0050, 0.0060, 0, 0.0094, 0.0468, 0.0012), brk); // latch post the stirrup hooks over
  // barrel lug down to the hinge (the frame front of a top-break)
  k.add(N, profile([[zf, -0.0060], [-0.0012, -0.0060], [-0.0012, -0.0300], [-0.0038, -0.0372, 0.004], [-0.0082, -0.0372, 0.004], [-0.0130, -0.0280, 0.006], [zf - 0.0045, -0.0140, 0.006], [zf - 0.0045, -0.0060]], 0.0172, { bevel: 0.0026 }), brk);
  k.add(N, pin(0.0042, 0.0172, 0, hinge.y, hinge.z, 16), brk);
  k.add(N, rod(0.0036, -0.0012, 0.0006, cy, 0, 16), brk); // cylinder arbor collar
  // half-moon front blade
  k.add('agedCopper', profile([[zm + 0.0160, 0.0104], [zm + 0.0130, 0.0122, 0.003], [zm + 0.0090, ys, 0.0012], [zm + 0.0072, ys], [zm + 0.0050, 0.0104]], 0.0024, { bevel: 0.0004, curve: 4 }), brk);
  // ---- cylinder on the hinged upper; extractor star rises when the barrel tips down
  const cylSpec: CylSpec = { cy, R, z0: 0.0010, z1: 0.0398, chambers: 6, rp, rc, fin: N, flute: { rf: 0.0043, depth: 0.0026, z0: 0.0058, z1: 0.0318 }, notch: { z0: 0.0326, z1: 0.0372, depth: 0.0010 } };
  const cyl = sub(k, 'cylinder', V(0, cy, 0.0204), brk);
  cylinderBody(k, cylSpec, cyl);
  const ej = sub(k, 'ejector', V(0, cy, 0.0398), cyl);
  extractorStar(k, cylSpec, ej, 0.0401);
  k.add('bare', rod(0.0022, 0.0399, 0.0010, cy, 0, 10), ej);
  const rounds = cartridges(k, cylSpec, ej, { rim: 0.0062, rimT: 0.0011, caseZ0: 0.0110, noseZ: 0.0036, nose: 'round', bullet: 'lead' });
  for (let i = 0; i < 6; i++) { const [x, y] = chamberAt(cy, rp, Math.PI / 2 + (i / 6) * Math.PI * 2); boreDisc(k, x, y, 0.016, rc * 0.95, cyl); }
  k.in(k.root);
  // ---- stirrup latch on the frame: two cheeks hooking the topstrap, rear notch in its crown
  const latch = k.part('latch', { x: 0, y: 0.0020, z: 0.0545 });
  for (const s of [-1, 1]) k.add('agedCopper', profile([[0.0490, 0.0020], [0.0560, 0.0020], [0.0562, 0.0126, 0.002], [0.0490, 0.0130, 0.0015]], 0.0030, { x: s * 0.0074, bevel: 0.0006 }), latch);
  k.add('agedCopper', profile([[0.0488, 0.0116], [0.0562, 0.0116], [0.0562, ys - 0.0032], [0.0488, ys - 0.0032]], 0.0172, { bevel: 0.0007 }), latch);
  rearBlade(k, 'agedCopper', zRear, ys, ys - 0.0034, 0.0030, 0.0060, 0.0040, latch);
  for (let i = 0; i < 4; i++) k.add('agedCopper', box(0.0176, 0.0006, 0.0006, 0, 0.0118 + i * 0.0003, 0.0548 + i * 0.0010, 0.0001), latch);
  k.in(k.root);
  // ---- hammer (single action: modelled cocked), copper trigger
  const hp = { y: -0.0050, z: 0.0570 };
  const hammer = k.part('hammer', { x: 0, y: hp.y, z: hp.z });
  const hg = profile([[0.0532, -0.0060], [0.0532, 0.0070], [0.0556, 0.0118, 0.003], [0.0636, 0.0150, 0.004], [0.0748, 0.0196, 0.005], [0.0826, 0.0208, 0.003], [0.0830, 0.0172, 0.003], [0.0720, 0.0136, 0.006], [0.0660, 0.0060, 0.005], [0.0640, -0.0050], [0.0586, -0.0110, 0.004]], 0.0076, { bevel: 0.0012, curve: 5 });
  hg.translate(0, -hp.y, -hp.z).rotateX(0.62).translate(0, hp.y, hp.z);
  k.add('agedCopper', hg, hammer);
  k.define('spurL', 'lodestar:spur', { color: 0x6e3a22, metalness: 0.95, roughness: 0.42, wearColor: 0xb06a40, wear: 0.4, grime: 0.45, scratches: 0.3, grain: 0.5, scale: 12, checker: 1, pitch: 2.4 });
  const sp = box(0.0080, 0.0014, 0.0090, 0, 0, 0, 0.0004).rotateX(-0.12).translate(0, 0.0204, 0.0784);
  sp.translate(0, -hp.y, -hp.z).rotateX(0.62).translate(0, hp.y, hp.z);
  k.add('spurL', sp, hammer);
  k.add('agedCopper', pin(0.0018, W + 0.001, 0, hp.y, hp.z, 12));
  const trigger = k.part('trigger', { x: 0, y: -0.0400, z: 0.0160 });
  k.add('agedCopper', profile([[0.0132, -0.0390], [0.0124, -0.0478], [0.0142, -0.0572, 0.004], [0.0180, -0.0614, 0.0025], [0.0194, -0.0600], [0.0180, -0.0526, 0.005], [0.0180, -0.0430], [0.0184, -0.0390]], 0.0062, { bevel: 0.0010 }), trigger);
  k.add('agedCopper', pin(0.0016, W + 0.001, 0, -0.0400, 0.0160, 10));
  k.in(k.root);
  // ---- round-butt walnut grip, checkered panel, gold star, copper lanyard ring
  const G = gripLoft({
    spine: [[0.0500, -0.0320], [0.0548, -0.0580], [0.0600, -0.0820], [0.0640, -0.1000]],
    front: (s) => 0.0112 + 0.0014 * Math.sin(s * Math.PI) - (s > 0.7 ? (s - 0.7) * 0.004 : 0),
    back: (s) => 0.0128 + 0.0030 * Math.sin(Math.min(1, s * 1.2) * Math.PI) - (s > 0.82 ? (s - 0.82) * 0.012 : 0),
    half: (s) => 0.0146 + 0.0016 * Math.sin(s * Math.PI),
    n: 2.3,
  });
  k.define('grip', 'lodestar:grip', { color: 0x2c180c, metalness: 0, roughness: 0.46, wearColor: 0x6a4428, wear: 0.6, grime: 0.55, scratches: 0.3, grain: 0.8, scale: 8, vein: 0.75, checker: 1, pitch: 1.2, panel: [0.0578, -0.0700, 0.0098, 0.0200, 0.18] });
  k.add('grip', G.geo);
  const star: P[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r] as P; });
  inlay(k, 'gold', G.rings, star, [], 0.0546, -0.0450, 0.0052, 0.18, 0.0010);
  k.add('agedCopper', loop(0.0062, 0.0013, 0, -0.1035, 0.0650));
  k.add(N, pin(0.0022, 0.0100, 0, -0.0975, 0.0645, 10));
  return {
    kind: 'revolver', trigger, hammer, cylinder: cyl,
    sight: { kind: 'iron', y: ys, zRear, zFront: zm + 0.0081, relief: 0.25 },
    grip: V(0, -0.056, 0.056), fore: V(-0.02, -0.068, 0.028), hip: V(0.12, -0.088, -0.42), length: 0.285,
    muzzle: V(0, 0, zm - 0.002), eject: V(0, 0.01, 0.05),
    revolver: {
      action: 'break', load: 'strip', draw: 'twirl', singleAction: true, chambers: 6, gate: null, latch, breakTop: brk,
      crane: null, ejector: ej, ejectorTravel: 0.016, ejRod: null, rounds, clip: null,
      craneOpen: 0.95, gateChamber: Math.PI / 2, hammerCock: 0.62, caliber: 0.0112,
      points: { cylRear: { part: 'breakTop', p: localIn(k, brk, V(0, cy, 0.044)) }, gap: { part: '', p: V(0, 0.002, 0.0006) } },
    },
    handling: { kick: 0.55, rise: 2.2, roll: 0.4, side: 0.26, spring: 250, damp: 21, flash: 0.1 },
  };
}
