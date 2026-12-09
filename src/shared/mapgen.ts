import { Rng, hashSeed } from './rng';
import { CELL } from './constants';
import { PERK_IDS } from './perks';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS } from './weapons';

/**
 * Procedural facility generator.
 *
 * The map is a grid of CELL x CELL meter cells. Rooms are axis-aligned rectangles of floor cells,
 * separated by 1-cell thick walls. Rooms are grown as a tree from the start room (each new room is
 * attached to an existing one across a wall, with a door or an open archway). Extra doors between
 * adjacent rooms create loops / alternative routes. Everything is driven by a seeded RNG, so the same
 * seed always yields the same facility.
 */

export const CELL_SOLID = 0;
export const CELL_FLOOR = 1;
export const CELL_DOOR = 2;
export const CELL_SECRET = 3;

export type RoomType =
  | 'start' | 'corridor' | 'small' | 'hall' | 'depot' | 'lab' | 'garage' | 'yard' | 'tunnel' | 'stairwell' | 'secret';

export type Theme = 'concrete' | 'lab' | 'garage' | 'yard' | 'tunnel' | 'depot' | 'emergency';

export interface Room {
  id: number;
  type: RoomType;
  x: number; y: number; w: number; h: number; // cell rect (y = z axis)
  ceil: number; // ceiling height above 0 (0 = open sky)
  depth: number;
  parent: number;
  zone: number;
  theme: Theme;
  name: string;
}

export interface DoorDef {
  id: number;
  cells: number[];
  cost: number;
  a: number; b: number; // rooms
  axis: 'x' | 'z'; // axis the player walks along to pass through
  x: number; z: number; // world center
  width: number; // world width of the opening
}

export interface OpeningDef { cells: number[]; a: number; b: number; axis: 'x' | 'z' }

export interface PropDef {
  id: number;
  kind: string;
  x: number; z: number; y: number;
  rot: number;
  hx: number; hz: number; h: number; // collision half extents (axis aligned, after rotation)
  solid: boolean;
  room: number;
  cell: number;
  breakable: boolean;
  variant: number;
}

export interface SpawnerDef { id: number; room: number; cell: number; x: number; z: number; nx: number; nz: number; kind: 'window' | 'vent' | 'hole' }
export interface LightDef { x: number; y: number; z: number; color: number; intensity: number; flicker: number; room: number; kind: 'panel' | 'lamp' | 'emergency' | 'tube' }
export interface FeatureSpot { x: number; z: number; rot: number; room: number; cell: number; useX: number; useZ: number }
export interface WallBuyDef { id: number; weapon: string; x: number; y: number; z: number; nx: number; nz: number; room: number; cell: number }
export interface PerkSpot extends FeatureSpot { perk: string }
export interface SecretWall { id: number; cell: number; room: number; secretRoom: number; x: number; z: number; axis: 'x' | 'z' }

export interface MapData {
  seed: number;
  seedText: string;
  w: number; h: number;
  cells: Uint8Array;
  room: Int16Array;
  floorH: Float32Array;
  ceilH: Float32Array;
  stairDir: Int8Array; // -1 none, 0:+x 1:+z 2:-x 3:-z (direction of ascent)
  stairH0: Float32Array;
  stairH1: Float32Array;
  navBlock: Uint8Array;
  doorAt: Int16Array;
  rooms: Room[];
  doors: DoorDef[];
  openings: OpeningDef[];
  props: PropDef[];
  spawners: SpawnerDef[];
  lights: LightDef[];
  wallbuys: WallBuyDef[];
  perks: PerkSpot[];
  boxSpots: FeatureSpot[];
  pap: FeatureSpot;
  relic: FeatureSpot | null;
  secrets: SecretWall[];
  playerStarts: [number, number][];
  zoneOfRoom: number[];
  startRoom: number;
}

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

interface RoomSpec { min: [number, number]; max: [number, number]; ceil: number; theme: Theme; elongated?: boolean }
const SPECS: Record<RoomType, RoomSpec> = {
  start: { min: [6, 6], max: [7, 7], ceil: 4.5, theme: 'concrete' },
  corridor: { min: [6, 2], max: [11, 2], ceil: 4, theme: 'concrete', elongated: true },
  small: { min: [5, 5], max: [7, 7], ceil: 4.2, theme: 'concrete' },
  hall: { min: [9, 9], max: [13, 12], ceil: 6.5, theme: 'concrete' },
  depot: { min: [7, 7], max: [10, 10], ceil: 5.5, theme: 'depot' },
  lab: { min: [6, 6], max: [9, 8], ceil: 4.2, theme: 'lab' },
  garage: { min: [8, 7], max: [11, 10], ceil: 4.6, theme: 'garage' },
  yard: { min: [9, 9], max: [13, 12], ceil: 0, theme: 'yard' },
  tunnel: { min: [7, 3], max: [12, 3], ceil: 4.2, theme: 'tunnel', elongated: true },
  stairwell: { min: [8, 8], max: [10, 10], ceil: 6.5, theme: 'concrete' },
  secret: { min: [4, 4], max: [4, 5], ceil: 4, theme: 'emergency' },
};

const TYPE_WEIGHTS: [RoomType, number][] = [
  ['corridor', 18], ['small', 10], ['hall', 9], ['depot', 8], ['lab', 8], ['garage', 7], ['yard', 6], ['tunnel', 7], ['stairwell', 5],
];

const ROOM_NAMES: Record<RoomType, string[]> = {
  start: ['Câmara de Contenção'],
  corridor: ['Corredor de Serviço', 'Passagem Leste', 'Galeria', 'Corredor B'],
  small: ['Sala de Segurança', 'Escritório', 'Vestiário', 'Sala de Controle'],
  hall: ['Salão de Pilares', 'Átrio Central', 'Reservatório', 'Câmara Hipóstila'],
  depot: ['Depósito', 'Almoxarifado', 'Armazém Frio'],
  lab: ['Laboratório', 'Ala de Isolamento', 'Sala de Autópsia'],
  garage: ['Garagem', 'Pátio de Manutenção', 'Doca de Carga'],
  yard: ['Pátio Externo', 'Jardim Morto', 'Área de Quarentena'],
  tunnel: ['Túnel de Drenagem', 'Duto Principal', 'Túnel Técnico'],
  stairwell: ['Mezanino', 'Plataforma de Vigia'],
  secret: ['Sala Oculta'],
};

