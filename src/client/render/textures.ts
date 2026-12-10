import * as THREE from 'three';

/**
 * Procedural texture factory. Every surface in the game is generated at load time from tileable
 * noise (no external image assets): albedo, normal and roughness maps.
 */

function hash(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Tileable value noise at integer period `p`. */
function vnoise(x: number, y: number, p: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p;
  const x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Tileable fbm in [0,1] for uv in [0,1). */
export function fbm(u: number, v: number, freq: number, oct: number, s: number, gain = 0.5) {
  let amp = 1, f = freq, sum = 0, norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += vnoise(u * f, v * f, f, s + o * 17) * amp;
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

export interface TexSet {
  map: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

class Builder {
  readonly size: number;
  readonly color: Float32Array; // rgb 0..1
  readonly height: Float32Array;
  readonly rough: Float32Array;
  constructor(size: number) {
    this.size = size;
    this.color = new Float32Array(size * size * 3);
    this.height = new Float32Array(size * size);
    this.rough = new Float32Array(size * size).fill(0.85);
  }
  each(fn: (u: number, v: number, i: number, x: number, y: number) => void) {
    const n = this.size;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x / n, y / n, y * n + x, x, y);
  }
  set(i: number, r: number, g: number, b: number) {
    this.color[i * 3] = r; this.color[i * 3 + 1] = g; this.color[i * 3 + 2] = b;
  }
  mul(i: number, k: number) {
    this.color[i * 3] *= k; this.color[i * 3 + 1] *= k; this.color[i * 3 + 2] *= k;
  }
  mix(i: number, r: number, g: number, b: number, t: number) {
    const c = this.color;
    c[i * 3] += (r - c[i * 3]) * t; c[i * 3 + 1] += (g - c[i * 3 + 1]) * t; c[i * 3 + 2] += (b - c[i * 3 + 2]) * t;
  }
  build(repeat = true, normalStrength = 2.5, srgb = true): TexSet {
    const n = this.size;
    const img = new Uint8ClampedArray(n * n * 4);
    const nrm = new Uint8ClampedArray(n * n * 4);
    const rgh = new Uint8ClampedArray(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      img[i * 4] = Math.min(255, Math.max(0, this.color[i * 3] * 255));
      img[i * 4 + 1] = Math.min(255, Math.max(0, this.color[i * 3 + 1] * 255));
      img[i * 4 + 2] = Math.min(255, Math.max(0, this.color[i * 3 + 2] * 255));
      img[i * 4 + 3] = 255;
      const x = i % n, y = (i / n) | 0;
      const hl = this.height[y * n + ((x - 1 + n) % n)], hr = this.height[y * n + ((x + 1) % n)];
      const hu = this.height[((y - 1 + n) % n) * n + x], hd = this.height[((y + 1) % n) * n + x];
      let dx = (hl - hr) * normalStrength, dy = (hu - hd) * normalStrength;
      const l = Math.hypot(dx, dy, 1);
      dx /= l; dy /= l;
      nrm[i * 4] = (dx * 0.5 + 0.5) * 255;
      nrm[i * 4 + 1] = (-dy * 0.5 + 0.5) * 255;
      nrm[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255;
      nrm[i * 4 + 3] = 255;
      const r = Math.min(1, Math.max(0, this.rough[i])) * 255;
      rgh[i * 4] = r; rgh[i * 4 + 1] = r; rgh[i * 4 + 2] = r; rgh[i * 4 + 3] = 255;
    }
    const mk = (data: Uint8ClampedArray, color: boolean) => {
      const t = new THREE.DataTexture(new Uint8Array(data.buffer), n, n, THREE.RGBAFormat);
      t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      if (color && srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    return { map: mk(img, true), normalMap: mk(nrm, false), roughnessMap: mk(rgh, false) };
  }
}

const S = 512;

/** Board-formed concrete (horizontal formwork panels with tie holes), like a brutalist bunker. */
export function concreteTex(seed = 1, tint: [number, number, number] = [0.46, 0.49, 0.52]): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 4, 5, seed);
    const fine = fbm(u, v, 64, 2, seed + 3);
    const stains = fbm(u, v, 3, 4, seed + 9);
    const streak = fbm(u * 1, v * 0.08 + u * 0.02, 24, 3, seed + 21);
    let k = 0.78 + n * 0.32 + (fine - 0.5) * 0.12;
    k -= Math.max(0, stains - 0.55) * 0.9;
    k -= Math.max(0, streak - 0.62) * 0.6;
    b.set(i, tint[0] * k, tint[1] * k, tint[2] * k * 1.02);
    let h = n * 0.5 + fine * 0.25;
    // horizontal formwork seams every 1/3, vertical every 1/2
    const pv = (v * 3) % 1, pu = (u * 2) % 1;
    const seamV = Math.min(pv, 1 - pv) * S / 3, seamU = Math.min(pu, 1 - pu) * S / 2;
    if (seamV < 1.6) { h -= 0.6; b.mul(i, 0.72); }
    else if (seamV < 3.2) { b.mul(i, 0.9); }
    if (seamU < 1.2) { h -= 0.4; b.mul(i, 0.82); }
    // tie holes
    const hx = ((u * 2 + 0.25) % 0.5) - 0.25, hy = ((v * 3 + 0.5) % 1) - 0.5;
    const hd = Math.hypot(hx * S / 2, hy * S / 3);
    if (hd < 5) { h -= (5 - hd) * 0.25; b.mul(i, 0.45 + hd * 0.09); }
    // pits
    if (hash(x, y, seed) > 0.9965) { h -= 0.8; b.mul(i, 0.6); }
    b.height[i] = h;
    b.rough[i] = 0.82 + stains * 0.15;
  });
  return b.build(true, 3);
}

/** Polished terrazzo floor tiles with dark speckles (1m tiles, texture = 2x2m). */
export function terrazzoTex(seed = 2, base: [number, number, number] = [0.62, 0.64, 0.66]): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 6, 4, seed);
    const dirt = fbm(u, v, 3, 5, seed + 5);
    let k = 0.86 + n * 0.18;
    k -= Math.max(0, dirt - 0.5) * 0.7;
    b.set(i, base[0] * k, base[1] * k, base[2] * k);
    // speckles
    const sp = hash(x >> 1, y >> 1, seed + 1);
    if (sp > 0.93) b.mul(i, 0.35 + hash(x, y, 7) * 0.3);
    else if (sp < 0.03) b.mix(i, 0.85, 0.83, 0.78, 0.6);
    let h = n * 0.2;
    const gu = (u * 2) % 1, gv = (v * 2) % 1;
    const g = Math.min(gu, 1 - gu, gv, 1 - gv) * S / 2;
    if (g < 2) { h -= 0.7; b.mul(i, 0.55); }
    b.height[i] = h;
    b.rough[i] = 0.35 + dirt * 0.5 + (g < 2 ? 0.3 : 0);
  });
  return b.build(true, 2);
}

