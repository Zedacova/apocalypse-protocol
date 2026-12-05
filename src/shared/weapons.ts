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
  tierNames: [string, string, string];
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
    damage: 34, pellets: 1, rpm: 420, auto: false, spread: 0.014, adsSpread: 0.003,
    recoil: 1.6, recoilH: 0.4, mag: 8, reserve: 64, reload: 1.45, range: 18, maxRange: 60,
    headMult: 3.0, pierce: 0, moveMult: 1.0, adsFov: 0.85, tierNames: ['Warden Mk I', 'Warden Mk II', 'Duas Viúvas'],
  },
  revenant: {
    id: 'revenant', name: 'Revenant .50', category: 'pistol', rarity: 'rare', boxWeight: 9,
    damage: 115, pellets: 1, rpm: 170, auto: false, spread: 0.02, adsSpread: 0.004,
    recoil: 5.5, recoilH: 1.2, mag: 7, reserve: 49, reload: 1.9, range: 22, maxRange: 70,
    headMult: 3.0, pierce: 1, moveMult: 1.0, adsFov: 0.8, tierNames: ['Revenant Mk I', 'Revenant Mk II', 'Juízo Final'],
  },
  wasp: {
    id: 'wasp', name: 'Wasp SMG', category: 'smg', rarity: 'common', boxWeight: 10,
    damage: 30, pellets: 1, rpm: 860, auto: true, spread: 0.034, adsSpread: 0.012,
    recoil: 0.85, recoilH: 0.55, mag: 32, reserve: 192, reload: 1.9, range: 14, maxRange: 45,
    headMult: 2.2, pierce: 0, moveMult: 1.0, adsFov: 0.85, wallCost: 1000,
    tierNames: ['Wasp Mk I', 'Wasp Mk II', 'Enxame Rubro'],
  },
  stinger: {
    id: 'stinger', name: 'Stinger MP', category: 'smg', rarity: 'rare', boxWeight: 10,
    damage: 38, pellets: 1, rpm: 720, auto: true, spread: 0.03, adsSpread: 0.01,
    recoil: 0.95, recoilH: 0.45, mag: 40, reserve: 240, reload: 2.1, range: 16, maxRange: 50,
    headMult: 2.3, pierce: 0, moveMult: 1.0, adsFov: 0.85, wallCost: 1250,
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
    damage: 48, pellets: 1, rpm: 620, auto: true, spread: 0.028, adsSpread: 0.006,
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
    damage: 34, pellets: 8, rpm: 75, auto: false, spread: 0.085, adsSpread: 0.065,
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
};

export const WEAPON_IDS = Object.keys(WEAPONS);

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
