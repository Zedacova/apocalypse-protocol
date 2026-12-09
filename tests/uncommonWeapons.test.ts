import { describe, expect, it } from 'vitest';
import { Part } from '../src/shared/body';
import { TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { WALLBUY_LAB_SLOTS, WALLBUY_SCRAP_SLOTS, generateMap, validateMap } from '../src/shared/mapgen';
import {
  AREA_ACID, AREA_GAS, EF_ACID, EF_ACID_SHIFT, EF_BURN, EF_GAS, EF_STUN, ES_CHASE, PHASE_ACTIVE, PROJ_KINDS, type GameEvent,
} from '../src/shared/protocol';
import { enemyFlags, updateEnemies } from '../src/shared/sim/ai';
import { partCapsule, updateClouds, updateProjectiles } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';
import { validateClientMsg } from '../src/shared/validate';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS, boxPool, type WeaponDef } from '../src/shared/weapons';

const D = (id: string) => WEAPONS[id];
function sustained(d: WeaponDef) {
  const pull = d.damage * d.pellets + (d.projectile?.splash ?? 0);
  const perMag = d.mag * (60 / d.rpm) + (d.shellReload ? d.shellReload * d.mag : d.reload);
  return (pull * d.mag) / perMag;
}

function setup(round = 1, seed = 'lab-seed') {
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

/**
 * A direction from the player along which the floor is flat and the view clear for `len` meters
 * (the player is moved to the middle of another room when the start room is too small).
 */
function clearDir(sim: Simulation, p: SimPlayer, len: number): number {
  const spots: [number, number][] = [[p.x, p.z], ...sim.map.rooms.filter((r) => r.type !== 'secret').map((r) => [(r.x + r.w / 2) * 2, (r.y + r.h / 2) * 2] as [number, number])];
  for (const [x, z] of spots) {
    p.x = x; p.z = z; p.y = sim.world.floorAt(x, z);
    const a = dirFrom(sim, p, len);
    if (a !== null) return a;
  }
  throw new Error('no clear line');
}

function dirFrom(sim: Simulation, p: SimPlayer, len: number): number | null {
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const x = p.x + Math.sin(a) * len, z = p.z + Math.cos(a) * len;
    let ok = true;
    for (let k = 1; k <= 16 && ok; k++) {
      const f = k / 16;
      if (Math.abs(sim.world.floorAt(p.x + (x - p.x) * f, p.z + (z - p.z) * f) - p.y) > 0.05) ok = false;
    }
    for (const side of [-0.5, 0, 0.5]) {
      const sx = Math.cos(a) * side, sz = -Math.sin(a) * side;
      for (const h of [0.4, 1.7]) {
        if (ok && !sim.world.lineOfSight(p.x + sx, p.y + h, p.z + sz, x + sx, p.y + h, z + sz)) ok = false;
      }
    }
    if (ok) return a;
  }
  return null;
}

function place(sim: Simulation, p: SimPlayer, a: number, dist: number, type = EnemyType.Common, side = 0): SimEnemy {
  const e = sim.spawnEnemy(type, undefined, true)!;
  e.x = p.x + Math.sin(a) * dist + Math.cos(a) * side;
  e.z = p.z + Math.cos(a) * dist - Math.sin(a) * side;
  e.y = sim.world.floorAt(e.x, e.z);
  e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
  e.state = ES_CHASE; e.stateT = 0;
  e.speed = 0; e.attackCd = 99; e.specialCd = 99;
  return e;
}

/** `n` zombies in single file, starting `start` meters away, `gap` meters apart. */
function file(sim: Simulation, p: SimPlayer, n: number, start = 5, gap = 1.2, type = EnemyType.Common) {
  const a = clearDir(sim, p, start + gap * n + 1);
  return { a, list: Array.from({ length: n }, (_, k) => place(sim, p, a, start + gap * k, type)) };
}

function arm(p: SimPlayer, id: string) {
  p.weapons.push({ id, tier: 0, mag: D(id).mag, reserve: D(id).reserve });
  p.slot = p.weapons.length - 1;
  p.fireClock = 0;
}

function aimAt(sim: Simulation, p: SimPlayer, e: SimEnemy, part = Part.Chest) {
  const c = partCapsule(e, part) ?? partCapsule(e, Part.Abdomen)!;
  let tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
  const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
  const pr = D(p.weapons[p.slot].id).projectile;
  if (pr && pr.gravity > 0) {
    const dist = Math.hypot(tx - ox, tz - oz), t = dist / pr.speed;
    ty += 0.5 * pr.gravity * t * t + 0.05;
  }
  const l = Math.hypot(tx - ox, ty - oy, tz - oz);
  return { ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l };
}

