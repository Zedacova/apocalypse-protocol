/**
 * Offline renderer of every baked sound: weapon reports (per weapon, per perspective, several variants),
 * mechanical foley, casing / magazine impacts per floor surface, explosions and the room impulse responses.
 * Keys are plain strings so the bank (main thread or worker) can request and cache them:
 *
 *   shot/<weapon>/<fp|tail|tp|crack|dist>/<variant>
 *   foley/<event>/<light|medium|heavy|huge>/<variant>[/<surface>]
 *   boom/<gren|rocket|big>/<near|dist>/<variant>
 *   ir/<small|room|corridor|tunnel|hall|outdoor>
 */
import * as D from './dsp';
import { type FoleySize, type ShotProfile, shotProfile } from './weaponProfiles';
import { WEAPONS } from '../../shared/weapons';

export interface Rendered { sr: number; ch: Float32Array[] }

/** sample rate of the distant layers (they are low-passed anyway: half the memory) */
export const DIST_SR = 24000;
export const VARIANTS = { fp: 4, tail: 2, tp: 3, crack: 3, dist: 2, foley: 3, boom: 2 } as const;

/** loudness targets (dB, K-ish weighted 50 ms window) */
const FP_TARGET = -10.5;
const TP_TARGET = -11.5;
const DIST_TARGET = -15;
const LOUD_K = 0.55; // how much of a gun's loudness offset survives levelling (keeps the arsenal consistent)

export function render(key: string, sr: number): Rendered {
  const k = key.split('/');
  const rng = new D.Rng(D.hashSeed(key));
  switch (k[0]) {
    case 'shot': return renderShot(k[1], k[2], rng, sr);
    case 'foley': return renderFoley(k[1], (k[2] as FoleySize) || 'medium', k[4] ?? 'concrete', rng, sr);
    case 'boom': return renderBoom(k[1], k[2], rng, sr);
    case 'ir': return renderIR(k[1], rng, sr);
  }
  return { sr, ch: [new Float32Array(16)] };
}

export const isAutoWeapon = (id: string) => !!WEAPONS[id]?.auto && (WEAPONS[id]?.rpm ?? 0) >= 400;

// =============================================================================================== primitives
type Buf = Float32Array;

