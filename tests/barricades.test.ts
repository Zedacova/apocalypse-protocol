import { describe, expect, it } from 'vitest';
import { BARRICADE, activeEntries, barricadeHit, boardRebuildTime, entrySlots, paidBoards } from '../src/shared/balance';
import { CELL, TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { CELL_ENTRY, CELL_FLOOR, CELL_SOLID, MAP_SIZE, generateLegacyMap, generateMap, validateMap, type EntryDef, type MapData } from '../src/shared/mapgen';
import { ES_BREACH, ES_CHASE, ES_CLIMB, ES_TEAR, PHASE_ACTIVE, PS_ALIVE, type GameEvent } from '../src/shared/protocol';
import { validateClientMsg } from '../src/shared/validate';
import { BOARD_FULL, SPAWN_DEPTH, boardsLeft, enterPassage, entryDepth, inRebuildReach } from '../src/shared/sim/barricades';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimEnemy, SimPlayer } from '../src/shared/sim/types';
import { World } from '../src/shared/world';

// ---------------------------------------------------------------------------------------------- helpers

function sim(round: number, players = 1, seed = 'barricades') {
  const list = Array.from({ length: players }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));
  const s = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, list);
  s.phase = PHASE_ACTIVE;
  s.round = round;
  // no automatic spawning: each test puts its own zombies in
  s.toSpawn = 1000; s.spawnTimer = 1e9; s.phaseT = 1e9;
  s.enemies.length = 0;
  for (const p of s.players.values()) { p.hp = p.maxHp = 1e9; }
  return s;
}

/** Runs the simulation for `sec` seconds, collecting its events. */
function run(s: Simulation, sec: number, each?: () => void): GameEvent[] {
  const out: GameEvent[] = [];
  for (let t = 0; t < sec; t += TICK_DT) {
    s.step(TICK_DT);
    out.push(...s.events);
    s.events.length = 0;
    each?.();
  }
  return out;
}

/** Stands player `p` in front of entry `en` (within rebuild reach), `side` metres to the side. */
function standAt(s: Simulation, p: SimPlayer, en: EntryDef, side = 0) {
  p.x = en.x + en.nx * CELL * 0.45 + en.nz * side;
  p.z = en.z + en.nz * CELL * 0.45 - en.nx * side;
  p.y = s.map.floorH[en.cell];
}

/** Moves every player far away from `en` (so nobody blocks it or is hit through the gaps). */
function clearOf(s: Simulation, en: EntryDef) {
  const far = s.map.entries.reduce((a, b) => (Math.hypot(b.x - en.x, b.z - en.z) > Math.hypot(a.x - en.x, a.z - en.z) ? b : a));
  for (const p of s.players.values()) { p.x = far.x + far.nx * 3; p.z = far.z + far.nz * 3; p.y = s.map.floorH[far.cell]; }
}

const startEntries = (m: MapData) => m.entries.filter((e) => m.zoneOfRoom[e.room] === m.zoneOfRoom[m.startRoom]);
const pts = (s: Simulation, id: number) => s.players.get(id)!.points;
const fixes = (ev: GameEvent[]) => ev.filter((e) => e.e === 'bfix') as Extract<GameEvent, { e: 'bfix' }>[];
const hits = (ev: GameEvent[]) => ev.filter((e) => e.e === 'bhit') as Extract<GameEvent, { e: 'bhit' }>[];
const dir = (en: EntryDef) => `${en.nx},${en.nz}`;

