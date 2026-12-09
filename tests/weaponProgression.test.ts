import { describe, expect, it } from 'vitest';
import { TICK_DT } from '../src/shared/constants';
import {
  WALLBUY_COMMON, WALLBUY_INITIAL_DOORS, WALLBUY_LAB_SLOTS, WALLBUY_SCRAP_SLOTS, WALLBUY_UNCOMMON_EXTRA,
  doorDepth, generateMap, isGallery, validateMap, type MapData, type WallBuyDef,
} from '../src/shared/mapgen';
import { PHASE_ACTIVE } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimPlayer } from '../src/shared/sim/types';
import { CHARACTER_IDS } from '../src/shared/constants';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS, boxPool } from '../src/shared/weapons';

/**
 * Wall weapons follow the progression of the map: commons in the start room and the rooms behind the first door,
 * uncommons only behind at least two doors and spread out, rare / epic / legendary only in the mystery box.
 */

const rarity = (b: WallBuyDef) => WEAPONS[b.weapon].rarity;
const SEEDS = Array.from({ length: 40 }, (_, i) => 'progress-' + i);

describe('wall weapons by map progression: where they hang', () => {
  it('the initial area (start room and the rooms behind the first door) sells only commons', () => {
    for (const seed of SEEDS) {
      const m = generateMap(seed);
      const depth = doorDepth(m);
      const initial = m.wallbuys.filter((b) => depth[b.room] <= WALLBUY_INITIAL_DOORS);
      expect(initial.length, seed).toBeGreaterThanOrEqual(4 + WALLBUY_COMMON.length);
      for (const b of initial) expect(rarity(b), `${seed} ${b.weapon}`).toBe('common');
      // the start room keeps its own two classics and two early scrap guns
      const start = m.wallbuys.filter((b) => b.room === m.startRoom).map((b) => b.weapon);
      expect(start, seed).toContain('deacon');
      expect(start, seed).toContain('wasp');
      for (const w of start) expect(WEAPONS[w].rarity, `${seed} ${w}`).toBe('common');
      // every common the map sells hangs in the initial area, the classic commons included
      for (const b of m.wallbuys) if (rarity(b) === 'common') expect(depth[b.room], `${seed} ${b.weapon}`).toBeLessThanOrEqual(WALLBUY_INITIAL_DOORS);
      for (const w of WALLBUY_COMMON) expect(initial.filter((b) => b.weapon === w).length, `${seed} ${w}`).toBe(1);
    }
  });

  it('the later rooms sell the uncommons, never the initial area, one per room and spread over the map', () => {
    const depths = new Set<number>();
    for (const seed of SEEDS) {
      const m = generateMap(seed);
      const depth = doorDepth(m);
      const unc = m.wallbuys.filter((b) => rarity(b) === 'uncommon');
      expect(unc.length, seed).toBe(WALLBUY_LAB_SLOTS + WALLBUY_UNCOMMON_EXTRA.length);
      for (const w of WALLBUY_UNCOMMON_EXTRA) expect(unc.filter((b) => b.weapon === w).length, `${seed} ${w}`).toBe(1);
      for (const b of unc) {
        expect(depth[b.room], `${seed} ${b.weapon}`).toBeGreaterThan(WALLBUY_INITIAL_DOORS);
        expect(depth[b.room], `${seed} ${b.weapon}`).toBeLessThan(Infinity);
        expect(m.rooms[b.room].type, seed).not.toBe('secret');
        depths.add(depth[b.room]);
      }
      // not concentrated: each in its own room and its own zone, from the intermediate rooms to the deep ones
      expect(new Set(unc.map((b) => b.room)).size, seed).toBe(unc.length);
      expect(new Set(unc.map((b) => m.zoneOfRoom[b.room])).size, seed).toBe(unc.length);
      expect(Math.max(...unc.map((b) => depth[b.room])), seed).toBeGreaterThan(Math.min(...unc.map((b) => depth[b.room])));
      // mostly in proper rooms rather than service tunnels
      expect(unc.filter((b) => isGallery(m.rooms[b.room].type)).length, seed).toBeLessThanOrEqual(2);
      // the cheapest / earliest uncommon is the nearest one
      const first = unc.reduce((a, b) => (depth[b.room] < depth[a.room] ? b : a));
      expect(WEAPONS[first.weapon].wallRound ?? 1).toBeLessThanOrEqual(Math.min(...unc.map((b) => WEAPONS[b.weapon].wallRound ?? 1)));
    }
    // over many maps they reach both intermediate (2 doors) and advanced (4+ doors) rooms
    expect(depths.has(2)).toBe(true);
    expect(Math.max(...depths)).toBeGreaterThanOrEqual(4);
  });

  it('rare, epic and legendary guns never hang on a wall and carry no wall price', () => {
    for (const w of Object.values(WEAPONS)) {
      if (w.rarity === 'rare' || w.rarity === 'epic' || w.rarity === 'legendary') expect(w.wallCost, w.id).toBeUndefined();
      if (w.wallCost) expect(['common', 'uncommon'], w.id).toContain(w.rarity);
    }
    for (const seed of SEEDS) {
      const m = generateMap(seed);
      for (const b of m.wallbuys) expect(['common', 'uncommon'], `${seed} ${b.weapon}`).toContain(rarity(b));
    }
  });

  it('the scrap and experimental lines keep their share; same seed, same walls', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const m = generateMap(seed);
      expect(validateMap(m).errors, seed).toEqual([]);
      const ids = m.wallbuys.map((b) => b.weapon);
      expect(ids.filter((w) => (SCRAP_IDS as readonly string[]).includes(w)).length, seed).toBe(WALLBUY_SCRAP_SLOTS);
      expect(ids.filter((w) => (UNCOMMON_IDS as readonly string[]).includes(w)).length, seed).toBe(WALLBUY_LAB_SLOTS);
      expect(new Set(ids).size, seed).toBe(ids.length);
      expect(new Set(m.wallbuys.map((b) => b.cell)).size, seed).toBe(m.wallbuys.length);
      // every client builds the same walls from the seed the server plays
      expect(generateMap(seed).wallbuys, seed).toEqual(m.wallbuys);
    }
  });
});

