import { describe, expect, it } from 'vitest';
import { ARM_L, Build, LEG_L, Part, bodyBuild, enemyDims, PART_COUNT, SEVER_MASK, bit, woundLevel } from '../src/shared/body';
import { TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import {
  EF_CRAWLING, EF_LIMP, EF_NOARM_L, EF_NOARM_R, ES_CHASE, ES_FALL, FALL_CRAWL, FALL_GETUP, PHASE_ACTIVE, type GameEvent,
} from '../src/shared/protocol';
import { attackProfile } from '../src/shared/sim/ai';
import { explode, partCapsule, rayEnemies } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';

function setup(round = 1) {
  const sim = new Simulation({ seed: 'gore-seed', economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character: 'kade' }]);
  sim.phase = PHASE_ACTIVE;
  sim.round = round;
  sim.toSpawn = 0;
  sim.enemies.length = 0;
  const p = sim.players.get(1)!;
  const [sx, sz] = sim.map.playerStarts[0] as [number, number];
  p.x = sx; p.z = sz; p.y = sim.world.floorAt(sx, sz);
  p.hp = p.maxHp = 1e9; // keep the shooter alive for long tests
  p.ads = true;
  p.perks.add('steady');
  return { sim, p };
}

/** A creature standing still `dist` meters in front of the player, facing it. */
function enemyInFront(sim: Simulation, p: SimPlayer, type = EnemyType.Common, dist = 4.5): SimEnemy {
  const e = sim.spawnEnemy(type, undefined, true)!;
  // find a free direction from the player
  for (let a = 0; a < Math.PI * 2; a += 0.2) {
    const x = p.x + Math.sin(a) * dist, z = p.z + Math.cos(a) * dist;
    if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 0.3, z) && sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 1.7, z)) {
      e.x = x; e.z = z; e.y = sim.world.floorAt(x, z);
      e.yaw = Math.atan2(p.x - x, p.z - z);
      break;
    }
  }
  e.state = ES_CHASE; e.stateT = 0;
  e.speed = 0; e.runner = false; e.attackCd = 99; e.specialCd = 99;
  return e;
}

function events(sim: Simulation, fn: () => void): GameEvent[] {
  sim.snapshot();
  fn();
  return sim.snapshot().ev;
}

function shoot(sim: Simulation, p: SimPlayer, e: SimEnemy, part: number, weapon = 'warden'): GameEvent[] {
  const c = partCapsule(e, part);
  if (!c) throw new Error('part already gone');
  const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
  const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
  const l = Math.hypot(tx - ox, ty - oy, tz - oz);
  if (!p.weapons.some((w) => w.id === weapon)) p.weapons.push({ id: weapon, tier: 0, mag: 99, reserve: 99 });
  p.slot = p.weapons.findIndex((w) => w.id === weapon);
  p.weapons[p.slot].mag = 99;
  p.reloadUntil = 0;
  p.fireClock = 0;
  return events(sim, () => sim.handle(1, { t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l }));
}

function step(sim: Simulation, seconds: number) {
  for (let i = 0; i < seconds / TICK_DT; i++) sim.step(TICK_DT);
}

