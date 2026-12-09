/**
 * Shared building blocks of the offline renderer: struck parts, friction, springs, cloth, rattles, and the
 * levelling every baked layer goes through. Used by the main recipes (synth.ts) and the scrap line (scrapSynth.ts).
 */
import * as D from './dsp';

export interface Rendered { sr: number; ch: Float32Array[] }
/** sample rate of the distant layers (they are low-passed anyway: half the memory) */
export const DIST_SR = 24000;
export const VARIANTS = { fp: 4, tail: 2, tp: 3, crack: 3, dist: 2, foley: 3, boom: 2 } as const;

/** loudness targets (dB, K-ish weighted 50 ms window) */
export const FP_TARGET = -10.5;
export const TP_TARGET = -11.5;
export const DIST_TARGET = -15;
export const LOUD_K = 0.55; // how much of a gun's loudness offset survives levelling (keeps the arsenal consistent)

// =============================================================================================== primitives
export type Buf = Float32Array;

/** Struck metal / polymer part: short noise exciter into a modal bank, normalised and mixed at `amp`. */
export function hit(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, ratios: number[], tau: number, amp: number, hard = 0.8) {
  const exLen = D.secs(0.00015 + (1 - hard) * 0.0016, sr);
  const ex = D.white(exLen, rng);
  for (let i = 0; i < exLen; i++) ex[i] *= 1 - i / exLen;
  const n = D.secs(Math.min(1.2, tau * 7 + 0.01), sr);
  const modes = ratios.map((r, i) => ({ f: f * r * rng.jit(0.025), tau: (tau * rng.jit(0.15)) / (1 + i * 0.3), amp: rng.jit(0.35) / (1 + i * 0.55) }));
  const ring = D.modal(ex, sr, modes, n);
  const click = D.bq(D.fit(ex.slice(), n), 'hp', 2500, 0.7, sr);
  D.mixInto(ring, click, 0.25 * hard * (D.peak(ring) || 1) / (D.peak(click) || 1));
  const p = D.peak(ring) || 1;
  D.mixInto(dst, ring, amp / p, at * sr);
}
/** Friction: band-passed noise with a grainy amplitude (metal over metal, polymer in a well, wood on a tube). */
export function rub(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, f: number, q: number, amp: number, grain = 0.6) {
  const n = D.secs(dur * 1.6 + 0.01, sr);
  const x = D.bq(D.white(n, rng), 'bp', f, q, sr);
  // granular roughness: a new random level every 1.5-5 ms, smoothed
  let g = 1, tgt = 1, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { tgt = 1 - grain + grain * rng.next() * 2; left = D.secs(rng.range(0.0015, 0.005), sr); }
    g += (tgt - g) * 0.02;
    x[i] *= g;
  }
  D.envAHD(x, sr, 0, dur * 0.25, dur * 0.45, dur * 0.25);
  const p = D.peak(x) || 1;
  D.mixInto(dst, x, amp / p, at * sr);
}
/** Dull low impact: palm on a base pad, a magazine landing, a forend stop. */
export function thud(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, tau: number, amp: number) {
  const n = D.secs(tau * 6 + 0.01, sr);
  const s = D.sweptSine(n, sr, f * 1.5, f * 0.8, tau * 0.7, tau);
  const nz = D.envAD(D.bq(D.white(n, rng), 'lp', f * 3.5, 0.7, sr), sr, 0, 0.0005, tau * 0.35);
  D.mixInto(s, nz, 0.6);
  const p = D.peak(s) || 1;
  D.mixInto(dst, s, amp / p, at * sr);
}
/** Coil spring: a ringing wire gliding f0 → f1 (compressing / releasing), with its zing. */
export function spring(dst: Buf, sr: number, rng: D.Rng, at: number, f0: number, f1: number, dur: number, amp: number) {
  const n = D.secs(dur * 2.5, sr);
  const a = D.sweptSine(n, sr, f0, f1, dur, dur * 0.5, rng.next() * 6);
  D.mixInto(a, D.sweptSine(n, sr, f0 * 2.71, f1 * 2.71, dur, dur * 0.3), 0.35);
  D.mixInto(a, D.envAD(D.bq(D.white(n, rng), 'bp', f0 * 3, 3, sr), sr, 0, 0.001, dur * 0.25), 0.3);
  const p = D.peak(a) || 1;
  D.mixInto(dst, a, amp / p, at * sr);
}
/** Cloth / webbing / hand on gear. */
export function cloth(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, amp: number) {
  const n = D.secs(dur + 0.02, sr);
  const x = D.bq(D.bq(D.pink(n, rng), 'hp', 300, 0.7, sr), 'lp', 2600, 0.7, sr);
  let g = 0, tgt = 0, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { tgt = rng.next(); left = D.secs(rng.range(0.008, 0.03), sr); }
    g += (tgt - g) * 0.004;
    x[i] *= g * Math.sin((Math.PI * i) / n);
  }
  const p = D.peak(x) || 1;
  D.mixInto(dst, x, amp / p, at * sr);
}
/** Loose parts clattering: several small hits over `dur`. */
export function rattle(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, count: number, f: number, amp: number, ratios = D.RATIOS.sheet) {
  for (let i = 0; i < count; i++) hit(dst, sr, rng, at + rng.next() * dur, f * rng.jit(0.25), ratios, 0.008, amp * rng.range(0.4, 1), 0.85);
}
/** Brass case: long thin ring. */
export function brass(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, tau: number, amp: number) {
  hit(dst, sr, rng, at, f, [1, 2.76, 5.4], tau, amp, 0.95);
}

/** Final EQ, levelling and limiting of a weapon layer. */
export function master(chs: Buf[], sr: number, targetDb: number, fp: boolean) {
  for (const c of chs) {
    D.dcBlock(c, 24, sr);
    D.bq(c, 'hp', 38, 0.6, sr);
    D.bq(c, 'ls', 90, 0.7, sr, fp ? 1 : 0);      // weight, controlled
    D.bq(c, 'peak', 260, 0.9, sr, 1.5);          // the low-mid "chest" of the report forward
    D.bq(c, 'peak', 3200, 1.1, sr, -2.5);        // tame the harsh presence band
    D.bq(c, 'hs', 9000, 0.7, sr, -4);           // dark top: a gunshot is not fizz
  }
  level(chs, sr, targetDb, 0.89);
}

/**
 * Level to a loudness target: scale, limit the peaks, measure again (the limiter takes a little loudness
 * with it) and correct, so every weapon lands within a fraction of a dB of its target.
 */
export function level(chs: Buf[], sr: number, targetDb: number, ceil: number) {
  for (let it = 0; it < 5; it++) {
    const err = targetDb - D.loudnessDb(chs, sr);
    if (it > 0 && Math.abs(err) < 0.25) break;
    const g = Math.pow(10, err / 20);
    for (const c of chs) D.scale(c, g);
    D.limit(chs, sr, ceil);
  }
}

export function stereoize(C: Buf, W: Buf, sr: number, seed: number): Buf[] {
  const L = C.slice(), R = C.slice();
  D.mixInto(L, W); D.mixInto(R, D.decorrelate(W, sr, seed));
  return [L, R];
}
