/**
 * Sound of the scrap line: twelve improvised weapons, each synthesised from its own physics rather than from a
 * firearm report with a different pitch.
 *
 *   junk         — a hand-pumped air tank dumping into a wide pipe: a deep "pomf", the tin can booming, scrap
 *                  clattering out of the muzzle, the valve venting
 *   sling        — rubber bands snapping forward: a low wobbling twang, the leather pouch slap, the steel fork tink
 *   nailer       — pneumatic nailer: valve "pff", driver blade slam and nail strike, exhaust "tss", piston return
 *   coconut      — a big coil spring released: spring groan, plunger slam, the copper bell blooming
 *   pipecannon   — a black-powder charge in a galvanised pipe: a dull boom, the pipe ringing, cap chain jingle,
 *                  smouldering crackle
 *   bottlerocket — cardboard pop, a hissing motor and its rising whistle, sparks
 *   dartgun      — compressed-air dart: solenoid click, valve pop, brass barrel tunk, a thin dart whistle
 *   shock        — capacitor dump: relay clack, a snapping arc and its crackle train, a 100 Hz transformer buzz
 *   harpoon      — thick bands: a deep thwang, the wishbone leaving the notch, the line ratcheting off the reel
 *   paint        — paintball marker: CO2 burst, bolt clack, a hollow ball pop, cold gas hiss
 *   doublebarrel — a real shotgun (the main report recipe) with rusty barrels ringing and pellets spraying
 *   scraprevolver— a real revolver with a sloppy cylinder rattling and a crude frame ringing
 *
 * Plus every handling event of their reloads (FOLEY entries), their dry fire, their equip signature and the
 * impacts of their projectiles, and the bottle rocket's firework burst.
 */
import * as D from './dsp';
import type { ShotProfile } from './weaponProfiles';
import { type Buf, type Rendered, DIST_SR, DIST_TARGET, FP_TARGET, LOUD_K, TP_TARGET, brass, cloth, hit, level, master, rattle, rub, spring, stereoize, thud } from './prims';

const { plate, bar, sheet, tube } = D.RATIOS;
/** a bell-like copper flare (partials of a short conical horn) */
export const BELL = [1, 2.02, 2.94, 4.15, 5.38];
/** soft plastic shell: few, damped modes */
export const PLASTIC = [1, 1.37, 1.9, 2.6];
/** a nut husk / coconut shell: hollow, woody */
export const NUT = [1, 1.52, 2.41, 3.1];

// ----------------------------------------------------------------------------------------------- building blocks
export interface Nb { at?: number; a?: number; hold?: number; tau: number; type?: D.BqType; f?: number; q?: number; src?: 'white' | 'pink' | 'brown'; grain?: number }
/** an enveloped, filtered noise burst the length of `n` */
export function nb(n: number, sr: number, r: D.Rng, o: Nb): Buf {
  const src = o.src === 'pink' ? D.pink(n, r) : o.src === 'brown' ? D.brown(n, r) : D.white(n, r);
  let x = D.envAHD(src, sr, o.at ?? 0, o.a ?? 0.0005, o.hold ?? 0, o.tau);
  if (o.type) x = D.bq(x, o.type, o.f ?? 1000, o.q ?? 0.7, sr);
  if (o.grain) D.grain(x, sr, r, o.grain, 60 + 80 * r.next());
  return x;
}
/** mix normalised to `amp` (so every layer is set by its own level, whatever its filter left of it) */
export function put(dst: Buf, x: Buf, amp: number, at = 0, sr = 48000) {
  D.mixInto(dst, x, amp / (D.peak(x) || 1), at * sr);
}
/**
 * A stretched band let go: its fundamental glides down as the tension drops, a couple of partials, and a slow
 * wobble (the two strands beating against each other).
 */
export function twang(n: number, sr: number, r: D.Rng, f0: number, f1: number, glide: number, tau: number, beat: number): Buf {
  const x = D.sweptSine(n, sr, f0, f1, glide, tau, r.next() * 6);
  D.mixInto(x, D.sweptSine(n, sr, f0 * 2.03, f1 * 2.03, glide, tau * 0.6, r.next() * 6), 0.45);
  D.mixInto(x, D.sweptSine(n, sr, f0 * 3.1, f1 * 3.1, glide, tau * 0.35, r.next() * 6), 0.22);
  for (let i = 0; i < n; i++) x[i] *= 0.75 + 0.25 * Math.sin((2 * Math.PI * beat * i) / sr);
  return x;
}
/** a ratchet / pawl clicking: `count` clicks from `t0`, the gap growing by `grow` each time */
export function ratchet(d: Buf, sr: number, r: D.Rng, t0: number, count: number, gap: number, grow: number, f: number, amp: number, fade = 0.9) {
  let t = t0, a = amp;
  for (let i = 0; i < count; i++) {
    hit(d, sr, r, t, f * r.jit(0.06), bar, 0.004, a, 0.95);
    t += gap * r.jit(0.12); gap *= grow; a *= fade;
  }
}
/** sparse crackle: tiny bright grains, density falling with time (embers, sparks, burning fuse) */
export function crackle(d: Buf, sr: number, r: D.Rng, t0: number, span: number, count: number, f: number, amp: number) {
  for (let i = 0; i < count; i++) {
    const t = t0 + Math.pow(r.next(), 1.6) * span;
    const g = D.envAD(D.white(D.secs(0.006, sr), r), sr, 0, 0.0001, r.range(0.0005, 0.002));
    put(d, D.bq(g, 'bp', f * r.range(0.6, 1.6), 1.2, sr), amp * r.range(0.3, 1) * (1 - (t - t0) / (span * 1.15)), t, sr);
  }
}
/** a rising-then-wobbling whistle (bottle rocket motor, dart fins) */
export function whistle(n: number, sr: number, r: D.Rng, f0: number, f1: number, rise: number, vib: number, at: number, hold: number, tau: number): Buf {
  const x = new Float32Array(n);
  let ph = r.next() * 6;
  const s0 = Math.round(at * sr);
  for (let i = s0; i < n; i++) {
    const t = (i - s0) / sr;
    const f = (f0 + (f1 - f0) * Math.min(1, t / rise)) * (1 + 0.03 * Math.sin(2 * Math.PI * vib * t));
    ph += (2 * Math.PI * f) / sr;
    const env = Math.min(1, t / 0.02) * (t < hold ? 1 : Math.exp(-(t - hold) / tau));
    x[i] = Math.sin(ph) * env;
  }
  return x;
}
/** a buzzing transformer / arc: odd-heavy harmonic stack of `f`, flickering */
export function buzz(n: number, sr: number, r: D.Rng, f: number, flick: number): Buf {
  const x = new Float32Array(n);
  for (let k = 1; k <= 9; k++) {
    const ph = r.next() * 6, a = (k % 2 ? 1 : 0.45) / k;
    for (let i = 0; i < n; i++) x[i] += a * Math.sin(ph + (2 * Math.PI * f * k * i) / sr);
  }
  let g = 1, tgt = 1, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { tgt = r.range(0.25, 1); left = D.secs(1 / flick, sr) * r.range(0.5, 1.5); }
    g += (tgt - g) * 0.02;
    x[i] *= g;
  }
  return D.saturate(x, 2.5);
}

// ----------------------------------------------------------------------------------------------- reports
export interface Core { C: Buf; W: Buf }
export type ShotRecipe = (fp: boolean, r: D.Rng, sr: number, P: ShotProfile) => Core;
export const core = (sec: number, sr: number): Core => ({ C: new Float32Array(D.secs(sec, sr)), W: new Float32Array(D.secs(sec, sr)) });

