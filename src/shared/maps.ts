import { generateMap, type MapData } from './mapgen';
import type { MatchSettings } from './protocol';
import { generateSchool } from './school';

/**
 * The maps a match can be played on. The room's creator picks one; the server keeps the id in the match
 * settings (validated against this list) and every client builds the same map from it and the seed.
 */
export const MAP_IDS = ['rooms', 'school'] as const;
export type MapId = (typeof MAP_IDS)[number];
export const DEFAULT_MAP: MapId = 'rooms';

export const MAP_INFO: Record<MapId, { name: string; desc: string }> = {
  rooms: {
    name: 'Rooms',
    desc: 'O complexo de salas do Apocalypse Protocol: salões, galpões, hospital e ruínas gerados pela semente. Os zumbis rompem as barricadas das passagens nas paredes.',
  },
  school: {
    name: 'Escola',
    desc: 'Um campus escolar abandonado: blocos de tijolos, pátio interno, quadras, campo com pista, playground e estacionamento. Os zumbis vêm de fora e invadem pelas janelas.',
  },
};

export function isMapId(v: unknown): v is MapId {
  return typeof v === 'string' && (MAP_IDS as readonly string[]).includes(v);
}

/** The map of a match: the one in its settings (the original map when none or an unknown one is named). */
export function mapIdOf(settings: Pick<MatchSettings, 'map'>): MapId {
  return isMapId(settings.map) ? settings.map : DEFAULT_MAP;
}

/** Builds the map a match is played on: the server's simulation and every client call this with the same settings. */
export function buildMatchMap(settings: Pick<MatchSettings, 'seed' | 'map'>): MapData {
  return mapIdOf(settings) === 'school' ? generateSchool(settings.seed) : generateMap(settings.seed);
}
