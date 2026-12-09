/**
 * Sound of the experimental line: eight machines, each synthesised from what physically makes its noise, so
 * every one of them is recognisable with the eyes shut.
 *
 *   acid        — hydraulic: a needle valve snapping, a wet gurgling spurt through the fan nozzle, bubbles,
 *                 the corrosive fizz drifting back; held: the nozzle's hiss over a bubbling, throbbing tank
 *   nailgun     — pneumatic sequence: valve crack, driver slam, the nail's steel ring, the rotor indexing;
 *                 held: the air motor whirring up with the drivers passing
 *   incinerator — ignition and combustion: a deep turbulent whoomph, the regulator kicking, embers crackling;
 *                 held: a roaring, flickering flame whose pressure wanders; idle: the pilot's soft hiss
 *   railgun     — electromagnetic: a capacitor charge whine climbing as the trigger is held, then six coils
 *                 clacking in sequence, a deep sub thump, the rails ringing, the field collapsing with a buzz
 *   gaslauncher — pneumatic launch: a big hollow "thoonk" out of the wide barrel, the canister tumbling off, air
 *                 venting; where it lands, the canister clanks and its valve blows a long pressurised hiss
 *   ricochet    — elastic: the flywheels squeal as they bite the sphere, a tight smack and a steel ping; its
 *                 bounces are springy metallic "boings"; its burst a sharp electric crack and shrapnel
 *   sonic       — a deep pressure pulse (two cycles of ~50 Hz) through a flaring horn, air shoved out and
 *                 rushing back, the diaphragm fluttering to rest
 *   sawlauncher — an electric motor revving under the clutch, the kicker clanking, the toothed blade whirring
 *                 away; held: the motor screaming up; its impacts: steel cutting steel, teeth chewing flesh
 *
 * Plus every handling event of their reloads (their own cue names, see foleyMap LAB_CUES), their equip and dry
 * fire, their impacts and the continuous loops the game holds while a trigger is down (Audio.labHold).
 */
import * as D from './dsp';
import type { ShotProfile } from './weaponProfiles';
import { type Buf, type Rendered, DIST_SR, DIST_TARGET, TP_TARGET, cloth, hit, level, rattle, rub, spring, thud } from './prims';
import { BELL, PLASTIC, type Recipe, type ShotRecipe, buzz, core, crackle, finishShot, grabOf, hiss, nb, put, ratchet, whistle } from './scrapSynth';

const { plate, bar, sheet, tube } = D.RATIOS;
/** a solid steel sphere: few, widely spaced, long modes */
const BALL = [1, 1.47, 2.31, 2.93];
/** a thin toothed saw blade: a dense cluster of plate modes */
const BLADE = [1, 1.18, 1.53, 1.87, 2.24, 2.71, 3.3];
/** a blow-moulded HDPE tank: dull, damped */
const HDPE = [1, 1.29, 1.77, 2.3];

export const LAB_IDS = ['acid', 'nailgun', 'incinerator', 'railgun', 'gaslauncher', 'ricochet', 'sonic', 'sawlauncher'] as const;

// ----------------------------------------------------------------------------------------------- building blocks
/** liquid bubbles: each a short sine whose pitch rises as the bubble collapses (Minnaert resonance) */
function bubbles(d: Buf, sr: number, r: D.Rng, t0: number, span: number, count: number, f: number, amp: number) {
  const n = D.secs(0.05, sr);
  for (let i = 0; i < count; i++) {
    const t = t0 + r.next() * span, ff = f * r.range(0.6, 1.8);
    put(d, D.sweptSine(n, sr, ff, ff * r.range(1.5, 2.4), r.range(0.008, 0.02), r.range(0.006, 0.02), r.next() * 6), amp * r.range(0.25, 1), t, sr);
  }
}
/** turbulent combustion: low brown noise with a pink upper band, its level flickering at random around `flick` Hz */
function roar(n: number, sr: number, r: D.Rng, f: number, flick: number, depth = 0.6): Buf {
  const x = D.bq(D.bq(D.brown(n, r), 'lp', f, 0.7, sr), 'hp', 45, 0.7, sr);
  const up = D.bq(D.pink(n, r), 'bp', f * 2.6, 0.6, sr);
  D.mixInto(x, up, 0.45 * (D.peak(x) || 1) / (D.peak(up) || 1));
  let g = 1, tgt = 1, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { tgt = 1 - depth + depth * r.next() * 1.6; left = D.secs(r.range(0.4, 1.6) / flick, sr); }
    g += (tgt - g) * 0.004;
    x[i] *= g;
  }
  return x;
}
/** a harmonic motor / coil tone gliding f0 → f1 (no decay; envelope it), `parts` the harmonic levels */
function hum(n: number, sr: number, r: D.Rng, f0: number, f1: number, glide: number, parts: number[]): Buf {
  const x = new Float32Array(n);
  parts.forEach((a, k) => { if (a > 0) D.mixInto(x, D.sweptSine(n, sr, f0 * (k + 1), f1 * (k + 1), glide, 1e4, r.next() * 6), a); });
  return x;
}
/** amplitude-modulate `x` at `f` Hz with depth `m` (blade teeth, rotor drivers passing, a belt slapping) */
function am(x: Buf, sr: number, f: number, m: number, phase = 0): Buf {
  for (let i = 0; i < x.length; i++) x[i] *= 1 - m + m * (0.5 + 0.5 * Math.sin(phase + (2 * Math.PI * f * i) / sr));
  return x;
}
/** apply an attack / hold / decay envelope in place and return it */
const env = (x: Buf, sr: number, at: number, a: number, hold: number, tau: number) => D.envAHD(x, sr, at, a, hold, tau);
/** a falling whine: the field of a coil collapsing, a flywheel coasting, a blade flying off */
function whine(n: number, sr: number, r: D.Rng, f0: number, f1: number, glide: number, tau: number): Buf {
  const x = D.sweptSine(n, sr, f0, f1, glide, tau, r.next() * 6);
  D.mixInto(x, D.sweptSine(n, sr, f0 * 1.5, f1 * 1.5, glide, tau * 0.7, r.next() * 6), 0.3);
  return x;
}
/** a toothed blade spinning through the air: a whirr whose teeth chop it, gliding down as it leaves */
function bladeWhirr(n: number, sr: number, r: D.Rng, f0: number, f1: number, at: number, tau: number, teeth: number): Buf {
  const w = D.bqSweep(env(D.white(n, r), sr, at, 0.004, 0.04, tau), 'bp', f0, f1, 3, sr, D.secs(tau * 2.5, sr));
  am(w, sr, teeth, 0.8);
  D.mixInto(w, env(D.sweptSine(n, sr, f0 * 0.5, f1 * 0.5, tau * 2, 1e4, r.next() * 6), sr, at, 0.004, 0.04, tau), 0.25 * (D.peak(w) || 1));
  return w;
}
/** pressurised gas leaving a valve: a pop and a long hiss with a whistling edge */
function blowoff(d: Buf, sr: number, r: D.Rng, at: number, dur: number, f: number, amp: number) {
  put(d, nb(d.length, sr, r, { at, a: 0.0004, tau: 0.008, type: 'bp', f: f * 0.5, q: 0.8 }), amp, 0, sr);
  put(d, env(D.bqSweep(D.white(d.length, r), 'bp', f, f * 0.7, 1.6, sr, D.secs(dur, sr)), sr, at, 0.006, dur * 0.6, dur * 0.35), amp * 0.9, 0, sr);
  put(d, env(D.sweptSine(d.length, sr, f * 1.3, f * 1.1, dur, 1e4, r.next() * 6), sr, at + 0.01, 0.02, dur * 0.4, dur * 0.3), amp * 0.12, 0, sr);
}