const SHOT: Record<string, ShotRecipe> = {
  junk(fp, r, sr) {
    const o = core(0.9, sr), n = o.C.length;
    // the tank dumping into a wide pipe: a deep air "pomf" and its pressure front
    put(o.C, nb(n, sr, r, { a: 0.001, tau: 0.055 * r.jit(0.1), type: 'bp', f: 620 * r.jit(0.06), q: 0.7, grain: 0.35 }), 1.1, 0, sr);
    put(o.C, D.bq(D.friedlander(n, sr, 0.0016 * r.jit(0.1), 1.4), 'lp', 1800, 0.7, sr), 0.8, 0, sr);
    thud(o.C, sr, r, 0.002, 150 * r.jit(0.06), 0.05, 1);
    // the tin can booming on the barrel
    hit(o.C, sr, r, 0.004, 720 * r.jit(0.05), plate, 0.07, 0.35, 0.7);
    // scrap clattering out of the muzzle: nuts, washers, glass
    for (let i = 0; i < 9; i++) hit(r.next() < 0.5 ? o.C : o.W, sr, r, 0.006 + r.next() * 0.05, r.range(1400, 4800), r.next() < 0.6 ? sheet : bar, r.range(0.01, 0.03), r.range(0.12, 0.3), 0.9);
    // the valve venting what is left
    put(o.W, nb(n, sr, r, { at: 0.03, a: 0.01, hold: 0.04, tau: 0.12, type: 'hp', f: 2800, q: 0.7 }), 0.22, 0, sr);
    if (fp) hit(o.C, sr, r, 0.001, 2100 * r.jit(0.05), bar, 0.012, 0.28, 0.95);
    return o;
  },
  sling(fp, r, sr) {
    const o = core(0.6, sr), n = o.C.length;
    put(o.C, twang(n, sr, r, 128 * r.jit(0.05), 94, 0.06, 0.07, 21 * r.jit(0.1)), 0.9, 0, sr);
    // the leather pouch slapping through, then the bands slapping the fork
    put(o.C, nb(n, sr, r, { a: 0.0002, tau: 0.004, type: 'lp', f: 3500, q: 0.7 }), 1, 0, sr);
    thud(o.C, sr, r, 0, 260 * r.jit(0.06), 0.012, 0.55);
    put(o.C, nb(n, sr, r, { at: 0.018, a: 0.0003, tau: 0.003, type: 'bp', f: 1200, q: 0.9 }), 0.55, 0, sr);
    thud(o.C, sr, r, 0.018, 180, 0.01, 0.4);
    hit(o.C, sr, r, 0.019, 2300 * r.jit(0.05), bar, 0.03, 0.2, 0.9);
    // the stone leaving
    put(o.W, D.bqSweep(nb(n, sr, r, { at: 0.005, a: 0.01, hold: 0.03, tau: 0.05, src: 'pink' }), 'bp', 1800, 700, 1.5, sr, D.secs(0.12, sr)), 0.3, 0, sr);
    if (fp) cloth(o.W, sr, r, 0, 0.08, 0.12);
    return o;
  },
  nailer(fp, r, sr) {
    const o = core(0.5, sr), n = o.C.length;
    put(o.C, nb(n, sr, r, { a: 0.0005, tau: 0.004, type: 'bp', f: 3000, q: 1 }), 0.6, 0, sr);
    // the driver blade slamming the nail home
    hit(o.C, sr, r, 0.006, 1150 * r.jit(0.04), plate, 0.025, 1, 0.95);
    thud(o.C, sr, r, 0.006, 220, 0.012, 0.7);
    hit(o.C, sr, r, 0.007, 3400 * r.jit(0.04), bar, 0.006, 0.55, 1);
    put(o.C, D.bq(D.friedlander(n, sr, 0.0004), 'hp', 800, 0.7, sr), 0.45, 0.006, sr);
    // exhaust "tss" out of the cap
    const ex = nb(n, sr, r, { at: 0.012, a: 0.002, hold: 0.02, tau: 0.05, type: 'bp', f: 5200 * r.jit(0.05), q: 0.8 });
    put(o.W, ex, 0.5, 0, sr); put(o.C, ex, 0.18, 0, sr);
    // the piston returning
    hit(o.C, sr, r, 0.055, 1500, plate, 0.015, 0.38, 0.9);
    spring(o.C, sr, r, 0.05, 1900, 1600, 0.03, 0.14);
    if (fp) hit(o.C, sr, r, 0.07, 4200, bar, 0.006, 0.16);
    return o;
  },
  coconut(fp, r, sr) {
    const o = core(0.9, sr), n = o.C.length;
    // the big coil letting go
    spring(o.C, sr, r, 0, 260 * r.jit(0.04), 140, 0.12, 0.55);
    spring(o.C, sr, r, 0, 520, 330, 0.08, 0.25);
    // plunger slamming its stop, the copper bell blooming around the nut
    thud(o.C, sr, r, 0.03, 95 * r.jit(0.05), 0.05, 1.1);
    hit(o.C, sr, r, 0.03, 610 * r.jit(0.04), plate, 0.06, 0.65, 0.9);
    hit(o.W, sr, r, 0.031, 410 * r.jit(0.03), BELL, 0.18, 0.55, 0.8);
    rub(o.C, sr, r, 0, 0.035, 1400, 1, 0.35);
    hit(o.C, sr, r, 0.036, 330, NUT, 0.02, 0.4, 0.5);
    put(o.C, nb(n, sr, r, { at: 0.035, a: 0.002, tau: 0.04, type: 'lp', f: 900, src: 'pink' }), 0.6, 0, sr);
    if (fp) ratchet(o.C, sr, r, 0.08, 2, 0.03, 1, 3100, 0.15);
    return o;
  },
  pipecannon(fp, r, sr) {
    const o = core(1.3, sr), n = o.C.length;
    // the charge: a slow, dull pressure front (no crack: big bore, black powder)
    put(o.C, D.bq(D.friedlander(n, sr, 0.0035 * r.jit(0.1), 1.5), 'lp', 1500, 0.7, sr), 1.4, 0, sr);
    put(o.C, nb(n, sr, r, { a: 0.003, tau: 0.09, type: 'lp', f: 220, src: 'brown' }), 2, 0, sr);
    put(o.C, nb(n, sr, r, { a: 0.0003, tau: 0.01, type: 'bp', f: 500 * r.jit(0.06), q: 0.6 }), 2.2, 0, sr);
    // the galvanised pipe ringing like a struck tube, the shot rattling down it
    hit(o.W, sr, r, 0.002, 520 * r.jit(0.03), tube, 0.3, 0.32, 0.9);
    hit(o.C, sr, r, 0.002, 1640 * r.jit(0.03), tube, 0.11, 0.18, 0.9);
    rattle(o.C, sr, r, 0.002, 0.01, 6, 3000, 0.18, bar);
    // the cap chain jumping
    rattle(o.W, sr, r, 0.02, 0.18, 7, 2600, 0.14, bar);
    // smoke: a gritty wash and the smouldering wad crackling
    put(o.W, nb(n, sr, r, { a: 0.002, hold: 0.05, tau: 0.16, type: 'lp', f: 1100, src: 'pink', grain: 0.55 }), 1.1, 0, sr);
    crackle(o.W, sr, r, 0.05, 0.45, 30, 3600, 0.12);
    D.reflections(o.W, D.lp1(o.C.slice(), 1500, sr), sr, [[0.14, 0.22, 1500], [0.24, 0.14, 900]]);
    if (fp) hit(o.C, sr, r, 0.001, 1900, bar, 0.02, 0.25, 0.95); // the hammer's fall
    return o;
  },
  bottlerocket(_fp, r, sr) {
    const o = core(0.95, sr), n = o.C.length;
    // the cardboard tube's pop as the motor lights
    thud(o.C, sr, r, 0, 170 * r.jit(0.06), 0.015, 0.7);
    hit(o.C, sr, r, 0, 900, sheet, 0.012, 0.4, 0.6);
    // the motor: rough hiss, and its whistle climbing as it leaves
    put(o.C, nb(n, sr, r, { at: 0.004, a: 0.01, hold: 0.16, tau: 0.14, type: 'bp', f: 1300, q: 0.7, grain: 0.6 }), 0.9, 0, sr);
    const w = whistle(n, sr, r, 2300 * r.jit(0.04), 3400, 0.3, 9, 0.02, 0.16, 0.12);
    put(o.C, w, 0.32, 0, sr); put(o.W, w, 0.22, 0.004, sr);
    crackle(o.W, sr, r, 0.02, 0.4, 25, 4200, 0.16);
    return o;
  },
  dartgun(fp, r, sr) {
    const o = core(0.35, sr), n = o.C.length;
    hit(o.C, sr, r, 0, 4600 * r.jit(0.04), bar, 0.004, 0.32, 1); // solenoid
    put(o.C, nb(n, sr, r, { at: 0.001, a: 0.0003, tau: 0.006, type: 'bp', f: 1900 * r.jit(0.05), q: 1.1 }), 1.1, 0, sr);
    hit(o.C, sr, r, 0.002, 1650 * r.jit(0.03), tube, 0.025, 0.45, 0.85); // the brass barrel
    put(o.W, D.sweptSine(n, sr, 5200 * r.jit(0.05), 4100, 0.04, 0.03), 0.07, 0.006, sr);
    put(o.W, nb(n, sr, r, { at: 0.004, a: 0.001, tau: 0.03, type: 'hp', f: 3500 }), 0.22, 0, sr);
    if (fp) hit(o.C, sr, r, 0.03, 2900, bar, 0.006, 0.1); // regulator ticking back
    return o;
  },
  shock(_fp, r, sr) {
    const o = core(0.55, sr), n = o.C.length;
    hit(o.C, sr, r, 0, 3100 * r.jit(0.04), bar, 0.008, 0.45, 1); // the relay
    // the arc: one big snap and a dense train of crackles that slows as the caps drain
    put(o.C, D.bq(D.friedlander(n, sr, 0.0003), 'hp', 1200, 0.7, sr), 1.3, 0.003, sr);
    const arcs = new Float32Array(n);
    for (let t = 0.003, k = 0; t < 0.17; t += r.range(0.0012, 0.005) * (1 + k * 0.03), k++) {
      const b = D.envAD(D.white(D.secs(0.004, sr), r), sr, 0, 0.0001, r.range(0.0004, 0.0018));
      D.mixInto(arcs, b, r.range(0.3, 1) * (1 - t / 0.2), t * sr);
    }
    put(o.C, D.bqSweep(D.bq(arcs, 'hp', 1500, 0.7, sr), 'peak', 3400, 1700, 1.5, sr, D.secs(0.17, sr)), 1.1, 0, sr);
    put(o.W, D.bq(arcs.slice(), 'bp', 5200, 1.2, sr), 0.3, 0.0007, sr);
    // the transformer buzz under it and the capacitor thump
    put(o.C, D.bq(D.envAHD(buzz(n, sr, r, 100 * r.jit(0.02), 40), sr, 0, 0.002, 0.07, 0.05), 'hp', 180, 0.7, sr), 0.45, 0, sr);
    put(o.C, D.bq(D.sweptSine(n, sr, 160, 90, 0.04, 0.03), 'hp', 80, 0.7, sr), 0.22, 0, sr);
    put(o.W, nb(n, sr, r, { at: 0.04, a: 0.01, tau: 0.14, type: 'hp', f: 6000 }), 0.14, 0, sr); // ozone sizzle
    return o;
  },
  harpoon(fp, r, sr) {
    const o = core(1.1, sr), n = o.C.length;
    hit(o.C, sr, r, 0, 3000, bar, 0.006, 0.35, 1); // the sear letting go
    // thick bands: a deep, slow thwang and a heavy slap
    put(o.C, twang(n, sr, r, 74 * r.jit(0.04), 57, 0.1, 0.11, 13 * r.jit(0.1)), 1, 0, sr);
    put(o.C, nb(n, sr, r, { a: 0.0003, tau: 0.006, type: 'lp', f: 2200, src: 'pink' }), 1.1, 0, sr);
    thud(o.C, sr, r, 0.004, 120 * r.jit(0.05), 0.03, 0.85);
    // the wishbone wire leaving its notch, the spear scraping off the rail
    hit(o.C, sr, r, 0.006, 2650 * r.jit(0.04), bar, 0.04, 0.45, 0.95);
    rub(o.C, sr, r, 0.002, 0.05, 1500, 1.2, 0.4);
    put(o.W, D.bqSweep(nb(n, sr, r, { at: 0.03, a: 0.02, hold: 0.05, tau: 0.08, src: 'pink' }), 'bp', 700, 350, 1.3, sr, D.secs(0.15, sr)), 0.35, 0, sr);
    // the line paying out of the reel: the pawl ratcheting, slowing
    ratchet(o.W, sr, r, 0.06, 20, 0.012, 1.09, 3900, 0.18, 0.92);
    return o;
  },
  paint(fp, r, sr) {
    const o = core(0.4, sr), n = o.C.length;
    put(o.C, nb(n, sr, r, { a: 0.0005, tau: 0.012, type: 'bp', f: 1250 * r.jit(0.05), q: 0.9 }), 1.3, 0, sr);
    hit(o.C, sr, r, 0.001, 1450 * r.jit(0.04), plate, 0.012, 0.55, 0.9);
    put(o.C, D.sweptSine(n, sr, 340 * r.jit(0.05), 190, 0.01, 0.015), 0.65, 0.002, sr); // the ball leaving: a hollow pop
    hit(o.C, sr, r, 0.002, 820, PLASTIC, 0.018, 0.35, 0.55);
    hit(o.C, sr, r, 0.028, 1750, plate, 0.01, 0.3, 0.85); // bolt home
    put(o.W, nb(n, sr, r, { at: 0.01, a: 0.002, tau: 0.05, type: 'hp', f: 4500 }), 0.22, 0, sr);
    if (fp) rattle(o.W, sr, r, 0.03, 0.06, 4, 2200, 0.1, PLASTIC);
    return o;
  },
};

