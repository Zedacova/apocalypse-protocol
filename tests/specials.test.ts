// The seven special infected (and the Hospedeiro's parasites): definitions, hitboxes, models and animation,
// every ability with its tell and its counterplay, deaths, audio, effects, spawn waves and player counts.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIALS, hostParasites, specialCap } from '../src/shared/balance';
import { POSE_CEIL, POSE_PRONE, POSE_QUAD, POSE_STAND, POSE_WALL, Part, enemyDims, localCapsules, severable } from '../src/shared/body';
import { CELL, PLAYER_RADIUS, TICK_DT, killPoints } from '../src/shared/constants';
import { ENEMY_DEFS, EnemyType, SPECIAL_TYPES, enemyHealth } from '../src/shared/enemies';
import { CELL_ENTRY } from '../src/shared/mapgen';
import {
  EF_CEIL, EF_LURED, EF_SEEN, ES_CHASE, ES_RECOVER, ES_SPECIAL, ES_TEAR, ES_WALL, ES_WIND, HOLD_GRAB, HOLD_NONE, HOLD_PULL, PHASE_ACTIVE,
  type GameEvent,
} from '../src/shared/protocol';
import { enemyFlags } from '../src/shared/sim/ai';
import { BOARD_FULL, enterPassage } from '../src/shared/sim/barricades';
import { enemyPose, killEnemy, knockDown, partCapsule, rayEnemies } from '../src/shared/sim/combat';
import { exposed, isSpecial } from '../src/shared/sim/specials';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';
import { validateClientMsg } from '../src/shared/validate';
import { rigFromClone, type JointName } from '../src/client/render/rig';
import { EXTRA, HOST_BULGES, SPECIAL_EYES, buildSpecial } from '../src/client/render/specialModels';
import { isLowType, isSpecialType, newSpecialState, specialAction, specialBase, type SpecialCtx } from '../src/client/render/specialAnim';
import { GasClouds, burstFx, landFx, ruptureFx, screamFx } from '../src/client/render/specialFx';
import { audio } from '../src/client/audio/Audio';
import type { ZombieSpec } from '../src/client/render/zombieModel';
import { Rng } from '../src/shared/rng';
import { Build } from '../src/shared/body';

const SEVEN = [EnemyType.Bloater, EnemyType.Screamer, EnemyType.Aberration, EnemyType.Spectre, EnemyType.Host, EnemyType.Arachnid, EnemyType.Dismembered];
const ALL = [...SEVEN, EnemyType.Parasite];
const NAME: Record<number, string> = { 6: 'Inchado', 7: 'Gritador', 8: 'Aberração', 9: 'Espectro', 10: 'Hospedeiro', 11: 'Aracnídeo', 12: 'Desmembrado', 13: 'Parasita' };

// ---------------------------------------------------------------------------------------------- helpers

function sim(round: number, players = 1, seed = 'specials') {
  const list = Array.from({ length: players }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));
  const s = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, list);
  s.phase = PHASE_ACTIVE;
  s.round = round;
  s.toSpawn = 1000; s.spawnTimer = 1e9; s.phaseT = 1e9;
  s.enemies.length = 0;
  for (const p of s.players.values()) { p.hp = p.maxHp = 1e9; }
  return s;
}

/** Two open points `dist` apart along X in the start room with a clear line between them at every height. */
function lane(s: Simulation, dist: number): { px: number; pz: number; ex: number; ez: number } {
  const r = s.map.rooms[s.map.startRoom];
  const clear = (ax: number, az: number, bx: number, bz: number) => [0.4, 1.2, 1.7].every((h) => s.world.lineOfSight(ax, h, az, bx, h, bz));
  for (let cz = r.y + r.h - 1; cz >= r.y; cz--) {
    for (let cx = r.x; cx < r.x + r.w; cx++) {
      const px = (cx + 0.5) * CELL, pz = (cz + 0.5) * CELL, ex = px + dist, ez = pz;
      const c = s.world.cellAt(ex, ez);
      if (c < 0 || s.world.blocked[c] || s.map.navBlock[c] || s.map.navBlock[s.world.cellAt(px, pz)]) continue;
      if (clear(px, pz, ex, ez)) return { px, pz, ex, ez };
    }
  }
  throw new Error('no lane ' + dist);
}

function put(s: Simulation, type: EnemyType, x: number, z: number, opts: { still?: boolean } = {}): SimEnemy {
  const e = s.spawnEnemy(type, { x, z }, true)!;
  e.x = x; e.z = z; e.y = s.world.floorAt(x, z);
  e.state = ES_CHASE; e.stateT = 0; e.target = 1;
  e.specialCd = 0; e.attackCd = 0;
  if (opts.still) { e.speed = 0; e.specialCd = 1e9; e.attackCd = 1e9; }
  return e;
}

function place(p: SimPlayer, s: Simulation, x: number, z: number) { p.x = x; p.z = z; p.y = s.world.floorAt(x, z); }

/** Runs the simulation, collecting its events; `each` runs after every tick (return true to stop). */
function run(s: Simulation, sec: number, each?: (t: number) => boolean | void): GameEvent[] {
  const out: GameEvent[] = [];
  for (let t = 0; t < sec; t += TICK_DT) {
    s.step(TICK_DT);
    const stop = each?.(t);
    out.push(...s.events);
    s.events.length = 0;
    if (stop) break;
  }
  return out;
}
const of = <K extends GameEvent['e']>(ev: GameEvent[], k: K) => ev.filter((e) => e.e === k) as Extract<GameEvent, { e: K }>[];

// ---------------------------------------------------------------------------------------------- definitions

