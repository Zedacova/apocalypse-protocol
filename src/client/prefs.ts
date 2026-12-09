import { CHARACTER_IDS, type CharacterId } from '../shared/constants';

export interface UserPrefs {
  name: string;
  character: CharacterId;
  sensitivity: number; // 0.2 .. 3
  fov: number; // 65 .. 105
  volume: number; // 0..1
  music: number; // 0..1 (ambience and music stingers)
  soundtrack: number; // 0..1 music tracks (menu and rounds)
  soundtrackMuted: boolean;
  voices: number; // 0..1 survivors' shouted lines (0 = off)
  quality: number; // 0 low, 1 medium, 2 high
  invertY: boolean;
  toggleAds: boolean;
  showFps: boolean;
}

export interface Records { bestRound: number; bestKills: number; games: number }

const KEY = 'apocalypse-protocol.prefs.v1';
const REC = 'apocalypse-protocol.records.v1';

export const DEFAULT_PREFS: UserPrefs = {
  name: 'Sobrevivente', character: 'vega', sensitivity: 1, fov: 80, volume: 0.8, music: 0.6, soundtrack: 0.7, soundtrackMuted: false, voices: 1, quality: 1, invertY: false, toggleAds: false, showFps: false,
};

function clamp(v: unknown, lo: number, hi: number, def: number) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
}

export function sanitizePrefs(raw: Partial<UserPrefs> | null | undefined): UserPrefs {
  const r = raw ?? {};
  return {
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 16) : DEFAULT_PREFS.name,
    character: CHARACTER_IDS.includes(r.character as CharacterId) ? (r.character as CharacterId) : DEFAULT_PREFS.character,
    sensitivity: clamp(r.sensitivity, 0.2, 3, 1),
    fov: clamp(r.fov, 65, 105, 80),
    volume: clamp(r.volume, 0, 1, 0.8),
    music: clamp(r.music, 0, 1, 0.6),
    soundtrack: clamp(r.soundtrack, 0, 1, DEFAULT_PREFS.soundtrack),
    soundtrackMuted: !!r.soundtrackMuted,
    voices: clamp(r.voices, 0, 1, DEFAULT_PREFS.voices),
    quality: Math.round(clamp(r.quality, 0, 2, 1)),
    invertY: !!r.invertY,
    toggleAds: !!r.toggleAds,
    showFps: !!r.showFps,
  };
}

export function loadPrefs(): UserPrefs {
  try { return sanitizePrefs(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return { ...DEFAULT_PREFS }; }
}
export function savePrefs(p: UserPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}
export function loadRecords(): Records {
  try {
    const r = JSON.parse(localStorage.getItem(REC) ?? 'null') ?? {};
    return { bestRound: r.bestRound | 0, bestKills: r.bestKills | 0, games: r.games | 0 };
  } catch { return { bestRound: 0, bestKills: 0, games: 0 }; }
}
export function saveRecord(round: number, kills: number): { newBest: boolean; rec: Records } {
  const rec = loadRecords();
  const newBest = round > rec.bestRound;
  rec.bestRound = Math.max(rec.bestRound, round);
  rec.bestKills = Math.max(rec.bestKills, kills);
  rec.games++;
  try { localStorage.setItem(REC, JSON.stringify(rec)); } catch { /* ignore */ }
  return { newBest, rec };
}
