import { describe, expect, it } from 'vitest';
import { BARRICADE } from '../src/shared/balance';
import { CELL, MAX_PLAYERS, TICK_DT } from '../src/shared/constants';
import { CELL_DOOR, CELL_ENTRY, CELL_SOLID, doorDepth, generateMap, validateMap, type MapData } from '../src/shared/mapgen';
import { DEFAULT_MAP, MAP_IDS, MAP_INFO, buildMatchMap, isMapId, mapIdOf } from '../src/shared/maps';
import { ES_CLIMB, PHASE_ACTIVE, PS_ALIVE, type GameEvent } from '../src/shared/protocol';
import { GROUND, SCHOOL_SIZE, WINDOW_SILL, generateSchool } from '../src/shared/school';
import { validateClientMsg } from '../src/shared/validate';
import { BOARD_FULL } from '../src/shared/sim/barricades';
import { Simulation } from '../src/shared/sim/Simulation';
import { Room } from '../src/server/Room';
import { WEAPONS } from '../src/shared/weapons';

/**
 * The Escola map: a school campus where the creatures come from outside and break in through the windows,
 * and the choice of map when a room is created (validated on the server).
 */

const school = generateSchool('school-test');
const outdoors = (m: MapData, c: number) => c >= 0 && m.cells[c] !== CELL_SOLID && m.ceilH[c] === 0 && m.room[c] >= 0 && m.rooms[m.room[c]].ceil === 0;
const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, character: 'kade' as const }));

describe('map choice: settings, validation, the server', () => {
  it('lists Rooms (the original map, still the default) and Escola, each with a name and a description', () => {
    expect(MAP_IDS).toEqual(['rooms', 'school']);
    expect(DEFAULT_MAP).toBe('rooms');
    expect(MAP_INFO.rooms.name).toBe('Rooms');
    expect(MAP_INFO.school.name).toBe('Escola');
    for (const id of MAP_IDS) expect(MAP_INFO[id].desc.length).toBeGreaterThan(40);
  });

  it('only known map ids pass: the create message and the host settings are validated', () => {
    expect(isMapId('school')).toBe(true);
    expect(isMapId('SCHOOL')).toBe(false);
    expect(isMapId('../etc')).toBe(false);
    expect(isMapId(3)).toBe(false);
    expect(validateClientMsg({ t: 'create', name: 'A', character: 'vega', map: 'school' })).not.toBeNull();
    expect(validateClientMsg({ t: 'create', name: 'A', character: 'vega' })).not.toBeNull();
    expect(validateClientMsg({ t: 'create', name: 'A', character: 'vega', map: 'moon' })).toBeNull();
    expect(validateClientMsg({ t: 'create', name: 'A', character: 'vega', map: { id: 'school' } })).toBeNull();
    expect(validateClientMsg({ t: 'settings', settings: { map: 'rooms' } })).not.toBeNull();
    expect(validateClientMsg({ t: 'settings', settings: { map: 'hospital' } })).toBeNull();
  });

  it('a room keeps the creator\'s map (or the default for anything else) and builds the match on it', () => {
    expect(new Room('AAAAA', 'school').settings.map).toBe('school');
    expect(new Room('AAAAB').settings.map).toBe('rooms');
    expect(new Room('AAAAC', 'nope' as never).settings.map).toBe('rooms');
    expect(mapIdOf({})).toBe('rooms');
    expect(mapIdOf({ map: 'bogus' as never })).toBe('rooms');
    const s = new Simulation({ seed: 'pick', economy: 'individual', difficulty: 'normal', map: 'school' }, players(1));
    expect(s.map.school).toBeDefined();
    expect(s.windowMode).toBe(true);
    const r = new Simulation({ seed: 'pick', economy: 'individual', difficulty: 'normal' }, players(1));
    expect(r.map.school).toBeUndefined();
    expect(r.windowMode).toBe(false);
  });

  it('the Rooms map is untouched: the same seed builds exactly the same map as before', () => {
    for (const seed of ['a', 'servertest', 'SOAK']) {
      const a = buildMatchMap({ seed, map: 'rooms' }), b = generateMap(seed);
      expect(Array.from(a.cells)).toEqual(Array.from(b.cells));
      expect(a.entries.length).toBe(b.entries.length);
      expect(a.entries.every((e) => e.out === undefined)).toBe(true);
    }
  });
});

