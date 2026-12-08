// First-person animation: sight alignment, continuity (no teleports), cue timing at any frame rate,
// interruptions, and the body-motion layer.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/shared/weapons';
import { Viewmodel, type VmInput } from '../src/client/render/Viewmodel';
import { VmMotion, Spring, type MotionInput } from '../src/client/render/vmMotion';
import type { buildWeapon } from '../src/client/render/weaponModels';

const std = () => new THREE.MeshStandardMaterial();
const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (t[k] = std())),
}) as never;

type Model = ReturnType<typeof buildWeapon>;
const idle: VmInput = { ads: 0, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 };
const IDS = Object.keys(WEAPONS);
/** owners of the character-locked guns */
const OWNER: Record<string, 'kade' | 'ossian' | 'marlow' | 'vega'> = { wraith: 'ossian', lancet: 'marlow' };

function vmFor(id: string) {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
  const vm = new Viewmodel(M, cam, OWNER[id] ?? 'kade');
  vm.setWeapon(id, 0);
  for (let i = 0; i < 90; i++) vm.update(1 / 60, idle);
  const priv = vm as unknown as { model: Model; pivot: THREE.Group; inner: THREE.Group; handL: THREE.Object3D; handR: THREE.Object3D };
  return { vm, ...priv };
}
/** weapon space → camera space (the viewmodel root rides the camera) */
function toCam(v: { pivot: THREE.Group; inner: THREE.Group }, p: THREE.Vector3) {
  v.pivot.updateMatrix(); v.inner.updateMatrix();
  return p.clone().applyMatrix4(v.inner.matrix).applyMatrix4(v.pivot.matrix);
}
function snap(v: { pivot: THREE.Group; handL: THREE.Object3D; handR: THREE.Object3D }) {
  return { p: v.pivot.position.clone(), r: new THREE.Vector3(v.pivot.rotation.x, v.pivot.rotation.y, v.pivot.rotation.z), l: v.handL.position.clone(), h: v.handR.position.clone() };
}
function durOf(id: string) { const d = WEAPONS[id]; return d.shellReload ? 0.35 + d.shellReload * 3 : d.reload; }

describe('ADS: the sight line is the screen centre', () => {
  it.each(IDS)('%s: rear and front sight on the camera axis at full aim, the bore parallel to the view', (id) => {
    const v = vmFor(id);
    for (let i = 0; i < 240; i++) v.vm.update(1 / 120, { ...idle, ads: 1 });
    const s = v.model.sight;
    const rear = toCam(v, new THREE.Vector3(0, s.y, s.zRear));
    const front = toCam(v, new THREE.Vector3(0, s.y, s.zFront));
    // breathing and tremor are kept to a few tenths of a millimetre on the sight
    expect(Math.hypot(rear.x, rear.y)).toBeLessThan(0.0015);
    expect(Math.hypot(front.x, front.y)).toBeLessThan(0.0025);
    // the eye sits behind the rear sight at the eye relief
    expect(rear.z).toBeCloseTo(-s.relief, 2);
    // angular error of the sight line below a quarter of a degree: the shot (camera ray) lands on the dot
    const dir = front.clone().sub(rear).normalize();
    expect(Math.acos(Math.min(1, -dir.z)) * 180 / Math.PI).toBeLessThan(0.25);
  });

  it('walking while aimed keeps the sight within a small, smooth wander', () => {
    const v = vmFor('ak47');
    let worst = 0;
    for (let i = 0; i < 480; i++) {
      v.vm.update(1 / 120, { ...idle, ads: 1, speed: 3, velZ: 3, gaitPhase: i / 120 * 8.4 });
      if (i > 240) { const r = toCam(v, new THREE.Vector3(0, v.model.sight.y, v.model.sight.zRear)); worst = Math.max(worst, Math.hypot(r.x, r.y)); }
    }
    expect(worst).toBeGreaterThan(0.0002); // the step is felt
    expect(worst).toBeLessThan(0.006); // but the dot stays on the target
  });
});

