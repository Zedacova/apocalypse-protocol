import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HUMAN_DIMS } from '../src/shared/body';
import { TICK_DT } from '../src/shared/constants';
import { DANCES, DANCE_JOINTS, DANCE_LEASH, NO_DANCE, validDance, zombieDance } from '../src/shared/dances';
import { PHASE_ACTIVE, PS_ALIVE } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';
import { validateClientMsg } from '../src/shared/validate';
import { decodeDance, poseDance, type DanceClip } from '../src/client/render/dance';
import { skeleton, type Rig } from '../src/client/render/rig';
import { DanceWheel } from '../src/client/ui/DanceWheel';

const clip = (id: string): DanceClip => {
  const b = readFileSync(new URL(`../src/client/assets/dances/${id}.bin`, import.meta.url));
  return decodeDance(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const STRIDE = 3 + DANCE_JOINTS.length * 4;
const quat = (c: DanceClip, f: number, j: number) => {
  const o = 4 + f * STRIDE + 3 + j * 4;
  return new THREE.Quaternion(c.data[o] / 32767, c.data[o + 1] / 32767, c.data[o + 2] / 32767, c.data[o + 3] / 32767);
};
const unit = (q: THREE.Quaternion) => q.clone().normalize();
const angle = (a: THREE.Quaternion, b: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(unit(a).dot(unit(b)))));

describe('dance clips', () => {
  it('every dance has a well-formed clip', () => {
    expect(DANCES.length).toBe(5);
    for (const d of DANCES) {
      const c = clip(d.id);
      expect(c.fps).toBe(30);
      expect(c.frames).toBeGreaterThanOrEqual(30);
      expect(c.duration).toBeGreaterThan(0.9);
    }
  });

  it('rotations are unit quaternions and move smoothly from frame to frame', () => {
    for (const d of DANCES) {
      const c = clip(d.id);
      let worst = 0;
      for (let f = 0; f < c.frames; f++) {
        for (let j = 0; j < DANCE_JOINTS.length; j++) {
          const q = quat(c, f, j);
          expect(Math.abs(q.length() - 1)).toBeLessThan(0.002);
          worst = Math.max(worst, angle(q, quat(c, (f + 1) % c.frames, j)));
        }
      }
      // fastest joint step, including the loop seam (the breakdance spins are the quickest)
      expect(worst, d.id).toBeLessThan(0.9);
    }
  });

  it('the hips stay over the spot: no drift across the loop', () => {
    for (const d of DANCES) {
      const c = clip(d.id);
      for (let f = 0; f < c.frames; f++) {
        const o = 4 + f * STRIDE;
        // offsets in 1/10000 of the leg length
        expect(Math.hypot(c.data[o], c.data[o + 2]) / 10000, d.id).toBeLessThan(1.2);
        expect(c.data[o + 1] / 10000, d.id).toBeGreaterThan(-1);
      }
    }
  });

  it('rejects a corrupted clip', () => {
    const b = new Int16Array([2, 1, 30, 15]);
    expect(() => decodeDance(b.buffer)).toThrow();
  });

  it('poses a rig exactly on a frame and blends with a weight', () => {
    const c = clip('silly');
    const { root, joints } = skeleton(HUMAN_DIMS);
    const rig = { root, joints, dims: HUMAN_DIMS, scale: 1, eyes: [], limbs: { head: [], armL: [], armR: [], legL: [], legR: [] } } as Rig;
    poseDance(rig, c, 10 / 30);
    for (let j = 0; j < DANCE_JOINTS.length; j++) expect(angle(joints[DANCE_JOINTS[j]].quaternion, quat(c, 10, j))).toBeLessThan(1e-3);
    const legH = HUMAN_DIMS.thigh + HUMAN_DIMS.shin;
    expect(joints.hips.position.y).toBeCloseTo(legH + (c.data[4 + 10 * STRIDE + 1] / 10000) * legH, 4);
    // looping: one full period later is the same pose
    const before = joints.spine.quaternion.clone();
    poseDance(rig, c, 10 / 30 + c.duration);
    expect(angle(before, joints.spine.quaternion)).toBeLessThan(1e-3);
    // half weight lands between the rest pose and the frame
    for (const j of DANCE_JOINTS) joints[j].quaternion.identity();
    poseDance(rig, c, 10 / 30, 0.5);
    const full = quat(c, 10, DANCE_JOINTS.indexOf('shoulderL'));
    const half = joints.shoulderL.quaternion;
    expect(angle(half, new THREE.Quaternion())).toBeCloseTo(angle(full, new THREE.Quaternion()) / 2, 2);
  });
});

describe('dance choice', () => {
  it('only the listed dances are valid', () => {
    expect(DANCES.every((_, i) => validDance(i))).toBe(true);
    for (const bad of [-1, 5, 1.5, NaN, '1', null]) expect(validDance(bad)).toBe(false);
  });

  it('the server accepts a dance or a stop and nothing else', () => {
    expect(validateClientMsg({ t: 'emote', d: 3 })).toEqual({ t: 'emote', d: 3 });
    expect(validateClientMsg({ t: 'emote', d: NO_DANCE })).toEqual({ t: 'emote', d: NO_DANCE });
    for (const d of [5, -2, 0.5, '2', undefined]) expect(validateClientMsg({ t: 'emote', d })).toBeNull();
    // extra fields are dropped
    expect(validateClientMsg({ t: 'emote', d: 1, x: 'junk' })).toEqual({ t: 'emote', d: 1 });
  });

  it('the wheel picks the slice the mouse points at', () => {
    expect(DanceWheel.pick(0, 0)).toBe(-1);
    expect(DanceWheel.pick(5, -10)).toBe(-1);
    expect(DanceWheel.pick(0, -100)).toBe(0); // up
    for (let i = 0; i < DANCES.length; i++) {
      const a = DanceWheel.angleOf(i);
      expect(DanceWheel.pick(Math.sin(a) * 80, -Math.cos(a) * 80)).toBe(i);
    }
  });

  it('zombies get a random dance that is the same everywhere', () => {
    const seen = new Set<number>();
    for (let id = 1; id <= 200; id++) {
      const z = zombieDance(id);
      expect(z).toEqual(zombieDance(id));
      expect(validDance(z.dance)).toBe(true);
      expect(z.offset).toBeGreaterThanOrEqual(0);
      expect(z.offset).toBeLessThan(1);
      seen.add(z.dance);
    }
    expect(seen.size).toBe(DANCES.length);
    // neighbouring ids do not march in step
    const run = Array.from({ length: 20 }, (_, i) => zombieDance(i + 1).dance);
    expect(new Set(run).size).toBeGreaterThan(2);
  });
});

describe('dancing in the simulation (authoritative)', () => {
  function setup(players = 2) {
    const list = Array.from({ length: players }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));
    const s = new Simulation({ seed: 'dance', economy: 'individual', difficulty: 'normal' }, list);
    s.phase = PHASE_ACTIVE; s.toSpawn = 0; s.enemies.length = 0;
    for (let i = 0; i < 20; i++) s.step(TICK_DT);
    return s;
  }
  const snapOf = (s: Simulation, id: number) => s.snapshot().players.find((p) => p.id === id)!;
  let seq = 0;
  const move = (s: Simulation, id: number, dx: number, dz: number, extra: Partial<{ sprint: boolean; ads: boolean; y: number }> = {}) => {
    const p = s.players.get(id)!;
    s.step(0.1);
    s.handle(id, { t: 'input', seq: ++seq, x: p.x + dx, y: extra.y ?? p.y, z: p.z + dz, yaw: 0.5, pitch: 0, crouch: false, sprint: !!extra.sprint, ads: !!extra.ads });
  };

  it('a dance is shared with everyone, with the time it began', () => {
    const s = setup();
    s.handle(1, { t: 'emote', d: 2 });
    const a = snapOf(s, 1);
    expect(a.emo).toBe(2);
    expect(a.emt).toBeCloseTo(s.time, 3);
    expect(snapOf(s, 2).emo).toBe(NO_DANCE);
    // standing still (tiny jitter) keeps dancing
    move(s, 1, 0.05, 0);
    expect(snapOf(s, 1).emo).toBe(2);
    // pressing B again
    s.handle(1, { t: 'emote', d: NO_DANCE });
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
  });

  it('walking away, sprinting or aiming ends the dance', () => {
    const s = setup();
    s.handle(1, { t: 'emote', d: 0 });
    move(s, 1, DANCE_LEASH + 0.1, 0);
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
    s.handle(1, { t: 'emote', d: 0 });
    move(s, 1, 0, 0, { sprint: true });
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
    s.handle(1, { t: 'emote', d: 0 });
    move(s, 1, 0, 0, { ads: true });
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
  });

  it('shooting, reloading, switching, using, knifing and grenades end the dance', () => {
    const msgs = [
      { t: 'fire', slot: 0, ox: 0, oy: 1.6, oz: 0, dx: 0, dy: 0, dz: -1 },
      { t: 'reload' },
      { t: 'switch', slot: 0 },
      { t: 'use', kind: 'door', id: 0 },
      { t: 'melee', dx: 0, dz: -1 },
      { t: 'grenade', ox: 0, oy: 1.6, oz: 0, dx: 0, dy: 0, dz: -1 },
      { t: 'revive', target: 2 },
    ] as const;
    for (const m of msgs) {
      const s = setup();
      s.handle(1, { t: 'emote', d: 4 });
      s.handle(1, m as never);
      expect(snapOf(s, 1).emo, m.t).toBe(NO_DANCE);
    }
    // letting go of a revive (target -1) is not an action
    const s = setup();
    s.handle(1, { t: 'emote', d: 4 });
    s.handle(1, { t: 'revive', target: -1 });
    expect(snapOf(s, 1).emo).toBe(4);
  });

  it('going down ends it, and only a player on their feet can dance', () => {
    const s = setup();
    s.handle(1, { t: 'emote', d: 1 });
    const p = s.players.get(1)!;
    s.downPlayer(p);
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
    s.handle(1, { t: 'emote', d: 1 });
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
    expect(p.state).not.toBe(PS_ALIVE);
  });

  it('a bad dance number is ignored and starting a dance cancels a reload', () => {
    const s = setup();
    s.handle(1, { t: 'emote', d: 99 });
    expect(snapOf(s, 1).emo).toBe(NO_DANCE);
    const p = s.players.get(1)!;
    p.weapons[p.slot].mag = 0;
    s.handle(1, { t: 'reload' });
    expect(snapOf(s, 1).rl).toBeGreaterThan(0);
    s.handle(1, { t: 'emote', d: 3 });
    expect(snapOf(s, 1).rl).toBe(0);
    expect(snapOf(s, 1).emo).toBe(3);
  });
});
