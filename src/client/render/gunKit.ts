import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finish, gunMaterial, type FinishKey, type GunFinish } from './gunMaterials';

/**
 * Hard-surface modelling kit for the arsenal. Weapon-local axes: -Z towards the muzzle, +Y up,
 * +X to the shooter's right. Parts are built as real geometry (bevelled side profiles with holes,
 * lathed barrels, cut rails...) and, once a weapon is finished, every static part that shares a
 * finish is merged into one mesh so a detailed gun stays at a handful of draw calls.
 */

export type P = [number, number] | [number, number, number]; // [z, y, cornerRadius?]

let detail = 1;
/**
 * Segment scale used while a distant (low-detail) version of a model is being built: revolutions,
 * rounded corners, bevels and lofts are generated with proportionally fewer segments.
 */
export function setDetail(d: number) { detail = d; }
const segs = (n: number, min: number) => Math.max(min, Math.round(n * detail));

/** Closed path through side-profile points [z, y], rounding the corners that carry a radius. */
function path(target: THREE.Shape | THREE.Path, pts: P[]) {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n];
  for (let i = 0; i < n; i++) {
    const [z, y, r = 0] = at(i);
    const px = -z, py = y; // shape space: x = -z so that rotateY(+90°) maps it back onto +z
    if (r <= 0) { i === 0 ? target.moveTo(px, py) : target.lineTo(px, py); continue; }
    const [z0, y0] = at(i - 1), [z1, y1] = at(i + 1);
    const ax = -z0 - px, ay = y0 - py, bx = -z1 - px, by = y1 - py;
    const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
    const ra = Math.min(r, la * 0.5), rb = Math.min(r, lb * 0.5);
    const sx = px + (ax / la) * ra, sy = py + (ay / la) * ra;
    const ex = px + (bx / lb) * rb, ey = py + (by / lb) * rb;
    i === 0 ? target.moveTo(sx, sy) : target.lineTo(sx, sy);
    target.quadraticCurveTo(px, py, ex, ey);
  }
  target.closePath?.();
}

export interface ProfileOpts {
  x?: number; // centre of the extrusion along X
  bevel?: number;
  holes?: P[][];
  curve?: number; // segments per rounded corner
}

/** Side profile extruded across X with bevelled edges (the main building block). */
export function profile(pts: P[], width: number, o: ProfileOpts = {}) {
  const shape = new THREE.Shape();
  path(shape, pts);
  for (const h of o.holes ?? []) { const p = new THREE.Path(); path(p, h); shape.holes.push(p); }
  const b = Math.min(o.bevel ?? 0.0018, width * 0.3);
  const depth = Math.max(0.0002, width - 2 * b);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: detail < 1 ? 1 : 2, curveSegments: segs(o.curve ?? 4, 1),
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  if (o.x) g.translate(o.x, 0, 0);
  return g;
}

/** Profile seen from above ([z, x] points), extruded along Y. */
export function plan(pts: P[], height: number, y: number, o: ProfileOpts = {}) {
  const g = profile(pts, height, { ...o, x: 0 });
  // profile() lays the shape in the z/y plane; swap y and x
  g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  g.translate(0, y, 0);
  flip(g);
  return g;
}

/** Front-view outline ([x, y] points) extruded along Z between z0 and z1. */
export function section(pts: P[], z0: number, z1: number, o: ProfileOpts = {}) {
  const mapP = (q: P[]) => q.map(([x, y, r]) => [-x, y, r ?? 0] as P);
  const g = profile(mapP(pts), Math.abs(z1 - z0), { ...o, holes: o.holes?.map(mapP) });
  // profile(): shape x = -z... here we want shape-x -> world x and extrusion -> world z
  g.rotateY(-Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** Mirror handedness fix after an axis swap (keeps outward winding). */
function flip(g: THREE.BufferGeometry) {
  const idx = g.index;
  if (idx) { const a = idx.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return; }
  for (const k of Object.keys(g.attributes)) {
    const at = g.attributes[k] as THREE.BufferAttribute, s = at.itemSize, arr = at.array;
    for (let i = 0; i < at.count; i += 3) for (let c = 0; c < s; c++) { const t = arr[(i + 1) * s + c]; arr[(i + 1) * s + c] = arr[(i + 2) * s + c]; arr[(i + 2) * s + c] = t; }
  }
}

/**
 * Solid of revolution around the Z axis from [radius, z] pairs, centred at (x, y). Three's lathe
 * faces outward only when the profile advances towards +z, so a profile written muzzle-wards (-z)
 * is flipped: the sign of its swept area ∫r·dz tells which way it runs.
 */
export function lathe(pts: [number, number][], y = 0, x = 0, seg = 18) {
  let area = 0;
  for (let i = 1; i < pts.length; i++) area += (pts[i][1] - pts[i - 1][1]) * (pts[i][0] + pts[i - 1][0]);
  const prof = area < 0 ? [...pts].reverse() : pts;
  const g = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), segs(seg, 6));
  g.rotateX(Math.PI / 2); // lathe axis Y -> Z (y=z_profile becomes -z?)
  // LatheGeometry builds around +Y; after rotateX(90°) +Y maps to +Z
  g.translate(x, y, 0);
  return g;
}