/** Struck metal / polymer part: short noise exciter into a modal bank, normalised and mixed at `amp`. */
function hit(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, ratios: number[], tau: number, amp: number, hard = 0.8) {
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
function rub(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, f: number, q: number, amp: number, grain = 0.6) {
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
function thud(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, tau: number, amp: number) {
  const n = D.secs(tau * 6 + 0.01, sr);
  const s = D.sweptSine(n, sr, f * 1.5, f * 0.8, tau * 0.7, tau);
  const nz = D.envAD(D.bq(D.white(n, rng), 'lp', f * 3.5, 0.7, sr), sr, 0, 0.0005, tau * 0.35);
  D.mixInto(s, nz, 0.6);
  const p = D.peak(s) || 1;
  D.mixInto(dst, s, amp / p, at * sr);
}
/** Coil spring: a ringing wire gliding f0 → f1 (compressing / releasing), with its zing. */
function spring(dst: Buf, sr: number, rng: D.Rng, at: number, f0: number, f1: number, dur: number, amp: number) {
  const n = D.secs(dur * 2.5, sr);
  const a = D.sweptSine(n, sr, f0, f1, dur, dur * 0.5, rng.next() * 6);
  D.mixInto(a, D.sweptSine(n, sr, f0 * 2.71, f1 * 2.71, dur, dur * 0.3), 0.35);
  D.mixInto(a, D.envAD(D.bq(D.white(n, rng), 'bp', f0 * 3, 3, sr), sr, 0, 0.001, dur * 0.25), 0.3);
  const p = D.peak(a) || 1;
  D.mixInto(dst, a, amp / p, at * sr);
}
/** Cloth / webbing / hand on gear. */
function cloth(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, amp: number) {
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
function rattle(dst: Buf, sr: number, rng: D.Rng, at: number, dur: number, count: number, f: number, amp: number, ratios = D.RATIOS.sheet) {
  for (let i = 0; i < count; i++) hit(dst, sr, rng, at + rng.next() * dur, f * rng.jit(0.25), ratios, 0.008, amp * rng.range(0.4, 1), 0.85);
}
/** Brass case: long thin ring. */
function brass(dst: Buf, sr: number, rng: D.Rng, at: number, f: number, tau: number, amp: number) {
  hit(dst, sr, rng, at, f, [1, 2.76, 5.4], tau, amp, 0.95);
}

// =============================================================================================== weapon reports
function renderShot(id: string, layer: string, rng: D.Rng, sr: number): Rendered {
  const P = shotProfile(id);
  if (P.cls === 'rocket') return rocket(P, layer, rng, sr);
  if (P.cls === 'plasma') return plasma(P, layer, rng, sr);
  if (P.cls === 'arc') return arc(P, layer, rng, sr);
  if (layer === 'crack') return crackLayer(P, rng, sr);
  if (layer === 'dist') return distLayer(P, rng);
  if (layer === 'tail') return tailLayer(P, rng, sr);
  return gun(id, P, layer === 'fp', rng, sr);
}

/**
 * Sound identity of each class: how the five layers of the report are balanced. Times in seconds, frequencies in Hz.
 *  atk  — attack band (the mid-heavy blast that hits first) centre, relative to the profile's bark
 *  boom — body: low boom centre as a multiple of the profile's body frequency, and its decay
 *  wash — texture: the dense, grainy early field the blast leaves in the air and the near surfaces
 *         (level against the attack, hold, decay, centre)
 *  slap — the first big reflection (wall / ground / building), level and delay range
 *  drive— how hard the close "microphone" (the ear) is overloaded; comp — how much the wash is pulled up
 */
interface Voice {
  atk: number; atkQ: number; boom: number; boomTau: number; boomG: number;
  wash: number; washHold: number; washTau: number; washF: number; washQ: number;
  slap: number; slapAt: [number, number]; drive: number; comp: number; width: number; tail: number;
}
const VOICE: Record<string, Voice> = {
  // reference weapon (measured against the reference recording): mid blast, deep boom, ~200 ms dense wash, late slap
  rifle:    { atk: 0.2, atkQ: 0.6, boom: 0.64, boomTau: 0.023, boomG: 1, wash: 0.62, washHold: 0.1, washTau: 0.15, washF: 300, washQ: 0.6, slap: 0.4, slapAt: [0.15, 0.2], drive: 1.6, comp: 0.75, width: 0.08, tail: 0.5 },
  battle:   { atk: 0.32, atkQ: 0.55, boom: 0.62, boomTau: 0.055, boomG: 1.15, wash: 0.68, washHold: 0.06, washTau: 0.085, washF: 270, washQ: 0.6, slap: 0.45, slapAt: [0.16, 0.22], drive: 1.8, comp: 0.8, width: 0.18, tail: 0.6 },
  lmg:      { atk: 0.33, atkQ: 0.55, boom: 0.62, boomTau: 0.05, boomG: 1.1, wash: 0.62, washHold: 0.045, washTau: 0.075, washF: 280, washQ: 0.6, slap: 0.4, slapAt: [0.16, 0.21], drive: 1.8, comp: 0.75, width: 0.18, tail: 0.55 },
  // handguns: snappier, higher pop, shorter field; the revolver rings and booms longer
  pistol:   { atk: 0.5, atkQ: 0.7, boom: 0.7, boomTau: 0.03, boomG: 0.75, wash: 0.5, washHold: 0.03, washTau: 0.055, washF: 380, washQ: 0.7, slap: 0.36, slapAt: [0.12, 0.18], drive: 1.3, comp: 0.6, width: 0.14, tail: 0.4 },
  revolver: { atk: 0.42, atkQ: 0.6, boom: 0.66, boomTau: 0.045, boomG: 1, wash: 0.58, washHold: 0.045, washTau: 0.075, washF: 330, washQ: 0.6, slap: 0.42, slapAt: [0.14, 0.2], drive: 1.6, comp: 0.7, width: 0.16, tail: 0.6 },
  // SMG: tight and quick so every round of a burst stays distinct
  smg:      { atk: 0.46, atkQ: 0.65, boom: 0.7, boomTau: 0.026, boomG: 0.7, wash: 0.44, washHold: 0.02, washTau: 0.045, washF: 400, washQ: 0.7, slap: 0.3, slapAt: [0.12, 0.17], drive: 1.3, comp: 0.55, width: 0.14, tail: 0.35 },
  // lever guns: round, slower boom, little crack
  repeater: { atk: 0.38, atkQ: 0.55, boom: 0.62, boomTau: 0.05, boomG: 1.05, wash: 0.6, washHold: 0.05, washTau: 0.08, washF: 290, washQ: 0.6, slap: 0.45, slapAt: [0.15, 0.21], drive: 1.6, comp: 0.7, width: 0.17, tail: 0.65 },
  // precision rifles: the heaviest crack + blast, a long rolling field
  sniper:   { atk: 0.3, atkQ: 0.5, boom: 0.6, boomTau: 0.07, boomG: 1.25, wash: 0.72, washHold: 0.08, washTau: 0.12, washF: 250, washQ: 0.55, slap: 0.5, slapAt: [0.18, 0.26], drive: 2, comp: 0.85, width: 0.2, tail: 0.8 },
  antimat:  { atk: 0.28, atkQ: 0.5, boom: 0.6, boomTau: 0.09, boomG: 1.35, wash: 0.78, washHold: 0.1, washTau: 0.15, washF: 220, washQ: 0.55, slap: 0.55, slapAt: [0.2, 0.28], drive: 2.2, comp: 0.9, width: 0.22, tail: 0.9 },
  // shotgun: broad low-mid "whump", less crack, thick field
  shotgun:  { atk: 0.3, atkQ: 0.45, boom: 0.66, boomTau: 0.065, boomG: 1.3, wash: 0.7, washHold: 0.06, washTau: 0.1, washF: 230, washQ: 0.5, slap: 0.48, slapAt: [0.16, 0.23], drive: 1.9, comp: 0.8, width: 0.2, tail: 0.7 },
};
const voiceOf = (P: ShotProfile) => VOICE[P.cls] ?? VOICE.rifle;

/**
 * The report, as heard by the shooter (fp, stereo, with the gun's action) or by someone nearby (tp, mono).
 * Five layers, each with one job:
 *   1. attack  — the mid-heavy broadband blast and (supersonic) crack: where the shot is
 *   2. body    — the deep noise boom under it: the weight felt in the chest
 *   3. texture — the dense, grainy early field (gas, ground, near surfaces): what makes it sound like a real
 *                gun in a real place, and not a clean synthetic hit
 *   4. tail    — the decay into the space and the first big slap off a wall
 *   5. action  — the mechanism cycling (shooter only)
 * then the "microphone": a compressor pulls the field up under the blast and an asymmetric overload flattens
 * the peaks, as a gunshot heard (or recorded) at the muzzle does.
 */
function gun(id: string, P: ShotProfile, fp: boolean, rng: D.Rng, sr: number): Rendered {
  const auto = isAutoWeapon(id);
  const supp = !!P.suppressed;
  const V = voiceOf(P);
  const pw = P.power * rng.jit(0.04);
  const body = P.body * rng.jit(0.035), bark = P.bark * rng.jit(0.06);
  const shotgun = P.cls === 'shotgun';
  // in a burst the next round masks the field: keep the single-shot field but let the runtime's tail carry the rest
  const washHold = V.washHold * (supp ? 0.4 : 1) * rng.jit(0.15);
  const washTau = V.washTau * (supp ? 0.5 : 1) * rng.jit(0.12);
  const dur = Math.max(auto ? 0.42 : 0.5, 0.06 + washHold + washTau * 5, 0.25 + P.tail * (fp ? 0.6 : 0.5)) + (fp ? V.slapAt[1] * 0.4 : 0);
  const n = D.secs(dur, sr);
  const C = new Float32Array(n); // centred core: blast, crack, boom, most of the field
  const W = new Float32Array(n); // diffuse: part of the field, slap, tail

  // ------------------------------------------------------------------------------------------- 1. attack
  // muzzle pressure wave: the leading edge (short, so it does not turn into a synthetic "thump")
  const pulse = D.friedlander(n, sr, (0.00025 + 0.0006 * pw) * (supp ? 3 : 1) * rng.jit(0.08), supp ? 1.3 : 1.8);
  D.bq(D.bq(pulse, 'lp', supp ? 1100 : 3500 + 4000 * P.bright, 0.6, sr), 'hp', 160, 0.7, sr);
  D.mixInto(C, pulse, (supp ? 0.3 : 0.25));
  if (P.cls === 'gl') return glReport(P, fp, rng, sr, n, C, W);
  // blast: broadband noise burst, its energy in the low mids (250 Hz – 1.5 kHz), a moderate top
  const atkTau = (0.0035 + 0.005 * pw) * (supp ? 1.8 : 1) * rng.jit(0.12);
  const blast = D.envAD(D.white(n, rng), sr, 0, 0.00015, atkTau);
  const lo = D.bq(blast.slice(), 'bp', bark * V.atk * rng.jit(0.08), V.atkQ, sr);
  D.envAD(lo, sr, 0, 0.0004, atkTau * 1.6); // the low-mid of the blast rings a little longer than its edge
  const hi = D.bq(D.bq(blast, 'bp', bark * rng.jit(0.06), 0.8, sr), 'lp', supp ? 1400 : 4000 + 6000 * P.bright, 0.7, sr);
  D.mixInto(C, lo, (supp ? 2.5 : 6));
  D.mixInto(C, hi, (supp ? 0.35 : 1.2) * (0.6 + 0.5 * P.bright));
  D.mixInto(W, lo, 0.12);
  if (!supp) {
    // the hiss / crackle of the blast: the presence that tells a gunshot from a thump (2–8 kHz, a few ms)
    const fizz = D.bq(D.bq(D.envAD(D.white(n, rng), sr, 0, 0.0002, atkTau * 0.7), 'hp', 1800, 0.7, sr), 'lp', 6500, 0.7, sr);
    D.mixInto(C, fizz, 0.4 * (0.5 + 0.6 * P.bright));
    // the very first fraction of a millisecond: unfiltered "edge", what separates a gun from a door slam
    const edge = D.bq(D.envAD(D.white(n, rng), sr, 0, 0.00005, 0.0009), 'hp', 1800, 0.7, sr);
    D.mixInto(C, edge, 0.9 * P.bright);
  }
  // supersonic crack: N-wave and its snap (the shooter hears it right at the muzzle)
  if (P.crack > 0 && fp && !supp) {
    const nw = D.bq(D.nWave(n, sr, (P.bullet / 1000) * rng.jit(0.05), 0.0002), 'hp', 1200, 0.7, sr);
    D.mixInto(C, nw, 0.28 * P.crack);
  }
  // cylinder-gap jet and compensator / brake side blast
  if (P.gap) {
    const jet = D.bq(D.envAD(D.white(n, rng), sr, 0.0003, 0.0002, 0.005), 'bp', 4200, 0.9, sr);
    D.mixInto(C, jet, 0.32 * P.gap);
    D.mixInto(W, D.bq(jet.slice(), 'bp', 6500, 2, sr), 0.18 * P.gap);
  }
  if (P.brake) {
    const side = D.bq(D.envAD(D.white(n, rng), sr, 0.0004, 0.0002, 0.008 + 0.01 * P.brake), 'bp', 1900 * rng.jit(0.05), 1, sr);
    D.mixInto(C, side, 0.45 * P.brake);
    D.mixInto(W, side, 0.4 * P.brake, 0.0016 * sr);
  }

  // ------------------------------------------------------------------------------------------- 2. body
  // a band of low noise rather than a pure sine: weight without the arcade "boing"
  const bf = body * V.boom;
  const bTau = V.boomTau * (0.7 + 0.3 * pw) * (supp ? 0.6 : 1) * rng.jit(0.1);
  const boom = D.envAD(D.brown(n, rng), sr, 0.004, 0.009, bTau);
  D.bq(D.bq(D.bq(D.bq(boom, 'hp', bf * 0.72, 0.8, sr), 'hp', bf * 0.72, 0.6, sr), 'lp', bf * 2.2, 0.7, sr), 'peak', bf, 1.2, sr, 4);
  D.mixInto(C, boom, V.boomG * (supp ? 0.4 : 1) * (fp ? 1 : 0.8) * 2.6);
  if (shotgun) {
    // the shotgun's chunky low-mid bloom
    const whump = D.bq(D.envAD(D.white(n, rng), sr, 0, 0.002, 0.05 * rng.jit(0.1)), 'bp', 200 * rng.jit(0.06), 0.9, sr);
    D.mixInto(C, whump, 0.8);
  }

  // ------------------------------------------------------------------------------------------- 3. texture
  // dense grainy field: gas venting, the ground, the walls next to you. Low-mid centred, dark on top.
  const wash = D.envAHD(D.pink(n, rng), sr, 0.002, 0.004, washHold, washTau);
  // flat-ish octave bands from the centre up to ~600 Hz, then ~6 dB/oct down (the measured early field)
  D.bq(D.lp1(D.bq(wash, 'hp', V.washF * 0.55 * rng.jit(0.08), V.washQ, sr), supp ? 450 : 1000 + 900 * P.bright, sr), 'peak', V.washF, 0.8, sr, 3);
  D.mixInto(wash, D.bq(D.envAHD(D.white(n, rng), sr, 0.002, 0.003, washHold * 0.6, washTau * 0.7), 'bp', bark * 1.1, 0.5, sr), 0.5 + 0.3 * P.bright);
  D.bq(wash, 'lp', 4500 + 2500 * P.bright, 0.6, sr);
  D.grain(wash, sr, rng, 0.55, 90 + 60 * rng.next());
  const washG = V.wash * (supp ? 0.45 : 1) * 6.5;
  D.mixInto(C, wash, washG * (1 - V.width));
  D.mixInto(W, wash, washG * V.width * 1.5);
  // dense early taps of the blast (muzzle → ground → near walls), darkening with each bounce
  const core = D.bq(C.slice(), 'hp', 140, 0.7, sr); // the boom does not survive the bounces as a boom
  const taps: [number, number, number][] = [];
  for (let k = 0, t = 0.0035; k < 10; k++) {
    t += rng.range(0.003, 0.007) * (1 + k * 0.25);
    taps.push([t, 0.32 * Math.pow(0.82, k) * rng.jit(0.3), 3500 * Math.pow(0.85, k)]);
  }
  D.reflections(C, core, sr, taps.filter((_, k) => k % 2 === 0));
  D.reflections(W, core, sr, taps.filter((_, k) => k % 2 === 1));
  // rolling low thunder of the big cartridges
  if (P.roll > 0) {
    const roll = D.grain(D.bq(D.brown(n, rng), 'hp', 42, 0.7, sr), sr, rng, 0.7, 25);
    D.envAHD(roll, sr, 0.02, 0.03, 0.04 + 0.1 * P.roll, P.tail * 0.22);
    D.bq(roll, 'lp', 220, 0.7, sr);
    D.mixInto(W, roll, 0.12 * P.roll * P.roll);
    D.mixInto(C, roll, 0.08 * P.roll * P.roll);
  }

  // ------------------------------------------------------------------------------------------- 4. tail + slap
  const tail = D.envAHD(D.pink(n, rng), sr, 0.01, 0.02, washHold, (auto && fp ? 0.6 : 1) * (0.08 + P.tail * 0.12));
  D.mixInto(W, D.bq(D.bq(tail, 'lp', 900 + 500 * P.bright, 0.6, sr), 'hp', 90, 0.7, sr), V.tail * (supp ? 0.35 : 1) * 3.2);
  if (fp && !supp) {
    // the first big reflection: a darkened copy of the blast off the nearest wall / building
    const at = rng.range(V.slapAt[0], V.slapAt[1]);
    const slap = D.bq(D.lp1(core.slice(0, Math.max(0, n - D.secs(at, sr))), 2600, sr), 'hp', 180, 0.7, sr);
    const g = V.slap * rng.range(0.7, 1.1);
    D.mixInto(C, slap, g * 0.5, at * sr);
    D.mixInto(W, slap, g * 0.6, (at + 0.0013) * sr);
  }

  // ------------------------------------------------------------------------------------------- the "microphone"
  let chs: Buf[];
  if (fp) {
    const L = C.slice(), R = C.slice();
    D.mixInto(L, W); D.mixInto(R, D.decorrelate(W, sr, rng.next() * 1e9));
    chs = [L, R];
  } else {
    D.mixInto(C, W);
    chs = [C];
  }
  const pk = D.peak(...chs) || 1;
  for (const c of chs) {
    D.scale(c, 1 / pk);
    // pull the field up under the blast (fast attack, ~80 ms release), then overload the peaks asymmetrically
    D.compress(c, sr, 0.42 - 0.3 * V.comp, 3 + 4 * V.comp, 0.0015, 0.09);
    D.scale(c, 1 / (D.peak(c) || 1));
    D.overload(c, (supp ? 0.5 : V.drive) * (0.85 + 0.3 * Math.min(1.5, pw)) * rng.jit(0.08), supp ? 0.04 : 0.08);
  }
  // ------------------------------------------------------------------------------------------- 5. action
  if (fp && P.mech !== 'none' && P.mech !== 'manual') {
    const m = new Float32Array(n);
    mechSound(P, m, sr, rng);
    const g = P.mechGain * 0.42 * rng.jit(0.1);
    D.mixInto(chs[0], m, g * 0.75, (P.mechT / 1000) * rng.jit(0.08) * sr);
    D.mixInto(chs[1], m, g, (P.mechT / 1000) * rng.jit(0.08) * sr);
  }
  master(chs, sr, (fp ? FP_TARGET : TP_TARGET) + LOUD_K * P.loud, fp);
  return { sr, ch: D.trimTail(chs, sr) };
}

/** Break-action / revolver grenade launcher: a hollow tube "thoonk", gas puff and the projectile leaving. */
function glReport(P: ShotProfile, fp: boolean, rng: D.Rng, sr: number, n: number, C: Buf, W: Buf): Rendered {
  const tube = D.bq(D.envAD(D.white(n, rng), sr, 0, 0.0005, 0.014), 'bp', 380 * rng.jit(0.05), 3, sr);
  D.mixInto(C, tube, 2.2);
  D.mixInto(C, D.bq(tube.slice(), 'bp', 760, 6, sr), 1);
  D.mixInto(C, D.sweptSine(n, sr, 160, 70, 0.04, 0.06), 0.8);
  D.mixInto(W, D.bq(D.envAD(D.pink(n, rng), sr, 0, 0.002, 0.07), 'lp', 1200, 0.7, sr), 0.7);
  const whoosh = D.envAHD(D.white(n, rng), sr, 0.02, 0.01, 0.05, 0.12);
  D.mixInto(W, D.bqSweep(whoosh, 'bp', 1800, 900, 2, sr, D.secs(0.3, sr)), 0.25);
  D.reflections(W, C.slice(), sr, [[0.004, 0.3, 3000], [0.015, 0.2, 2000], [0.03, 0.12, 1500]]);
  let chs: Buf[];
  if (fp) { const L = C.slice(), R = C.slice(); D.mixInto(L, W); D.mixInto(R, D.decorrelate(W, sr, 7)); chs = [L, R]; }
  else { D.mixInto(C, W); chs = [C]; }
  const pk = D.peak(...chs) || 1;
  for (const c of chs) { D.scale(c, 1 / pk); D.saturate(c, 0.4); }
  if (fp) { const m = new Float32Array(n); mechSound(P, m, sr, rng); D.mixInto(chs[0], m, 0.15, 0.08 * sr); D.mixInto(chs[1], m, 0.2, 0.08 * sr); }
  master(chs, sr, (fp ? FP_TARGET : TP_TARGET) + LOUD_K * P.loud, fp);
  return { sr, ch: D.trimTail(chs, sr) };
}

/** Final EQ, levelling and limiting of a weapon layer. */
function master(chs: Buf[], sr: number, targetDb: number, fp: boolean) {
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

/** Bullet passing / cracking downrange (heard in front of the shooter only). */
function crackLayer(P: ShotProfile, rng: D.Rng, sr: number): Rendered {
  const n = D.secs(0.16, sr);
  const x = D.bq(D.nWave(n, sr, (P.bullet / 1000) * rng.jit(0.06), 0.001), 'hp', 900, 0.7, sr);
  D.mixInto(x, D.bq(D.envAD(D.white(n, rng), sr, 0.001, 0.00005, 0.0007), 'hp', 3500, 0.7, sr), 0.4);
  const whiz = D.envAHD(D.white(n, rng), sr, 0.002, 0.004, 0.008, 0.02);
  D.mixInto(x, D.bqSweep(whiz, 'bp', 4800 * rng.jit(0.1), 2200, 2.5, sr, D.secs(0.05, sr)), 0.25);
  D.dcBlock(x, 200, sr);
  D.scale(x, (0.8 * Math.max(0.15, P.crack)) / (D.peak(x) || 1));
  return { sr, ch: [D.trimTail([x], sr)[0]] };
}

/** Far report: a low-passed pop followed by the train of echoes off terrain and buildings. */
function distLayer(P: ShotProfile, rng: D.Rng): Rendered {
  const sr = DIST_SR;
  const n = D.secs(1.2 + 1.2 * P.roll + 0.4 * P.power, sr);
  const x = new Float32Array(n);
  const pop = D.bq(D.friedlander(n, sr, 0.0025 * rng.jit(0.1)), 'lp', 600 + 500 * P.bright, 0.7, sr);
  // the far boom is a band of low noise (the ground and the air smear the blast), not a tone
  const boom = D.envAD(D.brown(n, rng), sr, 0.004, 0.012, 0.09 + 0.05 * P.power);
  D.bq(D.bq(D.bq(boom, 'hp', P.body * 0.45, 0.7, sr), 'lp', P.body * 1.4, 0.7, sr), 'peak', P.body * 0.7, 1, sr, 3);
  D.mixInto(pop, D.grain(boom, sr, rng, 0.4, 40), 0.5 / (D.peak(boom) || 1));
  D.mixInto(pop, D.bq(D.envAD(D.pink(n, rng), sr, 0, 0.002, 0.04 + 0.05 * P.power), 'lp', 900, 0.7, sr), 0.8);
  if (P.crack > 0.5) D.mixInto(pop, D.bq(D.nWave(n, sr, 0.0004), 'lp', 3000, 0.7, sr), 0.25 * P.crack);
  D.mixInto(x, pop);
  let d = 0.05;
  for (let k = 0; k < 8; k++) {
    d += rng.range(0.04, 0.12 + k * 0.09);
    if (d * sr >= n) break;
    D.mixInto(x, D.lp1(D.lp1(pop.slice(), 900 * Math.pow(0.8, k), sr), 900 * Math.pow(0.8, k), sr), 0.55 * Math.pow(0.72, k) * rng.jit(0.3), d * sr);
  }
  if (P.roll > 0) {
    const roll = D.envAHD(D.brown(n, rng), sr, 0.03, 0.05, 0.1 + 0.2 * P.roll, 0.3 + 0.4 * P.roll);
    D.mixInto(x, D.bq(roll, 'lp', 220, 0.7, sr), 0.5 * P.roll);
  }
  D.dcBlock(x, 30, sr);
  level([x], sr, DIST_TARGET + LOUD_K * P.loud - (P.suppressed ? 14 : 0), 0.85);
  return { sr, ch: D.trimTail([x], sr) };
}

/** Burst tail (automatic guns): the report's decay into the space, played once the trigger is released. */
function tailLayer(P: ShotProfile, rng: D.Rng, sr: number): Rendered {
  const n = D.secs(0.9 + P.tail * 0.8 + P.roll * 0.4, sr);
  const W = new Float32Array(n);
  const t = D.envAHD(D.pink(n, rng), sr, 0, 0.004, 0.02, 0.12 + 0.25 * P.tail);
  D.mixInto(W, D.bq(t, 'lp', 1500 + 600 * P.bright, 0.6, sr), 1);
  const low = D.envAHD(D.brown(n, rng), sr, 0, 0.01, 0.04, 0.2 + 0.3 * P.tail + 0.3 * P.roll);
  D.mixInto(W, D.bq(low, 'lp', 240, 0.7, sr), 0.8 + P.roll);
  const thump = D.bq(D.friedlander(n, sr, 0.002), 'lp', 1500, 0.7, sr);
  D.reflections(W, thump, sr, [[0.03, 0.3, 1500], [0.07, 0.22, 1100], [0.13, 0.15, 800], [0.21, 0.1, 600]]);
  const L = W, R = D.decorrelate(W, sr, rng.next() * 1e9);
  D.fadeIn(L, D.secs(0.004, sr)); D.fadeIn(R, D.secs(0.004, sr));
  const chs = [L, R];
  for (const c of chs) D.dcBlock(c, 30, sr);
  level(chs, sr, FP_TARGET - 9 + LOUD_K * P.loud - (P.suppressed ? 8 : 0), 0.6);
  return { sr, ch: D.trimTail(chs, sr) };
}

/** The action cycling right after the shot (what the shooter feels in their hands). */
function mechSound(P: ShotProfile, m: Buf, sr: number, rng: D.Rng) {
  const s = P.steel;
  const { plate, bar, sheet } = D.RATIOS;
  switch (P.mech) {
    case 'slide':
      hit(m, sr, rng, 0, 2600 * s, plate, 0.012, 0.6, 0.9);
      rub(m, sr, rng, 0.004, 0.012, 3000 * s, 2, 0.2);
      hit(m, sr, rng, 0.019, 1900 * s, plate, 0.022, 1, 0.95);
      break;
    case 'slideHeavy':
      hit(m, sr, rng, 0, 2000 * s, plate, 0.014, 0.65, 0.9);
      rub(m, sr, rng, 0.005, 0.016, 2400 * s, 2, 0.2);
      hit(m, sr, rng, 0.024, 1450 * s, plate, 0.028, 1, 0.95);
      thud(m, sr, rng, 0.024, 300 * s, 0.02, 0.35);
      break;
    case 'cylinder':
      hit(m, sr, rng, 0, 3600 * s, bar, 0.01, 0.5, 0.9);
      hit(m, sr, rng, 0.022, 4200 * s, bar, 0.008, 0.45, 0.95);
      break;
    case 'openBolt':
      hit(m, sr, rng, 0, 1100 * s, plate, 0.03, 1, 0.95);
      thud(m, sr, rng, 0, 220 * s, 0.03, 0.6);
      spring(m, sr, rng, 0.002, 900 * s, 700 * s, 0.04, 0.18);
      break;
    case 'di':
      hit(m, sr, rng, 0, 2200 * s, sheet, 0.015, 0.45, 0.85);
      spring(m, sr, rng, 0.004, 1500 * s, 1350 * s, 0.09, 0.42); // the buffer spring's "boing"
      hit(m, sr, rng, 0.03, 1700 * s, plate, 0.02, 0.7, 0.95);
      break;
    case 'piston':
      hit(m, sr, rng, 0, 1300 * s, plate, 0.03, 0.85, 0.9);
      hit(m, sr, rng, 0.035, 900 * s, plate, 0.04, 1, 0.95);
      rattle(m, sr, rng, 0.03, 0.05, 5, 2500 * s, 0.22);
      break;
    case 'battle':
      hit(m, sr, rng, 0, 1500 * s, plate, 0.03, 0.8, 0.9);
      hit(m, sr, rng, 0.04, 1050 * s, plate, 0.045, 1, 0.95);
      thud(m, sr, rng, 0.04, 260 * s, 0.025, 0.4);
      break;
    case 'belt':
      hit(m, sr, rng, 0, 3000 * s, bar, 0.01, 0.4, 0.9);
      hit(m, sr, rng, 0.012, 1200 * s, plate, 0.03, 0.9, 0.95);
      rattle(m, sr, rng, 0.02, 0.06, 5, 3500 * s, 0.28, bar);
      break;
    case 'semiShotgun':
      hit(m, sr, rng, 0, 1100 * s, plate, 0.04, 1, 0.95);
      thud(m, sr, rng, 0, 200 * s, 0.03, 0.5);
      rub(m, sr, rng, 0.005, 0.03, 1600 * s, 1.5, 0.25);
      break;
    case 'gl':
      hit(m, sr, rng, 0, 2800 * s, bar, 0.012, 0.5, 0.9);
      hit(m, sr, rng, 0.03, 2200 * s, bar, 0.012, 0.35, 0.9);
      break;
    case 'energy': {
      const n = D.secs(0.35, sr);
      const w = D.sweptSine(n, sr, 300, 1800, 0.3, 0.2);
      D.envAHD(w, sr, 0, 0.12, 0.05, 0.08);
      D.mixInto(m, w, 0.35);
      break;
    }
  }
}

// ----------------------------------------------------------------------------------------------- special guns
function stereoize(C: Buf, W: Buf, sr: number, seed: number): Buf[] {
  const L = C.slice(), R = C.slice();
  D.mixInto(L, W); D.mixInto(R, D.decorrelate(W, sr, seed));
  return [L, R];
}

/** Recoilless rocket: ignition crack, back-blast roar, the motor tearing away. */
function rocket(P: ShotProfile, layer: string, rng: D.Rng, sr0: number): Rendered {
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  const n = D.secs(far ? 3 : 2.2, sr);
  const C = new Float32Array(n), W = new Float32Array(n);
  if (layer === 'crack') return { sr, ch: [new Float32Array(32)] };
  D.mixInto(C, D.bq(D.friedlander(n, sr, 0.003 * rng.jit(0.1)), 'lp', far ? 700 : 3000, 0.7, sr), 1);
  const roar = D.envAHD(D.white(n, rng), sr, 0.003, 0.004, 0.12, 0.35 * rng.jit(0.1));
  D.mixInto(W, D.bq(roar, 'lp', far ? 900 : 2200, 0.6, sr), 0.9);
  const rumble = D.envAHD(D.brown(n, rng), sr, 0, 0.01, 0.15, 0.5);
  D.mixInto(C, D.bq(rumble, 'lp', 180, 0.7, sr), 1);
  // the back-blast: a deep band of noise with a rough, rolling grain (not a tone)
  const blastLow = D.grain(D.envAHD(D.brown(n, rng), sr, 0.002, 0.008, 0.05, 0.22), sr, rng, 0.5, 30);
  D.bq(D.bq(blastLow, 'hp', 30, 0.7, sr), 'lp', 110, 0.7, sr);
  D.mixInto(C, blastLow, 0.9 / (D.peak(blastLow) || 1));
  D.mixInto(C, D.bq(D.envAD(D.pink(n, rng), sr, 0, 0.001, 0.03), 'bp', 320, 0.6, sr), 0.6);
  if (!far) {
    const motor = D.envAHD(D.white(n, rng), sr, 0.02, 0.03, 0.3, 0.4);
    D.mixInto(W, D.bqSweep(motor, 'bp', 2600, 500, 1.2, sr, D.secs(0.9, sr)), 0.45);
    for (let i = 0; i < 50; i++) {
      const t = 0.05 + Math.pow(rng.next(), 1.5) * 0.6;
      const blip = D.envAD(D.white(D.secs(0.01, sr), rng), sr, 0, 0.0001, 0.0015);
      D.mixInto(W, D.bq(blip, 'hp', 2500, 0.7, sr), 0.25 * (1 - t), t * sr);
    }
  }
  D.reflections(W, C.slice(), sr, [[0.02, 0.35, 1500], [0.07, 0.25, 1000], [0.15, 0.18, 700], [0.31, 0.12, 500]]);
  if (layer === 'tail') { D.scale(C, 0); }
  const chs = layer === 'fp' || layer === 'tail' ? stereoize(C, W, sr, rng.next() * 1e9) : (D.mixInto(C, W), [C]);
  const pk = D.peak(...chs) || 1;
  for (const c of chs) { D.scale(c, 1 / pk); D.saturate(c, 0.8); }
  master(chs, sr, (far ? DIST_TARGET : layer === 'fp' ? FP_TARGET : TP_TARGET) + LOUD_K * P.loud, layer === 'fp');
  return { sr, ch: D.trimTail(chs, sr) };
}

/** Plasma caster: capacitor discharge (falling FM buzz), sub thump, ionised crackle. */
function plasma(P: ShotProfile, layer: string, rng: D.Rng, sr0: number): Rendered {
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  if (layer === 'crack' || layer === 'tail') return { sr, ch: [new Float32Array(32)] };
  const n = D.secs(0.6, sr);
  const C = new Float32Array(n), W = new Float32Array(n);
  const z = D.sweptSine(n, sr, 2400 * rng.jit(0.05), 180, 0.18, 0.12);
  D.saturate(z, 3);
  D.mixInto(C, D.bq(z, 'bp', 1600, 0.6, sr), 0.6);
  // FM buzz: carrier gliding down, modulated at 70 Hz
  const fm = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const fc = 420 * Math.exp(-t * 6) + 140;
    ph += (2 * Math.PI * fc) / sr;
    fm[i] = Math.sin(ph + 4 * Math.sin(2 * Math.PI * 70 * t)) * Math.exp(-t / 0.15);
  }
  D.mixInto(C, fm, 0.5);
  D.mixInto(C, D.sweptSine(n, sr, 110, 45, 0.08, 0.09), 0.9);
  D.mixInto(W, D.bq(D.envAD(D.white(n, rng), sr, 0, 0.0005, 0.03), 'hp', 3000, 0.7, sr), 0.3);
  const shimmer = D.sweptSine(n, sr, 1200, 1150, 0.3, 0.25);
  for (let i = 0; i < n; i++) shimmer[i] *= 0.5 + 0.5 * Math.sin((2 * Math.PI * 22 * i) / sr);
  D.mixInto(W, shimmer, 0.1);
  if (far) { D.lp1(C, 1200, sr); D.lp1(W, 1200, sr); }
  const chs = layer === 'fp' ? stereoize(C, W, sr, 11) : (D.mixInto(C, W), [C]);
  if (layer === 'fp') { const m = new Float32Array(n); mechSound(P, m, sr, rng); D.mixInto(chs[0], m, 0.3, 0.12 * sr); D.mixInto(chs[1], m, 0.3, 0.12 * sr); }
  master(chs, sr, (far ? DIST_TARGET : layer === 'fp' ? FP_TARGET - 1 : TP_TARGET - 1) + LOUD_K * P.loud, layer === 'fp');
  return { sr, ch: D.trimTail(chs, sr) };
}

/** Arc thrower: a fistful of discharges, mains-like buzz, ozone hiss. */
function arc(P: ShotProfile, layer: string, rng: D.Rng, sr0: number): Rendered {
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  if (layer === 'crack' || layer === 'tail') return { sr, ch: [new Float32Array(32)] };
  const n = D.secs(0.7, sr);
  const C = new Float32Array(n), W = new Float32Array(n);
  for (let i = 0; i < 18; i++) {
    const t = Math.pow(rng.next(), 1.3) * 0.28;
    const b = D.envAD(D.white(D.secs(0.03, sr), rng), sr, 0, 0.0001, rng.range(0.001, 0.004));
    D.mixInto(C, D.bq(b, 'bp', rng.range(1500, 6500), 2, sr), rng.range(0.4, 1) * 2, t * sr);
  }
  const buzz = D.sweptSine(n, sr, 120, 120, 0.1, 0.25);
  D.saturate(buzz, 4);
  D.envAHD(buzz, sr, 0, 0.005, 0.18, 0.1);
  D.mixInto(C, buzz, 0.3);
  D.mixInto(C, D.sweptSine(n, sr, 90, 40, 0.06, 0.06), 0.7);
  D.mixInto(W, D.bq(D.envAD(D.pink(n, rng), sr, 0, 0.004, 0.2), 'hp', 4000, 0.7, sr), 0.15);
  if (far) { D.lp1(C, 1500, sr); D.lp1(W, 1500, sr); }
  const chs = layer === 'fp' ? stereoize(C, W, sr, 13) : (D.mixInto(C, W), [C]);
  master(chs, sr, (far ? DIST_TARGET : layer === 'fp' ? FP_TARGET - 1 : TP_TARGET - 1) + LOUD_K * P.loud, layer === 'fp');
  return { sr, ch: D.trimTail(chs, sr) };
}

// =============================================================================================== explosions
function renderBoom(size: string, layer: string, rng: D.Rng, sr0: number): Rendered {
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  const k = size === 'big' ? 1.4 : size === 'rocket' ? 1.15 : 1;
  const n = D.secs((far ? 3 : 2.4) * k, sr);
  const C = new Float32Array(n), W = new Float32Array(n);
  D.mixInto(C, D.bq(D.friedlander(n, sr, 0.006 * k * rng.jit(0.1), 1.4), 'lp', far ? 500 : 2500, 0.7, sr), 1);
  D.mixInto(C, D.sweptSine(n, sr, 90 / k, 28, 0.4, 0.35 * k, rng.next() * 6), 0.9);
  const rumble = D.envAHD(D.brown(n, rng), sr, 0, 0.005, 0.1 * k, 0.7 * k);
  D.mixInto(C, D.bq(rumble, 'lp', 250, 0.7, sr), 1.1);
  if (!far) {
    D.mixInto(C, D.bq(D.envAD(D.white(n, rng), sr, 0, 0.0005, 0.06), 'lp', 3500, 0.7, sr), 0.6);
    // debris and grit raining down
    const grains = Math.round(60 * k);
    for (let i = 0; i < grains; i++) {
      const t = 0.15 + Math.pow(rng.next(), 1.6) * 1.1 * k;
      const g = D.envAD(D.white(D.secs(0.012, sr), rng), sr, 0, 0.0002, rng.range(0.001, 0.004));
      D.mixInto(W, D.bq(g, 'bp', rng.range(1200, 5000), 1.5, sr), rng.range(0.05, 0.3) * (1.2 - t / (1.3 * k)), t * sr);
    }
  }
  D.reflections(W, C.slice(), sr, [[0.03, 0.35, 1200], [0.09, 0.25, 900], [0.2, 0.18, 600], [0.4, 0.12, 450], [0.7, 0.08, 350]]);
  D.mixInto(C, W);
  const pk = D.peak(C) || 1;
  D.scale(C, 1 / pk); D.saturate(C, 1);
  for (const c of [C]) { D.dcBlock(c, 22, sr); D.bq(c, 'peak', 3000, 1, sr, -2); }
  level([C], sr, (far ? DIST_TARGET : TP_TARGET) + 2.5 * k, 0.9);
  return { sr, ch: D.trimTail([C], sr) };
}

// =============================================================================================== foley
const SIZE: Record<FoleySize, { S: number; M: number }> = {
  light: { S: 1.22, M: 0.75 }, medium: { S: 1, M: 1 }, heavy: { S: 0.84, M: 1.25 }, huge: { S: 0.68, M: 1.6 },
};
type Recipe = (d: Buf, sr: number, r: D.Rng, S: number, M: number, surf: string) => void;
const { plate, bar, sheet, tube } = D.RATIOS;

/** floor response of something landing on a surface */
function landOn(d: Buf, sr: number, r: D.Rng, at: number, surf: string, f: number, amp: number, metal: boolean) {
  if (surf === 'dirt') { thud(d, sr, r, at, 180 * r.jit(0.1), 0.03, amp * 0.8); hit(d, sr, r, at, f * 0.7, sheet, 0.006, amp * 0.25, 0.4); return; }
  thud(d, sr, r, at, 240 * r.jit(0.1), 0.02, amp * 0.6);
  hit(d, sr, r, at, f, metal ? plate : sheet, metal ? 0.03 : 0.01, amp, 0.9);
  if (surf === 'metal') hit(d, sr, r, at, 620 * r.jit(0.1), plate, 0.07, amp * 0.45, 0.9);
}

/** event → [length s, peak level, recipe] */
export const FOLEY: Record<string, [number, number, Recipe]> = {
  // ------------------------------------------------------------------ detachable magazines
  magRelease: [0.12, 0.45, (d, sr, r, S) => { hit(d, sr, r, 0, 3200 * S, bar, 0.01, 0.6); rub(d, sr, r, 0.006, 0.03, 2200 * S, 2, 0.25); }],
  magOut: [0.25, 0.55, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.09 * M, 1400 * S, 1.4, 0.7); hit(d, sr, r, 0.085 * M, 1700 * S, sheet, 0.015, 0.5); }],
  magPouch: [0.3, 0.32, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.2, 0.7); hit(d, sr, r, 0.12, 900 * S, sheet, 0.008, 0.45, 0.6); }],
  magIn: [0.2, 0.6, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.06 * M, 1500 * S, 1.6, 0.6); hit(d, sr, r, 0.055 * M, 1300 * S, sheet, 0.012, 0.5); }],
  magSeat: [0.22, 0.9, (d, sr, r, S, M) => { hit(d, sr, r, 0, 2400 * S, plate, 0.018, 1, 0.95); thud(d, sr, r, 0, 260 * S, 0.03 * M, 0.6); hit(d, sr, r, 0.004, 3600 * S, bar, 0.008, 0.4); }],
  magTap: [0.18, 0.6, (d, sr, r, S, M) => { thud(d, sr, r, 0, 180 * S, 0.04 * M, 1); hit(d, sr, r, 0, 900 * S, sheet, 0.01, 0.3, 0.5); }],
  magDropP: [0.4, 0.5, (d, sr, r, S, _M, s) => { landOn(d, sr, r, 0, s, 1100 * S, 1, false); landOn(d, sr, r, 0.09 * r.jit(0.2), s, 1200 * S, 0.45, false); hit(d, sr, r, 0.16, 1300 * S, sheet, 0.006, 0.2, 0.7); }],
  magDropS: [0.45, 0.55, (d, sr, r, S, _M, s) => { landOn(d, sr, r, 0, s, 1600 * S, 1, true); landOn(d, sr, r, 0.08 * r.jit(0.2), s, 1750 * S, 0.5, true); rattle(d, sr, r, 0.12, 0.08, 3, 2600 * S, 0.25, bar); }],
  // ------------------------------------------------------------------ slides, charging handles, bolts
  slideBack: [0.15, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.045, 2600 * S, 2.2, 0.6); hit(d, sr, r, 0.045, 2200 * S, plate, 0.012, 0.6); }],
  slideFwd: [0.18, 0.9, (d, sr, r, S) => { hit(d, sr, r, 0, 1800 * S, plate, 0.025, 1, 0.95); spring(d, sr, r, 0, 2600 * S, 2400 * S, 0.03, 0.2); hit(d, sr, r, 0.003, 3400 * S, bar, 0.008, 0.35); }],
  slideLock: [0.2, 0.9, (d, sr, r, S) => { hit(d, sr, r, 0, 3000 * S, bar, 0.008, 0.5); hit(d, sr, r, 0.016, 1800 * S, plate, 0.025, 1, 0.95); hit(d, sr, r, 0.019, 3400 * S, bar, 0.008, 0.35); }],
  chargeBack: [0.22, 0.6, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.08 * M, 1800 * S, 1.6, 0.55); spring(d, sr, r, 0.01, 900 * S, 1300 * S, 0.08 * M, 0.22); hit(d, sr, r, 0.08 * M, 2000 * S, sheet, 0.015, 0.5); }],
  chargeFwd: [0.25, 0.95, (d, sr, r, S, M) => { hit(d, sr, r, 0, 1500 * S, plate, 0.03, 1, 0.95); thud(d, sr, r, 0, 240 * S, 0.03 * M, 0.5); spring(d, sr, r, 0.002, 1400 * S, 1250 * S, 0.06, 0.3); hit(d, sr, r, 0.012, 2600 * S, bar, 0.01, 0.4); }],
  boltLift: [0.12, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2500 * S, bar, 0.015, 0.7); rub(d, sr, r, 0.005, 0.03, 1900 * S, 2, 0.3); }],
  boltBack: [0.22, 0.6, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.09 * M, 1500 * S, 1.8, 0.7); hit(d, sr, r, 0.09 * M, 1800 * S, plate, 0.02, 0.6); }],
  boltFwd: [0.22, 0.75, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.07 * M, 1700 * S, 1.8, 0.6); brass(d, sr, r, 0.03 * M, 4000, 0.03, 0.25); hit(d, sr, r, 0.07 * M, 1600 * S, plate, 0.025, 0.9, 0.95); }],
  boltDown: [0.12, 0.8, (d, sr, r, S) => { hit(d, sr, r, 0, 2800 * S, bar, 0.012, 0.8, 0.95); thud(d, sr, r, 0, 300 * S, 0.02, 0.3); }],
  // ------------------------------------------------------------------ pump, lever, gate loading
  pumpBack: [0.24, 0.7, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.1 * M, 1100 * S, 1.3, 0.6); hit(d, sr, r, 0.1 * M, 1600 * S, plate, 0.02, 0.8); rattle(d, sr, r, 0.03, 0.06, 2, 2400 * S, 0.15, bar); }],
  pumpFwd: [0.24, 0.95, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.08 * M, 1300 * S, 1.3, 0.5); hit(d, sr, r, 0.08 * M, 1400 * S, plate, 0.03, 1, 0.95); thud(d, sr, r, 0.08 * M, 220 * S, 0.03, 0.5); }],
  leverOpen: [0.2, 0.65, (d, sr, r, S, M) => { hit(d, sr, r, 0, 2100 * S, bar, 0.012, 0.6); rub(d, sr, r, 0.01, 0.07 * M, 1250 * S, 1.6, 0.6); hit(d, sr, r, 0.08 * M, 1500 * S, plate, 0.02, 0.5); }],
  leverClose: [0.2, 0.9, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.06 * M, 1600 * S, 1.6, 0.5); hit(d, sr, r, 0.06 * M, 1800 * S, plate, 0.025, 1, 0.95); hit(d, sr, r, 0.07 * M, 3000 * S, bar, 0.008, 0.45); }],
  roundIn: [0.14, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.03, 2800 * S, 2, 0.4); brass(d, sr, r, 0.012, 4200, 0.03, 0.35); hit(d, sr, r, 0.03, 2400 * S, bar, 0.01, 0.6); }],
  shellIn: [0.16, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 1500 * S, 1.2, 0.45); hit(d, sr, r, 0.03, 1100, sheet, 0.01, 0.5, 0.6); hit(d, sr, r, 0.05, 2600 * S, bar, 0.012, 0.6); spring(d, sr, r, 0.05, 2200 * S, 2000 * S, 0.03, 0.12); }],
  // the support hand fetching a round from the belt / pocket: webbing and loose rounds clinking
  shellGrab: [0.22, 0.3, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.6); for (let i = 0; i < 3; i++) brass(d, sr, r, 0.03 + r.next() * 0.08, 2600 * S * r.jit(0.2), 0.015, 0.35 * r.range(0.4, 1)); }],
  breakOpen: [0.3, 0.75, (d, sr, r, S, M) => { hit(d, sr, r, 0, 1900 * S, plate, 0.02, 0.8); rub(d, sr, r, 0.01, 0.1 * M, 900 * S, 1.2, 0.5); hit(d, sr, r, 0.12 * M, 1100 * S, plate, 0.03, 0.6); }],
  extract: [0.14, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.04, 1500 * S, 2, 0.4); hit(d, sr, r, 0.03, 2600 * S, bar, 0.01, 0.5); }],
  breakClose: [0.25, 1, (d, sr, r, S, M) => { hit(d, sr, r, 0, 900 * S, plate, 0.04, 1, 0.95); thud(d, sr, r, 0, 200 * S, 0.05 * M, 0.8); hit(d, sr, r, 0.008, 2600 * S, bar, 0.012, 0.6); }],
  // ------------------------------------------------------------------ belt-fed / pan
  coverOpen: [0.25, 0.6, (d, sr, r, S, M) => { hit(d, sr, r, 0, 2200 * S, bar, 0.012, 0.5); rub(d, sr, r, 0.01, 0.08 * M, 900 * S, 1.3, 0.5); hit(d, sr, r, 0.09 * M, 800 * S, sheet, 0.03, 0.4); }],
  coverClose: [0.25, 1, (d, sr, r, S, M) => { hit(d, sr, r, 0, 900 * S, plate, 0.04, 1, 0.95); thud(d, sr, r, 0, 220 * S, 0.04 * M, 0.7); hit(d, sr, r, 0.01, 2600 * S, bar, 0.01, 0.6); }],
  beltLay: [0.25, 0.5, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.12, 7, 3200 * S, 0.6, bar); rub(d, sr, r, 0, 0.1, 2400 * S, 2, 0.3); }],
  // ------------------------------------------------------------------ clips
  clipIn: [0.16, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 2300 * S, 2, 0.4); hit(d, sr, r, 0.05, 3300 * S, bar, 0.015, 0.8); }],
  strip: [0.35, 0.55, (d, sr, r) => { rub(d, sr, r, 0, 0.16, 2000, 1.6, 0.5); for (let i = 0; i < 5; i++) brass(d, sr, r, i * 0.035 + r.next() * 0.008, 3000 + i * 150, 0.02, 0.5); spring(d, sr, r, 0.17, 1800, 1500, 0.05, 0.15); }],
  ping: [0.9, 0.5, (d, sr, r) => { hit(d, sr, r, 0, 2650 * r.jit(0.02), tube, 0.25, 1, 0.95); rattle(d, sr, r, 0.25, 0.3, 3, 2800, 0.2, bar); }],
  // ------------------------------------------------------------------ energy cells
  cellOut: [0.35, 0.5, (d, sr, r, S) => { hit(d, sr, r, 0, 2200 * S, sheet, 0.01, 0.5); const n = D.secs(0.3, sr); D.mixInto(d, D.sweptSine(n, sr, 700, 180, 0.25, 0.1), 0.35); rub(d, sr, r, 0.02, 0.05, 1400, 1.5, 0.4); }],
  cellIn: [0.2, 0.75, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 1500 * S, 1.6, 0.5); hit(d, sr, r, 0.05, 1600 * S, sheet, 0.015, 0.8); hit(d, sr, r, 0.06, 3200 * S, bar, 0.008, 0.45); }],
  chargeUp: [0.6, 0.35, (d, sr) => { const n = D.secs(0.55, sr); const w = D.sweptSine(n, sr, 160, 1400, 0.4, 1); D.envAHD(w, sr, 0, 0.3, 0.1, 0.06); D.mixInto(d, w, 0.6); D.mixInto(d, D.sweptSine(n, sr, 1400, 1500, 0.1, 0.06), 0.3, 0.4 * sr); }],
  // ------------------------------------------------------------------ rocket tube
  breechOpen: [0.3, 0.7, (d, sr, r, S, M) => { hit(d, sr, r, 0, 1500 * S, plate, 0.03, 0.8); rub(d, sr, r, 0.02, 0.14 * M, 700 * S, 1.2, 0.5); }],
  breechClose: [0.3, 1, (d, sr, r, S, M) => { hit(d, sr, r, 0, 700 * S, plate, 0.05, 1, 0.95); thud(d, sr, r, 0, 150 * S, 0.08 * M, 0.8); hit(d, sr, r, 0.01, 1900 * S, bar, 0.02, 0.6); }],
  rocketIn: [0.4, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.25, 600 * S, 1, 0.6); thud(d, sr, r, 0.22, 160, 0.06, 0.8); hit(d, sr, r, 0.22, 800 * S, tube, 0.05, 0.4); }],
  // ------------------------------------------------------------------ tube-fed lever gun (Henry)
  follower: [0.2, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.08, 1900 * S, 2, 0.4); hit(d, sr, r, 0.08, 2800 * S, bar, 0.01, 0.5); }],
  followerHome: [0.2, 0.75, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 2100 * S, 2, 0.4); spring(d, sr, r, 0, 1800 * S, 1500 * S, 0.05, 0.25); hit(d, sr, r, 0.05, 1800 * S, plate, 0.02, 0.8); }],
  collar: [0.12, 0.45, (d, sr, r, S) => { hit(d, sr, r, 0, 3400 * S, bar, 0.01, 0.5); hit(d, sr, r, 0.04, 2600 * S, bar, 0.01, 0.35); }],
  // ------------------------------------------------------------------ revolvers
  cock: [0.16, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2900 * S, bar, 0.01, 0.6); hit(d, sr, r, 0.045, 3600 * S, bar, 0.008, 0.5); hit(d, sr, r, 0.075, 2300 * S, bar, 0.012, 0.35); }],
  cylOpen: [0.16, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2800 * S, bar, 0.012, 0.5); rub(d, sr, r, 0.02, 0.06, 1500 * S, 2, 0.4); spring(d, sr, r, 0.01, 2600 * S, 2400 * S, 0.03, 0.12); }],
  cylClose: [0.16, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 1300 * S, plate, 0.03, 0.9); hit(d, sr, r, 0.01, 3300 * S, bar, 0.01, 0.7); }],
  ejectRod: [0.12, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 1700 * S, 2, 0.5); hit(d, sr, r, 0.04, 2000 * S, plate, 0.02, 0.5); }],
  casesFall: [0.7, 0.4, (d, sr, r, _S, _M, s) => { for (let i = 0; i < 6; i++) caseOn(d, sr, r, 0.02 + i * 0.045 + r.next() * 0.03, s, 4600, 0.7 + r.next() * 0.3); }],
  round: [0.12, 0.45, (d, sr, r, S) => { rub(d, sr, r, 0, 0.035, 2400 * S, 2, 0.4); brass(d, sr, r, 0.03, 3400, 0.02, 0.5); }],
  seat: [0.16, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.04, 2000 * S, 2, 0.4); hit(d, sr, r, 0.03, 2200 * S, plate, 0.02, 0.8); for (let i = 0; i < 3; i++) brass(d, sr, r, 0.03 + i * 0.012, 3200 + i * 300, 0.02, 0.25); }],
  index: [0.08, 0.35, (d, sr, r, S) => { hit(d, sr, r, 0, 3800 * S, bar, 0.008, 0.5); }],
  spin: [0.7, 0.3, (d, sr, r, S) => { let t = 0; for (let i = 0; i < 14; i++) { hit(d, sr, r, t, 4200 * S, bar, 0.006, 1 - i / 16); t += 0.035 * (1 + i * 0.06); } }],
  // ------------------------------------------------------------------ dry fire
  dryStriker: [0.1, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 3400 * S, bar, 0.006, 0.8); thud(d, sr, r, 0, 500 * S, 0.01, 0.2); }],
  dryHammer: [0.12, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2600 * S, bar, 0.01, 0.8); thud(d, sr, r, 0, 420 * S, 0.03, 0.4); }],
  dryBolt: [0.12, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2400 * S, bar, 0.01, 0.8); hit(d, sr, r, 0.004, 1500 * S, plate, 0.01, 0.3); }],
  dryEnergy: [0.2, 0.4, (d, sr) => { const n = D.secs(0.15, sr); const w = D.sweptSine(n, sr, 900, 300, 0.12, 0.05); D.saturate(w, 2); D.mixInto(d, w, 0.6); }],
  // ------------------------------------------------------------------ handling
  draw: [0.45, 0.5, (d, sr, r, S, M) => { cloth(d, sr, r, 0, 0.22, 0.6); rattle(d, sr, r, 0.05, 0.12, 3, 2400 * S, 0.35); hit(d, sr, r, 0.2 * M, 1600 * S, plate, 0.03, 0.7); thud(d, sr, r, 0.2 * M, 220 * S, 0.03, 0.4); }],
  holster: [0.35, 0.4, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.25, 0.7); rattle(d, sr, r, 0.02, 0.1, 3, 2200 * S, 0.3); rub(d, sr, r, 0.05, 0.1, 1200 * S, 1.2, 0.3); }],
  handle: [0.4, 0.3, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.3, 0.5); rattle(d, sr, r, 0.05, 0.2, 4, 2600 * S, 0.45); }],
  // upgraded (tiered) guns: an energised sweep riding on the report
  tierZap: [0.25, 0.5, (d, sr, r) => { const n = D.secs(0.2, sr); const w = D.sweptSine(n, sr, 1300 * r.jit(0.05), 280, 0.15, 0.08); D.saturate(w, 2.5); D.mixInto(d, D.bq(w, 'bp', 1400, 0.7, sr), 1); D.mixInto(d, D.bq(D.envAD(D.white(n, r), sr, 0, 0.001, 0.03), 'hp', 5000, 0.7, sr), 0.3); }],
  // ------------------------------------------------------------------ spent cases on the floor (surface variant)
  casePistol: [0.35, 0.3, (d, sr, r, _S, _M, s) => caseOn(d, sr, r, 0, s, 5200, 1)],
  caseRifle: [0.4, 0.32, (d, sr, r, _S, _M, s) => caseOn(d, sr, r, 0, s, 4100, 1)],
  caseBig: [0.45, 0.36, (d, sr, r, _S, _M, s) => caseOn(d, sr, r, 0, s, 3200, 1)],
  caseHull: [0.3, 0.28, (d, sr, r, _S, _M, s) => hullOn(d, sr, r, 0, s)],
  link: [0.2, 0.2, (d, sr, r, _S, _M, s) => { hit(d, sr, r, 0, 3200 * r.jit(0.1), bar, s === 'dirt' ? 0.003 : 0.012, 1); if (s !== 'dirt') hit(d, sr, r, 0.05, 3500, bar, 0.01, 0.4); }],
};

