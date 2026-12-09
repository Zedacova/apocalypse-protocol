import { describe, expect, it } from 'vitest';
import { CELL_SOLID, generateMap, validateMap } from '../src/shared/mapgen';
import { World } from '../src/shared/world';
import { FlowField } from '../src/shared/nav';

describe('procedural map generation', () => {
  it('is deterministic for the same seed', () => {
    const a = generateMap('determinism-1');
    const b = generateMap('determinism-1');
    expect(Buffer.from(a.cells).equals(Buffer.from(b.cells))).toBe(true);
    expect(a.rooms.map((r) => [r.x, r.y, r.w, r.h, r.type])).toEqual(b.rooms.map((r) => [r.x, r.y, r.w, r.h, r.type]));
    expect(a.doors.map((d) => d.cost)).toEqual(b.doors.map((d) => d.cost));
    expect(a.props.length).toBe(b.props.length);
  });

  it('different seeds produce different layouts', () => {
    const a = generateMap('seed-a');
    const b = generateMap('seed-b');
    expect(Buffer.from(a.cells).equals(Buffer.from(b.cells))).toBe(false);
  });

  it('generates valid, fully navigable maps for many seeds', () => {
    for (let i = 0; i < 40; i++) {
      const m = generateMap('nav-' + i);
      expect(validateMap(m).errors, 'seed nav-' + i).toEqual([]);
      // every required feature exists
      expect(m.rooms.length).toBeGreaterThanOrEqual(12);
      expect(m.perks.length).toBe(6);
      expect(new Set(m.perks.map((p) => p.perk)).size).toBe(6);
      expect(m.boxSpots.length).toBeGreaterThanOrEqual(2);
      expect(m.wallbuys.length).toBeGreaterThanOrEqual(3);
      expect(m.entries.length).toBeGreaterThanOrEqual(20);
      expect(m.doors.every((d) => d.cost >= 750 && d.cost <= 2750)).toBe(true);
    }
  });

  it('every room is reachable from the start once doors and secrets are open', () => {
    for (let i = 0; i < 15; i++) {
      const m = generateMap('reach-' + i);
      const w = new World(m);
      for (const d of m.doors) w.openDoor(d.id);
      for (const s of m.secrets) w.breakSecret(s.id);
      const [sx, sz] = m.playerStarts[0];
      const ff = new FlowField(w);
      ff.compute(w.cellAt(sx, sz));
      for (const r of m.rooms) {
        // find a free cell in the room
        let found = false;
        for (let y = r.y; y < r.y + r.h && !found; y++) for (let x = r.x; x < r.x + r.w && !found; x++) {
          const c = y * m.w + x;
          if (m.cells[c] === CELL_SOLID || w.blocked[c] || m.navBlock[c]) continue;
          if (ff.at((x + 0.5) * 2, (y + 0.5) * 2) < 1e8) found = true;
        }
        expect(found, `room ${r.id} (${r.type}) reachable on seed reach-${i}`).toBe(true);
      }
    }
  });

  it('generates quickly', () => {
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) generateMap('speed-' + i);
    expect((performance.now() - t0) / 20).toBeLessThan(200);
  });
});