describe('Escola: the campus', () => {
  it('is valid, deterministic by seed, and has the same layout for every seed', () => {
    expect(() => validateMap(school)).not.toThrow();
    const again = generateSchool('school-test');
    expect(Array.from(again.cells)).toEqual(Array.from(school.cells));
    expect(again.props.map((p) => p.kind)).toEqual(school.props.map((p) => p.kind));
    // another seed: the same campus (blocks, grounds, rooms, doors); only the furniture and the choice of windows vary
    const other = generateSchool('another-seed');
    expect(Array.from(other.school!.building)).toEqual(Array.from(school.school!.building));
    expect(Array.from(other.school!.ground)).toEqual(Array.from(school.school!.ground));
    expect(other.rooms.map((r) => r.name)).toEqual(school.rooms.map((r) => r.name));
    expect(other.doors.map((d) => d.cells.join())).toEqual(school.doors.map((d) => d.cells.join()));
    expect(school.w).toBe(SCHOOL_SIZE);
  });

  it('has the parts of the reference campus: blocks, gym, courts, field and track, playground, car park, streets, houses', () => {
    const s = school.school!;
    const names = school.rooms.map((r) => r.name);
    for (const n of ['Recepção', 'Secretaria', 'Diretoria', 'Refeitório', 'Ginásio', 'Biblioteca', 'Enfermaria']) expect(names).toContain(n);
    expect(school.rooms.filter((r) => r.kind === 'classroom').length).toBeGreaterThanOrEqual(10);
    expect(school.rooms.filter((r) => r.kind === 'restroom').length).toBeGreaterThanOrEqual(2);
    expect(school.rooms.filter((r) => r.kind === 'hall').length).toBeGreaterThanOrEqual(3);
    expect(s.buildings.length).toBeGreaterThanOrEqual(6);
    expect(s.buildings.some((b) => b.solar)).toBe(true);
    const kinds = new Set(s.marks.map((m) => m.kind));
    for (const k of ['basketball', 'tennis', 'field', 'stalls', 'road', 'crosswalk']) expect(kinds.has(k as never)).toBe(true);
    const ground = new Set(s.ground);
    for (const g of [GROUND.GRASS, GROUND.ASPHALT, GROUND.TRACK, GROUND.TURF, GROUND.RUBBER, GROUND.COURT, GROUND.GYM]) expect(ground.has(g)).toBe(true);
    const props = new Set(school.props.map((p) => p.kind));
    for (const k of ['desk', 'chalkboard', 'lockers', 'toilet_stall', 'bleachers', 'cafe_table', 'sedan', 'schoolbus', 'swing', 'tree', 'goal']) expect(props.has(k)).toBe(true);
    expect(s.houses.length).toBeGreaterThan(8);
  });

  it('the exterior is real floor: every outdoor area is reachable from the school once its doors open', () => {
    const out = school.rooms.filter((r) => r.ceil === 0);
    expect(out.length).toBeGreaterThanOrEqual(8);
    // flood from the reception through every cell that is not a wall (doors open)
    const seen = new Uint8Array(school.cells.length);
    const start = school.playerStarts[0];
    const s0 = Math.floor(start[1] / CELL) * school.w + Math.floor(start[0] / CELL);
    const q = [s0]; seen[s0] = 1;
    while (q.length) {
      const c = q.pop()!;
      for (const n of [c + 1, c - 1, c + school.w, c - school.w]) {
        if (seen[n] || school.cells[n] === CELL_SOLID || school.cells[n] === CELL_ENTRY || school.navBlock[n]) continue;
        seen[n] = 1; q.push(n);
      }
    }
    for (const r of out) {
      const cells = school.room.reduce<number[]>((a, v, i) => (v === r.id && school.cells[i] !== CELL_SOLID && !school.navBlock[i] ? (a.push(i), a) : a), []);
      expect(cells.length, r.name).toBeGreaterThan(0);
      expect(cells.filter((c) => seen[c]).length / cells.length, r.name).toBeGreaterThan(0.95);
    }
  });

  it('every way in for the creatures is a window: sill, an outdoor cell in front, see-through, in a classroom or a corridor', () => {
    expect(school.entries.length).toBeGreaterThanOrEqual(30);
    for (const en of school.entries) {
      expect(en.sill).toBe(WINDOW_SILL);
      expect(outdoors(school, en.out!), `window ${en.id}`).toBe(true);
      expect(school.cells[en.pocket]).toBe(CELL_ENTRY);
      expect(school.rooms[en.room].ceil).toBeGreaterThan(0);
    }
    // spread over the building: the start zone has several, and windows open in many different rooms
    const startZone = school.zoneOfRoom[school.startRoom];
    expect(school.entries.filter((e) => school.zoneOfRoom[e.room] === startZone).length).toBeGreaterThanOrEqual(2);
    expect(new Set(school.entries.map((e) => e.room)).size).toBeGreaterThanOrEqual(20);
    const kinds = new Set(school.entries.map((e) => school.rooms[e.room].kind));
    expect(kinds.has('classroom')).toBe(true);
    expect(kinds.has('hall')).toBe(true);
  });

  it('every spawn point is out on the campus, never inside the school', () => {
    expect(school.spawners.length).toBeGreaterThan(50);
    for (const sp of school.spawners) {
      expect(sp.kind).toBe('edge');
      expect(outdoors(school, Math.floor(sp.z / CELL) * school.w + Math.floor(sp.x / CELL))).toBe(true);
    }
  });

  it('progression: commons near the start, uncommons behind more doors, nothing rarer on the walls', () => {
    const depth = doorDepth(school);
    expect(school.doors.length).toBeGreaterThanOrEqual(20);
    expect(school.doors.every((d) => d.cost >= 500)).toBe(true);
    for (const b of school.wallbuys) {
      const r = WEAPONS[b.weapon].rarity;
      expect(['common', 'uncommon'], b.weapon).toContain(r);
      if (r === 'uncommon') expect(depth[b.room], b.weapon).toBeGreaterThan(1);
    }
    expect(school.wallbuys.filter((b) => depth[b.room] === 0).length).toBeGreaterThanOrEqual(2);
    // the start zone is closed in: its ways out are doors that cost points
    const startZone = school.zoneOfRoom[school.startRoom];
    const out = school.doors.filter((d) => school.zoneOfRoom[d.a] === startZone || school.zoneOfRoom[d.b] === startZone);
    expect(out.length).toBeGreaterThanOrEqual(1);
    for (const d of out) for (const c of d.cells) expect(school.cells[c]).toBe(CELL_DOOR);
  });
});