export function ceilingTex(seed = 3): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const n = fbm(u, v, 4, 4, seed);
    const water = fbm(u, v, 2, 4, seed + 4);
    let k = 0.5 + n * 0.12;
    k -= Math.max(0, water - 0.58) * 1.2;
    b.set(i, k * 0.9, k * 0.92, k * 0.95);
    const gu = (u * 2) % 1, gv = (v * 2) % 1;
    const g = Math.min(gu, 1 - gu, gv, 1 - gv) * 128;
    let h = n * 0.3;
    if (g < 2.5) { h -= 1; b.mul(i, 0.4); }
    b.height[i] = h;
    b.rough[i] = 0.95;
  });
  return b.build(true, 2);
}

/** Small clinical wall tiles (lab). */
export function labTileTex(seed = 4): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const tx = Math.floor(u * 8), ty = Math.floor(v * 8);
    const tile = hash(tx, ty, seed);
    const grime = fbm(u, v, 3, 5, seed + 2);
    const n = fbm(u, v, 16, 3, seed + 1);
    let r = 0.72, g = 0.78, bb = 0.76;
    if (ty < 2) { r = 0.32; g = 0.52; bb = 0.5; } // teal band near floor (v=0 bottom)
    const k = 0.9 + tile * 0.1 - Math.max(0, grime - 0.45) * 0.9 + (n - 0.5) * 0.05;
    b.set(i, r * k, g * k, bb * k);
    const fu = (u * 8) % 1, fv = (v * 8) % 1;
    const gdist = Math.min(fu, 1 - fu, fv, 1 - fv) * 64;
    let h = 0.5;
    if (gdist < 2.2) { h = 0; b.mul(i, 0.45); }
    else h = 0.5 + Math.min(1, gdist / 6) * 0.2;
    if (tile > 0.93 && hash(x >> 3, y >> 3, 5) > 0.5) { b.mul(i, 0.6); h -= 0.3; } // cracked tiles
    b.height[i] = h;
    b.rough[i] = gdist < 2.2 ? 0.9 : 0.25 + grime * 0.5;
  });
  return b.build(true, 2.5);
}

export function brickTex(seed = 5): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const rows = 16, cols = 8;
    const ry = Math.floor(v * rows);
    const off = ry % 2 ? 0.5 : 0;
    const rx = Math.floor(u * cols + off);
    const bu = (u * cols + off) % 1, bv = (v * rows) % 1;
    const tone = hash(rx, ry, seed);
    const soot = fbm(u, v, 3, 5, seed + 3);
    const n = fbm(u, v, 32, 3, seed + 1);
    const mortar = Math.min(bu * cols * 4, (1 - bu) * cols * 4, bv * rows * 2.2, (1 - bv) * rows * 2.2) < 0.9;
    if (mortar) {
      b.set(i, 0.34, 0.32, 0.3);
      b.height[i] = 0;
    } else {
      const k = 0.75 + tone * 0.3 + (n - 0.5) * 0.25;
      b.set(i, 0.42 * k, 0.2 * k, 0.15 * k);
      b.height[i] = 0.7 + n * 0.3;
    }
    b.mul(i, 1 - Math.max(0, soot - 0.45) * 1.1);
    b.rough[i] = 0.9;
    void x; void y;
  });
  return b.build(true, 3);
}

/** Riveted steel plates with rust bleeding. */
export function metalTex(seed = 6, paint: [number, number, number] = [0.3, 0.33, 0.33], plates = 2): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const rust = fbm(u, v, 4, 5, seed);
    const n = fbm(u, v, 24, 3, seed + 2);
    const streak = fbm(u, v * 0.1, 30, 3, seed + 7);
    const k = 0.85 + (n - 0.5) * 0.2;
    b.set(i, paint[0] * k, paint[1] * k, paint[2] * k);
    const rt = Math.max(0, rust - 0.5) * 2.2 + Math.max(0, streak - 0.6) * 1.5;
    b.mix(i, 0.36, 0.17, 0.07, Math.min(1, rt));
    let h = n * 0.15 - rt * 0.2;
    const pu = (u * plates) % 1, pv = (v * plates) % 1;
    const seam = Math.min(pu, 1 - pu, pv, 1 - pv) * S / plates;
    if (seam < 2) { h -= 0.8; b.mul(i, 0.5); }
    // rivets
    const ru = ((u * plates * 8) % 1) - 0.5, rv = ((v * plates * 8) % 1) - 0.5;
    if (seam < 16 && seam > 5 && Math.hypot(ru, rv) < 0.22) { h += 0.7; b.mul(i, 1.1); }
    b.height[i] = h;
    b.rough[i] = 0.45 + rt * 0.5;
  });
  return b.build(true, 3);
}

export function asphaltTex(seed = 7): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 8, 5, seed);
    const oil = fbm(u, v, 2, 4, seed + 3);
    const crack = Math.abs(fbm(u, v, 5, 4, seed + 9) - 0.5);
    let k = 0.18 + n * 0.12 + (hash(x, y, seed) - 0.5) * 0.06;
    if (oil > 0.62) k *= 0.6;
    b.set(i, k, k * 1.02, k * 1.05);
    let h = n * 0.4 + hash(x, y, 3) * 0.15;
    if (crack < 0.012) { b.mul(i, 0.4); h -= 0.6; }
    b.height[i] = h;
    b.rough[i] = oil > 0.62 ? 0.3 : 0.9;
  });
  return b.build(true, 2.5);
}

export function dirtTex(seed = 8): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 6, 6, seed);
    const wet = fbm(u, v, 2, 4, seed + 2);
    const pebble = hash(x >> 2, y >> 2, seed);
    let r = 0.25, g = 0.22, bb = 0.18;
    const k = 0.7 + n * 0.5;
    if (pebble > 0.95) { r = g = bb = 0.38; }
    b.set(i, r * k, g * k, bb * k);
    if (wet > 0.6) b.mul(i, 0.6);
    b.height[i] = n * 0.8 + (pebble > 0.95 ? 0.4 : 0);
    b.rough[i] = wet > 0.6 ? 0.35 : 0.95;
  });
  return b.build(true, 3);
}

export function woodTex(seed = 9): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const plank = Math.floor(v * 4);
    const grain = fbm(u * 0.15 + plank * 0.3, v * 4, 16, 4, seed + plank);
    const k = 0.6 + grain * 0.5 + hash(plank, 0, seed) * 0.15;
    b.set(i, 0.42 * k, 0.3 * k, 0.18 * k);
    const pv = (v * 4) % 1;
    let h = grain * 0.3;
    if (pv < 0.03 || pv > 0.97) { h -= 0.8; b.mul(i, 0.4); }
    b.height[i] = h;
    b.rough[i] = 0.85;
  });
  return b.build(true, 2);
}

