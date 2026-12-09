import { describe, expect, it } from 'vitest';
import { GAITS, HEALTH_CURVE, SPEED, commonHealth, gaitMix } from '../src/shared/balance';
import { Part } from '../src/shared/body';
import { TICK_DT } from '../src/shared/constants';
import { EnemyType, enemyHealth } from '../src/shared/enemies';
import { ES_CHASE, PHASE_ACTIVE, PS_ALIVE } from '../src/shared/protocol';
import { partCapsule } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';
import { TIER_MULT, WEAPONS } from '../src/shared/weapons';

const ROUNDS = [1, 5, 10, 15, 20, 30];

function setup(round: number, players = 1, difficulty: 'normal' | 'hard' = 'normal') {
  const list = Array.from({ length: players }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));
  const sim = new Simulation({ seed: 'balance-seed', economy: 'individual', difficulty }, list);
  sim.phase = PHASE_ACTIVE;
  sim.round = round;
  sim.toSpawn = 0;
  sim.enemies.length = 0;
  const p = sim.players.get(1)!;
  const [sx, sz] = sim.map.playerStarts[0] as [number, number];
  p.x = sx; p.z = sz; p.y = sim.world.floorAt(sx, sz);
  p.hp = p.maxHp = 1e9;
  p.ads = true;
  p.perks.add('steady');
  return { sim, p };
}

/** Finds a clear straight line of `dist` meters from the player and puts a fresh zombie at its end. */
function enemyAt(sim: Simulation, p: SimPlayer, dist: number, type = EnemyType.Common): SimEnemy | null {
  const e = sim.spawnEnemy(type, undefined, true)!;
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = p.x + Math.sin(a) * dist, z = p.z + Math.cos(a) * dist;
    let clear = true;
    for (let k = 1; k <= 8 && clear; k++) {
      const f = k / 8;
      const ix = p.x + (x - p.x) * f, iz = p.z + (z - p.z) * f;
      if (Math.abs(sim.world.floorAt(ix, iz) - p.y) > 0.05) clear = false;
    }
    if (clear && sim.world.lineOfSight(p.x, p.y + 0.4, p.z, x, p.y + 0.4, z) && sim.world.lineOfSight(p.x, p.y + 1.6, p.z, x, p.y + 1.6, z)
      && sim.world.lineOfSight(p.x + 0.45, p.y + 0.4, p.z, x + 0.45, p.y + 0.4, z) && sim.world.lineOfSight(p.x - 0.45, p.y + 0.4, p.z, x - 0.45, p.y + 0.4, z)) {
      e.x = x; e.z = z; e.y = sim.world.floorAt(x, z);
      e.yaw = Math.atan2(p.x - x, p.z - z);
      e.state = ES_CHASE; e.stateT = 0;
      return e;
    }
  }
  return null;
}