const WALLBUY_POOL = ['ranger', 'breacher', 'stinger', 'kestrel', 'deacon', 'wasp', 'marshal'];
/** Wall weapons every map carries at least once (the Marshal pistol is the wall-only sidearm upgrade). */
const WALLBUY_GUARANTEED = ['marshal'];
/**
 * Arsenal expansion weapons sold on walls (the rares that carry a `wallCost`). Each map hangs up to
 * WALLBUY_EXPANSION_SLOTS of them in place of repeated / surplus classic entries, chosen by a
 * separate random stream so the layout drawn from the map seed stays exactly the same.
 */
export const WALLBUY_EXPANSION = ['trench', 'ferryman', 'frontier', 'garrison', 'thompson', 'parafal', 'scar', 'viper'];
export const WALLBUY_EXPANSION_SLOTS = 3;
/**
 * Scrap line (12 improvised commons): each map hangs WALLBUY_SCRAP_SLOTS of them, at least
 * WALLBUY_SCRAP_EARLY of those sold from round 1 and put in / near the start room. They are placed
 * last, on wall cells nothing else took, with their own random stream, so the rest of the map
 * (machines, classic wall buys, spawners, props, lights) comes out exactly as before.
 */
export const WALLBUY_SCRAP_SLOTS = 6;
export const WALLBUY_SCRAP_EARLY = 2;
/**
 * Experimental line (8 uncommons): WALLBUY_LAB_SLOTS of them per map, away from the start room
 * (the deeper rooms first), placed after the scrap line on wall cells nothing else took, with their
 * own random stream, so everything placed before comes out exactly as before.
 */
export const WALLBUY_LAB_SLOTS = 4;
const MAP_W = 68;
const MAP_H = 68;

export function generateMap(seedText: string): MapData {
  const baseSeed = hashSeed(seedText);
  for (let attempt = 0; attempt < 30; attempt++) {
    const m = tryGenerate(seedText, (baseSeed + attempt * 7919) >>> 0);
    if (m) { const v = validateMap(m); if (v.ok) return m; GEN_DEBUG.push(...v.errors); }
  }
  throw new Error('map generation failed for seed ' + seedText);
}