/** Neutral worn fabric (tinted per enemy via material color). */
export function fabricTex(seed = 10): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    const weave = ((x + y) % 2) * 0.04 + ((x >> 1) % 2) * 0.02;
    const n = fbm(u, v, 6, 4, seed);
    const blood = fbm(u, v, 3, 5, seed + 4);
    const tear = fbm(u, v, 8, 3, seed + 8);
    const k = 0.7 + n * 0.35 + weave;
    b.set(i, k, k, k);
    if (blood > 0.6) b.mix(i, 0.25, 0.02, 0.02, Math.min(1, (blood - 0.6) * 5));
    if (tear > 0.72) b.mul(i, 0.35);
    b.height[i] = n * 0.4 + weave * 3;
    b.rough[i] = 0.95;
  });
  return b.build(true, 2);
}

/** Painted metal with chipped paint for props / weapons. */
export function paintedMetalTex(seed = 12, paint: [number, number, number] = [0.25, 0.27, 0.26]): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const n = fbm(u, v, 10, 4, seed);
    const chip = fbm(u, v, 12, 4, seed + 1);
    const k = 0.85 + n * 0.25;
    b.set(i, paint[0] * k, paint[1] * k, paint[2] * k);
    let rough = 0.55;
    if (chip > 0.68) { b.set(i, 0.45, 0.45, 0.47); rough = 0.3; }
    b.height[i] = chip > 0.68 ? -0.3 : n * 0.1;
    b.rough[i] = rough + n * 0.2;
  });
  return b.build(true, 2);
}

export function hazardTex(): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const s = ((u + v) * 4) % 1 < 0.5;
    const n = fbm(u, v, 8, 4, 77);
    const k = 0.75 + n * 0.3;
    if (s) b.set(i, 0.75 * k, 0.58 * k, 0.08 * k); else b.set(i, 0.06 * k, 0.06 * k, 0.06 * k);
    if (n > 0.65) b.mix(i, 0.3, 0.28, 0.25, 0.7);
    b.height[i] = n * 0.2;
    b.rough[i] = 0.7;
  });
  return b.build(true, 1);
}

// ------------------------------------------------------------------ sprites / decals (canvas)

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function canvasTex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 2x2 atlas of blood splatters (alpha). */
export function bloodAtlas(): THREE.Texture {
  const [c, g] = canvas(512, 512);
  let seed = 99;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 256 + 128, oy = Math.floor(k / 2) * 256 + 128;
    g.fillStyle = 'rgba(70,3,4,1)';
    g.beginPath();
    const r0 = 40 + rnd() * 20;
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.2) {
      const r = r0 * (0.75 + rnd() * 0.45);
      const x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r;
      if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.fill();
    for (let d = 0; d < 26; d++) {
      const a = rnd() * Math.PI * 2, dist = r0 + rnd() * 70, rr = 2 + rnd() * 9;
      g.beginPath();
      g.arc(ox + Math.cos(a) * dist, oy + Math.sin(a) * dist, rr, 0, Math.PI * 2);
      g.fill();
      // streak toward center
      g.lineWidth = rr * 0.8;
      g.strokeStyle = 'rgba(70,3,4,1)';
      g.beginPath();
      g.moveTo(ox + Math.cos(a) * r0 * 0.8, oy + Math.sin(a) * r0 * 0.8);
      g.lineTo(ox + Math.cos(a) * dist, oy + Math.sin(a) * dist);
      g.stroke();
    }
    // darker core
    const grd = g.createRadialGradient(ox, oy, 0, ox, oy, r0);
    grd.addColorStop(0, 'rgba(25,0,0,0.9)');
    grd.addColorStop(1, 'rgba(25,0,0,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(ox, oy, r0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(70,3,4,1)';
  }
  return canvasTex(c);
}

