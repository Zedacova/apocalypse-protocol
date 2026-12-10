import { Rng, hashSeed } from './rng';
import { CELL } from './constants';
import { PERK_IDS } from './perks';
import { SCRAP_IDS, UNCOMMON_IDS, WEAPONS } from './weapons';
import type { SchoolLayout } from './school';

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
/**
 * Zombie entry passage: a short dark corridor cut into a wall behind a barricaded opening. Walls for
 * players and navigation, open for bullets (so zombies at the boards can be shot through the gaps).
 */
export const CELL_ENTRY = 4;

export type RoomType =
  | 'start' | 'corridor' | 'small' | 'hall' | 'depot' | 'lab' | 'garage' | 'yard' | 'tunnel' | 'stairwell' | 'secret'
  /** the great hub of an expanded map: a vast colonnaded hall around a ruined monument */
  | 'atrium'
  /*
   * The rooms of the expanded map (the original generator keeps the ones above):
   * grandhall  monumental hall: a sunken nave reached by two grand staircases, a gallery around it,
   *            stone piers and a ruined monument in the middle
   * warehouse  abandoned industrial shed: steel column bays, roof trusses, a gantry crane, machines
   * ward       abandoned hospital ward: beds along the walls, screens, drip stands, barred windows
   * pavilion   hospital on two floors: an upper floor walkway round a lower ward, a bridge across
   *            it and stairs down, so both floors see each other
   * ruins      destroyed industrial complex: roof caved in, broken walls, fallen girders, tanks
   * undercroft underground hospital corridor: low, tiled, pipes overhead, sealed steel doors
   * morgue     underground hospital rooms: cold chambers, autopsy tables, drains
   */
  | 'grandhall' | 'warehouse' | 'ward' | 'pavilion' | 'ruins' | 'undercroft' | 'morgue';

export type Theme = 'concrete' | 'lab' | 'garage' | 'yard' | 'tunnel' | 'depot' | 'emergency'
  | 'grand' | 'industrial' | 'hospital' | 'ruin' | 'underground'
  /** the Escola map: inside the school blocks, and the open campus around them */
  | 'school' | 'campus';

/** Long, narrow rooms that link the others (no machines in them, one zombie entry). */
export const isGallery = (t: RoomType) => t === 'corridor' || t === 'tunnel' || t === 'undercroft';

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
  /** what the room is on the Escola map (classroom, corridor, gym, court, parking...): furniture, sound, floors */
  kind?: string;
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

/**
 * Barricaded zombie entry. `cell` is the floor cell in front of the opening (where players stand to
 * rebuild), `pocket` the passage cell behind it; (x, z) is the centre of the opening on the wall plane
 * and (nx, nz) points from the passage into the room.
 */
export interface EntryDef {
  id: number; room: number; cell: number; pocket: number; x: number; z: number; nx: number; nz: number;
  /**
   * Window entries (the Escola map): the outdoor cell just outside the window, where zombies walking across the campus
   * arrive before they step into the window bay, and the height of the sill they climb over. Absent on passages.
   */
  out?: number;
  sill?: number;
}
/** Half width / height of an entry opening, and the depth of its passage (m). */
export const ENTRY_HALF_W = 0.72;
export const ENTRY_H = 2.25;
export const ENTRY_DEPTH = 1.85;

/** `edge`: a spot out on the campus (behind a hedge, a fence, a tree or a car) a zombie walks in from (Escola map). */
export interface SpawnerDef { id: number; room: number; cell: number; x: number; z: number; nx: number; nz: number; kind: 'window' | 'vent' | 'hole' | 'edge' }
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
  /** barricaded zombie entries (every regular zombie climbs in through one of these) */
  entries: EntryDef[];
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
  /** the Escola map's campus: floors, fences, buildings and court markings (absent on the Rooms map) */
  school?: SchoolLayout;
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
  atrium: { min: [18, 16], max: [22, 19], ceil: 10, theme: 'concrete' },
  // expanded-map rooms at the original scale: only the start room's last-resort neighbours use these
  grandhall: { min: [9, 9], max: [13, 12], ceil: 6.5, theme: 'grand' },
  warehouse: { min: [7, 7], max: [10, 10], ceil: 5.5, theme: 'industrial' },
  ward: { min: [5, 5], max: [7, 7], ceil: 4.2, theme: 'hospital' },
  pavilion: { min: [9, 9], max: [13, 12], ceil: 6.5, theme: 'hospital' },
  ruins: { min: [9, 9], max: [13, 12], ceil: 5.5, theme: 'ruin' },
  undercroft: { min: [6, 2], max: [11, 2], ceil: 4, theme: 'underground', elongated: true },
  morgue: { min: [5, 5], max: [7, 6], ceil: 4.2, theme: 'underground' },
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
  atrium: ['Grande Átrio', 'Saguão Principal', 'Nave Central', 'Rotunda'],
  grandhall: ['Grande Salão', 'Salão Nobre', 'Salão do Memorial', 'Nave das Escadarias'],
  warehouse: ['Galpão de Montagem', 'Galpão de Prensas', 'Nave Industrial', 'Galpão de Cargas'],
  ward: ['Enfermaria', 'Ala de Internação', 'Quarto Coletivo', 'Ala de Isolamento'],
  pavilion: ['Pavilhão Hospitalar', 'Ala Cirúrgica', 'Pátio Interno do Hospital', 'Pavilhão de Triagem'],
  ruins: ['Usina Destruída', 'Fundição em Ruínas', 'Casa de Máquinas Desabada', 'Refinaria Bombardeada'],
  undercroft: ['Corredor Subterrâneo', 'Túnel Hospitalar', 'Galeria de Serviço', 'Passagem do Subsolo'],
  morgue: ['Necrotério', 'Câmara Fria', 'Sala de Autópsia', 'Sala de Caldeiras'],
};

/**
 * Wall weapons follow the progression of the map (doors bought from the start room, see doorDepth):
 *  - commons hang in the initial area: the start room (Deacon, Wasp and two early scrap guns, copied from the
 *    original-size map) and the rooms behind the first door (the classic commons below and the rest of the scrap line);
 *  - uncommons (the experimental line and the Marshal) hang only beyond it, behind at least two doors, one per
 *    room, spread from the intermediate rooms to the deepest ones;
 *  - rare, epic and legendary guns never hang on a wall: they come only from the mystery box (none carries a wallCost).
 */
export const WALLBUY_INITIAL_DOORS = 1;
/** Classic commons hung in the rooms behind the first door (the start room already sells the Deacon and the Wasp). */
export const WALLBUY_COMMON = ['ranger', 'breacher'];
/** Weapons the start room of the original-size map sells (copied into the expanded map with the rest of the room). */
export const WALLBUY_START = ['deacon', 'wasp'];
/** Uncommons hung on every map besides the experimental line's share (the Marshal is the wall-only sidearm). */
export const WALLBUY_UNCOMMON_EXTRA = ['marshal'];
/**
 * Wall cells the classic line drew, one per feature room, when it still hung rares: the cells are still drawn and set
 * aside, so every random draw after them (zombie entries, props, lights) comes out exactly as before.
 */
const WALLBUY_CLASSIC_DRAW = 6;
/**
 * Scrap line (12 improvised commons): each map hangs WALLBUY_SCRAP_SLOTS of them, at least
 * WALLBUY_SCRAP_EARLY of those sold from round 1 and put in the start room; the rest go to the rooms behind
 * the first door. They are chosen with their own random stream, so the rest of the map comes out exactly as before.
 */
export const WALLBUY_SCRAP_SLOTS = 6;
export const WALLBUY_SCRAP_EARLY = 2;
/**
 * Experimental line (8 uncommons): WALLBUY_LAB_SLOTS of them per map, beyond the initial area (see above),
 * chosen with their own random stream.
 */
export const WALLBUY_LAB_SLOTS = 4;

/** Everything that sets the scale of a facility. */
interface GenConfig {
  w: number; h: number;
  target: [number, number];
  minRooms: number;
  specs: Record<RoomType, RoomSpec>;
  weights: [RoomType, number][];
  /** chance that a connection between two wide enough rooms is 3 cells wide */
  wide: number;
  /** chance to add a door between two rooms that happen to touch (alternative routes) */
  loop: number;
}

/** The original facility size: still generated, because it is where the start room comes from. */
const LEGACY: GenConfig = { w: 68, h: 68, target: [15, 19], minRooms: 12, specs: SPECS, weights: TYPE_WEIGHTS, wide: 0.25, loop: 0.6 };

/**
 * Expanded facility: an open survival complex, not a string of cells. Next to the original size it has
 * about three times the floor, rooms two to three times as wide with far higher ceilings, great halls
 * and an atrium hub, galleries instead of narrow corridors, passages 3 to 5 cells wide, colonnades in
 * place of the walls between rooms that open onto each other, and more loops between neighbours.
 * The start room is not part of this: it comes, untouched, from the original generator.
 */