describe('localized damage', () => {
  it('identifies the body part that was hit, for every region of the body', () => {
    const { sim, p } = setup();
    for (const part of [Part.Head, Part.Chest, Part.Abdomen, Part.UpperArmL, Part.HandR, Part.ThighL, Part.ShinR]) {
      sim.enemies.length = 0;
      const e = enemyInFront(sim, p);
      e.hp = e.maxHp = 1e7; // part damage only
      e.partHp = e.partHp.map(() => 1e7);
      const ev = shoot(sim, p, e, part);
      const w = ev.find((q) => q.e === 'wound') as Extract<GameEvent, { e: 'wound' }>;
      expect(w, `part ${part}`).toBeTruthy();
      expect(w.pt).toBe(part);
      const h = ev.find((q) => q.e === 'hit') as Extract<GameEvent, { e: 'hit' }>;
      expect(h.pt).toBe(part);
      expect(h.r).toBe(part === Part.Head ? 1 : part >= Part.ThighL ? 2 : 0);
    }
  });

  it('applies per-region multipliers (head > chest > limbs) to total health', () => {
    const { sim, p } = setup();
    const dmgOf = (part: number) => {
      sim.enemies.length = 0;
      const e = enemyInFront(sim, p);
      e.hp = e.maxHp = 1e7;
      e.partHp = e.partHp.map(() => 1e7);
      const h = shoot(sim, p, e, part).find((q) => q.e === 'hit') as Extract<GameEvent, { e: 'hit' }>;
      return h.dmg;
    };
    const head = dmgOf(Part.Head), chest = dmgOf(Part.Chest), arm = dmgOf(Part.ForeArmL), shin = dmgOf(Part.ShinL);
    expect(head).toBeGreaterThan(chest * 2);
    expect(chest).toBeGreaterThan(arm);
    expect(chest).toBeGreaterThan(shin);
  });

  it('wounds worsen progressively with repeated hits on the same spot and are synced in the snapshot', () => {
    // round 5: one pistol round takes roughly a third of the chest's integrity
    const { sim, p } = setup(5);
    const e = enemyInFront(sim, p);
    e.hp = 1e6; // part health stays the spawn value
    const levels: number[] = [];
    for (let k = 0; k < 3; k++) {
      const w = shoot(sim, p, e, Part.Chest).find((q) => q.e === 'wound') as Extract<GameEvent, { e: 'wound' }>;
      levels.push(w.lv);
    }
    expect(levels[0]).toBe(1);
    expect(levels[1]).toBeGreaterThanOrEqual(2);
    expect(levels[2]).toBe(3);
    const snap = sim.snapshot().enemies.find((q) => q[0] === e.id)!;
    expect(woundLevel(snap[11], Part.Chest)).toBe(3);
    expect(woundLevel(snap[11], Part.Head)).toBe(0);
  });
});