export function bulletHoleTex(): THREE.Texture {
  const [c, g] = canvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  grd.addColorStop(0, 'rgba(0,0,0,1)');
  grd.addColorStop(0.18, 'rgba(10,10,10,1)');
  grd.addColorStop(0.3, 'rgba(40,40,40,0.8)');
  grd.addColorStop(1, 'rgba(60,60,60,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return canvasTex(c);
}

/**
 * 2x2 atlas for wounds that stick to bodies: 0 bullet hole, 1 open wound, 2 severe gash (bone showing), 3 blood soak.
 */
/**
 * Wound atlas in the low-poly style: flat-coloured polygons and triangle fans (no photographic gradients),
 * so marks read as part of the faceted bodies. 2x2: hole, open wound, gash with bone, blood soak.
 */
export function woundAtlas(): THREE.Texture {
  const [c, g] = canvas(512, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ring = (cx: number, cy: number, r: number, n: number, jag: number) => {
    const pts: [number, number][] = [];
    const off = rnd() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.4;
      const rr = r * (1 - jag / 2 + rnd() * jag);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return pts;
  };
  const poly = (pts: [number, number][], fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  /** triangle fan with alternating tones: a faceted crater */
  const fan = (cx: number, cy: number, r: number, n: number, tones: string[]) => {
    const pts = ring(cx, cy, r, n, 0.35);
    const ctr: [number, number] = [cx + (rnd() - 0.5) * r * 0.2, cy + (rnd() - 0.5) * r * 0.2];
    for (let i = 0; i < n; i++) poly([ctr, pts[i], pts[(i + 1) % n]], tones[i % tones.length]);
  };
  const shard = (cx: number, cy: number, len: number, w: number, fill: string) => {
    const a = rnd() * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    poly([[cx - sa * w, cy + ca * w], [cx + sa * w, cy - ca * w], [cx + ca * len, cy + sa * len]], fill);
  };
  // 0: bullet hole
  {
    const cx = 128, cy = 128;
    poly(ring(cx, cy, 64, 7, 0.45), 'rgba(78,13,11,0.92)');
    fan(cx, cy, 38, 7, ['#6e110d', '#3e0605', '#8c1d16', '#520907']);
    poly(ring(cx, cy, 15, 5, 0.3), '#050101');
  }
  // 1: open wound
  {
    const cx = 384, cy = 128;
    poly(ring(cx, cy, 100, 9, 0.4), 'rgba(78,13,11,0.95)');
    fan(cx, cy, 70, 9, ['#a3301f', '#5c0c08', '#c2432f', '#3a0604', '#8a2116']);
    for (let k = 0; k < 6; k++) shard(cx + (rnd() - 0.5) * 80, cy + (rnd() - 0.5) * 80, 20 + rnd() * 16, 6, rnd() < 0.5 ? '#c84a36' : '#6a120d');
    poly(ring(cx, cy, 24, 6, 0.35), '#070101');
  }
  // 2: severe gash with bone
  {
    const cx = 128, cy = 384;
    poly(ring(cx, cy, 120, 10, 0.35), 'rgba(70,10,9,0.96)');
    fan(cx, cy, 92, 11, ['#b23a28', '#4a0806', '#8e2318', '#d0573f', '#2c0403']);
    for (let k = 0; k < 4; k++) shard(cx + (rnd() - 0.5) * 70, cy + (rnd() - 0.5) * 70, 34 + rnd() * 20, 9, k % 2 ? '#e0d6b4' : '#c9bc92');
    poly(ring(cx + 10, cy - 6, 30, 6, 0.4), '#060101');
  }
  // 3: blood soak with straight drips
  {
    const cx = 384, cy = 350;
    poly(ring(cx, cy, 84, 9, 0.5), 'rgba(70,8,7,0.82)');
    poly(ring(cx + 12, cy - 10, 50, 7, 0.4), 'rgba(92,14,11,0.75)');
    for (let k = 0; k < 6; k++) {
      const x = cx - 55 + rnd() * 110, w = 5 + rnd() * 8, l = 70 + rnd() * 70;
      poly([[x - w, cy + 20], [x + w, cy + 20], [x + rnd() * 4, Math.min(500, cy + l)]], 'rgba(66,6,5,0.8)');
    }
  }
  const t = canvasTex(c);
  t.generateMipmaps = true;
  return t;
}

export function glowTex(): THREE.Texture {
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

export function flashTex(): THREE.Texture {
  const [c, g] = canvas(128, 128);
  g.translate(64, 64);
  for (let k = 0; k < 7; k++) {
    g.rotate((Math.PI * 2) / 7 + Math.random() * 0.2);
    const grd = g.createLinearGradient(0, 0, 60, 0);
    grd.addColorStop(0, 'rgba(255,240,200,1)');
    grd.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -7); g.lineTo(58 * (0.6 + Math.random() * 0.4), 0); g.lineTo(0, 7);
    g.fill();
  }
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  grd.addColorStop(0, 'rgba(255,255,240,1)');
  grd.addColorStop(1, 'rgba(255,180,80,0)');
  g.fillStyle = grd;
  g.fillRect(-64, -64, 128, 128);
  return canvasTex(c);
}

export function smokeTex(): THREE.Texture {
  const [c, g] = canvas(128, 128);
  const id = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const d = Math.hypot(x - 64, y - 64) / 64;
    const n = fbm(x / 128, y / 128, 4, 4, 31);
    const a = Math.max(0, 1 - d) ** 1.5 * (0.4 + n * 0.9);
    const i = (y * 128 + x) * 4;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = 200 + n * 55;
    id.data[i + 3] = Math.min(255, a * 255);
  }
  g.putImageData(id, 0, 0);
  return canvasTex(c);
}

export function crackTex(): THREE.Texture {
  const [c, g] = canvas(256, 256);
  g.strokeStyle = 'rgba(0,0,0,0.9)';
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const branch = (x: number, y: number, a: number, len: number, w: number) => {
    if (len < 6 || w < 0.4) return;
    g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y);
    const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
    g.lineTo(nx, ny); g.stroke();
    branch(nx, ny, a + (rnd() - 0.5) * 0.9, len * 0.75, w * 0.75);
    if (rnd() < 0.5) branch(nx, ny, a + (rnd() - 0.5) * 2, len * 0.6, w * 0.6);
  };
  for (let k = 0; k < 8; k++) branch(128, 128, (k / 8) * Math.PI * 2 + rnd(), 30 + rnd() * 20, 4);
  return canvasTex(c);
}

/** Chalk outline of a weapon with its name and price (wall buy). */
/** Wall-buy chalk board: silhouette, name and price; scrap weapons sold later also chalk the round. */
export function chalkTex(name: string, cost: number, category: string, round = 0): THREE.Texture {
  const [c, g] = canvas(512, 256);
  g.strokeStyle = 'rgba(235,235,225,0.9)';
  g.fillStyle = 'rgba(235,235,225,0.92)';
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(255,255,255,0.4)';
  g.shadowBlur = 6;
  // silhouette by category
  const L = category === 'sniper' ? 420 : category === 'pistol' ? 200 : category === 'smg' ? 300 : category === 'shotgun' ? 380 : 360;
  const x0 = 256 - L / 2, y0 = 95;
  g.beginPath();
  g.moveTo(x0, y0); g.lineTo(x0 + L * 0.72, y0); g.lineTo(x0 + L * 0.72, y0 - 8); g.lineTo(x0 + L, y0 - 8); g.lineTo(x0 + L, y0 + 8);
  g.lineTo(x0 + L * 0.7, y0 + 14); g.lineTo(x0 + L * 0.7, y0 + 26);
  g.lineTo(x0 + L * 0.42, y0 + 26);
  if (category !== 'pistol' && category !== 'shotgun') { g.lineTo(x0 + L * 0.42, y0 + 70); g.lineTo(x0 + L * 0.34, y0 + 70); g.lineTo(x0 + L * 0.36, y0 + 26); }
  g.lineTo(x0 + L * 0.28, y0 + 26); g.lineTo(x0 + L * 0.22, y0 + 72); g.lineTo(x0 + L * 0.13, y0 + 72); g.lineTo(x0 + L * 0.17, y0 + 26);
  if (category !== 'pistol') { g.lineTo(x0 + L * 0.08, y0 + 26); g.lineTo(x0, y0 + 46); g.lineTo(x0 - 6, y0 + 46); g.lineTo(x0 - 6, y0); }
  g.closePath();
  g.stroke();
  if (category === 'sniper') { g.strokeRect(x0 + L * 0.35, y0 - 30, L * 0.25, 20); }
  g.font = 'bold 38px "Arial Narrow", Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText(name.toUpperCase(), 256, 220);
  g.font = 'bold 30px "Arial Narrow", Impact, sans-serif';
  g.fillText(String(cost), 256, 32);
  if (round > 1) {
    g.font = 'bold 24px "Arial Narrow", Impact, sans-serif';
    g.textAlign = 'right';
    g.fillText(`RODADA ${round}+`, 500, 30);
    g.strokeRect(372, 6, 134, 34);
    g.textAlign = 'center';
  }
  // rough chalk texture: erase random speckles
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 2500; k++) { g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  return canvasTex(c);
}

/** Glowing perk sign. */
export function perkSignTex(name: string, color: string, symbol: number): THREE.Texture {
  const [c, g] = canvas(256, 512);
  g.fillStyle = '#0b0b0c';
  g.fillRect(0, 0, 256, 512);
  g.strokeStyle = color; g.lineWidth = 6;
  g.shadowColor = color; g.shadowBlur = 18;
  g.strokeRect(14, 14, 228, 484);
  // icon
  g.save();
  g.translate(128, 170);
  drawPerkIcon(g, symbol, color, 70);
  g.restore();
  g.fillStyle = color;
  g.font = 'bold 34px "Arial Narrow", Impact, sans-serif';
  g.textAlign = 'center';
  const words = name.toUpperCase().split(' ');
  words.forEach((w, i) => g.fillText(w, 128, 330 + i * 40));
  return canvasTex(c);
}

export function drawPerkIcon(g: CanvasRenderingContext2D, symbol: number, color: string, r: number) {
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = r * 0.12;
  g.beginPath();
  switch (symbol) {
    case 0: // vitality: heart/plus
      g.moveTo(0, r * 0.7);
      g.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.5, -r * 0.9, 0, -r * 0.35);
      g.bezierCurveTo(r * 0.5, -r * 0.9, r * 1.2, -r * 0.1, 0, r * 0.7);
      g.fill();
      break;
    case 1: // speed: chevrons
      for (let k = -1; k <= 1; k++) { g.moveTo(-r * 0.5 + k * r * 0.45, -r * 0.6); g.lineTo(k * r * 0.45, 0); g.lineTo(-r * 0.5 + k * r * 0.45, r * 0.6); }
      g.stroke();
      break;
    case 2: // reload: circular arrow
      g.arc(0, 0, r * 0.6, 0.3, Math.PI * 1.8);
      g.stroke();
      g.beginPath(); g.moveTo(r * 0.75, -r * 0.1); g.lineTo(r * 0.55, r * 0.3); g.lineTo(r * 0.3, -r * 0.05); g.fill();
      break;
    case 3: // steady: crosshair
      g.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      g.moveTo(-r * 0.9, 0); g.lineTo(-r * 0.25, 0); g.moveTo(r * 0.9, 0); g.lineTo(r * 0.25, 0);
      g.moveTo(0, -r * 0.9); g.lineTo(0, -r * 0.25); g.moveTo(0, r * 0.9); g.lineTo(0, r * 0.25);
      g.stroke();
      break;
    case 4: // regen: drop
      g.moveTo(0, -r * 0.8);
      g.bezierCurveTo(r * 0.7, 0, r * 0.6, r * 0.7, 0, r * 0.7);
      g.bezierCurveTo(-r * 0.6, r * 0.7, -r * 0.7, 0, 0, -r * 0.8);
      g.fill();
      break;
    default: // overkill: skull-ish burst
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        g.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      }
      g.stroke();
      g.beginPath(); g.arc(0, 0, r * 0.28, 0, Math.PI * 2); g.fill();
  }
}

