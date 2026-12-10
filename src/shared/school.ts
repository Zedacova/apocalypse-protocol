import { CELL } from './constants';
import { PERK_IDS } from './perks';
import { Rng, hashSeed } from './rng';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS } from './weapons';
import {
  CELL_DOOR, CELL_ENTRY, CELL_FLOOR, CELL_SOLID, ENTRY_H, WALLBUY_COMMON, WALLBUY_INITIAL_DOORS, WALLBUY_LAB_SLOTS, WALLBUY_SCRAP_EARLY,
  WALLBUY_SCRAP_SLOTS, WALLBUY_START, WALLBUY_UNCOMMON_EXTRA, connectedWithout, doorDepth, validateMap,
  type DoorDef, type EntryDef, type FeatureSpot, type LightDef, type MapData, type OpeningDef, type PropDef, type Room, type RoomType, type SpawnerDef, type Theme,
} from './mapgen';

/**
 * MAPA 2 — ESCOLA.
 *
 * A school campus laid out after an aerial photo of a real one, at 2 m per cell on the same 128 x 128 grid as the Rooms
 * map: red-brick flat-roofed blocks joined to each other round an inner courtyard, basketball courts to the north-west,
 * the football field and its running track along the north, more courts to the north-east, the playground to the
 * south-west, the car park to the south-east, and the streets along the west and the south.
 *
 * Everything in it is played: the players start in the reception of the central block and buy their way into the
 * other blocks and out onto the campus (doors, glass doors, fence gates), zone by zone, with the same door system as the
 * Rooms map. The zombies never appear inside: they come in from the edges of the campus, walk to a window, tear its
 * boards off and climb in (the windows are the boarded entries of this map: see EntryDef.out / sill), or hunt the
 * players across the campus when they are outside.
 *
 * The layout is fixed (the campus is always the same school); the seed only varies the furniture, the decay, the
 * lights that still work, the parked cars and the wall weapons, like any other map.
 */

/** Floor surfaces of the campus, per cell (SchoolLayout.ground): the renderer's materials, the footsteps, the preview. */
export const GROUND = {
  NONE: 0, GRASS: 1, ASPHALT: 2, PAVING: 3, COURT: 4, TRACK: 5, TURF: 6, RUBBER: 7, SAND: 8,
  GYM: 9, TILE: 10, VINYL: 11, TERRAZZO: 12, CARPET: 13, CONCRETE: 14, WOOD: 15,
} as const;

/** What stands on a solid cell of the campus that is not a building (SchoolLayout.fence). */
export const FENCE = { NONE: 0, CHAIN: 1, HEDGE: 2, WALL: 3, EDGE: 4 } as const;

export interface SchoolBuilding { id: number; key: string; name: string; x: number; y: number; w: number; h: number; roof: number; solar: boolean }
/** Painted markings on the ground (world metres): courts, the track and pitch, parking stalls, crossings, the road. */
export interface SchoolMark { kind: 'basketball' | 'tennis' | 'field' | 'stalls' | 'crosswalk' | 'road' | 'hopscotch'; x: number; z: number; w: number; h: number; rot: number }
/** Suburban houses beyond the campus edge (outside the grid: seen, never reached). */
export interface SchoolHouse { x: number; z: number; w: number; d: number; h: number; rot: number; tint: number }
export type SchoolDoorKind = 'glass' | 'wood' | 'gate';

export interface SchoolLayout {
  ground: Uint8Array;
  fence: Uint8Array;
  /** roof height (m) of the building a solid cell belongs to (0: not a building) */
  roof: Float32Array;
  /** building id per cell (-1: none) */
  building: Int16Array;
  buildings: SchoolBuilding[];
  marks: SchoolMark[];
  doorKind: SchoolDoorKind[];
  houses: SchoolHouse[];
}

export const SCHOOL_SIZE = 128;
/** Window geometry (m): sill height over the floor and the top of the opening (= ENTRY_H, the passage height). */
export const WINDOW_SILL = 0.85;

type Rect = [number, number, number, number];

interface RoomPlan {
  key: string; type: RoomType; kind: string; name: string; theme: Theme; ceil: number; ground: number;
  rects: Rect[];
  /** windows wanted on its outer walls */
  windows: number;
}

/** The blocks: footprint (outer walls included), roof height. */
const BUILDINGS: { key: string; name: string; r: Rect; roof: number; solar?: boolean }[] = [
  { key: 'D', name: 'Bloco Central', r: [54, 48, 84, 74], roof: 6.4 },
  { key: 'A', name: 'Bloco Oeste', r: [14, 46, 36, 74], roof: 5.0 },
  { key: 'G', name: 'Ginásio', r: [24, 29, 46, 46], roof: 9.6 },
  { key: 'B', name: 'Refeitório', r: [46, 28, 66, 44], roof: 6.0 },
  { key: 'C1', name: 'Bloco dos Laboratórios', r: [66, 28, 86, 44], roof: 5.0 },
  { key: 'C2', name: 'Bloco Leste', r: [89, 47, 122, 66], roof: 5.4, solar: true },
  { key: 'E', name: 'Bloco Sul', r: [52, 80, 88, 102], roof: 5.6 },
];

const G = GROUND;
const IN = (key: string, kind: string, name: string, r: Rect, windows: number, ceil = 3.8, ground: number = G.VINYL, type: RoomType = 'small'): RoomPlan =>
  ({ key, type, kind, name, theme: 'school', ceil, ground, rects: [r], windows });
const OUT = (key: string, kind: string, name: string, ground: number, ...rects: Rect[]): RoomPlan =>
  ({ key, type: 'yard', kind, name, theme: 'campus', ceil: 0, ground, rects, windows: 0 });