const BIG_SPECS: Record<RoomType, RoomSpec> = {
  start: SPECS.start,
  corridor: { min: [9, 3], max: [14, 4], ceil: 5.4, theme: 'concrete', elongated: true },
  small: { min: [8, 8], max: [11, 10], ceil: 5.4, theme: 'concrete' },
  hall: { min: [14, 12], max: [19, 16], ceil: 9, theme: 'concrete' },
  depot: { min: [11, 10], max: [15, 13], ceil: 8.5, theme: 'depot' },
  lab: { min: [10, 9], max: [13, 11], ceil: 6.5, theme: 'lab' },
  garage: { min: [12, 11], max: [16, 14], ceil: 7.5, theme: 'garage' },
  yard: { min: [14, 13], max: [19, 17], ceil: 0, theme: 'yard' },
  tunnel: { min: [10, 3], max: [15, 4], ceil: 5.6, theme: 'tunnel', elongated: true },
  stairwell: { min: [11, 11], max: [14, 13], ceil: 9, theme: 'concrete' },
  secret: SPECS.secret,
  atrium: SPECS.atrium,
  grandhall: { min: [20, 17], max: [24, 20], ceil: 12, theme: 'grand' },
  warehouse: { min: [14, 12], max: [19, 16], ceil: 10, theme: 'industrial' },
  ward: { min: [10, 8], max: [13, 10], ceil: 5.4, theme: 'hospital' },
  pavilion: { min: [15, 13], max: [19, 16], ceil: 9.5, theme: 'hospital' },
  ruins: { min: [14, 12], max: [18, 16], ceil: 7, theme: 'ruin' },
  undercroft: { min: [10, 3], max: [16, 4], ceil: 4.4, theme: 'underground', elongated: true },
  morgue: { min: [9, 8], max: [12, 10], ceil: 5, theme: 'underground' },
};
/**
 * The expanded map is built only from its own rooms: none of the original ones (apart from the start
 * room, which is copied unchanged) appears in it.
 */
const BIG_WEIGHTS: [RoomType, number][] = [
  ['undercroft', 8], ['ward', 9], ['morgue', 6], ['pavilion', 9], ['warehouse', 10], ['ruins', 8], ['grandhall', 6],
];
const EXPANDED: GenConfig = { w: 128, h: 128, target: [34, 40], minRooms: 24, specs: BIG_SPECS, weights: BIG_WEIGHTS, wide: 0.6, loop: 0.9 };
export const MAP_SIZE = { legacy: LEGACY.w, expanded: EXPANDED.w };

/**
 * The start room exactly as the original generator builds it for a seed: size, name, doors (cells and
 * prices), wall weapons, props and decoration, lights and zombie openings, all relative to its corner.
 */
export interface StartTemplate {
  w: number; h: number; name: string;
  conns: { side: number; cells: [number, number][]; open: boolean; cost: number }[];
  wallbuys: { weapon: string; dx: number; dy: number; d: number }[];
  props: (Omit<PropDef, 'id' | 'room' | 'cell' | 'x' | 'z'> & { dx: number; dy: number; rx: number; rz: number })[];
  lights: (Omit<LightDef, 'room' | 'x' | 'z'> & { rx: number; rz: number })[];
  openings: { dx: number; dy: number; d: number }[];
}

export function generateMap(seedText: string): MapData {
  const tpl = startTemplate(generateLegacyMap(seedText));
  const baseSeed = hashSeed(seedText + ':expanded');
  for (let attempt = 0; attempt < 30; attempt++) {
    const m = tryGenerate(seedText, (baseSeed + attempt * 7919) >>> 0, EXPANDED, tpl);
    if (m) { const v = validateMap(m); if (v.ok) return m; GEN_DEBUG.push(...v.errors); }
  }
  throw new Error('map generation failed for seed ' + seedText);
}

/** The facility at its original size (the source of the start room; also kept for comparison tests). */
export function generateLegacyMap(seedText: string): MapData {
  const baseSeed = hashSeed(seedText);
  for (let attempt = 0; attempt < 30; attempt++) {
    const m = tryGenerate(seedText, (baseSeed + attempt * 7919) >>> 0, LEGACY, null);
    if (m) { const v = validateMap(m); if (v.ok) return m; GEN_DEBUG.push(...v.errors); }
  }
  throw new Error('map generation failed for seed ' + seedText);
}

/** Extracts the start room of a map, relative to the room's corner. */
export function startTemplate(m: MapData): StartTemplate {
  const s = m.rooms[m.startRoom];
  const W = m.w;
  const cx = (c: number) => c % W, cy = (c: number) => Math.floor(c / W);
  const sideOf = (c: number) => (cx(c) === s.x + s.w ? 0 : cy(c) === s.y + s.h ? 1 : cx(c) === s.x - 1 ? 2 : 3);
  const inside = (c: number) => cx(c) >= s.x && cx(c) < s.x + s.w && cy(c) >= s.y && cy(c) < s.y + s.h;
  const dirOf = (nx: number, nz: number) => DIRS.findIndex(([a, b]) => a === -nx && b === -nz);
  const ox = s.x * CELL, oz = s.y * CELL;
  return {
    w: s.w, h: s.h, name: s.name,
    conns: [
      ...m.doors.filter((d) => d.a === s.id || d.b === s.id).map((d) => ({ cells: d.cells, open: false, cost: d.cost })),
      ...m.openings.filter((o) => o.a === s.id || o.b === s.id).map((o) => ({ cells: o.cells, open: true, cost: 0 })),
    ].map((c) => ({ side: sideOf(c.cells[0]), cells: c.cells.map((q) => [cx(q) - s.x, cy(q) - s.y] as [number, number]), open: c.open, cost: c.cost })),
    wallbuys: m.wallbuys.filter((b) => b.room === s.id).map((b) => ({ weapon: b.weapon, dx: cx(b.cell) - s.x, dy: cy(b.cell) - s.y, d: dirOf(b.nx, b.nz) })),
    props: m.props.filter((p) => inside(p.cell)).map(({ id: _i, room: _r, cell, x, z, ...rest }) => ({ ...rest, dx: cx(cell) - s.x, dy: cy(cell) - s.y, rx: x - ox, rz: z - oz })),
    lights: m.lights.filter((l) => l.room === s.id).map(({ room: _r, x, z, ...rest }) => ({ ...rest, rx: x - ox, rz: z - oz })),
    openings: m.spawners.filter((p) => p.room === s.id).map((p) => ({ dx: cx(p.cell) - s.x, dy: cy(p.cell) - s.y, d: dirOf(p.nx, p.nz) })),
  };
}