/** Text label texture (door prices, signs). */
export function labelTex(lines: string[], color = '#e8e2d0', bg = 'rgba(0,0,0,0)', w = 512, h = 128): THREE.Texture {
  const [c, g] = canvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lh = h / (lines.length + 0.3);
  lines.forEach((l, i) => {
    g.font = `bold ${Math.floor(lh * (i === 0 ? 0.72 : 0.55))}px "Arial Narrow", Impact, sans-serif`;
    g.fillText(l, w / 2, lh * (i + 0.65));
  });
  return canvasTex(c);
}

/** Night sky gradient with faint stars for outdoor yards. */
export function skyTex(): THREE.Texture {
  const [c, g] = canvas(512, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#05070b');
  grd.addColorStop(0.6, '#0d1420');
  grd.addColorStop(1, '#1b2433');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 220; k++) {
    g.fillStyle = `rgba(220,230,255,${Math.random() * 0.6})`;
    g.fillRect(Math.random() * 512, Math.random() * 150, 1, 1);
  }
  return canvasTex(c);
}

/** One weathered plank (grain along u): sun-bleached patches, knots, dirty worn edges. For barricades. */
export function boardTex(seed = 31): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const warp = fbm(u, v, 3, 2, seed + 5) * 0.08;
    const grain = fbm(u * 0.25, v * 2.5 + warp * 6, 8, 4, seed);
    const rings = Math.sin((v * 2.5 + warp * 4 + grain * 0.6) * 40) * 0.5 + 0.5;
    let k = 0.55 + grain * 0.45 + rings * 0.12;
    for (const [ku, kv] of [[0.23, 0.55], [0.71, 0.32]]) {
      const d = Math.hypot((u - ku) * 3.5, v - kv);
      if (d < 0.12) k *= 0.45 + d * 4.5;
    }
    b.set(i, 0.46 * k, 0.33 * k, 0.2 * k);
    const weather = Math.max(0, (fbm(u, v, 5, 3, seed + 9) - 0.45) * 1.8);
    b.mix(i, 0.4 * k, 0.38 * k, 0.35 * k, Math.min(0.7, weather * 0.6));
    const dirt = fbm(u, v, 9, 3, seed + 13);
    if (dirt > 0.62) b.mul(i, 1 - Math.min(0.45, (dirt - 0.62) * 2.5));
    const edge = Math.min(v, 1 - v), end = Math.min(u, 1 - u);
    if (edge < 0.07) b.mul(i, 0.5 + edge * 7);
    if (end < 0.02) b.mul(i, 0.55);
    b.height[i] = grain * 0.35 + rings * 0.05 - (edge < 0.04 ? 0.6 : 0);
    b.rough[i] = 0.9;
  });
  return b.build(false, 2.2);
}

// ---- expanded map rooms ---------------------------------------------------------------------------

/** Distance (in pixels at `size`) to the nearest grid line of `n` cells along a unit coordinate. */
function gridDist(t: number, n: number, size: number) {
  const f = (t * n) % 1;
  return (Math.min(f, 1 - f) * size) / n;
}

/**
 * Great hall walls (texture = 6 m): a dark stone dado to 1.2 m under a moulding, dressed ashlar above
 * with water stains running down it and a carved frieze band near the top. The texture repeats every
 * 6 m, so a 12 m wall reads as two storeys of the same order.
 */
export function ornateWallTex(seed = 40): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 6, 5, seed);
    const fine = fbm(u, v, 48, 2, seed + 1);
    const stain = fbm(u * 1.5, v * 0.25, 6, 4, seed + 3);
    let h = n * 0.3 + fine * 0.15;
    if (v < 0.2) {
      // dado: big dark stone panels with a raised frame
      const pu = (u * 4) % 1, pv = v / 0.2;
      const frame = Math.min(pu, 1 - pu) * S / 4 < 10 || pv < 0.12 || pv > 0.88;
      const k = 0.55 + n * 0.25;
      b.set(i, 0.2 * k, 0.22 * k, 0.21 * k);
      if (frame) { h += 0.5; b.mul(i, 1.25); }
      if (gridDist(u, 4, S) < 2) { h -= 0.6; b.mul(i, 0.5); }
      b.rough[i] = 0.4 + n * 0.3;
    } else if (v < 0.235) {
      // moulding: a rounded rail
      const t = (v - 0.2) / 0.035;
      h = 0.6 + Math.sin(t * Math.PI) * 0.8;
      const k = 0.62 + Math.sin(t * Math.PI) * 0.25 + (fine - 0.5) * 0.1;
      b.set(i, 0.55 * k, 0.5 * k, 0.42 * k);
      b.rough[i] = 0.7;
    } else if (v > 0.84 && v < 0.9) {
      // frieze: a run of carved rosettes
      const t = (v - 0.84) / 0.06;
      const ru = ((u * 12) % 1) - 0.5, rv = t - 0.5;
      const rr = Math.hypot(ru * 1.6, rv);
      const k = 0.7 + n * 0.2;
      b.set(i, 0.6 * k, 0.55 * k, 0.46 * k);
      h = 0.5 + (rr < 0.38 ? (0.38 - rr) * 3 + Math.cos(Math.atan2(rv, ru) * 8) * 0.15 : 0);
      if (t < 0.08 || t > 0.92) { h -= 0.5; b.mul(i, 0.6); }
      b.rough[i] = 0.75;
    } else {
      // ashlar: 1.5 m x 0.75 m blocks, alternate courses offset by half a block
      const vv = (v - 0.235) / (0.84 - 0.235);
      const course = Math.floor(vv * 6);
      const off = course % 2 ? 0.5 : 0;
      const bu = (u * 4 + off) % 1, bv = (vv * 6) % 1;
      const joint = Math.min(bu * S / 4, (1 - bu) * S / 4, bv * S * 0.1, (1 - bv) * S * 0.1) < 2.2;
      const tone = hash(Math.floor(u * 4 + off), course, seed);
      const k = 0.74 + tone * 0.14 + (n - 0.5) * 0.25;
      b.set(i, 0.58 * k, 0.53 * k, 0.44 * k);
      if (joint) { h -= 0.7; b.mul(i, 0.55); }
      b.rough[i] = 0.85;
    }
    // water and soot running down from the top, grime rising from the floor
    const run = Math.max(0, stain - 0.55) * 1.6;
    b.mul(i, 1 - Math.min(0.55, run));
    if (v < 0.06) b.mul(i, 0.75 + v * 4);
    if (hash(x, y, seed) > 0.997) { b.mul(i, 0.5); h -= 0.6; }
    b.height[i] = h;
  });
  return b.build(true, 3);
}