/** Fires real rounds through the simulation at one body part until the zombie dies; returns trigger pulls. */
function shotsToKill(round: number, weapon: string, tier: number, part: number, dist: number): number {
  const { sim, p } = setup(round);
  const e = enemyAt(sim, p, dist)!;
  e.speed = 0; e.attackCd = 99; e.specialCd = 99;
  p.weapons.push({ id: weapon, tier, mag: 999, reserve: 0 });
  p.slot = p.weapons.length - 1;
  for (let n = 1; n <= 300; n++) {
    const c = partCapsule(e, part) ?? partCapsule(e, Part.Abdomen)!;
    const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
    const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
    const l = Math.hypot(tx - ox, ty - oy, tz - oz);
    p.weapons[p.slot].mag = 999; p.reloadUntil = 0; p.fireClock = 0;
    sim.handle(1, { t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
    if (e.dead) return n;
  }
  return Infinity;
}

describe('health curve', () => {
  it('grows every round by a flat amount that never increases, and flattens instead of compounding', () => {
    let prev = 0, prevInc = Infinity;
    for (let r = 1; r <= 100; r++) {
      const hp = commonHealth(r);
      expect(hp, `round ${r}`).toBeGreaterThanOrEqual(prev);
      expect(hp).toBeLessThanOrEqual(HEALTH_CURVE.max);
      if (r > 1) {
        const inc = hp - prev;
        expect(inc, `round ${r}`).toBeLessThanOrEqual(Math.max(HEALTH_CURVE.linearPerRound, HEALTH_CURVE.incStart) + 1);
        if (r > HEALTH_CURVE.linearUntil + 1) expect(inc, `round ${r}`).toBeLessThanOrEqual(prevInc + 1);
        if (hp < HEALTH_CURVE.max) expect(inc, `round ${r}`).toBeGreaterThanOrEqual(HEALTH_CURVE.incMin - 1);
        prevInc = inc;
      }
      prev = hp;
    }
    // growth slows down: the second stretch of ten rounds adds proportionally less than the first
    expect(commonHealth(30) / commonHealth(20)).toBeLessThan(commonHealth(20) / commonHealth(10));
    // the previous curve: x7.5 at round 10, x14 at round 20, x20 at round 30 (sponges); now gentler
    const r1 = commonHealth(1);
    expect(commonHealth(10) / r1).toBeLessThanOrEqual(6);
    expect(commonHealth(20) / r1).toBeLessThanOrEqual(10.5);
    expect(commonHealth(30) / r1).toBeLessThanOrEqual(14);
    expect(commonHealth(50)).toBeLessThan(2000);
  });

  it('applies every multiplier exactly once at spawn, the same way for every player count', () => {
    for (const difficulty of ['normal', 'hard'] as const) {
      for (const players of [1, 4]) {
        for (const r of ROUNDS) {
          const { sim } = setup(r, players, difficulty);
          for (const type of [EnemyType.Common, EnemyType.Leaper, EnemyType.Crawler, EnemyType.Hunter, EnemyType.Brute]) {
            const e = sim.spawnEnemy(type, undefined, true)!;
            expect(e.maxHp, `type ${type} r${r} ${difficulty}`).toBe(enemyHealth(type, r, difficulty));
            expect(e.hp).toBe(e.maxHp);
          }
        }
      }
    }
    // only the boss scales with the team
    expect(enemyHealth(EnemyType.Boss, 15, 'normal', 4)).toBeGreaterThan(enemyHealth(EnemyType.Boss, 15, 'normal', 1));
  });

  it('keeps the specials in their roles (fragile fast ones, a tank brute)', () => {
    for (const r of ROUNDS) {
      const c = enemyHealth(EnemyType.Common, r, 'normal');
      expect(enemyHealth(EnemyType.Leaper, r, 'normal')).toBeLessThan(c);
      expect(enemyHealth(EnemyType.Crawler, r, 'normal')).toBeLessThan(c);
      expect(enemyHealth(EnemyType.Hunter, r, 'normal')).toBeLessThan(c);
      expect(enemyHealth(EnemyType.Brute, r, 'normal')).toBeGreaterThan(c * 4.5);
    }
  });
});

describe('shots to kill (real fire through the simulation)', () => {
  it('starting pistol: a couple of body shots or one headshot in round 1, still usable at round 10', () => {
    expect(shotsToKill(1, 'warden', 0, Part.Chest, 5)).toBeLessThanOrEqual(2);
    expect(shotsToKill(1, 'warden', 0, Part.Head, 5)).toBe(1);
    expect(shotsToKill(5, 'warden', 0, Part.Head, 5)).toBeLessThanOrEqual(3);
    expect(shotsToKill(10, 'warden', 0, Part.Head, 5)).toBeLessThanOrEqual(5);
  });

  it('headshots are always the efficient way to kill', () => {
    for (const w of ['warden', 'ranger', 'deacon', 'longshot']) {
      for (const r of [5, 10, 20, 30]) {
        const body = shotsToKill(r, w, 0, Part.Chest, 6), head = shotsToKill(r, w, 0, Part.Head, 6);
        expect(head, `${w} r${r}`).toBeLessThanOrEqual(Math.ceil(body / 2));
      }
    }
    // the sniper one-shots heads well into the late game
    expect(shotsToKill(20, 'longshot', 0, Part.Head, 8)).toBe(1);
  });

  it('a wall-buy rifle stays effective mid-game and upgrades keep a clear edge late', () => {
    const t = (r: number, tier: number) => shotsToKill(r, 'ranger', tier, Part.Chest, 6);
    expect(t(10, 0)).toBeLessThanOrEqual(16);
    for (const r of [20, 30]) {
      expect(t(r, 1), `r${r}`).toBeLessThan(t(r, 0));
      expect(t(r, 3), `r${r}`).toBeLessThan(t(r, 1));
    }
    expect(t(30, 3)).toBeLessThanOrEqual(10);
    // the upgraded rifle at round 30 kills about as fast as the base rifle did at round 5-10: no bullet sponges
    expect(t(30, 3)).toBeLessThanOrEqual(t(10, 0));
  });

  it('shotguns hit hard up close', () => {
    for (const r of [1, 5]) expect(shotsToKill(r, 'breacher', 0, Part.Chest, 3), `r${r}`).toBeLessThanOrEqual(2);
    expect(shotsToKill(10, 'breacher', 0, Part.Chest, 3)).toBeLessThanOrEqual(4);
  });

  it('matches the balance table (docs) for single-projectile weapons', () => {
    for (const r of ROUNDS) {
      for (const w of ['warden', 'ranger', 'deacon', 'grinder']) {
        const def = WEAPONS[w];
        const table = Math.ceil(enemyHealth(EnemyType.Common, r, 'normal') / (def.damage * TIER_MULT[0].damage));
        // body shots may end early when the chest gives out and knocks the zombie down, never later
        expect(shotsToKill(r, w, 0, Part.Chest, 6), `${w} r${r}`).toBeLessThanOrEqual(table);
      }
    }
  });
});

describe('speed and pressure', () => {
  function sample(round: number, n = 400, difficulty: 'normal' | 'hard' = 'normal') {
    const { sim } = setup(round, 1, difficulty);
    const v: number[] = [];
    for (let i = 0; i < n; i++) {
      const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
      v.push(e.speed);
      sim.enemies.length = 0;
    }
    return v;
  }
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

  it('round 1 is all walkers; the horde speeds up every few rounds without jumps', () => {
    const r1 = sample(1);
    expect(Math.max(...r1)).toBeLessThanOrEqual(GAITS.walker.max + 1e-9);
    expect(Math.min(...r1)).toBeGreaterThanOrEqual(GAITS.walker.min - 1e-9);
    let prev = 0;
    const means: number[] = [];
    for (const r of ROUNDS) {
      const m = mean(sample(r));
      means.push(m);
      expect(m, `round ${r}`).toBeGreaterThan(prev);
      prev = m;
    }
    // no brutal step between neighbouring rounds
    for (let r = 2; r <= 30; r++) expect(mean(sample(r, 300)) - mean(sample(r - 1, 300)), `round ${r}`).toBeLessThan(0.6);
    expect(means[2]).toBeGreaterThan(3.5); // round 10: about the player's walking speed
    expect(means[5]).toBeGreaterThan(5.0); // round 30: mostly sprinters
  });

  it('no zombie ever outruns a sprinting player, even on hard', () => {
    for (const r of [30, 60]) for (const s of sample(r, 300, 'hard')) expect(s).toBeLessThanOrEqual(SPEED.cap + 1e-9);
    const mix = gaitMix(60);
    expect(mix.sprinter).toBeGreaterThan(0.5);
  });

  it('the AI really chases at its speed: arrival time over 9 m drops sharply from round 1 to 20', () => {
    const arrive = (round: number) => {
      const { sim, p } = setup(round);
      const times: number[] = [];
      for (let k = 0; k < 6; k++) {
        sim.enemies.length = 0;
        const e = enemyAt(sim, p, 9)!;
        e.attackCd = 99; e.specialCd = 99;
        const speed = e.speed;
        let t = 0;
        while (t < 20 && Math.hypot(e.x - p.x, e.z - p.z) > 1.6) { sim.step(TICK_DT); t += TICK_DT; }
        expect(p.state).toBe(PS_ALIVE);
        // effective chase speed close to the zombie's own speed (acceleration and steering cost a little)
        expect((9 - 1.6) / t, `round ${round}`).toBeGreaterThan(speed * 0.8);
        times.push(t);
      }
      return times.reduce((s, x) => s + x, 0) / times.length;
    };
    const t1 = arrive(1), t20 = arrive(20);
    expect(t1).toBeGreaterThan(3.2);
    expect(t20).toBeLessThan(t1 * 0.45);
  });
});