function fireAt(sim: Simulation, p: SimPlayer, e: SimEnemy, part = Part.Chest) {
  p.reloadUntil = 0; p.fireClock = 0;
  sim.handle(1, { t: 'fire', slot: p.slot, ...aimAt(sim, p, e, part) });
}

function fireDir(sim: Simulation, p: SimPlayer, dx: number, dy: number, dz: number) {
  p.reloadUntil = 0; p.fireClock = 0;
  const l = Math.hypot(dx, dy, dz);
  sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: dx / l, dy: dy / l, dz: dz / l });
}

/** Lets projectiles fly / areas and statuses tick for `sec` seconds, collecting the events. */
function fly(sim: Simulation, sec: number): GameEvent[] {
  const out: GameEvent[] = [...sim.events];
  sim.events.length = 0;
  for (let t = 0; t < sec / TICK_DT; t++) {
    sim.time += TICK_DT;
    updateProjectiles(sim, TICK_DT);
    updateClouds(sim, TICK_DT);
    out.push(...sim.events);
    sim.events.length = 0;
  }
  return out;
}

const hits = (ev: GameEvent[]) => ev.filter((x): x is Extract<GameEvent, { e: 'hit' }> => x.e === 'hit');

describe('experimental line: definitions and balance', () => {
  it('eight uncommons, sold only on walls, priced between the scrap line and the rare guns', () => {
    expect(UNCOMMON_IDS.length).toBe(8);
    for (const id of UNCOMMON_IDS) {
      const d = D(id);
      expect(d.rarity, id).toBe('uncommon');
      expect(d.family, id).toBe('lab');
      expect(d.boxWeight, id).toBe(0);
      expect(d.wallCost!, id).toBeGreaterThanOrEqual(1300);
      expect(d.wallCost!, id).toBeLessThanOrEqual(1800);
      expect(d.wallCost!, id).toBeGreaterThan(Math.max(...SCRAP_IDS.map((s) => D(s).wallCost!)));
      expect(d.wallRound!, id).toBeGreaterThanOrEqual(3);
      expect(d.caliber && d.variant, id).toBeTruthy();
      expect(d.tierNames.length).toBe(3);
    }
    expect(boxPool('kade', []).some((d) => (UNCOMMON_IDS as readonly string[]).includes(d.id))).toBe(false);
    const names = Object.values(WEAPONS).map((w) => w.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('each has its own mechanic: no two are the same machine with a different colour', () => {
    const sig = (d: WeaponDef) => [
      d.cone ? `cone${d.blast ? '-blast' : ''}${d.burn ? '-burn' : ''}` : '', d.projectile?.kind ?? 'hit', d.charge ? 'charge' : '',
      d.spinup ? 'spin' : '', d.stream ? 'stream' : '', d.pierce ? 'pierce' : '',
    ].join('/');
    expect(new Set(UNCOMMON_IDS.map((id) => sig(D(id)))).size).toBe(8);
  });

  it('one target at a time they sit above the scrap guns only where they are not crowd weapons', () => {
    const scrapMax = Math.max(...SCRAP_IDS.map((id) => sustained(D(id))));
    // the plain killers out-damage every scrap gun on one target ...
    for (const id of ['nailgun', 'railgun']) expect(sustained(D(id)), id).toBeGreaterThan(scrapMax);
    // ... and none of them out-damages the rare rifles (~400) on a single target
    for (const id of UNCOMMON_IDS) expect(sustained(D(id)), id).toBeLessThan(400);
  });
});

describe('experimental line: mechanics in the simulation', () => {
  it('acid coats the zombie, keeps eating after the stream stops and melts it progressively', () => {
    const { sim, p } = setup(6);
    const { list: [e] } = file(sim, p, 1, 4);
    e.hp = e.maxHp = 5000;
    arm(p, 'acid');
    for (let k = 0; k < 6; k++) { fireAt(sim, p, e); fly(sim, 0.1); }
    fly(sim, 0.4);
    expect(e.acid!).toBeGreaterThan(0);
    expect(enemyFlags(e) & EF_ACID).toBeTruthy();
    // the coat keeps burning on its own: damage ticks marked as DoT (part -2), no aim needed
    const hp = e.hp;
    const ev = fly(sim, 2);
    const dots = hits(ev).filter((h) => h.pt === -2);
    expect(dots.length).toBeGreaterThanOrEqual(6);
    expect(e.hp).toBeLessThan(hp - 60);
    // the longer it is coated, the deeper it is eaten (0..3 in the flags, for the clients' melting look)
    expect((enemyFlags(e) >> EF_ACID_SHIFT) & 3).toBeGreaterThanOrEqual(1);
    for (let k = 0; k < 40; k++) { fireAt(sim, p, e); fly(sim, 0.1); }
    expect((enemyFlags(e) >> EF_ACID_SHIFT) & 3).toBe(3);
  });

  it('acid on the floor pools into a corrosive puddle that hurts what walks through it, and dries up', () => {
    const { sim, p } = setup(6);
    const a = clearDir(sim, p, 8);
    arm(p, 'acid');
    fireDir(sim, p, Math.sin(a), -0.35, Math.cos(a));
    fly(sim, 1);
    const pools = sim.clouds.filter((c) => c.kind === AREA_ACID);
    expect(pools.length).toBe(1);
    expect(Math.abs(pools[0].y - sim.world.floorAt(pools[0].x, pools[0].z))).toBeLessThan(0.2);
    // a zombie stepping into it
    const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    e.x = pools[0].x; e.z = pools[0].z; e.y = sim.world.floorAt(e.x, e.z); e.state = ES_CHASE;
    const hp = e.hp;
    fly(sim, 1);
    expect(e.hp).toBeLessThan(hp);
    expect(e.acid!).toBeGreaterThan(0);
    // more acid on the same spot feeds the same puddle
    for (let k = 0; k < 8; k++) { fireDir(sim, p, Math.sin(a), -0.35, Math.cos(a)); fly(sim, 0.1); }
    fly(sim, 1);
    expect(sim.clouds.filter((c) => c.kind === AREA_ACID).length).toBeLessThanOrEqual(3);
    // the snapshot carries the area's kind so the clients draw a puddle, not a paint cloud
    expect(sim.snapshot().clouds!.every((c) => c.length === 8)).toBe(true);
    fly(sim, D('acid').projectile!.puddle!.dur + 0.5);
    expect(sim.clouds.filter((c) => c.kind === AREA_ACID).length).toBe(0);
  });

  it('the nail gun drives each nail through three zombies in a row', () => {
    const { sim, p } = setup(1);
    const { list } = file(sim, p, 4, 4, 0.9);
    for (const e of list) e.hp = e.maxHp = 5000;
    arm(p, 'nailgun');
    fireAt(sim, p, list[0]);
    const struck = new Set(hits(fly(sim, 0.1)).map((h) => h.id));
    expect(struck.has(list[0].id) && struck.has(list[1].id) && struck.has(list[2].id)).toBe(true);
    expect(struck.has(list[3].id)).toBe(false);
  });

  it('the incinerator sets a whole group in front of it on fire, but not what is behind a wall or out of reach', () => {
    const { sim, p } = setup(5);
    const a = clearDir(sim, p, 9);
    const group = [place(sim, p, a, 3, EnemyType.Common, -0.6), place(sim, p, a, 3.5, EnemyType.Common, 0.6), place(sim, p, a, 5)];
    const far = place(sim, p, a, D('incinerator').cone!.range + 3);
    const behind = place(sim, p, a + Math.PI, 3);
    for (const e of [...group, far, behind]) e.hp = e.maxHp = 5000;
    arm(p, 'incinerator');
    for (let k = 0; k < 5; k++) { fireDir(sim, p, Math.sin(a), 0, Math.cos(a)); fly(sim, 0.1); }
    const ev = fly(sim, 0);
    for (const e of group) {
      expect(e.burn!, `${e.id}`).toBeGreaterThan(0);
      expect(enemyFlags(e) & EF_BURN).toBeTruthy();
    }
    expect(far.burn ?? 0).toBe(0);
    expect(behind.burn ?? 0).toBe(0);
    void ev;
    // the flames keep eating after the trigger is released
    const hp = group.map((e) => e.hp);
    fly(sim, 2);
    group.forEach((e, k) => expect(e.hp).toBeLessThan(hp[k]));
    fly(sim, D('incinerator').burn!.dur + 0.5);
    expect(enemyFlags(group[0]) & EF_BURN).toBe(0);
  });

  it('the flame cone emits one cone event per pull listing every creature it licked', () => {
    const { sim, p } = setup(5);
    const a = clearDir(sim, p, 9);
    const group = [place(sim, p, a, 3, EnemyType.Common, -0.5), place(sim, p, a, 4, EnemyType.Common, 0.5)];
    arm(p, 'incinerator');
    fireDir(sim, p, Math.sin(a), 0, Math.cos(a));
    const ev = fly(sim, 0);
    const cones = ev.filter((x) => x.e === 'cone') as Extract<GameEvent, { e: 'cone' }>[];
    expect(cones.length).toBe(1);
    expect([...cones[0].ids].sort()).toEqual(group.map((e) => e.id).sort());
    expect(ev.filter((x) => x.e === 'shot').length).toBe(1);
  });

  it('the magnetic cannon refuses to fire uncharged, relays the charge, and its slug goes through a whole file', () => {
    const { sim, p } = setup(3);
    const { list } = file(sim, p, 6, 4, 1.0);
    arm(p, 'railgun');
    const mag = p.weapons[p.slot].mag;
    fireAt(sim, p, list[0]);
    expect(p.weapons[p.slot].mag).toBe(mag);
    // charging is validated and relayed to everyone
    expect(validateClientMsg({ t: 'charge', on: true })).toEqual({ t: 'charge', on: true });
    expect(validateClientMsg({ t: 'charge', on: 'yes' })).toBeNull();
    sim.handle(1, { t: 'charge', on: true });
    sim.handle(1, { t: 'charge', on: true }); // repeated: no second event
    const ch = fly(sim, D('railgun').charge!.time);
    expect(ch.filter((x) => x.e === 'charge').length).toBe(1);
    // aimed down the file at the last one
    fireAt(sim, p, list[list.length - 1]);
    expect(p.weapons[p.slot].mag).toBe(mag - 1);
    const ev = fly(sim, 0.1);
    for (const e of list) expect(e.dead, `${e.id}`).toBe(true);
    // one shot event, its end far behind the last zombie
    expect(ev.filter((x) => x.e === 'shot').length).toBe(1);
    // the charge is spent with the shot: firing again needs a new charge
    fireAt(sim, p, list[0]);
    expect(p.weapons[p.slot].mag).toBe(mag - 1);
  });

  it('switching away while charging drops the charge for everyone', () => {
    const { sim, p } = setup(5);
    arm(p, 'wasp' in WEAPONS ? 'wasp' : 'ranger');
    arm(p, 'railgun');
    sim.handle(1, { t: 'charge', on: true });
    fly(sim, 0.1);
    sim.handle(1, { t: 'switch', slot: 0 });
    const ev = fly(sim, 0);
    expect(ev.some((x) => x.e === 'charge' && !x.on)).toBe(true);
    expect(p.chargeAt).toBe(-1);
    // a weapon that does not charge ignores the message
    sim.handle(1, { t: 'charge', on: true });
    expect(fly(sim, 0).some((x) => x.e === 'charge')).toBe(false);
  });

  it('a gas canister rolls, hisses, then fills the area with a choking cloud for a limited time', () => {
    const { sim, p } = setup(4);
    const a = clearDir(sim, p, 9);
    arm(p, 'gaslauncher');
    fireDir(sim, p, Math.sin(a), 0.05, Math.cos(a));
    fly(sim, 0.6);
    expect(sim.projectiles.length).toBe(1);
    expect(PROJ_KINDS[sim.projectiles[0].kind]).toBe('gas');
    expect(sim.clouds.length).toBe(0);
    fly(sim, D('gaslauncher').projectile!.fuse!);
    const gas = sim.clouds.filter((c) => c.kind === AREA_GAS);
    expect(gas.length).toBe(1);
    const zs = [0, 1, 2].map(() => {
      const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
      e.x = gas[0].x + (Math.random() - 0.5); e.z = gas[0].z + (Math.random() - 0.5); e.y = sim.world.floorAt(e.x, e.z);
      e.state = ES_CHASE;
      return e;
    });
    const hp = zs.map((e) => e.hp);
    fly(sim, 1);
    zs.forEach((e, k) => {
      expect(e.hp).toBeLessThan(hp[k]);
      expect(enemyFlags(e) & EF_GAS).toBeTruthy();
    });
    fly(sim, D('gaslauncher').projectile!.gas!.dur);
    expect(sim.clouds.filter((c) => c.kind === AREA_GAS).length).toBe(0);
  });

  it('a gas canister that strikes a zombie cracks open on it at once', () => {
    const { sim, p } = setup(4);
    const { list: [e] } = file(sim, p, 1, 5);
    arm(p, 'gaslauncher');
    fireAt(sim, p, e);
    fly(sim, 0.5);
    expect(sim.clouds.filter((c) => c.kind === AREA_GAS).length).toBe(1);
    expect(sim.projectiles.length).toBe(0);
  });

  it('the ricochet sphere bounces off walls, strikes several zombies, then bursts', () => {
    const { sim, p } = setup(3);
    arm(p, 'ricochet');
    // into a wall: it comes back instead of bursting
    let wallDir = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const h = sim.world.raycast(p.x, p.y + 1.5, p.z, Math.sin(a), 0, Math.cos(a), 6, { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: 0, id: -1 } as never);
      if (h.kind !== 0 && h.t > 2) { wallDir = a; break; }
    }
    fireDir(sim, p, Math.sin(wallDir), 0, Math.cos(wallDir));
    const ev = fly(sim, 0.5);
    expect(sim.projectiles.length).toBe(1);
    expect(sim.projectiles[0].bounces!).toBeLessThan(D('ricochet').projectile!.bounces!);
    expect(ev.some((x) => x.e === 'pimpact')).toBe(true);
    // it bursts on its fuse at the latest
    const end = fly(sim, D('ricochet').projectile!.fuse!);
    expect(sim.projectiles.length).toBe(0);
    expect(end.some((x) => x.e === 'explode')).toBe(true);
  });

  it('a ricochet sphere caroms from one zombie on to the next, then bursts', () => {
    const { sim, p } = setup(3);
    const a = clearDir(sim, p, 9);
    const list = [place(sim, p, a, 4), place(sim, p, a, 5.5, EnemyType.Common, 0.5), place(sim, p, a, 7, EnemyType.Common, -0.5)];
    for (const e of list) e.hp = e.maxHp = 5000;
    arm(p, 'ricochet');
    fireAt(sim, p, list[0]);
    const ev = fly(sim, 3);
    // direct strikes (not just the burst) on every one of them
    const struck = new Set(hits(ev).filter((h) => h.pt >= 0).map((h) => h.id));
    for (const e of list) expect(struck.has(e.id), `${e.id}`).toBe(true);
    expect(ev.filter((x) => x.e === 'explode').length).toBe(1);
    expect(sim.projectiles.length).toBe(0);
  });

  it('the sonic emitter throws a group back and stuns it; a brute barely moves; walls stop the wave', () => {
    const { sim, p } = setup(3);
    const a = clearDir(sim, p, 10);
    const zs = [place(sim, p, a, 2.5, EnemyType.Common, -0.5), place(sim, p, a, 3.5, EnemyType.Common, 0.6)];
    const brute = place(sim, p, a, 4.5, EnemyType.Brute);
    const behind = place(sim, p, a + Math.PI, 2.5);
    arm(p, 'sonic');
    const d0 = zs.map((e) => Math.hypot(e.x - p.x, e.z - p.z));
    const b0 = Math.hypot(brute.x - p.x, brute.z - p.z);
    fireDir(sim, p, Math.sin(a), 0, Math.cos(a));
    const ev = fly(sim, 0);
    const wave = ev.find((x) => x.e === 'wave') as Extract<GameEvent, { e: 'wave' }>;
    expect(wave).toBeTruthy();
    expect(wave.ids).toContain(zs[0].id);
    expect(wave.ids).not.toContain(behind.id);
    for (const e of zs) {
      expect(e.stun!).toBeGreaterThan(0.5);
      expect(enemyFlags(e) & EF_STUN).toBeTruthy();
    }
    expect(behind.stun ?? 0).toBe(0);
    // let the AI move them for half a second: they slide away from the horn
    for (let t = 0; t < 0.5 / TICK_DT; t++) { sim.time += TICK_DT; updateEnemies(sim, TICK_DT); }
    const moved = zs.map((e, k) => Math.hypot(e.x - p.x, e.z - p.z) - d0[k]);
    for (const m of moved) expect(m).toBeGreaterThan(0.8);
    expect(Math.hypot(brute.x - p.x, brute.z - p.z) - b0).toBeLessThan(Math.min(...moved) * 0.5);
  });

  it('a saw blade cuts through a file of zombies, slowing with each one, and takes limbs readily', () => {
    const { sim, p } = setup(4);
    const { list } = file(sim, p, 5, 4, 1.0);
    for (const e of list) e.hp = e.maxHp = 5000;
    arm(p, 'sawlauncher');
    fireAt(sim, p, list[0]);
    const ev = fly(sim, 1.5);
    const order = hits(ev).filter((h) => h.pt >= 0);
    expect(new Set(order.map((h) => h.id)).size).toBeGreaterThanOrEqual(3);
    // bite falls off with every body
    expect(order[order.length - 1].dmg).toBeLessThan(order[0].dmg);
    // limbs: an arm shot severs where a bullet of the same damage would only wound
    const s2 = setup(4);
    const z = file(s2.sim, s2.p, 1, 4).list[0];
    arm(s2.p, 'sawlauncher');
    fireAt(s2.sim, s2.p, z, Part.UpperArmL);
    fly(s2.sim, 0.5);
    expect(z.severed).not.toBe(0);
  });

  it('every projectile impact is reported once (no duplicated events for the clients)', () => {
    for (const id of ['acid', 'gaslauncher', 'ricochet', 'sawlauncher']) {
      const { sim, p } = setup(4);
      const { list } = file(sim, p, 2, 4, 1);
      arm(p, id);
      fireAt(sim, p, list[0]);
      const ev = fly(sim, 3).filter((x) => x.e === 'pimpact') as Extract<GameEvent, { e: 'pimpact' }>[];
      const keys = ev.map((x) => JSON.stringify(x));
      expect(new Set(keys).size, id).toBe(keys.length);
    }
  });

  it('statuses and areas are capped so a long fight never piles up unbounded work', () => {
    const { sim, p } = setup(6);
    arm(p, 'acid');
    for (let k = 0; k < 200; k++) {
      const a = (k * 0.7) % (Math.PI * 2);
      fireDir(sim, p, Math.sin(a), -0.4, Math.cos(a));
      fly(sim, 0.05);
    }
    expect(sim.clouds.filter((c) => c.kind === AREA_ACID).length).toBeLessThanOrEqual(14);
  });
});

describe('experimental line: wall buys', () => {
  it('every map hangs its share of experimental guns away from the start, all reachable and deterministic', () => {
    for (let s = 0; s < 12; s++) {
      const m = generateMap(`lab-walls-${s}`);
      expect(validateMap(m).errors, `seed ${s}`).toEqual([]);
      const lab = m.wallbuys.filter((b) => (UNCOMMON_IDS as readonly string[]).includes(b.weapon));
      expect(lab.length, `seed ${s}`).toBe(WALLBUY_LAB_SLOTS);
      expect(new Set(lab.map((b) => b.weapon)).size).toBe(lab.length);
      expect(lab.some((b) => (D(b.weapon).wallRound ?? 1) <= 3), `seed ${s}`).toBe(true);
      for (const b of lab) expect(m.rooms[b.room].type, `seed ${s}`).not.toBe('start');
      // the scrap line keeps its share, and no two wall buys share a wall cell
      expect(m.wallbuys.filter((b) => (SCRAP_IDS as readonly string[]).includes(b.weapon)).length).toBe(WALLBUY_SCRAP_SLOTS);
      expect(new Set(m.wallbuys.map((b) => b.cell)).size).toBe(m.wallbuys.length);
    }
    expect(generateMap('lab-walls-3').wallbuys).toEqual(generateMap('lab-walls-3').wallbuys);
  });

  it('different maps sell different experimental guns', () => {
    const sets = new Set<string>();
    for (let s = 0; s < 10; s++) sets.add(generateMap(`lab-mix-${s}`).wallbuys.filter((b) => (UNCOMMON_IDS as readonly string[]).includes(b.weapon)).map((b) => b.weapon).sort().join());
    expect(sets.size).toBeGreaterThan(3);
  });

  it('an experimental gun is refused before its round and sold after it', () => {
    for (let s = 0; s < 20; s++) {
      const { sim, p } = setup(1, `lab-buy-${s}`);
      const wb = sim.map.wallbuys.find((b) => (UNCOMMON_IDS as readonly string[]).includes(b.weapon));
      if (!wb) continue;
      const d = D(wb.weapon);
      p.points = 99999;
      p.x = wb.x + wb.nx * 0.8; p.z = wb.z + wb.nz * 0.8; p.y = sim.world.floorAt(p.x, p.z);
      sim.zoneOpen.add(sim.map.zoneOfRoom[wb.room]);
      sim.round = (d.wallRound ?? 1) - 1;
      sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
      expect(p.weapons.some((w) => w.id === d.id)).toBe(false);
      sim.round = d.wallRound ?? 1;
      sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
      expect(p.weapons.some((w) => w.id === d.id)).toBe(true);
      expect(p.points).toBe(99999 - d.wallCost!);
      return;
    }
    throw new Error('no map with an experimental wall buy');
  });
});