describe('wall weapons by map progression: the mystery box', () => {
  it('keeps every rare, epic and legendary with its weight, and still offers commons and uncommons it already had', () => {
    const weights: Record<string, number> = {
      revenant: 9, wasp: 10, stinger: 10, deacon: 6, ranger: 11, kestrel: 9, breacher: 10, hellhound: 7, longshot: 7, grinder: 7,
      thumper: 5, plasma: 3, arc: 2.5, drifter: 9, undertaker: 6, sovereign: 2.5, lancet: 8, bazooka: 4, bulwark: 7, ravager: 5.5,
      huntsman: 7, bastion: 5.5, requiem: 2.5, trench: 8, ferryman: 8, vanguard: 5.5, deadwood: 2.5, garrison: 8, talon: 5.5,
      ak47: 5.5, parafal: 8, scar: 8, frontier: 8, pilgrim: 5.5, goldcrest: 2.5, viper: 8, hush: 5.5, tempest: 2.5, thompson: 8,
    };
    const inBox = Object.fromEntries(Object.values(WEAPONS).filter((w) => w.boxWeight > 0).map((w) => [w.id, w.boxWeight]));
    expect(inBox).toEqual(weights);
    for (const c of CHARACTER_IDS) {
      const pool = boxPool(c, []).map((w) => w.id);
      for (const w of Object.values(WEAPONS)) {
        if ((w.rarity === 'rare' || w.rarity === 'epic' || w.rarity === 'legendary') && !w.exclusive && w.boxWeight > 0) expect(pool, w.id).toContain(w.id);
      }
      expect(pool).toContain('ranger');
    }
  });
});

// --------------------------------------------------------------------------- in the simulation