// ----------------------------------------------------------------------------------------------- reports
const SHOT: Record<string, ShotRecipe> = {
  acid(fp, r, sr) {
    const o = core(0.4, sr), n = o.C.length;
    // the needle valve snapping open: a hydraulic solenoid tick and the pressure kick down the hose
    hit(o.C, sr, r, 0, 2400 * r.jit(0.05), plate, 0.006, 0.3, 0.9);
    thud(o.C, sr, r, 0.002, 140 * r.jit(0.06), 0.02, 0.55);
    // a slug of sludge forced through the fan nozzle: a wet, gurgling spurt with a spitting edge
    put(o.C, nb(n, sr, r, { a: 0.002, hold: 0.03, tau: 0.05, type: 'bp', f: 1300 * r.jit(0.08), q: 0.8, src: 'pink', grain: 0.75 }), 1, 0, sr);
    put(o.C, D.bqSweep(nb(n, sr, r, { a: 0.001, hold: 0.02, tau: 0.04 }), 'bp', 3400, 1700, 1.3, sr, D.secs(0.07, sr)), 0.45, 0, sr);
    bubbles(o.W, sr, r, 0.008, 0.12, 9, 650, 0.35);
    // the corrosive fizz drifting back
    put(o.W, nb(n, sr, r, { at: 0.03, a: 0.01, hold: 0.04, tau: 0.09, type: 'hp', f: 5200 }), 0.2, 0, sr);
    if (fp) put(o.C, env(D.sweptSine(n, sr, 230, 190, 0.05, 1e4), sr, 0, 0.004, 0.01, 0.03), 0.22, 0, sr); // the hose throbbing
    return o;
  },
  nailgun(fp, r, sr) {
    const o = core(0.32, sr), n = o.C.length;
    // the valve dumping into the driver: a hard pneumatic crack
    put(o.C, nb(n, sr, r, { a: 0.0002, tau: 0.003, type: 'bp', f: 2600 * r.jit(0.06), q: 0.9 }), 1, 0, sr);
    put(o.C, D.bq(D.friedlander(n, sr, 0.0005, 1.6), 'hp', 600, 0.7, sr), 0.6, 0, sr);
    // the driver blade slamming down, the nail leaving with a steel ring
    hit(o.C, sr, r, 0.003, 1650 * r.jit(0.04), plate, 0.018, 0.9, 0.95);
    hit(o.C, sr, r, 0.004, 4700 * r.jit(0.04), bar, 0.014, 0.55, 1);
    thud(o.C, sr, r, 0.003, 190, 0.012, 0.55);
    // the rotor indexing to the next driver: a pawl tick and the hub's whirr
    hit(o.C, sr, r, 0.034, 3300 * r.jit(0.05), bar, 0.005, 0.3, 0.95);
    put(o.W, env(hum(n, sr, r, 310 * r.jit(0.03), 290, 0.1, [1, 0.6, 0.4, 0.3]), sr, 0.005, 0.01, 0.03, 0.06), 0.16, 0, sr);
    // exhaust out of the finned motor
    put(o.W, nb(n, sr, r, { at: 0.008, a: 0.002, hold: 0.01, tau: 0.035, type: 'bp', f: 6200, q: 0.8 }), 0.35, 0, sr);
    if (fp) rattle(o.W, sr, r, 0.01, 0.04, 3, 3800, 0.12, bar); // the collated coil shaking in its drum
    return o;
  },
  incinerator(fp, r, sr) {
    const o = core(0.5, sr), n = o.C.length;
    // a gust of burning fuel: a deep, turbulent whoomph
    put(o.C, env(roar(n, sr, r, 340 * r.jit(0.1), 26), sr, 0, 0.012, 0.05, 0.12), 1.3, 0, sr);
    put(o.C, nb(n, sr, r, { a: 0.006, hold: 0.03, tau: 0.09, type: 'bp', f: 950, q: 0.6, src: 'pink', grain: 0.7 }), 0.55, 0, sr);
    thud(o.C, sr, r, 0, 80 * r.jit(0.06), 0.05, 0.6);
    // the regulator kicking and the gelled fuel rushing through the nozzle
    put(o.C, nb(n, sr, r, { a: 0.002, hold: 0.035, tau: 0.05, type: 'bp', f: 2500 * r.jit(0.08), q: 1.3 }), 0.28, 0, sr);
    // the cloud of flame rolling out, embers crackling
    put(o.W, env(roar(n, sr, r, 600, 18, 0.7), sr, 0.02, 0.03, 0.06, 0.14), 0.7, 0, sr);
    crackle(o.W, sr, r, 0.02, 0.38, 20, 3000, 0.25);
    if (fp) hiss(o.W, sr, r, 0.06, 0.2, 3400, 2800, 0.08); // the pilot flame, back to its hiss
    return o;
  },
  railgun(fp, r, sr) {
    const o = core(1.3, sr), n = o.C.length;
    // the six coils firing in sequence: a rising ladder of magnetic clacks in under 6 ms
    for (let k = 0; k < 6; k++) hit(o.C, sr, r, k * 0.0011, (900 + k * 260) * r.jit(0.03), plate, 0.012, 0.45 + k * 0.08, 0.95);
    // the capacitor bank dumping: a deep electromagnetic thump that drops into the sub
    put(o.C, D.sweptSine(n, sr, 125 * r.jit(0.04), 36, 0.12, 0.15, r.next() * 6), 1.6, 0.004, sr);
    put(o.C, D.bq(D.friedlander(n, sr, 0.0011 * r.jit(0.1), 1.5), 'lp', 2500, 0.7, sr), 1.1, 0.006, sr);
    // the slug's crack as it leaves; the copper rails ringing like struck bars
    put(o.C, D.bq(D.nWave(n, sr, 0.0004, 0.008), 'hp', 1500, 0.7, sr), 0.5, 0, sr);
    hit(o.W, sr, r, 0.006, 1900 * r.jit(0.03), bar, 0.22, 0.32, 0.95);
    hit(o.W, sr, r, 0.006, 2460 * r.jit(0.03), tube, 0.16, 0.2, 0.9);
    // the field collapsing: a falling EM whine and a buzz that dies with the caps; ionised air spitting
    put(o.W, whine(n, sr, r, 5200, 1400, 0.35, 0.22), 0.16, 0.006, sr);
    put(o.C, D.bq(env(buzz(n, sr, r, 60 * r.jit(0.02), 25), sr, 0.008, 0.003, 0.08, 0.15), 'hp', 90, 0.7, sr), 0.38, 0, sr);
    crackle(o.W, sr, r, 0.01, 0.3, 26, 5200, 0.2);
    // a long rolling tail
    put(o.W, nb(n, sr, r, { at: 0.01, a: 0.01, hold: 0.04, tau: 0.25, type: 'lp', f: 420, src: 'brown' }), 0.55, 0, sr);
    D.reflections(o.W, D.lp1(o.C.slice(), 1200, sr), sr, [[0.11, 0.22, 1200], [0.24, 0.14, 800], [0.4, 0.08, 500]]);
    if (fp) hit(o.C, sr, r, 0.12, 2600, bar, 0.006, 0.18); // the breaker relay dropping out
    return o;
  },
  gaslauncher(fp, r, sr) {
    const o = core(0.75, sr), n = o.C.length;
    hit(o.C, sr, r, 0, 2900, bar, 0.006, 0.28, 1); // the sear
    // the air sphere dumping behind the canister: a big hollow THOONK out of the wide barrel
    put(o.C, D.sweptSine(n, sr, 215 * r.jit(0.04), 105, 0.03, 0.05, r.next() * 6), 1.3, 0.002, sr);
    put(o.C, nb(n, sr, r, { at: 0.002, a: 0.001, tau: 0.03, type: 'bp', f: 520 * r.jit(0.05), q: 0.8, src: 'pink' }), 1.2, 0, sr);
    hit(o.C, sr, r, 0.002, 390 * r.jit(0.03), tube, 0.09, 0.45, 0.7);
    thud(o.C, sr, r, 0.002, 120, 0.04, 0.8);
    // the canister scraping out of the bore, then tumbling away
    rub(o.C, sr, r, 0.002, 0.03, 1800, 1.5, 0.3);
    put(o.W, D.bqSweep(nb(n, sr, r, { at: 0.03, a: 0.02, hold: 0.06, tau: 0.12, src: 'pink' }), 'bp', 1100, 500, 1.4, sr, D.secs(0.25, sr)), 0.35, 0, sr);
    am(o.W, sr, 11, 0.5);
    // what is left of the air venting from the brake
    hiss(o.W, sr, r, 0.01, 0.18, 4200, 2600, 0.35);
    if (fp) hit(o.C, sr, r, 0.09, 1500, plate, 0.02, 0.22, 0.9); // the drum's pawl lifting
    return o;
  },
  ricochet(_fp, r, sr) {
    const o = core(0.6, sr), n = o.C.length;
    // the flywheels biting the sphere: a rising rubbery squeal
    put(o.C, D.bq(env(D.sweptSine(n, sr, 700 * r.jit(0.04), 2100, 0.022, 1e4, r.next() * 6), sr, 0, 0.002, 0.008, 0.008), 'hp', 300, 0.7, sr), 0.55, 0, sr);
    rub(o.C, sr, r, 0, 0.02, 2300, 2, 0.3);
    // the launch: a tight elastic smack and the steel sphere pinging
    put(o.C, nb(n, sr, r, { at: 0.012, a: 0.0002, tau: 0.004, type: 'bp', f: 1700, q: 0.9 }), 1, 0, sr);
    thud(o.C, sr, r, 0.012, 210, 0.012, 0.6);
    hit(o.C, sr, r, 0.012, 3900 * r.jit(0.04), BALL, 0.07, 0.55, 1);
    // the accelerator ring's magnetic "zing", and the flywheels coasting back
    put(o.W, whistle(n, sr, r, 2600, 5400, 0.05, 30, 0.012, 0.02, 0.06), 0.18, 0, sr);
    put(o.W, whine(n, sr, r, 950, 620, 0.3, 0.18), 0.12, 0.02, sr);
    return o;
  },
  sonic(fp, r, sr) {
    const o = core(0.85, sr), n = o.C.length;
    hit(o.C, sr, r, 0, 3400, bar, 0.004, 0.2, 1); // the pulse relay
    // the pressure wave: two cycles of a ~50 Hz push, an ear-folding WHUMM
    const f = 50 * r.jit(0.04);
    put(o.C, env(D.sweptSine(n, sr, f * 1.3, f * 0.8, 0.05, 1e4, 0), sr, 0.003, 0.004, 0.03, 0.05), 2.2, 0, sr);
    // the horn's throat resonance and its mouth flaring it wide: a descending "wub"
    put(o.C, D.sweptSine(n, sr, 400 * r.jit(0.03), 160, 0.08, 0.06, r.next() * 6), 0.65, 0.003, sr);
    put(o.C, nb(n, sr, r, { at: 0.003, a: 0.004, tau: 0.05, type: 'bp', f: 240, q: 1.4, src: 'pink' }), 0.8, 0, sr);
    // air shoved out of the horn and rushing back in
    put(o.W, D.bqSweep(nb(n, sr, r, { at: 0.01, a: 0.02, hold: 0.03, tau: 0.12, src: 'pink' }), 'bp', 620, 240, 1, sr, D.secs(0.2, sr)), 0.4, 0, sr);
    // the horn ringing, the diaphragm fluttering back to rest
    hit(o.W, sr, r, 0.006, 1250, BELL, 0.12, 0.18, 0.7);
    put(o.C, am(env(D.sweptSine(n, sr, 140, 118, 0.12, 1e4), sr, 0.06, 0.01, 0.04, 0.06), sr, 31, 0.8), 0.22, 0, sr);
    if (fp) put(o.W, env(D.sweptSine(n, sr, 3600, 3550, 0.3, 1e4), sr, 0.03, 0.02, 0.05, 0.2), 0.035, 0, sr); // ears ringing
    return o;
  },
  sawlauncher(fp, r, sr) {
    const o = core(0.85, sr), n = o.C.length;
    // the motor peaking under load as the clutch bites: a revving, gritty harmonic whine
    put(o.C, D.saturate(env(hum(n, sr, r, 175 * r.jit(0.03), 265, 0.03, [1, 0.7, 0.5, 0.35, 0.25]), sr, 0, 0.005, 0.02, 0.04), 2), 0.5, 0, sr);
    // the kicker arm clanking forward
    hit(o.C, sr, r, 0.02, 1300 * r.jit(0.04), plate, 0.025, 0.9, 0.95);
    thud(o.C, sr, r, 0.02, 150, 0.025, 0.8);
    put(o.C, nb(n, sr, r, { at: 0.02, a: 0.0003, tau: 0.006, type: 'bp', f: 1900, q: 0.8 }), 0.75, 0, sr);
    // the spinning blade leaving: a toothed whirr dropping as it flies off, its steel ringing
    const w = bladeWhirr(n, sr, r, 2500 * r.jit(0.04), 1500, 0.022, 0.22, 170);
    put(o.W, w, 0.42, 0, sr); put(o.C, w, 0.18, 0, sr);
    hit(o.W, sr, r, 0.022, 2850 * r.jit(0.03), BLADE, 0.25, 0.2, 0.95);
    // the motor winding down off the clutch
    put(o.C, env(hum(n, sr, r, 260, 120, 0.4, [1, 0.6, 0.35]), sr, 0.05, 0.02, 0.05, 0.2), 0.2, 0, sr);
    if (fp) rattle(o.W, sr, r, 0.03, 0.05, 2, 3100, 0.1, BLADE); // the blades in the cartridge shifting up
    return o;
  },
};

