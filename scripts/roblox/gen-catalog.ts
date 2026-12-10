/**
 * Generates the Luau data modules of the Roblox version from the TypeScript source of truth (src/shared):
 *   roblox/src/shared/Generated/Weapons.lua   the whole arsenal (stats, rarities, families, rules)
 *   roblox/src/shared/Generated/Original.lua  survivors, economy (POINTS), perks, player limits
 *   roblox/src/shared/Generated/Maps.lua      map ids / names / descriptions + a compact top-down preview
 *   roblox/src/shared/Generated/Finishes.lua  the weapon finishes (gunMaterials.ts FINISH)
 * and the full-resolution map previews as PNG (roblox/assets/images/) for upload as Roblox images.
 *
 *   npx tsx scripts/roblox/gen-catalog.ts          (npm run roblox:catalog)
 *   npx tsx scripts/roblox/gen-catalog.ts --check  fails if the committed files are out of date
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import {
  WEAPONS, WEAPON_IDS, REVOLVER_IDS, PISTOL_IDS, EXPANSION_IDS, SCRAP_IDS, UNCOMMON_IDS, FAMILY_LABEL, RARITY_COLOR, RARITY_LABEL,
  TIER_MULT, TIER_COST, MYSTERY_BOX_COST, MELEE_DAMAGE, MELEE_RANGE, MELEE_COOLDOWN, GRENADE_DAMAGE, GRENADE_RADIUS, GRENADE_FUSE, MAX_GRENADES,
  startingWeapon, type WeaponCategory,
} from '../../src/shared/weapons';
import { CHARACTERS, MAX_PLAYERS, POINTS, MAX_WEAPONS, BASE_HP } from '../../src/shared/constants';
import { PERKS } from '../../src/shared/perks';
import { MAP_IDS, MAP_INFO, DEFAULT_MAP, type MapId } from '../../src/shared/maps';
import { CELL_DOOR, CELL_ENTRY, CELL_SECRET, CELL_SOLID, generateMap, type MapData } from '../../src/shared/mapgen';
import { FENCE, GROUND, generateSchool } from '../../src/shared/school';
import { FINISH } from '../../src/client/render/gunMaterials';
import { luauModule } from './luau';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'roblox/src/shared/Generated');
const IMG = join(ROOT, 'roblox/assets/images');
const check = process.argv.includes('--check');

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** Category labels shown in the menus (the game classifies weapons by `category`). */
const CATEGORY_ORDER: WeaponCategory[] = ['pistol', 'smg', 'ar', 'shotgun', 'sniper', 'lmg', 'special'];
const CATEGORY_LABEL: Record<WeaponCategory, string> = {
  pistol: 'Pistolas e revólveres', smg: 'Submetralhadoras', ar: 'Fuzis e rifles', shotgun: 'Shotguns', sniper: 'Rifles de precisão',
  lmg: 'Metralhadoras', special: 'Especiais',
};

// --------------------------------------------------------------------------------------------- weapons
const weapons = {
  Order: WEAPON_IDS,
  Weapons: WEAPONS,
  Revolvers: REVOLVER_IDS,
  Pistols: PISTOL_IDS,
  Expansion: EXPANSION_IDS,
  Scrap: SCRAP_IDS,
  Uncommon: UNCOMMON_IDS,
  CategoryOrder: CATEGORY_ORDER,
  CategoryLabel: CATEGORY_LABEL,
  FamilyLabel: FAMILY_LABEL,
  RarityOrder: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
  RarityColor: RARITY_COLOR,
  RarityLabel: RARITY_LABEL,
  TierMult: TIER_MULT,
  TierCost: TIER_COST,
  MysteryBoxCost: MYSTERY_BOX_COST,
  Melee: { damage: MELEE_DAMAGE, range: MELEE_RANGE, cooldown: MELEE_COOLDOWN },
  Grenade: { damage: GRENADE_DAMAGE, radius: GRENADE_RADIUS, fuse: GRENADE_FUSE, max: MAX_GRENADES },
  StartingWeapon: Object.fromEntries(CHARACTERS.map((c) => [c.id, startingWeapon(c.id)])),
  DefaultStartingWeapon: 'warden',
};