/** Cylinder along Z from z0 to z1. */
export function rod(r: number, z0: number, z1: number, y = 0, x = 0, seg = 14, r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, Math.abs(z1 - z0), seg, 1);
  g.rotateX(Math.PI / 2); // +Y -> +Z : top (r2) at +z
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}
/** Cylinder along X (pins, screws, turrets seen from the side). */
export function pin(r: number, len: number, x: number, y: number, z: number, seg = 10) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** Cylinder along Y. */
export function post(r: number, h: number, x: number, y: number, z: number, seg = 10, rTop = r) {
  const g = new THREE.CylinderGeometry(rTop, r, h, seg);
  g.translate(x, y + h / 2, z);
  return g;
}
export function box(w: number, h: number, d: number, x: number, y: number, z: number, bevel = 0.0012) {
  if (bevel <= 0) return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const hz = d / 2, hy = h / 2;
  const r = Math.min(bevel * 1.5, hz * 0.4, hy * 0.4);
  return profile([[-hz, -hy, r], [hz, -hy, r], [hz, hy, r], [-hz, hy, r]].map(([a, b, c]) => [a + z, b + y, c] as P), w, { x, bevel: Math.min(bevel, w * 0.3), curve: 2 });
}
/** Sling loop / swivel: torus around the X axis. */
export function loop(r: number, tube: number, x: number, y: number, z: number) {
  return new THREE.TorusGeometry(r, tube, 6, 14).rotateY(Math.PI / 2).translate(x, y, z);
}
/** Ring around the Z axis (sight hoods, barrel bands). */
export function ring(r: number, tube: number, y: number, z: number, x = 0, arc = Math.PI * 2, seg = 20) {
  const g = new THREE.TorusGeometry(r, tube, 6, seg, arc);
  g.translate(x, y, z);
  return g;
}
/** Tube with a real bore (hollow), along Z. */
export function hollow(rOut: number, rIn: number, z0: number, z1: number, y = 0, x = 0, seg = 20) {
  return lathe([[rIn, z0], [rOut, z0], [rOut, z1], [rIn, z1], [rIn, z0]], y, x, seg);
}

/** Picatinny-style rail: base with cross slots, cut as separate teeth. */
export function rail(z0: number, z1: number, y: number, w = 0.021, x = 0, vertical = false): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const len = Math.abs(z1 - z0), zc = (z0 + z1) / 2;
  const sec = vertical ? null : section([[-w / 2, 0], [w / 2, 0], [w / 2, 0.003], [w / 2 + 0.0015, 0.0045], [w / 2, 0.006], [-w / 2, 0.006], [-w / 2 - 0.0015, 0.0045], [-w / 2, 0.003]], zc - len / 2, zc + len / 2, { bevel: 0.0004 });
  if (sec) { sec.translate(x, y, 0); out.push(sec); }
  // the cross-slot teeth as one comb-shaped extrusion (one outline for the whole row instead of a
  // rounded box per tooth: same silhouette, about a third of the triangles)
  const n = Math.floor(len / 0.0052);
  if (n > 0) {
    const zs = Math.min(z0, z1), base = y + 0.0055, top = y + 0.0085;
    const pts: P[] = [[zs + 0.0042 + (n - 1) * 0.0052, base]];
    for (let k = n - 1; k >= 0; k--) {
      const zc = zs + 0.0026 + k * 0.0052;
      pts.push([zc + 0.0016, top], [zc - 0.0016, top]);
      if (k > 0) pts.push([zc - 0.0016, base + 0.0004], [zc - 0.0036, base + 0.0004]);
    }
    pts.push([zs + 0.001, base]);
    out.push(profile(pts, w + 0.003, { x, bevel: 0.0004, curve: 1 }));
  }
  return out;
}