/** the auto guns' own tail after the trigger lets go */
const TAIL: Record<string, (r: D.Rng, sr: number) => Buf> = {
  acid(r, sr) {
    const n = D.secs(0.8, sr), x = new Float32Array(n);
    hit(x, sr, r, 0, 2600, plate, 0.006, 0.5, 0.9); // the needle seating
    bubbles(x, sr, r, 0.01, 0.6, 16, 600, 0.6);       // the line draining back
    put(x, nb(n, sr, r, { a: 0.01, hold: 0.1, tau: 0.25, type: 'hp', f: 4800 }), 0.25, 0, sr);
    for (let i = 0; i < 4; i++) put(x, D.sweptSine(D.secs(0.03, sr), sr, 1400 * r.jit(0.2), 2600, 0.015, 0.008), 0.3, 0.15 + i * 0.12 * r.jit(0.3), sr); // drips off the nozzle
    return x;
  },
  nailgun(r, sr) {
    const n = D.secs(0.9, sr), x = new Float32Array(n);
    // the rotor spinning down, the drivers' pass slowing, the motor's exhaust sighing out
    put(x, am(env(hum(n, sr, r, 320, 90, 0.7, [1, 0.5, 0.35]), sr, 0, 0.005, 0.05, 0.3), sr, 36, 0.5), 0.6, 0, sr);
    put(x, nb(n, sr, r, { a: 0.005, hold: 0.05, tau: 0.2, type: 'bp', f: 5200, q: 0.7 }), 0.45, 0, sr);
    ratchet(x, sr, r, 0.05, 6, 0.05, 1.3, 3200, 0.35, 0.8);
    return x;
  },
  incinerator(r, sr) {
    const n = D.secs(1, sr), x = new Float32Array(n);
    // the flame collapsing back to the nozzle, fuel gurgling in the lance, the pilot left hissing
    put(x, env(roar(n, sr, r, 380, 14, 0.7), sr, 0, 0.005, 0.05, 0.22), 1, 0, sr);
    bubbles(x, sr, r, 0.05, 0.3, 6, 420, 0.25);
    crackle(x, sr, r, 0.02, 0.6, 18, 2800, 0.35);
    hiss(x, sr, r, 0.15, 0.6, 3200, 2900, 0.18);
    return x;
  },
};

/** an experimental-line report (null for any other weapon) */
export function labShot(id: string, P: ShotProfile, layer: string, r: D.Rng, sr0: number): Rendered | null {
  const R = SHOT[id];
  if (!R) return null;
  return finishShot(R, TAIL[id] ?? TAIL.nailgun, P, layer, r, sr0);
}