/** The shooter's burst tail of the automatic scrap guns: their own air, not a firearm's room tail. */
const TAIL: Record<string, (r: D.Rng, sr: number) => Buf> = {
  dartgun(r, sr) {
    const n = D.secs(0.5, sr), x = new Float32Array(n);
    put(x, D.bqSweep(nb(n, sr, r, { a: 0.01, hold: 0.05, tau: 0.12, src: 'white' }), 'bp', 2500, 4200, 1.4, sr, D.secs(0.2, sr)), 1, 0, sr);
    hit(x, sr, r, 0.15, 2900, bar, 0.006, 0.5);
    return x;
  },
  paint(r, sr) {
    const n = D.secs(0.6, sr), x = new Float32Array(n);
    rattle(x, sr, r, 0.02, 0.25, 7, 2000, 0.6, PLASTIC);
    put(x, nb(n, sr, r, { a: 0.01, hold: 0.03, tau: 0.1, type: 'hp', f: 4500 }), 0.5, 0, sr);
    return x;
  },
};

/**
 * A scrap-line report (null for any other weapon). fp: stereo with the shooter-side details; tp: mono; dist: the
 * dark pop and the terrain's echoes; tail: the auto guns' own air; crack: none (nothing here is supersonic).
 */
export function scrapShot(id: string, P: ShotProfile, layer: string, r: D.Rng, sr0: number): Rendered | null {
  const R = SHOT[id];
  if (!R) return null;
  return finishShot(R, TAIL[id] ?? TAIL.dartgun, P, layer, r, sr0);
}

/**
 * The common finish of a recipe report: the shooter's stereo layer (fp), the mono positioned one (tp), the dark
 * distant pop with the terrain's echoes (dist), the auto guns' own tail, and no crack.
 */