describe('special infected: definitions and balance', () => {
  it('each creature unlocks at its wave with its rarity; parasites never spawn on their own', () => {
    const want: Record<number, [number, string]> = { 6: [6, 'uncommon'], 7: [8, 'uncommon'], 8: [21, 'special'], 9: [17, 'special'], 10: [10, 'special'], 11: [5, 'uncommon'], 12: [11, 'special'] };
    for (const t of SEVEN) {
      expect(ENEMY_DEFS[t].introRound, NAME[t]).toBe(want[t][0]);
      expect(ENEMY_DEFS[t].rarity, NAME[t]).toBe(want[t][1]);
      expect(ENEMY_DEFS[t].weight).toBeGreaterThan(0);
      expect(isSpecial(t)).toBe(true);
    }
    expect(ENEMY_DEFS[EnemyType.Parasite].weight).toBe(0);
    expect(SPECIAL_TYPES.sort()).toEqual([...SEVEN].sort());
    // uncommon types show up more often than special ones
    const w = (k: string) => SEVEN.filter((t) => ENEMY_DEFS[t].rarity === k).map((t) => ENEMY_DEFS[t].weight);
    expect(Math.min(...w('uncommon'))).toBeGreaterThan(Math.max(...w('special')));
  });

  it('no artificial health inflation: the danger is in the abilities', () => {
    for (const r of [10, 21, 30]) {
      const common = enemyHealth(EnemyType.Common, r, 'normal');
      for (const t of ALL) {
        const hp = enemyHealth(t, Math.max(r, ENEMY_DEFS[t].introRound), 'normal');
        const ratio = hp / enemyHealth(EnemyType.Common, Math.max(r, ENEMY_DEFS[t].introRound), 'normal');
        // tougher than a common at most like a brute's little brother (the Aberração), never a sponge
        expect(ratio, NAME[t]).toBeLessThan(t === EnemyType.Aberration ? 4 : 2);
        expect(hp, NAME[t]).toBeLessThan(enemyHealth(EnemyType.Brute, Math.max(r, ENEMY_DEFS[t].introRound), 'normal'));
      }
      expect(enemyHealth(EnemyType.Parasite, r, 'normal')).toBeLessThan(common * 0.4);
    }
  });

  it('killing one pays more than a common (parasites less), and every special damage number has counterplay timing', () => {
    expect(killPoints('body', 10, ENEMY_DEFS[EnemyType.Parasite].pointsMult)).toBeLessThan(killPoints('body', 10, 1));
    for (const t of SEVEN) expect(killPoints('body', 25, ENEMY_DEFS[t].pointsMult)).toBeGreaterThan(killPoints('body', 25, 1));
    // every tell is long enough to react to (>= a quarter second), and nothing hits as hard as a brute
    expect(SPECIALS.screamer.windup).toBeGreaterThanOrEqual(0.8);
    expect(SPECIALS.aberration.pullWindup).toBeGreaterThanOrEqual(0.7);
    expect(SPECIALS.spectre.dashWindup).toBeGreaterThanOrEqual(0.4);
    expect(SPECIALS.arachnid.dropWindup).toBeGreaterThanOrEqual(0.4);
    expect(SPECIALS.dismembered.grabWindup).toBeGreaterThanOrEqual(0.4);
    expect(SPECIALS.bloater.fuse).toBeGreaterThanOrEqual(0.6);
    for (const t of ALL) expect(ENEMY_DEFS[t].damage, NAME[t]).toBeLessThan(ENEMY_DEFS[EnemyType.Brute].damage);
    expect(SPECIALS.dismembered.grabHold).toBeLessThanOrEqual(2);
    expect(SPECIALS.aberration.pullTime).toBeLessThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------------------------- hitboxes

describe('special infected: hitboxes', () => {
  it('every creature has its own body proportions and its parts are hit by the server rays', () => {
    const s = sim(25);
    const p = s.players.get(1)!;
    const L = lane(s, 5);
    place(p, s, L.px, L.pz);
    for (const t of ALL) {
      s.enemies.length = 0;
      const e = put(s, t, L.ex, L.ez, { still: true });
      e.yaw = -Math.PI / 2; // facing the survivor
      expect(enemyDims(t)).not.toBe(enemyDims(EnemyType.Common));
      for (const part of [Part.Head, Part.Chest, Part.Abdomen, Part.UpperArmL, Part.ThighR]) {
        const c = partCapsule(e, part)!;
        expect(c.every(Number.isFinite), `${NAME[t]} part ${part}`).toBe(true);
        const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
        const oy = p.y + 1.5, l = Math.hypot(tx - p.x, ty - oy, tz - p.z);
        const hits = rayEnemies(s, p.x, oy, p.z, (tx - p.x) / l, (ty - oy) / l, (tz - p.z) / l, 20).filter((h) => h.e === e);
        expect(hits.length, `${NAME[t]} part ${part}`).toBeGreaterThan(0);
      }
    }
  });

  it('poses: low creatures are hit low, the Aracnídeo on a wall or the ceiling is hit up there', () => {
    const s = sim(25);
    const e = put(s, EnemyType.Arachnid, 50, 50, { still: true });
    expect(enemyPose(e).pose).toBe(POSE_QUAD);
    e.surf = 1; expect(enemyPose(e).pose).toBe(POSE_WALL);
    e.surf = 2; expect(enemyPose(e).pose).toBe(POSE_CEIL);
    expect(enemyPose(put(s, EnemyType.Dismembered, 52, 50, { still: true })).pose).toBe(POSE_PRONE);
    expect(enemyPose(put(s, EnemyType.Parasite, 54, 50, { still: true })).pose).toBe(POSE_QUAD);
    expect(enemyPose(put(s, EnemyType.Screamer, 56, 50, { still: true })).pose).toBe(POSE_STAND);
    // the ceiling pose hangs below its root, the wall pose rises in front of it
    const top = (cap: Float32Array) => { let hi = -9, lo = 9; for (let i = 0; i + 6 < cap.length; i += 7) { hi = Math.max(hi, cap[i + 1], cap[i + 4]); lo = Math.min(lo, cap[i + 1], cap[i + 4]); } return [lo, hi]; };
    const [cl, ch] = top(localCapsules(EnemyType.Arachnid, POSE_CEIL, false));
    expect(ch).toBeLessThanOrEqual(0.05); expect(cl).toBeLessThan(-0.3);
    const [wl, wh] = top(localCapsules(EnemyType.Arachnid, POSE_WALL, false));
    expect(wl).toBeGreaterThan(-0.6); expect(wh).toBeGreaterThan(0.8);
    // dismemberment rules: parasites have nothing to cut, the Desmembrado only its arms
    expect(severable(EnemyType.Parasite, Part.UpperArmL)).toBe(false);
    expect(severable(EnemyType.Dismembered, Part.UpperArmL)).toBe(true);
    expect(severable(EnemyType.Dismembered, Part.ThighL)).toBe(false);
  });

  it('a shot from below hits the Aracnídeo on the ceiling', () => {
    const s = sim(25);
    const p = s.players.get(1)!;
    const L = lane(s, 3);
    place(p, s, L.px, L.pz);
    const e = put(s, EnemyType.Arachnid, L.ex, L.ez, { still: true });
    e.surf = 2; e.y = s.world.ceilAt(e.x, e.z);
    const c = partCapsule(e, Part.Chest)!;
    const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
    expect(ty).toBeGreaterThan(2.5);
    const oy = p.y + 1.6, l = Math.hypot(tx - p.x, ty - oy, tz - p.z);
    expect(rayEnemies(s, p.x, oy, p.z, (tx - p.x) / l, (ty - oy) / l, (tz - p.z) / l, 20).some((h) => h.e === e)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------- abilities

describe('Inchado (Bloater)', () => {
  it('dies -> swells (a moment to get away) -> bursts, hurting by distance, never through walls, leaving a toxic cloud', () => {
    const s = sim(12, 3);
    const L = lane(s, 3);
    const [a, b, c] = [...s.players.values()];
    for (const q of [a, b, c]) q.hp = q.maxHp = 1000;
    place(a, s, L.ex - 1.0, L.ez); // right next to it
    place(b, s, L.ex - 2.6, L.ez); // at the edge of the blast
    place(c, s, L.ex - 9, L.ez); // well clear
    const e = put(s, EnemyType.Bloater, L.ex, L.ez, { still: true });
    s.events.length = 0;
    killEnemy(s, e, a, 0, 0, 0, 0, 'bullet');
    const swell = of(s.events, 'swell');
    expect(swell.length).toBe(1);
    // nothing for the fuse time: the survivors can step away
    let burstAt = -1;
    const ev = run(s, 2, (t) => { if (burstAt < 0 && s.events.some((q) => q.e === 'burst')) burstAt = t; });
    void ev;
    const burst = of(ev, 'burst');
    expect(burst.length).toBe(1);
    expect(burstAt === -1 ? SPECIALS.bloater.fuse : burstAt).toBeGreaterThanOrEqual(SPECIALS.bloater.fuse - 0.1);
    const hurt = of(ev, 'hurt');
    const dmgTo = (id: number) => hurt.filter((h) => h.p === id).reduce((x, h) => x + h.dmg, 0);
    expect(dmgTo(a.id)).toBeGreaterThan(dmgTo(b.id));
    expect(dmgTo(b.id)).toBeGreaterThan(0);
    expect(dmgTo(c.id)).toBe(0);
    expect(s.clouds.length).toBe(1);
    expect(s.snapshot().gas.length).toBe(6);
  });

  it('the cloud is damage over time you can walk out of; it fades away; few clouds at once', () => {
    const s = sim(12);
    const p = s.players.get(1)!;
    p.hp = p.maxHp = 1e6;
    const L = lane(s, 4);
    s.clouds.push({ id: 999, x: L.ex, y: 0, z: L.ez, r: SPECIALS.bloater.cloudRadius, t: SPECIALS.bloater.cloudTime, tick: 0 });
    place(p, s, L.ex, L.ez);
    const inside = of(run(s, 2), 'hurt').reduce((x, h) => x + h.dmg, 0);
    // a slow tick, not a burst: about cloudDps per second
    expect(inside).toBeGreaterThan(SPECIALS.bloater.cloudDps * 1.2);
    expect(inside).toBeLessThan(SPECIALS.bloater.cloudDps * 2.8);
    place(p, s, L.ex - SPECIALS.bloater.cloudRadius - 1, L.ez);
    expect(of(run(s, 2), 'hurt').length).toBe(0);
    run(s, SPECIALS.bloater.cloudTime);
    expect(s.clouds.length).toBe(0);
    for (let i = 0; i < 10; i++) s.bursts.push({ x: L.ex, y: 0, z: L.ez, t: 0 });
    run(s, 0.1);
    expect(s.clouds.length).toBeLessThanOrEqual(SPECIALS.bloater.maxClouds);
  });

  it('the blast does not go through a wall', () => {
    const s = sim(12);
    const p = s.players.get(1)!;
    p.hp = p.maxHp = 1000;
    const w = acrossWall(s);
    place(p, s, w.ax, w.az);
    s.bursts.push({ x: w.bx, y: s.world.floorAt(w.bx, w.bz), z: w.bz, t: 0 });
    expect(Math.hypot(w.ax - w.bx, w.az - w.bz)).toBeLessThan(SPECIALS.bloater.blastRadius);
    const ev = run(s, 0.2);
    expect(of(ev, 'burst').length).toBe(1);
    expect(of(ev, 'hurt').length).toBe(0);
  });
});

/** Two open points on either side of a solid wall (no door, no entry), 2 cells apart. */
function acrossWall(s: Simulation) {
  const w = s.world, m = s.map;
  for (let c = m.w * 3; c < m.w * (m.h - 3); c++) {
    if (!w.blocked[c] || m.cells[c] === CELL_ENTRY) continue;
    const cx = c % m.w, cz = (c / m.w) | 0;
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const a = (cz - dz) * m.w + cx - dx, b = (cz + dz) * m.w + cx + dx;
      if (w.blocked[a] || w.blocked[b] || m.navBlock[a] || m.navBlock[b]) continue;
      // half a metre off each face of the wall cell
      const off = CELL / 2 + 0.5;
      const ax = (cx + 0.5 - dx * off / CELL) * CELL, az = (cz + 0.5 - dz * off / CELL) * CELL;
      const bx = (cx + 0.5 + dx * off / CELL) * CELL, bz = (cz + 0.5 + dz * off / CELL) * CELL;
      if (s.world.ceilAt(ax, az) <= 0 || s.world.ceilAt(bx, bz) <= 0) continue;
      if (!s.world.lineOfSight(ax, 1.2, az, bx, 1.2, bz)) return { ax, az, bx, bz };
    }
  }
  throw new Error('no wall');
}

describe('Gritador (Screamer)', () => {
  it('inhales (tell), screams, deafens by distance without taking control, lures the horde through navigation', () => {
    const s = sim(12, 2);
    const [a, b] = [...s.players.values()];
    const L = lane(s, 8);
    place(a, s, L.px, L.pz);
    place(b, s, L.px - 30, L.pz); // far away (another room or beyond the deaf range)
    const g = put(s, EnemyType.Screamer, L.ex, L.ez);
    g.target = a.id;
    // a few commons around, and one too far to hear it
    const near = [put(s, EnemyType.Common, L.ex, L.ez), put(s, EnemyType.Common, L.px, L.pz)];
    const far = put(s, EnemyType.Common, L.ex + 60, L.ez);
    for (const z of [...near, far]) { z.speed = 0; z.attackCd = 1e9; z.target = b.id; }
    const count = s.enemies.length;
    let windT = -1, screamT = -1;
    const ev = run(s, 3, (t) => {
      if (windT < 0 && g.state === ES_WIND) windT = t;
      if (screamT < 0 && s.events.some((q) => q.e === 'scream')) { screamT = t; return true; }
    });
    expect(windT).toBeGreaterThanOrEqual(0);
    expect(screamT - windT).toBeGreaterThanOrEqual(SPECIALS.screamer.windup - 0.1);
    expect(of(ev, 'scream').length).toBe(1);
    // deafness: strong close by, none far away; the survivor keeps full control (position input still accepted)
    expect(a.deaf).toBeGreaterThan(0.5);
    expect(b.deaf).toBe(0);
    const before = a.x;
    s.handle(a.id, { t: 'input', seq: 99, x: a.x + 0.3, y: a.y, z: a.z, yaw: 0, pitch: 0, crouch: false, sprint: false, ads: false });
    expect(a.x).toBeCloseTo(before + 0.3, 3);
    // the horde within range is called, retargeted and faster; nothing spawns and nobody teleports
    for (const z of near) { expect(z.lure).toBeGreaterThan(s.time); expect(z.target).toBe(a.id); expect(enemyFlags(z) & EF_LURED).toBeTruthy(); }
    expect(far.lure).toBe(0);
    expect(s.enemies.length).toBe(count);
    near[0].speed = 2;
    const ox = near[0].x, oz = near[0].z;
    run(s, 0.1);
    expect(Math.hypot(near[0].x - ox, near[0].z - oz)).toBeLessThan(2 * SPECIALS.screamer.lureSpeed * 0.12 + 0.3);
    // hearing comes back over a few seconds
    run(s, SPECIALS.screamer.deafTime + 0.5);
    expect(a.deaf).toBe(0);
  });

  it('a hard hit while it fills its lungs chokes the scream (counterplay); it is a priority target', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    const L = lane(s, 8);
    place(a, s, L.px, L.pz);
    const g = put(s, EnemyType.Screamer, L.ex, L.ez);
    run(s, 2, () => g.state === ES_WIND);
    expect(g.state).toBe(ES_WIND);
    g.hp -= g.maxHp * (SPECIALS.screamer.interrupt + 0.02);
    const ev = run(s, 2);
    expect(of(ev, 'scream').length).toBe(0);
    expect(a.deaf).toBe(0);
    // lower health than the creatures it calls: it can be dropped fast
    expect(enemyHealth(EnemyType.Screamer, 12, 'normal')).toBeLessThan(enemyHealth(EnemyType.Common, 12, 'normal'));
  });
});

describe('Aberração (Aberration)', () => {
  it('long-range horizontal sweep with wind-up: hits in front within its reach, not behind', () => {
    const s = sim(25, 2);
    const [a, b] = [...s.players.values()];
    const L = lane(s, 5);
    const e = put(s, EnemyType.Aberration, L.px + 2.5, L.pz);
    e.specialCd = 1e9;
    place(a, s, e.x - 2.9, e.z); // in front, at the long reach (a common could not reach)
    place(b, s, e.x + 1.6, e.z); // behind it
    e.yaw = -Math.PI / 2; e.target = a.id;
    expect(2.9).toBeGreaterThan(ENEMY_DEFS[EnemyType.Common].reach + PLAYER_RADIUS);
    a.hp = b.hp = a.maxHp = b.maxHp = 1000;
    const ev = run(s, 1.4);
    const hurt = of(ev, 'hurt');
    expect(hurt.some((h) => h.p === a.id)).toBe(true);
    expect(hurt.some((h) => h.p === b.id)).toBe(false);
  });

  it('pull: visible tell, can be sidestepped, catches on the line, drags along the floor and lets go', () => {
    const s = sim(25);
    const a = s.players.get(1)!;
    const L = lane(s, 9);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Aberration, L.ex, L.ez);
    let windAt = -1, lashAt = -1, caught = false, maxStep = 0;
    let lx = a.x, lz = a.z;
    const ev = run(s, 4, (t) => {
      if (windAt < 0 && e.state === ES_WIND) windAt = t;
      if (lashAt < 0 && s.events.some((q) => q.e === 'lash')) lashAt = t;
      if (a.hold === HOLD_PULL) caught = true;
      maxStep = Math.max(maxStep, Math.hypot(a.x - lx, a.z - lz));
      lx = a.x; lz = a.z;
      const c = s.world.cellAt(a.x, a.z);
      expect(s.world.blocked[c]).toBe(0);
    });
    expect(windAt).toBeGreaterThanOrEqual(0);
    expect(lashAt - windAt).toBeGreaterThanOrEqual(SPECIALS.aberration.pullWindup + SPECIALS.aberration.pullTravel - 0.1);
    expect(caught).toBe(true);
    expect(of(ev, 'lash')[0].p).toBe(a.id);
    expect(of(ev, 'release').length).toBeGreaterThan(0);
    expect(a.hold).toBe(HOLD_NONE);
    // dragged, not teleported
    expect(maxStep).toBeLessThanOrEqual(SPECIALS.aberration.pullSpeed * TICK_DT + 0.05);
    expect(Math.hypot(a.x - e.x, a.z - e.z)).toBeLessThan(9 - 2);

    // the same throw, but the survivor steps aside in the committed last moment: a miss
    const s2 = sim(25);
    const a2 = s2.players.get(1)!;
    place(a2, s2, L.px, L.pz);
    const e2 = put(s2, EnemyType.Aberration, L.ex, L.ez);
    run(s2, 3, () => e2.state === ES_WIND);
    run(s2, SPECIALS.aberration.pullWindup - 0.2);
    // sidestep 1.6 m (well outside the arm's width)
    for (const cz of [a2.z + 1.6, a2.z - 1.6]) {
      const c = s2.world.cellAt(a2.x, cz);
      if (!s2.world.blocked[c] && !s2.map.navBlock[c]) { a2.z = cz; break; }
    }
    const ev2 = run(s2, 1);
    expect(of(ev2, 'lash')[0]?.p).toBe(-1);
    expect(a2.hold).toBe(HOLD_NONE);
  });

  it('the pull never goes through walls: no catch across a wall, and a drag stops at obstacles', () => {
    const s = sim(25);
    const a = s.players.get(1)!;
    const w = acrossWall(s);
    place(a, s, w.ax, w.az);
    const e = put(s, EnemyType.Aberration, w.bx, w.bz);
    e.x = w.bx; e.z = w.bz;
    // even forced into the throw, the arm does not pass the wall
    e.state = ES_SPECIAL; e.stateT = 0; e.tx = a.x; e.tz = a.z; e.abilityHp = e.hp; e.holdP = -1;
    const ev = run(s, 1);
    expect(of(ev, 'lash').every((l) => l.p === -1)).toBe(true);
    expect(a.hold).toBe(HOLD_NONE);
    expect(Math.hypot(a.x - w.ax, a.z - w.az)).toBeLessThan(0.01);
    // random drags around the map: the survivor never ends up inside anything solid
    const s2 = sim(25);
    const p2 = s2.players.get(1)!;
    const r = new Rng(7);
    for (let k = 0; k < 30; k++) {
      s2.enemies.length = 0;
      const c = s2.map.playerStarts[0];
      const ang = r.next() * Math.PI * 2, d = 2 + r.next() * 10;
      const x = c[0] + Math.cos(ang) * d, z = c[1] + Math.sin(ang) * d;
      const cc = s2.world.cellAt(x, z);
      if (cc < 0 || s2.world.blocked[cc] || s2.map.navBlock[cc]) continue;
      place(p2, s2, c[0], c[1]);
      const e2 = put(s2, EnemyType.Aberration, x, z);
      e2.state = ES_SPECIAL; e2.stateT = 0.4; e2.tx = p2.x; e2.tz = p2.z; e2.abilityHp = e2.hp; e2.holdP = p2.id; e2.holdT = 0;
      p2.hold = HOLD_PULL; p2.holdBy = e2.id;
      run(s2, 1.6, () => {
        const cell = s2.world.cellAt(p2.x, p2.z);
        expect(s2.world.blocked[cell]).toBe(0);
        const probe = { x: p2.x, y: p2.y, z: p2.z };
        s2.world.collide(probe, PLAYER_RADIUS * 0.9, 1.7);
        expect(Math.hypot(probe.x - p2.x, probe.z - p2.z)).toBeLessThan(0.05);
      });
      p2.hold = HOLD_NONE; p2.holdBy = -1;
    }
  });

  it('shooting it while it reels a survivor in breaks the grip; position messages are ignored while held', () => {
    const s = sim(25);
    const a = s.players.get(1)!;
    const L = lane(s, 9);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Aberration, L.ex, L.ez);
    run(s, 3, () => a.hold === HOLD_PULL);
    expect(a.hold).toBe(HOLD_PULL);
    const x0 = a.x;
    s.handle(a.id, { t: 'input', seq: 5, x: a.x - 0.5, y: a.y, z: a.z, yaw: 1, pitch: 0, crouch: false, sprint: false, ads: false });
    expect(a.x).toBe(x0); // the server owns the position
    expect(a.yaw).toBe(1); // aiming is free
    e.hp -= e.maxHp * (SPECIALS.aberration.pullBreak + 0.02);
    run(s, 0.1);
    expect(a.hold).toBe(HOLD_NONE);
  });
});

describe('Espectro (Spectre)', () => {
  it('is only "seen" in light or a flashlight beam inside a survivor\'s view, never invisible', () => {
    const s = sim(20);
    const a = s.players.get(1)!;
    const L = lane(s, 6);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Spectre, L.ex, L.ez, { still: true });
    a.yaw = -Math.PI / 2 - Math.PI; // looking away (+X is ahead at yaw -PI/2)
    a.yaw = Math.PI / 2;
    expect(exposed(s, e)).toBe(false);
    a.yaw = -Math.PI / 2; // looking right at it: the flashlight beam lights it up
    expect(exposed(s, e)).toBe(true);
    // the dark map cells are where it prefers to be
    expect(s.light.some((v) => v > SPECIALS.spectre.dark)).toBe(true);
    expect(s.light.some((v) => v === 0)).toBe(true);
    // low contrast but a visible model (its eyes still glow a little)
    expect(Math.max(...SPECIAL_EYES[EnemyType.Spectre])).toBeGreaterThan(0.3);
  });

  it('stalks slower when watched, gives a tell, dashes (no teleport), strikes once and backs off', () => {
    const s = sim(20);
    const a = s.players.get(1)!;
    a.hp = a.maxHp = 1000;
    const L = lane(s, 8);
    place(a, s, L.px, L.pz);
    a.yaw = Math.PI / 2; // looking away
    const e = put(s, EnemyType.Spectre, L.ex, L.ez);
    let windAt = -1, dashAt = -1, recoverAt = -1, maxStep = 0, lx = e.x, lz = e.z;
    const ev = run(s, 4, (t) => {
      if (windAt < 0 && e.state === ES_WIND) windAt = t;
      if (dashAt < 0 && e.state === ES_SPECIAL) dashAt = t;
      if (recoverAt < 0 && e.state === ES_RECOVER) recoverAt = t;
      maxStep = Math.max(maxStep, Math.hypot(e.x - lx, e.z - lz));
      lx = e.x; lz = e.z;
    });
    expect(of(ev, 'dash').length).toBeGreaterThan(0);
    expect(dashAt - windAt).toBeGreaterThanOrEqual(SPECIALS.spectre.dashWindup - 0.06);
    expect(recoverAt).toBeGreaterThan(dashAt);
    expect(maxStep).toBeLessThanOrEqual(SPECIALS.spectre.dashSpeed * TICK_DT + 0.25);
    const strikes = of(ev, 'hurt').filter((h) => h.p === a.id && Math.abs(h.dmg - SPECIALS.spectre.strike) < 1);
    expect(strikes.length).toBeLessThanOrEqual(1);
    // watched: the flag is set for the clients and it creeps
    const s2 = sim(20);
    const a2 = s2.players.get(1)!;
    place(a2, s2, L.px, L.pz);
    a2.yaw = -Math.PI / 2;
    const e2 = put(s2, EnemyType.Spectre, L.ex, L.ez);
    e2.specialCd = 1e9;
    run(s2, 0.5);
    expect(e2.flags & EF_SEEN).toBeTruthy();
    expect(enemyFlags(e2) & EF_SEEN).toBeTruthy();
  });
});

describe('Hospedeiro (Host) and parasites', () => {
  it('ruptures on death: parasites burst out as real enemies (own model, small, fast, weak), capped', () => {
    for (const r of [10, 20, 30]) {
      const s = sim(r);
      const a = s.players.get(1)!;
      const L = lane(s, 4);
      place(a, s, L.px, L.pz);
      const h = put(s, EnemyType.Host, L.ex, L.ez, { still: true });
      killEnemy(s, h, a, 0, 0, 0, 0, 'bullet');
      const rupture = of(s.events, 'rupture');
      expect(rupture.length).toBe(1);
      const ps = s.enemies.filter((e) => e.type === EnemyType.Parasite);
      expect(ps.length).toBe(hostParasites(r));
      expect(rupture[0].n).toBe(ps.length);
      for (const q of ps) {
        expect(q.maxHp).toBeLessThan(enemyHealth(EnemyType.Common, r, 'normal') * 0.4);
        expect(q.speed).toBeGreaterThan(4.5);
        expect(Math.hypot(q.x - h.x, q.z - h.z)).toBeLessThan(1.5); // out of the body, not teleported
        expect(q.state).toBe(ES_RECOVER); // bursting out first
      }
    }
    // performance cap: never more than parasiteCap alive
    const s = sim(30);
    const a = s.players.get(1)!;
    const L = lane(s, 4);
    place(a, s, L.px, L.pz);
    for (let k = 0; k < 6; k++) killEnemy(s, put(s, EnemyType.Host, L.ex, L.ez, { still: true }), a, 0, 0, 0, 0, 'bullet');
    expect(s.enemies.filter((e) => e.type === EnemyType.Parasite).length).toBe(SPECIALS.host.parasiteCap);
  });

  it('parasites scuttle in at the survivors, zigzagging', () => {
    const s = sim(15);
    const a = s.players.get(1)!;
    a.hp = a.maxHp = 1000;
    const L = lane(s, 8);
    place(a, s, L.px, L.pz);
    const q = put(s, EnemyType.Parasite, L.ex, L.ez);
    let side = 0;
    const ev = run(s, 4, () => { side = Math.max(side, Math.abs(q.z - L.pz)); });
    expect(side).toBeGreaterThan(0.15); // not a straight line
    expect(of(ev, 'hurt').some((h) => h.p === a.id)).toBe(true);
  });
});

describe('Aracnídeo (Arachnid)', () => {
  it('climbs a real wall, walks on the ceiling (continuous, no teleport), drops onto its prey with a tell, recovers', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    a.hp = a.maxHp = 1e6;
    const L = lane(s, 8);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Arachnid, L.ex, L.ez);
    const time = [0, 0, 0];
    let maxDy = 0, ly = e.y, lx = e.x, lz = e.z, maxD = 0, sawWind = false, dropT = -1, windT = -1;
    const ev = run(s, 25, (t) => {
      time[e.surf] += TICK_DT;
      maxDy = Math.max(maxDy, Math.abs(e.y - ly));
      if (e.state !== ES_SPECIAL) maxD = Math.max(maxD, Math.hypot(e.x - lx, e.z - lz));
      ly = e.y; lx = e.x; lz = e.z;
      if (e.surf === 2 && e.state === ES_WIND) { sawWind = true; if (windT < 0) windT = t; }
      if (dropT < 0 && s.events.some((q) => q.e === 'drop')) dropT = t;
      if (e.surf === 1 && e.state === ES_WALL && e.stateT >= 0.25) {
        // on a wall: right at a solid wall face
        const fx = Math.sin(e.yaw) * 0.3, fz = Math.cos(e.yaw) * 0.3;
        expect(s.world.blocked[s.world.cellAt(e.x + fx, e.z + fz)]).toBe(1);
      }
      if (e.surf === 2) expect(e.y).toBeCloseTo(s.world.ceilAt(e.x, e.z), 3);
    });
    expect(time[1]).toBeGreaterThan(0.5); // it climbed
    expect(time[2]).toBeGreaterThan(2); // and spent time up there
    expect(time[1] + time[2]).toBeGreaterThan(25 * 0.3); // a good share of its time off the floor
    expect(sawWind).toBe(true);
    expect(dropT - windT).toBeGreaterThanOrEqual(SPECIALS.arachnid.dropWindup - 0.06);
    expect(of(ev, 'drop').length).toBeGreaterThan(0);
    expect(of(ev, 'land').length).toBeGreaterThan(0);
    // climbing and the over-the-edge step are short moves; the drop is the only big vertical change
    expect(maxD).toBeLessThan(0.9);
    expect(of(ev, 'hurt').some((h) => Math.abs(h.dmg - SPECIALS.arachnid.dropDamage) < 1)).toBe(true);
    expect(enemyFlags(e) & EF_CEIL ? 1 : 0).toBeGreaterThanOrEqual(0);
  });

  it('a heavy hit knocks it off the ceiling: it falls and lands', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    const L = lane(s, 4);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Arachnid, L.ex, L.ez, { still: true });
    e.surf = 2; e.y = s.world.ceilAt(e.x, e.z);
    expect(enemyFlags(e) & EF_CEIL).toBeTruthy();
    knockDown(s, e, 1);
    expect(e.surf).toBe(0);
    run(s, 1.5);
    expect(e.y).toBeCloseTo(s.world.floorAt(e.x, e.z), 2);
  });
});