// ------------------------------------------------------------------------------- smooth normals
/** Area-weighted normals smoothed only across shallow angles: bevels read as rounded edges while
 *  large flat faces stay flat. Quantised at 10 µm (gun parts are millimetre scale). */
export function creaseNormals(g: THREE.BufferGeometry, crease = 0.82): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = new Float32Array(geo.attributes.position.array as Float32Array);
  const on = geo.attributes.normal.array as Float32Array;
  const n = pos.length / 3, faces = n / 3;
  const fn = new Float32Array(faces * 3), fa = new Float32Array(faces);
  for (let f = 0; f < faces; f++) {
    const i = f * 9;
    const ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2];
    const vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const l = Math.hypot(cx, cy, cz) || 1e-12;
    // keep the winding consistent with the primitive's own (outward) normals
    const ox = on[i] + on[i + 3] + on[i + 6], oy = on[i + 1] + on[i + 4] + on[i + 7], oz = on[i + 2] + on[i + 5] + on[i + 8];
    let sg = 1;
    if (ox * cx + oy * cy + oz * cz < 0) {
      sg = -1;
      for (let c = 0; c < 3; c++) { const t = pos[i + 3 + c]; pos[i + 3 + c] = pos[i + 6 + c]; pos[i + 6 + c] = t; }
    }
    fn[f * 3] = (sg * cx) / l; fn[f * 3 + 1] = (sg * cy) / l; fn[f * 3 + 2] = (sg * cz) / l; fa[f] = l;
  }
  const map = new Map<string, number[]>();
  const key = (i: number) => `${Math.round(pos[i * 3] * 1e5)},${Math.round(pos[i * 3 + 1] * 1e5)},${Math.round(pos[i * 3 + 2] * 1e5)}`;
  for (let i = 0; i < n; i++) { const k = key(i); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(i); }
  const nrm = new Float32Array(n * 3);
  const cos = Math.cos(crease);
  for (let i = 0; i < n; i++) {
    const f = (i / 3) | 0;
    let x = 0, y = 0, z = 0;
    for (const j of map.get(key(i))!) {
      const h = (j / 3) | 0;
      if (fn[h * 3] * fn[f * 3] + fn[h * 3 + 1] * fn[f * 3 + 1] + fn[h * 3 + 2] * fn[f * 3 + 2] < cos) continue;
      x += fn[h * 3] * fa[h]; y += fn[h * 3 + 1] * fa[h]; z += fn[h * 3 + 2] * fa[h];
    }
    const l = Math.hypot(x, y, z) || 1;
    nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return out;
}

/** Plain normals (lathe / cylinder / torus parts already have good smooth normals). */
function stripUv(g: THREE.BufferGeometry) {
  const geo = g.index ? g.toNonIndexed() : g;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.attributes.position);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  out.setAttribute('normal', geo.attributes.normal);
  return out;
}

// ------------------------------------------------------------------------------------- builder
export class GunBuilder {
  readonly root = new THREE.Group();
  private cur: THREE.Object3D = this.root;
  private buckets = new Map<THREE.Object3D, Map<string, THREE.BufferGeometry[]>>();
  /** finishes local to one weapon (grip panels, inlays) keyed by name */
  private custom = new Map<string, { key: string; f: GunFinish }>();
  /** extra non-merged meshes (lenses, reticles, emissive parts) */
  readonly loose: THREE.Mesh[] = [];
  tris = 0;
  /**
   * @param minSize level of detail: pieces whose bounding sphere is smaller than this (screws, pins,
   * rivets, small sight blades...) are left out of the distant version of the model.
   */
  constructor(readonly tier = 0, readonly minSize = 0) {}

