import { describe, expect, it } from 'vitest';
import { Part } from '../src/shared/body';
import { TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { WALLBUY_SCRAP_EARLY, WALLBUY_SCRAP_SLOTS, generateMap, validateMap } from '../src/shared/mapgen';
import {
  EF_PAINT, EF_SHOCK, ES_CHASE, ES_FALL, PHASE_ACTIVE, PROJ_KINDS, type GameEvent,
} from '../src/shared/protocol';
import { enemyFlags } from '../src/shared/sim/ai';
import { partCapsule, updateClouds, updateProjectiles } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS, boxPool, type WeaponDef } from '../src/shared/weapons';

const D = (id: string) => WEAPONS[id];
/** Sustained damage per second of one weapon against a single target (all pellets landing, reloads included). */
function sustained(d: WeaponDef) {
  const pull = d.damage * d.pellets + (d.projectile?.splash ?? 0);
  const perMag = d.mag * (60 / d.rpm) + (d.shellReload ? d.shellReload * d.mag : d.reload);
  return (pull * d.mag) / perMag;
}

function setup(round = 1, seed = 'scrap-seed') {
  const sim = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character: 'kade' }]);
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

/** A fresh zombie standing still `dist` meters away on a clear, flat line. */
function enemyAt(sim: Simulation, p: SimPlayer, dist: number, type = EnemyType.Common): SimEnemy {
  const e = sim.spawnEnemy(type, undefined, true)!;
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = p.x + Math.sin(a) * dist, z = p.z + Math.cos(a) * dist;
    let clear = true;
    for (let k = 1; k <= 8 && clear; k++) {
      const f = k / 8;
      if (Math.abs(sim.world.floorAt(p.x + (x - p.x) * f, p.z + (z - p.z) * f) - p.y) > 0.05) clear = false;
    }
    if (clear && sim.world.lineOfSight(p.x, p.y + 0.4, p.z, x, p.y + 0.4, z) && sim.world.lineOfSight(p.x, p.y + 1.7, p.z, x, p.y + 1.7, z)
      && sim.world.lineOfSight(p.x + 0.45, p.y + 0.4, p.z, x + 0.45, p.y + 0.4, z) && sim.world.lineOfSight(p.x - 0.45, p.y + 0.4, p.z, x - 0.45, p.y + 0.4, z)) {
      e.x = x; e.z = z; e.y = sim.world.floorAt(x, z);
      e.yaw = Math.atan2(p.x - x, p.z - z);
      e.state = ES_CHASE; e.stateT = 0;
      e.speed = 0; e.attackCd = 99; e.specialCd = 99;
      return e;
    }
  }
  throw new Error('no clear line');
}

function arm(p: SimPlayer, id: string) {
  p.weapons.push({ id, tier: 0, mag: D(id).mag, reserve: D(id).reserve });
  p.slot = p.weapons.length - 1;
  p.fireClock = 0;
}