/** Plays a match on the Escola for `sec` seconds with god-mode players standing still, checking every creature every tick. */
function campusRun(n: number, sec: number, place?: (s: Simulation) => void) {
  const s = new Simulation({ seed: 'campus-' + n, economy: 'individual', difficulty: 'normal', map: 'school' }, players(n));
  place?.(s);
  const prev = new Map<number, { x: number; z: number; climbed: boolean; inT: number }>();
  const shooter = [...s.players.values()][0];
  const st = { spawned: 0, spawnedInside: 0, seenAtSpawn: 0, minSpawnDist: Infinity, sneaked: 0, badJumps: 0, climbs: 0, inside: 0, caughtOutside: 0 };
  const events: GameEvent[] = [];
  for (let t = 0; t < sec; t += TICK_DT) {
    for (const p of s.players.values()) { p.hp = p.maxHp; p.state = PS_ALIVE; }
    s.step(TICK_DT);
    events.push(...s.events);
    s.events.length = 0;
    const done: typeof s.enemies = [];
    for (const e of s.enemies) {
      const c = s.world.cellAt(e.x, e.z);
      const out = s.isOutdoors(e.x, e.z);
      const p = prev.get(e.id);
      if (!p) {
        st.spawned++;
        if (!out) st.spawnedInside++;
        for (const q of s.players.values()) {
          st.minSpawnDist = Math.min(st.minSpawnDist, Math.hypot(q.x - e.x, q.z - e.z));
          if (s.world.lineOfSight(q.x, q.y + 1.6, q.z, e.x, e.y + 1.3, e.z)) st.seenAtSpawn++;
        }
        prev.set(e.id, { x: e.x, z: e.z, climbed: false, inT: 0 });
        continue;
      }
      if (out && [...s.players.values()].some((q) => s.isOutdoors(q.x, q.z) && Math.hypot(q.x - e.x, q.z - e.z) < 2.5)) st.caughtOutside++;
      if (e.state === ES_CLIMB && !p.climbed) { p.climbed = true; st.climbs++; }
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      // a stuck creature may be moved on the campus, but only out of sight, outdoors and well away from everyone
      if (d > 1.2) {
        const fair = out && [...s.players.values()].every((q) => Math.hypot(q.x - e.x, q.z - e.z) >= 20 && !s.world.lineOfSight(q.x, q.y + 1.6, q.z, e.x, e.y + 1.3, e.z));
        if (!fair) st.badJumps++;
      }
      // inside the building without having climbed through a window: not allowed (every door is shut)
      if (!out && e.entry < 0 && c >= 0 && s.map.cells[c] !== CELL_ENTRY) {
        st.inside++;
        if (!p.climbed) st.sneaked++;
        // once well inside, the survivors deal with it (so the rounds go on)
        if ((p.inT += TICK_DT) > 2) done.push(e);
      }
      p.x = e.x; p.z = e.z;
    }
    for (const e of done) s.killEnemyBy(e, shooter, 0, e.x, e.y + 1, e.z, 'bullet');
  }
  return { s, st, events };
}