  /** Start a moving sub-part (slide, bolt, magazine...) pivoting at `pivot` (weapon space). */
  part(name: string, pivot: THREE.Vector3Like = { x: 0, y: 0, z: 0 }, parent: THREE.Object3D = this.root) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(pivot.x, pivot.y, pivot.z);
    g.userData.rest = g.position.clone();
    parent.add(g);
    return g;
  }
  /** Registers a finish only this weapon uses (cached globally under `key`). */
  define(name: string, key: string, f: GunFinish) { this.custom.set(name, { key, f }); return this; }
  /** Add geometry (given in weapon space) to `into` (default: the current part). */
  add(f: FinishKey | string, geo: THREE.BufferGeometry | THREE.BufferGeometry[], into: THREE.Object3D = this.cur, smooth = true) {
    const list = Array.isArray(geo) ? geo : [geo];
    // geometry is authored in weapon space: express it in the part's local space
    into.updateWorldMatrix(true, false);
    this.root.updateWorldMatrix(true, false);
    const toLocal = new THREE.Matrix4().copy(into.matrixWorld).invert().multiply(this.root.matrixWorld);
    let b = this.buckets.get(into);
    if (!b) this.buckets.set(into, (b = new Map()));
    let arr = b.get(f);
    if (!arr) b.set(f, (arr = []));
    for (const g of list) {
      if (this.minSize > 0) {
        g.computeBoundingSphere();
        if (g.boundingSphere!.radius < this.minSize) { g.dispose(); continue; }
      }
      g.applyMatrix4(toLocal);
      arr.push(smooth ? creaseNormals(g) : stripUv(g));
    }
    return this;
  }
  in(o: THREE.Object3D) { this.cur = o; return this; }
  /** Unmerged mesh with its own material (glass, reticles, glows). */
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, into: THREE.Object3D = this.cur) {
    into.updateWorldMatrix(true, false);
    const toLocal = new THREE.Matrix4().copy(into.matrixWorld).invert().multiply(this.root.matrixWorld);
    geo.applyMatrix4(toLocal);
    const m = new THREE.Mesh(geo, mat);
    into.add(m);
    this.loose.push(m);
    return m;
  }
  /** Merge every bucket into one mesh per (part, finish). */
  build() {
    for (const [obj, map] of this.buckets) {
      for (const [f, list] of map) {
        if (!list.length) continue;
        const merged = mergeGeometries(list, false);
        if (!merged) continue;
        this.tris += merged.attributes.position.count / 3;
        merged.computeBoundingSphere();
        const c = this.custom.get(f);
        const m = new THREE.Mesh(merged, c ? gunMaterial(c.key, c.f, 0) : finish(f as FinishKey, this.tier));
        m.name = f;
        obj.add(m);
        for (const g of list) g.dispose();
      }
    }
    this.buckets.clear();
    return this.root;
  }
}

// ------------------------------------------------------------------------------------- lofting
/**
 * One cross-section of a loft: centre (weapon space), half extents across X (`a`) and across the
 * spine in the Y/Z plane (`b`), superellipse exponent `n` (2 = ellipse, 4+ = rounded rectangle),
 * optional bias `f` that makes the section fuller towards +b (egg / teardrop sections).
 */
export interface LoftRing { c: [number, number, number]; a: number; b: number; n?: number; f?: number }

/**
 * Continuous surface skinned through cross-sections along a spine in the Y/Z plane (grips, hammer
 * spurs, ejector housings). Sections stay perpendicular to the spine, so a curved spine gives a
 * smoothly bending solid instead of stacked blocks. Ends are closed with domed caps.
 */