function makeSim(n: number, seed: string, economy: 'individual' | 'shared' = 'individual') {
  const sim = new Simulation({ seed, economy, difficulty: 'normal' }, Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + (i + 1), character: 'kade' as const })));
  sim.phase = PHASE_ACTIVE;
  sim.round = 1;
  sim.toSpawn = 0;
  sim.enemies.length = 0;
  for (const p of sim.players.values()) { p.hp = p.maxHp = 1e9; p.points = 0; }
  return sim;
}
function stand(sim: Simulation, p: SimPlayer, x: number, z: number) {
  p.x = x; p.z = z; p.y = sim.world.floorAt(x, z);
}
function atWall(sim: Simulation, p: SimPlayer, b: WallBuyDef) {
  stand(sim, p, b.x + b.nx * 0.8, b.z + b.nz * 0.8);
}
/** The doors to buy, in order, from the start zone to the zone of `room` (fewest doors). */
function doorPath(m: MapData, room: number): number[] {
  const z0 = m.zoneOfRoom[m.startRoom], goal = m.zoneOfRoom[room];
  const via = new Map<number, [number, number]>([[z0, [-1, -1]]]);
  const queue = [z0];
  while (queue.length) {
    const z = queue.shift()!;
    for (const d of m.doors) {
      const za = m.zoneOfRoom[d.a], zb = m.zoneOfRoom[d.b];
      const next = za === z ? zb : zb === z ? za : -1;
      if (next < 0 || via.has(next)) continue;
      via.set(next, [z, d.id]);
      queue.push(next);
    }
  }
  const out: number[] = [];
  for (let z = goal; z !== z0; z = via.get(z)![0]) out.unshift(via.get(z)![1]);
  return out;
}
function buyDoor(sim: Simulation, p: SimPlayer, id: number) {
  const d = sim.map.doors[id];
  stand(sim, p, d.x, d.z);
  const before = sim.pointsOf(p);
  sim.handle(p.id, { t: 'use', kind: 'door', id });
  expect(sim.world.doorOpen[id], `door ${id}`).toBeTruthy();
  expect(sim.pointsOf(p)).toBe(before - d.cost);
}
function eventsOf(sim: Simulation, fn: () => void) {
  sim.snapshot();
  fn();
  return sim.snapshot().ev;
}