// ----------------------------------------------------------------------------------------------- the ricochet sphere's burst
/** The charged sphere bursting: an electric crack, a magnetic zap, steel fragments pinging off (null for other kinds). */
export function labBoom(kind: string, layer: string, r: D.Rng, sr0: number): Rendered | null {
  if (kind !== 'ricochet') return null;
  const far = layer === 'dist';
  const sr = far ? DIST_SR : sr0;
  const n = D.secs(1.1, sr);
  const x = new Float32Array(n);
  put(x, D.bq(D.friedlander(n, sr, 0.0007 * r.jit(0.1), 1.7), 'lp', far ? 900 : 6000, 0.7, sr), 1, 0, sr);
  put(x, D.sweptSine(n, sr, 150, 55, 0.05, 0.06, r.next() * 6), 0.7, 0, sr);
  put(x, nb(n, sr, r, { a: 0.0002, tau: 0.02, type: 'bp', f: 1500, q: 0.6 }), 0.8, 0, sr);
  if (!far) {
    // the field it carried snapping: a short buzzing zap
    put(x, D.bq(env(buzz(n, sr, r, 180, 70), sr, 0.002, 0.001, 0.03, 0.05), 'hp', 300, 0.7, sr), 0.35, 0, sr);
    crackle(x, sr, r, 0.003, 0.12, 30, 5200, 0.35);
    // its shell flying apart: bright fragments ringing off the surroundings
    for (let i = 0; i < 7; i++) hit(x, sr, r, 0.02 + Math.pow(r.next(), 1.4) * 0.35, r.range(2600, 6200), BALL, r.range(0.02, 0.05), r.range(0.08, 0.22), 0.95);
  }
  D.reflections(x, D.lp1(x.slice(), 1500, sr), sr, [[0.04, 0.25, 1500], [0.11, 0.15, 900], [0.23, 0.09, 600]]);
  D.dcBlock(x, 30, sr);
  level([x], sr, (far ? DIST_TARGET : TP_TARGET), 0.88);
  return { sr, ch: D.trimTail([x], sr) };
}

// ----------------------------------------------------------------------------------------------- loops
/**
 * Seamless loops for what keeps sounding while a trigger is held: render `len` + a crossfade, fold the overlap
 * back into the head so the end runs straight into the start.
 */
function loopify(x: Buf, sr: number, len: number, xf: number): Buf {
  const N = D.secs(len, sr), X = D.secs(xf, sr);
  const out = x.slice(0, N);
  for (let i = 0; i < X; i++) {
    const a = i / X;
    out[i] = x[i] * Math.sqrt(a) + x[N + i] * Math.sqrt(1 - a);
  }
  return out;
}
const LOOP: Record<string, { len: number; make: (n: number, sr: number, r: D.Rng) => Buf }> = {
  /** the incinerator held: a roaring, flickering flame, the nozzle's rushing jet under it */
  flame: {
    len: 2.2, make(n, sr, r) {
      const x = roar(n, sr, r, 420, 9, 0.55);
      put(x, D.bq(roar(n, sr, r, 1600, 20, 0.6), 'hp', 900, 0.7, sr), 0.35, 0, sr);
      put(x, D.grain(D.bq(D.white(n, r), 'bp', 2400, 1.1, sr), sr, r, 0.5, 90), 0.12, 0, sr);
      put(x, D.bq(D.brown(n, r), 'lp', 90, 0.7, sr), 0.5, 0, sr);
      crackle(x, sr, r, 0, 2.6, 70, 3200, 0.18);
      return x;
    },
  },
  /** the incinerator idle: the pilot flame's soft hiss with a slow lazy flutter */
  pilot: {
    len: 1.8, make(n, sr, r) {
      const x = D.grain(D.bq(D.white(n, r), 'bp', 3100, 1.4, sr), sr, r, 0.3, 40);
      put(x, roar(n, sr, r, 260, 4, 0.5), 0.6, 0, sr);
      return x;
    },
  },
  /** the acid sprayer held: the fan nozzle's spitting hiss, the tank throbbing and bubbling */
  acid: {
    len: 1.8, make(n, sr, r) {
      const x = D.grain(D.bq(D.pink(n, r), 'bp', 1600, 0.8, sr), sr, r, 0.75, 60);
      put(x, D.grain(D.bq(D.white(n, r), 'bp', 3800, 1.2, sr), sr, r, 0.6, 120), 0.45, 0, sr);
      put(x, am(D.bq(D.brown(n, r), 'lp', 240, 0.7, sr), sr, 10, 0.55), 0.5, 0, sr);
      bubbles(x, sr, r, 0, 2.1, 70, 700, 0.35);
      return x;
    },
  },
  /** the acid tank idle: slow bubbles rising through the sludge and a faint corrosive fizz */
  bubbling: {
    len: 2.4, make(n, sr, r) {
      const x = D.grain(D.bq(D.white(n, r), 'hp', 5500, 0.7, sr), sr, r, 0.7, 30);
      D.scale(x, 0.12 / (D.peak(x) || 1));
      bubbles(x, sr, r, 0, 2.7, 22, 520, 0.6);
      return x;
    },
  },
  /** the nail gun's air motor: a whirring hub, four drivers passing per turn, the exhaust's rush */
  rotor: {
    len: 1.0, make(n, sr, r) {
      const x = am(hum(n, sr, r, 150, 150, 1, [1, 0.3, 0.7, 0.2, 0.4, 0.15]), sr, 40, 0.45);
      put(x, am(D.bq(D.white(n, r), 'bp', 4600, 0.9, sr), sr, 40, 0.7, 1), 0.5, 0, sr);
      put(x, D.sweptSine(n, sr, 2400, 2400, 1, 1e4), 0.06, 0, sr);
      return x;
    },
  },
  /** the coils charging: a rising capacitor whine over the transformer's buzz (pitched by the charge) */
  charge: {
    len: 1.0, make(n, sr, r) {
      const x = hum(n, sr, r, 440, 440, 1, [1, 0.45, 0.25, 0.12]);
      put(x, D.bq(buzz(n, sr, r, 100, 30), 'hp', 150, 0.7, sr), 0.45, 0, sr);
      put(x, D.sweptSine(n, sr, 3520, 3520, 1, 1e4), 0.12, 0, sr);
      crackle(x, sr, r, 0, 1.2, 14, 5600, 0.12);
      return x;
    },
  },
  /** the saw launcher's motor: a brushed motor's gritty harmonics, the belt slapping, the loaded blade whirring */
  saw: {
    len: 1.2, make(n, sr, r) {
      const x = D.saturate(hum(n, sr, r, 95, 95, 1, [1, 0.8, 0.6, 0.5, 0.35, 0.3, 0.2]), 1.8);
      am(x, sr, 7, 0.2);
      put(x, am(D.bq(D.white(n, r), 'bp', 2200, 2, sr), sr, 160, 0.7), 0.35, 0, sr);
      put(x, D.grain(D.bq(D.white(n, r), 'hp', 6000, 0.7, sr), sr, r, 0.8, 300), 0.12, 0, sr); // the brushes sparking
      return x;
    },
  },
};
export const LOOP_NAMES = Object.keys(LOOP);

/** A loop buffer (mono, normalised to a common peak; the game sets its level). */
export function labLoop(name: string, sr: number): Rendered {
  const L = LOOP[name] ?? LOOP.rotor;
  const xf = Math.min(0.25, L.len * 0.2);
  const n = D.secs(L.len, sr) + D.secs(xf, sr);
  const x = L.make(n, sr, new D.Rng(D.hashSeed('loop/' + name)));
  D.dcBlock(x, 30, sr);
  const out = loopify(x, sr, L.len, xf);
  D.scale(out, 0.5 / (D.peak(out) || 1));
  return { sr, ch: [out] };
}

// ----------------------------------------------------------------------------------------------- handling foley
/** liquid shifting in a part-full tank */
function slosh(d: Buf, sr: number, r: D.Rng, at: number, dur: number, f: number, amp: number) {
  put(d, env(D.grain(D.bq(D.pink(D.secs(dur + 0.1, sr), r), 'bp', f, 0.9, sr), sr, r, 0.8, 25), sr, 0, dur * 0.25, dur * 0.3, dur * 0.3), amp, at, sr);
  bubbles(d, sr, r, at + dur * 0.2, dur * 0.7, 5, f * 0.6, amp * 0.5);
}
/** a detented knob / dial turning: evenly spaced clicks */
function detents(d: Buf, sr: number, r: D.Rng, at: number, count: number, gap: number, f: number, amp: number) {
  for (let i = 0; i < count; i++) hit(d, sr, r, at + i * gap * r.jit(0.1), f * r.jit(0.04), bar, 0.004, amp * r.range(0.7, 1), 0.95);
}

