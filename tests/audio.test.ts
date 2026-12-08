import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import * as D from '../src/client/audio/dsp';
import { ENV_IR, FOLEY, VARIANTS, isAutoWeapon, render } from '../src/client/audio/synth';
import { HANDLING, SHOT_PROFILE, STRAIGHT_PULL, handling, shotProfile } from '../src/client/audio/weaponProfiles';
import { cueEvents, cycleScript, reloadScript, weaponFoley } from '../src/client/audio/foleyMap';
import { Viewmodel } from '../src/client/render/Viewmodel';
import { REVOLVER_IDS, WEAPONS, WEAPON_IDS } from '../src/shared/weapons';

const SR = 48000;
const finite = (chs: Float32Array[]) => chs.every((c) => c.every((v) => Number.isFinite(v)));
/** energy share of a band (biquad band split, mono mix of the first `sec` seconds) */
function band(chs: Float32Array[], lo: number, hi: number, sec = 0.12) {
  const n = Math.min(chs[0].length, D.secs(sec, SR));
  const x = new Float32Array(n);
  for (const c of chs) for (let i = 0; i < n; i++) x[i] += c[i] / chs.length;
  const total = D.rms(x) ** 2;
  let b: Float32Array = x.slice();
  if (lo > 0) b = D.bq(D.bq(b, 'hp', lo, 0.7, SR), 'hp', lo, 0.7, SR);
  if (hi < SR / 2) b = D.bq(D.bq(b, 'lp', hi, 0.7, SR), 'lp', hi, 0.7, SR);
  return D.rms(b) ** 2 / Math.max(1e-12, total);
}
/** time for the envelope to fall 30 dB below its peak (s) */
function decay30(chs: Float32Array[]) {
  const x = chs[0];
  const pk = D.peak(x);
  let last = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > pk * 0.0316) last = i;
  return last / SR;
}

const cache = new Map<string, Float32Array[]>();
const R = (key: string) => { let c = cache.get(key); if (!c) { c = render(key, SR).ch; cache.set(key, c); } return c; };