/** A brass case hitting the floor: bright ring, a couple of smaller bounces, a roll. */
function caseOn(d: Buf, sr: number, r: D.Rng, at: number, surf: string, f: number, amp: number) {
  const soft = surf === 'dirt';
  const tau = soft ? 0.012 : surf === 'metal' ? 0.11 : 0.07;
  brass(d, sr, r, at, f * r.jit(0.06), tau, amp * (soft ? 0.5 : 1));
  if (soft) { thud(d, sr, r, at, 320, 0.01, amp * 0.4); return; }
  brass(d, sr, r, at + 0.06 * r.jit(0.3), f * r.jit(0.06), tau * 0.8, amp * 0.45);
  brass(d, sr, r, at + 0.11 * r.jit(0.3), f * r.jit(0.06), tau * 0.6, amp * 0.2);
  rattle(d, sr, r, at + 0.14, 0.08, 3, f * 0.9, amp * 0.08, bar);
  if (surf === 'metal') hit(d, sr, r, at, 700 * r.jit(0.1), plate, 0.05, amp * 0.3, 0.9);
}
/** A plastic shotgun hull: hollow tick, brass head knock, no ring. */
function hullOn(d: Buf, sr: number, r: D.Rng, at: number, surf: string) {
  const soft = surf === 'dirt';
  hit(d, sr, r, at, 900 * r.jit(0.1), sheet, 0.012, soft ? 0.4 : 1, 0.7);
  hit(d, sr, r, at + 0.003, 2800 * r.jit(0.1), bar, 0.02, soft ? 0.15 : 0.45, 0.9);
  if (!soft) hit(d, sr, r, at + 0.08 * r.jit(0.3), 950 * r.jit(0.1), sheet, 0.01, 0.4, 0.7);
  if (surf === 'metal') hit(d, sr, r, at, 650, plate, 0.04, 0.25, 0.8);
}

