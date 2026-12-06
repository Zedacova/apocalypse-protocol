import * as THREE from 'three';

/**
 * Faceted low-poly modelling kit.
 *
 * Every triangle is emitted with its own vertices (flat normals, hard edges) and its own colour, so a whole
 * body part is one mesh with one shared vertex-coloured material. Each face gets a painterly tone from its
 * orientation (lit planes lean warm / yellow-green, shaded planes lean cool / teal) plus a small random
 * variation, which keeps the polygon planes readable even in dim light.
 */

export interface Paint {
  /** base colour (sRGB hex) */
  color: number;
  /** strength of the warm/cool hue shift between lit and shaded planes (skin 1, cloth ~0.35) */
  tone?: number;
  /** random brightness variation per face */
  vary?: number;
  /** multiplies lightness (extremities are darker) */
  dark?: number;
}

/** Ring of a loft (a tube of polygons along the local Y axis). */
export interface Ring {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
  /** scale of the front (+Z) half: < 1 flattens / sinks, > 1 pushes forward */
  front?: number;
  /** scale of the back (-Z) half */
  back?: number;
}

export type PaintFn = (cx: number, cy: number, cz: number, nx: number, ny: number, nz: number) => Paint | number | null;

const KEY = new THREE.Vector3(0.35, 0.82, 0.45).normalize();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _n = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _ctr = new THREE.Vector3();
const _col = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

export class Facets {
  private pos: number[] = [];
  private col: number[] = [];
  private stack: THREE.Matrix4[] = [];
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  /** current paint (or a function choosing a paint per face, in this builder's space) */
  paint: Paint | PaintFn = { color: 0xffffff };

  constructor(public rnd: () => number) {}

  get triangles() { return this.pos.length / 9; }

  // ---------------------------------------------------------------- transforms

