import { describe, expect, it } from 'vitest';
import { CELL, TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { CELL_FLOOR, CELL_SOLID, generateLegacyMap, generateMap, type MapData, type Room } from '../src/shared/mapgen';
import { ES_CHASE, PHASE_ACTIVE } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';

/**
 * The expanded maps are opened up, not just scaled: wider and taller rooms, wide passages, colonnades in
 * place of the walls between rooms that open onto each other, a great atrium, free-standing cover, and
 * zombies that still find their way through all of it. (The start room staying exactly the original one
 * is checked in barricades.test.ts.)
 */

const regular = (m: MapData) => m.rooms.filter((r) => r.type !== 'start' && r.type !== 'secret');
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const touchesStart = (m: MapData, a: number, b: number) => a === m.startRoom || b === m.startRoom;

describe('expanded maps: larger, more open spaces', () => {
  it('rooms are far larger and taller than in the original facility, with galleries instead of narrow corridors', () => {
    for (let i = 0; i < 15; i++) {
      const seed = 'open-' + i;
      const m = generateMap(seed), old = generateLegacyMap(seed);
      const area = (q: MapData) => mean(regular(q).map((r) => r.w * r.h));
      const ceil = (q: MapData) => mean(regular(q).filter((r) => r.ceil > 0).map((r) => r.ceil));
      const floor = (q: MapData) => q.cells.reduce((n, c) => n + (c === CELL_FLOOR ? 1 : 0), 0);
      expect(area(m), seed).toBeGreaterThan(area(old) * 1.6);
      expect(ceil(m), seed).toBeGreaterThan(ceil(old) * 1.3);
      expect(floor(m), seed).toBeGreaterThan(floor(old) * 2);
      for (const r of regular(m)) {
        // rooms squeezed behind the start room's fixed doors may fall back to the original sizes
        if (r.parent === m.startRoom) continue;
        const across = Math.min(r.w, r.h);
        if (r.type === 'corridor' || r.type === 'tunnel') expect(across, `${seed} ${r.type} ${r.id}`).toBeGreaterThanOrEqual(3);
        else expect(across, `${seed} ${r.type} ${r.id}`).toBeGreaterThanOrEqual(8);
      }
      // no mezzanine (raised platform with stairs) anywhere
      expect(m.rooms.some((r) => r.type === 'stairwell'), seed).toBe(false);
      expect(m.stairDir.some((d) => d >= 0), seed).toBe(false);
      // a great hub on every map, and several spaces big enough for a horde
      expect(m.rooms.filter((r) => r.type === 'atrium').length, seed).toBeGreaterThanOrEqual(1);
      expect(m.props.filter((p) => p.kind === 'monument').length, seed).toBeGreaterThanOrEqual(1);
      expect(regular(m).filter((r) => r.w * r.h * CELL * CELL >= 400).length, seed).toBeGreaterThanOrEqual(12);
    }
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
        if (!p.solid || p.room === m.startRoom || p.kind === 'monument_block') continue;
        const r: Room = m.rooms[p.room];
        const x = p.cell % m.w, y = Math.floor(p.cell / m.w);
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
  it('zombies placed all over the opened map reach a survivor standing in the far atrium: none stuck on doors, pillars or cover', () => {
    for (const seed of ['hunt-1', 'hunt-2', 'hunt-3']) {
      const s = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character: 'kade' }]);
      s.phase = PHASE_ACTIVE; s.round = 15; s.toSpawn = 0; s.spawnTimer = 1e9; s.phaseT = 1e9;
      s.enemies.length = 0;
      const p = s.players.get(1)!;
      p.hp = p.maxHp = 1e9; p.points = 1e9;
      for (const d of s.map.doors) { p.x = d.x; p.z = d.z; p.y = s.world.floorAt(d.x, d.z); s.handle(1, { t: 'use', kind: 'door', id: d.id }); }
      const m = s.map;
      const free = (r: Room) => {
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
          const c = y * m.w + x;
          if (m.cells[c] === CELL_FLOOR && !m.navBlock[c] && !s.world.blocked[c] && m.floorH[c] === 0) return [(x + 0.5) * CELL, (y + 0.5) * CELL];
        }
        return null;
      };
      const atrium = m.rooms.find((r) => r.type === 'atrium')!;
      const [px, pz] = free(atrium)!;
      p.x = px; p.z = pz; p.y = s.world.floorAt(px, pz);
      // one zombie in each of the 16 rooms farthest from the survivor
      const far = regular(m).filter((r) => r.id !== atrium.id)
        .sort((a, b) => Math.hypot((b.x + b.w / 2) * CELL - px, (b.y + b.h / 2) * CELL - pz) - Math.hypot((a.x + a.w / 2) * CELL - px, (a.y + a.h / 2) * CELL - pz))
        .slice(0, 16);
      const reached = new Set<number>();
      for (const r of far) {
        const at = free(r);
        if (!at) continue;
        const e = s.spawnEnemy(EnemyType.Common, undefined, true)!;
        e.x = at[0]; e.z = at[1]; e.y = s.world.floorAt(at[0], at[1]);
        e.hp = e.maxHp = 1e9; e.state = ES_CHASE; e.stateT = 0;
      }
      const n = s.enemies.length;
      expect(n, seed).toBeGreaterThanOrEqual(14);
      for (let t = 0; t < 120 && reached.size < n; t += TICK_DT) {
        p.x = px; p.z = pz; p.hp = 1e9;
        s.step(TICK_DT);
        s.events.length = 0;
        for (const e of s.enemies) if (Math.hypot(e.x - px, e.z - pz) < 3) reached.add(e.id);
      }
      expect(reached.size, `${seed}: ${reached.size}/${n} zombies reached the survivor`).toBe(n);
    }
  }, 60000);
});
