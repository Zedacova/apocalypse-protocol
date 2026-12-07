import { REVOLVER_IDS, WEAPONS } from '../shared/weapons';

/**
 * Collection record of the revolvers (kept in localStorage, per browser): when each one was first
 * obtained, how many times, and from where. Box revolvers are recorded when taken from the Mystery Box;
 * Vega's Lodestar when she enters a match with it. Matches themselves stay self-contained: this only
 * feeds the Arsenal screen of the main menu.
 */
export type ArsenalSource = 'box' | 'character';
export interface ArsenalEntry { first: number; last: number; count: number; source: ArsenalSource }
export type Arsenal = Partial<Record<string, ArsenalEntry>>;

const KEY = 'apocalypse-protocol.arsenal.v1';
const TRACKED: readonly string[] = REVOLVER_IDS;

/** Drops anything malformed or not a tracked weapon (old saves, hand edits). */
export function sanitizeArsenal(raw: unknown): Arsenal {
  const out: Arsenal = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!TRACKED.includes(id) || !WEAPONS[id] || !v || typeof v !== 'object') continue;
    const e = v as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);
    const first = num(e.first), last = num(e.last), count = num(e.count);
    if (first === null || count === null || count < 1) continue;
    const source: ArsenalSource = WEAPONS[id].exclusive ? 'character' : 'box';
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

/** Records one acquisition; returns true the first time this weapon is ever obtained. */
export function recordObtained(id: string, now = Date.now()): boolean {
  if (!TRACKED.includes(id) || !WEAPONS[id]) return false;
  const a = loadArsenal();
  const prev = a[id];
  a[id] = prev ? { ...prev, last: now, count: prev.count + 1 } : { first: now, last: now, count: 1, source: WEAPONS[id].exclusive ? 'character' : 'box' };
  const s = storage();
  try { s?.setItem(KEY, JSON.stringify(a)); } catch { /* storage full or blocked: the match goes on */ }
  return !prev;
}