describe('Escola: the creatures come from outside and break in through the windows', () => {
  it('one survivor in the reception: spawns only outside and out of sight, walk to a window, tear the boards, climb in', () => {
    const { s, st, events } = campusRun(1, 150);
    console.log('[escola 1p]', JSON.stringify(st), 'round', s.round);
    expect(s.round).toBeGreaterThanOrEqual(2);
    expect(st.spawned).toBeGreaterThan(10);
    expect(st.spawnedInside).toBe(0);
    expect(st.seenAtSpawn).toBe(0);
    expect(st.minSpawnDist).toBeGreaterThanOrEqual(12);
    expect(st.badJumps).toBe(0);
    expect(st.sneaked).toBe(0);
    expect(st.climbs).toBeGreaterThan(3);
    expect(st.inside).toBeGreaterThan(0);
    // the boards are torn off (every client sees the same event) and creatures announce themselves at the windows
    expect(events.some((e) => e.e === 'bhit' && e.torn)).toBe(true);
    expect(events.some((e) => e.e === 'bapproach')).toBe(true);
  }, 60000);

  it('2 to 4 survivors: the same rules hold for every team size', () => {
    for (const n of [2, MAX_PLAYERS]) {
      const { st } = campusRun(n, 70);
      console.log(`[escola ${n}p]`, JSON.stringify(st));
      expect(st.spawned, `${n}p`).toBeGreaterThan(5);
      expect(st.spawnedInside, `${n}p`).toBe(0);
      expect(st.seenAtSpawn, `${n}p`).toBe(0);
      expect(st.badJumps, `${n}p`).toBe(0);
      expect(st.sneaked, `${n}p`).toBe(0);
    }
  }, 60000);

  it('survivors out on the campus are chased across it on foot (and the creatures still never appear in sight)', () => {
    const { s, st } = campusRun(2, 90, (s) => {
      for (const d of s.map.doors) { s.world.openDoor(d.id); s.zoneOpen.add(s.map.zoneOfRoom[d.a]); s.zoneOpen.add(s.map.zoneOfRoom[d.b]); }
      const [a, b] = [...s.players.values()];
      a.x = 210; a.z = 180; a.y = 0; // the car park
      b.x = 180; b.z = 30; b.y = 0; // the pitch
    });
    expect(st.spawnedInside).toBe(0);
    expect(st.seenAtSpawn).toBe(0);
    expect(st.badJumps).toBe(0);
    // they come for the survivors out in the open, on foot, without going through the building
    expect(st.spawned).toBeGreaterThan(5);
    expect(st.caughtOutside).toBeGreaterThan(0);
    expect(st.climbs).toBe(0);
    void s;
  }, 60000);

  it('the windows are rebuilt by holding E from inside, one plank at a time, paid like any barricade', () => {
    const s = new Simulation({ seed: 'rebuild', economy: 'individual', difficulty: 'normal', map: 'school' }, players(1));
    s.phase = PHASE_ACTIVE;
    s.enemies.length = 0; s.toSpawn = 0; s.spawnTimer = 1e9; s.phaseT = 1e9;
    const p = [...s.players.values()][0];
    const en = s.map.entries.find((e) => s.map.zoneOfRoom[e.room] === s.map.zoneOfRoom[s.map.startRoom])!;
    p.x = en.x + en.nx * CELL * 0.45; p.z = en.z + en.nz * CELL * 0.45; p.y = 0;
    s.barHp[en.id] = BARRICADE.boardHp;
    const before = p.points;
    s.handle(p.id, { t: 'rebuild', id: en.id });
    for (let t = 0; t < 20; t += TICK_DT) { s.step(TICK_DT); s.events.length = 0; }
    expect(s.barHp[en.id]).toBe(BOARD_FULL);
    expect(p.points).toBeGreaterThan(before);
  });
});

