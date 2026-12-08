/**
 * Offline DSP on plain Float32Arrays: the building blocks the weapon / foley / room-impulse renderers use to
 * bake their sample banks. Pure functions (no WebAudio), so the same code runs on the main thread, in the
 * bank worker and under node in the tests.
 */

/** Small fast seeded PRNG (mulberry32): banks are reproducible per key, variants differ by seed only. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 0x9e3779b9; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** uniform in [-1, 1) */
  sym() { return this.next() * 2 - 1; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  /** multiplicative jitter: 1 ± amt */
  jit(amt: number) { return 1 + this.sym() * amt; }
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const secs = (s: number, sr: number) => Math.max(1, Math.round(s * sr));

// ------------------------------------------------------------------------------------------------ noise
export function white(n: number, rng: Rng): Float32Array {
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = rng.sym();
  return o;
}
/** Pink (-3 dB/oct), Paul Kellet's economy filter. */
export function pink(n: number, rng: Rng): Float32Array {
  const o = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = rng.sym();
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    o[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
  }
  return o;
}
/** Brown (-6 dB/oct), leaky integrator. */
export function brown(n: number, rng: Rng): Float32Array {
  const o = new Float32Array(n);
  let y = 0;
  for (let i = 0; i < n; i++) { y = (y + rng.sym() * 0.08) * 0.996; o[i] = y * 3; }
  return o;
}

// ------------------------------------------------------------------------------------------------ filters
export type BqType = 'lp' | 'hp' | 'bp' | 'peak' | 'ls' | 'hs' | 'notch';

function coefs(type: BqType, f: number, q: number, sr: number, db: number) {
  const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr;
  const cw = Math.cos(w), sw = Math.sin(w);
  const a = sw / (2 * Math.max(0.05, q));
  const A = Math.pow(10, db / 40);
  let b0 = 0, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  switch (type) {
    case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + a; a1 = -2 * cw; a2 = 1 - a; break;
    case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + a; a1 = -2 * cw; a2 = 1 - a; break;
    case 'bp': b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * cw; a2 = 1 - a; break;
    case 'notch': b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + a; a1 = -2 * cw; a2 = 1 - a; break;
    case 'peak': b0 = 1 + a * A; b1 = -2 * cw; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * cw; a2 = 1 - a / A; break;
    case 'ls': {
      const s = 2 * Math.sqrt(A) * a;
      b0 = A * (A + 1 - (A - 1) * cw + s); b1 = 2 * A * (A - 1 - (A + 1) * cw); b2 = A * (A + 1 - (A - 1) * cw - s);
      a0 = A + 1 + (A - 1) * cw + s; a1 = -2 * (A - 1 + (A + 1) * cw); a2 = A + 1 + (A - 1) * cw - s; break;
    }
    case 'hs': {
      const s = 2 * Math.sqrt(A) * a;
      b0 = A * (A + 1 + (A - 1) * cw + s); b1 = -2 * A * (A - 1 + (A + 1) * cw); b2 = A * (A + 1 + (A - 1) * cw - s);
      a0 = A + 1 - (A - 1) * cw + s; a1 = 2 * (A - 1 - (A + 1) * cw); a2 = A + 1 - (A - 1) * cw - s; break;
    }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** RBJ biquad, in place. */
export function bq(x: Float32Array, type: BqType, f: number, q: number, sr: number, db = 0): Float32Array {
  const [b0, b1, b2, a1, a2] = coefs(type, f, q, sr, db);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

/** Biquad whose cutoff glides exponentially f0 → f1 over the buffer (coefficients refreshed every 32 samples). */
export function bqSweep(x: Float32Array, type: BqType, f0: number, f1: number, q: number, sr: number, glide = x.length): Float32Array {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let c = coefs(type, f0, q, sr, 0);
  const r = Math.log(f1 / f0);
  for (let i = 0; i < x.length; i++) {
    if ((i & 31) === 0) c = coefs(type, f0 * Math.exp(r * Math.min(1, i / glide)), q, sr, 0);
    const v = x[i];
    const y = c[0] * v + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

/** One-pole lowpass, in place (cheap air / distance damping). */
export function lp1(x: Float32Array, f: number, sr: number): Float32Array {
  const k = 1 - Math.exp((-2 * Math.PI * f) / sr);
  let y = 0;
  for (let i = 0; i < x.length; i++) { y += k * (x[i] - y); x[i] = y; }
  return x;
}
/** DC blocker / sub rumble removal. */
export function dcBlock(x: Float32Array, f = 22, sr = 48000): Float32Array { return bq(x, 'hp', f, 0.7, sr); }

// ------------------------------------------------------------------------------------------------ envelopes
/** Multiply by attack-then-exponential-decay envelope starting at sample `at`; zero before it. */
export function envAD(x: Float32Array, sr: number, at: number, attack: number, tau: number): Float32Array {
  const s0 = Math.round(at * sr), a = Math.max(1, attack * sr), k = 1 / Math.max(1e-4, tau * sr);
  for (let i = 0; i < x.length; i++) {
    const j = i - s0;
    if (j < 0) { x[i] = 0; continue; }
    const g = j < a ? j / a : Math.exp(-(j - a) * k);
    x[i] *= g;
  }
  return x;
}
/** Envelope with a hold plateau (friction, rattles): attack, hold, then decay. */
export function envAHD(x: Float32Array, sr: number, at: number, attack: number, hold: number, tau: number): Float32Array {
  const s0 = Math.round(at * sr), a = Math.max(1, attack * sr), h = hold * sr, k = 1 / Math.max(1e-4, tau * sr);
  for (let i = 0; i < x.length; i++) {
    const j = i - s0;
    if (j < 0) { x[i] = 0; continue; }
    x[i] *= j < a ? j / a : j < a + h ? 1 : Math.exp(-(j - a - h) * k);
  }
  return x;
}
export function fadeOut(x: Float32Array, n: number): Float32Array {
  const m = Math.min(n, x.length);
  for (let i = 0; i < m; i++) x[x.length - 1 - i] *= i / m;
  return x;
}
export function fadeIn(x: Float32Array, n: number): Float32Array {
  const m = Math.min(n, x.length);
  for (let i = 0; i < m; i++) x[i] *= i / m;
  return x;
}

/** dst += src * g starting at sample offset `off` (clipped to dst). */
export function mixInto(dst: Float32Array, src: Float32Array, g = 1, off = 0): Float32Array {
  const o = Math.round(off);
  const n = Math.min(src.length, dst.length - o);
  for (let i = Math.max(0, -o); i < n; i++) dst[i + o] += src[i] * g;
  return dst;
}
export function scale(x: Float32Array, g: number): Float32Array { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }

// ------------------------------------------------------------------------------------------------ generators
/** Exponentially decaying sine with an exponential pitch glide (f0 → f1 over `glide` s). */
export function sweptSine(n: number, sr: number, f0: number, f1: number, glide: number, tau: number, phase = 0): Float32Array {
  const o = new Float32Array(n);
  const r = Math.log(Math.max(1, f1) / Math.max(1, f0));
  let ph = phase;
  const g = Math.max(1, glide * sr), k = 1 / Math.max(1, tau * sr);
  for (let i = 0; i < n; i++) {
    const f = f0 * Math.exp(r * Math.min(1, i / g));
    ph += (2 * Math.PI * f) / sr;
    o[i] = Math.sin(ph) * Math.exp(-i * k);
  }
  return o;
}

/**
 * Friedlander blast wave: p(t) = (1 - t/T) e^(-b t/T). The positive spike and the long shallow negative phase are
 * what makes a muzzle blast "punch" instead of hiss.
 */
export function friedlander(n: number, sr: number, T: number, b = 1.8): Float32Array {
  const o = new Float32Array(n);
  const Ts = Math.max(1, T * sr);
  for (let i = 0; i < n; i++) { const u = i / Ts; o[i] = (1 - u) * Math.exp(-b * u); if (u > 12) break; }
  return o;
}

/** Supersonic N-wave: an instantaneous rise, a linear fall through zero, an instantaneous return (length T s). */
export function nWave(n: number, sr: number, T: number, at = 0): Float32Array {
  const o = new Float32Array(n);
  const s0 = Math.round(at * sr), L = Math.max(2, Math.round(T * sr));
  for (let i = 0; i < L && s0 + i < n; i++) o[s0 + i] = 1 - (2 * i) / (L - 1);
  return o;
}

export interface Mode { f: number; tau: number; amp: number }
/**
 * Modal resonator bank (two-pole resonators) excited by `ex`: metal parts, springs, tubes. Each mode rings at
 * its own frequency with its own decay; a hard short exciter gives a click, a longer one a scrape-driven ring.
 */
export function modal(ex: Float32Array, sr: number, modes: Mode[], n = ex.length): Float32Array {
  const o = new Float32Array(n);
  for (const m of modes) {
    if (m.f >= sr * 0.47 || m.amp === 0) continue;
    const r = Math.exp(-1 / Math.max(1, m.tau * sr));
    const w = (2 * Math.PI * m.f) / sr;
    const c1 = 2 * r * Math.cos(w), c2 = -r * r;
    const g = m.amp * (1 - r) * 4;
    let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      const y = c1 * y1 + c2 * y2 + (i < ex.length ? ex[i] : 0) * g;
      y2 = y1; y1 = y;
      o[i] += y;
    }
  }
  return o;
}

/** Inharmonic mode ratios of common gun parts. */
export const RATIOS = {
  /** free bar / pin / spring wire */
  bar: [1, 2.756, 5.404, 8.933, 13.34],
  /** thin plate / receiver wall */
  plate: [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.6],
  /** tube / barrel shroud */
  tube: [1, 2.32, 4.25, 6.63, 9.38],
  /** stamped sheet (looser, denser) */
  sheet: [1, 1.41, 1.73, 2.0, 2.24, 2.65, 3.16, 3.6],
};

// ------------------------------------------------------------------------------------------------ dynamics / analysis
/** tanh saturation with makeup normalised so small signals pass at unity. */
export function saturate(x: Float32Array, drive: number): Float32Array {
  if (drive <= 0) return x;
  const k = 1 + drive;
  const norm = 1 / Math.tanh(k);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * norm;
  return x;
}
/**
 * Feed-forward compressor on a peak envelope (attack / release in seconds, threshold linear): what the
 * recording chain does to a gunshot, pulling the room up under the blast.
 */
export function compress(x: Float32Array, sr: number, thr: number, ratio: number, att: number, rel: number): Float32Array {
  const a = Math.exp(-1 / Math.max(1, att * sr)), r = Math.exp(-1 / Math.max(1, rel * sr));
  let e = 0;
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i]);
    e = v > e ? a * e + (1 - a) * v : r * e + (1 - r) * v;
    if (e > thr) x[i] *= Math.pow(e / thr, 1 / ratio - 1);
  }
  return x;
}
/**
 * Overloaded microphone / preamp: asymmetric soft clipping (the flattened, lopsided peaks of a gunshot recorded
 * hot). `bias` sets the asymmetry; the DC it leaves is removed by the caller's high-pass.
 */
export function overload(x: Float32Array, drive: number, bias = 0.18): Float32Array {
  const k = 1 + drive, off = Math.tanh(k * bias), norm = 1 / (Math.tanh(k * (1 + bias)) - off);
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh(k * (x[i] + bias)) - off) * norm;
  return x;
}
/** Slow random amplitude grain (0..1 depth): the rough, living texture of a real blast and its room. */
export function grain(x: Float32Array, sr: number, rng: Rng, depth: number, rate = 140): Float32Array {
  let g = 1, tgt = 1, left = 0;
  const k = Math.min(1, rate * 4 / sr);
  for (let i = 0; i < x.length; i++) {
    if (left-- <= 0) { tgt = 1 - depth * rng.next(); left = secs(rng.range(0.5, 1.5) / rate, sr); }
    g += (tgt - g) * k;
    x[i] *= g;
  }
  return x;
}
export function peak(...chs: Float32Array[]): number {
  let p = 0;
  for (const x of chs) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; }
  return p;
}
export function rms(x: Float32Array, from = 0, to = x.length): number {
  let s = 0;
  const a = Math.max(0, from), b = Math.min(x.length, to);
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, b - a));
}
/**
 * Short-term perceived loudness (dB) of the loudest 50 ms window over a K-weighting-like curve
 * (high-pass 60 Hz + high shelf +4 dB above 1.5 kHz). Used to level weapons against each other.
 */