describe('wall weapons by map progression: buying them', () => {
  it('an uncommon cannot be bought until the doors to its room are bought; then it is sold at its price', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const sim = makeSim(1, seed);
      const p = sim.players.get(1)!;
      const depth = doorDepth(sim.map);
      for (const b of sim.map.wallbuys.filter((q) => rarity(q) === 'uncommon')) {
        const d = WEAPONS[b.weapon];
        sim.round = Math.max(sim.round, d.wallRound ?? 1);
        const path = doorPath(sim.map, b.room);
        expect(path.length, seed).toBe(depth[b.room]);
        expect(path.length, seed).toBeGreaterThanOrEqual(2);
        // standing at the wall (as if it could be reached) with plenty of points: refused while the way is shut
        p.points = 1e6;
        if (!sim.zoneOpen.has(sim.map.zoneOfRoom[b.room])) {
          atWall(sim, p, b);
          sim.handle(1, { t: 'use', kind: 'wall', id: b.id });
          expect(p.weapons.some((w) => w.id === b.weapon), `${seed} ${b.weapon}`).toBe(false);
          expect(p.points).toBe(1e6);
        }
        // the collision keeps the doors shut for walking too
        for (const id of path) if (!sim.world.doorOpen[id]) expect(sim.world.blocked[sim.map.doors[id].cells[0]], `${seed} door ${id}`).toBe(1);
        for (const id of path) if (!sim.world.doorOpen[id]) buyDoor(sim, p, id);
        atWall(sim, p, b);
        const before = p.points;
        const ev = eventsOf(sim, () => sim.handle(1, { t: 'use', kind: 'wall', id: b.id }));
        expect(ev, `${seed} ${b.weapon}`).toContainEqual(expect.objectContaining({ e: 'buy', what: 'weapon', item: b.weapon }));
        expect(p.points).toBe(before - d.wallCost!);
      }
    }
  });

  it('the initial area is bought with one door at most, and its commons at affordable prices', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const sim = makeSim(1, seed);
      const p = sim.players.get(1)!;
      for (const b of sim.map.wallbuys.filter((q) => rarity(q) === 'common')) {
        const d = WEAPONS[b.weapon];
        expect(d.wallCost!, b.weapon).toBeLessThanOrEqual(1500);
        expect(doorPath(sim.map, b.room).length, `${seed} ${b.weapon}`).toBeLessThanOrEqual(WALLBUY_INITIAL_DOORS);
      }
      // the start room's commons are on sale without opening anything
      const b = sim.map.wallbuys.find((q) => q.room === sim.map.startRoom && !WEAPONS[q.weapon].wallRound)!;
      p.points = 5000;
      atWall(sim, p, b);
      sim.handle(1, { t: 'use', kind: 'wall', id: b.id });
      expect(p.weapons.some((w) => w.id === b.weapon)).toBe(true);
      expect(p.points).toBe(5000 - WEAPONS[b.weapon].wallCost!);
    }
  });

  it('every wall weapon of a map is bought, held and fires', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const sim = makeSim(1, seed);
      const p = sim.players.get(1)!;
      sim.round = 20;
      for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
      for (const b of sim.map.wallbuys) {
        p.weapons = [p.weapons[0]]; p.slot = 0;
        p.points = 1e6;
        atWall(sim, p, b);
        sim.handle(1, { t: 'use', kind: 'wall', id: b.id });
        const w = p.weapons[p.slot];
        expect(w.id, `${seed} ${b.weapon}`).toBe(b.weapon);
        expect(w.mag).toBe(WEAPONS[b.weapon].mag);
        // hold the trigger until a round leaves (a charged gun is charged first, as the client does)
        const before = w.mag;
        if (WEAPONS[b.weapon].charge) sim.handle(1, { t: 'charge', on: true });
        for (let t = 0; t < 3 / TICK_DT && w.mag === before; t++) {
          sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: b.nx, dy: 0, dz: b.nz });
          sim.step(TICK_DT); sim.snapshot();
        }
        expect(w.mag, `${seed} ${b.weapon} fires`).toBeLessThan(before);
      }
    }
  });

  for (const n of [2, 3, 4]) {
    it(`${n} players: one buys the doors, everyone buys the same uncommon once, nothing doubles`, () => {
      const seed = SEEDS[n];
      const sim = makeSim(n, seed);
      const players = [...sim.players.values()];
      const b = sim.map.wallbuys.filter((q) => rarity(q) === 'uncommon').sort((x, y) => doorDepth(sim.map)[y.room] - doorDepth(sim.map)[x.room])[0];
      const d = WEAPONS[b.weapon];
      sim.round = Math.max(sim.round, d.wallRound ?? 1);
      // the others cannot buy it while the way is shut
      for (const p of players) p.points = 1e6;
      for (const p of players) { atWall(sim, p, b); sim.handle(p.id, { t: 'use', kind: 'wall', id: b.id }); }
      for (const p of players) expect(p.weapons.some((w) => w.id === b.weapon)).toBe(false);
      // player 1 opens the way: the zones open for the whole match
      for (const id of doorPath(sim.map, b.room)) buyDoor(sim, players[0], id);
      for (const p of players.slice(1)) expect(p.points).toBe(1e6);
      // everyone at the same wall in the same tick
      for (const p of players) atWall(sim, p, b);
      const before = players.map((p) => p.points);
      const ev = eventsOf(sim, () => { for (const p of players) sim.handle(p.id, { t: 'use', kind: 'wall', id: b.id }); });
      const buys = ev.filter((e) => e.e === 'buy' && (e as { what: string }).what === 'weapon');
      expect(buys.length).toBe(n);
      expect(new Set(buys.map((e) => (e as { p: number }).p)).size).toBe(n);
      players.forEach((p, i) => {
        expect(p.weapons.filter((w) => w.id === b.weapon).length).toBe(1);
        expect(p.points).toBe(before[i] - d.wallCost!);
      });
      // a second use is an ammo refill (refused while full), never a second gun
      for (const p of players) sim.handle(p.id, { t: 'use', kind: 'wall', id: b.id });
      players.forEach((p, i) => {
        expect(p.weapons.filter((w) => w.id === b.weapon).length).toBe(1);
        expect(p.points).toBe(before[i] - d.wallCost!);
      });
      // what every client is sent: each player's own guns
      const snap = sim.snapshot();
      for (const p of players) expect(snap.players.find((q) => q.id === p.id)!.w.filter((w) => w.id === b.weapon).length).toBe(1);
    });
  }

  it('shared purse: four players buying the same wall each pay once from the team points', () => {
    const sim = makeSim(4, SEEDS[7], 'shared');
    const players = [...sim.players.values()];
    const b = sim.map.wallbuys.find((q) => rarity(q) === 'uncommon')!;
    const d = WEAPONS[b.weapon];
    sim.round = Math.max(sim.round, d.wallRound ?? 1);
    sim.teamPoints = 1e6;
    for (const id of doorPath(sim.map, b.room)) buyDoor(sim, players[0], id);
    const before = sim.teamPoints;
    for (const p of players) { atWall(sim, p, b); sim.handle(p.id, { t: 'use', kind: 'wall', id: b.id }); }
    expect(sim.teamPoints).toBe(before - 4 * d.wallCost!);
    for (const p of players) expect(p.weapons.filter((w) => w.id === b.weapon).length).toBe(1);
  });
});