describe('dismemberment', () => {
  it('shooting an arm off keeps the zombie alive and weakens its attack; both arms leave only a bite', () => {
    // round 5: tough enough to lose both arms to the starting pistol before it dies (round 1 zombies die first)
    const { sim, p } = setup(5);
    const e = enemyInFront(sim, p);
    const base = attackProfile(e);
    let sever: Extract<GameEvent, { e: 'sever' }> | undefined;
    for (let k = 0; k < 6 && !sever; k++) sever = shoot(sim, p, e, Part.UpperArmL).find((q) => q.e === 'sever') as typeof sever;
    expect(sever?.pt).toBe(Part.UpperArmL);
    expect(e.dead).toBe(false);
    expect(e.severed & SEVER_MASK[Part.UpperArmL]).toBe(SEVER_MASK[Part.UpperArmL]);
    expect(e.severed & bit(Part.HandL)).toBeTruthy();
    const snap = sim.snapshot().enemies.find((q) => q[0] === e.id)!;
    expect(snap[8] & EF_NOARM_L).toBeTruthy();
    expect(snap[10]).toBe(e.severed);
    const one = attackProfile(e);
    expect(one.dmg).toBeLessThan(base.dmg);
    // a severed part no longer stops bullets
    expect(partCapsule(e, Part.HandL)).toBeNull();
    for (let k = 0; k < 6 && !(e.severed & ARM_L && e.severed & bit(Part.ForeArmR)); k++) shoot(sim, p, e, Part.ForeArmR);
    expect(e.dead).toBe(false);
    expect(sim.snapshot().enemies.find((q) => q[0] === e.id)![8] & EF_NOARM_R).toBeTruthy();
    const two = attackProfile(e);
    expect(two.bite).toBe(true);
    expect(two.dmg).toBeLessThan(one.dmg);
    expect(two.reach).toBeLessThan(1);
  });

  it('losing a leg knocks the zombie down, it gets up and limps much slower', () => {
    const { sim, p } = setup();
    const e = enemyInFront(sim, p, EnemyType.Common, 7);
    e.speed = 1.3;
    const spd0 = (() => { const x = e.x, z = e.z; e.attackCd = 99; step(sim, 1); return Math.hypot(e.x - x, e.z - z); })();
    e.speed = 1.3;
    // turn back to face the player and shoot the thigh off
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    let ev: GameEvent[] = [];
    for (let k = 0; k < 6 && !(e.severed & LEG_L); k++) ev = ev.concat(shoot(sim, p, e, Part.ThighL));
    expect(ev.some((q) => q.e === 'sever' && q.pt === Part.ThighL)).toBe(true);
    expect(e.dead).toBe(false);
    expect(e.state).toBe(ES_FALL);
    expect(e.fallDur).toBe(FALL_GETUP);
    step(sim, FALL_GETUP + 0.1);
    expect(e.state).not.toBe(ES_FALL);
    const flags = sim.snapshot().enemies.find((q) => q[0] === e.id)![8];
    expect(flags & EF_LIMP).toBeTruthy();
    expect(flags & EF_CRAWLING).toBeFalsy();
    const x = e.x, z = e.z;
    e.attackCd = 99;
    step(sim, 1);
    const spd1 = Math.hypot(e.x - x, e.z - z);
    expect(spd0).toBeGreaterThan(0.6);
    expect(spd1).toBeGreaterThan(0.05); // still chasing
    expect(spd1).toBeLessThan(spd0 * 0.6);
  });

  it('losing both legs makes it crawl; it keeps chasing and can still hurt a player', () => {
    const { sim, p } = setup(5);
    const e = enemyInFront(sim, p, EnemyType.Common, 6);
    e.speed = 1.3;
    for (let k = 0; k < 6 && !(e.severed & LEG_L); k++) shoot(sim, p, e, Part.ThighL);
    step(sim, FALL_GETUP + 0.1);
    let ev: GameEvent[] = [];
    for (let k = 0; k < 8 && !e.crawling; k++) { e.yaw = Math.atan2(p.x - e.x, p.z - e.z); ev = ev.concat(shoot(sim, p, e, Part.ShinR)); }
    expect(e.crawling).toBe(true);
    expect(e.dead).toBe(false);
    expect(e.state).toBe(ES_FALL);
    expect(e.fallDur).toBe(FALL_CRAWL);
    step(sim, FALL_CRAWL + 0.1);
    const flags = sim.snapshot().enemies.find((q) => q[0] === e.id)![8];
    expect(flags & EF_CRAWLING).toBeTruthy();
    expect(flags & EF_LIMP).toBeFalsy();
    // crawls towards the player
    const d0 = Math.hypot(e.x - p.x, e.z - p.z);
    e.attackCd = 99;
    step(sim, 2);
    const d1 = Math.hypot(e.x - p.x, e.z - p.z);
    expect(d1).toBeLessThan(d0 - 0.4);
    expect(d0 - d1).toBeLessThan(2 * 1.1 + 0.1); // crawling speed cap
    // crawling hitboxes are low: the head is near the floor
    expect(partCapsule(e, Part.Head)![1] - e.y).toBeLessThan(0.8);
    // let it reach the player and bite
    p.hp = p.maxHp = 1000;
    e.attackCd = 0;
    const hp = p.hp;
    for (let i = 0; i < 30 / TICK_DT && p.hp === hp; i++) sim.step(TICK_DT);
    expect(p.hp).toBeLessThan(hp);
  });

  it('a headshot with a powerful weapon kills instantly and the corpse loses its head', () => {
    const { sim, p } = setup(12);
    const e = enemyInFront(sim, p);
    const ev = shoot(sim, p, e, Part.Head, 'longshot');
    const kill = ev.find((q) => q.e === 'kill') as Extract<GameEvent, { e: 'kill' }>;
    expect(kill).toBeTruthy();
    expect(kill.r).toBe(1);
    expect(e.dead).toBe(true);
    expect(kill.cut & (bit(Part.Head) | bit(Part.Neck))).toBeTruthy();
  });

  it('destroying the head is fatal even when total health would remain', () => {
    const { sim, p } = setup();
    const e = enemyInFront(sim, p);
    e.hp = e.maxHp * 100; // huge pool: only the head destruction can kill it
    let kill: GameEvent | undefined;
    for (let k = 0; k < 10 && !kill; k++) kill = shoot(sim, p, e, Part.Head).find((q) => q.e === 'kill');
    expect(kill).toBeTruthy();
    expect(e.headGone).toBe(1);
  });

  it('explosions tear limbs off', () => {
    const { sim, p } = setup(8);
    let severs = 0;
    for (let k = 0; k < 6; k++) {
      sim.enemies.length = 0;
      const e = enemyInFront(sim, p, EnemyType.Common, 5);
      e.hp = e.maxHp * 50; // survive so we can inspect the body
      const ev = events(sim, () => explode(sim, e.x + 0.6, e.y + 0.4, e.z, 3.5, e.maxHp * 0.9, p, 'explosive', false));
      severs += ev.filter((q) => q.e === 'sever').length;
    }
    expect(severs).toBeGreaterThan(0);
  });

  it('bosses and brutes keep their legs, brute arms can come off', () => {
    const { sim, p } = setup(12);
    const b = enemyInFront(sim, p, EnemyType.Brute, 6);
    b.hp = b.maxHp * 100;
    b.partHp[Part.ThighL] = 1;
    b.partHp[Part.UpperArmR] = 1;
    shoot(sim, p, b, Part.ThighL, 'longshot');
    expect(b.severed & LEG_L).toBe(0);
    shoot(sim, p, b, Part.UpperArmR, 'longshot');
    expect(b.severed & bit(Part.UpperArmR)).toBeTruthy();
  });
});