/** Every room, inside and out. The first one is the start: the reception of the central block. */
const ROOMS: RoomPlan[] = [
  // ---- Bloco Central (D): reception, office, head's office, the central corridor and its rooms
  { ...IN('lobby', 'lobby', 'Recepção', [63, 64, 75, 73], 2, 5.4, G.TERRAZZO), type: 'start' },
  IN('secretaria', 'office', 'Secretaria', [55, 64, 61, 73], 2, 3.6, G.CARPET),
  IN('diretoria', 'office', 'Diretoria', [77, 64, 83, 73], 2, 3.6, G.CARPET),
  IN('corD', 'hall', 'Corredor Central', [55, 60, 83, 62], 2, 3.6, G.TILE, 'corridor'),
  IN('s101', 'classroom', 'Sala 101', [55, 49, 63, 58], 2),
  IN('s102', 'classroom', 'Sala 102', [65, 49, 73, 58], 2),
  IN('info', 'computer', 'Laboratório de Informática', [75, 49, 83, 58], 2),
  // ---- Bloco Oeste (A)
  IN('corA', 'hall', 'Corredor Oeste', [24, 47, 26, 73], 1, 3.6, G.TILE, 'corridor'),
  IN('s201', 'classroom', 'Sala 201', [15, 47, 22, 54], 2),
  IN('s202', 'classroom', 'Sala 202', [15, 56, 22, 63], 2),
  IN('wcA', 'restroom', 'Banheiros do Bloco Oeste', [15, 65, 22, 73], 1, 3.4, G.TILE),
  IN('s203', 'classroom', 'Sala 203', [28, 47, 35, 54], 1),
  IN('s204', 'classroom', 'Sala 204', [28, 56, 35, 63], 2),
  IN('prof', 'office', 'Sala dos Professores', [28, 65, 35, 73], 2, 3.6, G.CARPET),
  // ---- Ginásio (G)
  IN('gym', 'gym', 'Ginásio', [25, 30, 45, 40], 3, 8.5, G.GYM, 'hall'),
  IN('vestM', 'lockers', 'Vestiário Masculino', [25, 42, 34, 45], 1, 3.4, G.TILE),
  IN('vestF', 'lockers', 'Vestiário Feminino', [36, 42, 45, 45], 0, 3.4, G.TILE),
  // ---- Refeitório (B)
  IN('cozinha', 'kitchen', 'Cozinha', [47, 29, 57, 33], 0, 3.6, G.TILE),
  IN('despensa', 'storage', 'Despensa', [59, 29, 65, 33], 0, 3.6, G.CONCRETE),
  IN('refeitorio', 'cafeteria', 'Refeitório', [47, 35, 65, 43], 3, 5.0, G.TILE, 'hall'),
  // ---- Bloco dos Laboratórios (C1)
  IN('labCien', 'lab', 'Laboratório de Ciências', [67, 29, 75, 36], 0),
  IN('labRob', 'lab', 'Laboratório de Robótica', [77, 29, 85, 36], 0),
  IN('musica', 'music', 'Sala de Música', [67, 38, 75, 43], 1, 3.8, G.WOOD),
  IN('almox', 'storage', 'Almoxarifado', [77, 38, 85, 43], 1, 3.6, G.CONCRETE),
  // ---- Bloco Leste (C2, solar panels on the roof)
  IN('biblio', 'library', 'Biblioteca', [90, 48, 104, 54], 3, 4.4, G.CARPET, 'hall'),
  IN('s301', 'classroom', 'Sala 301', [106, 48, 113, 54], 1),
  IN('s302', 'classroom', 'Sala 302', [115, 48, 121, 54], 2),
  IN('corC', 'hall', 'Corredor Leste', [90, 56, 121, 58], 2, 3.6, G.TILE, 'corridor'),
  IN('wcC', 'restroom', 'Banheiros do Bloco Leste', [90, 60, 96, 65], 1, 3.4, G.TILE),
  IN('manut', 'storage', 'Manutenção', [98, 60, 105, 65], 1, 3.6, G.CONCRETE),
  IN('s303', 'classroom', 'Sala 303', [107, 60, 121, 65], 2),
  // ---- Bloco Sul (E)
  IN('s401', 'classroom', 'Sala 401', [53, 81, 61, 88], 2),
  IN('s402', 'classroom', 'Sala 402', [63, 81, 71, 88], 1),
  IN('audit', 'auditorium', 'Auditório', [73, 81, 87, 88], 2, 4.8, G.WOOD, 'hall'),
  IN('corE', 'hall', 'Corredor Sul', [53, 90, 87, 92], 2, 3.6, G.TILE, 'corridor'),
  IN('s403', 'classroom', 'Sala 403', [53, 94, 61, 101], 2),
  IN('wcE', 'restroom', 'Banheiros do Bloco Sul', [63, 94, 68, 101], 1, 3.4, G.TILE),
  IN('enferm', 'infirmary', 'Enfermaria', [70, 94, 75, 101], 1, 3.6, G.TILE),
  IN('s404', 'classroom', 'Sala 404', [77, 94, 87, 101], 2),
  // ---- the campus
  OUT('praca', 'plaza', 'Praça Central', G.PAVING, [55, 45, 86, 47], [85, 48, 88, 74], [54, 75, 88, 79]),
  OUT('patio', 'courtyard', 'Pátio Interno', G.PAVING, [37, 47, 53, 74], [47, 45, 53, 46]),
  OUT('oeste', 'lateral', 'Lateral Oeste', G.GRASS, [10, 27, 23, 45], [24, 27, 45, 28], [10, 46, 13, 74]),
  OUT('play', 'playground', 'Playground', G.GRASS, [10, 76, 51, 104], [14, 75, 36, 75]),
  OUT('jardim', 'lawn', 'Jardim da Entrada', G.GRASS, [10, 106, 88, 117], [53, 103, 88, 105]),
  OUT('estac', 'parking', 'Estacionamento', G.ASPHALT, [90, 68, 126, 117], [90, 67, 122, 67]),
  OUT('qleste', 'courts', 'Quadras Leste', G.ASPHALT, [88, 28, 126, 46], [123, 47, 126, 66]),
  OUT('campo', 'field', 'Campo e Pista', G.TURF, [53, 1, 126, 26]),
  OUT('qnorte', 'courts', 'Quadras Norte', G.ASPHALT, [10, 1, 51, 25]),
  OUT('rua', 'street', 'Rua da Escola', G.ASPHALT, [1, 1, 8, 126], [9, 119, 126, 126]),
];

/** Openings: rooms of one block that are open to each other (same zone). */
const OPENINGS: [string, string, Rect][] = [
  ['lobby', 'secretaria', [62, 67, 62, 69]],
  ['corD', 's101', [58, 59, 59, 59]], ['corD', 's102', [68, 59, 69, 59]], ['corD', 'info', [78, 59, 79, 59]],
  ['corA', 's201', [23, 50, 23, 51]], ['corA', 's202', [23, 59, 23, 60]], ['corA', 'wcA', [23, 69, 23, 69]],
  ['corA', 's203', [27, 50, 27, 51]], ['corA', 's204', [27, 59, 27, 60]], ['corA', 'prof', [27, 69, 27, 70]],
  ['gym', 'vestM', [29, 41, 30, 41]], ['gym', 'vestF', [40, 41, 41, 41]],
  ['refeitorio', 'cozinha', [51, 34, 52, 34]], ['cozinha', 'despensa', [58, 31, 58, 31]],
  ['labCien', 'labRob', [76, 32, 76, 33]], ['labCien', 'musica', [70, 37, 71, 37]], ['labRob', 'almox', [80, 37, 81, 37]], ['musica', 'almox', [76, 40, 76, 40]],
  ['corC', 'biblio', [96, 55, 97, 55]], ['corC', 's301', [109, 55, 110, 55]], ['corC', 's302', [117, 55, 118, 55]],
  ['corC', 'wcC', [93, 59, 93, 59]], ['corC', 'manut', [101, 59, 102, 59]], ['corC', 's303', [113, 59, 114, 59]],
  ['corE', 's401', [57, 89, 58, 89]], ['corE', 's402', [67, 89, 68, 89]], ['corE', 'audit', [79, 89, 81, 89]],
  ['corE', 's403', [57, 93, 58, 93]], ['corE', 'wcE', [65, 93, 65, 93]], ['corE', 'enferm', [72, 93, 73, 93]], ['corE', 's404', [81, 93, 82, 93]],
];

/** Doors bought with points: [room a, room b, cells, price, look]. */
const DOORS: [string, string, Rect, number, SchoolDoorKind][] = [
  // out of the reception (the first three ways on)
  ['lobby', 'corD', [68, 63, 70, 63], 750, 'wood'],
  ['lobby', 'diretoria', [76, 68, 76, 69], 750, 'wood'],
  ['lobby', 'praca', [68, 74, 70, 74], 1000, 'glass'],
  // the central corridor's two ends
  ['corD', 'patio', [54, 60, 54, 60], 1000, 'glass'],
  ['corD', 'praca', [84, 60, 84, 60], 1000, 'glass'],
  // from the square round the central block into the other blocks
  ['praca', 'refeitorio', [60, 44, 61, 44], 1250, 'glass'],
  ['praca', 'musica', [72, 44, 73, 44], 1000, 'glass'],
  ['praca', 'corC', [89, 57, 89, 57], 1250, 'glass'],
  ['praca', 'audit', [79, 80, 80, 80], 1000, 'glass'],
  ['patio', 'refeitorio', [49, 44, 50, 44], 1250, 'glass'],
  ['patio', 's204', [36, 59, 36, 60], 1250, 'glass'],
  // inside, block to block
  ['refeitorio', 'gym', [46, 36, 46, 37], 1500, 'wood'],
  ['refeitorio', 'musica', [66, 38, 66, 39], 1000, 'wood'],
  ['vestM', 'corA', [25, 46, 25, 46], 1250, 'wood'],
  // out of the blocks onto the campus
  ['corA', 'play', [24, 74, 24, 74], 1000, 'glass'],
  ['s201', 'oeste', [14, 50, 14, 51], 1000, 'glass'],
  ['gym', 'oeste', [24, 35, 24, 36], 1250, 'glass'],
  ['gym', 'oeste', [34, 29, 35, 29], 1250, 'glass'],
  ['manut', 'estac', [101, 66, 101, 66], 1000, 'wood'],
  ['s301', 'qleste', [110, 47, 110, 47], 1000, 'glass'],
  ['corC', 'qleste', [122, 56, 122, 56], 1000, 'glass'],
  ['corE', 'play', [52, 90, 52, 90], 1000, 'glass'],
  ['s403', 'jardim', [56, 102, 57, 102], 1000, 'glass'],
  // gates in the fences between the parts of the campus
  ['patio', 'praca', [54, 46, 54, 46], 750, 'gate'],
  ['praca', 'qleste', [87, 45, 87, 46], 1000, 'gate'],
  ['praca', 'estac', [89, 77, 89, 78], 1000, 'gate'],
  ['patio', 'play', [44, 75, 45, 75], 1000, 'gate'],
  ['oeste', 'play', [11, 75, 12, 75], 1000, 'gate'],
  ['play', 'jardim', [30, 105, 31, 105], 1000, 'gate'],
  ['jardim', 'estac', [89, 110, 89, 111], 1000, 'gate'],
  ['qleste', 'estac', [124, 67, 125, 67], 1000, 'gate'],
  ['qleste', 'campo', [104, 27, 105, 27], 1500, 'gate'],
  ['qnorte', 'campo', [52, 12, 52, 13], 1500, 'gate'],
  ['qnorte', 'oeste', [16, 26, 17, 26], 1250, 'gate'],
  ['qnorte', 'rua', [9, 12, 9, 13], 1250, 'gate'],
  ['play', 'rua', [9, 90, 9, 91], 1250, 'gate'],
  ['jardim', 'rua', [60, 118, 62, 118], 1000, 'gate'],
  ['estac', 'rua', [106, 118, 108, 118], 1250, 'gate'],
];