describe('weapon sound bank', () => {
  it('every weapon has its own acoustic profile and handling family', () => {
    for (const id of WEAPON_IDS) {
      expect(SHOT_PROFILE[id], id).toBeDefined();
      expect(HANDLING[id], id).toBeDefined();
    }
  });

  it('every layer of every weapon renders clean: finite, below the ceiling, no DC, sane lengths', () => {
    for (const id of WEAPON_IDS) {
      for (const layer of ['fp', 'tp', 'dist', ...(isAutoWeapon(id) ? ['tail'] : []), ...(shotProfile(id).crack > 0.3 ? ['crack'] : [])]) {
        const r = render(`shot/${id}/${layer}/0`, SR);
        cache.set(`shot/${id}/${layer}/0`, r.ch);
        expect(finite(r.ch), `${id} ${layer}`).toBe(true);
        expect(D.peak(...r.ch), `${id} ${layer}`).toBeLessThanOrEqual(0.9);
        expect(D.peak(...r.ch), `${id} ${layer}`).toBeGreaterThan(0.05);
        const mean = r.ch[0].reduce((a, v) => a + v, 0) / r.ch[0].length;
        expect(Math.abs(mean), `${id} ${layer} DC`).toBeLessThan(0.01);
        const sec = r.ch[0].length / r.sr;
        expect(sec, `${id} ${layer}`).toBeLessThan(3.6);
        if (layer === 'fp') expect(r.ch.length, `${id} fp is stereo`).toBe(2);
        if (layer === 'tp' || layer === 'dist') expect(r.ch.length, `${id} ${layer} is mono (positioned)`).toBe(1);
      }
    }
  }, 120000);

  it('the arsenal is levelled: first-person reports sit on their loudness target (no gun simply louder)', () => {
    const dev: number[] = [];
    for (const id of WEAPON_IDS) {
      const L = D.loudnessDb(R(`shot/${id}/fp/0`), SR);
      const target = -10.5 + 0.55 * shotProfile(id).loud - (id === 'plasma' || id === 'arc' ? 1 : 0);
      dev.push(L - target);
      expect(Math.abs(L - target), id).toBeLessThan(2.6);
    }
    // and the whole arsenal (suppressed guns and the .50 included) spans a controlled range
    const all = WEAPON_IDS.map((id) => D.loudnessDb(R(`shot/${id}/fp/0`), SR));
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(7);
  });

  it('categories have their own signature', () => {
    const lowShare = (id: string) => band(R(`shot/${id}/fp/0`), 0, 250);
    const highShare = (id: string) => band(R(`shot/${id}/fp/0`), 4000, SR / 2, 0.01); // the report itself, before the action
    const avg = (ids: string[], f: (id: string) => number) => ids.reduce((a, id) => a + f(id), 0) / ids.length;
    const shotguns = ['breacher', 'trench', 'ferryman', 'vanguard', 'deadwood'];
    const pistols = ['warden', 'marshal', 'lancet'];
    const smgs = ['wasp', 'viper', 'tempest'];
    // shotguns: wide low boom; SMGs / pistols: compact, brighter
    expect(avg(shotguns, lowShare)).toBeGreaterThan(avg(pistols, lowShare) * 1.15);
    expect(avg(shotguns, lowShare)).toBeGreaterThan(avg(smgs, lowShare) * 1.15);
    // suppressors kill the high-frequency blast
    expect(highShare('wraith')).toBeLessThan(highShare('warden') * 0.6);
    expect(highShare('hush')).toBeLessThan(highShare('viper') * 0.6);
    // big rifles ring out far longer than SMGs
    expect(decay30(R('shot/bastion/fp/0'))).toBeGreaterThan(decay30(R('shot/wasp/fp/0')) * 2);
    expect(decay30(R('shot/longshot/fp/0'))).toBeGreaterThan(decay30(R('shot/ranger/fp/0')));
    // the recoilless rifle's back-blast is the longest report of all
    for (const id of WEAPON_IDS) if (id !== 'bazooka') expect(decay30(R('shot/bazooka/fp/0')), id).toBeGreaterThanOrEqual(decay30(R(`shot/${id}/fp/0`)) * 0.95);
  });

  it('the report is realistic, not arcade: a dense field after the blast, mid-heavy attack, near-mono core', () => {
    const win = (x: Float32Array, a: number, b: number) => D.rms(x, D.secs(a, SR), D.secs(b, SR));
    const db = (v: number) => 20 * Math.log10(Math.max(1e-9, v));
    for (const id of ['ak47', 'ranger', 'deacon', 'grinder', 'longshot', 'breacher']) {
      const [L, Rr] = R(`shot/${id}/fp/0`);
      const atk = win(L, 0, 0.01), early = win(L, 0.06, 0.2);
      // the reference: the field 60–200 ms after the shot holds within a few dB of the blast (the old synthetic
      // report fell ~10 dB in the same time)
      expect(db(early) - db(atk), id).toBeGreaterThan(-8);
      // the field is centred: side well below mid
      let mid = 0, side = 0;
      for (let i = D.secs(0.01, SR); i < D.secs(0.2, SR); i++) { mid += ((L[i] + Rr[i]) / 2) ** 2; side += ((L[i] - Rr[i]) / 2) ** 2; }
      expect(10 * Math.log10(side / mid), id).toBeLessThan(-6);
    }
    // the rifle's attack carries its energy in the low mids, not in a sub "boing"
    const ak = R('shot/ak47/fp/0');
    expect(band(ak, 200, 1500, 0.01)).toBeGreaterThan(band(ak, 0, 120, 0.01));
  });

  it('dsp: compressor lifts the quiet part, the overload is asymmetric and bounded, grain keeps the level sane', () => {
    const x = new Float32Array(SR / 10);
    for (let i = 0; i < x.length; i++) x[i] = Math.sin(i * 0.05) * (i < 400 ? 1 : 0.2);
    const c = D.compress(x.slice(), SR, 0.3, 4, 0.001, 0.05);
    expect(D.rms(c, 2000) / D.rms(c, 0, 400)).toBeGreaterThan(D.rms(x, 2000) / D.rms(x, 0, 400) * 0.99);
    const o = D.overload(Float32Array.from([1, -1, 0.5, -0.5, 0]), 2, 0.16);
    expect(o[4]).toBeCloseTo(0, 6);
    expect(Math.abs(o[0])).toBeLessThanOrEqual(1.0001);
    expect(Math.abs(o[0] + o[1])).toBeGreaterThan(0.01); // lopsided
    const g = D.grain(new Float32Array(1000).fill(1), SR, new D.Rng(3), 0.5);
    expect(Math.min(...g)).toBeGreaterThan(0.45);
    expect(Math.max(...g)).toBeLessThanOrEqual(1);
  });

  it('no two weapons share a report', () => {
    const sig = new Map<string, string>();
    for (const id of WEAPON_IDS) {
      const x = R(`shot/${id}/fp/0`)[0];
      const s = [0.002, 0.01, 0.03, 0.08].map((t) => x[Math.round(t * SR)]?.toFixed(5)).join('|') + x.length;
      expect(sig.has(s), `${id} = ${sig.get(s)}`).toBe(false);
      sig.set(s, id);
    }
  });

  it('variants differ subtly: same gun, same level, different fine structure', () => {
    for (const id of ['ranger', 'warden', 'breacher', 'ak47', 'longshot', 'drifter']) {
      const a = R(`shot/${id}/fp/0`)[0], b = R(`shot/${id}/fp/1`)[0];
      const n = Math.min(a.length, b.length, D.secs(0.2, SR));
      let ab = 0, aa = 0, bb = 0;
      for (let i = 0; i < n; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
      const corr = ab / Math.sqrt(aa * bb);
      expect(corr, id).toBeLessThan(0.97);
      expect(Math.abs(D.loudnessDb([a], SR) - D.loudnessDb([b], SR)), id).toBeLessThan(2);
    }
  });

  it('only supersonic rounds carry a downrange crack; distant layers are dark', () => {
    expect(D.peak(...R('shot/longshot/crack/0'))).toBeGreaterThan(0.6);
    expect(shotProfile('thompson').crack).toBeLessThan(0.3); // .45 ACP is subsonic
    expect(shotProfile('wraith').crack).toBe(0);
    for (const id of ['ranger', 'breacher', 'longshot']) {
      const r = render(`shot/${id}/dist/0`, SR);
      expect(r.sr).toBeLessThan(SR); // stored at a lower rate (half the memory)
      const x = r.ch[0];
      const hp = D.bq(x.slice(), 'hp', 4000, 0.7, r.sr);
      expect(D.rms(hp) / D.rms(x), id).toBeLessThan(0.12);
    }
  });

  it('rooms: equal-energy impulses, the hall rings longer than the small room, open air is sparse', () => {
    const tailShare = (e: string) => { const x = render('ir/' + e, SR).ch[0]; const k = D.secs(0.3, SR); return D.rms(x, k) / D.rms(x, 0, k); };
    expect(tailShare('hall')).toBeGreaterThan(tailShare('small') * 2);
    expect(tailShare('tunnel')).toBeGreaterThan(tailShare('room'));
    for (const e of Object.keys(ENV_IR)) expect(finite(render('ir/' + e, SR).ch), e).toBe(true);
  });

  it('every foley event renders clean, and the explosions too', () => {
    for (const ev of Object.keys(FOLEY)) for (const size of ['light', 'medium', 'heavy', 'huge']) {
      const r = render(`foley/${ev}/${size}/0/metal`, SR);
      expect(finite(r.ch), ev).toBe(true);
      expect(D.peak(...r.ch), ev).toBeLessThanOrEqual(0.95);
      expect(D.peak(...r.ch), ev).toBeGreaterThan(0.05);
    }
    for (const s of ['gren', 'rocket', 'big']) for (const l of ['near', 'dist']) {
      const r = render(`boom/${s}/${l}/0`, SR);
      expect(finite(r.ch) && D.peak(...r.ch) <= 0.9, s + l).toBe(true);
    }
  });

  it('variant counts are what the engine expects', () => {
    expect(VARIANTS.fp).toBeGreaterThanOrEqual(3);
    expect(VARIANTS.foley).toBeGreaterThanOrEqual(3);
  });
});

describe('foley mapping and synchronisation', () => {
  const std = () => new THREE.MeshStandardMaterial();
  const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : (t[k] = std())) }) as never;
  const idle = { ads: 0, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 };
  const run = (vm: Viewmodel, dur: number) => { const out: [string, string][] = []; for (let t = 0; t < dur; t += 1 / 120) { vm.update(1 / 120, idle); out.push(...vm.takeCues()); vm.takeEjects(); } return out; };

  const prep = new Map<string, Set<string>>();
  const prepared = (id: string) => { let p = prep.get(id); if (!p) prep.set(id, (p = new Set(weaponFoley(id)))); return p; };
  it('every weapon\'s reload is a sequence of cues from the animation, and every cue has a sound of that gun', () => {
    for (const id of WEAPON_IDS) {
      for (const empty of [true, false]) {
        const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
        vm.setWeapon(id, 0);
        run(vm, 0.5);
        vm.setAmmo(empty ? 0 : 3);
        // the server's reload time: one shell at a time for the tube loaders
        const dur = WEAPONS[id].shellReload ? 0.35 + WEAPONS[id].shellReload! * 3 : WEAPONS[id].reload;
        vm.reload(dur, !!WEAPONS[id].shellReload, 3);
        const cues = run(vm, dur + 0.3);
        expect(cues.length, `${id} ${empty ? 'empty' : 'tactical'} reload`).toBeGreaterThanOrEqual(3);
        for (const [w, c] of cues) {
          expect(w, id).toBe(id);
          // beltLay is silent on the pan-fed gun; every other cue must sound
          if (c === 'beltLay' && shotProfile(id).mech !== 'belt') continue;
          // a straight-pull bolt has no lift / turn-down
          if (STRAIGHT_PULL.has(id) && (c === 'boltLift' || c === 'boltLock')) continue;
          expect(cueEvents(id, c).length, `${id}: cue ${c}`).toBeGreaterThan(0);
          // ... and was prepared with the gun (no synchronous render on the first reload)
          for (const e of cueEvents(id, c)) expect(prepared(id).has(e.ev), `${id}: ${c} -> ${e.ev} not prepared`).toBe(true);
        }
        // a full reload is never one sound: it is spread over the animation
        const kinds = new Set(cues.map(([, c]) => c));
        expect(kinds.size, id).toBeGreaterThanOrEqual(2);
      }
    }
  }, 60000);

  it('revolvers never use magazine or rifle sounds; magazine guns never use cylinder sounds', () => {
    for (const id of REVOLVER_IDS) for (const ev of weaponFoley(id)) expect(ev.startsWith('mag') || ev.startsWith('charge') || ev.startsWith('bolt'), `${id}: ${ev}`).toBe(false);
    for (const id of ['ranger', 'ak47', 'viper', 'grinder']) for (const ev of weaponFoley(id)) expect(['cylOpen', 'cylClose', 'ejectRod', 'spin'].includes(ev), `${id}: ${ev}`).toBe(false);
  });

  it('hand-cycled actions cue their mechanism after every shot, matching the third-person script', () => {
    for (const id of WEAPON_IDS.filter((w) => ['pump', 'bolt', 'lever'].includes(handling(w)))) {
      const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
      vm.setWeapon(id, 0);
      run(vm, 0.5);
      vm.fire(WEAPONS[id].recoil, 3);
      const cues = run(vm, 1.6).map(([, c]) => c);
      expect(cues, id).toEqual(cycleScript(id).map(([, c]) => c));
    }
  });

  it('switching cues the old gun going away and the new one coming up; inspecting handles the gun', () => {
    const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
    vm.setWeapon('ranger', 0);
    run(vm, 0.5);
    vm.switchTo('trench', 0);
    expect(run(vm, 0.8)).toEqual([['ranger', 'holster'], ['trench', 'draw']]);
    vm.inspect();
    const ins = run(vm, 3).map(([, c]) => c);
    expect(ins.length).toBeGreaterThanOrEqual(3);
    expect(ins.every((c) => c === 'handle' || c === 'magTap')).toBe(true);
  });

  it('an interrupted reload stops cueing', () => {
    const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
    vm.setWeapon('ak47', 0);
    run(vm, 0.5);
    vm.setAmmo(0);
    vm.reload(2.6, false, 30);
    const before = run(vm, 0.9).map(([, c]) => c);
    vm.cancelReload();
    const after = run(vm, 2.5).map(([, c]) => c);
    expect(before.length).toBeGreaterThan(0);
    expect(after).toEqual([]);
  });

  it('a reload the server finishes while the animation lags behind still plays its last sounds, quickly', () => {
    const D = 2.8;
    for (const id of ['ak47', 'longshot', 'garrison', 'drifter', 'undertaker', 'thumper', 'trench', 'grinder']) {
      const full = (() => {
        const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
        vm.setWeapon(id, 0); run(vm, 0.5); vm.setAmmo(0);
        vm.reload(D, false, 6);
        return run(vm, D + 0.3).map(([, c]) => c);
      })();
      const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
      vm.setWeapon(id, 0); run(vm, 0.5); vm.setAmmo(0);
      vm.reload(D, false, 6);
      // slow frames: the animation is ~0.45 s behind when the server says it is done
      const got = run(vm, D - 0.45).map(([, c]) => c);
      vm.finishReload();
      got.push(...run(vm, 0.25).map(([, c]) => c));
      expect(got, id).toEqual(full);
      expect(vm.reloading, id).toBe(false);
    }
    // far behind (e.g. a shell load stopped by firing): cut like an interruption
    const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
    vm.setWeapon('ak47', 0); run(vm, 0.5); vm.setAmmo(0);
    vm.reload(2.6, false, 30);
    run(vm, 0.9);
    vm.finishReload();
    expect(run(vm, 2.5)).toEqual([]);
  });

  it('the reload follows real time through clamped (slow) frames', () => {
    const vm = new Viewmodel(M, new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10), 'kade');
    vm.setWeapon('ak47', 0); run(vm, 0.5); vm.setAmmo(0);
    vm.reload(2.4, false, 30);
    // 8 fps: dt clamped to 0.1 for motion, 0.125 s of real time per frame
    for (let i = 0; i < Math.ceil(2.4 / 0.125) + 1; i++) { vm.update(0.1, idle, 0.125); vm.takeCues(); vm.takeEjects(); }
    expect(vm.reloading).toBe(false);
  });

  it('third-person reload scripts exist for every weapon, in order, inside the reload', () => {
    for (const id of WEAPON_IDS) for (const empty of [true, false]) {
      const s = reloadScript(id, empty, 4);
      expect(s.length, id).toBeGreaterThan(0);
      for (let i = 0; i < s.length; i++) {
        expect(s[i][0], id).toBeGreaterThan(0);
        expect(s[i][0], id).toBeLessThan(1);
        if (i) expect(s[i][0], id).toBeGreaterThanOrEqual(s[i - 1][0]);
        expect(cueEvents(id, s[i][1]).length, `${id}: ${s[i][1]}`).toBeGreaterThan(0);
      }
    }
  });
});