export function finishShot(R: ShotRecipe, tail: (r: D.Rng, sr: number) => Buf, P: ShotProfile, layer: string, r: D.Rng, sr0: number): Rendered {
  if (layer === 'crack') return { sr: sr0, ch: [new Float32Array(32)] };
  if (layer === 'tail') {
    const t = tail(r, sr0);
    const chs = [t, D.decorrelate(t.slice(), sr0, r.next() * 1e9)];
    for (const c of chs) D.dcBlock(c, 30, sr0);
    level(chs, sr0, FP_TARGET - 12 + LOUD_K * P.loud, 0.6);
    return { sr: sr0, ch: D.trimTail(chs, sr0) };
  }
  const far = layer === 'dist', fp = layer === 'fp';
  const sr = far ? DIST_SR : sr0;
  const { C, W } = R(fp, r, sr, P);
  if (far) {
    D.mixInto(C, W);
    D.lp1(D.lp1(C, 1100, sr), 1100, sr);
    const x = C.slice();
    let d = 0.05;
    for (let k = 0; k < 5; k++) {
      d += r.range(0.05, 0.14 + k * 0.08);
      if (d * sr >= x.length) break;
      D.mixInto(x, D.lp1(C.slice(), 800 * Math.pow(0.8, k), sr), 0.45 * Math.pow(0.7, k) * r.jit(0.3), d * sr);
    }
    D.dcBlock(x, 30, sr);
    level([x], sr, DIST_TARGET - 3 + LOUD_K * P.loud, 0.85);
    return { sr, ch: D.trimTail([x], sr) };
  }
  const chs = fp ? stereoize(C, W, sr, r.next() * 1e9) : (D.mixInto(C, W), [C]);
  const pk = D.peak(...chs) || 1;
  for (const c of chs) { D.scale(c, 1 / pk); D.saturate(c, 0.6); }
  master(chs, sr, (fp ? FP_TARGET : TP_TARGET) + LOUD_K * P.loud, fp);
  return { sr, ch: D.trimTail(chs, sr) };
}

/**
 * The two real firearms of the line go through the main report recipe; this adds what makes them scrap: the
 * sawed-off's rusty barrels ringing and its pellets spraying, the scrap revolver's loose cylinder and crude frame.
 */
export function scrapExtra(id: string, fp: boolean, C: Buf, W: Buf, r: D.Rng, sr: number) {
  const pk = D.peak(C) || 1;
  if (id === 'doublebarrel') {
    // two short rusty barrels ring together (slightly detuned), the pellet cloud hisses off
    hit(W, sr, r, 0.003, 760 * r.jit(0.03), tube, 0.09, 0.3 * pk, 0.9);
    hit(W, sr, r, 0.003, 805 * r.jit(0.03), tube, 0.08, 0.22 * pk, 0.9);
    put(W, nb(C.length, sr, r, { at: 0.004, a: 0.001, tau: 0.03, type: 'hp', f: 3000 }), 0.14 * pk, 0, sr);
    if (fp) rattle(W, sr, r, 0.015, 0.08, 4, 2400, 0.1 * pk, bar);
  } else if (id === 'scraprevolver') {
    // the cylinder slops on its pin and the welded frame rings like a plate
    rattle(C, sr, r, 0.008, 0.05, 5, 2600, 0.2 * pk, sheet);
    hit(W, sr, r, 0.002, 1150 * r.jit(0.04), plate, 0.07, 0.3 * pk, 0.9);
    hit(C, sr, r, 0.001, 2350 * r.jit(0.04), plate, 0.02, 0.22 * pk, 0.95);
    // the oversized gap spits a hard, bright jet sideways
    put(C, nb(C.length, sr, r, { at: 0.0003, a: 0.0002, tau: 0.006, type: 'bp', f: 5200, q: 0.8 }), 0.45 * pk, 0, sr);
  }
}

// ----------------------------------------------------------------------------------------------- the bottle rocket's burst
/** Firework burst: a sharp paper-cased crack, a crackling star shower and a short whistle (null for other kinds). */
export function scrapBoom(kind: string, layer: string, r: D.Rng, sr0: number): Rendered | null {
  if (kind !== 'bottle') return null;
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  const n = D.secs(1.3, sr);
  const x = new Float32Array(n);
  put(x, D.bq(D.friedlander(n, sr, 0.0009 * r.jit(0.1), 1.6), 'lp', far ? 900 : 5000, 0.7, sr), 1, 0, sr);
  put(x, nb(n, sr, r, { a: 0.0002, tau: 0.012, type: 'bp', f: 900, q: 0.6 }), 0.9, 0, sr);
  thud(x, sr, r, 0, 120, 0.03, 0.6);
  if (!far) {
    crackle(x, sr, r, 0.06, 0.7, 70, 3800, 0.4);
    put(x, whistle(n, sr, r, 3100 * r.jit(0.05), 2400, 0.25, 13, 0.02, 0.05, 0.08), 0.12, 0, sr);
  }
  D.reflections(x, D.lp1(x.slice(), 1500, sr), sr, [[0.05, 0.25, 1500], [0.13, 0.15, 900], [0.27, 0.09, 600]]);
  D.dcBlock(x, 30, sr);
  level([x], sr, (far ? DIST_TARGET : TP_TARGET) + 1, 0.88);
  return { sr, ch: D.trimTail([x], sr) };
}

// ----------------------------------------------------------------------------------------------- handling foley
export type Recipe = (d: Buf, sr: number, r: D.Rng, S: number, M: number, surf: string) => void;

/** a hand rummaging for loose items: palm, then the items knocking together */
export function grabOf(d: Buf, sr: number, r: D.Rng, f: number, ratios: number[], tau: number, count: number, amp: number) {
  cloth(d, sr, r, 0, 0.14, 0.5);
  for (let i = 0; i < count; i++) hit(d, sr, r, 0.04 + r.next() * 0.12, f * r.jit(0.2), ratios, tau, amp * r.range(0.4, 1), 0.85);
}
/** pressurised gas leaving a small orifice */
export function hiss(d: Buf, sr: number, r: D.Rng, at: number, dur: number, f0: number, f1: number, amp: number) {
  const n = D.secs(dur + 0.05, sr);
  const x = D.bqSweep(D.envAHD(D.white(n, r), sr, 0, 0.005, dur * 0.5, dur * 0.3), 'bp', f0, f1, 1.2, sr, D.secs(dur, sr));
  put(d, x, amp, at, sr);
}
/** a projectile landing on a surface, by what that surface is */
export function landing(d: Buf, sr: number, r: D.Rng, surf: string, f: number, amp: number) {
  if (surf === 'dirt') { thud(d, sr, r, 0, 160 * r.jit(0.1), 0.03, amp); return; }
  hit(d, sr, r, 0, f * r.jit(0.08), surf === 'metal' ? plate : sheet, surf === 'metal' ? 0.05 : 0.012, amp * 0.7, 0.85);
  thud(d, sr, r, 0, 230 * r.jit(0.1), 0.02, amp * 0.6);
}