export let GEN_DEBUG: string[] = [];
function fail(r: string): null { GEN_DEBUG.push(r); return null; }
function tryGenerate(seedText: string, seed: number): MapData | null {
  const rng = new Rng(seed);
  const W = MAP_W, H = MAP_H, N = W * H;
  const rooms: Room[] = [];
  const conns: { a: number; b: number; cells: number[]; open: boolean; axis: 'x' | 'z'; secret?: boolean }[] = [];
  const idx = (x: number, y: number) => y * W + x;

  const fits = (x: number, y: number, w: number, h: number) => {
    if (x < 2 || y < 2 || x + w > W - 2 || y + h > H - 2) return false;
    for (const r of rooms) {
      if (x - 1 < r.x + r.w && x + w + 1 > r.x && y - 1 < r.y + r.h && y + h + 1 > r.y) return false;
    }
    return true;
  };

  const mkRoom = (type: RoomType, x: number, y: number, w: number, h: number, parent: number, depth: number): Room => {
    const spec = SPECS[type];
    let theme = spec.theme;
    if (type !== 'start' && type !== 'yard' && type !== 'secret' && rng.chance(0.16)) theme = 'emergency';
    const room: Room = {
      id: rooms.length, type, x, y, w, h, ceil: spec.ceil, depth, parent, zone: rooms.length, theme,
      name: rng.pick(ROOM_NAMES[type]),
    };
    rooms.push(room);
    return room;
  };

  // start room in the middle
  {
    const s = SPECS.start;
    const w = rng.int(s.min[0], s.max[0]), h = rng.int(s.min[1], s.max[1]);
    mkRoom('start', Math.floor(W / 2 - w / 2), Math.floor(H / 2 - h / 2), w, h, -1, 0);
  }

  const target = rng.int(15, 19);
  const connCount = new Map<number, number>();
  let attempts = 0;
  while (rooms.length < target && attempts++ < 4000) {
    // prefer start room early and rooms with few connections
    const parent = rooms.length < 3 ? rooms[0] : rng.weighted(rooms, (r) => (r.type === 'secret' ? 0 : 1 / (1 + (connCount.get(r.id) ?? 0) * 1.5)));
    const type: RoomType = rng.weighted(TYPE_WEIGHTS, (t) => {
      let wgt = t[1];
      if ((parent.type === 'corridor' || parent.type === 'tunnel') && (t[0] === 'corridor' || t[0] === 'tunnel')) wgt *= 0.35;
      if (rooms.some((r) => r.type === t[0]) && (t[0] === 'yard' || t[0] === 'stairwell')) wgt *= 0.4;
      return wgt;
    })[0];
    const spec = SPECS[type];
    const side = rng.int(0, 3);
    let w = rng.int(spec.min[0], spec.max[0]);
    let h = rng.int(spec.min[1], spec.max[1]);
    if (spec.elongated) {
      // long axis goes away from parent
      const along = rng.int(spec.min[0], spec.max[0]);
      const across = spec.min[1];
      if (side === 0 || side === 2) { w = along; h = across; } else { w = across; h = along; }
      if (rng.chance(0.3)) { const t = w; w = h; h = t; } // sometimes run alongside
    }
    let x = 0, y = 0;
    const minOv = 2;
    if (side === 0 || side === 2) {
      x = side === 0 ? parent.x + parent.w + 1 : parent.x - 1 - w;
      y = rng.int(parent.y - h + minOv, parent.y + parent.h - minOv);
    } else {
      y = side === 1 ? parent.y + parent.h + 1 : parent.y - 1 - h;
      x = rng.int(parent.x - w + minOv, parent.x + parent.w - minOv);
    }
    if (!fits(x, y, w, h)) continue;
    const room = mkRoom(type, x, y, w, h, parent.id, parent.depth + 1);
    const c = connectRooms(parent, room, side);
    if (!c) { rooms.pop(); continue; }
    const narrow = parent.type === 'corridor' || parent.type === 'tunnel' || type === 'corridor' || type === 'tunnel';
    c.open = parent.type !== 'start' && narrow && rng.chance(0.45);
    conns.push(c);
    connCount.set(parent.id, (connCount.get(parent.id) ?? 0) + 1);
    connCount.set(room.id, 1);
  }
  if (rooms.length < 12) return fail("rooms " + rooms.length);
  if ((connCount.get(0) ?? 0) < 2) return fail("startconn");

  function connectRooms(a: Room, b: Room, side: number): { a: number; b: number; cells: number[]; open: boolean; axis: 'x' | 'z'; secret?: boolean } | null {
    // gap line between a and b
    let cells: number[] = [];
    let axis: 'x' | 'z';
    if (side === 0 || side === 2) {
      const gx = side === 0 ? a.x + a.w : a.x - 1;
      const lo = Math.max(a.y, b.y), hi = Math.min(a.y + a.h, b.y + b.h);
      if (hi - lo < 2) return null;
      const width = Math.min(hi - lo, rng.chance(0.25) && hi - lo >= 3 ? 3 : 2);
      const start = rng.int(lo, hi - width);
      for (let i = 0; i < width; i++) cells.push(idx(gx, start + i));
      axis = 'x';
    } else {
      const gy = side === 1 ? a.y + a.h : a.y - 1;
      const lo = Math.max(a.x, b.x), hi = Math.min(a.x + a.w, b.x + b.w);
      if (hi - lo < 2) return null;
      const width = Math.min(hi - lo, rng.chance(0.25) && hi - lo >= 3 ? 3 : 2);
      const start = rng.int(lo, hi - width);
      for (let i = 0; i < width; i++) cells.push(idx(start + i, gy));
      axis = 'z';
    }
    return { a: a.id, b: b.id, cells, open: false, axis };
  }

  // loops: extra connections between adjacent rooms
  const connected = new Set(conns.map((c) => key(c.a, c.b)));
  function key(a: number, b: number) { return a < b ? a + ':' + b : b + ':' + a; }
  for (const a of rooms) {
    for (const b of rooms) {
      if (a.id >= b.id || connected.has(key(a.id, b.id))) continue;
      let side = -1;
      if (a.x + a.w + 1 === b.x) side = 0;
      else if (b.x + b.w + 1 === a.x) side = 2;
      else if (a.y + a.h + 1 === b.y) side = 1;
      else if (b.y + b.h + 1 === a.y) side = 3;
      if (side < 0) continue;
      const c = connectRooms(a, b, side);
      if (!c || !rng.chance(0.6)) continue;
      conns.push(c);
      connected.add(key(a.id, b.id));
    }
  }

  // secret room
  {
    const candidates = rng.shuffle(rooms.filter((r) => r.depth >= 1 && r.type !== 'corridor' && r.type !== 'tunnel'));
    outer: for (const parent of candidates) {
      for (const side of rng.shuffle([0, 1, 2, 3])) {
        const spec = SPECS.secret;
        const w = rng.int(spec.min[0], spec.max[0]), h = rng.int(spec.min[1], spec.max[1]);
        for (let tries = 0; tries < 6; tries++) {
          let x: number, y: number;
          if (side === 0 || side === 2) {
            x = side === 0 ? parent.x + parent.w + 1 : parent.x - 1 - w;
            y = rng.int(parent.y - h + 2, parent.y + parent.h - 2);
          } else {
            y = side === 1 ? parent.y + parent.h + 1 : parent.y - 1 - h;
            x = rng.int(parent.x - w + 2, parent.x + parent.w - 2);
          }
          if (!fits(x, y, w, h)) continue;
          const room = mkRoom('secret', x, y, w, h, parent.id, parent.depth + 1);
          const c = connectRooms(parent, room, side);
          if (!c) { rooms.pop(); continue; }
          c.cells = [c.cells[0]];
          c.secret = true;
          conns.push(c);
          break outer;
        }
      }
    }
  }

  // rasterize
  const cells = new Uint8Array(N);
  const room = new Int16Array(N).fill(-1);
  const floorH = new Float32Array(N);
  const ceilH = new Float32Array(N);
  const stairDir = new Int8Array(N).fill(-1);
  const stairH0 = new Float32Array(N);
  const stairH1 = new Float32Array(N);
  const navBlock = new Uint8Array(N);
  const doorAt = new Int16Array(N).fill(-1);
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = idx(x, y);
      cells[i] = CELL_FLOOR;
      room[i] = r.id;
      ceilH[i] = r.ceil;
    }
  }

  // zones via union-find over open connections
  const parentUF = rooms.map((r) => r.id);
  const find = (a: number): number => (parentUF[a] === a ? a : (parentUF[a] = find(parentUF[a])));
  const doors: DoorDef[] = [];
  const openings: OpeningDef[] = [];
  const secrets: SecretWall[] = [];
  for (const c of conns) {
    const ra = rooms[c.a], rb = rooms[c.b];
    const ceil = Math.min(ra.ceil || 4.5, rb.ceil || 4.5);
    if (c.secret) {
      const cell = c.cells[0];
      cells[cell] = CELL_SECRET;
      room[cell] = c.a;
      ceilH[cell] = ceil;
      const cx = (cell % W + 0.5) * CELL, cz = (Math.floor(cell / W) + 0.5) * CELL;
      secrets.push({ id: secrets.length, cell, room: c.a, secretRoom: c.b, x: cx, z: cz, axis: c.axis });
      continue;
    }
    if (c.open) {
      parentUF[find(c.b)] = find(c.a);
      for (const cell of c.cells) { cells[cell] = CELL_FLOOR; room[cell] = c.a; ceilH[cell] = Math.min(ceil, 4); }
      openings.push({ cells: c.cells, a: c.a, b: c.b, axis: c.axis });
      continue;
    }
    const id = doors.length;
    let sx = 0, sz = 0;
    for (const cell of c.cells) {
      cells[cell] = CELL_DOOR;
      room[cell] = c.a;
      ceilH[cell] = Math.min(ceil, 4);
      doorAt[cell] = id;
      sx += (cell % W + 0.5) * CELL;
      sz += (Math.floor(cell / W) + 0.5) * CELL;
    }
    const depth = Math.max(ra.depth, rb.depth);
    const cost = Math.min(2750, 750 + (depth - 1) * 250 + (rng.chance(0.4) ? 250 : 0));
    doors.push({ id, cells: c.cells, cost, a: c.a, b: c.b, axis: c.axis, x: sx / c.cells.length, z: sz / c.cells.length, width: c.cells.length * CELL });
  }
  for (const r of rooms) r.zone = find(r.id);
  // rooms in the start zone are unlocked: re-root so start room is its own zone root
  const zoneOfRoom = rooms.map((r) => r.zone);

  const reserved = new Uint8Array(N); // cells to keep clear (door approaches etc.)
  const markApproach = (cell: number) => {
    const cx = cell % W, cy = Math.floor(cell / W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) reserved[idx(x, y)] = 1;
    }
  };
  for (const d of doors) d.cells.forEach(markApproach);
  for (const o of openings) o.cells.forEach(markApproach);
  for (const s of secrets) markApproach(s.cell);

  // stairwell platforms
  for (const r of rooms) {
    if (r.type !== 'stairwell') continue;
    const px = r.x + 2, py = r.y + 2, pw = r.w - 4, ph = r.h - 4;
    const PH = 1.8;
    for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) floorH[idx(x, y)] = PH;
    // stairs: 2 cells wide, 2 cells long, on a random side of the platform
    const side = rng.int(0, 3);
    const stairs: { x: number; y: number; dir: number; h0: number; h1: number }[] = [];
    if (side === 0 || side === 2) {
      const sy = rng.int(py, py + ph - 2);
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 2; j++) {
          const x = side === 0 ? px + pw + 1 - j : px - 2 + j; // outer -> inner
          const dir = side === 0 ? 2 : 0; // ascending toward platform
          stairs.push({ x, y: sy + k, dir, h0: (PH * j) / 2, h1: (PH * (j + 1)) / 2 });
        }
      }
    } else {
      const sx = rng.int(px, px + pw - 2);
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 2; j++) {
          const y = side === 1 ? py + ph + 1 - j : py - 2 + j;
          const dir = side === 1 ? 3 : 1;
          stairs.push({ x: sx + k, y, dir, h0: (PH * j) / 2, h1: (PH * (j + 1)) / 2 });
        }
      }
    }
    for (const s of stairs) {
      const i = idx(s.x, s.y);
      stairDir[i] = s.dir;
      stairH0[i] = s.h0;
      stairH1[i] = s.h1;
      floorH[i] = (s.h0 + s.h1) / 2;
      markApproach(i);
    }
    // keep the platform edge cells near stairs clear too
  }

  const props: PropDef[] = [];
  const map: MapData = {
    seed, seedText, w: W, h: H, cells, room, floorH, ceilH, stairDir, stairH0, stairH1, navBlock, doorAt,
    rooms, doors, openings, props, spawners: [], lights: [], wallbuys: [], perks: [], boxSpots: [],
    pap: null as unknown as FeatureSpot, relic: null, secrets, playerStarts: [], zoneOfRoom, startRoom: 0,
  };

  // hall pillars (solid cells)
  for (const r of rooms) {
    if (r.type !== 'hall') continue;
    const step = 3;
    for (let y = r.y + 2; y < r.y + r.h - 2; y += step) for (let x = r.x + 2; x < r.x + r.w - 2; x += step) {
      const i = idx(x, y);
      if (reserved[i]) continue;
      cells[i] = CELL_SOLID;
      if (!isConnected(map)) { cells[i] = CELL_FLOOR; continue; }
      reserved[i] = 1;
    }
  }

  // helpers
  const cellCenter = (i: number): [number, number] => [(i % W + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL];
  const isPlainFloor = (i: number) => cells[i] === CELL_FLOOR && stairDir[i] < 0 && !navBlock[i] && !reserved[i];
  /** floor cells of room that touch an exterior wall: returns [cell, dirToWall] */
  const wallCells = (r: Room) => {
    const out: [number, number][] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = idx(x, y);
      if (!isPlainFloor(i) || floorH[i] !== 0) continue;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (cells[idx(nx, ny)] === CELL_SOLID && (nx < r.x || ny < r.y || nx >= r.x + r.w || ny >= r.y + r.h)) {
          out.push([i, d]);
        }
      }
    }
    return out;
  };
  const spotFrom = (cell: number, d: number, r: Room, inset = 0.55): FeatureSpot => {
    const [cx, cz] = cellCenter(cell);
    const wx = cx + DIRS[d][0] * (CELL / 2 - inset), wz = cz + DIRS[d][1] * (CELL / 2 - inset);
    // facing into the room = opposite of wall direction
    const fx = -DIRS[d][0], fz = -DIRS[d][1];
    return { x: wx, z: wz, rot: Math.atan2(fx, fz), room: r.id, cell, useX: cx + fx * CELL * 0.85, useZ: cz + fz * CELL * 0.85 };
  };
  /** Blocks a wall-adjacent cell for a machine, keeping the cell in front of it free. */
  const placeFeature = (cell: number, d: number): boolean => {
    const front = cell - DIRS[d][0] - DIRS[d][1] * W;
    if (cells[front] !== CELL_FLOOR || navBlock[front] || stairDir[front] >= 0 || floorH[front] !== floorH[cell]) return false;
    if (!blockCell(cell)) return false;
    reserved[front] = 1;
    return true;
  };
  const blockCell = (i: number): boolean => {
    navBlock[i] = 1;
    if (!isConnected(map)) { navBlock[i] = 0; return false; }
    reserved[i] = 1;
    return true;
  };

  const featureRooms = rooms.filter((r) => r.type !== 'secret' && r.type !== 'corridor');

  // pack-a-punch altar: deepest non-secret room
  {
    const sorted = [...featureRooms].sort((a, b) => b.depth - a.depth || b.w * b.h - a.w * a.h);
    let placed = false;
    for (const r of sorted) {
      if (r.type === 'start') continue;
      for (const [cell, d] of rng.shuffle(wallCells(r))) {
        if (placeFeature(cell, d)) { map.pap = spotFrom(cell, d, r, 0.9); placed = true; break; }
      }
      if (placed) break;
    }
    if (!placed) return fail("pap");
  }

  // perk machines in distinct rooms
  {
    const perkRooms = rng.shuffle(featureRooms.filter((r) => r.type !== 'start'));
    let pi = 0;
    const perkOrder = rng.shuffle([...PERK_IDS]);
    for (let round = 0; round < 3 && pi < perkOrder.length; round++) {
      for (const r of perkRooms) {
        if (pi >= perkOrder.length) break;
        if (round === 0 && map.perks.some((p) => p.room === r.id)) continue;
        const cand = rng.shuffle(wallCells(r));
        for (const [cell, d] of cand) {
          if (placeFeature(cell, d)) { map.perks.push({ ...spotFrom(cell, d, r, 0.6), perk: perkOrder[pi++] }); break; }
        }
      }
    }
    if (pi < perkOrder.length) return fail("perks");
  }

  // mystery box spots (4) in different rooms
  {
    const boxRooms = rng.shuffle(featureRooms.filter((r) => r.type !== 'start'));
    for (const r of boxRooms) {
      if (map.boxSpots.length >= 4) break;
      for (const [cell, d] of rng.shuffle(wallCells(r))) {
        if (placeFeature(cell, d)) { map.boxSpots.push(spotFrom(cell, d, r, 0.55)); break; }
      }
    }
    if (map.boxSpots.length < 2) return fail("box");
  }

  // relic shrine in secret room center
  for (const r of rooms) {
    if (r.type !== 'secret') continue;
    const cell = idx(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2));
    const s = secrets.find((q) => q.secretRoom === r.id)!;
    const [cx, cz] = cellCenter(cell);
    // face toward the entrance (use point is one cell toward it)
    const fx = s.x - cx, fz = s.z - cz;
    const rot = Math.atan2(fx, fz);
    const len = Math.hypot(fx, fz) || 1;
    if (blockCell(cell)) map.relic = { x: cx, z: cz, rot, room: r.id, cell, useX: cx + (fx / len) * CELL, useZ: cz + (fz / len) * CELL };
  }

  // wall buys (do not block cells)
  {
    const used = new Set<number>();
    const start = rooms[0];
    const startWalls = rng.shuffle(wallCells(start));
    const startWeapons = ['deacon', 'wasp'];
    for (const w of startWeapons) {
      const s = startWalls.find(([c]) => !used.has(c));
      if (!s) break;
      used.add(s[0]);
      addWallBuy(w, s[0], s[1], start);
    }
    const rest = rng.shuffle([...WALLBUY_POOL.filter((w) => !startWeapons.includes(w) && !WALLBUY_GUARANTEED.includes(w)), 'ranger', 'breacher']);
    // guaranteed wall weapons go first, so they get a room before the pool runs out of rooms; each one
    // takes the place of a repeated entry, so the pool keeps its length and the layout its random draws
    for (let g = 0; g < WALLBUY_GUARANTEED.length; g++) {
      const dup = rest.findIndex((w, i) => rest.indexOf(w) !== i);
      if (dup >= 0) rest.splice(dup, 1);
    }
    const pool = [...WALLBUY_GUARANTEED, ...rest];
    {
      // expansion wall weapons: a few per map, replacing repeated classics first, then the classics at
      // the end of the shuffled order (which are the first to miss out when rooms run short)
      const side = new Rng((seed ^ 0x5a17b0f3) >>> 0);
      const extra = side.shuffle([...WALLBUY_EXPANSION]).slice(0, WALLBUY_EXPANSION_SLOTS);
      const g0 = WALLBUY_GUARANTEED.length;
      for (const w of extra) {
        let i = pool.findIndex((x, j) => j >= g0 && pool.indexOf(x) !== j);
        if (i < 0) for (let j = pool.length - 1; j >= g0 && i < 0; j--) if (!WALLBUY_EXPANSION.includes(pool[j])) i = j;
        if (i < g0) break;
        pool[i] = w;
      }
      const tail = side.shuffle(pool.slice(g0));
      pool.splice(g0, tail.length, ...tail);
    }
    const rs = rng.shuffle(featureRooms.filter((r) => r.type !== 'start'));
    let k = 0;
    for (const r of rs) {
      if (k >= pool.length) break;
      const s = rng.shuffle(wallCells(r)).find(([c]) => !used.has(c));
      if (!s) continue;
      used.add(s[0]);
      addWallBuy(pool[k++], s[0], s[1], r);
    }
    // a map without a free feature-room wall still sells them, in the start room
    for (const w of WALLBUY_GUARANTEED) {
      if (map.wallbuys.some((b) => b.weapon === w)) continue;
      const s = startWalls.find(([c]) => !used.has(c));
      if (!s) break;
      used.add(s[0]);
      addWallBuy(w, s[0], s[1], start);
    }
    function addWallBuy(weapon: string, cell: number, d: number, r: Room) {
      const [cx, cz] = cellCenter(cell);
      map.wallbuys.push({
        id: map.wallbuys.length, weapon, room: r.id, cell,
        x: cx + DIRS[d][0] * (CELL / 2 - 0.02), y: 1.55, z: cz + DIRS[d][1] * (CELL / 2 - 0.02),
        nx: -DIRS[d][0], nz: -DIRS[d][1],
      });
      reserved[cell] = 1;
    }
  }

  // spawners
  for (const r of rooms) {
    if (r.type === 'secret') continue;
    const count = r.type === 'start' ? 2 : r.type === 'corridor' ? 1 : Math.min(4, 2 + Math.floor((r.w * r.h) / 60));
    const kind: SpawnerDef['kind'] = r.type === 'yard' ? 'hole' : r.type === 'lab' || r.type === 'tunnel' ? 'vent' : 'window';
    const cand = rng.shuffle(wallCells(r));
    const chosen: number[] = [];
    for (const [cell, d] of cand) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => Math.abs((c % W) - (cell % W)) + Math.abs(Math.floor(c / W) - Math.floor(cell / W)) < 3)) continue;
      chosen.push(cell);
      const [cx, cz] = cellCenter(cell);
      const k: SpawnerDef['kind'] = kind === 'window' && rng.chance(0.3) ? 'vent' : kind;
      map.spawners.push({
        id: map.spawners.length, room: r.id, cell, kind: k,
        x: cx + DIRS[d][0] * (CELL / 2), z: cz + DIRS[d][1] * (CELL / 2), nx: -DIRS[d][0], nz: -DIRS[d][1],
      });
      reserved[cell] = 1;
    }
  }

  // props
  for (const r of rooms) placeProps(r);
  function addProp(kind: string, cell: number, opts: { hx: number; hz: number; h: number; solid: boolean; rot?: number; ox?: number; oz?: number; y?: number; breakable?: boolean }) {
    const [cx, cz] = cellCenter(cell);
    props.push({
      id: props.length, kind, x: cx + (opts.ox ?? 0), z: cz + (opts.oz ?? 0), y: opts.y ?? floorH[cell], rot: opts.rot ?? 0,
      hx: opts.hx, hz: opts.hz, h: opts.h, solid: opts.solid, room: room[cell], cell, breakable: !!opts.breakable, variant: rng.int(0, 3),
    });
  }
  function placeProps(r: Room) {
    const interior: number[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = idx(x, y);
      if (isPlainFloor(i)) interior.push(i);
    }
    rng.shuffle(interior);
    const area = r.w * r.h;
    const solidKinds: Record<RoomType, string[]> = {
      start: ['crates', 'barrels', 'table'],
      corridor: [],
      tunnel: [],
      small: ['table', 'lockers', 'crates', 'cabinet'],
      hall: ['barricade', 'crates', 'rubble_big', 'barrels'],
      depot: ['shelf', 'shelf', 'crates', 'pallet_stack', 'barrels'],
      lab: ['labtable', 'tube', 'gurney', 'cabinet', 'labtable'],
      garage: ['car', 'car', 'tires', 'barrels', 'toolbench'],
      yard: ['deadtree', 'deadtree', 'barrier', 'rubble_big', 'burnedcar'],
      stairwell: ['crates', 'barrels'],
      secret: [],
    };
    const kinds = solidKinds[r.type];
    const maxSolid = kinds.length ? Math.floor(area / (r.type === 'depot' ? 7 : 10)) : 0;
    let placed = 0;
    for (const cell of interior) {
      if (placed >= maxSolid) break;
      if (floorH[cell] !== 0 && r.type !== 'stairwell') continue;
      // keep away from walls a little for big props so routes stay open
      const kind = rng.pick(kinds);
      if (!blockCell(cell)) continue;
      placed++;
      const rot = rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + (kind === 'car' || kind === 'burnedcar' || kind === 'deadtree' || kind === 'rubble_big' ? rng.range(-0.2, 0.2) : 0);
      const quarter = Math.abs(Math.sin(rot)) > 0.7;
      const ext: Record<string, [number, number, number]> = {
        crates: [0.75, 0.75, 1.5], barrels: [0.7, 0.7, 1.0], table: [0.9, 0.55, 0.85], lockers: [0.9, 0.35, 2.0],
        cabinet: [0.6, 0.4, 1.6], barricade: [0.95, 0.4, 1.1], rubble_big: [0.95, 0.95, 0.9], shelf: [0.95, 0.45, 2.6],
        pallet_stack: [0.7, 0.7, 1.0], labtable: [0.95, 0.55, 0.95], tube: [0.55, 0.55, 2.4], gurney: [0.95, 0.45, 0.9],
        car: [0.98, 0.85, 1.4], tires: [0.6, 0.6, 1.0], toolbench: [0.95, 0.45, 1.0], deadtree: [0.4, 0.4, 5.5],
        barrier: [0.95, 0.35, 1.0], burnedcar: [0.98, 0.85, 1.3],
      };
      const [ex, ez, eh] = ext[kind] ?? [0.8, 0.8, 1];
      addProp(kind, cell, { hx: quarter ? ez : ex, hz: quarter ? ex : ez, h: eh, solid: true, rot, breakable: kind === 'crates' || kind === 'barricade' || kind === 'pallet_stack' });
    }
    // decorative props (non-blocking)
    const decoKinds: Record<RoomType, string[]> = {
      start: ['debris', 'papers', 'blood'], corridor: ['debris', 'papers', 'puddle', 'blood'], tunnel: ['puddle', 'debris', 'puddle'],
      small: ['papers', 'chair', 'debris'], hall: ['debris', 'puddle', 'blood', 'papers'], depot: ['debris', 'box_small', 'pallet'],
      lab: ['papers', 'chair', 'blood', 'box_small'], garage: ['oil', 'tire', 'debris'], yard: ['deadgrass', 'deadgrass', 'debris', 'puddle', 'deadgrass'],
      stairwell: ['debris', 'papers'], secret: ['papers', 'blood'],
    };
    const deco = decoKinds[r.type];
    const nd = Math.floor(area / 6);
    for (let k = 0; k < nd; k++) {
      const cell = idx(rng.int(r.x, r.x + r.w - 1), rng.int(r.y, r.y + r.h - 1));
      if (cells[cell] !== CELL_FLOOR || navBlock[cell]) continue;
      addProp(rng.pick(deco), cell, { hx: 0.4, hz: 0.4, h: 0.1, solid: false, rot: rng.range(0, Math.PI * 2), ox: rng.range(-0.6, 0.6), oz: rng.range(-0.6, 0.6) });
    }
  }

  // lights
  const LIGHT_COLORS: Record<Theme, number> = {
    concrete: 0xbfd4ea, lab: 0xc8fff2, garage: 0xffb36b, yard: 0x8fa6c9, tunnel: 0xffd9a0, depot: 0xd8e6ff, emergency: 0xff2a1a,
  };
  for (const r of rooms) {
    const color = LIGHT_COLORS[r.theme];
    if (r.type === 'yard') {
      // lamp posts at corners
      const corners = [[r.x, r.y], [r.x + r.w - 1, r.y + r.h - 1], [r.x + r.w - 1, r.y]];
      for (const [x, y] of corners.slice(0, rng.int(2, 3))) {
        const i = idx(x, y);
        if (cells[i] !== CELL_FLOOR || navBlock[i]) continue;
        const [cx, cz] = cellCenter(i);
        addProp('lamppost', i, { hx: 0.15, hz: 0.15, h: 5, solid: false });
        map.lights.push({ x: cx, y: 4.8, z: cz, color: 0xffc27a, intensity: 1, flicker: rng.chance(0.3) ? rng.range(0.3, 1) : 0, room: r.id, kind: 'lamp' });
      }
      continue;
    }
    const spacing = r.type === 'secret' ? 2 : 3;
    const offx = Math.floor((r.w % spacing) / 2) + (spacing > 2 ? 1 : 0);
    const offy = Math.floor((r.h % spacing) / 2) + (spacing > 2 ? 1 : 0);
    for (let y = r.y + Math.min(offy, r.h - 1); y < r.y + r.h; y += spacing) {
      for (let x = r.x + Math.min(offx, r.w - 1); x < r.x + r.w; x += spacing) {
        const i = idx(x, y);
        if (cells[i] === CELL_SOLID) continue;
        const [cx, cz] = cellCenter(i);
        const kind: LightDef['kind'] = r.theme === 'emergency' ? 'emergency' : r.type === 'tunnel' || r.type === 'corridor' ? 'tube' : 'panel';
        const dead = rng.chance(0.12);
        map.lights.push({
          x: cx, y: r.ceil - 0.08, z: cz, color, intensity: dead ? 0 : 1, room: r.id, kind,
          flicker: rng.chance(r.theme === 'emergency' ? 0.4 : 0.2) ? rng.range(0.25, 1) : 0,
        });
      }
    }
  }

  // player starts
  {
    const s = rooms[0];
    const cx = (s.x + s.w / 2) * CELL, cz = (s.y + s.h / 2) * CELL;
    const offs = [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]];
    for (const [ox, oz] of offs) {
      let px = cx + ox, pz = cz + oz;
      const ci = idx(Math.floor(px / CELL), Math.floor(pz / CELL));
      if (cells[ci] !== CELL_FLOOR || navBlock[ci]) {
        // find nearest free floor cell in the start room
        let best = -1, bd = 1e9;
        for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) {
          const i = idx(x, y);
          if (cells[i] !== CELL_FLOOR || navBlock[i]) continue;
          const [qx, qz] = cellCenter(i);
          const dd = (qx - px) ** 2 + (qz - pz) ** 2;
          if (dd < bd) { bd = dd; best = i; }
        }
        [px, pz] = cellCenter(best);
      }
      map.playerStarts.push([px, pz]);
    }
  }

  // scrap-line wall buys (own random stream, free wall cells only)
  {
    const side = new Rng((seed ^ 0x3c0ffee5) >>> 0);
    const early = side.shuffle(SCRAP_IDS.filter((w) => !WEAPONS[w].wallRound || WEAPONS[w].wallRound! <= 1));
    const late = side.shuffle(SCRAP_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) > 1));
    const picks = [...early.slice(0, WALLBUY_SCRAP_EARLY), ...side.shuffle([...early.slice(WALLBUY_SCRAP_EARLY), ...late]).slice(0, WALLBUY_SCRAP_SLOTS - WALLBUY_SCRAP_EARLY)];
    const taken = new Set(map.wallbuys.map((b) => b.room));
    // the early ones go to the start room (or the rooms next to it), the rest to rooms without a wall buy first
    const byDepth = [...rooms].filter((r) => r.type !== 'secret').sort((a, b) => a.depth - b.depth);
    const others = side.shuffle(featureRooms.filter((r) => r.type !== 'start'));
    others.sort((a, b) => (taken.has(a.id) ? 1 : 0) - (taken.has(b.id) ? 1 : 0));
    let oi = 0;
    for (let k = 0; k < picks.length; k++) {
      const order = k < WALLBUY_SCRAP_EARLY ? byDepth : [...others.slice(oi), ...others.slice(0, oi), ...byDepth];
      for (const r of order) {
        const cand = side.shuffle(wallCells(r)).filter(([c]) => !props.some((pr) => pr.cell === c && pr.solid));
        if (!cand.length) continue;
        const [cell, d] = cand[0];
        const [cx, cz] = cellCenter(cell);
        map.wallbuys.push({
          id: map.wallbuys.length, weapon: picks[k], room: r.id, cell,
          x: cx + DIRS[d][0] * (CELL / 2 - 0.02), y: 1.55, z: cz + DIRS[d][1] * (CELL / 2 - 0.02),
          nx: -DIRS[d][0], nz: -DIRS[d][1],
        });
        reserved[cell] = 1;
        if (k >= WALLBUY_SCRAP_EARLY) oi = (others.indexOf(r) + 1) % Math.max(1, others.length);
        break;
      }
    }
  }

  // experimental-line wall buys (own random stream): one per room, rooms without a wall buy and deeper ones first
  {
    const side = new Rng((seed ^ 0x1abc0de5) >>> 0);
    // at least one of the cheaper ones (round 3) so the line opens early in a run
    const cheap = side.shuffle(UNCOMMON_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) <= 3));
    const rest = side.shuffle(UNCOMMON_IDS.filter((w) => !cheap.slice(0, 1).includes(w)));
    const picks = [cheap[0], ...rest].slice(0, WALLBUY_LAB_SLOTS);
    const taken = new Set(map.wallbuys.map((b) => b.room));
    const order = side.shuffle(featureRooms.filter((r) => r.type !== 'start' && r.type !== 'secret' && r.depth >= 1));
    order.sort((a, b) => ((taken.has(a.id) ? 1 : 0) - (taken.has(b.id) ? 1 : 0)) || b.depth - a.depth);
    // the cheap one goes to the shallowest of the chosen rooms
    const fall = [...rooms].filter((r) => r.type !== 'secret' && r.type !== 'start').sort((a, b) => a.depth - b.depth);
    const used = new Set<number>();
    const chosen: typeof rooms = [];
    for (const r of [...order, ...fall]) {
      if (chosen.length >= picks.length) break;
      if (used.has(r.id)) continue;
      chosen.push(r); used.add(r.id);
    }
    chosen.sort((a, b) => a.depth - b.depth);
    for (let k = 0; k < picks.length; k++) {
      for (const r of [chosen[k], ...fall].filter(Boolean)) {
        const cand = side.shuffle(wallCells(r)).filter(([c]) => !reserved[c] && !props.some((pr) => pr.cell === c && pr.solid));
        if (!cand.length) continue;
        const [cell, d] = cand[0];
        const [cx, cz] = cellCenter(cell);
        map.wallbuys.push({
          id: map.wallbuys.length, weapon: picks[k], room: r.id, cell,
          x: cx + DIRS[d][0] * (CELL / 2 - 0.02), y: 1.55, z: cz + DIRS[d][1] * (CELL / 2 - 0.02),
          nx: -DIRS[d][0], nz: -DIRS[d][1],
        });
        reserved[cell] = 1;
        break;
      }
    }
  }

  return map;
}