function renderFoley(ev: string, size: FoleySize, surf: string, rng: D.Rng, sr: number): Rendered {
  const spec = FOLEY[ev] ?? FOLEY.handle;
  const z = SIZE[size] ?? SIZE.medium;
  const [len, lvl, fn] = spec;
  const d = new Float32Array(D.secs(len * Math.max(1, z.M) + 0.25, sr));
  fn(d, sr, rng, z.S * rng.jit(0.03), z.M, surf);
  D.dcBlock(d, 40, sr);
  D.bq(d, 'hs', 9000, 0.7, sr, -2);
  D.scale(d, Math.min(0.95, lvl * rng.jit(0.06)) / (D.peak(d) || 1));
  return { sr, ch: D.trimTail([d], sr) };
}

// =============================================================================================== rooms
/**
 * Room impulse responses (stereo): exponentially decaying noise whose decay is frequency dependent (highs die
 * first), early reflections at the room's own spacing, and for long narrow spaces a flutter echo.
 */
export const ENV_IR: Record<string, { len: number; rt: number; early: number[]; flutter: number; dark: number; gain: number }> = {
  small: { len: 0.7, rt: 0.42, early: [0.004, 0.007, 0.011, 0.016], flutter: 0, dark: 4500, gain: 1 },
  room: { len: 1.1, rt: 0.75, early: [0.006, 0.011, 0.017, 0.026], flutter: 0, dark: 4000, gain: 1 },
  corridor: { len: 1.7, rt: 1.15, early: [0.005, 0.009, 0.03, 0.045], flutter: 0.014, dark: 3500, gain: 1 },
  tunnel: { len: 2.2, rt: 1.6, early: [0.006, 0.012, 0.04, 0.06], flutter: 0.019, dark: 2400, gain: 1 },
  hall: { len: 2.8, rt: 2.1, early: [0.018, 0.031, 0.047, 0.069], flutter: 0, dark: 3000, gain: 1 },
  outdoor: { len: 1.4, rt: 0.5, early: [0.003, 0.09, 0.17, 0.32], flutter: 0, dark: 2200, gain: 0.8 },
};