/** event → [length s, peak level, recipe] (merged into the main FOLEY table) */
export const SCRAP_FOLEY: Record<string, [number, number, Recipe]> = {
  // ------------------------------------------------------------------ junk: tin can hopper, bicycle-pump tank
  junkLidOpen: [0.25, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.08, 1700 * S, 3, 0.4, 0.8); hit(d, sr, r, 0.08, 1300 * S, sheet, 0.03, 0.8, 0.8); }],
  junkLidClose: [0.25, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 900 * S, sheet, 0.05, 1, 0.9); hit(d, sr, r, 0.004, 2100 * S, sheet, 0.02, 0.4); rattle(d, sr, r, 0.01, 0.06, 3, 2400 * S, 0.2); }],
  junkGrab: [0.3, 0.4, (d, sr, r, S) => grabOf(d, sr, r, 2600 * S, bar, 0.012, 5, 0.6)],
  junkPour: [0.4, 0.7, (d, sr, r, S) => { for (let i = 0; i < 10; i++) hit(d, sr, r, Math.pow(r.next(), 0.8) * 0.22, r.range(1300, 4200) * S, r.next() < 0.5 ? bar : sheet, 0.015, r.range(0.3, 1), 0.85); hit(d, sr, r, 0.02, 650 * S, plate, 0.08, 0.5, 0.6); }],
  airPumpBack: [0.3, 0.55, (d, sr, r, S, M) => { hiss(d, sr, r, 0, 0.12 * M, 900 * S, 1500 * S, 0.5); rub(d, sr, r, 0, 0.12 * M, 2200 * S, 2, 0.3); hit(d, sr, r, 0.12 * M, 1500 * S, plate, 0.015, 0.4); }],
  airPumpFwd: [0.3, 0.8, (d, sr, r, S, M) => { hiss(d, sr, r, 0, 0.1 * M, 1700 * S, 700 * S, 0.8); spring(d, sr, r, 0.02, 700 * S, 500 * S, 0.06, 0.15); thud(d, sr, r, 0.1 * M, 200 * S, 0.03, 0.7); hit(d, sr, r, 0.1 * M, 1200 * S, plate, 0.02, 0.5); }],
  tankHiss: [0.4, 0.45, (d, sr, r, S) => { hit(d, sr, r, 0, 3300 * S, bar, 0.006, 0.6); hiss(d, sr, r, 0.005, 0.25, 6000, 4200, 0.7); }],
  // ------------------------------------------------------------------ sling: ammo tube, pebbles, leather pouch, latex
  tubeCapOpen: [0.2, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.04, 1900 * S, 2, 0.3); hit(d, sr, r, 0.035, 700 * S, PLASTIC, 0.012, 0.9, 0.6); put(d, D.sweptSine(D.secs(0.06, sr), sr, 520 * S, 380 * S, 0.02, 0.02), 0.3, 0.035, sr); }],
  tubeCapClose: [0.15, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 1100 * S, PLASTIC, 0.01, 1, 0.7); hit(d, sr, r, 0.003, 2600 * S, bar, 0.004, 0.3); }],
  pebbleGrab: [0.3, 0.4, (d, sr, r, S) => grabOf(d, sr, r, 3300 * S, NUT, 0.004, 6, 0.7)],
  pebblePour: [0.35, 0.6, (d, sr, r, S) => { for (let i = 0; i < 8; i++) hit(d, sr, r, r.next() * 0.18, r.range(2600, 4200) * S, NUT, 0.004, r.range(0.4, 1), 0.95); hit(d, sr, r, 0.03, 600 * S, tube, 0.04, 0.3, 0.5); }],
  pouchLoad: [0.25, 0.55, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.08, 0.5); hit(d, sr, r, 0.06, 3000 * S, NUT, 0.004, 0.7, 0.95); thud(d, sr, r, 0.065, 300 * S, 0.012, 0.5); }],
  rubberStretch: [0.4, 0.55, (d, sr, r, S, M) => { const n = D.secs(0.3 * M, sr); const s = D.sweptSine(n, sr, 160 * S, 260 * S, 0.25 * M, 0.25 * M); D.grain(s, sr, r, 0.8, 70); put(d, s, 0.6, 0, sr); rub(d, sr, r, 0, 0.25 * M, 900 * S, 1.5, 0.5, 0.9); }],
  // ------------------------------------------------------------------ nailer: coil strip, follower, air coupler
  nailFollowerBack: [0.25, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.08, 2400 * S, 2, 0.45); spring(d, sr, r, 0, 1500 * S, 2100 * S, 0.08, 0.3); hit(d, sr, r, 0.08, 2800 * S, bar, 0.008, 0.6); }],
  nailStripOut: [0.3, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.1, 1800 * S, 1.5, 0.4); rattle(d, sr, r, 0.02, 0.12, 6, 3800 * S, 0.5, bar); }],
  nailGrab: [0.3, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.1, 0.3); hit(d, sr, r, 0.02, 700 * S, sheet, 0.01, 0.4, 0.4); rattle(d, sr, r, 0.05, 0.12, 8, 4100 * S, 0.6, bar); }],
  nailStripIn: [0.25, 0.6, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.08, 5, 3900 * S, 0.5, bar); rub(d, sr, r, 0, 0.08, 2000 * S, 1.6, 0.4); hit(d, sr, r, 0.08, 2200 * S, plate, 0.012, 0.7); }],
  nailFollowerSnap: [0.2, 0.85, (d, sr, r, S) => { spring(d, sr, r, 0, 2300 * S, 1700 * S, 0.04, 0.35); hit(d, sr, r, 0.02, 1900 * S, plate, 0.02, 1, 0.95); rattle(d, sr, r, 0.025, 0.03, 3, 4000 * S, 0.3, bar); }],
  airCoupler: [0.3, 0.75, (d, sr, r, S) => { hit(d, sr, r, 0, 2600 * S, bar, 0.01, 0.8); hit(d, sr, r, 0.012, 1700 * S, plate, 0.015, 0.6); hiss(d, sr, r, 0.01, 0.06, 4500, 3500, 0.6); }],
  nailBleed: [0.35, 0.45, (d, sr, r) => { hiss(d, sr, r, 0, 0.2, 5200, 3000, 0.8); }],
  // ------------------------------------------------------------------ coconut: copper bell, husk, spring crank
  bellLift: [0.3, 0.6, (d, sr, r, S, M) => { hit(d, sr, r, 0, 2300 * S, bar, 0.01, 0.5); rub(d, sr, r, 0.01, 0.1 * M, 800 * S, 1.3, 0.5); hit(d, sr, r, 0.11 * M, 420 * S, BELL, 0.08, 0.6, 0.7); }],
  coconutGrab: [0.3, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.1, 0.4); rub(d, sr, r, 0.03, 0.08, 2200 * S, 1.2, 0.5, 0.9); hit(d, sr, r, 0.1, 360 * S, NUT, 0.02, 0.6, 0.5); }],
  coconutIn: [0.35, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.12, 1500 * S, 1, 0.6, 0.85); hit(d, sr, r, 0.11, 330 * S, NUT, 0.03, 0.8, 0.5); hit(d, sr, r, 0.115, 420 * S, BELL, 0.1, 0.35, 0.6); }],
  coconutThump: [0.3, 0.95, (d, sr, r, S) => { thud(d, sr, r, 0, 140 * S, 0.04, 1); hit(d, sr, r, 0, 300 * S, NUT, 0.03, 0.7, 0.4); hit(d, sr, r, 0.002, 410 * S, BELL, 0.12, 0.3, 0.6); }],
  springCrank: [0.45, 0.6, (d, sr, r, S, M) => { ratchet(d, sr, r, 0, 6, 0.045 * M, 1.02, 2700 * S, 0.7, 0.95); put(d, D.sweptSine(D.secs(0.35, sr), sr, 210 * S, 300 * S, 0.3, 0.3), 0.2, 0, sr); }],
  springLatch: [0.3, 0.9, (d, sr, r, S) => { hit(d, sr, r, 0, 1300 * S, plate, 0.025, 1, 0.95); thud(d, sr, r, 0, 180 * S, 0.03, 0.6); spring(d, sr, r, 0.004, 420 * S, 380 * S, 0.12, 0.35); }],
  crankHome: [0.2, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 1400 * S, 1.6, 0.4); hit(d, sr, r, 0.05, 1800 * S, plate, 0.015, 0.8); }],
  // ------------------------------------------------------------------ pipe cannon: threaded cap, chain, charge, gas valve
  pipeGrab: [0.25, 0.35, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.14, 0.6); rattle(d, sr, r, 0.05, 0.1, 3, 2500 * S, 0.4, bar); }],
  capThread: [0.25, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.16, 2600 * S, 3, 0.7, 0.95); for (let i = 0; i < 5; i++) hit(d, sr, r, 0.02 + i * 0.03 * r.jit(0.2), 3200 * S, bar, 0.004, 0.35); }],
  capOff: [0.35, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 1100 * S, plate, 0.04, 0.9); rattle(d, sr, r, 0.03, 0.2, 7, 2600 * S, 0.5, bar); }],
  chargeIn: [0.35, 0.65, (d, sr, r, S) => { rub(d, sr, r, 0, 0.16, 650 * S, 1.2, 0.7); hit(d, sr, r, 0.15, 520 * S, tube, 0.12, 0.5, 0.6); thud(d, sr, r, 0.15, 160 * S, 0.03, 0.6); }],
  capOn: [0.25, 0.9, (d, sr, r, S) => { hit(d, sr, r, 0, 950 * S, plate, 0.05, 1, 0.9); hit(d, sr, r, 0.003, 520 * S, tube, 0.15, 0.3, 0.7); rattle(d, sr, r, 0.02, 0.1, 4, 2500 * S, 0.3, bar); }],
  gasValve: [0.5, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.12, 3100 * S, 4, 0.4, 0.9); hit(d, sr, r, 0.12, 2400 * S, bar, 0.01, 0.5); hiss(d, sr, r, 0.12, 0.25, 3800, 2600, 0.8); }],
  pipeHammer: [0.25, 0.85, (d, sr, r, S) => { spring(d, sr, r, 0, 900 * S, 1300 * S, 0.06, 0.3); hit(d, sr, r, 0.06, 2100 * S, bar, 0.012, 0.8); hit(d, sr, r, 0.085, 1600 * S, plate, 0.02, 1, 0.95); }],
  pipeCase: [0.45, 0.45, (d, sr, r, _S, _M, s) => { if (s === 'dirt') { thud(d, sr, r, 0, 200, 0.02, 1); return; } hit(d, sr, r, 0, 1400, sheet, 0.012, 1, 0.6); thud(d, sr, r, 0, 250, 0.015, 0.6); hit(d, sr, r, 0.09 * r.jit(0.2), 1500, sheet, 0.008, 0.4, 0.6); }],
  // ------------------------------------------------------------------ bottle rockets: cardboard and a petrol lighter
  rocketGrab: [0.25, 0.35, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.5); for (let i = 0; i < 3; i++) hit(d, sr, r, 0.05 + r.next() * 0.1, 950 * S, sheet, 0.006, 0.5, 0.5); }],
  fwRocketIn: [0.3, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.14, 1200 * S, 1.2, 0.6, 0.8); hit(d, sr, r, 0.13, 600 * S, tube, 0.03, 0.6, 0.5); hit(d, sr, r, 0.14, 2600 * S, bar, 0.004, 0.25); }],
  zippoOpen: [0.2, 0.8, (d, sr, r) => { hit(d, sr, r, 0, 3600, bar, 0.04, 1, 0.95); hit(d, sr, r, 0.006, 5200, bar, 0.02, 0.4, 0.95); }],
  zippoFlick: [0.2, 0.7, (d, sr, r) => { rub(d, sr, r, 0, 0.05, 4200, 2.5, 0.9, 1); crackle(d, sr, r, 0.03, 0.06, 8, 5000, 0.5); }],
  wickIgnite: [0.45, 0.6, (d, sr, r) => { put(d, D.bq(D.envAHD(D.pink(D.secs(0.35, sr), r), sr, 0, 0.01, 0.03, 0.08), 'lp', 1400, 0.7, sr), 0.8, 0, sr); crackle(d, sr, r, 0.04, 0.3, 30, 4500, 0.5); }],
  zippoClose: [0.15, 0.85, (d, sr, r) => { hit(d, sr, r, 0, 2400, plate, 0.02, 1, 0.95); hit(d, sr, r, 0.002, 4200, bar, 0.01, 0.3); }],
  // ------------------------------------------------------------------ dart gun: side magazine, hand pump, accumulator
  dartMagOut: [0.25, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 3000 * S, bar, 0.008, 0.6); rub(d, sr, r, 0.01, 0.09, 1800 * S, 1.6, 0.5); rattle(d, sr, r, 0.02, 0.08, 4, 4400 * S, 0.3, bar); }],
  dartGrab: [0.3, 0.4, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.4); rattle(d, sr, r, 0.03, 0.15, 9, 4600 * S, 0.6, bar); }],
  dartMagIn: [0.22, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.07, 2000 * S, 1.8, 0.5); hit(d, sr, r, 0.06, 1700 * S, sheet, 0.012, 0.6); }],
  dartMagSlap: [0.2, 0.9, (d, sr, r, S) => { thud(d, sr, r, 0, 230 * S, 0.02, 0.8); hit(d, sr, r, 0, 2100 * S, plate, 0.018, 1, 0.95); rattle(d, sr, r, 0.005, 0.04, 4, 4500 * S, 0.3, bar); }],
  dartPumpBack: [0.22, 0.55, (d, sr, r, S) => { hiss(d, sr, r, 0, 0.08, 2600 * S, 3400 * S, 0.4); rub(d, sr, r, 0, 0.08, 3000 * S, 2.5, 0.4, 0.9); hit(d, sr, r, 0.08, 2600 * S, bar, 0.008, 0.5); }],
  dartPumpFwd: [0.22, 0.7, (d, sr, r, S) => { hiss(d, sr, r, 0, 0.07, 3600 * S, 1800 * S, 0.7); hit(d, sr, r, 0.07, 1600 * S, tube, 0.02, 0.8); }],
  dartAccum: [0.45, 0.45, (d, sr, r) => { hiss(d, sr, r, 0, 0.3, 2200, 5200, 0.7); hit(d, sr, r, 0.3, 3500, bar, 0.006, 0.5); }],
  // ------------------------------------------------------------------ shock: battery cell, contacts, dynamo, capacitor
  shockCellOut: [0.3, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2900 * S, bar, 0.008, 0.6); crackle(d, sr, r, 0.002, 0.03, 6, 5000, 0.7); rub(d, sr, r, 0.03, 0.1, 1300 * S, 1.4, 0.5); }],
  shockGrab: [0.25, 0.35, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.5); hit(d, sr, r, 0.09, 1100 * S, PLASTIC, 0.01, 0.6, 0.5); }],
  shockCellIn: [0.25, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.08, 1500 * S, 1.6, 0.5); hit(d, sr, r, 0.08, 1300 * S, PLASTIC, 0.014, 0.9, 0.6); }],
  shockClick: [0.2, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 3300 * S, bar, 0.006, 1, 1); crackle(d, sr, r, 0.003, 0.04, 8, 4200, 0.6); put(d, D.envAHD(buzz(D.secs(0.12, sr), sr, r, 100, 60), sr, 0.004, 0.002, 0.02, 0.03), 0.3, 0, sr); }],
  dynamoCrank: [0.5, 0.55, (d, sr, r, S) => { const n = D.secs(0.4, sr); const w = D.sweptSine(n, sr, 120 * S, 520 * S, 0.3, 0.5); D.saturate(w, 3); D.envAHD(w, sr, 0, 0.05, 0.2, 0.08); put(d, w, 0.4, 0, sr); ratchet(d, sr, r, 0.02, 8, 0.04, 0.9, 2600 * S, 0.5, 1); }],
  capCharge: [0.7, 0.45, (d, sr, r) => { const n = D.secs(0.6, sr); const w = D.sweptSine(n, sr, 900, 6200, 0.5, 2); D.envAHD(w, sr, 0, 0.4, 0.05, 0.05); put(d, w, 0.5, 0, sr); crackle(d, sr, r, 0.35, 0.15, 10, 5200, 0.5); }],
  // ------------------------------------------------------------------ harpoon: steel spear on teak, rubber bands, reel
  spearGrab: [0.3, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.1, 0.4); hit(d, sr, r, 0.08, 1900 * S, bar, 0.06, 0.5, 0.9); }],
  spearSlide: [0.45, 0.55, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.3 * M, 1300 * S, 1.4, 0.8, 0.7); rub(d, sr, r, 0.02, 0.28 * M, 3300 * S, 3, 0.25, 0.9); }],
  spearSeat: [0.25, 0.9, (d, sr, r, S) => { hit(d, sr, r, 0, 2300 * S, bar, 0.015, 0.9, 0.95); thud(d, sr, r, 0, 260 * S, 0.02, 0.6); hit(d, sr, r, 0.006, 600 * S, sheet, 0.02, 0.4, 0.5); }],
  bandStretch: [0.55, 0.6, (d, sr, r, S, M) => { const n = D.secs(0.4 * M, sr); const s = D.sweptSine(n, sr, 85 * S, 140 * S, 0.35 * M, 0.35 * M); D.grain(s, sr, r, 0.9, 45); put(d, s, 0.7, 0, sr); rub(d, sr, r, 0, 0.35 * M, 650 * S, 1.2, 0.6, 0.95); }],
  bandLock: [0.3, 0.95, (d, sr, r, S) => { hit(d, sr, r, 0, 2700 * S, bar, 0.03, 0.9, 0.95); thud(d, sr, r, 0, 140 * S, 0.03, 0.8); put(d, twang(D.secs(0.25, sr), sr, r, 90 * S, 84 * S, 0.1, 0.06, 9), 0.4, 0, sr); }],
  reelWind: [0.45, 0.55, (d, sr, r, S) => ratchet(d, sr, r, 0, 10, 0.03, 1.02, 3700 * S, 0.8, 0.97)],
  // ------------------------------------------------------------------ paint: translucent hopper, pods, balls
  hopperOpen: [0.2, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 1500 * S, PLASTIC, 0.008, 0.6, 0.7); hit(d, sr, r, 0.04, 900 * S, PLASTIC, 0.015, 0.8, 0.5); }],
  hopperClose: [0.2, 0.8, (d, sr, r, S) => { hit(d, sr, r, 0, 800 * S, PLASTIC, 0.02, 1, 0.6); hit(d, sr, r, 0.004, 2400 * S, bar, 0.004, 0.35); }],
  podGrab: [0.3, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.1, 0.5); rattle(d, sr, r, 0.03, 0.15, 10, 1900 * S, 0.6, PLASTIC); }],
  paintPour: [0.35, 0.6, (d, sr, r, S) => { for (let i = 0; i < 14; i++) hit(d, sr, r, Math.pow(r.next(), 0.9) * 0.22, r.range(1500, 2600) * S, PLASTIC, 0.006, r.range(0.3, 1), 0.6); }],
  hopperShake: [0.35, 0.55, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.2, 16, 2100 * S, 0.8, PLASTIC); cloth(d, sr, r, 0, 0.2, 0.2); }],
  // ------------------------------------------------------------------ sawed-off: rusty top lever, hinge, hulls, hammers
  sawnLever: [0.2, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 2300 * S, bar, 0.012, 0.8); spring(d, sr, r, 0.004, 2100 * S, 1900 * S, 0.03, 0.2); rub(d, sr, r, 0.02, 0.04, 1500 * S, 2, 0.3, 0.9); }],
  sawnOpen: [0.4, 0.75, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.18 * M, 700 * S, 2.5, 0.6, 0.95); put(d, D.sweptSine(D.secs(0.2, sr), sr, 620 * S, 540 * S, 0.15, 0.08), 0.2, 0.01, sr); hit(d, sr, r, 0.17 * M, 1000 * S, plate, 0.035, 0.9); }],
  sawnClose: [0.3, 1, (d, sr, r, S, M) => { hit(d, sr, r, 0, 850 * S, plate, 0.05, 1, 0.95); thud(d, sr, r, 0, 190 * S, 0.05 * M, 0.8); hit(d, sr, r, 0.006, 2300 * S, bar, 0.015, 0.6); rattle(d, sr, r, 0.01, 0.06, 3, 2600 * S, 0.25, bar); }],
  sawnGrab: [0.3, 0.35, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.14, 0.6); for (let i = 0; i < 2; i++) hit(d, sr, r, 0.05 + r.next() * 0.08, 1000 * S, sheet, 0.008, 0.5, 0.6); brass(d, sr, r, 0.1, 2900 * S, 0.02, 0.25); }],
  sawnShellIn: [0.2, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.06, 1300 * S, 1.2, 0.5); hit(d, sr, r, 0.05, 950 * S, sheet, 0.012, 0.6, 0.6); hit(d, sr, r, 0.06, 2500 * S, bar, 0.01, 0.5); }],
  sawnHammer: [0.2, 0.75, (d, sr, r, S) => { hit(d, sr, r, 0, 2500 * S, bar, 0.01, 0.7); hit(d, sr, r, 0.03, 3300 * S, bar, 0.008, 0.6); rub(d, sr, r, 0, 0.03, 2000 * S, 2, 0.25, 0.9); }],
  // ------------------------------------------------------------------ scrap revolver: welded gate, loose cylinder
  scrapGateOpen: [0.2, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 1800 * S, 3, 0.4, 0.95); hit(d, sr, r, 0.05, 2000 * S, plate, 0.015, 0.6); }],
  scrapGateClose: [0.2, 0.8, (d, sr, r, S) => { hit(d, sr, r, 0, 1700 * S, plate, 0.02, 0.9); rattle(d, sr, r, 0.005, 0.03, 2, 2600 * S, 0.25); }],
  scrapEject: [0.25, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.06, 1500 * S, 2.5, 0.5, 0.9); hit(d, sr, r, 0.05, 1900 * S, tube, 0.02, 0.6); }],
  scrapRound: [0.18, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.04, 2200 * S, 2, 0.4, 0.9); brass(d, sr, r, 0.035, 3100, 0.02, 0.5); hit(d, sr, r, 0.04, 1500 * S, sheet, 0.01, 0.3); }],
  scrapIndex: [0.15, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.03, 2600 * S, 3, 0.3, 1); hit(d, sr, r, 0.028, 2900 * S, bar, 0.008, 0.6); }],
  scrapCock: [0.2, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.05, 2300 * S, 3, 0.35, 1); hit(d, sr, r, 0.045, 2500 * S, bar, 0.012, 0.6); hit(d, sr, r, 0.07, 1700 * S, plate, 0.012, 0.35); }],
  scrapSpin: [0.7, 0.35, (d, sr, r, S) => { let t = 0; for (let i = 0; i < 11; i++) { hit(d, sr, r, t, 2900 * S * r.jit(0.08), bar, 0.006, (1 - i / 13) * r.range(0.6, 1)); t += 0.04 * (1 + i * 0.08) * r.jit(0.15); } rub(d, sr, r, 0, 0.4, 1800 * S, 2, 0.15); }],
  // ------------------------------------------------------------------ equip signatures (layered on the draw)
  junkEquip: [0.4, 0.4, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.18, 8, 2400 * S, 0.7, sheet); hit(d, sr, r, 0.05, 650 * S, plate, 0.08, 0.4, 0.6); }],
  slingEquip: [0.35, 0.4, (d, sr, r, S) => { put(d, twang(D.secs(0.25, sr), sr, r, 150 * S, 140 * S, 0.1, 0.05, 17), 0.6, 0, sr); hit(d, sr, r, 0.02, 2300 * S, bar, 0.02, 0.3); }],
  nailerEquip: [0.3, 0.5, (d, sr, r, S) => { hit(d, sr, r, 0, 2600 * S, bar, 0.008, 0.6); hiss(d, sr, r, 0.03, 0.08, 4800, 3800, 0.5); }],
  coconutEquip: [0.4, 0.45, (d, sr, r, S) => { hit(d, sr, r, 0, 340 * S, NUT, 0.03, 0.8, 0.5); hit(d, sr, r, 0.002, 410 * S, BELL, 0.1, 0.3, 0.6); spring(d, sr, r, 0.03, 300 * S, 280 * S, 0.1, 0.2); }],
  pipeEquip: [0.4, 0.4, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.25, 8, 2600 * S, 0.7, bar); hit(d, sr, r, 0.08, 520 * S, tube, 0.12, 0.3, 0.6); }],
  rocketEquip: [0.35, 0.35, (d, sr, r, S) => { for (let i = 0; i < 4; i++) hit(d, sr, r, r.next() * 0.15, 900 * S, sheet, 0.008, 0.6, 0.5); hit(d, sr, r, 0.1, 3600, bar, 0.02, 0.25, 0.95); }],
  dartEquip: [0.3, 0.4, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.1, 6, 4600 * S, 0.6, bar); hiss(d, sr, r, 0.05, 0.06, 5000, 4200, 0.3); }],
  shockEquip: [0.4, 0.45, (d, sr, r) => { put(d, D.envAHD(buzz(D.secs(0.3, sr), sr, r, 100, 30), sr, 0.01, 0.03, 0.08, 0.06), 0.4, 0, sr); crackle(d, sr, r, 0.02, 0.12, 8, 4800, 0.6); }],
  harpoonEquip: [0.45, 0.4, (d, sr, r, S) => { rub(d, sr, r, 0, 0.2, 700 * S, 1.2, 0.5, 0.95); ratchet(d, sr, r, 0.1, 3, 0.03, 1, 3700 * S, 0.4); }],
  paintEquip: [0.35, 0.4, (d, sr, r, S) => rattle(d, sr, r, 0, 0.16, 12, 2000 * S, 0.8, PLASTIC)],
  sawnEquip: [0.3, 0.45, (d, sr, r, S) => { hit(d, sr, r, 0, 900 * S, plate, 0.03, 0.6); rattle(d, sr, r, 0.01, 0.06, 3, 2500 * S, 0.4, bar); }],
  scrapRevEquip: [0.3, 0.4, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.08, 5, 2700 * S, 0.6, sheet); hit(d, sr, r, 0.05, 1150 * S, plate, 0.04, 0.3); }],
  // ------------------------------------------------------------------ dry fire: each mechanism failing its own way
  junkDry: [0.3, 0.55, (d, sr, r) => { hit(d, sr, r, 0, 2100, bar, 0.012, 0.8); hiss(d, sr, r, 0.003, 0.08, 1400, 900, 0.5); rattle(d, sr, r, 0.01, 0.05, 2, 2400, 0.3); }],
  slingDry: [0.3, 0.6, (d, sr, r) => { put(d, twang(D.secs(0.2, sr), sr, r, 180, 150, 0.04, 0.04, 25), 0.7, 0, sr); thud(d, sr, r, 0.012, 220, 0.01, 0.6); }],
  nailerDry: [0.25, 0.6, (d, sr, r) => { thud(d, sr, r, 0, 320, 0.01, 0.6); hit(d, sr, r, 0, 1250, plate, 0.012, 0.6); hiss(d, sr, r, 0.005, 0.05, 5000, 4000, 0.4); }],
  coconutDry: [0.2, 0.6, (d, sr, r) => { hit(d, sr, r, 0, 2700, bar, 0.01, 0.8); spring(d, sr, r, 0.002, 300, 290, 0.05, 0.2); }],
  pipeDry: [0.3, 0.75, (d, sr, r) => { hit(d, sr, r, 0, 1700, plate, 0.025, 1, 0.95); hit(d, sr, r, 0.002, 520, tube, 0.1, 0.3, 0.7); }],
  zippoDry: [0.25, 0.6, (d, sr, r) => { rub(d, sr, r, 0, 0.04, 4200, 2.5, 0.8, 1); crackle(d, sr, r, 0.02, 0.03, 4, 5000, 0.4); }],
  dartDry: [0.2, 0.5, (d, sr, r) => { hit(d, sr, r, 0, 4600, bar, 0.004, 0.8, 1); hiss(d, sr, r, 0.002, 0.03, 2400, 2000, 0.4); }],
  shockDry: [0.3, 0.5, (d, sr, r) => { hit(d, sr, r, 0, 3100, bar, 0.006, 0.7, 1); put(d, D.envAHD(buzz(D.secs(0.15, sr), sr, r, 100, 80), sr, 0.005, 0.002, 0.02, 0.02), 0.35, 0, sr); crackle(d, sr, r, 0.005, 0.03, 3, 4500, 0.4); }],
  harpoonDry: [0.2, 0.55, (d, sr, r) => { hit(d, sr, r, 0, 2900, bar, 0.008, 0.8); rub(d, sr, r, 0.005, 0.03, 900, 1.5, 0.3); }],
  paintDry: [0.25, 0.6, (d, sr, r) => { hit(d, sr, r, 0, 1450, plate, 0.012, 0.8); hiss(d, sr, r, 0.002, 0.04, 1300, 1100, 0.5); }],
  sawnDry: [0.2, 0.65, (d, sr, r) => { hit(d, sr, r, 0, 2300, bar, 0.012, 0.9); thud(d, sr, r, 0, 400, 0.02, 0.3); }],
  scrapRevDry: [0.2, 0.6, (d, sr, r) => { rub(d, sr, r, 0, 0.03, 2500, 3, 0.3, 1); hit(d, sr, r, 0.03, 2300, bar, 0.01, 0.8); rattle(d, sr, r, 0.034, 0.02, 2, 2700, 0.2); }],
  // ------------------------------------------------------------------ projectile impacts (surface variant)
  impJunk: [0.45, 0.7, (d, sr, r, _S, _M, s) => { for (let i = 0; i < 6; i++) hit(d, sr, r, r.next() * 0.06, r.range(1300, 4200), r.next() < 0.5 ? sheet : bar, 0.015, r.range(0.4, 1), 0.9); if (s === 'metal') hit(d, sr, r, 0, 650, plate, 0.08, 0.5); }],
  impStone: [0.35, 0.75, (d, sr, r, _S, _M, s) => { hit(d, sr, r, 0, 2600 * r.jit(0.1), NUT, 0.006, 1, 1); landing(d, sr, r, s, 1100, 0.7); hit(d, sr, r, 0.07 * r.jit(0.3), 3000, NUT, 0.004, 0.3, 1); }],
  impNail: [0.25, 0.65, (d, sr, r, _S, _M, s) => { hit(d, sr, r, 0, s === 'dirt' ? 900 : 3600 * r.jit(0.08), bar, s === 'metal' ? 0.05 : 0.02, 1, 1); if (s !== 'dirt') spring(d, sr, r, 0.002, 2400, 2300, 0.06, 0.2); }],
  impCoconut: [0.45, 0.95, (d, sr, r, _S, _M, s) => { thud(d, sr, r, 0, 120, 0.04, 1); hit(d, sr, r, 0, 300 * r.jit(0.08), NUT, 0.03, 0.9, 0.5); rub(d, sr, r, 0.005, 0.05, 2000, 1, 0.3); if (s === 'metal') hit(d, sr, r, 0, 600, plate, 0.08, 0.5); }],
  impHarpoon: [0.6, 0.9, (d, sr, r, _S, _M, s) => { thud(d, sr, r, 0, s === 'dirt' ? 110 : 160, 0.03, 0.9); hit(d, sr, r, 0, 1900 * r.jit(0.05), bar, 0.18, 0.7, 0.9); put(d, D.sweptSine(D.secs(0.4, sr), sr, 140, 120, 0.2, 0.12), 0.3, 0.01, sr); }],
  impPaint: [0.3, 0.6, (d, sr, r) => { put(d, D.bq(D.envAD(D.pink(D.secs(0.08, sr), r), sr, 0, 0.0005, 0.012), 'bp', 900, 0.8, sr), 1, 0, sr); hit(d, sr, r, 0, 1600, PLASTIC, 0.004, 0.5, 0.5); put(d, D.bq(D.envAHD(D.white(D.secs(0.15, sr), r), sr, 0.006, 0.004, 0.02, 0.04), 'bp', 3000, 1, sr), 0.25, 0, sr); }],
  impDart: [0.2, 0.55, (d, sr, r, _S, _M, s) => { hit(d, sr, r, 0, s === 'dirt' ? 800 : 4100, bar, 0.01, 1, 1); if (s !== 'dirt') put(d, D.sweptSine(D.secs(0.1, sr), sr, 520, 480, 0.05, 0.03), 0.3, 0, sr); }],
  impZap: [0.4, 0.7, (d, sr, r) => { crackle(d, sr, r, 0, 0.12, 22, 3600, 1); put(d, D.envAHD(buzz(D.secs(0.2, sr), sr, r, 100, 50), sr, 0, 0.002, 0.05, 0.04), 0.4, 0, sr); }],
  paintCloud: [0.7, 0.5, (d, sr, r) => { put(d, D.bq(D.envAHD(D.pink(D.secs(0.6, sr), r), sr, 0, 0.02, 0.08, 0.2), 'bp', 1200, 0.6, sr), 0.8, 0, sr); thud(d, sr, r, 0, 140, 0.04, 0.5); }],
};

/** what each scrap weapon's rounds sound like where they land (baked when the gun is equipped) */
export const SCRAP_IMPACTS: Record<string, string[]> = {
  junk: ['impJunk'], sling: ['impStone'], nailer: ['impNail'], coconut: ['impCoconut'], harpoon: ['impHarpoon'],
  paint: ['impPaint', 'paintCloud'], dartgun: ['impDart'], shock: ['impZap'], bottlerocket: [],
};

/** first person: which surface-dependent events need baking per surface */
export const SCRAP_FLOOR = new Set(['pipeCase', 'impJunk', 'impStone', 'impNail', 'impCoconut', 'impHarpoon', 'impDart']);