/** a scripted session: every action, cut short and chained, as a player would */
function session(id: string, dt: number) {
  const v = vmFor(id);
  const dur = durOf(id), shell = !!WEAPONS[id].shellReload, other = id === 'warden' ? 'ak47' : 'warden';
  const steps: [number, VmInput, (() => void)?][] = [
    [0.8, { ...idle, speed: 4.6, velZ: 4.6 }],
    [0.25, { ...idle, speed: 4.6, velX: 4.6 }],
    [1.0, { ...idle, sprint: true, speed: 7, velZ: 7 }],
    [0.4, { ...idle, speed: 0 }],
    [0.35, { ...idle, ads: 1 }],
    [0.3, { ...idle, ads: 1 }, () => v.vm.fire(WEAPONS[id].recoil, 5)],
    [0.3, { ...idle, lookDX: 30, lookDY: -8 }],
    [0.6, { ...idle, crouch: true }],
    [0.4, { ...idle, grounded: false, vy: -6 }],
    [0.3, idle, () => v.vm.land(6)],
    [dur * 0.45, idle, () => { v.vm.setAmmo(0); v.vm.reload(dur, shell, 3); }],
    [0.5, idle, () => v.vm.switchTo(other, 0)], // switch away mid-reload
    [0.6, idle, () => v.vm.switchTo(id, 0)],
    [0.45, idle, () => v.vm.inspect()],
    [0.3, idle, () => v.vm.fire(WEAPONS[id].recoil, 5)], // fire out of the inspect
    [dur + 0.3, idle, () => { v.vm.setAmmo(0); v.vm.reload(dur, shell, 3); }],
    [0.5, { ...idle, ads: 1 }],
  ];
  let maxP = 0, maxR = 0, maxH = 0, nan = false;
  let prev = snap(v);
  let si = -1, ads = 0;
  const where: string[] = [];
  for (const [sec, inp, start] of steps) {
    si++;
    start?.();
    for (let t = 0; t < sec; t += dt) {
      ads += (inp.ads - ads) * Math.min(1, dt * 11); // the game eases the aim (Game: adsRate)
      v.vm.update(dt, { ...inp, ads }); v.vm.takeCues(); v.vm.takeEjects();
      const s = snap(v);
      if (![s.p, s.r, s.l, s.h].every((q) => Number.isFinite(q.x + q.y + q.z))) nan = true;
      const a = s.p.distanceTo(prev.p) / dt, b = s.r.distanceTo(prev.r) / dt, c = Math.max(s.l.distanceTo(prev.l), s.h.distanceTo(prev.h)) / dt;
      if (process.env.DIAG && (a > 6 || b > 30 || c > 10)) where.push(`${id} step ${si} t=${t.toFixed(3)} p=${a.toFixed(1)} r=${b.toFixed(1)} h=${c.toFixed(1)}`);
      maxP = Math.max(maxP, a); maxR = Math.max(maxR, b); maxH = Math.max(maxH, c);
      prev = s;
    }
  }
  if (where.length) console.log(where.slice(0, 12).join('\n'));
  return { maxP, maxR, maxH, nan };
}

describe('continuity: no teleports through any chain of actions', () => {
  it.each(IDS)('%s', (id) => {
    const r = session(id, 1 / 120);
    expect(r.nan).toBe(false);
    // speeds, not steps: a hand-held gun never moves faster than a fast hand (m/s, rad/s)
    // (before the guard, choreography seams moved the hands at 20–95 m/s: one-frame jumps)
    expect(r.maxP).toBeLessThan(6);
    expect(r.maxR).toBeLessThan(30);
    expect(r.maxH).toBeLessThan(10);
  });
});

describe('cues: one each, in the same order, at any frame rate (slow motion included)', () => {
  const pick = ['ak47', 'warden', 'breacher', 'longshot', 'marshal', 'lancet', 'requiem', 'garrison', 'undertaker', 'thumper', 'bazooka', 'ferryman', 'vanguard'].filter((id) => WEAPONS[id]);
  function cues(id: string, dt: number) {
    const v = vmFor(id);
    const dur = durOf(id);
    v.vm.setAmmo(0); v.vm.reload(dur, !!WEAPONS[id].shellReload, 3);
    const out: string[] = [];
    for (let t = 0; t < dur + 0.5; t += dt) { v.vm.update(dt, idle); out.push(...v.vm.takeCues().map((c) => c.join(':'))); }
    return out;
  }
  it.each(pick)('%s', (id) => {
    const normal = cues(id, 1 / 60);
    expect(normal.length).toBeGreaterThan(1);
    expect(cues(id, 1 / 600)).toEqual(normal); // 10x slow motion
    expect(cues(id, 1 / 20)).toEqual(normal); // a slow machine
  });
});