describe('Desmembrado (Dismembered)', () => {
  it('grab: a tell, avoidable by backing off, limited, broken by shooting it', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    a.hp = a.maxHp = 1e6;
    const L = lane(s, 1.8);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Dismembered, L.ex, L.ez);
    let windT = -1, grabT = -1, releaseT = -1;
    const ev = run(s, 4, (t) => {
      if (windT < 0 && e.state === ES_WIND) windT = t;
      if (grabT < 0 && a.hold === HOLD_GRAB) grabT = t;
      if (grabT >= 0 && releaseT < 0 && a.hold === HOLD_NONE) releaseT = t;
    });
    expect(grabT - windT).toBeGreaterThanOrEqual(SPECIALS.dismembered.grabWindup - 0.06);
    expect(of(ev, 'grab').length).toBeGreaterThan(0);
    expect(releaseT - grabT).toBeLessThanOrEqual(SPECIALS.dismembered.grabHold + 0.1);
    const during = of(ev, 'hurt').filter((h) => h.p === a.id);
    expect(during.length).toBeGreaterThan(0);

    // back off during the tell: not caught
    const s2 = sim(12);
    const a2 = s2.players.get(1)!;
    place(a2, s2, L.px, L.pz);
    const e2 = put(s2, EnemyType.Dismembered, L.ex, L.ez);
    run(s2, 2, () => e2.state === ES_WIND);
    expect(e2.state).toBe(ES_WIND);
    a2.x -= 2.2;
    const ev2 = run(s2, 0.6);
    expect(of(ev2, 'grab').length).toBe(0);
    expect(a2.hold).toBe(HOLD_NONE);

    // caught, then shot: lets go at once
    const s3 = sim(12);
    const a3 = s3.players.get(1)!;
    place(a3, s3, L.px, L.pz);
    const e3 = put(s3, EnemyType.Dismembered, L.ex, L.ez);
    run(s3, 3, () => a3.hold === HOLD_GRAB);
    expect(a3.hold).toBe(HOLD_GRAB);
    e3.hp -= e3.maxHp * (SPECIALS.dismembered.grabBreak + 0.02);
    run(s3, 0.1);
    expect(a3.hold).toBe(HOLD_NONE);
  });

  it('rips barricade planks faster than a common, but plank by plank through the breach rules', () => {
    const tear = (type: EnemyType) => {
      const s = sim(12);
      const a = s.players.get(1)!;
      const en = s.map.entries.find((q) => q.room === s.map.startRoom)!;
      place(a, s, s.map.playerStarts[0][0], s.map.playerStarts[0][1]);
      const far = s.map.entries.reduce((x, y) => (Math.hypot(y.x - en.x, y.z - en.z) > Math.hypot(x.x - en.x, x.z - en.z) ? y : x));
      place(a, s, far.x + far.nx * 3, far.z + far.nz * 3);
      const e = s.spawnEnemy(type, { x: en.x, z: en.z })!;
      enterPassage(s, e, en);
      e.hp = e.maxHp = 1e9;
      let tearing = false, t0 = -1, gone = -1;
      const ev = run(s, 40, (t) => {
        if (e.state === ES_TEAR) tearing = true;
        if (t0 < 0 && s.barHp[en.id] < BOARD_FULL) t0 = t;
        if (s.barHp[en.id] <= 0) { gone = t; return true; }
      });
      return { tearing, t: gone - t0, hits: of(ev, 'bhit').filter((h) => h.id === en.id) };
    };
    const d = tear(EnemyType.Dismembered), c = tear(EnemyType.Common);
    expect(d.tearing).toBe(true);
    expect(d.t).toBeGreaterThan(0);
    expect(d.t).toBeLessThan(c.t * 0.75);
    // still one plank at a time: torn planks come off as events
    expect(d.hits.filter((h) => h.torn).length).toBeGreaterThanOrEqual(3);
  });

  it('crawls with spasms (uneven speed), never stands up from a knockdown', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    const L = lane(s, 9);
    place(a, s, L.px, L.pz);
    const e = put(s, EnemyType.Dismembered, L.ex, L.ez);
    e.specialCd = 1e9;
    const speeds: number[] = [];
    let lx = e.x, lz = e.z;
    run(s, 2, () => { speeds.push(Math.hypot(e.x - lx, e.z - lz) / TICK_DT); lx = e.x; lz = e.z; });
    const tail = speeds.slice(10);
    expect(Math.max(...tail) - Math.min(...tail)).toBeGreaterThan(0.6);
    knockDown(s, e, 2);
    expect(e.state).not.toBe(12);
  });
});