/** Worn chequered marble floor, 1 m slabs (texture = 2 m), veined, cracked and dulled by dirt. */
export function marbleFloorTex(seed = 41): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const tx = Math.floor(u * 2), ty = Math.floor(v * 2);
    const dark = (tx + ty) % 2 === 1;
    const vein = Math.abs(fbm(u + tx * 0.37, v + ty * 0.21, 3, 5, seed + tx * 3 + ty) - 0.5);
    const n = fbm(u, v, 8, 4, seed + 4);
    const dirt = fbm(u, v, 2, 5, seed + 7);
    let r = 0.66, g = 0.63, bb = 0.57;
    if (dark) { r = 0.16; g = 0.19; bb = 0.18; }
    const k = 0.9 + n * 0.15 - Math.max(0, dirt - 0.5) * 0.8;
    b.set(i, r * k, g * k, bb * k);
    if (vein < 0.02) b.mix(i, dark ? 0.45 : 0.32, dark ? 0.46 : 0.3, dark ? 0.42 : 0.26, 0.6);
    let h = n * 0.1;
    if (gridDist(u, 2, S) < 1.6 || gridDist(v, 2, S) < 1.6) { h -= 0.7; b.mul(i, 0.4); }
    const crack = Math.abs(fbm(u, v, 4, 4, seed + 11) - 0.5);
    if (crack < 0.006) { h -= 0.5; b.mul(i, 0.45); }
    b.height[i] = h;
    b.rough[i] = 0.18 + dirt * 0.6;
  });
  return b.build(true, 1.6);
}

/** Coffered plaster ceiling: one deep square coffer per 2 m, water damage spreading across it. */
export function cofferTex(seed = 42): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const n = fbm(u, v, 4, 4, seed);
    const water = fbm(u, v, 2, 4, seed + 2);
    const e = Math.min(u, 1 - u, v, 1 - v);
    let h = 0;
    let k = 0.55 + n * 0.12;
    if (e < 0.08) { h = 1; k *= 1.05; } else if (e < 0.16) { h = 1 - (e - 0.08) / 0.08; k *= 0.8 + h * 0.2; } else { h = 0; k *= 0.72; }
    const c = Math.hypot(u - 0.5, v - 0.5);
    if (c < 0.07) { h = 0.6; k *= 1.1; }
    k -= Math.max(0, water - 0.56) * 1.1;
    b.set(i, k * 0.95, k * 0.9, k * 0.8);
    b.height[i] = h;
    b.rough[i] = 0.95;
  });
  return b.build(true, 3);
}

/**
 * Hospital wall (texture = 6 m): a washable green-grey paint to 1.2 m, a dark rail, then cream paint
 * peeling off in patches down to the plaster, with grime at the skirting.
 */
export function hospitalWallTex(seed = 43): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const n = fbm(u, v, 8, 4, seed);
    const peel = fbm(u, v, 5, 5, seed + 2);
    const grime = fbm(u * 2, v * 0.4, 5, 4, seed + 5);
    let h = n * 0.1;
    if (v < 0.2) {
      const k = 0.85 + n * 0.2;
      b.set(i, 0.34 * k, 0.42 * k, 0.38 * k);
      b.rough[i] = 0.45;
    } else if (v < 0.215) {
      b.set(i, 0.12, 0.14, 0.13);
      h = 0.6;
      b.rough[i] = 0.35;
    } else {
      const k = 0.88 + n * 0.15;
      b.set(i, 0.66 * k, 0.64 * k, 0.55 * k);
      b.rough[i] = 0.7;
    }
    if (peel > 0.62) {
      // flaking paint: rough plaster under a raised edge
      const t = Math.min(1, (peel - 0.62) * 12);
      b.mix(i, 0.42, 0.38, 0.33, t);
      h -= t * 0.4;
      if (t < 0.4) h += 0.4;
      b.rough[i] = 0.95;
    }
    b.mul(i, 1 - Math.max(0, grime - 0.52) * 1.2);
    if (v < 0.05) b.mul(i, 0.6 + v * 8);
    b.height[i] = h;
  });
  return b.build(true, 2.5);
}

/** Hospital floor: 0.5 m vinyl tiles in two tones, scuffed, dirt along the seams (texture = 2 m). */
export function vinylFloorTex(seed = 44): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const tx = Math.floor(u * 4), ty = Math.floor(v * 4);
    const alt = (tx + ty) % 2 === 0;
    const n = fbm(u, v, 12, 4, seed);
    const dirt = fbm(u, v, 2, 5, seed + 3);
    const k = 0.85 + n * 0.15 + hash(tx, ty, seed) * 0.08 - Math.max(0, dirt - 0.45) * 0.9;
    if (alt) b.set(i, 0.55 * k, 0.57 * k, 0.53 * k); else b.set(i, 0.36 * k, 0.43 * k, 0.4 * k);
    let h = n * 0.1;
    if (gridDist(u, 4, S) < 1.2 || gridDist(v, 4, S) < 1.2) { h -= 0.5; b.mul(i, 0.55); }
    if (hash(x >> 3, y >> 3, seed + 9) > 0.985) b.mul(i, 0.7); // scuffs
    b.height[i] = h;
    b.rough[i] = 0.3 + dirt * 0.55;
  });
  return b.build(true, 1.5);
}

/**
 * Glazed wall tiles (texture = 3 m, 0.25 m tiles): white over a dark green band to 1 m; crazed glaze,
 * missing tiles, rust and damp seeping down the grout. The underground hospital and its light wells.
 */
