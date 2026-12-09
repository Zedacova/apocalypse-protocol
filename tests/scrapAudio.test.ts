import { describe, expect, it } from 'vitest';
import * as D from '../src/client/audio/dsp';
import { FOLEY, render } from '../src/client/audio/synth';
import { SCRAP_FOLEY, SCRAP_IMPACTS } from '../src/client/audio/scrapSynth';
import { SCRAP_CUES, reloadScript, weaponFoley } from '../src/client/audio/foleyMap';
import { SCRAP_IDS } from '../src/shared/weapons';

const SR = 22050;

/** 1/3-octave-ish log band energies (dB) of the first 300 ms, level-normalised */
function bands(x: Float32Array): number[] {
  const n = 4096, out: number[] = [];
  const re = new Float64Array(n);
  for (let i = 0; i < n && i < x.length; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  // plain DFT on log-spaced bins (cheap enough for 24 bands × a few bins)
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

describe('scrap line: sound identity', () => {
  it('every event a scrap gun calls is a recipe of its own (nothing falls back to the generic handle)', () => {
    for (const id of SCRAP_IDS) {
      const table = SCRAP_CUES[id];
      expect(table, id).toBeTruthy();
      for (const [cue, calls] of Object.entries(table)) {
        for (const call of calls) expect(FOLEY[call.ev], `${id}.${cue} → ${call.ev}`).toBeTruthy();
      }
      for (const ev of SCRAP_IMPACTS[id] ?? []) expect(SCRAP_FOLEY[ev], `${id} impact ${ev}`).toBeTruthy();
    }
  });

  it('each gun has its own dry fire and its own equip signature', () => {
    const dry = new Set<string>(), sig = new Set<string>();
    for (const id of SCRAP_IDS) {
      const t = SCRAP_CUES[id];
      const d = t.dry[0].ev, s = t.draw[t.draw.length - 1].ev;
      expect(dry.has(d), `${id} dry ${d}`).toBe(false);
      expect(sig.has(s), `${id} equip ${s}`).toBe(false);
      dry.add(d); sig.add(s);
    }
  });

  it('the reload script only plays cues the gun knows, in order', () => {
    for (const id of SCRAP_IDS) {
      const s = reloadScript(id, true, 6);
      expect(s.length, id).toBeGreaterThan(2);
      for (let i = 1; i < s.length; i++) expect(s[i][0], id).toBeGreaterThanOrEqual(s[i - 1][0]);
      const baked = new Set(weaponFoley(id));
      for (const [at, cue] of s) {
        expect(at > 0 && at < 1, `${id} ${cue} at ${at}`).toBe(true);
        expect(!!SCRAP_CUES[id][cue], `${id} ${cue}`).toBe(true);
        for (const call of SCRAP_CUES[id][cue]) expect(baked.has(call.ev), `${id} ${cue} → ${call.ev} is baked on equip`).toBe(true);
      }
    }
  });

  it('no two scrap guns share a firing sound (spectra differ, not just in level)', () => {
    const spec = SCRAP_IDS.map((id) => {
      const r = render(`shot/${id}/fp/0`, SR);
      const x = r.ch[0];
      expect(D.rms(x, 0, x.length), id).toBeGreaterThan(0);
      return bands(x);
    });
    let min = Infinity, pair = '';
    for (let i = 0; i < spec.length; i++) for (let j = i + 1; j < spec.length; j++) {
      const d = dist(spec[i], spec[j]);
      if (d < min) { min = d; pair = `${SCRAP_IDS[i]} / ${SCRAP_IDS[j]}`; }
    }
    expect(min, `closest pair ${pair}`).toBeGreaterThan(2.5);
  }, 60000);
});