function renderIR(env: string, rng: D.Rng, sr: number): Rendered {
  const p = ENV_IR[env] ?? ENV_IR.room;
  const n = D.secs(p.len, sr);
  const chs = [0, 1].map((c) => {
    const x = new Float32Array(n);
    // three bands decaying at their own rate (RT60 → time constant rt / 6.9)
    const bands: [number, number, number][] = [[0, 300, 1.25], [300, 2500, 1], [2500, p.dark, 0.55]];
    for (const [lo, hi, k] of bands) {
      let b = D.white(n, rng);
      if (lo > 0) b = D.bq(b, 'hp', lo, 0.7, sr);
      b = D.bq(b, 'lp', hi, 0.7, sr);
      D.envAD(b, sr, 0.002, 0.004 + p.early[0], (p.rt * k) / 6.9);
      D.mixInto(x, b, env === 'outdoor' ? 0.25 : 1);
    }
    for (let i = 0; i < p.early.length; i++) {
      const t = p.early[i] * rng.jit(0.12) * (c ? 1.07 : 1);
      const imp = new Float32Array(D.secs(0.003, sr)); imp[0] = 1;
      D.mixInto(x, D.lp1(imp, p.dark * (1 - i * 0.12), sr), (env === 'outdoor' ? 1.2 : 0.8) * Math.pow(0.8, i) * rng.jit(0.2) * (rng.next() < 0.5 ? -1 : 1) * 20, t * sr);
    }
    if (p.flutter > 0) {
      const imp = new Float32Array(D.secs(0.002, sr)); imp[0] = 1;
      for (let t = p.flutter, k = 0; t < p.len * 0.5; t += p.flutter * rng.jit(0.05), k++) D.mixInto(x, D.lp1(imp.slice(), 2500, sr), 10 * Math.exp(-t / (p.rt * 0.18)), t * sr);
    }
    return x;
  });
  // equal energy across rooms: the send level decides how wet a space is, not the impulse
  let e = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) e += c[i] * c[i];
  const g = (p.gain * 0.25) / Math.sqrt(e / 2);
  for (const c of chs) { D.scale(c, g); D.fadeOut(c, D.secs(0.05, sr)); }
  return { sr, ch: chs };
}