export function whiteTileTex(seed = 45): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const N = 12;
    const tx = Math.floor(u * N), ty = Math.floor(v * N);
    const tile = hash(tx, ty, seed);
    const damp = fbm(u * 1.5, v * 0.5, 5, 5, seed + 2);
    const n = fbm(u, v, 24, 3, seed + 1);
    let r = 0.74, g = 0.75, bb = 0.71;
    if (ty < 4) { r = 0.14; g = 0.27; bb = 0.22; }
    const k = 0.9 + tile * 0.1 + (n - 0.5) * 0.06;
    b.set(i, r * k, g * k, bb * k);
    const gd = Math.min(gridDist(u, N, S), gridDist(v, N, S));
    let h = 0.5 + Math.min(1, gd / 4) * 0.2;
    let rough = 0.2;
    if (gd < 1.5) { h = 0; b.set(i, 0.3, 0.29, 0.26); rough = 0.9; }
    if (tile > 0.95) { b.set(i, 0.32, 0.3, 0.27); h = -0.2; rough = 0.95; } // tile gone: bare mortar bed
    const wet = Math.max(0, damp - 0.5) * 1.8;
    b.mix(i, 0.3, 0.2, 0.1, Math.min(0.7, wet));
    b.height[i] = h;
    b.rough[i] = rough + wet * 0.3;
  });
  return b.build(true, 2.5);
}

/** Red quarry tiles, wet in patches (underground hospital floors; texture = 2 m, 0.33 m tiles). */
export function quarryTileTex(seed = 46): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const tx = Math.floor(u * 6), ty = Math.floor(v * 6);
    const n = fbm(u, v, 12, 4, seed);
    const wet = fbm(u, v, 2, 5, seed + 2);
    const k = 0.8 + hash(tx, ty, seed) * 0.2 + (n - 0.5) * 0.2;
    b.set(i, 0.36 * k, 0.16 * k, 0.11 * k);
    let h = n * 0.2;
    if (gridDist(u, 6, S) < 2 || gridDist(v, 6, S) < 2) { h -= 0.7; b.set(i, 0.2, 0.18, 0.16); }
    if (wet > 0.58) b.mul(i, 0.6);
    b.height[i] = h;
    b.rough[i] = wet > 0.58 ? 0.12 : 0.75;
  });
  return b.build(true, 2);
}

/**
 * Industrial shed wall (texture = 4 m): corrugated steel cladding in faded blue-grey paint, rusted
 * at the laps, over a 1 m concrete plinth.
 */
export function corrugatedTex(seed = 47): TexSet {
  const b = new Builder(S);
  b.each((u, v, i) => {
    const n = fbm(u, v, 8, 4, seed);
    const rust = fbm(u * 0.5, v * 2, 4, 5, seed + 1);
    if (v < 0.25) {
      const k = 0.75 + n * 0.3;
      b.set(i, 0.4 * k, 0.4 * k, 0.39 * k);
      b.height[i] = n * 0.4 - (v > 0.235 ? 0.6 : 0);
      if (v > 0.235) b.mul(i, 0.5);
      b.rough[i] = 0.9;
      return;
    }
    const rib = Math.sin(u * Math.PI * 2 * 26);
    const k = 0.8 + n * 0.2 + rib * 0.08;
    b.set(i, 0.25 * k, 0.3 * k, 0.33 * k);
    const sheet = gridDist(u, 4, S) < 2 || gridDist((v - 0.25) / 0.75, 2, S) < 2;
    const rt = Math.max(0, rust - 0.52) * 2.5 + (sheet ? 0.5 : 0) * Math.max(0, rust - 0.3);
    b.mix(i, 0.38, 0.18, 0.07, Math.min(1, rt));
    b.height[i] = rib * 0.5 + (sheet ? -0.4 : 0);
    b.rough[i] = 0.5 + rt * 0.4;
  });
  return b.build(true, 3.5);
}

/** Burnt, cracked concrete (the destroyed industrial complex). */
export function scorchedTex(seed = 48): TexSet {
  const b = new Builder(S);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 4, 5, seed);
    const soot = fbm(u, v, 3, 5, seed + 4);
    const crack = Math.abs(fbm(u, v, 5, 5, seed + 9) - 0.5);
    let k = 0.7 + n * 0.35;
    const t = Math.max(0, soot - 0.4) * 2.2;
    b.set(i, 0.42 * k, 0.4 * k, 0.37 * k);
    b.mix(i, 0.05, 0.045, 0.04, Math.min(0.92, t));
    let h = n * 0.6;
    if (crack < 0.01) { h -= 0.9; b.mul(i, 0.3); }
    if (hash(x >> 2, y >> 2, seed) > 0.992) { h -= 0.8; b.mul(i, 0.5); } // spalling
    // exposed rebar grid where the face is gone
    if (soot > 0.72 && (gridDist(u, 8, S) < 1.5 || gridDist(v, 8, S) < 1.5)) { b.set(i, 0.25, 0.12, 0.05); h += 0.4; }
    b.height[i] = h;
    b.rough[i] = 0.95;
    void k;
  });
  return b.build(true, 3);
}

// ------------------------------------------------------------------------------------------------ Escola map
// (256 px: the campus is large and seen mostly at night, and these are built on low-end machines too)

/** Unkempt lawn at night: long grass in tufts, dead patches, mud where people walked (texture = 4 m). */
export function grassTex(seed = 60, tint: [number, number, number] = [0.2, 0.27, 0.13]): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 10, 5, seed);
    const dead = fbm(u, v, 3, 4, seed + 4);
    const blade = hash(x, y, seed) * 0.35 + hash(x >> 1, y, seed + 1) * 0.25;
    const k = 0.62 + n * 0.5 + blade * 0.5;
    b.set(i, tint[0] * k, tint[1] * k, tint[2] * k);
    if (dead > 0.58) b.mix(i, 0.3 * k, 0.26 * k, 0.15 * k, Math.min(1, (dead - 0.58) * 4));
    if (dead < 0.3) b.mix(i, 0.16, 0.13, 0.1, Math.min(0.8, (0.3 - dead) * 5));
    b.height[i] = n * 0.6 + blade;
    b.rough[i] = 0.95;
  });
  return b.build(true, 2);
}

/** Poured rubber of the playground, red with flecks, faded and torn in places (texture = 3 m). */
export function rubberTex(seed = 61): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 6, 4, seed);
    const fleck = hash(x, y, seed);
    const k = 0.75 + n * 0.35;
    b.set(i, 0.42 * k, 0.12 * k, 0.1 * k);
    if (fleck > 0.86) b.set(i, 0.22, 0.24, 0.3);
    else if (fleck > 0.8) b.set(i, 0.5, 0.42, 0.18);
    const worn = fbm(u, v, 2, 4, seed + 7);
    if (worn > 0.64) b.mix(i, 0.18, 0.16, 0.15, 0.8);
    b.height[i] = fleck * 0.3 + n * 0.2;
    b.rough[i] = 0.92;
  });
  return b.build(true, 1.5);
}

