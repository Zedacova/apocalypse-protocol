import type { CharacterId } from './constants';

export type WeaponCategory = 'pistol' | 'smg' | 'ar' | 'shotgun' | 'sniper' | 'lmg' | 'special';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ProjectileSpec {
  speed: number;
  gravity: number;
  radius: number; // splash radius
  splash: number; // splash damage
  kind: 'plasma' | 'grenade';
  fuse?: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  rarity: Rarity;
  boxWeight: number; // 0 => not in mystery box
  damage: number;
  pellets: number;
  rpm: number;
  auto: boolean;
  burst?: number;
  spread: number; // hip-fire cone (radians)
  adsSpread: number;
  recoil: number; // vertical kick (degrees)
  recoilH: number;
  mag: number;
  reserve: number;
  reload: number; // seconds
  shellReload?: number; // per-shell reload for tube-fed shotguns
  range: number; // full damage range
  maxRange: number;
  headMult: number;
  pierce: number; // number of extra enemies a bullet can pass through
  moveMult: number;
  adsFov: number; // FOV multiplier when aiming
  scope?: boolean;
  projectile?: ProjectileSpec;
  chain?: { targets: number; radius: number; falloff: number };
  wallCost?: number;
  /** Never sold on walls: only the mystery box hands it out (a survivor may still start with it). */
  boxOnly?: boolean;
  /** Bound to one survivor: only that character starts with it, receives it or can hold it. */
  exclusive?: CharacterId;
  tierNames: [string, string, string];
  /**
   * Progressive recoil for sustained automatic fire: every consecutive shot adds `per` to the recoil
   * and spread multipliers (capped at `max` extra); a pause longer than `reset` seconds settles the gun.
   */
  ramp?: { per: number; max: number; reset: number };
  /** Fitted with a suppressor: quieter report and a much smaller muzzle flash (presentation only). */
  suppressed?: boolean;
}

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#c9c4b8',
  rare: '#4aa3ff',
  epic: '#b05cff',
  legendary: '#ffb02e',
};
export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Comum',
  rare: 'Rara',
  epic: 'Épica',
  legendary: 'Lendária',
};