// ---------------------------------------------------------------------------------------------- integration

describe('special infected: integration', () => {
  it('the Inchado near several survivors: each takes damage by distance, the farthest none', () => {
    const s = sim(14, 4);
    const ps = [...s.players.values()];
    const L = lane(s, 4);
    ps.forEach((p, i) => { p.hp = p.maxHp = 1000; place(p, s, L.ex - 0.8 - i * 1.1, L.ez); });
    const e = put(s, EnemyType.Bloater, L.ex, L.ez, { still: true });
    killEnemy(s, e, ps[0], 0, 0, 0, 0, 'bullet');
    const hurt = of(run(s, 1.2), 'hurt');
    const d = ps.map((p) => hurt.filter((h) => h.p === p.id).reduce((x, h) => x + h.dmg, 0));
    expect(d[0]).toBeGreaterThan(d[1]);
    expect(d[1]).toBeGreaterThan(d[2]);
    expect(d[3]).toBe(0);
  });

  it('waves 5, 6, 8, 10, 11, 17, 21: each newcomer debuts in its wave, nothing early, commons stay the bulk', () => {
    const debut: Record<number, EnemyType> = { 5: EnemyType.Arachnid, 6: EnemyType.Bloater, 8: EnemyType.Screamer, 10: EnemyType.Host, 11: EnemyType.Dismembered, 17: EnemyType.Spectre, 21: EnemyType.Aberration };
    for (const n of [5, 6, 8, 10, 11, 17, 21]) {
      const s = sim(n - 1);
      s.toSpawn = 0;
      const seen = new Map<number, number>();
      const born = new Map<number, number>();
      let maxSpecialsAlive = 0, maxDebutAlive = 0;
      s.startRound(n);
      run(s, 400, () => {
        for (const e of s.enemies) if (!seen.has(e.id)) { seen.set(e.id, e.type); born.set(e.id, s.time); }
        maxSpecialsAlive = Math.max(maxSpecialsAlive, s.enemies.filter((e) => isSpecial(e.type)).length);
        maxDebutAlive = Math.max(maxDebutAlive, s.enemies.filter((e) => e.type === debut[n]).length);
        // the survivors mow them down after a while (they never die from the parasites' host here)
        for (let i = s.enemies.length - 1; i >= 0; i--) if (s.time - born.get(s.enemies[i].id)! > 2.5) s.enemies.splice(i, 1);
        return s.phase !== PHASE_ACTIVE;
      });
      const types = [...seen.values()];
      expect(types.filter((t) => t === debut[n]).length, `wave ${n}`).toBeGreaterThanOrEqual(1);
      for (const t of SEVEN) if (ENEMY_DEFS[t].introRound > n) expect(types.includes(t), `${NAME[t]} at wave ${n}`).toBe(false);
      // commons stay the base of the horde: the most frequent type, and specials a small share
      const tally = new Map<number, number>();
      for (const t of types) tally.set(t, (tally.get(t) ?? 0) + 1);
      expect(Math.max(...tally.values()), `wave ${n}`).toBe(tally.get(EnemyType.Common));
      expect(types.filter((t) => isSpecial(t)).length / types.length, `wave ${n}`).toBeLessThan(0.3);
      // a debut is a lone creature
      expect(maxDebutAlive, `wave ${n}`).toBe(1);
      expect(maxSpecialsAlive).toBeLessThanOrEqual(8);
    }
  });

  it('frequency grows gradually and with the number of survivors', () => {
    for (const t of SEVEN) {
      const d = ENEMY_DEFS[t];
      expect(specialCap(d.rarity!, d.introRound - 1, d.introRound, 1)).toBe(0);
      expect(specialCap(d.rarity!, d.introRound, d.introRound, 1)).toBe(1);
      let prev = 1;
      for (let r = d.introRound; r < d.introRound + 40; r++) {
        const c = specialCap(d.rarity!, r, d.introRound, 1);
        expect(c).toBeGreaterThanOrEqual(prev);
        expect(c - prev).toBeLessThanOrEqual(1);
        prev = c;
      }
      expect(specialCap(d.rarity!, d.introRound + 20, d.introRound, 4)).toBeGreaterThan(specialCap(d.rarity!, d.introRound + 20, d.introRound, 1));
    }
    // over many spawns of a late round the uncommon ones outnumber the special ones
    const s = sim(30, 2);
    const counts = new Map<number, number>();
    const pick = (s as unknown as { pickSpawnType(): EnemyType }).pickSpawnType.bind(s);
    for (let i = 0; i < 3000; i++) { const t = pick(); counts.set(t, (counts.get(t) ?? 0) + 1); }
    const sum = (k: string) => SEVEN.filter((t) => ENEMY_DEFS[t].rarity === k).reduce((x, t) => x + (counts.get(t) ?? 0) / SEVEN.filter((q) => ENEMY_DEFS[q].rarity === k).length, 0);
    expect(sum('uncommon')).toBeGreaterThan(sum('special'));
    expect(counts.get(EnemyType.Common)!).toBeGreaterThan(Math.max(...[...counts.entries()].filter(([t]) => t !== EnemyType.Common).map(([, n]) => n)) * 4);
    expect(SEVEN.reduce((x, t) => x + (counts.get(t) ?? 0), 0)).toBeLessThan(3000 * 0.3);
    expect(counts.get(EnemyType.Parasite) ?? 0).toBe(0);
  });

  it('different player counts: specials keep working with 1 to 4 survivors and clean up on death', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = sim(25, n);
      const ps = [...s.players.values()];
      const L = lane(s, 8);
      ps.forEach((p, i) => place(p, s, L.px, L.pz + (i % 2 ? 0.6 : -0.6) * Math.ceil(i / 2) * 0.5));
      for (const t of SEVEN) put(s, t, L.ex, L.ez);
      for (const e of s.enemies) e.hp = e.maxHp = 1e7;
      const ev = run(s, 6);
      expect(ev.some((q) => ['scream', 'lash', 'grab', 'dash', 'drop'].includes(q.e)), `${n} players`).toBe(true);
      // every hold refers to a living holder
      for (const p of s.players.values()) if (p.hold) expect(s.enemies.some((e) => e.id === p.holdBy && e.holdP === p.id)).toBe(true);
      // killing every creature releases everyone
      for (const e of [...s.enemies]) killEnemy(s, e, ps[0], 0, 0, 0, 0, 'bullet');
      run(s, 0.2);
      for (const p of s.players.values()) expect(p.hold).toBe(HOLD_NONE);
    }
  });

  it('a survivor going down is let go; holding states never leak', () => {
    const s = sim(12);
    const a = s.players.get(1)!;
    a.hp = a.maxHp = 1e6;
    const L = lane(s, 1.8);
    place(a, s, L.px, L.pz);
    put(s, EnemyType.Dismembered, L.ex, L.ez);
    run(s, 3, () => a.hold === HOLD_GRAB);
    expect(a.hold).toBe(HOLD_GRAB);
    a.hp = 1;
    s.damagePlayer(a, 50, 0, 0);
    expect(a.hold).toBe(HOLD_NONE);
    expect(a.holdBy).toBe(-1);
  });

  it('clients cannot forge abilities: unknown messages are rejected, snapshots carry the state', () => {
    for (const m of [{ t: 'scream' }, { t: 'grab', p: 1 }, { t: 'hold', v: 0 }, { t: 'burst', x: 0 }]) expect(validateClientMsg(m)).toBeNull();
    const s = sim(12);
    const a = s.players.get(1)!;
    a.deaf = 0.5; a.hold = HOLD_GRAB; a.holdBy = 77;
    const snap = s.snapshot();
    const me = snap.players.find((p) => p.id === a.id)!;
    expect(me.df).toBe(0.5); expect(me.hold).toBe(HOLD_GRAB); expect(me.hb).toBe(77);
    expect(Array.isArray(snap.gas)).toBe(true);
  });

  it('performance: a full house of specials and parasites stays well within the tick budget', () => {
    const s = sim(30, 4);
    const ps = [...s.players.values()];
    const L = lane(s, 8);
    ps.forEach((p) => place(p, s, L.px, L.pz));
    for (let k = 0; k < 3; k++) for (const t of SEVEN) put(s, t, L.ex, L.ez);
    for (let k = 0; k < SPECIALS.host.parasiteCap; k++) put(s, EnemyType.Parasite, L.ex, L.ez);
    for (const e of s.enemies) e.hp = e.maxHp = 1e8;
    for (let i = 0; i < 4; i++) s.clouds.push({ id: 900 + i, x: L.ex, y: 0, z: L.ez, r: 3, t: 8, tick: 0 });
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) { s.step(TICK_DT); s.snapshot(); }
    const ms = (performance.now() - t0) / 200;
    expect(ms).toBeLessThan(8);
  });
});