/** True when every non-solid cell is reachable from the start room (doors/secret walls treated as passable). */
export function isConnected(m: MapData): boolean {
  const reach = floodFrom(m, true);
  for (let i = 0; i < m.cells.length; i++) {
    if (m.cells[i] !== CELL_SOLID && !m.navBlock[i] && !reach[i]) return false;
  }
  return true;
}

/** Height-aware passability between neighbouring cells (shared with navigation). */
export function edgeHeight(m: MapData, cell: number, dx: number, dz: number): number {
  const sd = m.stairDir[cell];
  if (sd < 0) return m.floorH[cell];
  const [ax, az] = [[1, 0], [0, 1], [-1, 0], [0, -1]][sd];
  const dot = ax * dx + az * dz;
  if (dot > 0) return m.stairH1[cell];
  if (dot < 0) return m.stairH0[cell];
  return (m.stairH0[cell] + m.stairH1[cell]) / 2;
}

export function floodFrom(m: MapData, throughDoors: boolean, startCell?: number): Uint8Array {
  const W = m.w, N = m.cells.length;
  const seen = new Uint8Array(N);
  const s0 = startCell ?? (() => {
    if (m.playerStarts.length) {
      const [x, z] = m.playerStarts[0];
      return Math.floor(z / CELL) * W + Math.floor(x / CELL);
    }
    const r = m.rooms[0];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = y * W + x;
      if (m.cells[i] === CELL_FLOOR && !m.navBlock[i]) return i;
    }
    return 0;
  })();
  if (m.cells[s0] === CELL_SOLID || m.navBlock[s0]) return seen;
  const q = [s0];
  seen[s0] = 1;
  while (q.length) {
    const c = q.pop()!;
    const x = c % W, y = (c / W) | 0;
    for (const [dx, dz] of DIRS) {
      const nx = x + dx, ny = y + dz;
      if (nx < 0 || ny < 0 || nx >= W || ny >= m.h) continue;
      const n = ny * W + nx;
      if (seen[n]) continue;
      const t = m.cells[n];
      if (t === CELL_SOLID || m.navBlock[n]) continue;
      if (!throughDoors && (t === CELL_DOOR || t === CELL_SECRET)) continue;
      if (Math.abs(edgeHeight(m, c, dx, dz) - edgeHeight(m, n, -dx, -dz)) > 0.6) continue;
      seen[n] = 1;
      q.push(n);
    }
  }
  return seen;
}