  push(m: THREE.Matrix4) {
    this.stack.push(this.m.clone());
    this.m.multiply(m);
    return this;
  }
  pop() {
    this.m = this.stack.pop() ?? new THREE.Matrix4();
    return this;
  }
  /** push a translation + Euler rotation (XYZ) */
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    return this.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  }

  // ---------------------------------------------------------------- primitives

  /** One triangle. `inside` (local space) flips the winding so the face points away from it. */
  tri(a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>, inside?: ArrayLike<number>, paint?: Paint | PaintFn) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _c.set(c[0], c[1], c[2]);
    if (inside) {
      _e1.subVectors(_b, _a); _e2.subVectors(_c, _a); _n.crossVectors(_e1, _e2);
      _ctr.copy(_a).add(_b).add(_c).divideScalar(3).sub(_e1.set(inside[0], inside[1], inside[2]));
      if (_n.dot(_ctr) < 0) { const t = _b.clone(); _b.copy(_c); _c.copy(t); }
    }
    _a.applyMatrix4(this.m); _b.applyMatrix4(this.m); _c.applyMatrix4(this.m);
    _e1.subVectors(_b, _a); _e2.subVectors(_c, _a); _n.crossVectors(_e1, _e2);
    const len = _n.length();
    if (len < 1e-10) return;
    _n.divideScalar(len);
    _ctr.copy(_a).add(_b).add(_c).divideScalar(3);
    let p = paint ?? this.paint;
    if (typeof p === 'function') {
      const r = p(_ctr.x, _ctr.y, _ctr.z, _n.x, _n.y, _n.z);
      if (r === null) return;
      p = typeof r === 'number' ? { color: r } : r;
    }
    this.shade(p, _n);
    this.pos.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z);
    for (let k = 0; k < 3; k++) this.col.push(_col.r, _col.g, _col.b);
  }

  /** Painterly face colour: warm lit planes, cool shaded planes, slight per-face noise. */
  private shade(p: Paint, n: THREE.Vector3) {
    const tone = p.tone ?? 1, vary = p.vary ?? 0.07;
    _col.setHex(p.color);
    _col.getHSL(_hsl, THREE.SRGBColorSpace);
    const lit = n.dot(KEY); // -1 .. 1
    const h = _hsl.h - lit * 0.045 * tone + (this.rnd() - 0.5) * 0.025 * tone;
    const s = Math.min(1, _hsl.s * (1 + lit * 0.12 * tone));
    const l = _hsl.l * (p.dark ?? 1) * (0.86 + lit * 0.17 + (this.rnd() - 0.5) * 2 * vary);
    _col.setHSL((h + 1) % 1, Math.max(0, s), Math.min(0.95, Math.max(0.01, l)), THREE.SRGBColorSpace);
  }

  /**
   * Tube through `rings` (any order along Y) with `sides` polygonal sides. Vertices are jittered radially so
   * the silhouette is irregular; quads are split along alternating diagonals for the triangulated look.
   */
  loft(rings: Ring[], sides: number, jitter = 0.08, opts: { capTop?: boolean; capBottom?: boolean; phase?: number; capPoint?: number } = {}) {
    const phase = opts.phase ?? 0;
    const P: number[][][] = [];
    const inside = [0, 0, 0];
    for (const r of rings) { inside[0] += (r.x ?? 0) / rings.length; inside[1] += r.y / rings.length; inside[2] += (r.z ?? 0) / rings.length; }
    for (const r of rings) {
      const row: number[][] = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + phase;
        const ca = Math.cos(a), sa = Math.sin(a);
        const j = 1 + (this.rnd() - 0.5) * 2 * jitter;
        const zs = ca > 0 ? r.front ?? 1 : r.back ?? 1;
        row.push([(r.x ?? 0) + sa * r.rx * j, r.y + (this.rnd() - 0.5) * jitter * 0.3 * Math.min(r.rx, r.rz), (r.z ?? 0) + ca * r.rz * zs * j]);
      }
      P.push(row);
    }
    for (let k = 0; k < P.length - 1; k++) {
      const A = P[k], B = P[k + 1];
      // local axis point for winding (between the two rings)
      const ax = [((rings[k].x ?? 0) + (rings[k + 1].x ?? 0)) / 2, (rings[k].y + rings[k + 1].y) / 2, ((rings[k].z ?? 0) + (rings[k + 1].z ?? 0)) / 2];
      for (let i = 0; i < sides; i++) {
        const i2 = (i + 1) % sides;
        if ((i + k) % 2 === 0) {
          this.tri(A[i], A[i2], B[i2], ax); this.tri(A[i], B[i2], B[i], ax);
        } else {
          this.tri(A[i], A[i2], B[i], ax); this.tri(A[i2], B[i2], B[i], ax);
        }
      }
    }
    const cap = (row: number[][], r: Ring, dir: number) => {
      const c = [r.x ?? 0, r.y + dir * (opts.capPoint ?? 0.25) * Math.min(r.rx, r.rz), r.z ?? 0];
      for (let i = 0; i < sides; i++) this.tri(row[i], row[(i + 1) % sides], c, inside);
    };
    const top = rings[0].y >= rings[rings.length - 1].y ? 0 : rings.length - 1;
    const bot = top === 0 ? rings.length - 1 : 0;
    if (opts.capTop !== false) cap(P[top], rings[top], 1);
    if (opts.capBottom !== false) cap(P[bot], rings[bot], -1);
    return this;
  }

  /** Irregular faceted lump (icosahedron, optionally subdivided once), jittered consistently on shared corners. */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, detail = 0, jitter = 0.15) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const jit = new Map<string, number>();
    const v: number[][] = [];
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      let j = jit.get(k);
      if (j === undefined) { j = 1 + (this.rnd() - 0.5) * 2 * jitter; jit.set(k, j); }
      v.push([x + p.getX(i) * rx * j, y + p.getY(i) * ry * j, z + p.getZ(i) * rz * j]);
    }
    const c = [x, y, z];
    for (let i = 0; i < v.length; i += 3) this.tri(v[i], v[i + 1], v[i + 2], c);
    g.dispose();
    return this;
  }

  /** Pointed shard from a polygonal base (teeth, claws, spikes, bone splinters). */
  shard(base: ArrayLike<number>, tip: ArrayLike<number>, r: number, sides = 3, twist = 0) {
    const b = new THREE.Vector3(base[0], base[1], base[2]), t = new THREE.Vector3(tip[0], tip[1], tip[2]);
    const axis = t.clone().sub(b).normalize();
    const u = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const s1 = new THREE.Vector3().crossVectors(axis, u).normalize(), s2 = new THREE.Vector3().crossVectors(axis, s1);
    const ring: number[][] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + twist;
      const q = b.clone().addScaledVector(s1, Math.cos(a) * r * (0.8 + this.rnd() * 0.4)).addScaledVector(s2, Math.sin(a) * r * (0.8 + this.rnd() * 0.4));
      ring.push([q.x, q.y, q.z]);
    }
    const mid = b.clone().lerp(t, 0.3);
    const ctr = [mid.x, mid.y, mid.z];
    for (let i = 0; i < sides; i++) this.tri(ring[i], ring[(i + 1) % sides], [t.x, t.y, t.z], ctr);
    const back = b.clone().addScaledVector(axis, -r * 0.4);
    for (let i = 0; i < sides; i++) this.tri(ring[i], ring[(i + 1) % sides], [back.x, back.y, back.z], ctr);
    return this;
  }

  /** Flat-ish faceted plate (a lump squashed along Z in local space), e.g. eye sockets or tears. */
  plate(x: number, y: number, z: number, rx: number, ry: number, depth: number, sides = 6) {
    const ring: number[][] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + this.rnd() * 0.4;
      const j = 0.8 + this.rnd() * 0.4;
      ring.push([x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j, z]);
    }
    const f = [x + (this.rnd() - 0.5) * rx * 0.3, y + (this.rnd() - 0.5) * ry * 0.3, z + depth];
    const bk = [x, y, z - depth];
    const c = [x, y, z];
    for (let i = 0; i < sides; i++) {
      this.tri(ring[i], ring[(i + 1) % sides], f, c);
      this.tri(ring[i], ring[(i + 1) % sides], bk, c);
    }
    return this;
  }

  // ---------------------------------------------------------------- output

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals(); // non-indexed: one normal per face
    g.computeBoundingSphere();
    return g;
  }

  /** Adds the result to `parent` as one mesh (nothing if empty). */
  mesh(parent: THREE.Object3D, mat: THREE.Material, shadow = true): THREE.Mesh | null {
    if (!this.pos.length) return null;
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  }
}

/** Shared vertex-coloured, flat-shaded material for faceted bodies. */
export function facetMaterial(opts: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86, metalness: 0, ...opts });
}

/** Cheap deterministic 3D value noise in [0, 1) for painting tears / grime by position. */
export function hash3(x: number, y: number, z: number, seed = 0) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth 3D value noise in [0, 1) (trilinear between lattice hashes): clustered tears, stains and grime. */
export function noise3(x: number, y: number, z: number, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a: number, b: number, c: number) => hash3(xi + a, yi + b, zi + c, seed);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
