import { describe, expect, it } from 'vitest';
import { HORDE, aliveCap, commonHealth, lateDamageMult } from '../src/shared/balance';
import { Part } from '../src/shared/body';
import { MAX_ALIVE_ENEMIES, POINTS, TICK_DT, killPoints, roundClearBonus } from '../src/shared/constants';
import { ENEMY_DEFS, EnemyType, enemyHealth } from '../src/shared/enemies';
import { EF_MARKED, ES_CHASE, PHASE_ACTIVE, PHASE_INTERMISSION, type GameEvent } from '../src/shared/protocol';
import { partMult } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy } from '../src/shared/sim/types';
import { TIER_MULT, WEAPONS, fireInterval, type WeaponDef } from '../src/shared/weapons';

function sim(round: number, players = 1, economy: 'individual' | 'shared' = 'individual') {
  const list = Array.from({ length: players }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));
  const s = new Simulation({ seed: 'progression', economy, difficulty: 'normal' }, list);
  s.phase = PHASE_ACTIVE;
  s.round = round;
  s.toSpawn = 0;
  s.enemies.length = 0;
  return s;
}

function frozen(s: Simulation, n: number): SimEnemy[] {
  const out: SimEnemy[] = [];
  for (let i = 0; i < n; i++) {
    const e = s.spawnEnemy(EnemyType.Common, undefined, true)!;
    e.state = ES_CHASE; e.speed = 0; e.attackCd = 99; e.specialCd = 99;
    out.push(e);
  }
  return out;
}

const marked = (s: Simulation) => s.snapshot().enemies.filter((q) => (q[8] & EF_MARKED) !== 0).map((q) => q[0]).sort((a, b) => a - b);
const ids = (l: SimEnemy[]) => l.filter((e) => !e.dead).map((e) => e.id).sort((a, b) => a - b);