/** event → [length s, peak level, recipe] (merged into the main FOLEY table) */
export const LAB_FOLEY: Record<string, [number, number, Recipe]> = {
  // ------------------------------------------------------------------ acid: HDPE tank, latch, hand pump
  acidEquip: [0.5, 0.5, (d, sr, r, S) => { slosh(d, sr, r, 0, 0.35, 700 * S, 0.7); rub(d, sr, r, 0.05, 0.15, 900 * S, 1, 0.3); hit(d, sr, r, 0.2, 1200 * S, HDPE, 0.02, 0.4, 0.5); }],
  acidDry: [0.35, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2400 * S, plate, 0.006, 0.6, 0.9); put(d, nb(d.length, sr, r, { at: 0.004, a: 0.002, tau: 0.03, type: 'bp', f: 1800 * S, q: 1 }), 0.5, 0, sr); bubbles(d, sr, r, 0.02, 0.12, 4, 900 * S, 0.35); }],
  acidLatch: [0.2, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 1900 * S, plate, 0.012, 1, 0.9); spring(d, sr, r, 0.002, 1800 * S, 1400 * S, 0.04, 0.25); }],
  acidTankOut: [0.5, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.15, 1100 * S, 1.2, 0.5); put(d, nb(d.length, sr, r, { at: 0.02, a: 0.001, tau: 0.01, type: 'bp', f: 700 * S, q: 1.4 }), 0.6, 0, sr); slosh(d, sr, r, 0.1, 0.3, 650 * S, 0.7); }],
  acidGrab: [0.45, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.14, 0.5); hit(d, sr, r, 0.12, 900 * S, HDPE, 0.02, 0.5, 0.5); slosh(d, sr, r, 0.12, 0.25, 600 * S, 0.6); }],
  acidTankIn: [0.45, 0.8, (d, sr, r, S) => { rub(d, sr, r, 0, 0.1, 1200 * S, 1.2, 0.4); hit(d, sr, r, 0.1, 760 * S, HDPE, 0.03, 1, 0.6); thud(d, sr, r, 0.1, 190 * S, 0.02, 0.7); put(d, D.sweptSine(D.secs(0.05, sr), sr, 380 * S, 240 * S, 0.03, 0.02), 0.25, 0.1, sr); slosh(d, sr, r, 0.12, 0.25, 700 * S, 0.5); }],
  acidPumpBack: [0.3, 0.55, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.12 * M, 1500 * S, 1.6, 0.4); hiss(d, sr, r, 0, 0.12 * M, 700 * S, 1300 * S, 0.45); hit(d, sr, r, 0.12 * M, 1700 * S, plate, 0.012, 0.4); }],
  acidPumpFwd: [0.35, 0.8, (d, sr, r, S, M) => { put(d, nb(d.length, sr, r, { a: 0.01, hold: 0.06 * M, tau: 0.04, type: 'bp', f: 900 * S, q: 0.9, src: 'pink', grain: 0.7 }), 0.6, 0, sr); thud(d, sr, r, 0.1 * M, 170 * S, 0.03, 0.8); hit(d, sr, r, 0.1 * M, 1300 * S, plate, 0.02, 0.5); bubbles(d, sr, r, 0.03, 0.12, 5, 800 * S, 0.3); }],
  acidPressure: [0.7, 0.5, (d, sr, r, S) => { hit(d, sr, r, 0, 3100 * S, bar, 0.006, 0.5); hiss(d, sr, r, 0.01, 0.35, 5200, 3600, 0.6); bubbles(d, sr, r, 0.05, 0.5, 14, 650 * S, 0.5); }],
  impAcid: [0.7, 0.6, (d, sr, r) => {
    // a wet splat, then the coat going to work: fizzing and popping
    put(d, D.bq(env(D.pink(D.secs(0.1, sr), r), sr, 0, 0.0005, 0, 0.015), 'bp', 800, 0.7, sr), 1, 0, sr);
    put(d, nb(d.length, sr, r, { at: 0.01, a: 0.02, hold: 0.1, tau: 0.25, type: 'hp', f: 4200, grain: 0.8 }), 0.45, 0, sr);
    bubbles(d, sr, r, 0.02, 0.45, 12, 1100, 0.4);
  }],
  // ------------------------------------------------------------------ nail gun: coil drum, hinged lid, air motor
  nailgunEquip: [0.45, 0.5, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.12, 6, 3900 * S, 0.4, bar); put(d, env(hum(d.length, sr, r, 150 * S, 240 * S, 0.2, [1, 0.4, 0.5]), sr, 0.1, 0.02, 0.05, 0.08), 0.3, 0, sr); hit(d, sr, r, 0.12, 3300 * S, bar, 0.005, 0.5); }],
  nailgunDry: [0.4, 0.6, (d, sr, r, S) => { put(d, nb(d.length, sr, r, { a: 0.0003, tau: 0.004, type: 'bp', f: 2400 * S, q: 1 }), 0.6, 0, sr); hit(d, sr, r, 0.004, 1500 * S, plate, 0.012, 0.8); put(d, am(env(hum(d.length, sr, r, 260 * S, 120 * S, 0.3, [1, 0.5, 0.3]), sr, 0, 0.005, 0.02, 0.12), sr, 30, 0.5), 0.35, 0, sr); }],
  drumLidOpen: [0.3, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2600 * S, bar, 0.008, 0.6); spring(d, sr, r, 0.01, 1300 * S, 1800 * S, 0.08, 0.3); hit(d, sr, r, 0.1, 1100 * S, sheet, 0.02, 0.7, 0.8); }],
  nailCoilOut: [0.4, 0.5, (d, sr, r, S) => { rub(d, sr, r, 0, 0.15, 1700 * S, 1.4, 0.4); rattle(d, sr, r, 0.02, 0.18, 9, 4200 * S, 0.5, bar); }],
  nailCoilGrab: [0.4, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.35); rattle(d, sr, r, 0.06, 0.14, 10, 4400 * S, 0.6, bar); }],
  nailCoilIn: [0.4, 0.7, (d, sr, r, S) => { rattle(d, sr, r, 0, 0.12, 8, 4000 * S, 0.5, bar); rub(d, sr, r, 0.02, 0.1, 1900 * S, 1.6, 0.3); hit(d, sr, r, 0.13, 1300 * S, sheet, 0.02, 0.8, 0.8); thud(d, sr, r, 0.13, 220 * S, 0.015, 0.5); }],
  drumLidClose: [0.25, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 1050 * S, sheet, 0.03, 1, 0.9); hit(d, sr, r, 0.004, 2800 * S, bar, 0.006, 0.5); rattle(d, sr, r, 0.01, 0.05, 4, 4200 * S, 0.25, bar); }],
  rotorSpin: [0.7, 0.55, (d, sr, r, S) => { put(d, am(env(hum(d.length, sr, r, 90 * S, 320 * S, 0.25, [1, 0.4, 0.6, 0.2]), sr, 0, 0.02, 0.2, 0.15), sr, 38, 0.5), 0.6, 0, sr); put(d, nb(d.length, sr, r, { a: 0.05, hold: 0.15, tau: 0.12, type: 'bp', f: 4800, q: 0.8 }), 0.3, 0, sr); }],
  impNailgun: [0.3, 0.7, (d, sr, r, _S, _M, s) => {
    // a 3" nail driven at speed: a heavy thunk into the surface and the shank ringing
    if (s === 'dirt') { thud(d, sr, r, 0, 200, 0.02, 1); hit(d, sr, r, 0, 2600, bar, 0.01, 0.3); return; }
    hit(d, sr, r, 0, 3100 * r.jit(0.06), bar, s === 'metal' ? 0.06 : 0.03, 1, 1); thud(d, sr, r, 0, 260, 0.012, 0.6);
    if (s === 'metal') hit(d, sr, r, 0, 900, plate, 0.05, 0.5); else spring(d, sr, r, 0.002, 1900, 1850, 0.08, 0.25);
  }],
  // ------------------------------------------------------------------ incinerator: fuel cylinder, strap, valve wheel, igniter
  incinEquip: [0.5, 0.5, (d, sr, r, S) => { slosh(d, sr, r, 0, 0.3, 500 * S, 0.5); hit(d, sr, r, 0.08, 1500 * S, sheet, 0.03, 0.5, 0.8); hiss(d, sr, r, 0.15, 0.3, 3200, 2900, 0.3); }],
  incinDry: [0.35, 0.65, (d, sr, r, S) => { for (let i = 0; i < 3; i++) { hit(d, sr, r, i * 0.07, 4200 * S, bar, 0.003, 0.7, 1); put(d, nb(d.length, sr, r, { at: i * 0.07, a: 0.0001, tau: 0.002, type: 'hp', f: 5000 }), 0.4, 0, sr); } put(d, nb(d.length, sr, r, { at: 0.02, a: 0.01, hold: 0.05, tau: 0.08, type: 'bp', f: 2600, q: 1.2 }), 0.25, 0, sr); }],
  fuelValve: [0.45, 0.55, (d, sr, r, S) => { rub(d, sr, r, 0, 0.18, 2700 * S, 4, 0.45, 0.9); detents(d, sr, r, 0.02, 4, 0.04, 3300 * S, 0.3); hiss(d, sr, r, 0.15, 0.2, 3000, 2200, 0.5); }],
  cylStrap: [0.3, 0.6, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.1, 0.5); hit(d, sr, r, 0.08, 2300 * S, bar, 0.01, 0.8); hit(d, sr, r, 0.09, 1400 * S, plate, 0.01, 0.4); }],
  cylOut: [0.45, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.15, 1300 * S, 1.3, 0.45); hit(d, sr, r, 0.03, 620 * S, tube, 0.1, 0.5, 0.7); slosh(d, sr, r, 0.12, 0.25, 450 * S, 0.5); }],
  cylGrab: [0.4, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.45); hit(d, sr, r, 0.11, 560 * S, tube, 0.12, 0.5, 0.6); slosh(d, sr, r, 0.12, 0.22, 480 * S, 0.45); }],
  cylIn: [0.45, 0.85, (d, sr, r, S) => { rub(d, sr, r, 0, 0.1, 1300 * S, 1.3, 0.35); hit(d, sr, r, 0.1, 580 * S, tube, 0.14, 1, 0.8); thud(d, sr, r, 0.1, 170 * S, 0.025, 0.7); slosh(d, sr, r, 0.11, 0.25, 480 * S, 0.4); }],
  fuelFlow: [0.6, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2900 * S, bar, 0.006, 0.4); hiss(d, sr, r, 0.005, 0.35, 2600, 1800, 0.6); put(d, nb(d.length, sr, r, { at: 0.02, a: 0.05, hold: 0.15, tau: 0.15, type: 'lp', f: 600, src: 'pink', grain: 0.8 }), 0.4, 0, sr); bubbles(d, sr, r, 0.05, 0.35, 8, 420 * S, 0.3); }],
  igniterToggle: [0.2, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 2900 * S, bar, 0.005, 1, 1); hit(d, sr, r, 0.002, 1600 * S, PLASTIC, 0.01, 0.4, 0.6); put(d, D.sweptSine(D.secs(0.1, sr), sr, 2200, 2200, 0.1, 0.05), 0.12, 0.02, sr); }],
  pilotIgnite: [0.7, 0.85, (d, sr, r) => {
    // the spark gap ticking, the pilot catching with a soft whoof, then settling into its hiss
    for (let i = 0; i < 2; i++) { hit(d, sr, r, i * 0.06, 4500, bar, 0.003, 0.5, 1); put(d, nb(d.length, sr, r, { at: i * 0.06, a: 0.0001, tau: 0.002, type: 'hp', f: 5000 }), 0.35, 0, sr); }
    put(d, env(roar(d.length, sr, r, 380, 20, 0.5), sr, 0.12, 0.01, 0.04, 0.1), 1, 0, sr);
    hiss(d, sr, r, 0.15, 0.4, 3100, 2900, 0.25);
  }],
  // ------------------------------------------------------------------ railgun: slug magazine, breaker, capacitors
  railEquip: [0.6, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2400 * S, plate, 0.01, 0.5); put(d, env(D.sweptSine(d.length, sr, 300, 1800, 0.3, 1e4), sr, 0.03, 0.02, 0.2, 0.1), 0.45, 0, sr); put(d, D.bq(env(buzz(d.length, sr, r, 100, 30), sr, 0.03, 0.02, 0.25, 0.1), 'hp', 150, 0.7, sr), 0.25, 0, sr); }],
  railDry: [0.45, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2700 * S, bar, 0.006, 0.8, 1); put(d, env(D.sweptSine(d.length, sr, 900, 320, 0.2, 1e4), sr, 0.01, 0.005, 0.04, 0.1), 0.4, 0, sr); crackle(d, sr, r, 0.01, 0.1, 6, 5000, 0.4); }],
  slugMagOut: [0.3, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2800 * S, bar, 0.008, 0.7); rub(d, sr, r, 0.01, 0.1, 1700 * S, 1.5, 0.4); rattle(d, sr, r, 0.05, 0.06, 3, 2600 * S, 0.3, BALL); }],
  slugGrab: [0.35, 0.45, (d, sr, r, S) => grabOf(d, sr, r, 2400 * S, BALL, 0.03, 4, 0.5)],
  slugMagIn: [0.3, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.09, 1600 * S, 1.5, 0.4); hit(d, sr, r, 0.09, 1700 * S, plate, 0.015, 0.8); }],
  slugMagSlap: [0.25, 0.9, (d, sr, r, S) => { thud(d, sr, r, 0, 210 * S, 0.02, 0.8); hit(d, sr, r, 0, 2100 * S, plate, 0.015, 1, 0.95); rattle(d, sr, r, 0.01, 0.04, 3, 2400 * S, 0.25, BALL); }],
  railBreaker: [0.6, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 1200 * S, plate, 0.03, 1, 0.95); thud(d, sr, r, 0, 160 * S, 0.03, 0.7); put(d, D.bq(env(buzz(d.length, sr, r, 50, 20), sr, 0.01, 0.01, 0.15, 0.15), 'hp', 70, 0.7, sr), 0.4, 0, sr); crackle(d, sr, r, 0.005, 0.06, 5, 4800, 0.4); }],
  railChargeUp: [0.9, 0.55, (d, sr, r) => { put(d, env(hum(d.length, sr, r, 180, 900, 0.6, [1, 0.45, 0.25]), sr, 0, 0.02, 0.55, 0.12), 0.6, 0, sr); put(d, D.bq(env(buzz(d.length, sr, r, 100, 30), sr, 0, 0.02, 0.5, 0.1), 'hp', 150, 0.7, sr), 0.25, 0, sr); hit(d, sr, r, 0.62, 3000, bar, 0.006, 0.4); }],
  impRail: [0.5, 0.8, (d, sr, r, _S, _M, s) => {
    // the slug punching a hole: a heavy steel smack, spall, the field's last crackle
    thud(d, sr, r, 0, s === 'dirt' ? 120 : 180, 0.03, 1);
    if (s !== 'dirt') hit(d, sr, r, 0, (s === 'metal' ? 900 : 1600) * r.jit(0.06), plate, s === 'metal' ? 0.12 : 0.03, 0.9, 0.95);
    rattle(d, sr, r, 0.01, 0.12, 6, 2600, 0.3, s === 'metal' ? plate : sheet);
    crackle(d, sr, r, 0, 0.08, 10, 5200, 0.4);
  }],
  // ------------------------------------------------------------------ gas launcher: four-chamber drum, loading gate, air pump
  gasEquip: [0.5, 0.5, (d, sr, r, S) => { hit(d, sr, r, 0, 1300 * S, plate, 0.03, 0.5); rattle(d, sr, r, 0.05, 0.1, 3, 1500 * S, 0.3, tube); hiss(d, sr, r, 0.15, 0.2, 4200, 3600, 0.3); }],
  gasDry: [0.4, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2900 * S, bar, 0.006, 0.7, 1); put(d, D.sweptSine(D.secs(0.1, sr), sr, 220 * S, 160 * S, 0.03, 0.03), 0.4, 0.004, sr); hiss(d, sr, r, 0.01, 0.12, 3000, 2200, 0.4); }],
  gasGateOpen: [0.3, 0.65, (d, sr, r, S) => { hit(d, sr, r, 0, 2300 * S, bar, 0.008, 0.6); rub(d, sr, r, 0.01, 0.08, 1400 * S, 2, 0.4); hit(d, sr, r, 0.09, 1100 * S, plate, 0.025, 0.7, 0.9); }],
  canGrab: [0.4, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.4); hit(d, sr, r, 0.1, 1050 * S, tube, 0.05, 0.5, 0.8); }],
  canIn: [0.35, 0.75, (d, sr, r, S) => { rub(d, sr, r, 0, 0.1, 1100 * S, 1.2, 0.45); hit(d, sr, r, 0.1, 870 * S, tube, 0.07, 0.9, 0.85); thud(d, sr, r, 0.1, 200 * S, 0.02, 0.6); }],
  gasGateClose: [0.25, 0.85, (d, sr, r, S) => { hit(d, sr, r, 0, 1250 * S, plate, 0.03, 1, 0.95); spring(d, sr, r, 0.003, 1600 * S, 1300 * S, 0.05, 0.25); }],
  gasPumpBack: [0.3, 0.55, (d, sr, r, S, M) => { rub(d, sr, r, 0, 0.12 * M, 1900 * S, 2, 0.35); hiss(d, sr, r, 0, 0.12 * M, 1100 * S, 1800 * S, 0.5); hit(d, sr, r, 0.12 * M, 1400 * S, plate, 0.015, 0.5); }],
  gasPumpFwd: [0.3, 0.8, (d, sr, r, S, M) => { hiss(d, sr, r, 0, 0.1 * M, 2000 * S, 900 * S, 0.8); thud(d, sr, r, 0.1 * M, 180 * S, 0.03, 0.8); hit(d, sr, r, 0.1 * M, 1100 * S, plate, 0.025, 0.6); }],
  gasCharge: [0.6, 0.5, (d, sr, r, S) => { hit(d, sr, r, 0, 2800 * S, bar, 0.006, 0.5); hiss(d, sr, r, 0.01, 0.4, 2800, 4200, 0.6); hit(d, sr, r, 0.42, 520 * S, BELL, 0.08, 0.3, 0.7); }],
  drumIndex: [0.2, 0.7, (d, sr, r, S) => { hit(d, sr, r, 0, 1500 * S, plate, 0.018, 0.8, 0.95); rub(d, sr, r, 0.005, 0.04, 2300 * S, 2, 0.3); }],
  drumLock: [0.2, 0.75, (d, sr, r, S) => { hit(d, sr, r, 0, 2500 * S, bar, 0.006, 1, 1); hit(d, sr, r, 0.002, 1300 * S, plate, 0.015, 0.5); }],
  impCanister: [0.5, 0.7, (d, sr, r, _S, _M, s) => {
    // a steel canister hitting and tumbling: hollow clanks
    if (s === 'dirt') { thud(d, sr, r, 0, 170, 0.03, 1); hit(d, sr, r, 0.002, 900, tube, 0.04, 0.3, 0.5); return; }
    hit(d, sr, r, 0, 980 * r.jit(0.05), tube, 0.12, 1, 0.9); thud(d, sr, r, 0, 230, 0.02, 0.6);
    hit(d, sr, r, 0.11 * r.jit(0.2), 1040 * r.jit(0.05), tube, 0.08, 0.45, 0.85); hit(d, sr, r, 0.19 * r.jit(0.2), 1010, tube, 0.06, 0.2, 0.8);
    if (s === 'metal') hit(d, sr, r, 0, 620, plate, 0.08, 0.45);
  }],
  gasRelease: [1.6, 0.75, (d, sr, r) => {
    // the canister's valve blowing: a pop and a long pressurised hiss with a whistling edge, the cloud welling up
    blowoff(d, sr, r, 0, 1.2, 3300 * r.jit(0.06), 1);
    put(d, nb(d.length, sr, r, { at: 0.05, a: 0.1, hold: 0.5, tau: 0.4, type: 'lp', f: 700, src: 'pink' }), 0.4, 0, sr);
  }],
  // ------------------------------------------------------------------ ricochet: sphere tube, cap, flywheels
  ricoEquip: [0.55, 0.5, (d, sr, r, S) => { for (let i = 0; i < 5; i++) hit(d, sr, r, 0.02 + i * 0.035 * r.jit(0.2), 3600 * S, BALL, 0.03, 0.5 * r.range(0.6, 1), 1); put(d, whine(d.length, sr, r, 300 * S, 900 * S, 0.3, 0.2), 0.25, 0.15, sr); }],
  ricoDry: [0.6, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2700 * S, bar, 0.006, 0.6); put(d, env(D.sweptSine(d.length, sr, 500 * S, 1400 * S, 0.12, 1e4), sr, 0, 0.01, 0.06, 0.25), 0.5, 0, sr); rub(d, sr, r, 0, 0.15, 2300, 2, 0.15); }],
  ricoCapOpen: [0.3, 0.6, (d, sr, r, S) => { rub(d, sr, r, 0, 0.08, 2200 * S, 3, 0.4); hit(d, sr, r, 0.08, 1200 * S, PLASTIC, 0.012, 0.8, 0.6); }],
  sphereGrab: [0.35, 0.45, (d, sr, r, S) => grabOf(d, sr, r, 3600 * S, BALL, 0.02, 5, 0.6)],
  spherePour: [0.5, 0.7, (d, sr, r, S) => {
    // steel balls rolling down the clear tube and clacking onto each other
    rub(d, sr, r, 0, 0.3, 1800 * S, 1, 0.3);
    let t = 0.03;
    for (let i = 0; i < 4; i++) { t += r.range(0.05, 0.09); hit(d, sr, r, t, 3900 * S * r.jit(0.04), BALL, 0.03, r.range(0.6, 1), 1); hit(d, sr, r, t + 0.012, 3700 * S, BALL, 0.02, 0.3, 1); }
  }],
  ricoCapClose: [0.2, 0.75, (d, sr, r, S) => { hit(d, sr, r, 0, 1400 * S, PLASTIC, 0.012, 1, 0.7); hit(d, sr, r, 0.003, 3000 * S, bar, 0.004, 0.3); }],
  flywheelSpin: [0.9, 0.6, (d, sr, r, S) => { put(d, env(hum(d.length, sr, r, 120 * S, 640 * S, 0.45, [1, 0.5, 0.3]), sr, 0, 0.03, 0.4, 0.15), 0.7, 0, sr); put(d, D.bqSweep(nb(d.length, sr, r, { a: 0.05, hold: 0.35, tau: 0.15 }), 'bp', 900, 3400, 3, sr, D.secs(0.45, sr)), 0.3, 0, sr); }],
  impRicochet: [0.45, 0.7, (d, sr, r, _S, _M, s) => {
    // the sphere bouncing: an elastic "boing" (the shell flexing) and its steel ping
    hit(d, sr, r, 0, 3500 * r.jit(0.06), BALL, 0.08, 1, 1);
    put(d, D.sweptSine(D.secs(0.2, sr), sr, 520 * r.jit(0.06), 340, 0.06, 0.05, r.next() * 6), 0.5, 0, sr);
    if (s === 'metal') hit(d, sr, r, 0, 800, plate, 0.06, 0.5); else thud(d, sr, r, 0, 220, 0.015, 0.4);
  }],
  // ------------------------------------------------------------------ sonic: pulse cell, dial, amp
  sonicEquip: [0.6, 0.5, (d, sr, r) => { thud(d, sr, r, 0, 70, 0.04, 0.6); put(d, env(hum(d.length, sr, r, 60, 60, 1, [1, 0.6, 0.3, 0.2]), sr, 0.01, 0.05, 0.2, 0.15), 0.5, 0, sr); detents(d, sr, r, 0.25, 2, 0.06, 3200, 0.3); }],
  sonicDry: [0.4, 0.6, (d, sr, r) => { hit(d, sr, r, 0, 3400, bar, 0.004, 0.7, 1); put(d, am(env(D.sweptSine(d.length, sr, 140, 110, 0.1, 1e4), sr, 0.004, 0.004, 0.02, 0.06), sr, 30, 0.8), 0.6, 0, sr); }],
  sonicCellOut: [0.3, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2600 * S, bar, 0.008, 0.6); rub(d, sr, r, 0.01, 0.1, 1500 * S, 1.3, 0.4); hit(d, sr, r, 0.1, 900 * S, PLASTIC, 0.012, 0.4, 0.5); }],
  sonicGrab: [0.35, 0.4, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.14, 0.5); hit(d, sr, r, 0.12, 850 * S, PLASTIC, 0.015, 0.5, 0.5); }],
  sonicCellIn: [0.3, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.09, 1500 * S, 1.4, 0.4); hit(d, sr, r, 0.09, 1600 * S, plate, 0.012, 0.8); }],
  sonicCellSeat: [0.4, 0.85, (d, sr, r, S) => { thud(d, sr, r, 0, 200 * S, 0.02, 0.8); hit(d, sr, r, 0, 2000 * S, plate, 0.012, 1, 0.95); put(d, env(D.sweptSine(d.length, sr, 1200, 1800, 0.1, 1e4), sr, 0.04, 0.005, 0.05, 0.05), 0.2, 0, sr); }],
  sonicDial: [0.3, 0.55, (d, sr, r, S) => { detents(d, sr, r, 0, 4, 0.035, 3600 * S, 0.7); put(d, env(D.sweptSine(d.length, sr, 180, 260, 0.15, 1e4), sr, 0.02, 0.02, 0.1, 0.05), 0.25, 0, sr); }],
  sonicHum: [0.9, 0.55, (d, sr, r) => { put(d, env(hum(d.length, sr, r, 30, 60, 0.4, [1, 0.7, 0.5, 0.3]), sr, 0, 0.1, 0.3, 0.2), 0.8, 0, sr); put(d, env(D.sweptSine(d.length, sr, 400, 2400, 0.5, 1e4), sr, 0, 0.05, 0.4, 0.1), 0.12, 0, sr); }],
  // ------------------------------------------------------------------ saw launcher: blade cartridge, motor
  sawEquip: [0.6, 0.55, (d, sr, r, S) => { hit(d, sr, r, 0, 2850 * S, BLADE, 0.15, 0.5, 0.95); put(d, D.saturate(env(hum(d.length, sr, r, 60 * S, 160 * S, 0.15, [1, 0.7, 0.5, 0.3]), sr, 0.08, 0.02, 0.1, 0.12), 2), 0.6, 0, sr); }],
  sawDry: [0.55, 0.6, (d, sr, r, S) => { put(d, D.saturate(env(hum(d.length, sr, r, 120 * S, 230 * S, 0.1, [1, 0.7, 0.5, 0.3]), sr, 0, 0.01, 0.12, 0.12), 2), 0.6, 0, sr); hit(d, sr, r, 0.05, 1300 * S, plate, 0.02, 0.6, 0.9); rub(d, sr, r, 0.06, 0.12, 2100, 2, 0.3); }],
  sawCartOut: [0.35, 0.6, (d, sr, r, S) => { hit(d, sr, r, 0, 2500 * S, bar, 0.008, 0.6); rub(d, sr, r, 0.01, 0.12, 1700 * S, 1.4, 0.4); rattle(d, sr, r, 0.05, 0.1, 3, 2900 * S, 0.35, BLADE); }],
  sawGrab: [0.4, 0.45, (d, sr, r, S) => { cloth(d, sr, r, 0, 0.12, 0.35); for (let i = 0; i < 3; i++) hit(d, sr, r, 0.08 + i * 0.04, 2900 * S * r.jit(0.05), BLADE, 0.08, 0.4, 0.9); }],
  sawCartIn: [0.35, 0.7, (d, sr, r, S) => { rub(d, sr, r, 0, 0.1, 1700 * S, 1.5, 0.4); hit(d, sr, r, 0.1, 1500 * S, plate, 0.015, 0.8); hit(d, sr, r, 0.1, 2900 * S, BLADE, 0.1, 0.3, 0.9); }],
  sawCartSeat: [0.25, 0.9, (d, sr, r, S) => { thud(d, sr, r, 0, 200 * S, 0.02, 0.8); hit(d, sr, r, 0, 1900 * S, plate, 0.015, 1, 0.95); hit(d, sr, r, 0.003, 2900 * S, BLADE, 0.12, 0.3, 0.9); }],
  sawBladeDrop: [0.6, 0.8, (d, sr, r, S) => { hit(d, sr, r, 0, 2700 * S, BLADE, 0.25, 1, 0.95); hit(d, sr, r, 0.004, 1300 * S, plate, 0.02, 0.6); hit(d, sr, r, 0.06, 2750 * S, BLADE, 0.15, 0.25, 0.9); }],
  sawMotorRev: [0.9, 0.7, (d, sr, r, S) => { put(d, D.saturate(env(hum(d.length, sr, r, 60 * S, 230 * S, 0.3, [1, 0.8, 0.6, 0.45, 0.3]), sr, 0, 0.02, 0.3, 0.3), 2.2), 0.8, 0, sr); put(d, am(env(D.bq(D.white(d.length, r), 'bp', 2200, 2, sr), sr, 0.1, 0.1, 0.25, 0.25), sr, 150, 0.7), 0.3, 0, sr); }],
  impSaw: [0.7, 0.75, (d, sr, r, _S, _M, s) => {
    // the spinning blade biting the surface: a screaming bite, sparks or grit, the blade ringing
    if (s === 'dirt') { thud(d, sr, r, 0, 160, 0.03, 1); put(d, nb(d.length, sr, r, { a: 0.002, hold: 0.08, tau: 0.1, type: 'bp', f: 1400, q: 0.7, src: 'pink', grain: 0.8 }), 0.6, 0, sr); return; }
    put(d, am(env(D.bq(D.white(d.length, r), 'bp', s === 'metal' ? 3600 : 2400, 2.5, sr), sr, 0, 0.002, 0.12, 0.12), sr, 170, 0.7), 1, 0, sr);
    hit(d, sr, r, 0, 2800 * r.jit(0.05), BLADE, 0.3, 0.7, 0.95);
    if (s === 'metal') crackle(d, sr, r, 0.005, 0.2, 18, 5200, 0.4); else rattle(d, sr, r, 0.02, 0.15, 5, 2200, 0.3, sheet);
  }],
  sawCut: [0.45, 0.8, (d, sr, r) => {
    // teeth chewing through: a wet buzzing chop and the blade's ring muffled by the body
    put(d, am(env(D.bq(D.pink(d.length, r), 'bp', 900, 1.2, sr), sr, 0, 0.002, 0.06, 0.06), sr, 170, 0.8), 1, 0, sr);
    thud(d, sr, r, 0, 140, 0.02, 0.7);
    hit(d, sr, r, 0.005, 2800 * r.jit(0.05), BLADE, 0.06, 0.35, 0.9);
  }],
};

/** what each experimental machine's rounds sound like where they land (baked when the gun is equipped) */
export const LAB_IMPACTS: Record<string, string[]> = {
  acid: ['impAcid'], nailgun: ['impNailgun'], railgun: ['impRail'], gaslauncher: ['impCanister', 'gasRelease'],
  ricochet: ['impRicochet'], sawlauncher: ['impSaw', 'sawCut'], incinerator: [], sonic: [],
};
/** first person / world: the surface-dependent impacts */
export const LAB_FLOOR = new Set(['impNailgun', 'impRail', 'impCanister', 'impRicochet', 'impSaw']);
/** the loops each machine can hold (prewarmed on equip) */
export const LAB_LOOPS: Record<string, string[]> = {
  acid: ['acid', 'bubbling'], incinerator: ['flame', 'pilot'], nailgun: ['rotor'], railgun: ['charge'], sawlauncher: ['saw'],
  gaslauncher: [], ricochet: [], sonic: [],
};