describe('logic and animation stay in step', () => {
  it('a gun being drawn is busy until it is up; the switch completes in its time', () => {
    const v = vmFor('ak47');
    v.vm.switchTo('warden', 0);
    let t = 0;
    while (v.vm.busy && t < 3) { v.vm.update(1 / 120, idle); t += 1 / 120; }
    expect(t).toBeGreaterThan(0.25);
    expect(t).toBeLessThan(1.6);
    expect(v.vm.modelId).toBe('warden');
  });
  it('a reload cancelled half way returns the magazine to the gun and the hands to the grip, smoothly', () => {
    const v = vmFor('ak47');
    const rest = snap(v);
    v.vm.setAmmo(0); v.vm.reload(durOf('ak47'), false);
    for (let i = 0; i < 120 * durOf('ak47') * 0.4; i++) v.vm.update(1 / 120, idle);
    v.vm.cancelReload();
    let prev = snap(v), worst = 0;
    for (let i = 0; i < 120; i++) { v.vm.update(1 / 120, idle); const s = snap(v); worst = Math.max(worst, s.l.distanceTo(prev.l)); prev = s; }
    expect(worst).toBeLessThan(0.04); // glides back (no snap)
    expect(prev.l.distanceTo(rest.l)).toBeLessThan(0.03);
    expect(v.model.mag!.visible).toBe(true);
    expect(v.model.mag!.position.distanceTo(v.model.mag!.userData.rest as THREE.Vector3)).toBeLessThan(0.001);
  });
  it('the old magazine leaves in the support hand, the pistol magazine falls free (accelerating)', () => {
    const a = vmFor('ak47'); const dA = durOf('ak47');
    a.vm.setAmmo(5); a.vm.reload(dA, false);
    let carried = 0;
    for (let t = 0; t < dA; t += 1 / 120) {
      a.vm.update(1 / 120, idle);
      if (a.model.mag!.visible) {
        a.model.mag!.updateWorldMatrix(true, false); a.handL.updateWorldMatrix(true, false);
        const off = a.model.mag!.getWorldPosition(new THREE.Vector3()).distanceTo(a.handL.getWorldPosition(new THREE.Vector3()));
        if (t / dA > 0.37 && t / dA < 0.43 && off < 0.16) carried++;
      }
    }
    expect(carried).toBeGreaterThan(3);
    const p = vmFor('marshal'); const dP = durOf('marshal');
    p.vm.setAmmo(0); p.vm.reload(dP, false);
    const drops: number[] = [];
    for (let t = 0; t < dP * 0.27; t += 1 / 120) { p.vm.update(1 / 120, idle); drops.push(p.model.mag!.position.distanceTo(p.model.mag!.userData.rest as THREE.Vector3)); }
    const n = drops.length, v1 = drops[Math.floor(n * 0.5)] - drops[Math.floor(n * 0.5) - 1], v2 = drops[n - 1] - drops[n - 2];
    expect(v2).toBeGreaterThan(v1 * 1.3); // gravity: it speeds up as it falls
  });
  it('rapid fire climbs and settles back; a single shot does not leave the gun off its rest', () => {
    const v = vmFor('ak47');
    const rest = snap(v);
    for (let k = 0; k < 12; k++) { v.vm.fire(WEAPONS.ak47.recoil, 20); for (let i = 0; i < 12; i++) v.vm.update(1 / 120, idle); }
    const climbed = snap(v).r.x - rest.r.x;
    expect(climbed).toBeGreaterThan(0.01);
    for (let i = 0; i < 240; i++) v.vm.update(1 / 120, idle);
    expect(Math.abs(snap(v).r.x - rest.r.x)).toBeLessThan(climbed * 0.2);
  });
});

