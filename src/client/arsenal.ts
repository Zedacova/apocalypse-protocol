import { CHARACTER_IDS } from '../shared/constants';
import { EXPANSION_IDS, PISTOL_IDS, REVOLVER_IDS, SCRAP_IDS, WEAPONS, startingWeapon } from '../shared/weapons';

/**
 * Collection record of the sidearm line (revolvers and pistols, kept in localStorage, per browser):
 * when each one was first obtained, how many times, and from where. Box weapons are recorded when
 * taken from the Mystery Box, wall weapons when bought on the wall, a survivor's own sidearm when they
 * enter a match with it. Matches themselves stay self-contained: this only feeds the Arsenal screen of
 * the main menu.
 */
export type ArsenalSource = 'box' | 'character' | 'wall';
export interface ArsenalEntry { first: number; last: number; count: number; source: ArsenalSource }
export type Arsenal = Partial<Record<string, ArsenalEntry>>;

const KEY = 'apocalypse-protocol.arsenal.v1';
export const ARSENAL_IDS: readonly string[] = [...REVOLVER_IDS, ...PISTOL_IDS, ...EXPANSION_IDS, ...SCRAP_IDS];

/** Where a weapon can come from, first one being the default (rules in shared/weapons.ts). */
export function arsenalSources(id: string): ArsenalSource[] {
  const d = WEAPONS[id];
  if (!d) return [];
  if (d.exclusive) return ['character'];
  const out: ArsenalSource[] = [];
  if (CHARACTER_IDS.some((c) => startingWeapon(c) === id)) out.push('character');
  if (d.boxWeight > 0) out.push('box');
  if (d.wallCost && !d.boxOnly) out.push('wall');
  return out;
}

/** Drops anything malformed or not a tracked weapon (old saves, hand edits); a source the weapon cannot have is replaced. */
export function sanitizeArsenal(raw: unknown): Arsenal {
  const out: Arsenal = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ARSENAL_IDS.includes(id) || !WEAPONS[id] || !v || typeof v !== 'object') continue;
    const e = v as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);
    const first = num(e.first), last = num(e.last), count = num(e.count);
    if (first === null || count === null || count < 1) continue;
    const allowed = arsenalSources(id);
    const source = allowed.includes(e.source as ArsenalSource) ? (e.source as ArsenalSource) : allowed[0];
    out[id] = { first, last: last ?? first, count: Math.floor(count), source };
  }
  return out;
}

function storage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadArsenal(): Arsenal {
  const s = storage();
  if (!s) return {};
  try { return sanitizeArsenal(JSON.parse(s.getItem(KEY) ?? '{}')); } catch { return {}; }
}

/** Records one acquisition (the first one sets the source); returns true the first time this weapon is ever obtained. */
export function recordObtained(id: string, now = Date.now(), source?: ArsenalSource): boolean {
  if (!ARSENAL_IDS.includes(id) || !WEAPONS[id]) return false;
  const a = loadArsenal();
  const prev = a[id];
  const allowed = arsenalSources(id);
  const src = source && allowed.includes(source) ? source : allowed[0];
  a[id] = prev ? { ...prev, last: now, count: prev.count + 1 } : { first: now, last: now, count: 1, source: src };
  const s = storage();
  try { s?.setItem(KEY, JSON.stringify(a)); } catch { /* storage full or blocked: the match goes on */ }
  return !prev;
}