// --------------------------------------------------------------------------------------------- original game data
const original = {
  Characters: CHARACTERS.map((c) => ({ id: c.id, name: c.name, role: c.role, color: hex(c.color), accent: hex(c.accent) })),
  MaxPlayers: MAX_PLAYERS,
  MaxWeapons: MAX_WEAPONS,
  BaseHp: BASE_HP,
  Points: POINTS,
  Perks: Object.fromEntries(Object.entries(PERKS).map(([k, p]) => [k, { id: p.id, name: p.name, desc: p.desc, cost: p.cost, color: p.css }])),
  /** Records kept by the original (prefs.ts loadRecords): best round, best kills, matches played. */
  RecordFields: ['bestRound', 'bestKills', 'games'],
  /** Defaults of the original settings (prefs.ts DEFAULT_PREFS) and their ranges. */
  Prefs: {
    sensitivity: { default: 1, min: 0.2, max: 3 }, fov: { default: 80, min: 65, max: 105 }, volume: { default: 0.8, min: 0, max: 1 },
    ambience: { default: 0.6, min: 0, max: 1 }, soundtrack: { default: 0.7, min: 0, max: 1 }, quality: { default: 1, min: -1, max: 2 },
  },
  /** Camera of the original FPS (game/Game.ts): radians per mouse pixel and the aim-down-sights reduction. */
  Camera: { radiansPerPixel: 0.0022, adsReduction: 0.45, scopeAdsBoost: 1.4 },
};

// --------------------------------------------------------------------------------------------- maps
const GROUND_RGB: Record<number, [number, number, number]> = {
  [GROUND.GRASS]: [58, 92, 46], [GROUND.ASPHALT]: [62, 64, 68], [GROUND.PAVING]: [120, 112, 100], [GROUND.COURT]: [52, 96, 78],
  [GROUND.TRACK]: [150, 62, 46], [GROUND.TURF]: [64, 118, 58], [GROUND.RUBBER]: [52, 110, 150], [GROUND.SAND]: [190, 170, 120],
  [GROUND.GYM]: [176, 136, 84], [GROUND.TILE]: [196, 196, 186], [GROUND.VINYL]: [178, 172, 160], [GROUND.TERRAZZO]: [210, 204, 192],
  [GROUND.CARPET]: [110, 82, 96], [GROUND.CONCRETE]: [150, 150, 146], [GROUND.WOOD]: [150, 110, 70],
};

/** Same colouring as src/client/mapPreview.ts (the preview the web menu shows), one colour per cell. */
function cellColors(m: MapData): [number, number, number][] {
  const out: [number, number, number][] = new Array(m.w * m.h);
  const s = m.school;
  const start = m.rooms[0];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = y * m.w + x;
    const t = m.cells[i];
    let rgb: [number, number, number];
    if (s) {
      if (t === CELL_SOLID) rgb = s.building[i] >= 0 ? [150, 66, 50] : s.fence[i] === FENCE.HEDGE || s.fence[i] === FENCE.EDGE ? [36, 62, 32] : s.fence[i] ? [96, 98, 100] : [40, 64, 36];
      else rgb = GROUND_RGB[s.ground[i]] ?? [80, 80, 80];
      if (t !== CELL_SOLID && m.ceilH[i] > 0 && m.room[i] === start.id) rgb = [rgb[0] * 0.6 + 90, rgb[1] * 0.6 + 70, rgb[2] * 0.6 + 30];
      if (m.navBlock[i] && t !== CELL_SOLID) rgb = [rgb[0] * 0.7, rgb[1] * 0.7, rgb[2] * 0.7];
    } else if (t === CELL_SOLID) rgb = [16, 17, 20];
    else {
      const r = m.room[i] >= 0 ? m.rooms[m.room[i]] : null;
      const z = r ? m.zoneOfRoom[r.id] : 0;
      const k = 120 - Math.min(70, z * 6);
      rgb = r?.id === start.id ? [190, 150, 70] : r?.ceil === 0 ? [70, 86, 60] : [k, k * 0.96, k * 0.9];
    }
    if (t === CELL_DOOR) rgb = [230, 190, 60];
    else if (t === CELL_ENTRY) rgb = [220, 60, 48];
    else if (t === CELL_SECRET) rgb = [40, 40, 44];
    out[i] = [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2])];
  }
  return out;
}