describe('handgun sprint', () => {
  /** screen position (NDC, fov 58, 16:9) of a camera-space point */
  const ndc = (v: THREE.Vector3) => { const t = Math.tan(29 * Math.PI / 180); return [v.x / -v.z / (t * 16 / 9), v.y / -v.z / t]; };
  it.each(['warden', 'marshal', 'undertaker'])('%s: high ready in view, the free hand lets go and pumps, back on the gun after', (id) => {
    const v = vmFor(id);
    const onGun = snap(v).l.clone();
    const ys: number[] = [];
    let muzzleUp = 0, ph = 0, apart = Infinity;
    for (let i = 0; i < 240; i++) {
      ph += 11.5 / 120;
      v.vm.update(1 / 120, { ...idle, sprint: true, speed: 7, velZ: 7, gaitPhase: ph });
      if (i > 120) {
        ys.push(v.handL.position.y);
        apart = Math.min(apart, v.handL.position.distanceTo(v.handR.position));
        const s = v.model.sight;
        const rear = toCam(v, new THREE.Vector3(0, s.y, s.zRear)), front = toCam(v, new THREE.Vector3(0, s.y, s.zFront));
        const [x, y] = ndc(rear);
        expect(Math.abs(x)).toBeLessThan(0.9); // the gun stays on screen (it used to sink out of the frame)
        expect(y).toBeGreaterThan(-0.85);
        muzzleUp = Math.max(muzzleUp, front.y - rear.y);
      }
    }
    expect(muzzleUp).toBeGreaterThan(0.01); // carried muzzle-up
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.15); // the free arm pumps with the stride
    expect(apart).toBeGreaterThan(0.1); // off the gun the whole time
    for (let i = 0; i < 120; i++) v.vm.update(1 / 120, idle);
    expect(snap(v).l.distanceTo(onGun)).toBeLessThan(0.01); // and back on the grip once the sprint ends
  });
});

describe('body motion layer', () => {
  const base: MotionInput = { dt: 1 / 120, ads: 0, sprint: false, speed: 0, velX: 0, velZ: 0, vy: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0, gaitPhase: 0, busy: false };
  it('springs settle on their target with the damping asked for', () => {
    const s = new Spring();
    let over = 0;
    for (let i = 0; i < 240; i++) { s.step(1, 1 / 120, 4, 0.5); over = Math.max(over, s.x - 1); }
    expect(s.x).toBeCloseTo(1, 3);
    expect(over).toBeGreaterThan(0.05); // underdamped: overshoot
    const c = new Spring(); let o2 = 0;
    for (let i = 0; i < 240; i++) { c.step(1, 1 / 120, 4, 1); o2 = Math.max(o2, c.x - 1); }
    expect(o2).toBeLessThan(0.002); // critical: none
  });
  it('idle breathes; walking bobs more; aiming calms both; the result is frame-rate independent', () => {
    const amp = (o: Partial<MotionInput>, dt: number) => {
      const m = new VmMotion(); m.setWeapon('rifle', [0, 0, 0, 0, 0, 0]);
      let lo = Infinity, hi = -Infinity, ph = 0;
      for (let t = 0; t < 6; t += dt) {
        ph += dt * 8.4 * Math.min(1, (o.speed ?? 0) / 3);
        const r = m.update({ ...base, ...o, dt, gaitPhase: ph });
        if (t > 2) { lo = Math.min(lo, r.p[1]); hi = Math.max(hi, r.p[1]); }
      }
      return hi - lo;
    };
    const still = amp({}, 1 / 120), walk = amp({ speed: 4.6, velZ: 4.6 }, 1 / 120), aimed = amp({ speed: 4.6, velZ: 4.6, ads: 1 }, 1 / 120);
    expect(still).toBeGreaterThan(0.0005);
    expect(walk).toBeGreaterThan(still * 2);
    expect(aimed).toBeLessThan(walk * 0.3);
    expect(amp({ speed: 4.6, velZ: 4.6 }, 1 / 30)).toBeCloseTo(walk, 2);
  });
  it('mouse inertia lags and is bounded: a flick never throws the gun off screen', () => {
    const m = new VmMotion(); m.setWeapon('lmg', [0, 0, 0, 0, 0, 0]);
    let worst = 0;
    for (let i = 0; i < 120; i++) { const r = m.update({ ...base, lookDX: 400, lookDY: -300 }); worst = Math.max(worst, Math.abs(r.r[0]), Math.abs(r.r[1])); }
    expect(worst).toBeGreaterThan(0.01);
    expect(worst).toBeLessThan(0.2);
  });
});
