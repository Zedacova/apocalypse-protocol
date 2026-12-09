import { describe, expect, it } from 'vitest';
import { CELL, TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { CELL_FLOOR, CELL_SOLID, generateLegacyMap, generateMap, isGallery, type MapData, type Room } from '../src/shared/mapgen';
import { RAIL_DROP, World } from '../src/shared/world';
import { ES_CHASE, PHASE_ACTIVE } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';

/**
 * The expanded maps are opened up, not just scaled, and built from their own rooms: great halls with a
 * sunken nave, industrial sheds, hospital wards, two-floor hospital pavilions, a ruined industrial
 * complex and an underground hospital. Wide passages, colonnades between rooms that open onto each
 * other, free-standing cover, railings along every drop, and zombies that find their way through all
 * of it, up and down the stairs. (The start room staying exactly the original one is checked in
 * barricades.test.ts.)
 */
const NEW_ROOMS = ['grandhall', 'warehouse', 'ward', 'pavilion', 'ruins', 'undercroft', 'morgue'];
/** obstacles that are part of a room's structure or stand against its walls, not free-standing cover */
const STRUCTURE = ['monument_block', 'steel_column', 'broken_wall', 'broken_wall_low', 'girder_fallen'];
const AGAINST_WALL = ['bed', 'morgue_drawers', 'shelf', 'gurney_wall'];

const regular = (m: MapData) => m.rooms.filter((r) => r.type !== 'start' && r.type !== 'secret');
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const touchesStart = (m: MapData, a: number, b: number) => a === m.startRoom || b === m.startRoom;

describe('expanded maps: larger, more open spaces', () => {
  it('rooms are far larger and taller than in the original facility, with galleries instead of narrow corridors', () => {
    for (let i = 0; i < 15; i++) {
      const seed = 'open-' + i;
      const m = generateMap(seed), old = generateLegacyMap(seed);
      const area = (q: MapData) => mean(regular(q).map((r) => r.w * r.h));
      // the underground hospital is low on purpose (it is meant to close in): it is measured on its own
      const underground = (r: Room) => r.type === 'undercroft' || r.type === 'morgue';
      const ceil = (q: MapData) => mean(regular(q).filter((r) => r.ceil > 0 && !underground(r)).map((r) => r.ceil));
      for (const r of regular(m)) if (underground(r)) expect(r.ceil, seed).toBeGreaterThanOrEqual(4.4);
      const floor = (q: MapData) => q.cells.reduce((n, c) => n + (c === CELL_FLOOR ? 1 : 0), 0);
      expect(area(m), seed).toBeGreaterThan(area(old) * 1.6);
      expect(ceil(m), seed).toBeGreaterThan(ceil(old) * 1.3);
      expect(floor(m), seed).toBeGreaterThan(floor(old) * 2);
      for (const r of regular(m)) {
        // rooms squeezed behind the start room's fixed doors may fall back to the original sizes
        if (r.parent === m.startRoom) continue;
        const across = Math.min(r.w, r.h);
        if (isGallery(r.type)) expect(across, `${seed} ${r.type} ${r.id}`).toBeGreaterThanOrEqual(3);
        else expect(across, `${seed} ${r.type} ${r.id}`).toBeGreaterThanOrEqual(8);
      }
      // a great hall with its monument on every map
      expect(m.rooms.filter((r) => r.type === 'grandhall').length, seed).toBeGreaterThanOrEqual(1);
      expect(m.props.filter((p) => p.kind === 'monument').length, seed).toBeGreaterThanOrEqual(1);
      expect(regular(m).filter((r) => r.w * r.h * CELL * CELL >= 400).length, seed).toBeGreaterThanOrEqual(12);
    }
  });

  it('the old rooms are gone: every room but the start room (and the secret room) is one of the new ones, and all of them appear', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const m = generateMap('rooms-' + i);
      for (const r of regular(m)) {
        expect(NEW_ROOMS, `rooms-${i} ${r.type}`).toContain(r.type);
        seen.add(r.type);
      }
      expect(m.rooms.filter((r) => r.type === 'start').length).toBe(1);
    }
    expect([...seen].sort()).toEqual([...NEW_ROOMS].sort());
  });

  it('two-level rooms: great halls and pavilions have a sunken floor reached by stairs, with a railing along every drop', () => {
    for (let i = 0; i < 12; i++) {
      const m = generateMap('levels-' + i);
      const w = new World(m);
      for (const r of m.rooms) {
        if (r.type !== 'grandhall' && r.type !== 'pavilion') continue;
        const tag = `levels-${i} ${r.type} ${r.id}`;
        let pit = 0, steps = 0;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
          const c = y * m.w + x;
          if (m.stairDir[c] >= 0) { steps++; continue; }
          if (m.cells[c] !== CELL_SOLID && m.floorH[c] < -3) pit++;
        }
        expect(pit, tag).toBeGreaterThanOrEqual(30);
        // two grand flights 4 wide in a great hall; a pavilion has a flight 2 wide for each half of its well
        expect(steps, tag).toBeGreaterThanOrEqual(r.type === 'grandhall' ? 32 : 8);
        // the gallery round it stays at ground level, where the barricades and machines are
        for (const e of m.entries) if (e.room === r.id) expect(m.floorH[e.cell], tag).toBe(0);
        // walking off the gallery edge stops at the railing
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
          const c = y * m.w + x;
          if (m.cells[c] === CELL_SOLID || m.navBlock[c] || m.stairDir[c] >= 0 || m.floorH[c] !== 0) continue;
          for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
            const n = c + dx + dz * m.w;
            if (m.cells[n] === CELL_SOLID || m.stairDir[n] >= 0 || m.floorH[n] >= -RAIL_DROP) continue;
            const b = { x: (x + 0.5) * CELL + dx * 0.9, y: 0, z: (y + 0.5) * CELL + dz * 0.9 };
            w.collide(b, 0.4, 1.8);
            expect(Math.floor(b.x / CELL) + Math.floor(b.z / CELL) * m.w, `${tag} rail at ${x},${y}`).toBe(c);
          }
        }
      }
    }
  });

  it('the ruins are open to the sky in places, and no lamp hangs from a missing roof', () => {
    let holes = 0;
    for (let i = 0; i < 10; i++) {
      const m = generateMap('ruins-' + i);
      for (const r of m.rooms) {
        if (r.type !== 'ruins') continue;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (m.cells[y * m.w + x] !== CELL_SOLID && m.ceilH[y * m.w + x] === 0) holes++;
      }
      for (const l of m.lights) {
        const c = Math.floor(l.z / CELL) * m.w + Math.floor(l.x / CELL);
        if (m.rooms[l.room].type === 'ruins') expect(m.ceilH[c], `ruins-${i}`).toBeGreaterThan(0);
      }
    }
    expect(holes).toBeGreaterThan(100);
  });

  it('every passage away from the start room is at least 3 cells (6 m) wide, doors included', () => {
    for (let i = 0; i < 15; i++) {
      const m = generateMap('wide-' + i);
      for (const d of m.doors) if (!touchesStart(m, d.a, d.b)) expect(d.cells.length, `wide-${i} door ${d.id}`).toBeGreaterThanOrEqual(3);
      for (const o of m.openings) if (!touchesStart(m, o.a, o.b)) expect(o.cells.length, `wide-${i}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('rooms that open onto each other share a colonnade, not a doorway: the whole wall is open between pillars', () => {
    let colonnades = 0;
    for (let i = 0; i < 15; i++) {
      const m = generateMap('arcade-' + i);
      for (const o of m.openings) {
        if (touchesStart(m, o.a, o.b)) continue;
        const ra = m.rooms[o.a], rb = m.rooms[o.b];
        const vertical = o.axis === 'x';
        const line = vertical ? o.cells[0] % m.w : Math.floor(o.cells[0] / m.w);
        const lo = vertical ? Math.max(ra.y, rb.y) : Math.max(ra.x, rb.x);
        const hi = vertical ? Math.min(ra.y + ra.h, rb.y + rb.h) : Math.min(ra.x + ra.w, rb.x + rb.w);
        let open = 0, prevSolid = false;
        for (let k = lo; k < hi; k++) {
          const c = vertical ? k * m.w + line : line * m.w + k;
          const solid = m.cells[c] === CELL_SOLID;
          // pillars stand alone: never two in a row
          expect(solid && prevSolid, `arcade-${i} rooms ${o.a}/${o.b}`).toBe(false);
          prevSolid = solid;
          if (!solid) { open++; expect(m.ceilH[c] === 0 || m.ceilH[c] >= 4).toBe(true); }
        }
        expect(open / (hi - lo), `arcade-${i} rooms ${o.a}/${o.b}`).toBeGreaterThanOrEqual(0.7);
        if (hi - lo >= 6) colonnades++;
      }
    }
    expect(colonnades).toBeGreaterThan(40);
  });

  it('cover in the large rooms is free-standing: off the walls, never touching another obstacle, so it can be circled', () => {
    for (let i = 0; i < 12; i++) {
      const m = generateMap('cover-' + i);
      for (const p of m.props) {
        if (!p.solid || p.room === m.startRoom || STRUCTURE.includes(p.kind)) continue;
        const r: Room = m.rooms[p.room];
        const x = p.cell % m.w, y = Math.floor(p.cell / m.w);
        if (AGAINST_WALL.includes(p.kind)) {
          // furniture stands against the outer wall and keeps its collider inside its own cell
          const wall = [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dz]) => {
            const nx = x + dx, ny = y + dz;
            return (nx < r.x || ny < r.y || nx >= r.x + r.w || ny >= r.y + r.h) && m.cells[ny * m.w + nx] === CELL_SOLID;
          });
          expect(wall, `cover-${i} ${p.kind} at ${x},${y} off the wall`).toBe(true);
          expect(Math.abs(p.x - (x + 0.5) * CELL) + p.hx, `cover-${i} ${p.kind}`).toBeLessThanOrEqual(CELL / 2 + 1e-6);
          expect(Math.abs(p.z - (y + 0.5) * CELL) + p.hz, `cover-${i} ${p.kind}`).toBeLessThanOrEqual(CELL / 2 + 1e-6);
          continue;
        }
        if (Math.min(r.w, r.h) >= 6) {
          expect(x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1, `cover-${i} ${p.kind} against a wall`).toBe(true);
        }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy, n = ny * m.w + nx;
          const inside = nx >= r.x && ny >= r.y && nx < r.x + r.w && ny < r.y + r.h;
          expect(!!m.navBlock[n] || (inside && m.cells[n] === CELL_SOLID), `cover-${i} ${p.kind} at ${x},${y} crowded`).toBe(false);
        }
      }
    }
  });
});

describe('expanded maps: zombies hunt through the new areas', () => {
  /**
   * One survivor somewhere on the map, a zombie in each of the 16 rooms farthest from them and four on
   * the survivor's own room's other level: all of them have to reach the survivor, up or down stairs.
   */
  const hunt = (seed: string, where: 'grandhall' | 'pavilion', level: 'low' | 'high') => {
    const s = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character: 'kade' }]);
    s.phase = PHASE_ACTIVE; s.round = 15; s.toSpawn = 0; s.spawnTimer = 1e9; s.phaseT = 1e9;
    s.enemies.length = 0;
    const p = s.players.get(1)!;
    p.hp = p.maxHp = 1e9; p.points = 1e9;
    for (const d of s.map.doors) { p.x = d.x; p.z = d.z; p.y = s.world.floorAt(d.x, d.z); s.handle(1, { t: 'use', kind: 'door', id: d.id }); }
    const m = s.map;
    const spots = (r: Room, ok: (h: number) => boolean) => {
      const out: [number, number][] = [];
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        const c = y * m.w + x;
        if (m.cells[c] === CELL_FLOOR && !m.navBlock[c] && !s.world.blocked[c] && m.stairDir[c] < 0 && ok(m.floorH[c])) out.push([(x + 0.5) * CELL, (y + 0.5) * CELL]);
      }
      return out;
    };
    const home = m.rooms.find((r) => r.type === where);
    if (!home) return null;
    const mine = spots(home, (h) => (level === 'low' ? h < -3 : h === 0));
    const other = spots(home, (h) => (level === 'low' ? h === 0 : h < -3));
    const [px, pz] = mine[mine.length >> 1];
    p.x = px; p.z = pz; p.y = s.world.floorAt(px, pz);
    const far = regular(m).filter((r) => r.id !== home.id)
      .sort((a, b) => Math.hypot((b.x + b.w / 2) * CELL - px, (b.y + b.h / 2) * CELL - pz) - Math.hypot((a.x + a.w / 2) * CELL - px, (a.y + a.h / 2) * CELL - pz))
      .slice(0, 16);
    const starts = [...far.map((r) => spots(r, () => true)[0]).filter(Boolean), ...[0, 0.25, 0.5, 0.75].map((f) => other[Math.floor(f * other.length)])];
    for (const at of starts) {
      const e = s.spawnEnemy(EnemyType.Common, undefined, true)!;
      e.x = at[0]; e.z = at[1]; e.y = s.world.floorAt(at[0], at[1]);
      e.hp = e.maxHp = 1e9; e.state = ES_CHASE; e.stateT = 0;
    }
    const n = s.enemies.length;
    const reached = new Set<number>();
    for (let t = 0; t < 120 && reached.size < n; t += TICK_DT) {
      p.x = px; p.z = pz; p.hp = 1e9;
      s.step(TICK_DT);
      s.events.length = 0;
      for (const e of s.enemies) if (Math.hypot(e.x - px, e.z - pz) < 3 && Math.abs(e.y - p.y) < 1) reached.add(e.id);
    }
    return { n, reached: reached.size };
  };

  it('zombies from all over the map reach a survivor down on a great hall\'s nave floor, and those on its gallery come down the stairs', () => {
    for (const seed of ['hunt-1', 'hunt-2', 'hunt-3']) {
      const r = hunt(seed, 'grandhall', 'low')!;
      expect(r.n, seed).toBeGreaterThanOrEqual(18);
      expect(r.reached, `${seed}: ${r.reached}/${r.n} zombies reached the survivor`).toBe(r.n);
    }
  }, 90000);

  it('zombies on a pavilion\'s lower floor climb the stairs to a survivor on the upper walkway', () => {
    let runs = 0;
    for (const seed of ['hunt-1', 'hunt-2', 'hunt-4', 'hunt-5']) {
      const r = hunt(seed, 'pavilion', 'high');
      if (!r) continue;
      runs++;
      expect(r.reached, `${seed}: ${r.reached}/${r.n} zombies reached the survivor`).toBe(r.n);
      if (runs >= 2) break;
    }
    expect(runs).toBeGreaterThanOrEqual(1);
  }, 90000);
});