/** Square concrete pavers with dirt and moss in the joints (texture = 4 m, 0.5 m slabs). */
export function pavingTex(seed = 62): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const N = 8;
    const tx = Math.floor(u * N), ty = Math.floor(v * N);
    const n = fbm(u, v, 16, 4, seed);
    const stain = fbm(u, v, 3, 4, seed + 3);
    const k = 0.82 + hash(tx, ty, seed) * 0.16 + (n - 0.5) * 0.18 - Math.max(0, stain - 0.55) * 0.8;
    b.set(i, 0.5 * k, 0.49 * k, 0.46 * k);
    let h = 0.6 + n * 0.2;
    if (gridDist(u, N, 256) < 1.3 || gridDist(v, N, 256) < 1.3) { h = 0; b.set(i, 0.13, 0.15, 0.1); }
    b.height[i] = h;
    b.rough[i] = 0.85;
  });
  return b.build(true, 2);
}

/**
 * Painted concrete-block classroom wall (texture = 4 m high): cream blocks over a coloured wainscot to 1.1 m with a
 * dark rubber skirting; damp stains, scuffs, scribbles and peeling paint.
 */
export function schoolWallTex(seed = 63, band: [number, number, number] = [0.22, 0.34, 0.5]): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    // v = 0 at the floor (wall quads map y / scale)
    const fromFloor = v * 4;
    const by = Math.floor(v * 20), off = by % 2 ? 0.5 : 0;
    const bu = (u * 10 + off) % 1, bv = (v * 20) % 1;
    const joint = Math.min(bu, 1 - bu) * 25.6 < 0.7 || Math.min(bv, 1 - bv) * 12.8 < 0.6;
    const n = fbm(u, v, 14, 4, seed);
    const damp = fbm(u * 0.7, v * 0.3, 4, 5, seed + 5);
    let r = 0.68, g = 0.64, bb = 0.54;
    if (fromFloor < 0.12) { r = 0.06; g = 0.06; bb = 0.06; }
    else if (fromFloor < 1.1) { [r, g, bb] = band; }
    else if (fromFloor < 1.18) { r = 0.3; g = 0.3; bb = 0.3; }
    const k = 0.9 + (n - 0.5) * 0.2;
    b.set(i, r * k, g * k, bb * k);
    if (joint) b.mul(i, 0.86);
    if (damp > 0.6) b.mix(i, 0.25, 0.22, 0.14, Math.min(0.6, (damp - 0.6) * 2.5));
    if (fromFloor > 0.4 && fromFloor < 1.6 && hash(x >> 2, y >> 3, seed + 2) > 0.992) b.set(i, 0.08, 0.08, 0.12); // scribbles
    const peel = fbm(u, v, 9, 3, seed + 9);
    if (peel > 0.72) b.mix(i, 0.5, 0.5, 0.48, 0.7);
    b.height[i] = (joint ? 0 : 0.5) + n * 0.15 - (peel > 0.72 ? 0.2 : 0);
    b.rough[i] = 0.7;
  });
  return b.build(true, 2);
}

/** Bare painted concrete blocks (gym, stores): grey-white, grimy at the bottom (texture = 4 m). */
export function blockWallTex(seed = 64): TexSet {
  const b = new Builder(256);
  b.each((u, v, i) => {
    const by = Math.floor(v * 20), off = by % 2 ? 0.5 : 0;
    const bu = (u * 10 + off) % 1, bv = (v * 20) % 1;
    const joint = Math.min(bu, 1 - bu) * 25.6 < 0.7 || Math.min(bv, 1 - bv) * 12.8 < 0.6;
    const n = fbm(u, v, 14, 4, seed);
    const grime = Math.max(0, v - 0.7) * 1.6 + Math.max(0, fbm(u, v, 3, 4, seed + 2) - 0.55);
    const k = 0.92 + (n - 0.5) * 0.2 - grime * 0.5;
    b.set(i, 0.62 * k, 0.62 * k, 0.6 * k);
    if (joint) b.mul(i, 0.84);
    b.height[i] = (joint ? 0 : 0.5) + n * 0.2;
    b.rough[i] = 0.8;
  });
  return b.build(true, 2);
}

/** Varnished maple strips of a gym floor (texture = 2 m), scuffed and water-stained; court lines are not on it. */
export function gymFloorTex(seed = 65, tone: [number, number, number] = [0.58, 0.4, 0.22]): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x) => {
    const strip = Math.floor(u * 28);
    const len = Math.floor(v * 3 + hash(strip, 0, seed) * 3);
    const grain = fbm(u * 8, v * 0.6, 20, 3, seed + strip);
    const k = 0.8 + hash(strip, len, seed) * 0.25 + (grain - 0.5) * 0.25;
    b.set(i, tone[0] * k, tone[1] * k, tone[2] * k);
    const edge = ((u * 28) % 1) * 9.1 < 0.6;
    if (edge) b.mul(i, 0.6);
    const stain = fbm(u, v, 2, 4, seed + 4);
    if (stain > 0.62) b.mul(i, 0.65);
    b.height[i] = edge ? 0 : 0.4 + grain * 0.1;
    b.rough[i] = stain > 0.62 ? 0.8 : 0.35;
    void x;
  });
  return b.build(true, 1.2);
}

/** Office carpet tiles: blue-grey loops, stained and worn along the walk lines (texture = 2 m). */
export function carpetTex(seed = 66): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    const tx = Math.floor(u * 4), ty = Math.floor(v * 4);
    const loop = hash(x, y, seed);
    const stain = fbm(u, v, 3, 4, seed + 2);
    const k = 0.75 + loop * 0.3 + (tx + ty) % 2 * 0.05 - Math.max(0, stain - 0.55) * 1.2;
    b.set(i, 0.2 * k, 0.24 * k, 0.3 * k);
    b.height[i] = loop * 0.4;
    b.rough[i] = 1;
  });
  return b.build(true, 1);
}

/** Chain-link mesh (alpha): diamond wires on transparent, a little rust (texture = 1 m). */
export function chainLinkTex(): THREE.Texture {
  const [c, g] = canvas(128, 128);
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(150,155,150,1)';
  g.lineWidth = 2.2;
  for (let k = -128; k < 256; k += 16) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke();
    g.beginPath(); g.moveTo(k + 128, 0); g.lineTo(k, 128); g.stroke();
  }
  g.fillStyle = 'rgba(110,60,30,0.6)';
  for (let k = 0; k < 40; k++) g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Overgrown hedge leaves (texture = 2 m). */
export function hedgeTex(seed = 67): TexSet {
  const b = new Builder(256);
  b.each((u, v, i, x, y) => {
    const n = fbm(u, v, 18, 4, seed);
    const leaf = hash(x >> 1, y >> 1, seed);
    const k = 0.45 + n * 0.6 + leaf * 0.35;
    b.set(i, 0.09 * k, 0.16 * k, 0.07 * k);
    if (leaf > 0.93) b.set(i, 0.2, 0.17, 0.08);
    b.height[i] = n + leaf * 0.5;
    b.rough[i] = 0.9;
  });
  return b.build(true, 3);
}