describe('map choice over the network', () => {
  it('the creator picks Escola, a second player joins, both start on the same map; a forged map id is refused', async () => {
    const { startServer } = await import('../src/server/server');
    const WebSocket = (await import('ws')).default;
    const port = 19000 + Math.floor(Math.random() * 900);
    const srv = startServer(port);
    type Msg = { t: string; [k: string]: unknown };
    const client = () => {
      const ws = new WebSocket(`ws://localhost:${port}/ws`);
      const msgs: Msg[] = [];
      ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
      const wait = async (pred: (m: Msg) => boolean, ms = 4000) => {
        for (let t = 0; t < ms; t += 20) { const m = msgs.find(pred); if (m) return m; await new Promise((r) => setTimeout(r, 20)); }
        throw new Error('timeout');
      };
      return { ws, msgs, wait, open: () => new Promise<void>((r) => ws.once('open', () => r())), send: (m: unknown) => ws.send(JSON.stringify(m)) };
    };
    try {
      const a = client(), b = client(), c = client();
      await Promise.all([a.open(), b.open(), c.open()]);
      // a forged id never creates a room
      c.send({ t: 'create', name: 'Eve', character: 'vega', map: 'hospital' });
      await new Promise((r) => setTimeout(r, 300));
      expect(c.msgs.some((m) => m.t === 'lobby')).toBe(false);
      a.send({ t: 'create', name: 'Ana', character: 'vega', map: 'school' });
      const lobby = await a.wait((m) => m.t === 'lobby') as unknown as { code: string; settings: { map: string } };
      expect(lobby.settings.map).toBe('school');
      b.send({ t: 'join', code: lobby.code, name: 'Bia', character: 'kade' });
      const lb = await b.wait((m) => m.t === 'lobby') as unknown as { settings: { map: string } };
      expect(lb.settings.map).toBe('school');
      // the guest cannot change the map; the host can, and back again
      b.send({ t: 'settings', settings: { map: 'rooms' } });
      a.send({ t: 'settings', settings: { map: 'rooms', seed: 'net' } });
      await a.wait((m) => m.t === 'lobby' && (m.settings as { map: string }).map === 'rooms');
      a.msgs.length = 0;
      a.send({ t: 'settings', settings: { map: 'school', seed: 'net' } });
      await a.wait((m) => m.t === 'lobby' && (m.settings as { map: string }).map === 'school');
      b.send({ t: 'lobby', ready: true });
      await a.wait((m) => m.t === 'lobby' && (m.players as { ready: boolean; id: number }[]).length === 2 && (m.players as { ready: boolean }[]).some((p) => p.ready));
      a.send({ t: 'start' });
      const sa = await a.wait((m) => m.t === 'start') as unknown as { settings: { map: string; seed: string } };
      const sb = await b.wait((m) => m.t === 'start') as unknown as { settings: { map: string; seed: string } };
      expect(sa.settings).toEqual(sb.settings);
      expect(sa.settings.map).toBe('school');
      // the match runs on the campus: both players start in the reception
      const snap = await b.wait((m) => m.t === 'snap') as unknown as { s: { players: { x: number; z: number }[] } };
      const m = buildMatchMap({ seed: sa.settings.seed, map: isMapId(sa.settings.map) ? sa.settings.map : undefined });
      expect(m.school).toBeDefined();
      for (const p of snap.s.players) expect(m.rooms[m.room[Math.floor(p.z / CELL) * m.w + Math.floor(p.x / CELL)]].name).toBe('Recepção');
      a.ws.close(); b.ws.close(); c.ws.close();
    } finally {
      srv.wss.close(); srv.http.close();
    }
  }, 20000);
});