/** Fence lines by kind (anything solid outside the blocks that is not listed is a hedge; the map edge is EDGE). */
const FENCES: [number, Rect][] = [
  [FENCE.WALL, [9, 1, 9, 118]], [FENCE.WALL, [9, 118, 126, 118]],
  [FENCE.CHAIN, [52, 1, 52, 27]], [FENCE.CHAIN, [10, 26, 51, 26]], [FENCE.CHAIN, [52, 27, 126, 27]], [FENCE.CHAIN, [87, 27, 87, 44]],
  [FENCE.CHAIN, [123, 67, 126, 67]], [FENCE.WALL, [89, 67, 89, 117]],
];

export function generateSchool(seedText: string): MapData {
  const m = buildSchool(seedText);
  const v = validateMap(m);
  if (!v.ok) throw new Error('school map invalid: ' + v.errors.join('; '));
  return m;
}

function buildSchool(seedText: string): MapData {
  const W = SCHOOL_SIZE, H = SCHOOL_SIZE, N = W * H;
  const seed = hashSeed(seedText + ':escola');
  const rng = new Rng(seed);
  const idx = (x: number, y: number) => y * W + x;
  const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const cells = new Uint8Array(N); // all solid
  const room = new Int16Array(N).fill(-1);
  const floorH = new Float32Array(N);
  const ceilH = new Float32Array(N);
  const stairDir = new Int8Array(N).fill(-1);
  const stairH0 = new Float32Array(N), stairH1 = new Float32Array(N);
  const navBlock = new Uint8Array(N);
  const doorAt = new Int16Array(N).fill(-1);
  const ground = new Uint8Array(N);
  const fence = new Uint8Array(N);
  const roof = new Float32Array(N);
  const building = new Int16Array(N).fill(-1);
  const reserved = new Uint8Array(N);
  const each = (r: Rect, f: (x: number, y: number, i: number) => void) => {
    for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) f(x, y, idx(x, y));
  };

  // ---- blocks
  const buildings: SchoolBuilding[] = BUILDINGS.map((b, id) => {
    each(b.r, (_x, _y, i) => { roof[i] = Math.max(roof[i], b.roof); building[i] = id; });
    return { id, key: b.key, name: b.name, x: b.r[0], y: b.r[1], w: b.r[2] - b.r[0] + 1, h: b.r[3] - b.r[1] + 1, roof: b.roof, solar: !!b.solar };
  });

  // ---- rooms
  const rooms: Room[] = [];
  const keyOf = new Map<string, number>();
  for (const p of ROOMS) {
    const id = rooms.length;
    keyOf.set(p.key, id);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of p.rects) {
      x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]);
      each(r, (_x, _y, i) => {
        if (cells[i] !== CELL_SOLID) throw new Error(`school: ${p.key} overlaps another room`);
        if ((p.ceil === 0) !== (building[i] < 0)) throw new Error(`school: ${p.key} crosses a block's walls`);
        cells[i] = CELL_FLOOR; room[i] = id; ceilH[i] = p.ceil; ground[i] = p.ground;
      });
    }
    rooms.push({ id, type: p.type, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, ceil: p.ceil, depth: 0, parent: -1, zone: id, theme: p.theme, name: p.name, kind: p.kind });
  }
  const R = (k: string) => {
    const id = keyOf.get(k);
    if (id === undefined) throw new Error('school: no room ' + k);
    return rooms[id];
  };
  const outdoors = (i: number) => cells[i] !== CELL_SOLID && room[i] >= 0 && rooms[room[i]].ceil === 0;
  // separate rooms never touch: there is always a wall, a fence, an opening or a door between them
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = idx(x, y);
    if (room[i] < 0) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const n = idx(x + dx, y + dy);
      if (room[n] >= 0 && room[n] !== room[i]) throw new Error(`school: ${rooms[room[i]].name} touches ${rooms[room[n]].name}`);
    }
  }

  // ---- openings (zones) and doors
  const parent = rooms.map((r) => r.id);
  const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a])));
  const openings: OpeningDef[] = [];
  const axisOf = (r: Rect, a: Room): 'x' | 'z' => {
    // the passage runs across the wall: along x when the wall is a column of cells
    const cx = r[0], cy = r[1];
    const inA = (x: number, y: number) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h;
    return inA(cx - 1, cy) || inA(cx + 1, cy) ? 'x' : 'z';
  };
  for (const [ka, kb, r] of OPENINGS) {
    const a = R(ka), b = R(kb);
    const cs: number[] = [];
    each(r, (_x, _y, i) => {
      cells[i] = CELL_FLOOR; room[i] = a.id; ceilH[i] = Math.min(3.0, a.ceil, b.ceil); ground[i] = ROOMS[a.id].ground;
      cs.push(i);
    });
    parent[find(b.id)] = find(a.id);
    openings.push({ cells: cs, a: a.id, b: b.id, axis: axisOf(r, a) });
  }
  const doors: DoorDef[] = [];
  const doorKind: SchoolDoorKind[] = [];
  for (const [ka, kb, r, cost, kind] of DOORS) {
    const a = R(ka), b = R(kb);
    const id = doors.length;
    const cs: number[] = [];
    let sx = 0, sz = 0;
    each(r, (x, y, i) => {
      if (cells[i] !== CELL_SOLID) throw new Error(`school: door ${ka}-${kb} on open floor`);
      cells[i] = CELL_DOOR; room[i] = a.id; doorAt[i] = id;
      ceilH[i] = kind === 'gate' ? 0 : 3.0;
      ground[i] = kind === 'gate' ? G.PAVING : ROOMS[a.id].ground;
      sx += (x + 0.5) * CELL; sz += (y + 0.5) * CELL;
      cs.push(i);
    });
    const axis = axisOf(r, a);
    doors.push({ id, cells: cs, cost, a: a.id, b: b.id, axis, x: sx / cs.length, z: sz / cs.length, width: cs.length * CELL });
    doorKind.push(kind);
    // a door must join its two rooms
    for (const i of cs) {
      const x = i % W, y = (i / W) | 0;
      const [s0, s1] = axis === 'x' ? [idx(x - 1, y), idx(x + 1, y)] : [idx(x, y - 1), idx(x, y + 1)];
      const rs = [room[s0], room[s1]].sort((p, q) => p - q);
      if (rs[0] !== Math.min(a.id, b.id) || rs[1] !== Math.max(a.id, b.id)) throw new Error(`school: door ${ka}-${kb} does not join them`);
    }
  }
  for (const r of rooms) r.zone = find(r.id);
  const zoneOfRoom = rooms.map((r) => r.zone);

  // ---- what stands on the solid cells outside the blocks: fences, hedges, the walls along the streets, the map edge
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (building[i] >= 0 || (cells[i] !== CELL_SOLID && cells[i] !== CELL_DOOR)) continue;
    fence[i] = x === 0 || y === 0 || x === W - 1 || y === H - 1 ? FENCE.EDGE : FENCE.HEDGE;
  }
  for (const [k, r] of FENCES) each(r, (_x, _y, i) => { if (fence[i]) fence[i] = k; });

  // ---- campus floors: paths, sidewalks, the rubber of the playground, planted beds
  const paint = (r: Rect, g: number, only?: number) => each(r, (_x, _y, i) => { if (outdoors(i) && (only === undefined || ground[i] === only)) ground[i] = g; });
  paint([7, 1, 8, 126], G.PAVING); paint([1, 119, 126, 120], G.PAVING); // sidewalks along the campus
  paint([39, 49, 51, 72], G.CONCRETE); // the courtyard's slab
  paint([44, 75, 45, 75], G.PAVING);
  paint([13, 79, 40, 101], G.RUBBER); paint([42, 92, 50, 102], G.SAND);
  paint([58, 103, 64, 117], G.PAVING); paint([10, 110, 88, 111], G.PAVING); // the entrance walk
  paint([44, 1, 51, 25], G.GRASS); paint([10, 1, 11, 25], G.GRASS);
  paint([123, 47, 126, 66], G.GRASS); paint([88, 45, 126, 46], G.PAVING);
  paint([10, 27, 13, 74], G.GRASS); paint([14, 27, 23, 45], G.GRASS);

  // ---- the map object (features and furniture go through it: connectivity checks)
  const props: PropDef[] = [];
  const entries: EntryDef[] = [];
  const spawners: SpawnerDef[] = [];
  const lights: LightDef[] = [];
  const marks: SchoolMark[] = [];
  const houses: SchoolHouse[] = [];
  const map: MapData = {
    seed, seedText, w: W, h: H, cells, room, floorH, ceilH, stairDir, stairH0, stairH1, navBlock, doorAt,
    rooms, doors, openings, props, spawners, entries, lights, wallbuys: [], perks: [], boxSpots: [],
    pap: null as unknown as FeatureSpot, relic: null, secrets: [], playerStarts: [], zoneOfRoom, startRoom: 0,
    school: { ground, fence, roof, building, buildings, marks, doorKind, houses },
  };
  const cellCenter = (i: number): [number, number] => [(i % W + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL];
  const markAround = (i: number, r = 1) => {
    const cx = i % W, cy = (i / W) | 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) reserved[idx(x, y)] = 1;
    }
  };
  for (const d of doors) d.cells.forEach((c) => markAround(c, d.axis === 'x' || d.axis === 'z' ? 1 : 1));
  for (const o of openings) o.cells.forEach((c) => markAround(c));
  const isPlain = (i: number) => cells[i] === CELL_FLOOR && !navBlock[i] && !reserved[i];
  /** Blocks a cell for furniture or a machine, as long as everything stays reachable. */
  const blockCell = (i: number): boolean => {
    if (!isPlain(i)) return false;
    navBlock[i] = 1;
    if (!connectedWithout(map, i)) { navBlock[i] = 0; return false; }
    reserved[i] = 1;
    return true;
  };
  /** Floor cells of a room along its walls (wall = a block's solid cell): [cell, direction to the wall]. */
  const wallCells = (r: Room, needPlain = true): [number, number][] => {
    const out: [number, number][] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const i = idx(x, y);
      if (room[i] !== r.id || cells[i] !== CELL_FLOOR || (needPlain && !isPlain(i))) continue;
      for (let d = 0; d < 4; d++) {
        const n = idx(x + DIRS[d][0], y + DIRS[d][1]);
        if (cells[n] === CELL_SOLID && building[n] >= 0) out.push([i, d]);
      }
    }
    return out;
  };

  // ---- windows: the zombies' way in. A boarded window in an outer wall, with campus floor right outside it.
  const windowOk = (i: number, d: number): number => {
    const x = i % W, y = (i / W) | 0;
    const [dx, dy] = DIRS[d];
    const w = idx(x + dx, y + dy), o = idx(x + 2 * dx, y + 2 * dy);
    if (cells[w] !== CELL_SOLID || building[w] < 0 || !outdoors(o) || cells[o] !== CELL_FLOOR || navBlock[o]) return -1;
    // inside a straight stretch of wall, not at a corner, with walking room outside
    const lx = dy !== 0 ? 1 : 0, ly = dx !== 0 ? 1 : 0;
    for (const s of [-1, 1]) {
      const side = idx(x + dx + lx * s, y + dy + ly * s);
      if (cells[side] !== CELL_SOLID || building[side] < 0) return -1;
      // the room's own floor either side, or the room's own corner (a window in the corner of a corridor's end)
      const inner = idx(x + lx * s, y + ly * s);
      if (room[inner] !== room[i] && !(cells[inner] === CELL_SOLID && building[inner] >= 0)) return -1;
    }
    if (reserved[o]) return -1;
    return o;
  };
  const addWindow = (r: Room, i: number, d: number, o: number) => {
    const [dx, dy] = DIRS[d];
    const pocket = i + dx + dy * W;
    cells[pocket] = CELL_ENTRY; room[pocket] = r.id; navBlock[pocket] = 1; ceilH[pocket] = ENTRY_H;
    const [cx, cz] = cellCenter(i);
    entries.push({ id: entries.length, room: r.id, cell: i, pocket, x: cx + dx * CELL / 2, z: cz + dy * CELL / 2, nx: -dx, nz: -dy, out: o, sill: WINDOW_SILL });
    markAround(i); markAround(o);
    reserved[i] = 1;
  };
  ROOMS.forEach((p, id) => {
    if (!p.windows) return;
    const r = rooms[id];
    const cand = rng.shuffle(wallCells(r)).map(([i, d]) => [i, d, windowOk(i, d)] as const).filter((c) => c[2] >= 0);
    const chosen: number[] = [];
    const perSide = [0, 0, 0, 0];
    while (chosen.length < p.windows) {
      let best: (typeof cand)[number] | null = null, bestScore = -Infinity;
      for (const c of cand) {
        if (reserved[c[0]] || windowOk(c[0], c[1]) < 0) continue;
        let near = Infinity;
        for (const q of chosen) near = Math.min(near, Math.abs((q % W) - (c[0] % W)) + Math.abs(((q / W) | 0) - ((c[0] / W) | 0)));
        if (near < 4) continue;
        const score = -perSide[c[1]] * 10 + Math.min(near, 12);
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (!best) break;
      chosen.push(best[0]);
      perSide[best[1]]++;
      addWindow(r, best[0], best[1], best[2]);
    }
  });

  // ---- machines: Pack-a-Punch, perks, mystery box spots
  const spotFrom = (cell: number, d: number, r: Room, inset: number): FeatureSpot => {
    const [cx, cz] = cellCenter(cell);
    const fx = -DIRS[d][0], fz = -DIRS[d][1];
    return { x: cx + DIRS[d][0] * (CELL / 2 - inset), z: cz + DIRS[d][1] * (CELL / 2 - inset), rot: Math.atan2(fx, fz), room: r.id, cell, useX: cx + fx * CELL * 0.85, useZ: cz + fz * CELL * 0.85 };
  };
  const placeFeature = (cell: number, d: number): boolean => {
    const front = cell - DIRS[d][0] - DIRS[d][1] * W;
    if (cells[front] !== CELL_FLOOR || navBlock[front] || room[front] !== room[cell]) return false;
    if (!blockCell(cell)) return false;
    reserved[front] = 1;
    return true;
  };
  const featureIn = (k: string, inset: number): FeatureSpot => {
    const r = R(k);
    for (const [cell, d] of rng.shuffle(wallCells(r))) if (placeFeature(cell, d)) return spotFrom(cell, d, r, inset);
    throw new Error('school: no wall for a machine in ' + r.name);
  };
  map.pap = featureIn('gym', 0.9);
  {
    const perkRooms = ['corD', 'refeitorio', 'audit', 'biblio', 'corA', 'labRob'];
    const order = rng.shuffle([...PERK_IDS]);
    order.forEach((perk, k) => map.perks.push({ ...featureIn(perkRooms[k % perkRooms.length], 0.6), perk }));
  }
  for (const k of ['s102', 'patio', 'gym', 'corE', 'estac']) map.boxSpots.push(featureIn(k, 0.55));

  // ---- wall weapons by progression (as on the Rooms map): commons at the start and one door away, uncommons deeper
  const hangWallBuy = (weapon: string, cell: number, d: number, r: Room) => {
    const [cx, cz] = cellCenter(cell);
    map.wallbuys.push({
      id: map.wallbuys.length, weapon, room: r.id, cell,
      x: cx + DIRS[d][0] * (CELL / 2 - 0.02), y: 1.55, z: cz + DIRS[d][1] * (CELL / 2 - 0.02), nx: -DIRS[d][0], nz: -DIRS[d][1],
    });
    reserved[cell] = 1;
  };
  {
    const side = new Rng((seed ^ 0x2b0a5e11) >>> 0);
    const depth = doorDepth(map);
    const held = (r: Room) => map.wallbuys.filter((b) => b.room === r.id).length;
    const hangIn = (w: string, r: Room): boolean => {
      const s = side.shuffle(wallCells(r)).find(([c]) => isPlain(c));
      if (!s) return false;
      hangWallBuy(w, s[0], s[1], r);
      return true;
    };
    const indoor = rooms.filter((r) => r.ceil > 0);
    const order = (rs: Room[]) => side.shuffle([...rs]).sort((a, b) => (a.type === 'corridor' ? 1 : 0) - (b.type === 'corridor' ? 1 : 0) || held(a) - held(b));
    const startRooms = indoor.filter((r) => depth[r.id] === 0);
    const scrapEarly = side.shuffle(SCRAP_IDS.filter((w) => !WEAPONS[w].wallRound || WEAPONS[w].wallRound! <= 1));
    const scrapLate = side.shuffle(SCRAP_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) > 1));
    const early = scrapEarly.slice(0, WALLBUY_SCRAP_EARLY);
    const rest = side.shuffle([...scrapEarly.slice(WALLBUY_SCRAP_EARLY), ...scrapLate]).slice(0, WALLBUY_SCRAP_SLOTS - WALLBUY_SCRAP_EARLY);
    // the reception sells what the start room of the Rooms map sells
    for (const w of [...WALLBUY_START, ...early]) order(startRooms).some((r) => hangIn(w, r));
    const deepest = Math.max(0, ...indoor.map((r) => depth[r.id]).filter(Number.isFinite));
    for (const w of [...WALLBUY_COMMON, ...rest]) {
      for (let ring = WALLBUY_INITIAL_DOORS; ring <= deepest; ring++) {
        const rs = indoor.filter((r) => depth[r.id] === ring);
        if (order(rs).some((r) => hangIn(w, r))) break;
      }
    }
    const lab = new Rng((seed ^ 0x1abc0de5) >>> 0);
    const cheap = lab.shuffle(UNCOMMON_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) <= 3));
    const labRest = lab.shuffle(UNCOMMON_IDS.filter((w) => w !== cheap[0]));
    const uncommons = [...WALLBUY_UNCOMMON_EXTRA, ...[cheap[0], ...labRest].slice(0, WALLBUY_LAB_SLOTS)]
      .sort((a, b) => (WEAPONS[a].wallRound ?? 1) - (WEAPONS[b].wallRound ?? 1) || WEAPONS[a].wallCost! - WEAPONS[b].wallCost!);
    const later = indoor.filter((r) => depth[r.id] > WALLBUY_INITIAL_DOORS && Number.isFinite(depth[r.id]));
    const zones = [...new Set(later.map((r) => zoneOfRoom[r.id]))]
      .sort((a, b) => depth[later.find((r) => zoneOfRoom[r.id] === a)!.id] - depth[later.find((r) => zoneOfRoom[r.id] === b)!.id] || a - b);
    const usedZones = new Set<number>();
    uncommons.forEach((w, i) => {
      const target = Math.floor(((i + 0.5) * zones.length) / uncommons.length);
      const tries = zones.map((z, j) => [z, j] as const)
        .sort((a, b) => (usedZones.has(a[0]) ? 1 : 0) - (usedZones.has(b[0]) ? 1 : 0) || Math.abs(a[1] - target) - Math.abs(b[1] - target));
      for (const [z] of tries) {
        if (order(later.filter((q) => zoneOfRoom[q.id] === z && !held(q))).some((q) => hangIn(w, q))) { usedZones.add(z); break; }
      }
    });
  }

  // ---- furniture and decay
  const addProp = (kind: string, cell: number, o: { hx?: number; hz?: number; h?: number; solid?: boolean; rot?: number; ox?: number; oz?: number; y?: number; breakable?: boolean; variant?: number } = {}) => {
    const [cx, cz] = cellCenter(cell);
    props.push({
      id: props.length, kind, x: cx + (o.ox ?? 0), z: cz + (o.oz ?? 0), y: o.y ?? 0, rot: o.rot ?? 0,
      hx: o.hx ?? 0.3, hz: o.hz ?? 0.3, h: o.h ?? 1, solid: !!o.solid, room: room[cell], cell, breakable: !!o.breakable, variant: o.variant ?? rng.int(0, 3),
    });
  };
  /** A solid piece of furniture filling (most of) a cell: the cell is taken off the navigation grid. */
  const block = (kind: string, cell: number, hx: number, hz: number, h: number, rot = 0, o: { ox?: number; oz?: number; breakable?: boolean } = {}) => {
    if (!blockCell(cell)) return false;
    addProp(kind, cell, { hx, hz, h, solid: true, rot, ...o });
    return true;
  };
  /** Rotation facing direction d (0:+x 1:+z 2:-x 3:-z). */
  const face = (d: number) => Math.atan2(DIRS[d][0], DIRS[d][1]);
  /** Something hung on / standing against the wall in direction d of a cell (no collision). */
  const onWall = (kind: string, cell: number, d: number, inset = 0.08, y = 0) =>
    addProp(kind, cell, { rot: face((d + 2) % 4), ox: DIRS[d][0] * (CELL / 2 - inset), oz: DIRS[d][1] * (CELL / 2 - inset), y });
  const litter = (r: Room, n: number, kinds: string[]) => {
    for (let k = 0; k < n; k++) {
      const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1);
      const i = idx(x, y);
      if (room[i] !== r.id || cells[i] !== CELL_FLOOR || navBlock[i]) continue;
      addProp(rng.pick(kinds), i, { rot: rng.range(0, Math.PI * 2), ox: rng.range(-0.6, 0.6), oz: rng.range(-0.6, 0.6) });
    }
  };
  /** The wall the room's "front" is on (the board, the teacher's desk): the long wall without windows or the north one. */
  const frontOf = (r: Room): number => {
    const winSides = new Set(entries.filter((e) => e.room === r.id).map((e) => DIRS.findIndex(([a, b]) => a === -e.nx && b === -e.nz)));
    const prefs = r.w >= r.h ? [3, 1, 2, 0] : [2, 0, 3, 1];
    return prefs.find((d) => !winSides.has(d)) ?? prefs[0];
  };
  const inRoom = (r: Room, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && room[idx(x, y)] === r.id;

  for (const p of ROOMS) {
    const r = R(p.key);
    const cellsAlong = (d: number): number[] => wallCells(r).filter(([, q]) => q === d).map(([c]) => c);
    switch (p.kind) {
      case 'classroom':
      case 'computer': {
        const front = frontOf(r);
        const [fx, fy] = DIRS[front];
        // board and teacher's desk on the front wall
        const fw = cellsAlong(front);
        fw.slice(Math.max(0, Math.floor(fw.length / 2) - 1), Math.floor(fw.length / 2) + 1).forEach((c) => onWall('chalkboard', c, front, 0.06));
        const td = fw[Math.max(0, Math.floor(fw.length / 2) - 2)];
        if (td !== undefined) {
          const c2 = td - fx - fy * W;
          if (inRoom(r, c2 % W, (c2 / W) | 0)) block('teacher_desk', c2, 0.85, 0.45, 0.8, face((front + 2) % 4));
        }
        // rows of desks facing the board, aisles between them
        const kind = p.kind === 'computer' ? 'computer_desk' : 'desk';
        const rot = face(front);
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
          const along = fx !== 0 ? x - r.x : y - r.y, across = fx !== 0 ? y - r.y : x - r.x;
          const fromFront = fx > 0 ? r.x + r.w - 1 - x : fx < 0 ? x - r.x : fy > 0 ? r.y + r.h - 1 - y : y - r.y;
          if (fromFront < 2 || across % 2 === 0 || along % 2 === 0) continue;
          const i = idx(x, y);
          if (rng.chance(0.12)) { if (isPlain(i)) addProp('chair_fallen', i, { rot: rng.range(0, 6.28), ox: rng.range(-0.4, 0.4), oz: rng.range(-0.4, 0.4) }); continue; }
          block(kind, i, 0.55, 0.55, 0.8, rot + (rng.chance(0.2) ? rng.range(-0.5, 0.5) : 0), { breakable: true });
        }
        // the back wall: shelves, lockers, a cabinet
        const back = (front + 2) % 4;
        for (const c of cellsAlong(back)) if (rng.chance(0.35)) block(rng.pick(['cabinet', 'bookshelf', 'cubbies']), c, 0.5, 0.5, 1.6, face(front), { ox: DIRS[back][0] * 0.55, oz: DIRS[back][1] * 0.55 });
        litter(r, 6, ['papers', 'papers', 'books', 'debris', 'glass_shards']);
        break;
      }
      case 'lobby': {
        // reception counter across the middle, benches, a trophy case, the school's flag
        for (let x = r.x + 4; x <= r.x + 8; x++) block('counter', idx(x, r.y + 3), 1, 0.45, 1.1, 0);
        for (const c of cellsAlong(2).slice(1, 3)) block('trophy_case', c, 0.5, 0.4, 2, face(0), { ox: -0.5 });
        for (const c of cellsAlong(0).slice(2, 4)) block('bench', c, 0.4, 0.9, 0.5, face(2), { ox: 0.4 });
        litter(r, 8, ['papers', 'papers', 'debris', 'glass_shards', 'blood']);
        break;
      }
      case 'office': {
        for (let y = r.y + 1; y < r.y + r.h - 1; y += 3) for (let x = r.x + 1; x < r.x + r.w - 1; x += 3) {
          if (rng.chance(0.75)) block('office_desk', idx(x, y), 0.8, 0.45, 0.8, rng.pick([0, Math.PI / 2, Math.PI]), { breakable: true });
        }
        for (const [c, d] of wallCells(r)) if (rng.chance(0.18)) block(rng.pick(['cabinet', 'cabinet', 'bookshelf']), c, 0.45, 0.45, 1.6, face((d + 2) % 4), { ox: DIRS[d][0] * 0.5, oz: DIRS[d][1] * 0.5 });
        litter(r, 7, ['papers', 'papers', 'papers', 'debris', 'books']);
        break;
      }
      case 'hall': {
        // lockers down the corridor walls (every other cell, so a lane stays free beside them), notice boards
        for (const [c, d] of wallCells(r)) {
          if (rng.chance(0.45)) { if (blockCell(c)) addProp('lockers', c, { hx: 0.95, hz: 0.3, h: 2, solid: true, rot: face((d + 2) % 4), ox: DIRS[d][0] * 0.68, oz: DIRS[d][1] * 0.68 }); }
          else if (rng.chance(0.2)) onWall('noticeboard', c, d, 0.05, 1.4);
        }
        litter(r, Math.round(r.w * r.h / 9), ['papers', 'papers', 'debris', 'books', 'locker_door', 'glass_shards', 'blood']);
        break;
      }
      case 'restroom': {
        const d = frontOf(r);
        for (const c of cellsAlong(d)) block('toilet_stall', c, 0.95, 0.95, 2.1, face((d + 2) % 4));
        const s = (d + 2) % 4;
        for (const c of cellsAlong(s).slice(0, 3)) if (blockCell(c)) addProp('sink', c, { rot: face(d), ox: DIRS[s][0] * 0.75, oz: DIRS[s][1] * 0.75, solid: true, hx: 0.3, hz: 0.3, h: 0.9 });
        litter(r, 4, ['puddle', 'debris', 'papers']);
        break;
      }
      case 'lockers': {
        for (const [c, d] of wallCells(r)) if (rng.chance(0.5)) { if (blockCell(c)) addProp('lockers', c, { hx: 0.95, hz: 0.3, h: 2, solid: true, rot: face((d + 2) % 4), ox: DIRS[d][0] * 0.68, oz: DIRS[d][1] * 0.68 }); }
        for (let x = r.x + 2; x < r.x + r.w - 2; x += 3) block('bench', idx(x, r.y + 2), 0.9, 0.3, 0.5, Math.PI / 2);
        litter(r, 4, ['puddle', 'papers', 'towel']);
        break;
      }
      case 'gym': {
        // bleachers on the long wall, a hoop at each end, mats
        for (const c of cellsAlong(3)) if ((c % W) % 3 !== 0) block('bleachers', c, 1, 1, 1.8, face(1));
        for (const d of [0, 2]) {
          const ws = cellsAlong(d);
          const c = ws[Math.floor(ws.length / 2)];
          if (c !== undefined) onWall('hoop', c, d, 0.05, 0);
        }
        litter(r, 10, ['ball', 'debris', 'papers', 'mat']);
        break;
      }
      case 'cafeteria': {
        for (let y = r.y + 2; y < r.y + r.h - 1; y += 3) for (let x = r.x + 2; x < r.x + r.w - 2; x += 4) {
          for (const dx of [0, 1]) block('cafe_table', idx(x + dx, y), 1, 0.9, 0.8, 0, { breakable: true });
        }
        litter(r, 12, ['tray', 'tray', 'papers', 'debris', 'chair_fallen', 'blood']);
        break;
      }
      case 'kitchen': {
        for (const [c, d] of wallCells(r)) if (rng.chance(0.5)) block(rng.pick(['stove', 'fridge', 'steel_counter', 'steel_counter']), c, 0.5, 0.5, 1.2, face((d + 2) % 4), { ox: DIRS[d][0] * 0.45, oz: DIRS[d][1] * 0.45 });
        litter(r, 5, ['tray', 'puddle', 'debris']);
        break;
      }
      case 'storage': {
        for (const [c, d] of wallCells(r)) if (rng.chance(0.55)) block(rng.pick(['shelf', 'shelf', 'crates', 'barrels']), c, 0.55, 0.55, 1.8, face((d + 2) % 4), { ox: DIRS[d][0] * 0.4, oz: DIRS[d][1] * 0.4 });
        litter(r, 5, ['box_small', 'debris', 'pallet', 'tire']);
        break;
      }
      case 'library': {
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
          if ((x - r.x) % 3 === 2 && y !== r.y + 3) block('bookshelf', idx(x, y), 0.4, 1, 2.1, Math.PI / 2);
        }
        litter(r, 12, ['books', 'books', 'papers', 'debris']);
        break;
      }
      case 'lab': {
        for (let y = r.y + 1; y < r.y + r.h - 1; y += 2) for (let x = r.x + 1; x < r.x + r.w - 1; x += 3) {
          if (rng.chance(0.8)) block('labtable', idx(x, y), 0.9, 0.45, 0.9, 0, { breakable: true });
        }
        litter(r, 6, ['glass_shards', 'papers', 'debris', 'puddle']);
        break;
      }
      case 'music': {
        block('piano', idx(r.x + 1, r.y + 1), 0.8, 0.5, 1.3, Math.PI / 2);
        for (let x = r.x + 3; x < r.x + r.w - 1; x += 2) addProp('chair', idx(x, r.y + 3), { rot: Math.PI, solid: false });
        litter(r, 5, ['papers', 'debris', 'books']);
        break;
      }
      case 'auditorium': {
        for (let y = r.y + 2; y < r.y + r.h - 1; y += 2) for (let x = r.x + 2; x < r.x + r.w - 2; x++) {
          if (x === r.x + Math.floor(r.w / 2) || x === r.x + Math.floor(r.w / 2) - 1) continue; // the aisle
          block('seat_row', idx(x, y), 1, 0.4, 1, 0);
        }
        litter(r, 6, ['papers', 'debris', 'blood']);
        break;
      }
      case 'infirmary': {
        for (const c of cellsAlong(0).slice(1, 4)) block('bed', c, 0.5, 1, 0.8, 0, { ox: 0.3 });
        litter(r, 4, ['papers', 'blood', 'debris']);
        break;
      }
      default:
        break;
    }
  }

  // ---- the campus: courts, field, car park, playground, trees, benches, lamp posts
  const WM = (x: number) => x * CELL; // cell to metres
  const mark = (kind: SchoolMark['kind'], r: Rect, rot = 0) => marks.push({ kind, x: WM(r[0]), z: WM(r[1]), w: WM(r[2] - r[0] + 1), h: WM(r[3] - r[1] + 1), rot });
  // Quadras Norte: four basketball courts
  for (const r of [[13, 3, 26, 11], [30, 3, 43, 11], [13, 14, 26, 22], [30, 14, 43, 22]] as Rect[]) {
    mark('basketball', r);
    each(r, (_x, _y, i) => { ground[i] = G.COURT; });
    for (const [x, dir] of [[r[0], 0], [r[2], 2]] as const) {
      const c = idx(x, (r[1] + r[3]) >> 1);
      if (blockCell(c)) addProp('hoop_pole', c, { solid: true, hx: 0.2, hz: 0.2, h: 3.4, rot: face(dir), ox: (dir === 0 ? -1 : 1) * 0.6, oz: CELL / 2 });
    }
  }
  // Campo e Pista: the track round the pitch, goals, floodlights, a stand
  mark('field', [54, 2, 125, 25]);
  each([54, 2, 125, 25], (_x, _y, i) => { ground[i] = G.TRACK; });
  each([60, 6, 119, 21], (_x, _y, i) => { ground[i] = G.TURF; });
  for (const [x, rot] of [[62, Math.PI / 2], [117, -Math.PI / 2]] as const) addProp('goal', idx(x, 13), { rot, oz: CELL / 2, solid: false });
  for (let x = 66; x <= 112; x += 4) { const c = idx(x, 26); block('bleachers', c, 1, 1, 1.8, Math.PI); }
  // Quadras Leste: two tennis courts
  for (const r of [[91, 30, 102, 43], [107, 30, 118, 43]] as Rect[]) {
    mark('tennis', r);
    each(r, (_x, _y, i) => { ground[i] = G.COURT; });
  }
  // Estacionamento: rows of stalls, the parked cars (and a school bus), the lane markings
  {
    const bands: [number, number][] = [[70, 72], [78, 80], [81, 83], [89, 91], [92, 94], [100, 102], [103, 105], [111, 113]];
    for (const [y0, y1] of bands) {
      mark('stalls', [91, y0, 125, y1]);
      for (let x = 92; x <= 124; x += 2) {
        if (!rng.chance(0.45)) continue;
        const cs = [idx(x, y0), idx(x, y0 + 1), idx(x, y1)];
        if (!cs.every(isPlain)) continue;
        if (!blockCell(cs[1])) continue;
        if (!blockCell(cs[0])) continue;
        if (!blockCell(cs[2])) continue;
        const burned = rng.chance(0.25);
        addProp(burned ? 'sedan_burnt' : 'sedan', cs[1], { solid: true, hx: 0.95, hz: 2.2, h: 1.5, rot: (y0 % 2 ? 0 : Math.PI) + rng.range(-0.15, 0.15), oz: 0, breakable: false });
      }
    }
    // the bus, parked along the lane by the gate
    const bus = [idx(96, 115), idx(97, 115), idx(98, 115), idx(99, 115), idx(100, 115), idx(101, 115)];
    if (bus.every(isPlain)) {
      let ok = true;
      for (const c of bus) if (!blockCell(c)) ok = false;
      if (ok) addProp('schoolbus', idx(98, 115), { solid: true, hx: 6, hz: 1.3, h: 3.2, rot: Math.PI / 2, ox: CELL / 2 });
    }
  }
  // the streets: road markings, a crossing at the main gate, wrecks
  mark('road', [1, 1, 6, 126], 1); mark('road', [1, 121, 126, 126], 0);
  mark('crosswalk', [58, 121, 64, 126], 0);
  for (const [x, y, rot] of [[4, 40, 0.1], [3, 70, 3.0], [40, 123, 1.4], [92, 122, 1.7]] as const) {
    const cs = [idx(x, y - 1), idx(x, y), idx(x, y + 1)];
    if (rot > 1 && rot < 2) { cs[0] = idx(x - 1, y); cs[2] = idx(x + 1, y); }
    if (cs.every(isPlain) && cs.every((c) => blockCell(c))) addProp(rng.chance(0.5) ? 'sedan_burnt' : 'sedan', cs[1], { solid: true, hx: rot > 1 && rot < 2 ? 2.2 : 0.95, hz: rot > 1 && rot < 2 ? 0.95 : 2.2, h: 1.5, rot });
  }
  // playground equipment
  mark('hopscotch', [42, 80, 44, 86]);
  for (const [k, x, y] of [['swing', 18, 84], ['slide', 28, 84], ['climber', 22, 93], ['swing', 34, 93], ['seesaw', 30, 98]] as const) {
    const c = idx(x, y);
    block(k, c, 1, 1, 2.2, 0);
    for (const n of [c + 1, c - 1, c + W, c - W]) if (isPlain(n)) reserved[n] = 1;
  }
  block('sandbox_edge', idx(46, 97), 0.2, 0.2, 0.3, 0);
  // trees: lawns, the courtyard's planters, the edges of the campus
  const trees: Rect[] = [[40, 48, 52, 73], [10, 106, 88, 117], [10, 27, 23, 45], [10, 47, 13, 74], [123, 47, 126, 66], [44, 1, 51, 25], [10, 76, 51, 104], [55, 75, 88, 79], [85, 48, 88, 74]];
  for (const r of trees) {
    const n = Math.max(2, Math.round(((r[2] - r[0] + 1) * (r[3] - r[1] + 1)) / 40));
    for (let k = 0; k < n * 3 && n > 0; k++) {
      const x = rng.int(r[0], r[2]), y = rng.int(r[1], r[3]);
      const i = idx(x, y);
      if (!isPlain(i) || ground[i] === G.RUBBER || ground[i] === G.COURT) continue;
      let crowd = false;
      for (const pr of props) if ((pr.kind === 'tree' || pr.kind === 'pine') && Math.abs(pr.x - WM(x + 0.5)) < 6 && Math.abs(pr.z - WM(y + 0.5)) < 6) crowd = true;
      if (crowd) continue;
      if (block(rng.chance(0.25) ? 'pine' : 'tree', i, 0.35, 0.35, 6, rng.range(0, 6.28))) markAround(i);
    }
  }
  // benches, bins, picnic tables, the flag pole, bushes along the walls
  for (const [k, x, y, rot] of [
    ['picnic', 42, 52, 0], ['picnic', 48, 52, 0], ['picnic', 42, 68, 0], ['picnic', 48, 68, 0], ['flagpole', 69, 77, 0],
    ['bench', 60, 77, 0], ['bench', 78, 77, 0], ['bench', 86, 60, Math.PI / 2], ['bench', 66, 46, 0], ['bench', 20, 102, 0],
    ['bin', 57, 76, 0], ['bin', 82, 76, 0], ['bin', 45, 60, 0], ['bin', 92, 70, 0], ['bench', 58, 108, 0], ['bench', 66, 108, 0],
  ] as const) {
    const c = idx(x, y);
    if (k === 'flagpole' || k === 'bin') { if (blockCell(c)) addProp(k, c, { solid: true, hx: 0.2, hz: 0.2, h: k === 'bin' ? 1 : 9, rot }); }
    else block(k, c, k === 'picnic' ? 0.9 : 0.9, k === 'picnic' ? 0.9 : 0.35, 0.8, rot);
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = idx(x, y);
    if (!outdoors(i) || !isPlain(i) || ground[i] !== G.GRASS || !rng.chance(0.18)) continue;
    for (let d = 0; d < 4; d++) {
      const n = idx(x + DIRS[d][0], y + DIRS[d][1]);
      if (building[n] >= 0 && cells[n] === CELL_SOLID) { addProp('bush', i, { rot: rng.range(0, 6.28), ox: DIRS[d][0] * 0.55, oz: DIRS[d][1] * 0.55 }); break; }
    }
  }
  // the campus is abandoned: litter, puddles, leaves
  for (const r of rooms) if (r.ceil === 0) litter(r, Math.round(r.w * r.h / 30), ['leaves', 'leaves', 'papers', 'debris', 'puddle', 'deadgrass']);

  // ---- lights: classroom panels (some dead, some flickering), corridor tubes, the gym's high bays, street lamps
  const light = (x: number, y: number, z: number, room: number, kind: LightDef['kind'], color: number, life = rng.next()) => {
    lights.push({ x, y, z, room, kind, color, intensity: life < 0.22 ? 0 : 1, flicker: life < 0.42 ? rng.range(0.3, 0.9) : 0 });
  };
  for (const p of ROOMS) {
    const r = R(p.key);
    if (r.ceil === 0) continue;
    const step = p.kind === 'gym' ? 5 : 4;
    const along = r.w >= r.h;
    for (let a = 1; a < (along ? r.w : r.h) - 1; a += step) for (let b = 1; b < (along ? r.h : r.w) - 1; b += step) {
      const x = along ? r.x + a + 1 : r.x + b + 1, y = along ? r.y + b + 1 : r.y + a + 1;
      if (!inRoom(r, x, y)) continue;
      const [lx, lz] = [WM(x), WM(y)];
      const kind = p.kind === 'gym' || p.kind === 'cafeteria' ? 'lamp' : r.type === 'corridor' ? 'tube' : 'panel';
      light(lx, r.ceil - (kind === 'lamp' ? 0.9 : 0.05), lz, r.id, kind, p.kind === 'gym' ? 0xf4f0e0 : 0xe6eef8);
    }
  }
  // the exit signs over the outer doors
  for (const d of doors) {
    if (doorKind[d.id] !== 'glass') continue;
    const inside = rooms[d.a].ceil > 0 ? d.a : d.b;
    const c = d.cells[0];
    for (const [dx, dy] of DIRS) {
      const n = c + dx + dy * W;
      if (room[n] === inside && cells[n] === CELL_FLOOR) { lights.push({ x: d.x + dx * 1.1, y: 3.1, z: d.z + dy * 1.1, room: inside, kind: 'emergency', color: 0x48e888, intensity: 0.4, flicker: rng.chance(0.3) ? 0.5 : 0 }); break; }
    }
  }
  // street lamps and the field's floodlights
  const lamp = (x: number, y: number, rot: number) => {
    const c = idx(x, y);
    // a post in the middle of a path would trip the zombies walking it: the cell is taken off the grid
    if (!outdoors(c) || !blockCell(c)) return;
    addProp('lamppost', c, { solid: true, hx: 0.15, hz: 0.15, h: 5, rot });
    light(WM(x + 0.5) + Math.sin(rot) * 0.9, 4.85, WM(y + 0.5) + Math.cos(rot) * 0.9, room[c], 'lamp', 0xffb46a);
  };
  for (let y = 6; y < 118; y += 12) lamp(8, y, -Math.PI / 2);
  for (let x = 14; x < 126; x += 14) lamp(x, 119, Math.PI);
  for (const [x, y, r] of [[56, 76, 0], [70, 78, 0], [86, 76, 0], [87, 52, -Math.PI / 2], [87, 68, -Math.PI / 2], [58, 46, 0], [76, 46, 0],
    [38, 48, Math.PI / 2], [38, 72, Math.PI / 2], [52, 60, -Math.PI / 2], [95, 75, 0], [110, 75, 0], [95, 97, 0], [110, 97, 0], [124, 86, -Math.PI / 2],
    [20, 105, 0], [40, 107, 0], [75, 107, 0], [12, 30, Math.PI / 2], [12, 60, Math.PI / 2], [24, 77, 0], [46, 90, 0], [100, 45, 0], [124, 55, -Math.PI / 2],
    [28, 13, 0], [12, 7, Math.PI / 2]] as const) lamp(x, y, r);
  for (const [x, y] of [[55, 3], [124, 3], [55, 24], [124, 24]] as const) {
    const c = idx(x, y);
    if (isPlain(c) && blockCell(c)) {
      addProp('floodlight', c, { solid: true, hx: 0.25, hz: 0.25, h: 14 });
      light(WM(x + 0.5), 13.5, WM(y + 0.5), room[c], 'lamp', 0xdfe8ff, 0.5);
    }
  }

  // ---- where the zombies come from: out on the campus, along hedges and fences, behind trees and cars
  {
    const near = (i: number, f: (n: number) => boolean) => {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && f(idx(x + dx, y + dy))) return true;
      return false;
    };
    const propCells = new Set(props.filter((p) => p.solid).map((p) => p.cell));
    const cand: number[] = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = idx(x, y);
      if (!outdoors(i) || cells[i] !== CELL_FLOOR || navBlock[i]) continue;
      if (near(i, (n) => fence[n] > 0 && cells[n] === CELL_SOLID) || near(i, (n) => propCells.has(n))) cand.push(i);
    }
    const taken: number[] = [];
    for (const i of rng.shuffle(cand)) {
      const x = i % W, y = (i / W) | 0;
      if (taken.some((t) => Math.abs((t % W) - x) + Math.abs(((t / W) | 0) - y) < 6)) continue;
      taken.push(i);
      // facing away from the hedge or fence it stands against
      let nx = 0, nz = 0;
      for (const [dx, dy] of DIRS) if (cells[idx(x + dx, y + dy)] === CELL_SOLID) { nx -= dx; nz -= dy; }
      const l = Math.hypot(nx, nz) || 1;
      const [cx, cz] = cellCenter(i);
      spawners.push({ id: spawners.length, room: room[i], cell: i, x: cx, z: cz, nx: nx / l, nz: nz / l, kind: 'edge' });
    }
  }

  // ---- the houses across the streets (scenery beyond the edge of the map)
  {
    const hr = new Rng((seed ^ 0x5eed4045) >>> 0);
    for (let z = 10; z < 250; z += hr.range(18, 26)) houses.push({ x: -14 - hr.range(0, 4), z, w: hr.range(10, 14), d: hr.range(9, 12), h: hr.range(5, 7.5), rot: Math.PI / 2, tint: hr.int(0, 5) });
    for (let x = 10; x < 250; x += hr.range(18, 26)) houses.push({ x, z: 270 + hr.range(0, 4), w: hr.range(10, 14), d: hr.range(9, 12), h: hr.range(5, 7.5), rot: 0, tint: hr.int(0, 5) });
    for (let z = 40; z < 250; z += hr.range(22, 30)) houses.push({ x: 270 + hr.range(0, 4), z, w: hr.range(10, 14), d: hr.range(9, 12), h: hr.range(5, 7.5), rot: -Math.PI / 2, tint: hr.int(0, 5) });
    for (let x = 30; x < 250; x += hr.range(22, 30)) houses.push({ x, z: -14 - hr.range(0, 4), w: hr.range(10, 14), d: hr.range(9, 12), h: hr.range(5, 7.5), rot: Math.PI, tint: hr.int(0, 5) });
  }

  // ---- the players start in the reception, in front of the counter
  {
    const s = rooms[0];
    for (const [dx, dy] of [[3, 6], [5, 7], [7, 7], [9, 6]]) {
      let c = idx(s.x + dx, s.y + dy);
      if (!(cells[c] === CELL_FLOOR && !navBlock[c])) {
        for (let y = s.y; y < s.y + s.h && navBlock[c]; y++) for (let x = s.x; x < s.x + s.w; x++) { const q = idx(x, y); if (cells[q] === CELL_FLOOR && !navBlock[q]) { c = q; break; } }
      }
      map.playerStarts.push(cellCenter(c));
    }
  }
  return map;
}