function png(w: number, h: number, rgb: (x: number, y: number) => [number, number, number]): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = rgb(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Compact preview for the Roblox menu: N×N samples, colours quantised, each row run-length encoded. */
function compactPreview(m: MapData, cols: [number, number, number][], N = 64) {
  const palette: string[] = [];
  const index = new Map<string, number>();
  const q = (v: number) => Math.min(255, Math.round(v / 12) * 12);
  const rows: number[][] = [];
  for (let sy = 0; sy < N; sy++) {
    const row: number[] = [];
    let last = -1, run = 0;
    for (let sx = 0; sx < N; sx++) {
      // every cell of the block counts: doors / entries (rare, important) win over the majority colour
      const x0 = Math.floor((sx * m.w) / N), x1 = Math.max(x0 + 1, Math.floor(((sx + 1) * m.w) / N));
      const y0 = Math.floor((sy * m.h) / N), y1 = Math.max(y0 + 1, Math.floor(((sy + 1) * m.h) / N));
      const tally = new Map<string, number>();
      let special: [number, number, number] | null = null;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * m.w + x;
        if (m.cells[i] === CELL_DOOR || m.cells[i] === CELL_ENTRY) special = cols[i];
        const c = cols[i];
        const k = `${q(c[0])},${q(c[1])},${q(c[2])}`;
        tally.set(k, (tally.get(k) ?? 0) + 1);
      }
      let k = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
      if (special) k = `${q(special[0])},${q(special[1])},${q(special[2])}`;
      let id = index.get(k);
      if (id === undefined) { id = palette.length + 1; palette.push(k); index.set(k, id); }
      if (id === last) run++;
      else { if (last >= 0) row.push(last, run); last = id; run = 1; }
    }
    row.push(last, run);
    rows.push(row);
  }
  return { size: N, palette: palette.map((k) => k.split(',').map(Number)), rows };
}

const maps: Record<string, unknown> = {};
const pngs: [string, Buffer][] = [];
for (const id of MAP_IDS) {
  const m = id === 'school' ? generateSchool('PREVIEW') : generateMap('PREVIEW');
  const cols = cellColors(m);
  const S = 4;
  pngs.push([`map_${id}.png`, png(m.w * S, m.h * S, (x, y) => cols[Math.floor(y / S) * m.w + Math.floor(x / S)])]);
  maps[id] = { id, name: MAP_INFO[id as MapId].name, desc: MAP_INFO[id as MapId].desc, cells: [m.w, m.h], preview: compactPreview(m, cols) };
}
const mapModule = { Order: MAP_IDS, Default: DEFAULT_MAP, Maps: maps };

// --------------------------------------------------------------------------------------------- finishes
const finishes = Object.fromEntries(Object.entries(FINISH).map(([k, f]) => [k, {
  color: hex(f.color), metalness: f.metalness, roughness: f.roughness,
  wearColor: 'wearColor' in f && f.wearColor !== undefined ? hex(f.wearColor) : undefined,
  transparent: 'transparent' in f ? f.transparent : undefined, opacity: 'opacity' in f ? f.opacity : undefined,
}]));

// --------------------------------------------------------------------------------------------- write
const files: [string, string][] = [
  [join(OUT, 'Weapons.lua'), luauModule('Arsenal completo do Apocalypse Protocol (src/shared/weapons.ts).', weapons)],
  [join(OUT, 'Original.lua'), luauModule('Sobreviventes, economia (POINTS), vantagens e preferências do jogo original (src/shared/constants.ts, perks.ts, client/prefs.ts).', original)],
  [join(OUT, 'Maps.lua'), luauModule('Mapas (src/shared/maps.ts) com prévia vista de cima gerada das células reais (mesma coloração de client/mapPreview.ts).', mapModule)],
  [join(OUT, 'Finishes.lua'), luauModule('Acabamentos das armas (src/client/render/gunMaterials.ts FINISH): base das regiões de skin.', finishes)],
];
let stale = 0;
for (const [path, text] of files) {
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== text) { console.error('desatualizado:', path); stale++; }
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  console.log('gerado', path.replace(ROOT + '/', ''), `(${text.length} bytes)`);
}
if (!check) {
  mkdirSync(IMG, { recursive: true });
  for (const [name, buf] of pngs) { writeFileSync(join(IMG, name), buf); console.log('gerado', `roblox/assets/images/${name}`); }
}
if (check && stale) process.exit(1);