export interface ValidationResult { ok: boolean; errors: string[] }

export function validateMap(m: MapData): ValidationResult {
  const errors: string[] = [];
  const reach = floodFrom(m, true);
  const W = m.w;
  for (let i = 0; i < m.cells.length; i++) {
    if (m.cells[i] !== CELL_SOLID && !m.navBlock[i] && !reach[i]) { errors.push(`unreachable cell ${i % W},${(i / W) | 0}`); break; }
  }
  const usable = (x: number, z: number, what: string) => {
    const c = Math.floor(z / CELL) * W + Math.floor(x / CELL);
    if (c < 0 || c >= m.cells.length || !reach[c]) errors.push(`${what} use point not reachable`);
  };
  for (const p of m.perks) usable(p.useX, p.useZ, 'perk ' + p.perk);
  for (const b of m.boxSpots) usable(b.useX, b.useZ, 'box');
  if (!m.pap) errors.push('missing pap'); else usable(m.pap.useX, m.pap.useZ, 'pap');
  if (m.relic) usable(m.relic.useX, m.relic.useZ, 'relic');
  for (const w of m.wallbuys) if (!reach[w.cell]) errors.push('wallbuy unreachable');
  for (const s of m.spawners) if (!reach[s.cell]) errors.push('spawner unreachable');
  for (const [x, z] of m.playerStarts) usable(x, z, 'player start');
  if (m.perks.length < PERK_IDS.length) errors.push('missing perks');
  if (m.spawners.filter((s) => m.zoneOfRoom[s.room] === m.zoneOfRoom[m.startRoom]).length < 2) errors.push('start zone needs spawners');
  // start zone must have a purchasable exit
  if (!m.doors.some((d) => m.zoneOfRoom[d.a] === m.zoneOfRoom[0] || m.zoneOfRoom[d.b] === m.zoneOfRoom[0])) errors.push('start zone has no door');
  return { ok: errors.length === 0, errors };
}