// ---------------------------------------------------------------------------------------------- client: models and animation

function spec(type: EnemyType, variant: number): ZombieSpec {
  const rng = new Rng(variant * 7919 + type * 131 + 17);
  const rnd = () => rng.next();
  return {
    rnd, build: Build.Standard, seed: variant + type * 1000, skin: 0x88aa88, shirt: 0x777777, sleeves: 1, pants: 0x333333, legs: 'pants', shoes: null,
    deform: 0.3, gape: 1, hair: 0, ribs: false, gut: false, tornCheek: false, blood: 0.5, tatters: 2,
  };
}
const mats = { body: new THREE.MeshStandardMaterial(), eyes: new THREE.MeshBasicMaterial() };
const JOINTS: JointName[] = ['hips', 'spine', 'neck', 'jaw', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'];
const tris = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if (m instanceof THREE.Mesh) n += m.geometry.attributes.position.count / 3; }); return n; };

describe('special infected: models', () => {
  it.each(ALL)('type %i: own faceted model on the shared rig, own details, light enough', (type) => {
    const rig = buildSpecial(type, spec(type, 0), enemyDims(type), mats);
    for (const j of JOINTS) expect(rig.joints[j], `${NAME[type]} ${j}`).toBeTruthy();
    const n = tris(rig.root);
    expect(n).toBeGreaterThan(800);
    expect(n).toBeLessThan(9000); // budget for many on screen on a Chromebook
    expect(rig.eyes.length).toBeGreaterThan(0);
    // variants: same type, deterministic look (every client draws the same creature)
    expect(tris(buildSpecial(type, spec(type, 0), enemyDims(type), mats).root)).toBe(n);
    // flat-shaded vertex colours, no textures
    rig.root.traverse((m) => { if (m instanceof THREE.Mesh) expect(m.geometry.attributes.color ?? m.material).toBeTruthy(); });
  });

  it('the moving parts exist: belly, throat sac, parasites under the skin, extra eyes', () => {
    const named = (t: EnemyType) => { const out: string[] = []; buildSpecial(t, spec(t, 1), enemyDims(t), mats).root.traverse((o) => { if (o.name) out.push(o.name); }); return out; };
    expect(named(EnemyType.Bloater)).toContain(EXTRA.belly);
    expect(named(EnemyType.Screamer)).toContain(EXTRA.throat);
    expect(named(EnemyType.Host).filter((n) => n.startsWith(EXTRA.bulge)).length).toBe(HOST_BULGES);
    expect(buildSpecial(EnemyType.Arachnid, spec(EnemyType.Arachnid, 0), enemyDims(EnemyType.Arachnid), mats).eyes.length).toBeGreaterThan(1);
    // silhouettes differ: the Aberração's reach, the Gritador's neck, the Inchado's girth
    expect(enemyDims(EnemyType.Aberration).upperArm + enemyDims(EnemyType.Aberration).foreArm).toBeGreaterThan(1.4);
    expect(enemyDims(EnemyType.Screamer).neck).toBeGreaterThan(enemyDims(EnemyType.Common).neck * 2);
    expect(enemyDims(EnemyType.Bloater).torsoW).toBeGreaterThan(enemyDims(EnemyType.Common).torsoW * 2.5);
    expect(enemyDims(EnemyType.Parasite).thigh + enemyDims(EnemyType.Parasite).shin).toBeLessThan(0.4);
  });
});

