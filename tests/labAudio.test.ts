import { describe, expect, it } from 'vitest';
import * as D from '../src/client/audio/dsp';
import { FOLEY, render } from '../src/client/audio/synth';
import { LAB_FOLEY, LAB_IDS, LAB_IMPACTS, LAB_LOOPS, LOOP_NAMES } from '../src/client/audio/labSynth';
import { SCRAP_CUES, reloadScript, weaponFoley } from '../src/client/audio/foleyMap';
import { SCRAP_IDS, UNCOMMON_IDS } from '../src/shared/weapons';

const SR = 22050;

/** 1/3-octave-ish log band energies (dB) of the first 190 ms, level-normalised */
function bands(x: Float32Array): number[] {
  const n = 4096, out: number[] = [];
  const re = new Float64Array(n);
  for (let i = 0; i < n && i < x.length; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  for (let b = 0; b < 24; b++) {
    const f0 = 60 * Math.pow(2, b / 3), f1 = f0 * Math.pow(2, 1 / 3);
    let e = 0, cnt = 0;
    for (let f = f0; f < f1; f += Math.max(5, (f1 - f0) / 6)) {
      const w = (2 * Math.PI * f) / SR; let sr = 0, si = 0;
      for (let i = 0; i < n; i++) { sr += re[i] * Math.cos(w * i); si -= re[i] * Math.sin(w * i); }
      e += sr * sr + si * si; cnt++;
    }
    out.push(10 * Math.log10(e / cnt + 1e-12));
  }
  const m = out.reduce((a, b) => a + b, 0) / out.length;
  return out.map((v) => v - m);
}
const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);

describe('experimental line: sound identity', () => {
  it('covers exactly the uncommon wall buys', () => {
    expect([...LAB_IDS].sort()).toEqual([...UNCOMMON_IDS].sort());
  });

  it('every event a machine calls is a recipe of its own (nothing falls back to the generic handle)', () => {
    for (const id of LAB_IDS) {
      const table = SCRAP_CUES[id];
      expect(table, id).toBeTruthy();
      for (const [cue, calls] of Object.entries(table)) {
        for (const call of calls) expect(FOLEY[call.ev], `${id}.${cue} → ${call.ev}`).toBeTruthy();
        // the reload / equip / dry events are the machine's own, not borrowed from the scrap line
        if (!['draw', 'holster', 'handle'].includes(cue)) for (const call of calls) expect(LAB_FOLEY[call.ev], `${id}.${cue} → ${call.ev} is a lab recipe`).toBeTruthy();
      }
      for (const ev of LAB_IMPACTS[id] ?? []) expect(LAB_FOLEY[ev], `${id} impact ${ev}`).toBeTruthy();
    }
  });

  it('each machine has its own dry fire and its own equip signature', () => {
    const dry = new Set<string>(), sig = new Set<string>();
    for (const id of [...SCRAP_IDS, ...LAB_IDS]) {
      const t = SCRAP_CUES[id];
      const d = t.dry[0].ev, s = t.draw[t.draw.length - 1].ev;
      expect(dry.has(d), `${id} dry ${d}`).toBe(false);
      expect(sig.has(s), `${id} equip ${s}`).toBe(false);
      dry.add(d); sig.add(s);
    }
  });

  it('the reload script only plays cues the machine knows, in order, all baked on equip', () => {
    for (const id of LAB_IDS) {
      for (const empty of [true, false]) {
        const s = reloadScript(id, empty, 4);
        expect(s.length, id).toBeGreaterThan(2);
        for (let i = 1; i < s.length; i++) expect(s[i][0], id).toBeGreaterThanOrEqual(s[i - 1][0]);
        const baked = new Set(weaponFoley(id));
        for (const [at, cue] of s) {
          expect(at > 0 && at < 1, `${id} ${cue} at ${at}`).toBe(true);
          expect(!!SCRAP_CUES[id][cue], `${id} ${cue}`).toBe(true);
          for (const call of SCRAP_CUES[id][cue]) expect(baked.has(call.ev), `${id} ${cue} → ${call.ev}`).toBe(true);
        }
      }
    }
  });

  it('no two machines (nor any scrap gun) share a firing sound: spectra differ, not just in level', () => {
    const ids = [...LAB_IDS, ...SCRAP_IDS.filter((id) => id !== 'doublebarrel' && id !== 'scraprevolver')];
    const spec = ids.map((id) => bands(render(`shot/${id}/fp/0`, SR).ch[0]));
    let min = Infinity, pair = '';
    for (let i = 0; i < LAB_IDS.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const d = dist(spec[i], spec[j]);
      if (d < min) { min = d; pair = `${ids[i]} / ${ids[j]}`; }
    }
    expect(min, `closest pair ${pair}`).toBeGreaterThan(2.5);
  }, 90000);

  it('the impacts and the ricochet burst render clean', () => {
    for (const id of LAB_IDS) for (const ev of LAB_IMPACTS[id]) for (const surf of ['concrete', 'metal', 'dirt']) {
      const r = render(`foley/${ev}/medium/0/${surf}`, SR);
      expect(r.ch[0].every(Number.isFinite), ev).toBe(true);
      expect(D.peak(r.ch[0]), `${ev} ${surf}`).toBeGreaterThan(0.1);
    }
    for (const l of ['near', 'dist']) {
      const b = render(`boom/ricochet/${l}/0`, SR);
      expect(b.ch[0].every(Number.isFinite)).toBe(true);
      expect(D.peak(b.ch[0])).toBeGreaterThan(0.1);
      expect(D.peak(b.ch[0])).toBeLessThanOrEqual(0.9);
    }
  });

  it('the held loops are seamless (no click where the end runs into the start) and steady', () => {
    const wanted = new Set(Object.values(LAB_LOOPS).flat());
    for (const name of wanted) expect(LOOP_NAMES, name).toContain(name);
    for (const name of LOOP_NAMES) {
      const x = render(`loop/${name}`, SR).ch[0];
      expect(x.every(Number.isFinite), name).toBe(true);
      expect(D.peak(x), name).toBeLessThanOrEqual(0.51);
      // the wrap: the jump from the last sample to the first is no bigger than the signal's own steps
      let step = 0;
      for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
      expect(Math.abs(x[0] - x[x.length - 1]), name).toBeLessThanOrEqual(step * 1.05);
      // steady: no quarter of the loop is near-silent against another (it is a held sound, not a one-shot)
      const q = x.length >> 2;
      const rq = [0, 1, 2, 3].map((k) => D.rms(x, k * q, (k + 1) * q));
      expect(Math.min(...rq) / Math.max(...rq), name).toBeGreaterThan(0.35);
    }
  });
});