/** Aim at a body part (compensating the drop of lobbed rounds) and pull the trigger once. */
function fireAt(sim: Simulation, p: SimPlayer, e: SimEnemy, part = Part.Chest) {
  const c = partCapsule(e, part) ?? partCapsule(e, Part.Abdomen)!;
  let tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
  const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
  const pr = D(p.weapons[p.slot].id).projectile;
  if (pr && pr.gravity > 0) {
    const dist = Math.hypot(tx - ox, tz - oz), t = dist / pr.speed;
    ty += 0.5 * pr.gravity * t * t + 0.1;
  }
  const l = Math.hypot(tx - ox, ty - oy, tz - oz);
  p.reloadUntil = 0; p.fireClock = 0;
  sim.handle(1, { t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
}

/** Lets projectiles fly / clouds live for `sec` seconds, collecting the events. */
function fly(sim: Simulation, sec: number): GameEvent[] {
  const out: GameEvent[] = [];
  for (let t = 0; t < sec / TICK_DT; t++) {
    updateProjectiles(sim, TICK_DT);
    updateClouds(sim, TICK_DT);
    out.push(...sim.events);
    sim.events.length = 0;
  }
  return out;
}

function pullsToKill(id: string, round: number, dist: number, part = Part.Chest): number {
  const { sim, p } = setup(round);
  const e = enemyAt(sim, p, dist);
  arm(p, id);
  for (let n = 1; n <= 40; n++) {
    p.weapons[p.slot].mag = 99;
    fireAt(sim, p, e, part);
    fly(sim, 1.2);
    if (e.dead) return n;
    // knocked-down / staggered targets are put back on their feet so every pull aims at the same pose
    e.state = ES_CHASE; e.stagger = 0;
  }
  return Infinity;
}

describe('scrap line: definitions and balance', () => {
  it('twelve improvised commons, sold only on walls', () => {
    expect(SCRAP_IDS.length).toBe(12);
    expect(new Set(SCRAP_IDS).size).toBe(12);
    for (const id of SCRAP_IDS) {
      const d = D(id);
      expect(d, id).toBeTruthy();
      expect(d.rarity, id).toBe('common');
      expect(d.family, id).toBe('scrap');
      expect(d.boxWeight, id).toBe(0);
      expect(d.wallCost!, id).toBeGreaterThanOrEqual(300);
      expect(d.wallCost!, id).toBeLessThanOrEqual(1100);
      expect(d.caliber && d.variant, id).toBeTruthy();
      expect(d.tierNames.length).toBe(3);
    }
    expect(boxPool('kade', []).some((d) => (SCRAP_IDS as readonly string[]).includes(d.id))).toBe(false);
  });

  it('every one is a different machine (no two share fire rate, magazine and damage)', () => {
    const sig = new Set(SCRAP_IDS.map((id) => { const d = D(id); return `${d.damage}/${d.pellets}/${d.rpm}/${d.mag}/${d.projectile?.kind ?? 'hit'}`; }));
    expect(sig.size).toBe(12);
  });

  it('useful in the early rounds but never better than the guns above them', () => {
    const ranger = sustained(D('ranger')), wasp = sustained(D('wasp'));
    for (const id of SCRAP_IDS) {
      const d = D(id);
      expect(sustained(d), id).toBeLessThan(Math.min(ranger, wasp) * 0.75);
      // a round 1 zombie (100 hp) goes down in at most five landed pulls
      // (the paint marker trades damage for blinding clouds)
      if (id !== 'paint') expect(d.damage * d.pellets + (d.projectile?.splash ?? 0), id).toBeGreaterThanOrEqual(20);
    }
    // the cheapest are the weakest: the dearest scrap gun costs less than the cheapest experimental uncommon
    expect(Math.max(...SCRAP_IDS.map((id) => D(id).wallCost!))).toBeLessThan(Math.min(...UNCOMMON_IDS.map((id) => D(id).wallCost!)));
  });

  it('later-round wall buys are the stronger scrap guns', () => {
    const early = SCRAP_IDS.filter((id) => !D(id).wallRound), late = SCRAP_IDS.filter((id) => (D(id).wallRound ?? 1) >= 3);
    expect(early.length).toBeGreaterThanOrEqual(WALLBUY_SCRAP_EARLY + 2);
    const avg = (ids: readonly string[]) => ids.reduce((s, id) => s + D(id).wallCost!, 0) / ids.length;
    expect(avg(late)).toBeGreaterThan(avg(early));
  });
});

describe('scrap line: firing in the simulation', () => {
  it('each weapon kills a round 1 zombie at 6 m with a handful of pulls, spending exactly one round per pull', () => {
    for (const id of SCRAP_IDS) {
      const n = pullsToKill(id, 1, 6);
      if (process.env.SCRAP_LOG) console.log(id, n, pullsToKill(id, 3, 8), pullsToKill(id, 5, 8));
      expect(n, id).toBeLessThanOrEqual(id === 'paint' ? 8 : 5);
      const { sim, p } = setup(1);
      arm(p, id);
      const before = p.weapons[p.slot].mag;
      const e = enemyAt(sim, p, 6);
      fireAt(sim, p, e);
      expect(p.weapons[p.slot].mag, id).toBe(before - 1);
      expect(sim.events.filter((v) => v.e === 'shot').length, id).toBe(1);
    }
  });

  it('projectile weapons launch their own kind of round; the junk launcher throws a fistful', () => {
    const kinds: Record<string, string> = { junk: 'junk', sling: 'stone', coconut: 'coconut', bottlerocket: 'bottle', harpoon: 'harpoon', paint: 'paint' };
    for (const [id, kind] of Object.entries(kinds)) {
      const { sim, p } = setup(1);
      arm(p, id);
      const e = enemyAt(sim, p, 8);
      fireAt(sim, p, e);
      expect(sim.projectiles.length, id).toBe(D(id).pellets);
      for (const q of sim.projectiles) expect(PROJ_KINDS[q.kind], id).toBe(kind);
    }
    expect(D('junk').pellets).toBeGreaterThanOrEqual(4);
  });

  it('sling stones reward headshots', () => {
    expect(pullsToKill('sling', 3, 7, Part.Head)).toBeLessThan(pullsToKill('sling', 3, 7, Part.Chest));
  });

  it('the harpoon fells a round 3 zombie in one hit', () => {
    expect(pullsToKill('harpoon', 3, 8)).toBe(1);
  });

  it('a coconut knocks a zombie off its feet, but not a brute', () => {
    const { sim, p } = setup(6);
    arm(p, 'coconut');
    const e = enemyAt(sim, p, 7);
    fireAt(sim, p, e);
    const ev = fly(sim, 0.8);
    expect(ev.some((v) => v.e === 'pimpact' && v.hit === 1)).toBe(true);
    expect(e.state).toBe(ES_FALL);
    const s2 = setup(6);
    arm(s2.p, 'coconut');
    const b = enemyAt(s2.sim, s2.p, 7, EnemyType.Brute);
    fireAt(s2.sim, s2.p, b);
    fly(s2.sim, 0.8);
    expect(b.state).not.toBe(ES_FALL);
  });

  it('a coconut that misses bounces and rolls before it stops', () => {
    const { sim, p } = setup(1);
    arm(p, 'coconut');
    sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: 0, dy: -0.35, dz: -0.94 });
    const ev = fly(sim, 6);
    expect(ev.filter((v) => v.e === 'pimpact').length).toBeGreaterThanOrEqual(1);
    expect(sim.projectiles.length).toBe(0);
  });

  it('bottle rockets swerve and burst in small blasts', () => {
    const { sim, p } = setup(1);
    arm(p, 'bottlerocket');
    const e = enemyAt(sim, p, 6);
    const hp = e.hp;
    fireAt(sim, p, e);
    const q = sim.projectiles[0];
    const v0 = Math.atan2(q.vx, q.vz);
    fly(sim, 0.1);
    const v1 = Math.atan2(q.vx, q.vz);
    expect(Math.abs(v1 - v0)).toBeGreaterThan(1e-4);
    const ev = fly(sim, 3);
    const ex = ev.filter((v) => v.e === 'explode');
    expect(ex.length).toBe(1);
    expect(ex[0].e === 'explode' && ex[0].k).toBe('bottle');
    expect(ex[0].e === 'explode' && ex[0].r).toBeLessThan(3.5);
    expect(e.dead || e.hp < hp).toBe(true);
  });

  it('a bottle rocket fired into the open bursts in the air on its fuse', () => {
    const { sim, p } = setup(1);
    arm(p, 'bottlerocket');
    sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: 0, dy: 1, dz: 0.01 });
    const ev = fly(sim, 4);
    expect(ev.some((v) => v.e === 'explode')).toBe(true);
    expect(sim.projectiles.length).toBe(0);
  });

  it('the pocket stun gun slows what it hits and shows it on the creature', () => {
    const { sim, p } = setup(5);
    arm(p, 'shock');
    const e = enemyAt(sim, p, 5);
    fireAt(sim, p, e);
    expect(sim.events.some((v) => v.e === 'zap' && v.id === e.id)).toBe(true);
    expect(e.slow).toBeGreaterThan(1);
    expect(enemyFlags(e) & EF_SHOCK).toBeTruthy();
    // the slow wears off
    updateClouds(sim, 5);
    expect(enemyFlags(e) & EF_SHOCK).toBe(0);
  });

  it('a slowed zombie covers less ground than a fresh one', () => {
    const run = (shock: boolean) => {
      const { sim, p } = setup(5);
      const e = enemyAt(sim, p, 8);
      e.speed = 2.5; e.attackCd = 0;
      if (shock) { e.slow = 99; e.slowMult = 0.5; }
      const d0 = Math.hypot(e.x - p.x, e.z - p.z);
      for (let t = 0; t < 1.5 / TICK_DT; t++) { sim.step(TICK_DT); e.slow = shock ? 99 : 0; }
      return d0 - Math.hypot(e.x - p.x, e.z - p.z);
    };
    expect(run(true)).toBeLessThan(run(false) * 0.7);
  });

  it('paint capsules burst into a cloud that blinds the creatures inside it', () => {
    const { sim, p } = setup(1);
    arm(p, 'paint');
    const e = enemyAt(sim, p, 9);
    e.hp = e.maxHp = 1e6;
    fireAt(sim, p, e);
    fly(sim, 0.6);
    expect(sim.clouds.length).toBe(1);
    expect(enemyFlags(e) & EF_PAINT).toBeTruthy();
    const snap = sim.snapshot();
    expect(snap.clouds!.length).toBe(1);
    expect(snap.clouds![0].length).toBe(8);
    // more capsules on the same spot feed the same cloud instead of stacking new ones
    for (let k = 0; k < 6; k++) { fireAt(sim, p, e); fly(sim, 0.4); }
    expect(sim.clouds.length).toBeLessThanOrEqual(2);
    // clouds fade
    fly(sim, 10);
    expect(sim.clouds.length).toBe(0);
  });

  it('a blinded zombie loses its prey: it gropes around instead of closing in', () => {
    const run = (blind: boolean) => {
      const { sim, p } = setup(5);
      const e = enemyAt(sim, p, 8);
      e.speed = 2.5;
      const d0 = Math.hypot(e.x - p.x, e.z - p.z);
      for (let t = 0; t < 2 / TICK_DT; t++) { if (blind) e.blind = 5; sim.step(TICK_DT); }
      return d0 - Math.hypot(e.x - p.x, e.z - p.z);
    };
    expect(run(true)).toBeLessThan(run(false) * 0.4);
  });

  it('the sawed-off throws a wide, flat pattern', () => {
    const { sim, p } = setup(1);
    arm(p, 'doublebarrel');
    p.ads = false;
    let h = 0, v = 0;
    for (let k = 0; k < 20; k++) {
      p.reloadUntil = 0; p.fireClock = 0; p.weapons[p.slot].mag = 2;
      sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + 1.6, oz: p.z, dx: 0, dy: 0, dz: -1 });
      const shot = sim.events.find((x) => x.e === 'shot');
      sim.events.length = 0;
      if (!shot || shot.e !== 'shot') continue;
      for (let i = 0; i < shot.ends.length; i += 4) {
        const dz = shot.ends[i + 2] - p.z;
        if (Math.abs(dz) < 0.5) continue;
        h += Math.abs((shot.ends[i] - p.x) / dz); v += Math.abs((shot.ends[i + 1] - (p.y + 1.6)) / dz);
      }
    }
    expect(h).toBeGreaterThan(v * 1.4);
  });

  it('every projectile impact is reported once (no duplicated events for the clients)', () => {
    const { sim, p } = setup(1);
    arm(p, 'sling');
    const e = enemyAt(sim, p, 7);
    e.hp = e.maxHp = 1e6;
    fireAt(sim, p, e);
    const ev = fly(sim, 2).filter((v) => v.e === 'pimpact');
    expect(ev.length).toBe(1);
    expect(sim.projectiles.length).toBe(0);
  });
});