export function loudnessDb(chs: Float32Array[], sr: number): number {
  const w = secs(0.05, sr);
  let best = 0;
  for (const c of chs) {
    const x = bq(bq(c.slice(), 'hp', 60, 0.5, sr), 'hs', 1500, 0.7, sr, 4);
    let s = 0;
    for (let i = 0; i < x.length; i++) {
      s += x[i] * x[i];
      if (i >= w) s -= x[i - w] * x[i - w];
      if (i >= w - 1 && s > best) best = s;
    }
  }
  return 10 * Math.log10(Math.max(1e-12, best / w));
}

/** Brickwall-ish lookahead-free peak limiter with smooth release (keeps baked layers below `ceil`). */
export function limit(chs: Float32Array[], sr: number, ceil = 0.89, release = 0.06): void {
  const n = chs[0].length;
  const rel = Math.exp(-1 / (release * sr));
  let g = 1;
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (const c of chs) { const a = Math.abs(c[i]); if (a > p) p = a; }
    const want = p * g > ceil ? ceil / p : 1;
    g = want < g ? want : want + (g - want) * rel;
    for (const c of chs) c[i] *= g;
  }
  for (const c of chs) for (let i = 0; i < n; i++) { const v = c[i]; c[i] = v > ceil ? ceil : v < -ceil ? -ceil : v; }
}

