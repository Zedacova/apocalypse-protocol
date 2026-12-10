import { CELL_DOOR, CELL_ENTRY, CELL_SECRET, CELL_SOLID, generateMap, type MapData } from '../shared/mapgen';
import { MAP_IDS, MAP_INFO, type MapId } from '../shared/maps';
import { FENCE, GROUND, generateSchool } from '../shared/school';

/**
 * Top-down previews of the maps for the map choice (room creation, solo, lobby): drawn from the real map
 * cells (a fixed preview seed: the layout is the map's, the furniture varies with the match's seed).
 * Generated once, off the first frame, and cached as data URLs.
 */
const cache = new Map<MapId, string>();
let pending: Promise<void> | null = null;

/** Escola ground colours (the aerial look of the campus). */
const GROUND_RGB: Record<number, [number, number, number]> = {
  [GROUND.GRASS]: [58, 92, 46], [GROUND.ASPHALT]: [62, 64, 68], [GROUND.PAVING]: [120, 112, 100], [GROUND.COURT]: [52, 96, 78],
  [GROUND.TRACK]: [150, 62, 46], [GROUND.TURF]: [64, 118, 58], [GROUND.RUBBER]: [52, 110, 150], [GROUND.SAND]: [190, 170, 120],
  [GROUND.GYM]: [176, 136, 84], [GROUND.TILE]: [196, 196, 186], [GROUND.VINYL]: [178, 172, 160], [GROUND.TERRAZZO]: [210, 204, 192],
  [GROUND.CARPET]: [110, 82, 96], [GROUND.CONCRETE]: [150, 150, 146], [GROUND.WOOD]: [150, 110, 70],
};

function draw(m: MapData): string {
  const S = 2;
  const c = document.createElement('canvas');
  c.width = m.w * S; c.height = m.h * S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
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
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
      const o = ((y * S + dy) * c.width + x * S + dx) * 4;
      img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (s) {
    // flat roofs read as the aerial photo: the blocks a shade lighter than their walls, the solar block in blue
    for (const b of s.buildings) {
      g.fillStyle = b.solar ? 'rgba(40,60,110,0.55)' : 'rgba(150,70,55,0.35)';
      g.fillRect(b.x * S + S, b.y * S + S, (b.w - 2) * S, (b.h - 2) * S);
    }
  }
  return c.toDataURL('image/png');
}

/** Image of a map, or null while the previews are still being drawn (call ensure()). */
export function mapPreview(id: MapId): string | null { return cache.get(id) ?? null; }

/** Draws every map's preview once (after the current frame); resolves when they are ready. */
export function ensureMapPreviews(): Promise<void> {
  if (cache.size === MAP_IDS.length) return Promise.resolve();
  return (pending ??= new Promise<void>((res) => {
    setTimeout(() => {
      for (const id of MAP_IDS) {
        if (cache.has(id)) continue;
        try { cache.set(id, draw(id === 'school' ? generateSchool('PREVIEW') : generateMap('PREVIEW'))); } catch { /* no preview */ }
      }
      res();
    }, 30);
  }));
}

/** The cards of the map choice: name, preview, description; `sel` is highlighted. */
export function mapCards(sel: MapId, disabled = false, compact = false): string {
  return `<div class="map-cards${compact ? ' compact' : ''}" role="radiogroup" aria-label="Mapa">${MAP_IDS.map((id, n) => {
    const info = MAP_INFO[id];
    const img = mapPreview(id);
    return `<button type="button" class="map-card${id === sel ? ' sel' : ''}" data-map="${id}" role="radio" aria-checked="${id === sel}" ${disabled ? 'disabled' : ''}>
      <span class="map-num">MAPA ${n + 1}</span>
      <span class="map-img">${img ? `<img src="${img}" alt="${info.name}">` : '<span class="loader small"></span>'}</span>
      <b class="map-name">${info.name.toUpperCase()}</b>
      ${compact ? '' : `<span class="map-desc">${info.desc}</span>`}
      ${id === sel ? '<span class="map-check">SELECIONADO</span>' : ''}
    </button>`;
  }).join('')}</div>`;
}

/** Wires the cards in `root`: a click picks the map. Re-renders the images once the previews are ready. */
export function bindMapCards(root: ParentNode, onPick: (id: MapId) => void, onReady?: () => void) {
  root.querySelectorAll<HTMLButtonElement>('.map-card').forEach((b) => {
    b.onclick = () => { if (!b.disabled) onPick(b.dataset.map as MapId); };
  });
  if (MAP_IDS.some((id) => !cache.has(id)) && onReady) void ensureMapPreviews().then(onReady);
}