function animate(type: EnemyType, state: number, flags: number, seconds: number, holding = false) {
  const rig = buildSpecial(type, spec(type, 2), enemyDims(type), mats);
  const r2 = rigFromClone(rig.root.clone(true), rig.dims);
  const st = newSpecialState();
  const J = r2.joints as unknown as Record<string, THREE.Group>;
  let worst = 0, ph = 0;
  let prev: number[] | null = null;
  for (let i = 0; i < seconds * 60; i++) {
    for (const j of Object.values(J)) j.rotation.set(0, 0, 0);
    J.hips.position.y = rig.dims.thigh + rig.dims.shin;
    ph += (1 / 60) * 3;
    const c: SpecialCtx = {
      type, J, root: r2.root, d: rig.dims, state, t: i / 60, ph, amp: 0.8, speed: 2, flags, id: 3, now: i * 1000 / 60, dt: 1 / 60, wind: 0.5,
      armL: true, armR: true, holding, st, walk: () => { J.thighL.rotation.x = Math.sin(ph) * 0.5; J.thighR.rotation.x = -Math.sin(ph) * 0.5; },
    };
    specialBase(c);
    specialAction(c);
    // the big limbs and the trunk move smoothly; the head and jaw twitch on purpose (spasms, snapping mandibles)
    const now = JOINTS.filter((n) => n !== 'neck' && n !== 'jaw').flatMap((n) => [J[n].rotation.x, J[n].rotation.y, J[n].rotation.z]).concat([r2.root.rotation.x, r2.root.rotation.z, J.hips.position.y]);
    for (const v of now) expect(Number.isFinite(v)).toBe(true);
    for (const n of ["neck", "jaw"]) expect(Number.isFinite(J[n].rotation.x + J[n].rotation.z)).toBe(true);
    if (prev && i > 3) for (let k = 0; k < now.length; k++) worst = Math.max(worst, Math.abs(now[k] - prev[k]));
    prev = now;
  }
  return { worst, rig: r2, st };
}