describe('body builds (low-poly variants)', () => {
  it('hitboxes follow the build of each zombie and every part stays hittable', () => {
    const { sim, p } = setup();
    const byBuild = new Map<number, number[]>();
    for (const anim of [0, 1, 2, 3, 4]) {
      const e = enemyInFront(sim, p);
      e.anim = anim;
      expect(bodyBuild(e.type, e.anim)).toBe(anim);
      byBuild.set(anim, partCapsule(e, Part.HandR)!);
      // every part of every build is found by the server ray test
      for (const part of [Part.Head, Part.Chest, Part.Abdomen, Part.HandR, Part.ThighL, Part.ShinR, Part.FootL]) {
        const c = partCapsule(e, part)!;
        const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
        const oy = p.y + 1.5, l = Math.hypot(tx - p.x, ty - oy, tz - p.z);
        const hits = rayEnemies(sim, p.x, oy, p.z, (tx - p.x) / l, (ty - oy) / l, (tz - p.z) / l, 20).filter((h) => h.e === e);
        expect(hits[0]?.part, `build ${anim} part ${part}`).toBe(part);
      }
      sim.enemies.length = 0;
    }
    // long-armed build: the hand reaches further than the standard one
    const reach = (c: number[]) => Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]);
    expect(enemyDims(EnemyType.Common, Build.LongArms).foreArm).toBeGreaterThan(enemyDims(EnemyType.Common, Build.Standard).foreArm);
    expect(reach(byBuild.get(Build.LongArms)!)).toBeGreaterThan(reach(byBuild.get(Build.Standard)!) * 0.99);
    expect(enemyDims(EnemyType.Common, Build.Lanky).thigh).toBeGreaterThan(enemyDims(EnemyType.Common, Build.Standard).thigh);
    expect(bodyBuild(EnemyType.Brute, 3)).toBe(Build.Standard);
  });
});

describe('performance', () => {
  it('handles many injured zombies (simulation + hit tests) within budget', () => {
    const { sim, p } = setup(10);
    for (let i = 0; i < 40; i++) {
      const e = sim.spawnEnemy(EnemyType.Common, undefined, true);
      if (!e) continue;
      e.state = ES_CHASE;
      if (i % 3 === 0) e.severed |= LEG_L;
      if (i % 4 === 0) { e.severed |= SEVER_MASK[Part.ThighL] | SEVER_MASK[Part.ThighR]; e.crawling = true; }
      if (i % 5 === 0) e.severed |= ARM_L;
    }
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) {
      sim.step(TICK_DT);
      sim.snapshot();
      for (let k = 0; k < 10; k++) rayEnemies(sim, p.x, p.y + 1.6, p.z, Math.sin(k), 0, Math.cos(k), 60);
    }
    const ms = (performance.now() - t0) / 300;
    expect(ms).toBeLessThan(8); // well under the 33 ms tick
    expect(PART_COUNT).toBe(16);
  });
});
