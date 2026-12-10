import { CHARACTER_IDS } from './constants';
import { NO_DANCE, validDance } from './dances';
import { isMapId } from './maps';
import type { ClientMsg } from './protocol';

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5;
const int = (v: unknown) => Number.isInteger(v) && Math.abs(v as number) < 1e6;
const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const bool = (v: unknown) => typeof v === 'boolean';

/** Strict shape validation of untrusted client messages (server side). */
export function validateClientMsg(raw: unknown): ClientMsg | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  switch (m.t) {
    case 'create':
      if (m.map !== undefined && !isMapId(m.map)) return null;
      return str(m.name, 24) && CHARACTER_IDS.includes(m.character as never) ? (m as ClientMsg) : null;
    case 'join':
      return str(m.code, 8) && str(m.name, 24) && CHARACTER_IDS.includes(m.character as never) ? (m as ClientMsg) : null;
    case 'lobby':
      if (m.character !== undefined && !CHARACTER_IDS.includes(m.character as never)) return null;
      if (m.ready !== undefined && !bool(m.ready)) return null;
      return m as ClientMsg;
    case 'settings': {
      const s = m.settings as Record<string, unknown> | undefined;
      if (!s || typeof s !== 'object') return null;
      if (s.seed !== undefined && !(str(s.seed, 24) && /^[A-Za-z0-9_-]*$/.test(s.seed as string))) return null;
      if (s.economy !== undefined && s.economy !== 'shared' && s.economy !== 'individual') return null;
      if (s.difficulty !== undefined && s.difficulty !== 'normal' && s.difficulty !== 'hard') return null;
      if (s.map !== undefined && !isMapId(s.map)) return null;
      return m as ClientMsg;
    }
    case 'start':
    case 'leave':
    case 'reload':
    case 'loaded':
      return { t: m.t } as ClientMsg;
    case 'input':
      return int(m.seq) && num(m.x) && num(m.y) && num(m.z) && num(m.yaw) && num(m.pitch) && bool(m.crouch) && bool(m.sprint) && bool(m.ads) ? (m as ClientMsg) : null;
    case 'fire':
    case 'grenade':
      return (m.t === 'grenade' || int(m.slot)) && num(m.ox) && num(m.oy) && num(m.oz) && num(m.dx) && num(m.dy) && num(m.dz) ? (m as ClientMsg) : null;
    case 'switch':
      return int(m.slot) ? (m as ClientMsg) : null;
    case 'use':
      return ['door', 'wall', 'perk', 'box', 'pap', 'relic'].includes(m.kind as string) && int(m.id) ? (m as ClientMsg) : null;
    case 'melee':
      return num(m.dx) && num(m.dz) ? (m as ClientMsg) : null;
    case 'revive':
      return int(m.target) ? (m as ClientMsg) : null;
    case 'pick':
      return int(m.index) ? (m as ClientMsg) : null;
    case 'emote':
      return m.d === NO_DANCE || validDance(m.d) ? { t: 'emote', d: m.d as number } : null;
    case 'rebuild':
      return int(m.id) && (m.id as number) >= -1 && (m.id as number) < 4096 ? { t: 'rebuild', id: m.id as number } : null;
    case 'ping':
      return num(m.time) ? (m as ClientMsg) : null;
    case 'charge':
      return bool(m.on) ? { t: 'charge', on: m.on as boolean } : null;
  }
  return null;
}