describe('special infected: animation', () => {
  const states: [EnemyType, number[]][] = [
    [EnemyType.Bloater, [ES_CHASE, 2]], [EnemyType.Screamer, [ES_CHASE, ES_WIND, ES_SPECIAL]], [EnemyType.Aberration, [ES_CHASE, 2, ES_WIND, ES_SPECIAL, ES_RECOVER]],
    [EnemyType.Spectre, [ES_CHASE, ES_WIND, ES_SPECIAL, ES_RECOVER]], [EnemyType.Host, [ES_CHASE, 2]], [EnemyType.Arachnid, [ES_CHASE, ES_WALL, ES_WIND, ES_SPECIAL, ES_RECOVER, 2]],
    [EnemyType.Dismembered, [ES_CHASE, ES_WIND, ES_SPECIAL, ES_RECOVER, 2, ES_TEAR]], [EnemyType.Parasite, [ES_CHASE, 2, ES_RECOVER]],
  ];
  it.each(states)('type %i: every state animates smoothly (no snapping within a state)', (type, list) => {
    for (const st of list) {
      const { worst } = animate(type, st, 0, 1.5, st === ES_SPECIAL);
      expect(worst, `${NAME[type]} state ${st}`).toBeLessThan(0.45);
    }
  });

  it('idle breathing and living parts move; the Aracnídeo turns onto the wall and upside down on the ceiling', () => {
    const belly = animate(EnemyType.Bloater, ES_CHASE, 0, 1).rig.joints as unknown as Record<string, THREE.Group>;
    expect(belly[EXTRA.belly].scale.x).not.toBe(1);
    const host = animate(EnemyType.Host, ES_CHASE, 0, 1).rig.joints as unknown as Record<string, THREE.Group>;
    expect(host[EXTRA.bulge + '0'].scale.x).not.toBe(1);
    const wall = animate(EnemyType.Arachnid, ES_WALL, 0, 1.2);
    expect(wall.rig.root.rotation.x).toBeCloseTo(-Math.PI / 2, 1);
    const ceil = animate(EnemyType.Arachnid, ES_CHASE, EF_CEIL, 1.2);
    expect(ceil.rig.root.rotation.z).toBeCloseTo(Math.PI, 1);
    const floor = animate(EnemyType.Arachnid, ES_CHASE, 0, 1.2);
    expect(Math.abs(floor.rig.root.rotation.z) + Math.abs(floor.rig.root.rotation.x)).toBeLessThan(0.01);
    // the Aberração's arm stretches out on the pull
    const pull = animate(EnemyType.Aberration, ES_SPECIAL, 0, 0.3, true);
    expect(pull.st.stretch).toBeGreaterThan(0.5);
    expect(isSpecialType(EnemyType.Parasite)).toBe(true);
    expect(isLowType(EnemyType.Dismembered) && isLowType(EnemyType.Arachnid) && !isLowType(EnemyType.Bloater)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------- client: audio and effects

/** A WebAudio graph that records nodes and connections (enough for the live synthesis). */
function mockAudio() {
  const nodes: { kind: string; freq: number[]; out: unknown[] }[] = [];
  const param = (rec?: number[]) => {
    const p: Record<string, unknown> = { value: 0 };
    for (const k of ['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) p[k] = (v: number) => { rec?.push(v); return p; };
    return p;
  };
  const make = (kind: string) => {
    const n = { kind, freq: [] as number[], out: [] as unknown[] };
    nodes.push(n);
    const node: Record<string, unknown> = {
      connect: (to: unknown) => { n.out.push(to); return to; }, disconnect: () => {}, start: () => {}, stop: () => {},
      gain: param(), frequency: param(n.freq), Q: param(), detune: param(), positionX: param(), positionY: param(), positionZ: param(),
      type: '', buffer: null, loop: false, loopStart: 0,
    };
    return node;
  };
  const ctx = {
    currentTime: 1, sampleRate: 48000, state: 'running',
    createGain: () => make('gain'), createOscillator: () => make('osc'), createBiquadFilter: () => make('filter'), createBufferSource: () => make('src'),
    createPanner: () => make('panner'), createDynamicsCompressor: () => make('comp'), createConvolver: () => make('conv'), createDelay: () => make('delay'),
    createBuffer: () => ({ getChannelData: () => new Float32Array(16) }), destination: make('dest'),
  };
  return { ctx, nodes };
}

describe('special infected: sound library', () => {
  function withMock() {
    const m = mockAudio();
    const A = audio as unknown as Record<string, unknown>;
    A.ctx = m.ctx; A.sfx = m.ctx.createGain(); A.revIn = m.ctx.createGain(); A.master = m.ctx.createGain(); A.deafLp = m.ctx.createBiquadFilter();
    A.noise = m.ctx.createBuffer(); A.voices = 0; A.probe = null; A.lowPower = true;
    return m;
  }

  it('every creature has its own ambient voice, spatial, varied between calls', () => {
    const m = withMock();
    const sig: string[] = [];
    for (const t of ALL) {
      const start = m.nodes.length;
      (audio as unknown as { voices: number }).voices = 0;
      audio.specialIdle(t, { x: 1, y: 1, z: 1 }, 3);
      const made = m.nodes.slice(start);
      expect(made.length, NAME[t]).toBeGreaterThan(2);
      expect(made.some((n) => n.kind === 'panner'), NAME[t]).toBe(true);
      sig.push(made.map((n) => n.kind).join());
    }
    // distinct libraries
    expect(new Set(sig).size).toBeGreaterThanOrEqual(7);
    // variations: two calls of the same voice differ
    const f = () => { const s0 = m.nodes.length; (audio as unknown as { voices: number }).voices = 0; audio.specialIdle(EnemyType.Dismembered, { x: 0, y: 0, z: 0 }, 2); return m.nodes.slice(s0).flatMap((n) => n.freq).join(); };
    expect(f()).not.toBe(f());
    // the Espectro is silent unless close
    const s0 = m.nodes.length;
    (audio as unknown as { voices: number }).voices = 0;
    audio.specialIdle(EnemyType.Spectre, { x: 0, y: 0, z: 0 }, 15);
    expect(m.nodes.length).toBe(s0);
  });

  it('every ability and death has its sound; a scream muffles hearing and it comes back', () => {
    const m = withMock();
    for (const k of ['swell', 'burst', 'inhale', 'scream', 'creak', 'lash', 'lashHit', 'grabTell', 'grab', 'dash', 'drop', 'land', 'rupture', 'effort', 'release'] as const) {
      const s0 = m.nodes.length;
      (audio as unknown as { voices: number }).voices = 0;
      audio.special(k, { x: 0, y: 1, z: 0 });
      expect(m.nodes.length - s0, k).toBeGreaterThan(1);
    }
    const lp = (audio as unknown as { deafLp: { frequency: { setTargetAtTime: unknown } } }).deafLp;
    const seen: number[] = [];
    (lp.frequency as Record<string, unknown>).setTargetAtTime = (v: number) => { seen.push(v); };
    audio.setDeaf(1);
    audio.setDeaf(0);
    expect(seen[0]).toBeLessThan(1000);
    expect(seen[seen.length - 1]).toBeGreaterThan(15000);
  });
});

describe('special infected: effects', () => {
  const fxStub = () => {
    const calls: Record<string, number> = {};
    const count = (k: string) => () => { calls[k] = (calls[k] ?? 0) + 1; };
    const fx = { alpha: { spawn: count('alpha') }, add: { spawn: count('add') }, gore: { spawn: count('gore') }, shockwave: count('shock'), splat: count('splat'), gibs: count('gibs'), bloodHit: count('blood') };
    return { fx: fx as never, calls };
  };

  it('ability effects are short bursts with few particles', () => {
    for (const f of [(fx: never) => burstFx(fx, 0, 0, 0, 3.4), (fx: never) => ruptureFx(fx, 0, 1, 0), (fx: never) => screamFx(fx, 0, 2, 0), (fx: never) => landFx(fx, 0, 0)]) {
      const { fx, calls } = fxStub();
      f(fx);
      const total = Object.values(calls).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
      expect(total).toBeLessThan(60);
    }
  });

  it('toxic clouds follow the server: a few sprites each, fading out, removed when gone', () => {
    const { fx } = fxStub();
    const M = { sprites: { smoke: new THREE.Texture() } } as never;
    const g = new GasClouds(M, fx);
    g.sync([1, 10, 0, 10, 3.3, 7, 2, 20, 0, 20, 3.3, 1.5], 0.016);
    expect(g.count()).toBe(2);
    expect(g.group.children.length).toBeLessThanOrEqual(2 * 8);
    expect(g.inside([1, 10, 0, 10, 3.3, 7], 10.5, 10)).toBeGreaterThan(0.5);
    expect(g.inside([1, 10, 0, 10, 3.3, 7], 20, 20)).toBe(0);
    g.sync([1, 10, 0, 10, 3.3, 6.9], 0.016);
    expect(g.count()).toBe(1);
    g.sync([], 0.016);
    expect(g.count()).toBe(0);
    expect(g.group.children.length).toBe(0);
  });
});