describe('last five zombies of the round', () => {
  it('nobody is marked while more than five are alive or more are still to come', () => {
    const s = sim(4);
    frozen(s, 6);
    expect(marked(s)).toEqual([]);
    const t = sim(4);
    frozen(t, 3);
    t.toSpawn = 4; // the horde is not over yet
    expect(marked(t)).toEqual([]);
  });

  it('at five left all of them are marked; each death removes only that one, down to the last', () => {
    const s = sim(6);
    const list = frozen(s, 7);
    s.killEnemyBy(list[0], null, 0, 0, 0, 0, 'bullet');
    expect(marked(s)).toEqual([]);
    s.killEnemyBy(list[1], null, 0, 0, 0, 0, 'bullet');
    expect(marked(s)).toEqual(ids(list));
    expect(marked(s).length).toBe(HORDE.markLast);
    for (let k = 2; k < 7; k++) {
      s.killEnemyBy(list[k], null, 0, 0, 0, 0, 'bullet');
      expect(marked(s)).toEqual(ids(list));
      expect(marked(s).length).toBe(6 - k);
    }
    // the round ends with the last one
    s.step(TICK_DT);
    expect(s.phase).toBe(PHASE_INTERMISSION);
    expect(marked(s)).toEqual([]);
  });

  it('follows a real round: marks appear only once the spawner is empty, never more than five', () => {
    const s = new Simulation({ seed: 'marks-live', economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P', character: 'kade' }]);
    s.startRound(3);
    let sawMark = false;
    for (let t = 0; t < 400 / TICK_DT && s.round === 3 && s.phase === PHASE_ACTIVE; t++) {
      const p = s.players.get(1)!;
      p.hp = p.maxHp;
      // a merciless hand removes a zombie every second
      if (t % 30 === 0) { const e = s.enemies.find((q) => q.state !== 0); if (e) s.killEnemyBy(e, p, 0, 0, 0, 0, 'bullet'); }
      s.step(TICK_DT);
      const m = marked(s);
      if (s.toSpawn > 0 || s.enemies.length > HORDE.markLast) expect(m).toEqual([]);
      else if (s.phase === PHASE_ACTIVE) { expect(m).toEqual(ids(s.enemies)); if (m.length) sawMark = true; }
      expect(m.length).toBeLessThanOrEqual(HORDE.markLast);
    }
    expect(sawMark).toBe(true);
  });
});

describe('zombie progression', () => {
  it('no multiplier is applied twice: spawn health = curve x type x difficulty, whatever the team size', () => {
    for (const players of [1, 2, 4]) {
      const s = sim(12, players);
      for (const type of [EnemyType.Common, EnemyType.Crawler, EnemyType.Brute]) {
        const e = s.spawnEnemy(type, undefined, true)!;
        const d = ENEMY_DEFS[type];
        expect(e.maxHp).toBe(Math.round(commonHealth(12) * d.hpMult + d.hpFlat));
      }
    }
  });

  it('late rounds press harder without more health: stronger bites and a few more zombies at once', () => {
    expect(lateDamageMult(1)).toBe(1);
    expect(lateDamageMult(15)).toBe(1);
    expect(lateDamageMult(25)).toBeGreaterThan(1);
    expect(lateDamageMult(200)).toBeLessThanOrEqual(1.3);
    expect(aliveCap(30, 1)).toBeGreaterThan(aliveCap(10, 1));
    expect(Math.min(MAX_ALIVE_ENEMIES, aliveCap(90, 4))).toBe(MAX_ALIVE_ENEMIES);
  });

  it('a zombie bite at round 25 hurts more than at round 5 (same zombie, same player)', () => {
    const hurt = (round: number) => {
      const s = sim(round);
      const p = s.players.get(1)!;
      const e = s.spawnEnemy(EnemyType.Common, undefined, true)!;
      e.x = p.x + 0.9; e.z = p.z; e.y = p.y; e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
      e.state = ES_CHASE; e.speed = 0; e.attackCd = 0; e.runner = false;
      let dmg = 0;
      for (let t = 0; t < 3 / TICK_DT && dmg === 0; t++) {
        s.step(TICK_DT);
        for (const ev of s.snapshot().ev as GameEvent[]) if (ev.e === 'hurt') dmg = ev.dmg;
      }
      return dmg;
    };
    const early = hurt(5), late = hurt(25);
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(early);
  });
});

/** Damage of one trigger pull on a common zombie (all pellets landing). */
const pull = (w: WeaponDef, tier: number, head: boolean) => w.damage * TIER_MULT[tier].damage * (head ? w.headMult : 1) * w.pellets;
const stk = (w: WeaponDef, tier: number, round: number, head = false) => Math.ceil(enemyHealth(EnemyType.Common, round, 'normal') / pull(w, tier, head));
const guns = () => Object.values(WEAPONS).filter((w) => !w.projectile && !w.chain && !w.cone);

describe('arsenal against the new curve', () => {
  it('the starting pistols kill round 1 zombies in two body shots or one headshot', () => {
    for (const id of ['warden', 'wraith', 'lodestar']) {
      expect(stk(WEAPONS[id], 0, 1), id).toBeLessThanOrEqual(2);
      expect(stk(WEAPONS[id], 0, 1, true), id).toBe(1);
    }
  });

  it('a headshot is worth at least ~1.8 body shots for every gun, and more than three for precision weapons', () => {
    for (const w of guns()) {
      expect(w.headMult, w.id).toBeGreaterThanOrEqual(1.8);
      if (w.category === 'sniper') expect(w.headMult, w.id).toBeGreaterThanOrEqual(4.5);
      if (w.category === 'pistol' && w.rpm < 500) expect(w.headMult, w.id).toBeGreaterThanOrEqual(3.5);
    }
    // the cap of the armoured heads still applies (brute and boss)
    const brute = { type: EnemyType.Brute } as SimEnemy;
    expect(partMult(brute, Part.Head, WEAPONS.requiem.headMult)).toBe(ENEMY_DEFS[EnemyType.Brute].headMultCap);
  });

  it('time to kill does not collapse with the rounds when the gun is upgraded on a sensible schedule', () => {
    // base gun early, first upgrade by round 15, second by 20, third by 30
    const plan: [number, number][] = [[1, 0], [5, 0], [10, 0], [15, 1], [20, 2], [30, 3]];
    for (const id of ['ranger', 'ak47', 'scar', 'wasp', 'thompson', 'grinder', 'bulwark']) {
      const w = WEAPONS[id];
      const ttk = plan.map(([r, t]) => (stk(w, t, r) - 1) * fireInterval(w, t));
      for (const v of ttk) expect(v, `${id} ${ttk.map((x) => x.toFixed(2))}`).toBeLessThanOrEqual(1.2);
    }
    // with the base gun, round 10 is still fine and round 20 is when an upgrade is due
    expect(stk(WEAPONS.ranger, 0, 10)).toBeLessThanOrEqual(10);
    expect(stk(WEAPONS.ranger, 0, 20)).toBeGreaterThan(stk(WEAPONS.ranger, 0, 10));
  });

  it('every category keeps its identity', () => {
    const W = WEAPONS;
    // snipers: the heaviest single shot, one headshot deep into the late game
    for (const id of ['longshot', 'huntsman', 'bastion', 'requiem']) expect(stk(W[id], 0, 20, true), id).toBe(1);
    // revolvers hit much harder per shot than the semi-automatic pistols
    for (const id of ['drifter', 'undertaker', 'sovereign']) expect(W[id].damage, id).toBeGreaterThan(W.marshal.damage);
    // shotguns: the biggest close-range trigger pull among the non-snipers
    for (const id of ['breacher', 'trench', 'ferryman', 'deadwood']) expect(pull(W[id], 0, false), id).toBeGreaterThan(pull(W.ak47, 0, false) * 3);
    // SMGs trade damage per shot for rate; LMGs out-sustain rifles
    expect(W.wasp.damage).toBeLessThan(W.ranger.damage);
    expect(W.wasp.rpm).toBeGreaterThan(W.ranger.rpm);
    const dps = (w: WeaponDef) => w.damage * w.pellets / fireInterval(w, 0);
    expect(dps(W.grinder)).toBeGreaterThan(dps(W.ranger));
    // launchers: area damage that kills a round 10 pack in one hit
    for (const id of ['thumper', 'bazooka']) expect(W[id].projectile!.splash, id).toBeGreaterThan(commonHealth(10));
  });
});

describe('economy', () => {
  it('kills pay more than before, headshots and specials more than body kills, growing a little with the round', () => {
    expect(killPoints('body', 1)).toBeGreaterThan(60);
    expect(killPoints('head', 1)).toBeGreaterThan(100);
    expect(killPoints('head', 1)).toBeGreaterThan(killPoints('body', 1) * 1.5);
    expect(killPoints('melee', 1)).toBeGreaterThan(killPoints('head', 1));
    expect(killPoints('body', 10)).toBeGreaterThan(killPoints('body', 1));
    expect(killPoints('body', 200)).toBe(POINTS.kill + POINTS.killRoundCap);
    expect(killPoints('body', 5, ENEMY_DEFS[EnemyType.Hunter].pointsMult)).toBeGreaterThan(killPoints('body', 5));
    expect(killPoints('body', 12, 20)).toBe(killPoints('body', 12) * 6);
  });

  it('a kill in the simulation pays exactly the table (no double award)', () => {
    const s = sim(8);
    const p = s.players.get(1)!;
    const [a, b] = frozen(s, 7);
    const before = p.points;
    s.killEnemyBy(a, p, 1, 0, 0, 0, 'bullet');
    expect(p.points - before).toBe(killPoints('head', 8));
    const mid = p.points;
    s.killEnemyBy(b, p, 0, 0, 0, 0, 'bullet');
    expect(p.points - mid).toBe(killPoints('body', 8));
  });

  it('clearing a round pays every player still in the match, into the team purse when shared', () => {
    for (const economy of ['individual', 'shared'] as const) {
      const s = sim(7, 2, economy);
      const [e] = frozen(s, 1);
      const p1 = s.players.get(1)!, p2 = s.players.get(2)!;
      const before = economy === 'shared' ? s.teamPoints : p2.points;
      s.killEnemyBy(e, null, 0, 0, 0, 0, 'bullet');
      s.step(TICK_DT);
      expect(s.phase).toBe(PHASE_INTERMISSION);
      if (economy === 'shared') expect(s.teamPoints - before).toBe(roundClearBonus(7) * 2);
      else { expect(p2.points - before).toBe(roundClearBonus(7)); expect(p1.points).toBe(p2.points); }
    }
    expect(roundClearBonus(5)).toBeGreaterThan(0);
    expect(roundClearBonus(100)).toBe(POINTS.roundBonusCap);
  });

  it('prices stay meaningful: a perfect round 10 pays about one upgrade, never the whole upgrade path', () => {
    const r = 10, n = 34;
    const income = n * (killPoints('head', r) + 4 * POINTS.hit) + roundClearBonus(r);
    expect(income).toBeLessThan(10000);
    expect(income).toBeGreaterThan(5000);
  });
});