describe('scrap line: wall buys', () => {
  it('every map hangs its share of scrap guns, early ones first, all reachable and deterministic', () => {
    for (const seed of ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot']) {
      const m = generateMap(seed);
      expect(validateMap(m).ok, seed).toBe(true);
      const scrap = m.wallbuys.filter((b) => (SCRAP_IDS as readonly string[]).includes(b.weapon));
      expect(scrap.length, seed).toBe(WALLBUY_SCRAP_SLOTS);
      expect(new Set(scrap.map((b) => b.weapon)).size, seed).toBe(WALLBUY_SCRAP_SLOTS);
      expect(scrap.slice(0, WALLBUY_SCRAP_EARLY).every((b) => !D(b.weapon).wallRound), seed).toBe(true);
      // no two wall buys share a cell
      expect(new Set(m.wallbuys.map((b) => b.cell)).size, seed).toBe(m.wallbuys.length);
      expect(generateMap(seed).wallbuys).toEqual(m.wallbuys);
    }
  });

  it('different maps sell different scrap guns', () => {
    const sets = ['a1', 'b2', 'c3', 'd4', 'e5'].map((s) => generateMap(s).wallbuys.filter((b) => (SCRAP_IDS as readonly string[]).includes(b.weapon)).map((b) => b.weapon).sort().join());
    expect(new Set(sets).size).toBeGreaterThan(1);
  });

  it('a later-round scrap gun is refused before its round, sold after it; ammo refills work', () => {
    let found = false;
    for (const seed of ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel']) {
      const { sim, p } = setup(1, seed);
      const wb = sim.map.wallbuys.find((b) => (D(b.weapon).wallRound ?? 1) > 1);
      if (!wb) continue;
      found = true;
      sim.zoneOpen.add(sim.map.zoneOfRoom[wb.room]);
      p.x = wb.x + wb.nx * 0.8; p.z = wb.z + wb.nz * 0.8; p.y = sim.world.floorAt(p.x, p.z);
      p.points = 99999;
      sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
      expect(sim.events.some((v) => v.e === 'deny' && v.why.includes(`rodada ${D(wb.weapon).wallRound}`)), seed).toBe(true);
      expect(p.weapons.some((w) => w.id === wb.weapon)).toBe(false);
      sim.round = D(wb.weapon).wallRound!;
      sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
      expect(p.weapons.some((w) => w.id === wb.weapon), seed).toBe(true);
      expect(p.points).toBe(99999 - D(wb.weapon).wallCost!);
      const w = p.weapons.find((x) => x.id === wb.weapon)!;
      w.reserve = 0;
      sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
      expect(w.reserve).toBe(D(wb.weapon).reserve);
      break;
    }
    expect(found).toBe(true);
  });
});