// ------------------------------------------------------------------------------------------------ space
/** Schroeder allpass, in place (diffusion / decorrelation). */
export function allpass(x: Float32Array, delay: number, g: number): Float32Array {
  const buf = new Float32Array(delay);
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const d = buf[p];
    const v = x[i] + d * g;
    x[i] = d - v * g;
    buf[p] = v;
    p = (p + 1) % delay;
  }
  return x;
}
/** A decorrelated copy for the second channel (same spectrum, different fine structure). */
export function decorrelate(x: Float32Array, sr: number, seed: number): Float32Array {
  const y = x.slice();
  const rng = new Rng(seed);
  for (const base of [0.0031, 0.0047, 0.0071]) allpass(y, Math.max(3, Math.round(base * sr * rng.jit(0.2))), 0.55);
  return y;
}
/** Discrete reflections: [delay s, gain, lowpass Hz] taps of `x` mixed into `dst`. */
export function reflections(dst: Float32Array, x: Float32Array, sr: number, taps: [number, number, number][]): Float32Array {
  for (const [d, g, f] of taps) mixInto(dst, lp1(x.slice(0, Math.max(0, dst.length - Math.round(d * sr))), f, sr), g, d * sr);
  return dst;
}

/** Copy to a new buffer of length n (padded / truncated). */
export function fit(x: Float32Array, n: number): Float32Array {
  if (x.length === n) return x;
  const o = new Float32Array(n);
  o.set(x.subarray(0, Math.min(n, x.length)));
  return o;
}
/** Length after trimming the trailing silence below `thr` (with a short fade). */
export function trimTail(chs: Float32Array[], sr: number, thr = 0.0006): Float32Array[] {
  let end = 0;
  for (const c of chs) for (let i = c.length - 1; i > end; i--) if (Math.abs(c[i]) > thr) { end = i; break; }
  const n = Math.min(chs[0].length, end + secs(0.01, sr));
  return chs.map((c) => fadeOut(fit(c, n), secs(0.008, sr)));
}