export const WEAPONS: Record<string, WeaponDef> = {
  warden: {
    id: 'warden', name: 'Warden M9', category: 'pistol', rarity: 'common', boxWeight: 0,
    damage: 48, pellets: 1, rpm: 420, auto: false, spread: 0.014, adsSpread: 0.003,
    recoil: 1.6, recoilH: 0.4, mag: 8, reserve: 64, reload: 1.45, range: 18, maxRange: 60,
    headMult: 3.5, pierce: 0, moveMult: 1.0, adsFov: 0.85, tierNames: ['Warden Mk I', 'Warden Mk II', 'Duas Viúvas'],
  },
  revenant: {
    id: 'revenant', name: 'Revenant .50', category: 'pistol', rarity: 'rare', boxWeight: 9,
    damage: 115, pellets: 1, rpm: 170, auto: false, spread: 0.02, adsSpread: 0.004,
    recoil: 5.5, recoilH: 1.2, mag: 7, reserve: 49, reload: 1.9, range: 22, maxRange: 70,
    headMult: 3.0, pierce: 1, moveMult: 1.0, adsFov: 0.8, tierNames: ['Revenant Mk I', 'Revenant Mk II', 'Juízo Final'],
  },
  wasp: {
    id: 'wasp', name: 'Wasp SMG', category: 'smg', rarity: 'common', boxWeight: 10,
    damage: 36, pellets: 1, rpm: 860, auto: true, spread: 0.034, adsSpread: 0.012,
    recoil: 0.85, recoilH: 0.55, mag: 32, reserve: 192, reload: 1.9, range: 14, maxRange: 45,
    headMult: 2.4, pierce: 0, moveMult: 1.0, adsFov: 0.85, wallCost: 1000,
    tierNames: ['Wasp Mk I', 'Wasp Mk II', 'Enxame Rubro'],
  },
  stinger: {
    id: 'stinger', name: 'Stinger MP', category: 'smg', rarity: 'rare', boxWeight: 10,
    damage: 42, pellets: 1, rpm: 720, auto: true, spread: 0.03, adsSpread: 0.01,
    recoil: 0.95, recoilH: 0.45, mag: 40, reserve: 240, reload: 2.1, range: 16, maxRange: 50,
    headMult: 2.5, pierce: 0, moveMult: 1.0, adsFov: 0.85, wallCost: 1250,
    tierNames: ['Stinger Mk I', 'Stinger Mk II', 'Ferrão do Abismo'],
  },
  deacon: {
    id: 'deacon', name: 'Deacon DMR', category: 'ar', rarity: 'common', boxWeight: 6,
    damage: 92, pellets: 1, rpm: 300, auto: false, spread: 0.02, adsSpread: 0.002,
    recoil: 2.6, recoilH: 0.5, mag: 10, reserve: 80, reload: 2.0, range: 35, maxRange: 90,
    headMult: 2.6, pierce: 1, moveMult: 0.95, adsFov: 0.7, wallCost: 600,
    tierNames: ['Deacon Mk I', 'Deacon Mk II', 'Arcebispo'],
  },
  ranger: {
    id: 'ranger', name: 'AR-7 Ranger', category: 'ar', rarity: 'common', boxWeight: 11,
    damage: 52, pellets: 1, rpm: 620, auto: true, spread: 0.028, adsSpread: 0.006,
    recoil: 1.15, recoilH: 0.5, mag: 30, reserve: 180, reload: 2.25, range: 30, maxRange: 80,
    headMult: 2.5, pierce: 0, moveMult: 0.93, adsFov: 0.78, wallCost: 1400,
    tierNames: ['Ranger Mk I', 'Ranger Mk II', 'Patrulheiro Fantasma'],
  },
  kestrel: {
    id: 'kestrel', name: 'Kestrel BR', category: 'ar', rarity: 'rare', boxWeight: 9,
    damage: 72, pellets: 1, rpm: 900, auto: false, burst: 3, spread: 0.022, adsSpread: 0.004,
    recoil: 1.3, recoilH: 0.35, mag: 30, reserve: 150, reload: 2.4, range: 35, maxRange: 90,
    headMult: 2.6, pierce: 1, moveMult: 0.93, adsFov: 0.75, wallCost: 1800,
    tierNames: ['Kestrel Mk I', 'Kestrel Mk II', 'Falcão de Cinzas'],
  },
  breacher: {
    id: 'breacher', name: 'Breacher 12', category: 'shotgun', rarity: 'common', boxWeight: 10,
    damage: 42, pellets: 8, rpm: 75, auto: false, spread: 0.085, adsSpread: 0.065,
    recoil: 6, recoilH: 1.5, mag: 6, reserve: 48, reload: 0.45, shellReload: 0.45, range: 7, maxRange: 25,
    headMult: 1.6, pierce: 0, moveMult: 0.95, adsFov: 0.9, wallCost: 1500,
    tierNames: ['Breacher Mk I', 'Breacher Mk II', 'Rompe-Túmulos'],
  },
  hellhound: {
    id: 'hellhound', name: 'Hellhound Auto', category: 'shotgun', rarity: 'epic', boxWeight: 7,
    damage: 30, pellets: 8, rpm: 260, auto: true, spread: 0.09, adsSpread: 0.07,
    recoil: 3.5, recoilH: 1.4, mag: 12, reserve: 72, reload: 2.6, range: 8, maxRange: 25,
    headMult: 1.6, pierce: 0, moveMult: 0.94, adsFov: 0.9, tierNames: ['Hellhound Mk I', 'Hellhound Mk II', 'Cão do Inferno'],
  },
  longshot: {
    id: 'longshot', name: 'Longshot .338', category: 'sniper', rarity: 'epic', boxWeight: 7,
    damage: 390, pellets: 1, rpm: 52, auto: false, spread: 0.06, adsSpread: 0.0,
    recoil: 7, recoilH: 1.0, mag: 5, reserve: 30, reload: 3.0, range: 80, maxRange: 150,
    headMult: 4.0, pierce: 4, moveMult: 0.85, adsFov: 0.32, scope: true,
    tierNames: ['Longshot Mk I', 'Longshot Mk II', 'Olho do Ceifador'],
  },
  grinder: {
    id: 'grinder', name: 'Grinder LMG', category: 'lmg', rarity: 'epic', boxWeight: 7,
    damage: 56, pellets: 1, rpm: 700, auto: true, spread: 0.04, adsSpread: 0.012,
    recoil: 1.1, recoilH: 0.8, mag: 100, reserve: 400, reload: 5.0, range: 30, maxRange: 80,
    headMult: 2.2, pierce: 2, moveMult: 0.82, adsFov: 0.8, tierNames: ['Grinder Mk I', 'Grinder Mk II', 'Moedor de Ossos'],
  },
  thumper: {
    id: 'thumper', name: 'Thumper GL', category: 'special', rarity: 'epic', boxWeight: 5,
    damage: 120, pellets: 1, rpm: 70, auto: false, spread: 0.01, adsSpread: 0.004,
    recoil: 5, recoilH: 1, mag: 6, reserve: 30, reload: 3.0, range: 60, maxRange: 60,
    headMult: 1, pierce: 0, moveMult: 0.9, adsFov: 0.85,
    projectile: { speed: 30, gravity: 9, radius: 4.5, splash: 650, kind: 'grenade' },
    tierNames: ['Thumper Mk I', 'Thumper Mk II', 'Trovão Sepulcral'],
  },
  plasma: {
    id: 'plasma', name: 'Plasma Caster', category: 'special', rarity: 'legendary', boxWeight: 3,
    damage: 260, pellets: 1, rpm: 190, auto: false, spread: 0.008, adsSpread: 0.002,
    recoil: 2.4, recoilH: 0.6, mag: 20, reserve: 140, reload: 2.4, range: 80, maxRange: 80,
    headMult: 1.5, pierce: 0, moveMult: 0.95, adsFov: 0.85,
    projectile: { speed: 48, gravity: 0, radius: 3.0, splash: 520, kind: 'plasma' },
    tierNames: ['Plasma Mk I', 'Plasma Mk II', 'Núcleo Estelar'],
  },
  arc: {
    id: 'arc', name: 'Arc Thrower', category: 'special', rarity: 'legendary', boxWeight: 2.5,
    damage: 1100, pellets: 1, rpm: 95, auto: false, spread: 0.01, adsSpread: 0.004,
    recoil: 3, recoilH: 0.6, mag: 6, reserve: 42, reload: 3.2, range: 35, maxRange: 40,
    headMult: 1.2, pierce: 0, moveMult: 0.92, adsFov: 0.85,
    chain: { targets: 5, radius: 7, falloff: 0.7 },
    tierNames: ['Arc Mk I', 'Arc Mk II', 'Fúria de Tesla'],
  },
  // ------------------------------------------------------------------------------- revolvers
  // Swing-out .357 with a vented rib and full underlug: accurate, moderate damage, six rounds,
  // reloaded all at once with a speedloader.
  drifter: {
    id: 'drifter', name: 'Drifter .357', category: 'pistol', rarity: 'rare', boxWeight: 9, boxOnly: true,
    damage: 105, pellets: 1, rpm: 190, auto: false, spread: 0.015, adsSpread: 0.0025,
    recoil: 4.2, recoilH: 0.9, mag: 6, reserve: 54, reload: 2.2, range: 24, maxRange: 70,
    headMult: 3.2, pierce: 1, moveMult: 1.0, adsFov: 0.8, tierNames: ['Drifter Mk I', 'Drifter Mk II', 'Andarilho Sem Nome'],
  },
  // Single-action .44 with a loading gate: hits harder than the Drifter, cocked by the thumb after
  // every shot and reloaded one round at a time (an interrupted reload keeps the rounds loaded).
  undertaker: {
    id: 'undertaker', name: 'Undertaker .44', category: 'pistol', rarity: 'epic', boxWeight: 6, boxOnly: true,
    damage: 175, pellets: 1, rpm: 125, auto: false, spread: 0.017, adsSpread: 0.0028,
    recoil: 6.4, recoilH: 1.4, mag: 6, reserve: 48, reload: 0.42, shellReload: 0.42, range: 26, maxRange: 75,
    headMult: 3.2, pierce: 2, moveMult: 1.0, adsFov: 0.8, tierNames: ['Undertaker Mk I', 'Undertaker Mk II', 'Coveiro Rubro'],
  },
  // Engraved eight-shot .45 swing-out: the most accurate sidearm, heavy damage that pierces a line
  // of the horde and devastating headshots; full moon clip reload.
  sovereign: {
    id: 'sovereign', name: 'Sovereign .45', category: 'pistol', rarity: 'legendary', boxWeight: 2.5, boxOnly: true,
    damage: 235, pellets: 1, rpm: 150, auto: false, spread: 0.008, adsSpread: 0.0012,
    recoil: 5.2, recoilH: 0.8, mag: 8, reserve: 64, reload: 2.35, range: 34, maxRange: 90,
    headMult: 4.0, pierce: 2, moveMult: 1.0, adsFov: 0.78, tierNames: ['Sovereign Mk I', 'Sovereign Mk II', 'Coroa de Ossos'],
  },
  // Vega's own top-break .45: her starting sidearm, bound to her. Fewer, heavier rounds than the
  // Warden at a similar damage output; the hinged frame makes it the quickest revolver to reload.
  lodestar: {
    id: 'lodestar', name: 'Lodestar .45', category: 'pistol', rarity: 'common', boxWeight: 0, exclusive: 'vega',
    damage: 74, pellets: 1, rpm: 250, auto: false, spread: 0.014, adsSpread: 0.003,
    recoil: 3.0, recoilH: 0.6, mag: 6, reserve: 54, reload: 1.75, range: 20, maxRange: 62,
    headMult: 3.6, pierce: 0, moveMult: 1.0, adsFov: 0.84, tierNames: ['Lodestar Mk I', 'Lodestar Mk II', 'Supernova'],
  },
  // --------------------------------------------------------------------------------- pistols
  // Full-size tactical .45 sold on the walls: the reliable upgrade over the starting sidearm, with
  // more damage per round, a 12-round magazine and a flat, accurate shot. Never in the box.
  marshal: {
    id: 'marshal', name: 'Marshal .45T', category: 'pistol', rarity: 'rare', boxWeight: 0,
    damage: 68, pellets: 1, rpm: 360, auto: false, spread: 0.012, adsSpread: 0.0024,
    recoil: 2.2, recoilH: 0.5, mag: 12, reserve: 96, reload: 1.55, range: 22, maxRange: 66,
    headMult: 3.4, pierce: 0, moveMult: 1.0, adsFov: 0.84, wallCost: 850,
    tierNames: ['Marshal Mk I', 'Marshal Mk II', 'Lei da Fronteira'],
  },
  // Ossian's suppressed 9 mm: his starting sidearm, bound to him. Same output as the other starting
  // sidearms, spread across a larger magazine; the suppressor softens report, flash and kick.
  wraith: {
    id: 'wraith', name: 'Wraith 9 SD', category: 'pistol', rarity: 'common', boxWeight: 0, exclusive: 'ossian',
    damage: 52, pellets: 1, rpm: 360, auto: false, spread: 0.012, adsSpread: 0.0026,
    recoil: 1.3, recoilH: 0.35, mag: 12, reserve: 72, reload: 1.6, range: 20, maxRange: 60,
    headMult: 3.6, pierce: 0, moveMult: 1.0, adsFov: 0.84, suppressed: true, tierNames: ['Wraith Mk I', 'Wraith Mk II', 'Sussurro da Cova'],
  },
  // Marlow's select-fire machine pistol: her starting sidearm and a mystery-box find for the others.
  // Fully automatic and fast, light per round, with recoil and spread that climb through a long burst.
  lancet: {
    id: 'lancet', name: 'Lancet 9A', category: 'pistol', rarity: 'rare', boxWeight: 8, boxOnly: true,
    damage: 30, pellets: 1, rpm: 900, auto: true, spread: 0.028, adsSpread: 0.009,
    recoil: 0.85, recoilH: 0.6, mag: 20, reserve: 120, reload: 1.85, range: 14, maxRange: 45,
    headMult: 2.6, pierce: 0, moveMult: 1.0, adsFov: 0.86, ramp: { per: 0.09, max: 1.1, reset: 0.22 },
    tierNames: ['Lancet Mk I', 'Lancet Mk II', 'Bisturi Rubro'],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS);
/** The revolver line (box tiers rare / epic / legendary plus Vega's own). */
export const REVOLVER_IDS = ['drifter', 'undertaker', 'sovereign', 'lodestar'] as const;

/** The pistol line added with the survivors' own sidearms (wall / Ossian / Marlow). */
export const PISTOL_IDS = ['marshal', 'wraith', 'lancet'] as const;

/** Sidearm each survivor starts (and respawns) with. */
const STARTING_WEAPON: Partial<Record<CharacterId, string>> = { vega: 'lodestar', ossian: 'wraith', marlow: 'lancet' };
export function startingWeapon(character: CharacterId): string {
  return STARTING_WEAPON[character] ?? 'warden';
}
/** Whether a survivor may receive / hold a weapon (character-bound weapons belong to one survivor). */
export function canUseWeapon(character: CharacterId, id: string): boolean {
  const d = WEAPONS[id];
  return !!d && (!d.exclusive || d.exclusive === character);
}
/** Weapons the mystery box may offer this survivor: in the box, usable by them and not already held. */
export function boxPool(character: CharacterId, owned: readonly string[]): WeaponDef[] {
  return Object.values(WEAPONS).filter((w) => w.boxWeight > 0 && !w.exclusive && canUseWeapon(character, w.id) && !owned.includes(w.id));
}

/** Pack-a-punch style upgrade tiers (index 0 = base weapon). */
export const TIER_MULT = [
  { damage: 1, mag: 1, reserve: 1, rpm: 1, pierce: 0 },
  { damage: 2.0, mag: 1.5, reserve: 1.5, rpm: 1.08, pierce: 0 },
  { damage: 3.2, mag: 1.75, reserve: 1.75, rpm: 1.15, pierce: 1 },
  { damage: 5.0, mag: 2.0, reserve: 2.0, rpm: 1.22, pierce: 2 },
] as const;
export const TIER_COST = [5000, 7500, 10000];
export const TIER_COLOR = [0xffffff, 0x3fb7ff, 0xc44dff, 0xff5a1f];

export function weaponName(id: string, tier: number): string {
  const d = WEAPONS[id];
  if (!d) return id;
  return tier > 0 ? d.tierNames[tier - 1] : d.name;
}

export function tierMag(def: WeaponDef, tier: number, ammoMult = 1): number {
  return Math.max(1, Math.round(def.mag * TIER_MULT[tier].mag * ammoMult));
}
export function tierReserve(def: WeaponDef, tier: number, ammoMult = 1): number {
  return Math.round(def.reserve * TIER_MULT[tier].reserve * ammoMult);
}
export function fireInterval(def: WeaponDef, tier: number): number {
  return 60 / (def.rpm * TIER_MULT[tier].rpm);
}
/** Recoil / spread multiplier of the `n`-th consecutive shot (0 = first) for guns with a ramp. */
export function rampMult(def: WeaponDef, n: number): number {
  return def.ramp ? 1 + Math.min(def.ramp.max, Math.max(0, n) * def.ramp.per) : 1;
}

/** Ammo refill cost at a wall buy. */
export function ammoCost(def: WeaponDef, tier: number): number {
  if (tier > 0) return 4500;
  return Math.round((def.wallCost ?? 1500) / 2 / 50) * 50;
}

export const MYSTERY_BOX_COST = 950;
export const MELEE_DAMAGE = 150;
export const MELEE_RANGE = 1.9;
export const MELEE_COOLDOWN = 0.7;
export const GRENADE_DAMAGE = 260;
export const GRENADE_RADIUS = 5.5;
export const GRENADE_FUSE = 2.2;
export const MAX_GRENADES = 4;