/** The start room and its surroundings, relative to the room's corner (everything a player can see in it). */
function startRoomPrint(m: MapData, useEntries: boolean): string {
  const s = m.rooms[m.startRoom], W = m.w, ox = s.x * CELL, oz = s.y * CELL;
  const inRect = (c: number) => { const x = c % W, y = Math.floor(c / W); return x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h; };
  const grid: number[] = [];
  for (let y = s.y - 1; y < s.y + s.h + 1; y++) for (let x = s.x - 1; x < s.x + s.w + 1; x++) {
    const c = y * W + x, entry = m.cells[c] === CELL_ENTRY;
    // a zombie opening is cut into the wall: it counts as the wall it was cut into
    grid.push(entry ? CELL_SOLID : m.cells[c], m.navBlock[c] && !entry ? 1 : 0, m.floorH[c], entry ? 0 : m.ceilH[c]);
  }
  return JSON.stringify({
    w: s.w, h: s.h, ceil: s.ceil, theme: s.theme, name: s.name, grid,
    props: m.props.filter((p) => inRect(p.cell)).map((p) => [p.kind, p.x - ox, p.z - oz, p.y, p.rot, p.hx, p.hz, p.h, p.solid, p.breakable, p.variant]),
    lights: m.lights.filter((l) => l.room === s.id).map((l) => [l.x - ox, l.y, l.z - oz, l.color, l.intensity, l.flicker, l.kind]),
    walls: m.wallbuys.filter((b) => b.room === s.id).map((b) => [b.weapon, b.x - ox, b.y, b.z - oz, b.nx, b.nz]),
    doors: m.doors.filter((d) => d.a === s.id || d.b === s.id).map((d) => [d.cost, d.x - ox, d.z - oz, d.width, d.axis]).sort(),
    starts: m.playerStarts.map(([x, z]) => [x - ox, z - oz]),
    ways: (useEntries ? m.entries : m.spawners).filter((e) => e.room === s.id).map((e) => [e.x - ox, e.z - oz, e.nx, e.nz]),
  }, (_k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
}

// ---------------------------------------------------------------------------------------------- maps

describe('expanded maps', () => {
  it('every map is larger, valid, and has boarded entries all around, none blocking a passage', () => {
    for (let i = 0; i < 25; i++) {
      const seed = 'big-' + i;
      const m = generateMap(seed), old = generateLegacyMap(seed);
      expect(validateMap(m).errors, seed).toEqual([]);
      expect(m.w).toBe(MAP_SIZE.expanded);
      expect(MAP_SIZE.expanded).toBeGreaterThan(MAP_SIZE.legacy);
      const floor = (q: MapData) => q.cells.reduce((n, c) => n + (c !== CELL_SOLID && c !== CELL_ENTRY ? 1 : 0), 0);
      expect(floor(m), seed).toBeGreaterThan(floor(old) * 1.8);
      expect(m.rooms.length, seed).toBeGreaterThan(old.rooms.length + 6);
      expect(m.doors.length, seed).toBeGreaterThan(old.doors.length);
      // several entries, facing every way, at least two of them defending the start
      expect(m.entries.length, seed).toBeGreaterThanOrEqual(20);
      expect(new Set(m.entries.map(dir)).size, seed).toBe(4);
      expect(startEntries(m).length, seed).toBeGreaterThanOrEqual(2);
      const w = new World(m);
      for (const en of m.entries) {
        // the passage is cut into solid wall: closed for players and path finding, open for bullets
        expect(m.cells[en.pocket]).toBe(CELL_ENTRY);
        expect(w.blocked[en.pocket]).toBe(1);
        expect(m.navBlock[en.pocket]).toBe(1);
        // the cell in front is plain floor with nothing on it, so the opening never blocks a way through
        expect(m.cells[en.cell]).toBe(CELL_FLOOR);
        expect(m.navBlock[en.cell], `${seed} entry ${en.id}`).toBe(0);
        expect(m.cells[en.pocket + en.nx * -1 + en.nz * -1 * m.w]).toBe(CELL_SOLID);
      }
      // entries are spread out
      for (const a of m.entries) for (const b of m.entries) {
        if (a.id >= b.id || a.room !== b.room || a.room === m.startRoom) continue;
        const cells = Math.abs((a.cell % m.w) - (b.cell % m.w)) + Math.abs(Math.floor(a.cell / m.w) - Math.floor(b.cell / m.w));
        expect(cells, seed).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('a bullet passes between the planks: the raycast ignores entry passages, movement does not', () => {
    const m = generateMap('shots');
    const w = new World(m);
    const en = m.entries[0];
    const y = m.floorH[en.cell] + 1.2;
    // from in front of the opening to deep in its passage
    const ax = en.x + en.nx * 1.5, az = en.z + en.nz * 1.5;
    const bx = en.x - en.nx * 1.5, bz = en.z - en.nz * 1.5;
    expect(w.lineOfSight(ax, y, az, bx, y, bz)).toBe(true);
    expect(w.cellAt(bx, bz)).toBe(en.pocket);
    expect(w.blocked[en.pocket]).toBe(1);
    // a player pushing against the planks stays in the room
    const probe = { x: en.x - en.nx * 0.1, y: m.floorH[en.cell], z: en.z - en.nz * 0.1 };
    w.collide(probe, 0.3, 1.0);
    expect(entryDepth(en, probe.x, probe.z)).toBeLessThanOrEqual(-0.29);
  });

  it('the start room is exactly the original one: size, layout, objects, lighting, doors, weapons and openings', () => {
    for (let i = 0; i < 25; i++) {
      const seed = 'start-' + i;
      expect(startRoomPrint(generateMap(seed), true), seed).toBe(startRoomPrint(generateLegacyMap(seed), false));
    }
  });
});

// ---------------------------------------------------------------------------------------------- zombies at the planks

describe('zombies come in through the barricades', () => {
  it('spawn at the dark end of an entry passage of an open zone, never more than the passages hold', () => {
    const s = sim(1);
    const room = startEntries(s.map).length * entrySlots(1).capacity;
    for (let k = 0; k < room; k++) {
      const e = s.spawnEnemy(EnemyType.Common)!;
      expect(e).toBeTruthy();
      expect(e.entry).toBeGreaterThanOrEqual(0);
      expect(e.state).toBe(ES_BREACH);
      const en = s.map.entries[e.entry];
      expect(s.zoneOpen.has(s.map.zoneOfRoom[en.room])).toBe(true);
      expect(entryDepth(en, e.x, e.z)).toBeCloseTo(SPAWN_DEPTH, 5);
      expect([en.pocket, en.pocket - en.nx - en.nz * s.map.w]).toContain(s.world.cellAt(e.x, e.z));
    }
    // every passage of the open area is full: the next one waits (the round spawner retries later)
    expect(s.spawnEnemy(EnemyType.Common)).toBeNull();
    // never more than a passage holds
    const per = new Map<number, number>();
    for (const e of s.enemies) per.set(e.entry, (per.get(e.entry) ?? 0) + 1);
    for (const n of per.values()) expect(n).toBeLessThanOrEqual(entrySlots(1).capacity);
  });

  it('attack only their own barricade, plank by plank, through every damage state, then climb in and hunt', () => {
    const s = sim(1);
    const e = s.spawnEnemy(EnemyType.Common)!;
    e.hp = e.maxHp = 1e9;
    const en = s.map.entries[e.entry];
    clearOf(s, en);
    const others = s.map.entries.filter((q) => q.id !== en.id).map((q) => q.id);
    const states = new Set<string>();
    const boards: number[] = [];
    let passedEarly = false;
    let climbed = false;
    let t = 0;
    for (; t < 90 && e.entry >= 0; t += TICK_DT) {
      s.step(TICK_DT);
      for (const ev of hits(s.events)) { expect(ev.id).toBe(en.id); expect(ev.z).toBe(e.id); boards.push(ev.b); }
      s.events.length = 0;
      const b = boardsLeft(s.barHp[en.id]);
      states.add(b === 6 ? 'intacta' : b >= 4 ? 'danificada' : b >= 1 ? 'muito danificada' : 'destruída');
      // planks still up: it never gets past the wall plane
      if (b > 0 && entryDepth(en, e.x, e.z) < 0.2) passedEarly = true;
      if (e.state === ES_CLIMB) climbed = true;
      // nothing happens to anyone else's barricade
      for (const id of others) expect(s.barHp[id]).toBe(BOARD_FULL);
    }
    expect(states).toEqual(new Set(['intacta', 'danificada', 'muito danificada', 'destruída']));
    // planks go one by one, never back up by themselves
    expect(boards.length).toBe(BOARD_FULL / BARRICADE.hitBase);
    for (let k = 1; k < boards.length; k++) expect(boards[k]).toBeLessThanOrEqual(boards[k - 1]);
    expect(boards.at(-1)).toBe(0);
    expect(passedEarly).toBe(false);
    expect(climbed).toBe(true);
    // through and inside, on the room's floor, chasing
    expect(e.entry).toBe(-1);
    expect(e.state).toBe(ES_CHASE);
    expect(entryDepth(en, e.x, e.z)).toBeLessThan(-0.5);
    expect(s.world.blocked[s.world.cellAt(e.x, e.z)]).toBe(0);
    // and it goes on hunting from there (no stuck zombie at the opening)
    const p = [...s.players.values()][0];
    const d0 = Math.hypot(p.x - e.x, p.z - e.z);
    run(s, 8);
    expect(Math.hypot(p.x - e.x, p.z - e.z)).toBeLessThan(d0);
  });

  it('several zombies at one entry share the planks: attack slots by arrival, the rest wait behind', () => {
    const s = sim(6);
    const en = startEntries(s.map)[0];
    clearOf(s, en);
    const { attackers, capacity } = entrySlots(6);
    expect(attackers).toBe(2);
    const zs: SimEnemy[] = [];
    for (let k = 0; k < capacity; k++) {
      const e = s.spawnEnemy(EnemyType.Common, undefined, true)!;
      enterPassage(s, e, en);
      e.hp = e.maxHp = 1e9;
      zs.push(e);
    }
    const tore = new Set<number>();
    run(s, 4, () => { for (const z of zs) if (z.state === ES_TEAR) tore.add(z.id); });
    // only the first `attackers` arrivals tear; the others queue further back
    expect([...tore].sort()).toEqual(zs.slice(0, attackers).map((z) => z.id).sort());
    const atPlanks = zs.filter((z) => entryDepth(en, z.x, z.z) < 0.8).length;
    expect(atPlanks).toBe(attackers);
    // the two attackers stand side by side, not inside each other
    expect(Math.hypot(zs[0].x - zs[1].x, zs[0].z - zs[1].z)).toBeGreaterThan(0.5);
    // no room left in this passage: the next zombie goes elsewhere
    const extra = s.spawnEnemy(EnemyType.Common, { x: en.x, z: en.z })!;
    expect(extra.entry).not.toBe(en.id);
    // when the planks are gone they all come through, one after the other
    for (const z of [...zs, extra]) z.speed = Math.max(z.speed, 1.2);
    s.barHp[en.id] = 0;
    run(s, 20);
    for (const z of zs) expect(z.entry, `zombie ${z.id}`).toBe(-1);
  });

  it('a survivor at a thinned barricade gets clawed through the gaps (server-side damage)', () => {
    const s = sim(3);
    const e = s.spawnEnemy(EnemyType.Common)!;
    e.hp = e.maxHp = 1e9;
    const en = s.map.entries[e.entry];
    const p = [...s.players.values()][0];
    p.hp = p.maxHp = 100;
    s.barHp[en.id] = BOARD_FULL;
    standAt(s, p, en);
    const ev = run(s, 6);
    // full planks: they only tear wood, the player is safe
    expect(ev.some((q) => q.e === 'bswipe')).toBe(false);
    expect(p.hp).toBe(100);
    s.barHp[en.id] = BARRICADE.windowBoards * BARRICADE.boardHp;
    const ev2 = run(s, 6);
    expect(ev2.some((q) => q.e === 'bswipe' && q.p === p.id && q.id === en.id)).toBe(true);
    expect(p.hp).toBeLessThan(100);
  });
});

// ---------------------------------------------------------------------------------------------- rebuilding

describe('rebuilding by holding the use key', () => {
  function setup(round = 1, players = 1) {
    const s = sim(round, players);
    const en = startEntries(s.map)[0];
    const ps = [...s.players.values()];
    standAt(s, ps[0], en);
    return { s, en, ps, p: ps[0] };
  }

  it('reach: only in front of the opening, on the room side', () => {
    const { s, en } = setup();
    expect(inRebuildReach(en, en.x + en.nx * 0.9, en.z + en.nz * 0.9)).toBe(true);
    expect(inRebuildReach(en, en.x + en.nx * 4, en.z + en.nz * 4)).toBe(false);
    expect(inRebuildReach(en, en.x - en.nx * 0.5, en.z - en.nz * 0.5)).toBe(false);
    void s;
  });

  it('holding puts the planks back one at a time and pays each one once', () => {
    const { s, en, p } = setup();
    s.barHp[en.id] = 2 * BARRICADE.boardHp;
    const before = pts(s, p.id);
    s.handle(p.id, { t: 'rebuild', id: en.id });
    const per = boardRebuildTime(1, false);
    // not one plank before its time is up
    run(s, per * 0.9);
    expect(s.barHp[en.id]).toBe(200);
    expect(p.rebuildT).toBeGreaterThan(0.8);
    const ev = run(s, per * 4.2);
    expect(s.barHp[en.id]).toBe(BOARD_FULL);
    expect(fixes(ev).map((f) => f.b)).toEqual([3, 4, 5, 6]);
    expect(fixes(ev).every((f) => f.p === p.id && f.id === en.id)).toBe(true);
    expect(pts(s, p.id) - before).toBe(4 * BARRICADE.boardPoints);
    // full: the hold ends by itself and nothing more is paid
    expect(p.rebuild).toBe(-1);
    run(s, 3);
    expect(pts(s, p.id) - before).toBe(4 * BARRICADE.boardPoints);
  });

  it('a cracked plank is made good on the way', () => {
    const { s, en, p } = setup();
    s.barHp[en.id] = 2 * BARRICADE.boardHp + 30; // three planks up, one of them cracked
    s.handle(p.id, { t: 'rebuild', id: en.id });
    run(s, boardRebuildTime(1, false) + 0.05);
    expect(s.barHp[en.id]).toBe(4 * BARRICADE.boardHp);
  });

  it('letting go stops it: nailed planks stay, the plank in hand is lost, no reward for it', () => {
    const { s, en, p } = setup();
    s.barHp[en.id] = 100;
    const before = pts(s, p.id);
    const per = boardRebuildTime(1, false);
    s.handle(p.id, { t: 'rebuild', id: en.id });
    run(s, per * 1.6); // one plank nailed, the second half way
    expect(s.barHp[en.id]).toBe(200);
    s.handle(p.id, { t: 'rebuild', id: -1 });
    expect(p.rebuild).toBe(-1);
    expect(p.rebuildT).toBe(0);
    run(s, 5);
    expect(s.barHp[en.id]).toBe(200);
    expect(pts(s, p.id) - before).toBe(BARRICADE.boardPoints);
    // holding again starts the next plank from zero
    s.handle(p.id, { t: 'rebuild', id: en.id });
    run(s, per * 0.6);
    expect(s.barHp[en.id]).toBe(200);
  });

  it('anything else done with the hands, walking away or going down stops it too', () => {
    const { s, en, p } = setup();
    s.barHp[en.id] = 0;
    const w = p.weapons[p.slot];
    for (const msg of [
      { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + 1.6, oz: p.z, dx: 0, dy: 0, dz: 1 },
      { t: 'reload' },
      { t: 'melee', dx: 0, dz: 1 },
      { t: 'switch', slot: 0 },
    ] as const) {
      s.handle(p.id, { t: 'rebuild', id: en.id });
      expect(p.rebuild).toBe(en.id);
      s.handle(p.id, msg as never);
      expect(p.rebuild, msg.t).toBe(-1);
    }
    void w;
    // walking out of reach
    s.handle(p.id, { t: 'rebuild', id: en.id });
    p.x += en.nx * 5; p.z += en.nz * 5;
    run(s, 0.2);
    expect(p.rebuild).toBe(-1);
    standAt(s, p, en);
    // downed
    s.handle(p.id, { t: 'rebuild', id: en.id });
    p.hp = 1; p.maxHp = 100;
    s.damagePlayer(p, 50, p.x, p.z);
    expect(p.state).not.toBe(PS_ALIVE);
    expect(p.rebuild).toBe(-1);
    run(s, 3);
    expect(s.barHp[en.id]).toBe(0);
  });

  it('a request from out of reach, for a full barricade or for a forged id does nothing', () => {
    const { s, en, p } = setup();
    const far = s.map.entries.find((q) => Math.hypot(q.x - p.x, q.z - p.z) > 20)!;
    s.barHp[far.id] = 0;
    s.handle(p.id, { t: 'rebuild', id: far.id });
    expect(p.rebuild).toBe(-1);
    s.handle(p.id, { t: 'rebuild', id: en.id }); // full
    expect(p.rebuild).toBe(-1);
    s.handle(p.id, { t: 'rebuild', id: 99999 });
    expect(p.rebuild).toBe(-1);
    run(s, 3);
    expect(s.barHp[far.id]).toBe(0);
    // the message validator refuses junk before the simulation sees it
    expect(validateClientMsg({ t: 'rebuild', id: 1.5 })).toBeNull();
    expect(validateClientMsg({ t: 'rebuild', id: -7 })).toBeNull();
    expect(validateClientMsg({ t: 'rebuild', id: 'x' })).toBeNull();
    expect(validateClientMsg({ t: 'rebuild', id: 3 })).toEqual({ t: 'rebuild', id: 3 });
  });

  it('two players rebuild the same barricade together: each is paid for the planks they nailed, never over full', () => {
    const { s, en, ps } = setup(1, 2);
    const [a, b] = ps;
    standAt(s, b, en, 0.6);
    s.barHp[en.id] = 0;
    const pa = pts(s, a.id), pb = pts(s, b.id);
    s.handle(a.id, { t: 'rebuild', id: en.id });
    run(s, 0.3);
    s.handle(b.id, { t: 'rebuild', id: en.id });
    const ev = run(s, 6);
    expect(s.barHp[en.id]).toBe(BOARD_FULL);
    const f = fixes(ev);
    expect(f.length).toBe(BARRICADE.boards);
    const byA = f.filter((q) => q.p === a.id).length, byB = f.filter((q) => q.p === b.id).length;
    expect(byA).toBeGreaterThan(0);
    expect(byB).toBeGreaterThan(0);
    expect(pts(s, a.id) - pa).toBe(byA * BARRICADE.boardPoints);
    expect(pts(s, b.id) - pb).toBe(byB * BARRICADE.boardPoints);
    // together it goes faster than alone
    expect(ev.findIndex((q) => q.e === 'bfix' && q.b === 6) * TICK_DT).toBeLessThan(BARRICADE.boards * boardRebuildTime(1, false));
  });

  it('no duplicate or farmed rewards: spammed messages, the per-round cap, and the reset next round', () => {
    const { s, en, p } = setup(2);
    s.barHp[en.id] = 0;
    const before = pts(s, p.id);
    // fifty hold messages in one tick are one hold
    for (let k = 0; k < 50; k++) s.handle(p.id, { t: 'rebuild', id: en.id });
    s.step(TICK_DT);
    expect(s.barHp[en.id]).toBe(0);
    // toggling hold/release fast never completes a plank
    for (let k = 0; k < 60; k++) { s.handle(p.id, { t: 'rebuild', id: en.id }); s.step(TICK_DT); s.handle(p.id, { t: 'rebuild', id: -1 }); s.step(TICK_DT); }
    expect(s.barHp[en.id]).toBe(0);
    expect(pts(s, p.id)).toBe(before);
    // tear down and rebuild again and again: pay stops at the round's cap, the work still counts
    const cap = paidBoards(2);
    let nailed = 0;
    for (let lap = 0; lap < 4; lap++) {
      s.barHp[en.id] = 0;
      s.handle(p.id, { t: 'rebuild', id: en.id });
      nailed += fixes(run(s, BARRICADE.boards * boardRebuildTime(2, false) + 0.3)).length;
      expect(s.barHp[en.id]).toBe(BOARD_FULL);
    }
    expect(nailed).toBe(4 * BARRICADE.boards);
    expect(nailed).toBeGreaterThan(cap);
    expect(pts(s, p.id) - before).toBe(cap * BARRICADE.boardPoints);
    // a new round pays again
    s.startRound(3);
    s.toSpawn = 1000; s.spawnTimer = 1e9; s.enemies.length = 0;
    s.barHp[en.id] = 0;
    const mid = pts(s, p.id);
    s.handle(p.id, { t: 'rebuild', id: en.id });
    run(s, boardRebuildTime(3, false) + 0.05);
    expect(pts(s, p.id) - mid).toBe(BARRICADE.boardPoints);
  });

  it('the snapshot carries only damaged barricades and each player\'s rebuild progress', () => {
    const { s, en, p } = setup();
    expect(s.snapshot().bar).toEqual([]);
    s.barHp[en.id] = 250;
    s.handle(p.id, { t: 'rebuild', id: en.id });
    run(s, 0.3);
    const snap = s.snapshot();
    expect(snap.bar).toEqual([en.id, 250]);
    const me = snap.players.find((q) => q.id === p.id)!;
    expect(me.rb).toBe(en.id);
    expect(me.rbp).toBeGreaterThan(0.2);
    expect(me.rbp).toBeLessThan(1);
  });
});

// ---------------------------------------------------------------------------------------------- difficulty and load

describe('progression and performance', () => {
  it('later rounds: harder hits, more attackers and entries, slower rebuilds, all within limits', () => {
    expect(barricadeHit(1, false)).toBe(BARRICADE.hitBase);
    expect(barricadeHit(30, false)).toBe(BARRICADE.hitMax);
    expect(barricadeHit(30, true)).toBe(BARRICADE.hitMax * BARRICADE.bruteMult);
    expect(entrySlots(1)).toEqual({ attackers: 1, capacity: 2 });
    expect(entrySlots(30)).toEqual({ attackers: 2, capacity: 4 });
    for (let r = 1; r < 60; r++) {
      expect(barricadeHit(r + 1, false)).toBeGreaterThanOrEqual(barricadeHit(r, false));
      expect(activeEntries(r + 1, 1)).toBeGreaterThanOrEqual(activeEntries(r, 1));
      expect(boardRebuildTime(r + 1, false)).toBeGreaterThanOrEqual(boardRebuildTime(r, false));
      expect(boardRebuildTime(r, false)).toBeLessThanOrEqual(BARRICADE.rebuildMax);
      expect(activeEntries(r, 4)).toBeLessThanOrEqual(BARRICADE.activeMax);
      expect(paidBoards(r)).toBeLessThanOrEqual(BARRICADE.paidMax);
    }
    expect(activeEntries(1, 1)).toBe(2);
    expect(activeEntries(1, 4)).toBeGreaterThan(activeEntries(1, 1));
    expect(boardRebuildTime(20, true)).toBeLessThan(boardRebuildTime(20, false));
  });

  function timeToBreak(round: number): number {
    const s = sim(round);
    const e = s.spawnEnemy(EnemyType.Common)!;
    e.hp = e.maxHp = 1e9;
    const en = s.map.entries[e.entry];
    clearOf(s, en);
    let t = 0;
    while (s.barHp[en.id] > 0 && t < 120) { s.step(TICK_DT); s.events.length = 0; t += TICK_DT; }
    return t;
  }

  it('the same barricade falls much faster in round 25 than in round 1 (early rounds give time to learn)', () => {
    const r1 = timeToBreak(1), r25 = timeToBreak(25);
    expect(r1).toBeGreaterThan(15);
    expect(r25).toBeLessThan(r1 * 0.6);
  });

  it('round 25: zombies spread over the allowed entries, no passage overfills', () => {
    const s = sim(25);
    for (const z of s.map.zoneOfRoom) s.zoneOpen.add(z);
    for (let k = 0; k < 24; k++) s.spawnEnemy(k % 6 === 5 ? EnemyType.Brute : EnemyType.Common);
    const per = new Map<number, number>();
    for (const e of s.enemies) if (e.entry >= 0) per.set(e.entry, (per.get(e.entry) ?? 0) + 1);
    for (const n of per.values()) expect(n).toBeLessThanOrEqual(entrySlots(25).capacity);
    expect(per.size).toBeGreaterThanOrEqual(activeEntries(25, 1));
  });

  it('a long round 30 with a full house of zombies: fast ticks, every zombie gets in, none stuck in a passage', () => {
    const s = sim(30, 4);
    const ps = [...s.players.values()];
    // the survivors hold the start room
    for (const [i, p] of ps.entries()) { [p.x, p.z] = s.map.playerStarts[i % s.map.playerStarts.length]; p.y = s.world.floorAt(p.x, p.z); }
    ps[0].points = 1e9;
    for (const d of s.map.doors) { const q = ps[0]; [q.x, q.z] = [d.x, d.z]; q.y = s.world.floorAt(d.x, d.z); s.handle(q.id, { t: 'use', kind: 'door', id: d.id }); }
    [ps[0].x, ps[0].z] = s.map.playerStarts[0]; ps[0].y = s.world.floorAt(ps[0].x, ps[0].z);
    const inPassage = new Map<number, number>();
    let worst = 0, steps = 0, total = 0, through = 0;
    const t0 = performance.now();
    for (let t = 0; t < 90; t += TICK_DT) {
      while (s.enemies.length < 28) {
        const e = s.spawnEnemy(s.enemies.length % 7 === 0 ? EnemyType.Brute : EnemyType.Common);
        if (!e) break;
        e.hp = e.maxHp = 1e9;
      }
      const a = performance.now();
      s.step(TICK_DT);
      const dt = performance.now() - a;
      worst = Math.max(worst, dt); total += dt; steps++;
      expect(s.events.length).toBeLessThan(200);
      s.events.length = 0;
      for (const e of s.enemies) {
        if (e.entry >= 0) inPassage.set(e.id, (inPassage.get(e.id) ?? 0) + TICK_DT);
        else if (inPassage.has(e.id)) { inPassage.delete(e.id); through++; }
      }
      // inside zombies are removed again so new ones keep coming through the planks
      s.enemies = s.enemies.filter((e) => e.entry >= 0);
    }
    const avg = total / steps;
    expect(through).toBeGreaterThan(30);
    // nobody spends more than a minute in a passage (planks keep breaking: nobody rebuilds here)
    for (const [, sec] of inPassage) expect(sec).toBeLessThan(60);
    expect(avg).toBeLessThan(3);
    expect(performance.now() - t0).toBeLessThan(25000);
    void worst;
  }, 40000);
});