export let GEN_DEBUG: string[] = [];
function fail(r: string): null { GEN_DEBUG.push(r); return null; }
function tryGenerate(seedText: string, seed: number, cfg: GenConfig, tpl: StartTemplate | null): MapData | null {
  const rng = new Rng(seed);
  const W = cfg.w, H = cfg.h, N = W * H;
  const SPECS = cfg.specs;
  /** rectangles no room may cover: the walls around the start room's zombie passages */
  const forbid: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const rooms: Room[] = [];
  const conns: { a: number; b: number; cells: number[]; open: boolean; axis: 'x' | 'z'; secret?: boolean }[] = [];
  const idx = (x: number, y: number) => y * W + x;

  const fits = (x: number, y: number, w: number, h: number) => {
    if (x < 2 || y < 2 || x + w > W - 2 || y + h > H - 2) return false;
    for (const b of forbid) if (x < b.x1 && x + w > b.x0 && y < b.y1 && y + h > b.y0) return false;
    for (const r of rooms) {
      if (x - 1 < r.x + r.w && x + w + 1 > r.x && y - 1 < r.y + r.h && y + h + 1 > r.y) return false;
    }
    return true;
  };

  const mkRoom = (type: RoomType, x: number, y: number, w: number, h: number, parent: number, depth: number): Room => {
    const spec = SPECS[type];
    let theme = spec.theme;
    if (type !== 'start' && type !== 'yard' && type !== 'secret' && rng.chance(0.16) && !tpl) theme = 'emergency';
    const room: Room = {
      id: rooms.length, type, x, y, w, h, ceil: spec.ceil, depth, parent, zone: rooms.length, theme,
      name: rng.pick(ROOM_NAMES[type]),
    };
    rooms.push(room);
    return room;
  };

  // start room in the middle
  if (tpl) {
    const st = mkRoom('start', Math.floor(W / 2 - tpl.w / 2), Math.floor(H / 2 - tpl.h / 2), tpl.w, tpl.h, -1, 0);
    st.name = tpl.name;
    // the walls behind its zombie openings stay solid: they become the entry passages
    for (const o of tpl.openings) {
      const px = st.x + o.dx + DIRS[o.d][0], py = st.y + o.dy + DIRS[o.d][1];
      forbid.push({ x0: px - 1, y0: py - 1, x1: px + 2, y1: py + 2 });
    }
  } else {
    const s = SPECS.start;
    const w = rng.int(s.min[0], s.max[0]), h = rng.int(s.min[1], s.max[1]);
    mkRoom('start', Math.floor(W / 2 - w / 2), Math.floor(H / 2 - h / 2), w, h, -1, 0);
  }

  const target = rng.int(cfg.target[0], cfg.target[1]);
  const connCount = new Map<number, number>();
  const pickType = (parent: Room): RoomType => rng.weighted(cfg.weights, (t) => {
    let wgt = t[1];
    if (isGallery(parent.type) && isGallery(t[0])) wgt *= 0.35;
    if (rooms.some((r) => r.type === t[0]) && (t[0] === 'yard' || t[0] === 'stairwell')) wgt *= 0.4;
    if (t[0] === 'grandhall') {
      // one or two great halls per map, never straight off a gallery
      const n = rooms.filter((r) => r.type === 'grandhall').length;
      wgt *= n >= 2 ? 0 : n === 1 ? 0.25 : 1 + rooms.length / 3; // the longer a map goes without one, the likelier
      if (isGallery(parent.type)) wgt *= 0.5;
    }
    // the underground hospital hangs together: its rooms open off its corridors
    if (t[0] === 'morgue' && parent.type === 'undercroft') wgt *= 2.5;
    if (t[0] === 'ward' && (parent.type === 'pavilion' || parent.type === 'ward')) wgt *= 1.6;
    return wgt;
  })[0];
  const tplCosts = new Map<string, number>();
  if (tpl) {
    // rooms behind the start room's original doors, through exactly the same door cells
    const st = rooms[0];
    for (const tc of tpl.conns) {
      const cells = tc.cells.map(([dx, dy]) => idx(st.x + dx, st.y + dy));
      const [ax, ay] = DIRS[tc.side];
      const far = tc.cells.map(([dx, dy]) => [st.x + dx + ax, st.y + dy + ay]);
      const lo = Math.min(...far.map((f) => (tc.side % 2 === 0 ? f[1] : f[0]))), hi = Math.max(...far.map((f) => (tc.side % 2 === 0 ? f[1] : f[0])));
      let other = rooms.find((r) => r.id !== st.id && far.every(([fx, fy]) => fx >= r.x && fx < r.x + r.w && fy >= r.y && fy < r.y + r.h));
      for (let tries = 0; !other && tries < 300; tries++) {
        // the start room is small and its doors are fixed: when the big rooms keep colliding around it,
        // fall back to a gallery, an office or a lab at their smallest
        const type = tries < 150 ? pickType(st) : rng.pick(['undercroft', 'ward', 'morgue'] as RoomType[]);
        // last resort, for doors squeezed into a corner: the original sizes
        const spec = tries < 220 ? SPECS[type] : LEGACY.specs[type];
        let w = rng.int(spec.min[0], spec.max[0]), h = rng.int(spec.min[1], spec.max[1]);
        if (tries >= 100) { w = spec.min[0]; h = spec.min[1]; }
        if (spec.elongated) {
          const along = rng.int(spec.min[0], spec.max[0]);
          if (tc.side === 0 || tc.side === 2) { w = along; h = Math.max(spec.min[1], hi - lo + 1); } else { h = along; w = Math.max(spec.min[1], hi - lo + 1); }
        }
        let x: number, y: number;
        if (tc.side === 0 || tc.side === 2) {
          if (h < hi - lo + 1) continue;
          x = tc.side === 0 ? st.x + st.w + 1 : st.x - 1 - w;
          y = rng.int(hi - h + 1, lo);
        } else {
          if (w < hi - lo + 1) continue;
          y = tc.side === 1 ? st.y + st.h + 1 : st.y - 1 - h;
          x = rng.int(hi - w + 1, lo);
        }
        if (!fits(x, y, w, h)) continue;
        other = mkRoom(type, x, y, w, h, st.id, 1);
      }
      if (!other) return fail('start door');
      conns.push({ a: st.id, b: other.id, cells, open: tc.open, axis: tc.side % 2 === 0 ? 'x' : 'z' });
      tplCosts.set(cells.join(','), tc.cost);
      connCount.set(st.id, (connCount.get(st.id) ?? 0) + 1);
      connCount.set(other.id, (connCount.get(other.id) ?? 0) + 1);
    }
  }
  let attempts = 0;
  while (rooms.length < target && attempts++ < 4000) {
    // prefer start room early and rooms with few connections (the original start room keeps its own doors)
    const parent = tpl
      ? rng.weighted(rooms, (r) => (r.type === 'secret' || r.type === 'start' ? 0 : 1 / (1 + (connCount.get(r.id) ?? 0) * 1.5)))
      : rooms.length < 3 ? rooms[0] : rng.weighted(rooms, (r) => (r.type === 'secret' ? 0 : 1 / (1 + (connCount.get(r.id) ?? 0) * 1.5)));
    const type: RoomType = tpl ? pickType(parent) : rng.weighted(TYPE_WEIGHTS, (t) => {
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
      // expanded maps: galleries 3 or 4 cells wide instead of 2-cell corridors
      const across = tpl ? rng.int(spec.min[1], spec.max[1]) : spec.min[1];
      if (side === 0 || side === 2) { w = along; h = across; } else { w = across; h = along; }
      if (rng.chance(0.3)) { const t = w; w = h; h = t; } // sometimes run alongside
    }
    let x = 0, y = 0;
    // expanded maps: rooms overlap their parent along at least 4 cells, room for a wide passage
    const minOv = tpl ? Math.min(4, side === 0 || side === 2 ? Math.min(h, parent.h) : Math.min(w, parent.w)) : 2;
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
    const narrow = isGallery(parent.type) || isGallery(type);
    // expanded maps open far more of their connections (they become colonnades, see below)
    c.open = parent.type !== 'start' && (tpl ? rng.chance(narrow ? 0.6 : 0.3) : narrow && rng.chance(0.45));
    conns.push(c);
    connCount.set(parent.id, (connCount.get(parent.id) ?? 0) + 1);
    connCount.set(room.id, 1);
  }
  if (rooms.length < cfg.minRooms) return fail("rooms " + rooms.length);
  if ((connCount.get(0) ?? 0) < 2) return fail("startconn");

  function connectRooms(a: Room, b: Room, side: number): { a: number; b: number; cells: number[]; open: boolean; axis: 'x' | 'z'; secret?: boolean } | null {
    // gap line between a and b
    let cells: number[] = [];
    let axis: 'x' | 'z';
    if (side === 0 || side === 2) {
      const gx = side === 0 ? a.x + a.w : a.x - 1;
      const lo = Math.max(a.y, b.y), hi = Math.min(a.y + a.h, b.y + b.h);
      const span = passageSpan(lo, hi);
      if (!span) return null;
      for (let i = 0; i < span[1]; i++) cells.push(idx(gx, span[0] + i));
      axis = 'x';
    } else {
      const gy = side === 1 ? a.y + a.h : a.y - 1;
      const lo = Math.max(a.x, b.x), hi = Math.min(a.x + a.w, b.x + b.w);
      const span = passageSpan(lo, hi);
      if (!span) return null;
      for (let i = 0; i < span[1]; i++) cells.push(idx(span[0] + i, gy));
      axis = 'z';
    }
    return { a: a.id, b: b.id, cells, open: false, axis };
  }
  /** [first cell, width] of a passage along a shared wall from lo to hi (exclusive), or null. */
  function passageSpan(lo: number, hi: number): [number, number] | null {
    const ov = hi - lo;
    if (!tpl) {
      if (ov < 2) return null;
      const width = Math.min(ov, rng.chance(cfg.wide) && ov >= 3 ? 3 : 2);
      return [rng.int(lo, hi - width), width];
    }
    // expanded maps: 3 to 5 cells (6 to 10 m), off the corners when the wall is long enough
    if (ov < 3) return null;
    const width = Math.min(ov <= 4 ? ov : ov - 2, rng.chance(cfg.wide) ? rng.int(4, 5) : 3);
    const inset = ov - width >= 2 ? 1 : 0;
    return [rng.int(lo + inset, hi - width - inset), width];
  }

  // loops: extra connections between adjacent rooms
  const connected = new Set(conns.map((c) => key(c.a, c.b)));
  function key(a: number, b: number) { return a < b ? a + ':' + b : b + ':' + a; }
  // rooms already joined by open passages (expanded maps open the loops inside one zone)
  const loopUF = rooms.map((r) => r.id);
  const loopFind = (a: number): number => (loopUF[a] === a ? a : (loopUF[a] = loopFind(loopUF[a])));
  if (tpl) for (const c of conns) if (c.open) loopUF[loopFind(c.b)] = loopFind(c.a);
  for (const a of rooms) {
    for (const b of rooms) {
      if (a.id >= b.id || connected.has(key(a.id, b.id))) continue;
      if (tpl && (a.type === 'start' || b.type === 'start')) continue;
      let side = -1;
      if (a.x + a.w + 1 === b.x) side = 0;
      else if (b.x + b.w + 1 === a.x) side = 2;
      else if (a.y + a.h + 1 === b.y) side = 1;
      else if (b.y + b.h + 1 === a.y) side = 3;
      if (side < 0) continue;
      const c = connectRooms(a, b, side);
      if (!c || !rng.chance(cfg.loop)) continue;
      if (tpl && loopFind(a.id) === loopFind(b.id)) c.open = true;
      conns.push(c);
      connected.add(key(a.id, b.id));
    }
  }

  // secret room
  {
    const candidates = rng.shuffle(rooms.filter((r) => r.depth >= 1 && !isGallery(r.type)));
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
      const merge = !!tpl && ra.type !== 'start' && rb.type !== 'start';
      // expanded maps: a tall arch (the beam sits under the lower ceiling), not a 4 m slot
      const lintel = merge ? Math.max(4, Math.min(ra.ceil || 6.5, rb.ceil || 6.5) - 0.8) : Math.min(ceil, 4);
      const open = merge ? [...c.cells, ...colonnade(c, ra, rb)] : c.cells;
      for (const cell of open) { cells[cell] = CELL_FLOOR; room[cell] = c.a; ceilH[cell] = lintel; }
      openings.push({ cells: open, a: c.a, b: c.b, axis: c.axis });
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
    const rolled = Math.min(2750, 750 + (depth - 1) * 250 + (rng.chance(0.4) ? 250 : 0));
    const cost = tplCosts.get(c.cells.join(',')) ?? rolled;
    doors.push({ id, cells: c.cells, cost, a: c.a, b: c.b, axis: c.axis, x: sx / c.cells.length, z: sz / c.cells.length, width: c.cells.length * CELL });
  }
  /**
   * The rest of the wall two openly connected rooms share, opened up: what was a doorway becomes a
   * colonnade, one pillar every four cells (3-cell / 6 m gaps), so the two rooms read as one space.
   */
  function colonnade(c: { cells: number[]; axis: 'x' | 'z' }, ra: Room, rb: Room): number[] {
    const out: number[] = [];
    const vertical = c.axis === 'x'; // the wall runs along z
    const line = vertical ? c.cells[0] % W : Math.floor(c.cells[0] / W);
    const lo = vertical ? Math.max(ra.y, rb.y) : Math.max(ra.x, rb.x);
    const hi = vertical ? Math.min(ra.y + ra.h, rb.y + rb.h) : Math.min(ra.x + ra.w, rb.x + rb.w);
    for (let k = lo; k < hi; k++) {
      const cell = vertical ? idx(line, k) : idx(k, line);
      if (c.cells.includes(cell) || cells[cell] !== CELL_SOLID) continue;
      if ((k - lo) % 4 === 3 && k < hi - 1) continue; // pillar
      out.push(cell);
    }
    return out;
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

  const props: PropDef[] = [];
  const entries: EntryDef[] = [];
  const cellCenter = (i: number): [number, number] => [(i % W + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL];
  /** Is the wall behind floor cell `cell` (direction d) a closed block a passage can be cut into? */
  const passageOk = (cell: number, d: number): boolean => {
    const x = cell % W + DIRS[d][0], y = Math.floor(cell / W) + DIRS[d][1];
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || cells[idx(x, y)] !== CELL_SOLID) return false;
    for (let k = 0; k < 4; k++) {
      if (k === (d + 2) % 4) continue;
      if (cells[idx(x + DIRS[k][0], y + DIRS[k][1])] !== CELL_SOLID) return false;
    }
    return true;
  };
  const addEntry = (r: Room, cell: number, d: number) => {
    const pocket = cell + DIRS[d][0] + DIRS[d][1] * W;
    cells[pocket] = CELL_ENTRY;
    room[pocket] = r.id;
    navBlock[pocket] = 1;
    floorH[pocket] = floorH[cell];
    ceilH[pocket] = ENTRY_H;
    const [cx, cz] = cellCenter(cell);
    entries.push({ id: entries.length, room: r.id, cell, pocket, x: cx + DIRS[d][0] * CELL / 2, z: cz + DIRS[d][1] * CELL / 2, nx: -DIRS[d][0], nz: -DIRS[d][1] });
    reserved[cell] = 1;
  };
  if (tpl) {
    // the original start room, stamped as it was: furniture, decoration and its two zombie openings
    const st = rooms[0];
    for (const tp of tpl.props) {
      const { dx, dy, rx, rz, ...rest } = tp;
      const cell = idx(st.x + dx, st.y + dy);
      props.push({ ...rest, id: props.length, x: st.x * CELL + rx, z: st.y * CELL + rz, room: st.id, cell });
      if (tp.solid) { navBlock[cell] = 1; reserved[cell] = 1; }
    }
    for (const o of tpl.openings) {
      const cell = idx(st.x + o.dx, st.y + o.dy);
      if (!passageOk(cell, o.d)) return fail('start passage');
      addEntry(st, cell, o.d);
    }
  }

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

  const map: MapData = {
    seed, seedText, w: W, h: H, cells, room, floorH, ceilH, stairDir, stairH0, stairH1, navBlock, doorAt,
    rooms, doors, openings, props, spawners: [], entries, lights: [], wallbuys: [], perks: [], boxSpots: [],
    pap: null as unknown as FeatureSpot, relic: null, secrets, playerStarts: [], zoneOfRoom, startRoom: 0,
  };

  /**
   * Same answer as isConnected(map) right after cell `i` was made solid or nav-blocked, but cheap:
   * once the map is known to be connected (every later change goes through this check), removing
   * one cell keeps it connected exactly when that cell's neighbours still reach each other.
   * Callers undo the change when this returns false, so a connected map stays connected.
   */
  let knownConnected = false;
  const stillConnected = (i: number): boolean => {
    if (knownConnected) return connectedWithout(map, i);
    return (knownConnected = isConnected(map));
  };

  // hall pillars (solid cells)
  const pillar = (i: number) => {
    if (reserved[i] || cells[i] !== CELL_FLOOR || navBlock[i]) return;
    cells[i] = CELL_SOLID;
    if (!stillConnected(i)) { cells[i] = CELL_FLOOR; return; }
    reserved[i] = 1;
  };
  for (const r of rooms) {
    if (tpl) continue;
    if (r.type !== 'hall') continue;
    const step = 3;
    for (let y = r.y + 2; y < r.y + r.h - 2; y += step) for (let x = r.x + 2; x < r.x + r.w - 2; x += step) pillar(idx(x, y));
  }
  if (tpl) for (const r of rooms) buildStructure(r);

  /** A free-standing post (steel column, broken wall...) on a cell: a solid prop; zombies route round the cell. */
  function post(i: number, kind: string, hx: number, hz: number, h: number, rot = 0): boolean {
    if (reserved[i] || cells[i] !== CELL_FLOOR || navBlock[i] || stairDir[i] >= 0) return false;
    navBlock[i] = 1;
    if (!stillConnected(i)) { navBlock[i] = 0; return false; }
    reserved[i] = 1;
    const quarter = Math.abs(Math.sin(rot)) > 0.7;
    addProp(kind, i, { hx: quarter ? hz : hx, hz: quarter ? hx : hz, h, solid: true, rot });
    return true;
  }

  /**
   * Lowers [x0,x1) x [y0,y1) of a room to `depth` (a lower floor under the room's ground level) and cuts
   * staircases down into it from the rim. A stair starts on the pit edge facing direction `side` (the
   * rim is that way), covers cells `at`..`at+w-1` along that edge and runs `len` cells into the pit.
   * Everything is undone when a cell is not plain floor or the map would split.
   */
  function sink(x0: number, y0: number, x1: number, y1: number, depth: number, stairs: { side: number; at: number; w: number }[], len: number, keep?: (x: number, y: number) => boolean): boolean {
    const pit: number[] = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (keep?.(x, y)) continue;
      const i = idx(x, y);
      if (cells[i] !== CELL_FLOOR || navBlock[i] || reserved[i]) return false;
      pit.push(i);
    }
    const steps: { i: number; dir: number; h0: number; h1: number }[] = [];
    for (const st of stairs) {
      for (let k = 0; k < len; k++) for (let j = 0; j < st.w; j++) {
        let x: number, y: number;
        if (st.side === 0) { x = x1 - 1 - k; y = st.at + j; }
        else if (st.side === 2) { x = x0 + k; y = st.at + j; }
        else if (st.side === 1) { y = y1 - 1 - k; x = st.at + j; }
        else { y = y0 + k; x = st.at + j; }
        steps.push({ i: idx(x, y), dir: st.side, h0: (depth * (k + 1)) / len, h1: (depth * k) / len });
      }
    }
    for (const i of pit) floorH[i] = depth;
    for (const s of steps) { stairDir[s.i] = s.dir; stairH0[s.i] = s.h0; stairH1[s.i] = s.h1; floorH[s.i] = (s.h0 + s.h1) / 2; }
    if (!isConnected(map)) {
      for (const i of pit) floorH[i] = 0;
      for (const s of steps) { stairDir[s.i] = -1; stairH0[s.i] = stairH1[s.i] = 0; floorH[s.i] = 0; }
      return false;
    }
    knownConnected = true;
    // landings: the rim cells at the top and the floor cells at the foot of every stair stay clear
    for (const s of steps) {
      reserved[s.i] = 1;
      const [ax, ay] = DIRS[s.dir];
      for (const n of [s.i + ax + ay * W, s.i - ax - ay * W]) if (stairDir[n] < 0) { reserved[n] = 1; }
    }
    return true;
  }

  function buildStructure(r: Room) {
    const along = r.w >= r.h; // long axis runs along x
    switch (r.type) {
      case 'grandhall': {
        // a monumental hall: a gallery three cells wide round a nave sunk 3.6 m below it, two grand
        // staircases down at the ends of the nave, piers on the gallery edge and the ruined monument
        // standing in the middle of the nave floor
        const g = 3, x0 = r.x + g, y0 = r.y + g, x1 = r.x + r.w - g, y1 = r.y + r.h - g;
        const sw = 4, len = 4;
        const stairs = along
          ? [{ side: 2, at: Math.floor((y0 + y1 - sw) / 2), w: sw }, { side: 0, at: Math.floor((y0 + y1 - sw) / 2), w: sw }]
          : [{ side: 3, at: Math.floor((x0 + x1 - sw) / 2), w: sw }, { side: 1, at: Math.floor((x0 + x1 - sw) / 2), w: sw }];
        const sunk = sink(x0, y0, x1, y1, -3.6, stairs, len);
        // piers along the inner edge of the gallery, every 4 cells, and at its corners
        const px0 = x0 - 1, py0 = y0 - 1, px1 = x1, py1 = y1;
        for (let x = px0; x <= px1; x += 4) { pillar(idx(x, py0)); pillar(idx(x, py1)); }
        for (let y = py0 + 4; y < py1; y += 4) { pillar(idx(px0, y)); pillar(idx(px1, y)); }
        pillar(idx(px1, py0)); pillar(idx(px1, py1)); pillar(idx(px0, py1));
        if (sunk) monument(r);
        break;
      }
      case 'pavilion': {
        // a hospital block on two floors: the upper floor is a walkway round the light well, the lower
        // floor 3.4 m down; a bridge crosses the well in the middle and each half has its own stairs
        const g = 3, x0 = r.x + g, y0 = r.y + g, x1 = r.x + r.w - g, y1 = r.y + r.h - g;
        const lenL = along ? x1 - x0 : y1 - y0, lenS = along ? y1 - y0 : x1 - x0;
        const len = 4, sw = 2;
        const bridge = lenL >= 10 && lenS >= len + 2;
        const b0 = (along ? x0 : y0) + Math.floor((lenL - 2) / 2); // first bridge cell along the long axis
        const keep = bridge ? (x: number, y: number) => { const t = along ? x : y; return t >= b0 && t < b0 + 2; } : undefined;
        const stairs: { side: number; at: number; w: number }[] = [];
        const lo = along ? x0 : y0, hi = along ? x1 : y1;
        const halves: [number, number][] = bridge ? [[lo, b0], [b0 + 2, hi]] : [[lo, hi]];
        halves.forEach(([a, b], k) => {
          const side = along ? (k ? 1 : 3) : (k ? 0 : 2);
          stairs.push({ side, at: Math.max(a + 1, Math.floor((a + b - sw) / 2)), w: sw });
        });
        if (halves.every(([a, b]) => b - a >= sw + 2)) sink(x0, y0, x1, y1, -3.4, stairs, len, keep);
        // columns on the walkway edge carry the roof over the well
        const px0 = x0 - 1, py0 = y0 - 1, px1 = x1, py1 = y1;
        for (let x = px0; x <= px1; x += 3) { pillar(idx(x, py0)); pillar(idx(x, py1)); }
        for (let y = py0 + 3; y < py1; y += 3) { pillar(idx(px0, y)); pillar(idx(px1, y)); }
        break;
      }
      case 'warehouse': {
        // steel stanchions on a 5-cell (10 m) grid: the bays of an industrial shed
        const step = 5;
        const ox = r.x + 2 + Math.floor(((r.w - 5) % step) / 2), oy = r.y + 2 + Math.floor(((r.h - 5) % step) / 2);
        for (let y = oy; y < r.y + r.h - 2; y += step) for (let x = ox; x < r.x + r.w - 2; x += step) post(idx(x, y), 'steel_column', 0.3, 0.3, r.ceil);
        break;
      }
      case 'ruins': {
        // the roof has caved in: open sky through two to four holes, the rubble under them
        const holes = rng.int(2, 4);
        for (let k = 0; k < holes; k++) {
          const hw = rng.int(2, 5), hh = rng.int(2, 4);
          const hx = rng.int(r.x + 1, r.x + r.w - 1 - hw), hy = rng.int(r.y + 1, r.y + r.h - 1 - hh);
          for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) {
            // ragged outline
            if ((x === hx || x === hx + hw - 1) && (y === hy || y === hy + hh - 1) && rng.chance(0.6)) continue;
            ceilH[idx(x, y)] = 0;
          }
        }
        // what is left of a partition wall: broken stubs of different heights across the short axis,
        // with gaps to get through
        const mid = along ? r.x + Math.floor(r.w / 2) + rng.int(-2, 2) : r.y + Math.floor(r.h / 2) + rng.int(-2, 2);
        const n = along ? r.h : r.w;
        for (let k = 1; k < n - 1; k++) {
          if (k % 4 === 2 || rng.chance(0.3)) continue; // gaps
          const i = along ? idx(mid, (along ? r.y : r.x) + k) : idx((along ? r.y : r.x) + k, mid);
          post(i, rng.chance(0.5) ? 'broken_wall' : 'broken_wall_low', 1, 0.3, rng.chance(0.5) ? 3.2 : 1.5, along ? Math.PI / 2 : 0);
        }
        // a couple of the roof girders came down with the roof
        for (let k = 0; k < 2; k++) {
          const i = idx(rng.int(r.x + 2, r.x + r.w - 3), rng.int(r.y + 2, r.y + r.h - 3));
          if (ceilH[i] === 0 || freeAround(i)) post(i, 'girder_fallen', 0.95, 0.35, 0.9, rng.pick([0, Math.PI / 2]) + rng.range(-0.25, 0.25));
        }
        break;
      }
      default:
        break;
    }
  }
  /** No solid cell or blocked cell in the 8 neighbours. */
  function freeAround(i: number): boolean {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = i + dx + dy * W;
      if ((dx || dy) && (cells[n] === CELL_SOLID || navBlock[n])) return false;
    }
    return true;
  }
  /** The ruined memorial in the middle of a great hall: 2x2 cells, visual model + one collider per cell. */
  function monument(r: Room) {
    const mx = r.x + Math.floor(r.w / 2) - 1, my = r.y + Math.floor(r.h / 2) - 1;
    const foot = [idx(mx, my), idx(mx + 1, my), idx(mx, my + 1), idx(mx + 1, my + 1)];
    if (!foot.every((i) => cells[i] === CELL_FLOOR && !navBlock[i] && !reserved[i] && stairDir[i] < 0 && floorH[i] === floorH[foot[0]])) return;
    const done: number[] = [];
    for (const i of foot) {
      navBlock[i] = 1;
      if (!stillConnected(i)) { navBlock[i] = 0; break; }
      done.push(i);
    }
    if (done.length < 4) { for (const i of done) navBlock[i] = 0; return; }
    for (const i of foot) {
      reserved[i] = 1;
      addProp('monument_block', i, { hx: 1, hz: 1, h: 4.2, solid: true });
    }
    addProp('monument', foot[0], { hx: 1.9, hz: 1.9, h: 4.2, solid: false, ox: CELL / 2, oz: CELL / 2, rot: rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) });
    for (const i of foot) markApproach(i); // keep a free walk around it
  }

  // helpers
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
    if (!stillConnected(i)) { navBlock[i] = 0; return false; }
    reserved[i] = 1;
    return true;
  };

  const featureRooms = rooms.filter((r) => r.type !== 'secret' && r.type !== 'corridor' && r.type !== 'undercroft');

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
  const setAside: number[] = [];
  {
    const used = new Set<number>();
    const start = rooms[0];
    const startWalls = tpl ? [] : rng.shuffle(wallCells(start));
    if (tpl) {
      for (const b of tpl.wallbuys) {
        const cell = idx(start.x + b.dx, start.y + b.dy);
        used.add(cell);
        hangWallBuy(b.weapon, cell, b.d, start);
      }
    } else for (const w of WALLBUY_START) {
      const s = startWalls.find(([c]) => !used.has(c));
      if (!s) break;
      used.add(s[0]);
      hangWallBuy(w, s[0], s[1], start);
    }
    // the classic line's draw (see WALLBUY_CLASSIC_DRAW): the order of its weapons, then one wall cell per feature room
    rng.shuffle(new Array(WALLBUY_CLASSIC_DRAW).fill(0));
    const rs = rng.shuffle(featureRooms.filter((r) => r.type !== 'start'));
    const drawn: [number, number, Room][] = [];
    for (const r of rs) {
      if (drawn.length >= WALLBUY_CLASSIC_DRAW) break;
      const s = rng.shuffle(wallCells(r)).find(([c]) => !used.has(c));
      if (!s) continue;
      used.add(s[0]);
      reserved[s[0]] = 1;
      drawn.push([s[0], s[1], r]);
    }
    // the original-size map (only the source of the start room) hangs its classic commons on the first cells drawn; the
    // expanded map frees them again once everything else is placed and hangs its weapons by progression (see the end)
    if (!tpl) WALLBUY_COMMON.forEach((w, i) => { if (drawn[i]) hangWallBuy(w, drawn[i][0], drawn[i][1], drawn[i][2]); });
    else setAside.push(...drawn.map(([c]) => c));
  }
  function hangWallBuy(weapon: string, cell: number, d: number, r: Room) {
    const [cx, cz] = cellCenter(cell);
    map.wallbuys.push({
      id: map.wallbuys.length, weapon, room: r.id, cell,
      x: cx + DIRS[d][0] * (CELL / 2 - 0.02), y: 1.55, z: cz + DIRS[d][1] * (CELL / 2 - 0.02),
      nx: -DIRS[d][0], nz: -DIRS[d][1],
    });
    reserved[cell] = 1;
  }

  // zombie entries: barricaded passages cut into the walls, spread over every side of each room
  if (tpl) for (const r of rooms) {
    if (r.type === 'secret' || r.type === 'start') continue;
    const area = r.w * r.h;
    const count = isGallery(r.type) ? 1 : r.type === 'small' || r.type === 'ward' || r.type === 'morgue' ? 2 : Math.min(r.type === 'grandhall' ? 6 : 5, 2 + Math.floor(area / 70));
    const cand = rng.shuffle(wallCells(r)).filter(([cell, d]) => passageOk(cell, d));
    const perSide = [0, 0, 0, 0];
    const chosen: number[] = [];
    while (chosen.length < count) {
      // the next one goes on the wall facing the least used direction, away from the others
      let best: [number, number] | null = null, bestScore = -Infinity;
      for (const [cell, d] of cand) {
        if (reserved[cell] || !passageOk(cell, d)) continue;
        let near = Infinity;
        for (const c of chosen) near = Math.min(near, Math.abs((c % W) - (cell % W)) + Math.abs(Math.floor(c / W) - Math.floor(cell / W)));
        if (near < 4) continue;
        const score = -perSide[d] * 10 + Math.min(near, 12);
        if (score > bestScore) { bestScore = score; best = [cell, d]; }
      }
      if (!best) break;
      chosen.push(best[0]);
      perSide[best[1]]++;
      addEntry(r, best[0], best[1]);
      markApproach(best[0]);
    }
    // crawlers still travel through ventilation ducts
    if (r.type === 'morgue' || r.type === 'undercroft' || (r.type !== 'corridor' && rng.chance(0.3))) {
      const v = rng.shuffle(wallCells(r))[0];
      if (v) {
        const [cell, d] = v;
        const [cx, cz] = cellCenter(cell);
        map.spawners.push({ id: map.spawners.length, room: r.id, cell, kind: 'vent', x: cx + DIRS[d][0] * (CELL / 2), z: cz + DIRS[d][1] * (CELL / 2), nx: -DIRS[d][0], nz: -DIRS[d][1] });
        reserved[cell] = 1;
      }
    }
  }
  else for (const r of rooms) {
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
  for (const r of rooms) {
    if (!tpl) placeProps(r);
    else if (r.type !== 'start') { furnish(r); placeProps(r); }
  }
  function addProp(kind: string, cell: number, opts: { hx: number; hz: number; h: number; solid: boolean; rot?: number; ox?: number; oz?: number; y?: number; breakable?: boolean }) {
    const [cx, cz] = cellCenter(cell);
    props.push({
      id: props.length, kind, x: cx + (opts.ox ?? 0), z: cz + (opts.oz ?? 0), y: opts.y ?? floorH[cell], rot: opts.rot ?? 0,
      hx: opts.hx, hz: opts.hz, h: opts.h, solid: opts.solid, room: room[cell], cell, breakable: !!opts.breakable, variant: rng.int(0, 3),
    });
  }
  /** Off the band along the walls of a large room, with nothing solid around it: it can be circled. */
  function freeStanding(r: Room, cell: number): boolean {
    const x = cell % W, y = Math.floor(cell / W);
    if (Math.min(r.w, r.h) >= 6 && (x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      const inside = nx >= r.x && ny >= r.y && nx < r.x + r.w && ny < r.y + r.h;
      const n = idx(nx, ny);
      if (navBlock[n] || (inside && cells[n] === CELL_SOLID)) return false;
      // not at the edge of a drop (the railing of a gallery) nor at the foot or head of a stair
      if (cells[n] !== CELL_SOLID && (stairDir[n] >= 0 || Math.abs(floorH[n] - floorH[cell]) > 0.5)) return false;
    }
    return true;
  }
  /**
   * Furniture that belongs against the walls of the expanded map's rooms: hospital beds with their head
   * to the wall, cold chambers, racking, sealed doors' gurneys. Each piece takes one wall cell and is
   * pushed back against the wall; a free cell is left between pieces.
   */
  function furnish(r: Room) {
    const plan: Record<string, { kind: string; ext: [number, number, number]; depth: number; gap: number; max: number }[]> = {
      ward: [{ kind: 'bed', ext: [0.5, 0.95, 0.95], depth: 0.95, gap: 2, max: 10 }],
      pavilion: [{ kind: 'bed', ext: [0.5, 0.95, 0.95], depth: 0.95, gap: 2, max: 6 }],
      morgue: [{ kind: 'morgue_drawers', ext: [0.95, 0.5, 2.2], depth: 0.5, gap: 1, max: 4 }],
      warehouse: [{ kind: 'shelf', ext: [0.95, 0.45, 2.6], depth: 0.45, gap: 1, max: 8 }],
      undercroft: [{ kind: 'gurney_wall', ext: [0.95, 0.4, 0.9], depth: 0.4, gap: 4, max: 2 }],
    };
    for (const it of plan[r.type] ?? []) {
      let n = 0;
      const taken: number[] = [];
      for (const [cell, d] of rng.shuffle(wallCells(r))) {
        if (n >= it.max) break;
        if (taken.some((c) => Math.abs((c % W) - (cell % W)) + Math.abs(Math.floor(c / W) - Math.floor(cell / W)) <= it.gap)) continue;
        // not next to a doorway, an entry or a machine
        let clear = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const q = cell + dx + dy * W;
          if (navBlock[q] || cells[q] === CELL_DOOR || cells[q] === CELL_ENTRY) clear = false;
        }
        if (!clear) continue;
        if (!blockCell(cell)) continue;
        taken.push(cell);
        n++;
        const rot = Math.atan2(-DIRS[d][0], -DIRS[d][1]); // front faces into the room
        const quarter = Math.abs(Math.sin(rot)) > 0.7;
        const off = CELL / 2 - it.depth - 0.05;
        const [ex, ez, eh] = it.ext;
        addProp(it.kind, cell, { hx: quarter ? ez : ex, hz: quarter ? ex : ez, h: eh, solid: true, rot, ox: DIRS[d][0] * off, oz: DIRS[d][1] * off });
      }
    }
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
      atrium: ['rubble_big', 'barricade', 'rubble_big', 'crates', 'barrels'],
      grandhall: ['pew', 'rubble_big', 'pew', 'urn', 'barricade'],
      warehouse: ['press', 'lathe', 'pallet_stack', 'cable_reel', 'crates', 'barrels'],
      ward: ['gurney', 'med_cart'],
      pavilion: ['bed_free', 'gurney', 'med_cart', 'op_table', 'barricade'],
      ruins: ['rubble_big', 'tank', 'burnt_machine', 'rubble_big', 'barrels', 'burnedcar'],
      undercroft: [],
      morgue: ['autopsy', 'gurney', 'autopsy'],
    };
    const kinds = solidKinds[r.type];
    // expanded maps: fewer, free-standing obstacles (cover to fight around, not walls of junk)
    const columned = r.type === 'hall' || r.type === 'atrium' || r.type === 'grandhall' || r.type === 'warehouse' || r.type === 'pavilion' || ((r.type === 'depot' || r.type === 'garage') && area >= 150);
    const maxSolid = kinds.length ? Math.floor(area / (tpl ? (columned ? 20 : 14) : r.type === 'depot' ? 7 : 10)) : 0;
    let placed = 0;
    for (const cell of interior) {
      if (placed >= maxSolid) break;
      if (floorH[cell] !== 0 && r.type !== 'stairwell' && !(tpl && floorH[cell] < 0)) continue;
      if (tpl && !freeStanding(r, cell)) continue;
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
        pew: [0.95, 0.4, 1.0], urn: [0.55, 0.55, 1.7], press: [0.9, 0.8, 2.9], lathe: [0.95, 0.5, 1.3], cable_reel: [0.7, 0.55, 1.4],
        med_cart: [0.5, 0.35, 1.05], bed_free: [0.5, 0.95, 0.95], op_table: [0.95, 0.4, 1.0], tank: [0.8, 0.8, 2.6],
        burnt_machine: [0.9, 0.7, 1.8], autopsy: [0.95, 0.45, 0.95],
      };
      const [ex, ez, eh] = ext[kind] ?? [0.8, 0.8, 1];
      addProp(kind, cell, { hx: quarter ? ez : ex, hz: quarter ? ex : ez, h: eh, solid: true, rot, breakable: kind === 'crates' || kind === 'barricade' || kind === 'pallet_stack' });
    }
    // decorative props (non-blocking)
    const decoKinds: Record<RoomType, string[]> = {
      start: ['debris', 'papers', 'blood'], corridor: ['debris', 'papers', 'puddle', 'blood'], tunnel: ['puddle', 'debris', 'puddle'],
      small: ['papers', 'chair', 'debris'], hall: ['debris', 'puddle', 'blood', 'papers'], depot: ['debris', 'box_small', 'pallet'],
      lab: ['papers', 'chair', 'blood', 'box_small'], garage: ['oil', 'tire', 'debris'], yard: ['deadgrass', 'deadgrass', 'debris', 'puddle', 'deadgrass'],
      stairwell: ['debris', 'papers'], secret: ['papers', 'blood'], atrium: ['debris', 'papers', 'blood', 'puddle', 'debris'],
      grandhall: ['debris', 'papers', 'blood', 'puddle', 'debris', 'leaves'],
      warehouse: ['oil', 'debris', 'pallet', 'box_small', 'chain_pile', 'oil'],
      ward: ['papers', 'blood', 'iv_stand', 'wheelchair', 'debris', 'iv_stand'],
      pavilion: ['papers', 'blood', 'iv_stand', 'wheelchair', 'debris'],
      ruins: ['debris', 'debris', 'scorch', 'puddle', 'deadgrass', 'scorch'],
      undercroft: ['puddle', 'debris', 'blood', 'papers', 'wheelchair', 'puddle'],
      morgue: ['blood', 'puddle', 'drain', 'papers', 'bodybag'],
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
    grand: 0xffc98a, industrial: 0xffe0b0, hospital: 0xd6f2e6, ruin: 0xffb070, underground: 0xc4e4d4, school: 0xe6eef8, campus: 0xffc27a,
  };
  for (const r of rooms) {
    if (tpl && r.type === 'start') {
      for (const { rx, rz, ...l } of tpl.lights) map.lights.push({ ...l, x: r.x * CELL + rx, z: r.y * CELL + rz, room: r.id });
      continue;
    }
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
    if (tpl) { lightRoom(r, color); continue; }
    // expanded maps: big rooms get sparser lamps hanging from the high ceiling, more dead ones and a
    // dark quarter, so they read as vast, half lit spaces instead of evenly lit boxes
    const big = !!tpl && r.w * r.h >= 150;
    const spacing = r.type === 'secret' ? 2 : big ? 4 : 3;
    const darkQ = big ? rng.int(0, 3) : -1;
    const offx = Math.floor((r.w % spacing) / 2) + (spacing > 2 ? 1 : 0);
    const offy = Math.floor((r.h % spacing) / 2) + (spacing > 2 ? 1 : 0);
    for (let y = r.y + Math.min(offy, r.h - 1); y < r.y + r.h; y += spacing) {
      for (let x = r.x + Math.min(offx, r.w - 1); x < r.x + r.w; x += spacing) {
        const i = idx(x, y);
        if (cells[i] === CELL_SOLID) continue;
        const [cx, cz] = cellCenter(i);
        const kind: LightDef['kind'] = r.theme === 'emergency' ? 'emergency' : r.type === 'tunnel' || r.type === 'corridor' ? 'tube' : 'panel';
        const inDark = darkQ >= 0 && (x < r.x + r.w / 2 ? 0 : 1) + (y < r.y + r.h / 2 ? 0 : 2) === darkQ;
        const dead = big ? rng.chance(inDark ? 0.75 : 0.18) : rng.chance(0.12);
        map.lights.push({
          x: cx, y: tpl ? Math.min(r.ceil - 0.08, 6.2) : r.ceil - 0.08, z: cz, color, intensity: dead ? 0 : 1, room: r.id, kind,
          flicker: rng.chance(r.theme === 'emergency' ? 0.4 : 0.2) ? rng.range(0.25, 1) : 0,
        });
      }
    }
  }

  /**
   * Expanded-map lighting, by room: chandeliers over a great hall's nave, high-bay lamps between a
   * warehouse's columns, flickering tubes in the hospital, work lamps in the ruins (none under the
   * open roof), and in the underground mostly dead tubes with the odd red emergency lamp. Every big
   * room keeps a dark quarter.
   */
  function lightRoom(r: Room, color: number) {
    const area = r.w * r.h;
    const big = area >= 150;
    const darkQ = big ? rng.int(0, 3) : -1;
    const quarter = (x: number, y: number) => (x < r.x + r.w / 2 ? 0 : 1) + (y < r.y + r.h / 2 ? 0 : 2);
    let spacing = 3, kind: LightDef['kind'] = 'panel', y = Math.min(r.ceil - 0.08, 6.2), deadP = 0.12, flickP = 0.2;
    switch (r.type) {
      case 'grandhall': {
        // chandeliers hung over the nave in two rows, lit warm; the rest of the hall is in shadow
        const cx0 = r.x + 5, cx1 = r.x + r.w - 6, cy0 = r.y + 5, cy1 = r.y + r.h - 6;
        const nx = Math.max(2, Math.round((cx1 - cx0) / 5) + 1);
        for (let k = 0; k < nx; k++) for (const yy of [cy0, cy1]) {
          const x = Math.round(cx0 + ((cx1 - cx0) * k) / (nx - 1));
          const i = idx(x, yy);
          if (cells[i] === CELL_SOLID) continue;
          const dead = rng.chance(quarter(x, yy) === darkQ ? 0.8 : 0.15);
          const [lx, lz] = cellCenter(i);
          addProp('chandelier', i, { hx: 0.8, hz: 0.8, h: 1.2, solid: false, y: 6.4, rot: rng.range(0, Math.PI) });
          map.lights.push({ x: lx, y: 6.6, z: lz, color, intensity: dead ? 0 : 1, room: r.id, kind: 'lamp', flicker: rng.chance(0.25) ? rng.range(0.2, 0.7) : 0 });
        }
        // wall lamps along the gallery
        spacing = 6; y = 4.2; deadP = 0.4; flickP = 0.3; kind = 'lamp';
        break;
      }
      case 'warehouse': spacing = 5; y = r.ceil - 2.4; deadP = 0.25; flickP = 0.15; break;
      case 'pavilion': spacing = 4; y = 6.2; deadP = 0.3; flickP = 0.35; kind = 'tube'; break;
      case 'ward': spacing = 3; y = r.ceil - 0.08; deadP = 0.35; flickP = 0.45; kind = 'tube'; break;
      case 'ruins': spacing = 5; y = r.ceil - 1.6; deadP = 0.45; flickP = 0.35; kind = 'lamp'; break;
      case 'undercroft': spacing = 3; y = r.ceil - 0.08; deadP = 0.5; flickP = 0.5; kind = 'tube'; break;
      case 'morgue': spacing = 3; y = r.ceil - 0.08; deadP = 0.35; flickP = 0.5; kind = 'tube'; break;
    }
    const offx = Math.floor((r.w % spacing) / 2) + 1, offy = Math.floor((r.h % spacing) / 2) + 1;
    for (let yy = r.y + Math.min(offy, r.h - 1); yy < r.y + r.h; yy += spacing) {
      for (let x = r.x + Math.min(offx, r.w - 1); x < r.x + r.w; x += spacing) {
        const i = idx(x, yy);
        if (cells[i] === CELL_SOLID || ceilH[i] === 0) continue;
        // great hall: only along the gallery, the nave has its chandeliers
        if (r.type === 'grandhall' && floorH[i] < 0) continue;
        const [cx, cz] = cellCenter(i);
        const red = (r.type === 'undercroft' || r.type === 'morgue') && rng.chance(0.12);
        const dead = rng.chance(quarter(x, yy) === darkQ ? 0.75 : deadP);
        map.lights.push({
          x: cx, y, z: cz, color: red ? 0xff2a1a : color, intensity: dead ? 0 : 1, room: r.id, kind: red ? 'emergency' : kind,
          flicker: rng.chance(flickP) ? rng.range(0.25, 1) : 0,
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

  // scrap-line wall buys (own random stream): the guns a map sells. The original-size map hangs them here on free wall
  // cells (the early ones in its start room); the expanded map hangs its share by progression below.
  const scrapPicks: string[] = [];
  {
    const side = new Rng((seed ^ 0x3c0ffee5) >>> 0);
    const early = side.shuffle(SCRAP_IDS.filter((w) => !WEAPONS[w].wallRound || WEAPONS[w].wallRound! <= 1));
    const late = side.shuffle(SCRAP_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) > 1));
    let picks = [...early.slice(0, WALLBUY_SCRAP_EARLY), ...side.shuffle([...early.slice(WALLBUY_SCRAP_EARLY), ...late]).slice(0, WALLBUY_SCRAP_SLOTS - WALLBUY_SCRAP_EARLY)];
    // The expanded map copies the start room from the original one, scrap guns included: those stay as they
    // are (the start room must come out exactly as before) and only the rest of the line is hung here, never
    // in the copied start room.
    const scrap = SCRAP_IDS as readonly string[];
    const have = tpl ? map.wallbuys.filter((b) => scrap.includes(b.weapon)) : [];
    let earlyLeft = WALLBUY_SCRAP_EARLY - have.filter((b) => !WEAPONS[b.weapon].wallRound || WEAPONS[b.weapon].wallRound! <= 1).length;
    if (tpl) {
      const own = new Set(have.map((b) => b.weapon));
      const e2 = early.filter((w) => !own.has(w)), l2 = late.filter((w) => !own.has(w));
      earlyLeft = Math.max(0, earlyLeft);
      picks = [...e2.slice(0, earlyLeft), ...side.shuffle([...e2.slice(earlyLeft), ...l2])].slice(0, Math.max(0, WALLBUY_SCRAP_SLOTS - have.length));
    } else earlyLeft = WALLBUY_SCRAP_EARLY;
    if (tpl) scrapPicks.push(...picks);
    else {
      const taken = new Set(map.wallbuys.map((b) => b.room));
      // the early ones go to the start room (or the rooms next to it), the rest to rooms without a wall buy first
      const byDepth = [...rooms].filter((r) => r.type !== 'secret').sort((a, b) => a.depth - b.depth);
      const others = side.shuffle(featureRooms.filter((r) => r.type !== 'start'));
      others.sort((a, b) => (taken.has(a.id) ? 1 : 0) - (taken.has(b.id) ? 1 : 0));
      let oi = 0;
      for (let k = 0; k < picks.length; k++) {
        const order = k < earlyLeft ? byDepth : [...others.slice(oi), ...others.slice(0, oi), ...byDepth];
        for (const r of order) {
          const cand = side.shuffle(wallCells(r)).filter(([c]) => !props.some((pr) => pr.cell === c && pr.solid));
          if (!cand.length) continue;
          hangWallBuy(picks[k], cand[0][0], cand[0][1], r);
          if (k >= earlyLeft) oi = (others.indexOf(r) + 1) % Math.max(1, others.length);
          break;
        }
      }
    }
  }

  // experimental-line wall buys (own random stream): the guns a map sells, hung by progression below. Only on the map
  // that is played (the original-size one is just the source of the start room, which never carries one).
  const labPicks: string[] = [];
  if (tpl) {
    const side = new Rng((seed ^ 0x1abc0de5) >>> 0);
    // at least one of the cheaper ones (round 3) so the line opens early in a run
    const cheap = side.shuffle(UNCOMMON_IDS.filter((w) => (WEAPONS[w].wallRound ?? 1) <= 3));
    const rest = side.shuffle(UNCOMMON_IDS.filter((w) => !cheap.slice(0, 1).includes(w)));
    labPicks.push(...[cheap[0], ...rest].slice(0, WALLBUY_LAB_SLOTS));
  }

  // Wall weapons by progression (see WALLBUY_INITIAL_DOORS), on wall cells nothing else took, with their own random stream:
  // commons in the rooms behind the first door, uncommons one per room beyond them, spread over the zones from the nearest
  // to the deepest, the cheaper / earlier ones nearer the start. The start room keeps what it brought from the original map.
  if (tpl) {
    for (const c of setAside) reserved[c] = 0;
    const side = new Rng((seed ^ 0x2b0a5e11) >>> 0);
    const depth = doorDepth(map);
    const held = (r: Room) => map.wallbuys.filter((b) => b.room === r.id).length;
    const hangable = (r: Room) => r.type !== 'secret' && r.type !== 'start' && Number.isFinite(depth[r.id]);
    // rooms before galleries, emptier walls first
    const order = (rs: Room[]) => side.shuffle([...rs]).sort((a, b) => (isGallery(a.type) ? 1 : 0) - (isGallery(b.type) ? 1 : 0) || held(a) - held(b));
    const hangIn = (w: string, r: Room): boolean => {
      const s = side.shuffle(wallCells(r)).find(([c]) => !props.some((pr) => pr.cell === c && pr.solid));
      if (!s) return false;
      hangWallBuy(w, s[0], s[1], r);
      return true;
    };
    const deepest = Math.max(0, ...rooms.filter(hangable).map((r) => depth[r.id]));
    const commons = [...WALLBUY_COMMON.filter((w) => !map.wallbuys.some((b) => b.weapon === w)), ...scrapPicks];
    for (const w of commons) {
      // the initial area; the next ring only if its walls are full
      for (let ring = WALLBUY_INITIAL_DOORS; ring <= deepest; ring++) {
        const rs = rooms.filter((r) => hangable(r) && depth[r.id] <= ring && (ring === WALLBUY_INITIAL_DOORS || depth[r.id] === ring));
        if (order(rs).some((r) => hangIn(w, r))) break;
      }
    }
    const uncommons = [...WALLBUY_UNCOMMON_EXTRA, ...labPicks]
      .sort((a, b) => (WEAPONS[a].wallRound ?? 1) - (WEAPONS[b].wallRound ?? 1) || WEAPONS[a].wallCost! - WEAPONS[b].wallCost!);
    const later = rooms.filter((r) => hangable(r) && depth[r.id] > WALLBUY_INITIAL_DOORS);
    const zones = side.shuffle([...new Set(later.map((r) => zoneOfRoom[r.id]))]);
    zones.sort((a, b) => depth[later.find((r) => zoneOfRoom[r.id] === a)!.id] - depth[later.find((r) => zoneOfRoom[r.id] === b)!.id]);
    const usedZones = new Set<number>(), usedRooms = new Set<number>();
    uncommons.forEach((w, i) => {
      // evenly spaced over the zones in depth order; the nearest free zone when that one has no wall left
      const target = Math.floor(((i + 0.5) * zones.length) / uncommons.length);
      const tries = zones.map((z, j) => [z, j] as const)
        .sort((a, b) => (usedZones.has(a[0]) ? 1 : 0) - (usedZones.has(b[0]) ? 1 : 0) || Math.abs(a[1] - target) - Math.abs(b[1] - target));
      for (const [z] of tries) {
        const r = order(later.filter((q) => zoneOfRoom[q.id] === z && !usedRooms.has(q.id))).find((q) => hangIn(w, q));
        if (!r) continue;
        usedZones.add(z); usedRooms.add(r.id);
        break;
      }
    });
  }

  return map;
}

/**
 * How many doors a party has to buy to reach each room from the start room (rooms joined by openings share a zone, so
 * they share a count). Rooms no door leads to (the secret rooms) get Infinity.
 */
export function doorDepth(m: Pick<MapData, 'rooms' | 'doors' | 'zoneOfRoom' | 'startRoom'>): number[] {
  const z0 = m.zoneOfRoom[m.startRoom];
  const dist = new Map<number, number>([[z0, 0]]);
  const queue = [z0];
  while (queue.length) {
    const z = queue.shift()!;
    for (const d of m.doors) {
      const za = m.zoneOfRoom[d.a], zb = m.zoneOfRoom[d.b];
      const next = za === z ? zb : zb === z ? za : -1;
      if (next < 0 || dist.has(next)) continue;
      dist.set(next, dist.get(z)! + 1);
      queue.push(next);
    }
  }
  return m.rooms.map((r) => dist.get(m.zoneOfRoom[r.id]) ?? Infinity);
}

/** True when every non-solid cell is reachable from the start room (doors/secret walls treated as passable). */
export function isConnected(m: MapData): boolean {
  const reach = floodFrom(m, true);
  for (let i = 0; i < m.cells.length; i++) {
    if (m.cells[i] !== CELL_SOLID && !m.navBlock[i] && !reach[i]) return false;
  }
  return true;
}

/**
 * Equals isConnected(m) for a map that was connected before cell `i` was just made solid or
 * nav-blocked. Every path through `i` entered and left it via two of its neighbours, so the map
 * stays connected iff the neighbours `i` was linked to still reach each other; a search from one
 * of them usually finds the others within a few cells instead of flooding the whole map.
 */
export function connectedWithout(m: MapData, i: number): boolean {
  const W = m.w, H = m.h;
  const x = i % W, y = (i / W) | 0;
  // the cell floodFrom starts at may be `i` itself: leave that case to the full check
  const r0 = m.rooms[0];
  if (m.playerStarts.length || (x >= r0.x && x < r0.x + r0.w && y >= r0.y && y < r0.y + r0.h)) return isConnected(m);
  const linked = (c: number, cx: number, cy: number, dx: number, dz: number): number => {
    const nx = cx + dx, ny = cy + dz;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return -1;
    const n = ny * W + nx;
    if (m.cells[n] === CELL_SOLID || m.navBlock[n]) return -1;
    if (Math.abs(edgeHeight(m, c, dx, dz) - edgeHeight(m, n, -dx, -dz)) > 0.6) return -1;
    return n;
  };
  const targets: number[] = [];
  for (const [dx, dz] of DIRS) {
    const n = linked(i, x, y, dx, dz);
    if (n >= 0) targets.push(n);
  }
  if (targets.length < 2) return true;
  const seen = new Set<number>([targets[0]]);
  let left = targets.length - 1;
  const q = [targets[0]];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dz] of DIRS) {
      const n = linked(c, cx, cy, dx, dz);
      if (n < 0 || seen.has(n)) continue;
      seen.add(n);
      if (targets.includes(n) && --left === 0) return true;
      q.push(n);
    }
  }
  return false;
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
  for (const e of m.entries) if (!reach[e.cell]) errors.push('entry unreachable');
  for (const [x, z] of m.playerStarts) usable(x, z, 'player start');
  if (m.perks.length < PERK_IDS.length) errors.push('missing perks');
  const ways: { room: number }[] = m.entries.length ? m.entries : m.spawners;
  if (ways.filter((s) => m.zoneOfRoom[s.room] === m.zoneOfRoom[m.startRoom]).length < 2) errors.push('start zone needs spawners');
  // start zone must have a purchasable exit
  if (!m.doors.some((d) => m.zoneOfRoom[d.a] === m.zoneOfRoom[0] || m.zoneOfRoom[d.b] === m.zoneOfRoom[0])) errors.push('start zone has no door');
  return { ok: errors.length === 0, errors };
}