export function loft(rings: LoftRing[], seg = 20, capDome = 0.6): THREE.BufferGeometry {
  seg = segs(seg, 8);
  const pos: number[] = [];
  const idx: number[] = [];
  const n = rings.length;
  const tan = (i: number) => {
    const a = rings[Math.max(0, i - 1)].c, b = rings[Math.min(n - 1, i + 1)].c;
    const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return t.normalize();
  };
  const X = new THREE.Vector3(1, 0, 0);
  const sectionPts = (r: LoftRing, t: THREE.Vector3, scale = 1) => {
    const up = new THREE.Vector3().crossVectors(t, X).normalize(); // in the Y/Z plane, perpendicular to the spine
    const e = 2 / (r.n ?? 2), f = r.f ?? 0;
    const out: THREE.Vector3[] = [];
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      let px = Math.sign(c) * Math.pow(Math.abs(c), e) * r.a * scale;
      const py = Math.sign(s) * Math.pow(Math.abs(s), e) * r.b * scale;
      px *= 1 + f * (py / (r.b || 1)); // bias: wider towards +b
      out.push(new THREE.Vector3(r.c[0], r.c[1], r.c[2]).addScaledVector(X, px).addScaledVector(up, py));
    }
    return out;
  };
  const push = (v: THREE.Vector3) => { pos.push(v.x, v.y, v.z); return pos.length / 3 - 1; };
  const rowsIdx: number[][] = [];
  // domed caps: two shrinking rings beyond each end along the spine
  const capRings = (i: number, dir: number) => {
    const r = rings[i], t = tan(i);
    const len = Math.min(r.a, r.b) * capDome;
    return [0.55, 0.95].map((k) => {
      const c: [number, number, number] = [r.c[0] + t.x * dir * len * k, r.c[1] + t.y * dir * len * k, r.c[2] + t.z * dir * len * k];
      return { pts: sectionPts({ ...r, c }, t, Math.cos(k * Math.PI / 2) * 0.98 + 0.02) };
    });
  };
  const allRows: THREE.Vector3[][] = [];
  if (capDome > 0) for (const cr of capRings(0, -1).reverse()) allRows.push(cr.pts);
  for (let i = 0; i < n; i++) allRows.push(sectionPts(rings[i], tan(i)));
  if (capDome > 0) for (const cr of capRings(n - 1, 1)) allRows.push(cr.pts);
  for (const row of allRows) rowsIdx.push(row.map(push));
  for (let i = 0; i < rowsIdx.length - 1; i++) {
    const A = rowsIdx[i], B = rowsIdx[i + 1];
    for (let j = 0; j < seg; j++) {
      const j1 = (j + 1) % seg;
      idx.push(A[j], B[j], B[j1], A[j], B[j1], A[j1]);
    }
  }
  // flat closing fans on the (tiny) end rings
  const fan = (row: number[], flip: boolean) => {
    const c = new THREE.Vector3();
    for (const k of row) c.add(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
    const ci = push(c.divideScalar(row.length));
    for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg; flip ? idx.push(ci, row[j1], row[j]) : idx.push(ci, row[j], row[j1]); }
  };
  fan(rowsIdx[0], false);
  fan(rowsIdx[rowsIdx.length - 1], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  orientOutward(g);
  g.computeVertexNormals();
  return g;
}

/** Flips an indexed closed mesh so its signed volume is positive (outward winding). */
export function orientOutward(g: THREE.BufferGeometry) {
  const p = g.attributes.position.array as ArrayLike<number>;
  const ix = g.index!.array as Uint32Array | Uint16Array | number[];
  let vol = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    vol += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  if (vol < 0) {
    const arr = g.index!.array as Uint32Array;
    for (let i = 0; i < arr.length; i += 3) { const t = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = t; }
  }
  return g;
}

/** Regular polygon outline (front view [x, y] or side view [z, y]) for round holes. */
export function ngon(cx: number, cy: number, r: number, n = 16, a0 = 0): P[] {
  return Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P; });
}

/**
 * Front-view outline of a revolver cylinder: a circle of radius `R` around (0, cy) with `flutes`
 * concave cuts of radius `rf` centred at distance `d` from the axis, between the chambers.
 */
export function flutedOutline(cy: number, R: number, chambers: number, rf: number, d: number, a0: number, samples = 120): P[] {
  const out: P[] = [];
  for (let i = 0; i < samples; i++) {
    const phi = (i / samples) * Math.PI * 2;
    let r = R;
    if (rf > 0) {
      for (let k = 0; k < chambers; k++) {
        const fa = a0 + ((k + 0.5) / chambers) * Math.PI * 2; // flute between two chambers
        let da = phi - fa;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const disc = rf * rf - d * d * Math.sin(da) * Math.sin(da);
        if (Math.abs(da) < Math.PI / 2 && disc > 0) r = Math.min(r, d * Math.cos(da) - Math.sqrt(disc));
      }
    }
    out.push([Math.cos(phi) * r, cy + Math.sin(phi) * r]);
  }
  return out;
}
