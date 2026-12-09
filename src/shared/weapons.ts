import type { CharacterId } from './constants';

export type WeaponCategory = 'pistol' | 'smg' | 'ar' | 'shotgun' | 'sniper' | 'lmg' | 'special';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface ProjectileSpec {
  speed: number;
  gravity: number;
  radius: number; // splash radius
  splash: number; // splash damage
  kind: 'plasma' | 'grenade' | 'rocket' | 'junk' | 'stone' | 'coconut' | 'bottle' | 'harpoon' | 'paint' | 'acid' | 'gas' | 'ricochet' | 'saw';
  fuse?: number;
  /**
   * Kinetic round: a direct hit wounds the body part it strikes (headshots count, with the weapon's
   * headMult) and the round stops there; it only bursts when `splash` > 0.
   */
  impact?: boolean;
  /** Knocks a struck creature off its feet for this long (not brutes / the boss). */
  knock?: number;
  /** Bounces off walls and the floor this many times (restitution `bounce`) before it comes to rest. */
  bounces?: number;
  bounce?: number;
  /** Unstable flight: lateral wobble (rad/s of swerve) of a home-made rocket. */
  wobble?: number;
  /** Bursts into a coloured cloud that blinds the creatures inside it. */
  cloud?: { radius: number; dur: number };
  /** Corrosive liquid: a creature hit is coated (acid status) and the round leaves a puddle where it lands. */
  puddle?: { radius: number; dur: number; dps: number };
  /** Canister: vents a toxic cloud (damage over time to the creatures inside) when it lands or its fuse runs out. */
  gas?: { radius: number; dur: number; dps: number };
  /**
   * Passes through creatures instead of stopping: each one struck (once per round) costs `loss` of its speed and
   * damage; after `max` creatures, or below `minSpeed`, the round is spent. Saw blades and ricochet spheres.
   */
  pierce?: { max: number; loss: number; minSpeed: number };
  /** Ricochet sphere: bounces off creatures as well as walls, and bursts (splash) when out of bounces or fuse. */
  ricochet?: boolean;
}

/**
 * Close-range cone weapons (flamethrower, sonic emitter): every creature inside `range` and within `angle`
 * (half-angle, radians) of the aim, with a clear line from the muzzle, is struck by the pull (at most `max`).
 */
export interface ConeSpec { range: number; angle: number; max: number }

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
  /** fraction of the damage a round keeps through each body it passes (default 0.75) */
  pierceKeep?: number;
  moveMult: number;
  adsFov: number; // FOV multiplier when aiming
  scope?: boolean;
  projectile?: ProjectileSpec;
  chain?: { targets: number; radius: number; falloff: number };
  /** Price on a wall. Only commons and uncommons carry one: rare, epic and legendary guns come only from the mystery box. */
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
  /** Arsenal expansion: the design family the weapon belongs to (the 11 groups of the expansion). */
  family?: WeaponFamily;
  /** Cartridge / round it fires (shown in the arsenal). */
  caliber?: string;
  /** Real-world pattern and variant the model represents (shown in the arsenal). */
  variant?: string;
  /** Fed by an en-bloc clip that is thrown out with a ping on the last round (presentation only). */
  enbloc?: boolean;
  /** Wall buys of the scrap line only unlock from this round on (the chalk board says so). */
  wallRound?: number;
  /** Horizontal / vertical ratio of the pellet cone (a sawed-off side-by-side throws a wide, flat pattern). */
  spreadAspect?: number;
  /** Electric round: the creature hit is slowed (speed × `mult`) for `dur` seconds. */
  shock?: { dur: number; mult: number };
  // ---- uncommon line (experimental wall buys)
  /** Fires a cone instead of a ray (see ConeSpec). */
  cone?: ConeSpec;
  /** Sets what it hits alight: `dps` for `dur` seconds (refreshed by every hit). */
  burn?: { dps: number; dur: number };
  /** Corrodes what it hits: `dps` for `dur` seconds; repeated coats eat further into the creature (visual). */
  acid?: { dps: number; dur: number };
  /** Pressure wave: shoves creatures back (`push` m/s at the muzzle, fading with range) and stuns them for `stun` s. */
  blast?: { push: number; stun: number };
  /** Has to be charged (trigger held for `time` s) before each shot leaves; the charge is shown to every player. */
  charge?: { time: number };
  /** Rotary feed: the fire rate climbs from `from` × rpm to full over `time` s of continuous fire (client side). */
  spinup?: { time: number; from: number };
  /** Fires a continuous stream while the trigger is held (flame, acid): sound and visuals loop instead of cracking. */
  stream?: boolean;
}

/** Design families of the arsenal expansion. */
export type WeaponFamily = 'bazooka' | 'hmg' | 'sniper' | 'shotgun' | 'rifle' | 'repeater' | 'ak' | 'parafal' | 'smg' | 'scar' | 'thompson' | 'scrap' | 'lab';
export const FAMILY_LABEL: Record<WeaponFamily, string> = {
  bazooka: 'Bazuca', hmg: 'Metralhadoras pesadas', sniper: 'Rifles de precisão', shotgun: 'Shotguns', rifle: 'Rifles',
  repeater: 'Repetidores', ak: 'AK-47', parafal: 'Parafal', smg: 'Submetralhadoras', scar: 'SCAR', thompson: 'Thompson',
  scrap: 'Sucata (comuns de parede)',
  lab: 'Experimentais (incomuns de parede)',
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#c9c4b8',
  uncommon: '#5fd068',
  rare: '#4aa3ff',
  epic: '#b05cff',
  legendary: '#ffb02e',
};
export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Rara',
  epic: 'Épica',
  legendary: 'Lendária',
};

export const WEAPONS: Record<string, WeaponDef> = {
  warden: {
    id: 'warden', name: 'Warden M9', category: 'pistol', rarity: 'common', boxWeight: 0,
    damage: 67, pellets: 1, rpm: 420, auto: false, spread: 0.014, adsSpread: 0.003,
    recoil: 1.6, recoilH: 0.4, mag: 8, reserve: 64, reload: 1.45, range: 18, maxRange: 60,
    headMult: 4.0, pierce: 0, moveMult: 1.0, adsFov: 0.85, tierNames: ['Warden Mk I', 'Warden Mk II', 'Duas Viúvas'],
  },
  revenant: {
    id: 'revenant', name: 'Revenant .50', category: 'pistol', rarity: 'rare', boxWeight: 9,
    damage: 161, pellets: 1, rpm: 170, auto: false, spread: 0.02, adsSpread: 0.004,
    recoil: 5.5, recoilH: 1.2, mag: 7, reserve: 49, reload: 1.9, range: 22, maxRange: 70,
    headMult: 3.5, pierce: 1, moveMult: 1.0, adsFov: 0.8, tierNames: ['Revenant Mk I', 'Revenant Mk II', 'Juízo Final'],
  },
  wasp: {
    id: 'wasp', name: 'Wasp SMG', category: 'smg', rarity: 'common', boxWeight: 10,
    damage: 47, pellets: 1, rpm: 860, auto: true, spread: 0.034, adsSpread: 0.012,
    recoil: 0.85, recoilH: 0.55, mag: 32, reserve: 192, reload: 1.9, range: 14, maxRange: 45,
    headMult: 2.7, pierce: 0, moveMult: 1.0, adsFov: 0.85, wallCost: 1000,
    tierNames: ['Wasp Mk I', 'Wasp Mk II', 'Enxame Rubro'],
  },
  stinger: {
    id: 'stinger', name: 'Stinger MP', category: 'smg', rarity: 'rare', boxWeight: 10,
    damage: 55, pellets: 1, rpm: 720, auto: true, spread: 0.03, adsSpread: 0.01,
    recoil: 0.95, recoilH: 0.45, mag: 40, reserve: 240, reload: 2.1, range: 16, maxRange: 50,
    headMult: 2.8, pierce: 0, moveMult: 1.0, adsFov: 0.85,
    tierNames: ['Stinger Mk I', 'Stinger Mk II', 'Ferrão do Abismo'],
  },
  deacon: {
    id: 'deacon', name: 'Deacon DMR', category: 'ar', rarity: 'common', boxWeight: 6,
    damage: 120, pellets: 1, rpm: 300, auto: false, spread: 0.02, adsSpread: 0.002,
    recoil: 2.6, recoilH: 0.5, mag: 10, reserve: 80, reload: 2.0, range: 35, maxRange: 90,
    headMult: 3.1, pierce: 1, moveMult: 0.95, adsFov: 0.7, wallCost: 600,
    tierNames: ['Deacon Mk I', 'Deacon Mk II', 'Arcebispo'],
  },
  ranger: {
    id: 'ranger', name: 'AR-7 Ranger', category: 'ar', rarity: 'common', boxWeight: 11,
    damage: 68, pellets: 1, rpm: 620, auto: true, spread: 0.028, adsSpread: 0.006,
    recoil: 1.15, recoilH: 0.5, mag: 30, reserve: 180, reload: 2.25, range: 30, maxRange: 80,
    headMult: 2.9, pierce: 0, moveMult: 0.93, adsFov: 0.78, wallCost: 1400,
    tierNames: ['Ranger Mk I', 'Ranger Mk II', 'Patrulheiro Fantasma'],
  },
  kestrel: {
    id: 'kestrel', name: 'Kestrel BR', category: 'ar', rarity: 'rare', boxWeight: 9,
    damage: 94, pellets: 1, rpm: 900, auto: false, burst: 3, spread: 0.022, adsSpread: 0.004,
    recoil: 1.3, recoilH: 0.35, mag: 30, reserve: 150, reload: 2.4, range: 35, maxRange: 90,
    headMult: 3.0, pierce: 1, moveMult: 0.93, adsFov: 0.75,
    tierNames: ['Kestrel Mk I', 'Kestrel Mk II', 'Falcão de Cinzas'],
  },
  breacher: {
    id: 'breacher', name: 'Breacher 12', category: 'shotgun', rarity: 'common', boxWeight: 10,
    damage: 55, pellets: 8, rpm: 75, auto: false, spread: 0.085, adsSpread: 0.065,
    recoil: 6, recoilH: 1.5, mag: 6, reserve: 48, reload: 0.45, shellReload: 0.45, range: 7, maxRange: 25,
    headMult: 1.8, pierce: 0, moveMult: 0.95, adsFov: 0.9, wallCost: 1500,
    tierNames: ['Breacher Mk I', 'Breacher Mk II', 'Rompe-Túmulos'],
  },
  hellhound: {
    id: 'hellhound', name: 'Hellhound Auto', category: 'shotgun', rarity: 'epic', boxWeight: 7,
    damage: 39, pellets: 8, rpm: 260, auto: true, spread: 0.09, adsSpread: 0.07,
    recoil: 3.5, recoilH: 1.4, mag: 12, reserve: 72, reload: 2.6, range: 8, maxRange: 25,
    headMult: 1.8, pierce: 0, moveMult: 0.94, adsFov: 0.9, tierNames: ['Hellhound Mk I', 'Hellhound Mk II', 'Cão do Inferno'],
  },
  longshot: {
    id: 'longshot', name: 'Longshot .338', category: 'sniper', rarity: 'epic', boxWeight: 7,
    damage: 507, pellets: 1, rpm: 52, auto: false, spread: 0.06, adsSpread: 0.0,
    recoil: 7, recoilH: 1.0, mag: 5, reserve: 30, reload: 3.0, range: 80, maxRange: 150,
    headMult: 5.0, pierce: 4, moveMult: 0.85, adsFov: 0.32, scope: true,
    tierNames: ['Longshot Mk I', 'Longshot Mk II', 'Olho do Ceifador'],
  },
  grinder: {
    id: 'grinder', name: 'Grinder LMG', category: 'lmg', rarity: 'epic', boxWeight: 7,
    damage: 78, pellets: 1, rpm: 700, auto: true, spread: 0.04, adsSpread: 0.012,
    recoil: 1.1, recoilH: 0.8, mag: 100, reserve: 400, reload: 5.0, range: 30, maxRange: 80,
    headMult: 2.5, pierce: 2, moveMult: 0.82, adsFov: 0.8, tierNames: ['Grinder Mk I', 'Grinder Mk II', 'Moedor de Ossos'],
  },
  thumper: {
    id: 'thumper', name: 'Thumper GL', category: 'special', rarity: 'epic', boxWeight: 5,
    damage: 150, pellets: 1, rpm: 70, auto: false, spread: 0.01, adsSpread: 0.004,
    recoil: 5, recoilH: 1, mag: 6, reserve: 30, reload: 3.0, range: 60, maxRange: 60,
    headMult: 1, pierce: 0, moveMult: 0.9, adsFov: 0.85,
    projectile: { speed: 30, gravity: 9, radius: 4.5, splash: 812, kind: 'grenade' },
    tierNames: ['Thumper Mk I', 'Thumper Mk II', 'Trovão Sepulcral'],
  },
  plasma: {
    id: 'plasma', name: 'Plasma Caster', category: 'special', rarity: 'legendary', boxWeight: 3,
    damage: 312, pellets: 1, rpm: 190, auto: false, spread: 0.008, adsSpread: 0.002,
    recoil: 2.4, recoilH: 0.6, mag: 20, reserve: 140, reload: 2.4, range: 80, maxRange: 80,
    headMult: 1.5, pierce: 0, moveMult: 0.95, adsFov: 0.85,
    projectile: { speed: 48, gravity: 0, radius: 3.0, splash: 624, kind: 'plasma' },
    tierNames: ['Plasma Mk I', 'Plasma Mk II', 'Núcleo Estelar'],
  },
  arc: {
    id: 'arc', name: 'Arc Thrower', category: 'special', rarity: 'legendary', boxWeight: 2.5,
    damage: 1265, pellets: 1, rpm: 95, auto: false, spread: 0.01, adsSpread: 0.004,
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
    damage: 142, pellets: 1, rpm: 190, auto: false, spread: 0.015, adsSpread: 0.0025,
    recoil: 4.2, recoilH: 0.9, mag: 6, reserve: 54, reload: 2.2, range: 24, maxRange: 70,
    headMult: 3.8, pierce: 1, moveMult: 1.0, adsFov: 0.8, tierNames: ['Drifter Mk I', 'Drifter Mk II', 'Andarilho Sem Nome'],
  },
  // Single-action .44 with a loading gate: hits harder than the Drifter, cocked by the thumb after
  // every shot and reloaded one round at a time (an interrupted reload keeps the rounds loaded).
  undertaker: {
    id: 'undertaker', name: 'Undertaker .44', category: 'pistol', rarity: 'epic', boxWeight: 6, boxOnly: true,
    damage: 236, pellets: 1, rpm: 125, auto: false, spread: 0.017, adsSpread: 0.0028,
    recoil: 6.4, recoilH: 1.4, mag: 6, reserve: 48, reload: 0.42, shellReload: 0.42, range: 26, maxRange: 75,
    headMult: 3.8, pierce: 2, moveMult: 1.0, adsFov: 0.8, tierNames: ['Undertaker Mk I', 'Undertaker Mk II', 'Coveiro Rubro'],
  },
  // Engraved eight-shot .45 swing-out: the most accurate sidearm, heavy damage that pierces a line
  // of the horde and devastating headshots; full moon clip reload.
  sovereign: {
    id: 'sovereign', name: 'Sovereign .45', category: 'pistol', rarity: 'legendary', boxWeight: 2.5, boxOnly: true,
    damage: 317, pellets: 1, rpm: 150, auto: false, spread: 0.008, adsSpread: 0.0012,
    recoil: 5.2, recoilH: 0.8, mag: 8, reserve: 64, reload: 2.35, range: 34, maxRange: 90,
    headMult: 4.6, pierce: 2, moveMult: 1.0, adsFov: 0.78, tierNames: ['Sovereign Mk I', 'Sovereign Mk II', 'Coroa de Ossos'],
  },
  // Vega's own top-break .45: her starting sidearm, bound to her. Fewer, heavier rounds than the
  // Warden at a similar damage output; the hinged frame makes it the quickest revolver to reload.
  lodestar: {
    id: 'lodestar', name: 'Lodestar .45', category: 'pistol', rarity: 'common', boxWeight: 0, exclusive: 'vega',
    damage: 100, pellets: 1, rpm: 250, auto: false, spread: 0.014, adsSpread: 0.003,
    recoil: 3.0, recoilH: 0.6, mag: 6, reserve: 54, reload: 1.75, range: 20, maxRange: 62,
    headMult: 4.2, pierce: 0, moveMult: 1.0, adsFov: 0.84, tierNames: ['Lodestar Mk I', 'Lodestar Mk II', 'Supernova'],
  },
  // --------------------------------------------------------------------------------- pistols
  // Full-size tactical .45 sold on the walls: the reliable upgrade over the starting sidearm, with
  // more damage per round, a 12-round magazine and a flat, accurate shot. Never in the box: an uncommon,
  // so it hangs only on the walls of the later rooms (behind at least two doors).
  marshal: {
    id: 'marshal', name: 'Marshal .45T', category: 'pistol', rarity: 'uncommon', boxWeight: 0,
    damage: 95, pellets: 1, rpm: 360, auto: false, spread: 0.012, adsSpread: 0.0024,
    recoil: 2.2, recoilH: 0.5, mag: 12, reserve: 96, reload: 1.55, range: 22, maxRange: 66,
    headMult: 3.9, pierce: 0, moveMult: 1.0, adsFov: 0.84, wallCost: 850,
    tierNames: ['Marshal Mk I', 'Marshal Mk II', 'Lei da Fronteira'],
  },
  // Ossian's suppressed 9 mm: his starting sidearm, bound to him. Same output as the other starting
  // sidearms, spread across a larger magazine; the suppressor softens report, flash and kick.
  wraith: {
    id: 'wraith', name: 'Wraith 9 SD', category: 'pistol', rarity: 'common', boxWeight: 0, exclusive: 'ossian',
    damage: 73, pellets: 1, rpm: 360, auto: false, spread: 0.012, adsSpread: 0.0026,
    recoil: 1.3, recoilH: 0.35, mag: 12, reserve: 72, reload: 1.6, range: 20, maxRange: 60,
    headMult: 4.1, pierce: 0, moveMult: 1.0, adsFov: 0.84, suppressed: true, tierNames: ['Wraith Mk I', 'Wraith Mk II', 'Sussurro da Cova'],
  },
  // Marlow's select-fire machine pistol: her starting sidearm and a mystery-box find for the others.
  // Fully automatic and fast, light per round, with recoil and spread that climb through a long burst.
  lancet: {
    id: 'lancet', name: 'Lancet 9A', category: 'pistol', rarity: 'rare', boxWeight: 8, boxOnly: true,
    damage: 40, pellets: 1, rpm: 900, auto: true, spread: 0.028, adsSpread: 0.009,
    recoil: 0.85, recoilH: 0.6, mag: 20, reserve: 120, reload: 1.85, range: 14, maxRange: 45,
    headMult: 2.9, pierce: 0, moveMult: 1.0, adsFov: 0.86, ramp: { per: 0.09, max: 1.1, reset: 0.22 },
    tierNames: ['Lancet Mk I', 'Lancet Mk II', 'Bisturi Rubro'],
  },
  // ------------------------------------------------------------------------ arsenal expansion
  // Values are set against the existing sheet: damage per second (damage x pellets x rpm / 60) of the
  // commons it competes with (Ranger 537, Wasp 516, Breacher 420, Deacon 460), rare ~+10-25 %, epic
  // ~+30-45 %, legendary ~+55-90 %, paid for with slower handling, smaller reserves or a long reload.

  // Recoilless 84 mm tube: one rocket at a time, breech-loaded. Huge splash for crowds, but only
  // eight rockets in total and a long reload, so it never replaces a conventional weapon.
  bazooka: {
    id: 'bazooka', name: 'Bazuca RK-84', category: 'special', rarity: 'epic', boxWeight: 4, family: 'bazooka',
    caliber: 'Foguete HE 84 mm', variant: 'Lança-foguetes sem recuo de 84 mm, culatra basculante, luneta 3x',
    damage: 500, pellets: 1, rpm: 40, auto: false, spread: 0.012, adsSpread: 0.003,
    recoil: 4.5, recoilH: 1.0, mag: 1, reserve: 7, reload: 3.2, range: 80, maxRange: 80,
    headMult: 1, pierce: 0, moveMult: 0.82, adsFov: 0.8,
    projectile: { speed: 34, gravity: 2, radius: 6, splash: 2000, kind: 'rocket' },
    tierNames: ['RK-84 Mk I', 'RK-84 Mk II', 'Fim do Mundo'],
  },
  // Pan-fed light machine gun: flat 47-round pan on top, slow steady cyclic rate.
  bulwark: {
    id: 'bulwark', name: 'Bulwark P-47', category: 'lmg', rarity: 'rare', boxWeight: 7, family: 'hmg',
    caliber: '7,62×54 mmR', variant: 'Metralhadora de carregador-prato superior (47 tiros), bipé e quebra-chamas cônico',
    damage: 87, pellets: 1, rpm: 560, auto: true, spread: 0.036, adsSpread: 0.01,
    recoil: 1.2, recoilH: 0.6, mag: 47, reserve: 282, reload: 3.4, range: 32, maxRange: 85,
    headMult: 2.6, pierce: 1, moveMult: 0.84, adsFov: 0.8, ramp: { per: 0.02, max: 0.5, reset: 0.3 },
    tierNames: ['Bulwark Mk I', 'Bulwark Mk II', 'Muralha de Ferro'],
  },
  // Belt-fed general-purpose machine gun with a perforated barrel jacket: 120-round belt.
  ravager: {
    id: 'ravager', name: 'Ravager GPMG', category: 'lmg', rarity: 'epic', boxWeight: 5.5, family: 'hmg',
    caliber: '7,92×57 mm', variant: 'Metralhadora de uso geral alimentada por fita, camisa perfurada e caixa de 120',
    damage: 73, pellets: 1, rpm: 820, auto: true, spread: 0.042, adsSpread: 0.013,
    recoil: 1.0, recoilH: 0.9, mag: 120, reserve: 480, reload: 5.4, range: 30, maxRange: 80,
    headMult: 2.5, pierce: 2, moveMult: 0.8, adsFov: 0.8, ramp: { per: 0.02, max: 0.6, reset: 0.3 },
    tierNames: ['Ravager Mk I', 'Ravager Mk II', 'Devastador'],
  },
  // Classic turn-bolt hunting rifle with a 4x scope, loaded through the top with a stripper clip.
  huntsman: {
    id: 'huntsman', name: 'Huntsman .30-06', category: 'sniper', rarity: 'rare', boxWeight: 7, family: 'sniper',
    caliber: '.30-06 Springfield', variant: 'Ferrolho rotativo clássico, coronha de nogueira, luneta 4x, carregado por pente',
    damage: 390, pellets: 1, rpm: 50, auto: false, spread: 0.05, adsSpread: 0.0,
    recoil: 6, recoilH: 1.0, mag: 5, reserve: 35, reload: 2.8, range: 70, maxRange: 140,
    headMult: 4.6, pierce: 3, moveMult: 0.87, adsFov: 0.34, scope: true,
    tierNames: ['Huntsman Mk I', 'Huntsman Mk II', 'Caçador de Almas'],
  },
  // Semi-automatic .50 anti-materiel rifle: punches through a whole line of the horde.
  bastion: {
    id: 'bastion', name: 'Bastion .50', category: 'sniper', rarity: 'epic', boxWeight: 5.5, family: 'sniper',
    caliber: '.50 BMG', variant: 'Antimaterial semiautomático, freio de boca duplo, bipé e carregador de 10',
    damage: 442, pellets: 1, rpm: 90, auto: false, spread: 0.07, adsSpread: 0.0,
    recoil: 8.5, recoilH: 1.6, mag: 10, reserve: 40, reload: 3.4, range: 90, maxRange: 160,
    headMult: 4.5, pierce: 6, moveMult: 0.8, adsFov: 0.3, scope: true,
    tierNames: ['Bastion Mk I', 'Bastion Mk II', 'Fortaleza'],
  },
  // Engraved straight-pull precision rifle in a laminated thumbhole stock: fastest bolt, heaviest hit.
  requiem: {
    id: 'requiem', name: 'Requiem 7mm', category: 'sniper', rarity: 'legendary', boxWeight: 2.5, family: 'sniper',
    caliber: '7 mm Rem. Mag.', variant: 'Ferrolho linear (straight-pull), coronha laminada thumbhole, báscula gravada',
    damage: 676, pellets: 1, rpm: 75, auto: false, spread: 0.05, adsSpread: 0.0,
    recoil: 6.5, recoilH: 1.0, mag: 5, reserve: 40, reload: 2.9, range: 100, maxRange: 180,
    headMult: 5.5, pierce: 6, moveMult: 0.88, adsFov: 0.28, scope: true,
    tierNames: ['Requiem Mk I', 'Requiem Mk II', 'Missa dos Mortos'],
  },
  // Trench pump gun: perforated heat shield and bayonet lug; harder hitting than the Breacher.
  trench: {
    id: 'trench', name: 'Trench 12', category: 'shotgun', rarity: 'rare', boxWeight: 8, family: 'shotgun',
    caliber: '12 ga 00 Buck', variant: 'Pump de trincheira com cão exposto, guarda-calor perfurado e ressalto de baioneta',
    damage: 60, pellets: 8, rpm: 85, auto: false, spread: 0.08, adsSpread: 0.062,
    recoil: 6, recoilH: 1.5, mag: 6, reserve: 54, reload: 0.45, shellReload: 0.45, range: 8, maxRange: 26,
    headMult: 1.8, pierce: 0, moveMult: 0.95, adsFov: 0.9, tierNames: ['Trench Mk I', 'Trench Mk II', 'Terra de Ninguém'],
  },
  // Side-by-side double: two barrels, two shots back to back, both reloaded at once.
  ferryman: {
    id: 'ferryman', name: 'Ferryman SxS', category: 'shotgun', rarity: 'rare', boxWeight: 8, family: 'shotgun',
    caliber: '12 ga 00 Buck', variant: 'Paralela de canos lado a lado, abertura basculante, extratores e dois gatilhos',
    damage: 68, pellets: 9, rpm: 240, auto: false, spread: 0.1, adsSpread: 0.08,
    recoil: 7, recoilH: 1.8, mag: 2, reserve: 40, reload: 2.3, range: 7, maxRange: 22,
    headMult: 1.8, pierce: 0, moveMult: 0.97, adsFov: 0.9, tierNames: ['Ferryman Mk I', 'Ferryman Mk II', 'Barqueiro'],
  },
  // Inertia-driven semi-automatic with a tube magazine: fast follow-ups and quick loading.
  vanguard: {
    id: 'vanguard', name: 'Vanguard SA-12', category: 'shotgun', rarity: 'epic', boxWeight: 5.5, family: 'shotgun',
    caliber: '12 ga 00 Buck', variant: 'Semiautomática por inércia, tubo de 8, coronha ajustável e porta-cartuchos lateral',
    damage: 49, pellets: 8, rpm: 200, auto: false, spread: 0.075, adsSpread: 0.055,
    recoil: 4.2, recoilH: 1.3, mag: 8, reserve: 64, reload: 0.36, shellReload: 0.36, range: 9, maxRange: 28,
    headMult: 1.8, pierce: 0, moveMult: 0.94, adsFov: 0.88, tierNames: ['Vanguard Mk I', 'Vanguard Mk II', 'Linha de Frente'],
  },
  // Engraved lever-action 10 gauge: the heaviest shotgun shell in the game, pellets that tear through.
  deadwood: {
    id: 'deadwood', name: 'Deadwood 10', category: 'shotgun', rarity: 'legendary', boxWeight: 2.5, family: 'shotgun',
    caliber: '10 ga Magnum', variant: 'Shotgun de alavanca com báscula gravada, coronha de nogueira e carga pela janela',
    damage: 83, pellets: 9, rpm: 120, auto: false, spread: 0.07, adsSpread: 0.05,
    recoil: 6.5, recoilH: 1.6, mag: 7, reserve: 56, reload: 0.42, shellReload: 0.42, range: 10, maxRange: 30,
    headMult: 1.9, pierce: 1, moveMult: 0.94, adsFov: 0.9, tierNames: ['Deadwood Mk I', 'Deadwood Mk II', 'Madeira Morta'],
  },
  // Semi-automatic service rifle fed by an eight-round en-bloc clip that pings out when empty.
  garrison: {
    id: 'garrison', name: 'Garrison M1', category: 'ar', rarity: 'rare', boxWeight: 8, family: 'rifle', enbloc: true,
    caliber: '.30-06 Springfield', variant: 'Fuzil semiautomático de serviço, clipe en-bloc de 8, coronha de nogueira',
    damage: 153, pellets: 1, rpm: 330, auto: false, spread: 0.018, adsSpread: 0.0018,
    recoil: 2.8, recoilH: 0.5, mag: 8, reserve: 96, reload: 2.0, range: 40, maxRange: 100,
    headMult: 3.3, pierce: 2, moveMult: 0.93, adsFov: 0.72, tierNames: ['Garrison Mk I', 'Garrison Mk II', 'Guarnição Final'],
  },
  // Bullpup automatic rifle with an integrated optic: compact, steady and accurate.
  talon: {
    id: 'talon', name: 'Talon BPR', category: 'ar', rarity: 'epic', boxWeight: 5.5, family: 'rifle',
    caliber: '5,56×45 mm', variant: 'Bullpup automático com luneta integrada 1,5x e punho frontal rebatível',
    damage: 83, pellets: 1, rpm: 700, auto: true, spread: 0.024, adsSpread: 0.004,
    recoil: 1.0, recoilH: 0.4, mag: 30, reserve: 210, reload: 2.3, range: 34, maxRange: 90,
    headMult: 3.0, pierce: 1, moveMult: 0.93, adsFov: 0.7, tierNames: ['Talon Mk I', 'Talon Mk II', 'Garra Negra'],
  },
  // Milled-receiver Kalashnikov with wood furniture: hard-hitting, with a strong climbing recoil.
  ak47: {
    id: 'ak47', name: 'AK-47', category: 'ar', rarity: 'epic', boxWeight: 5.5, family: 'ak',
    caliber: '7,62×39 mm', variant: 'AK-47 Tipo 3, receptor fresado, guarda-mão e coronha de madeira, carregador curvo de 30',
    damage: 94, pellets: 1, rpm: 600, auto: true, spread: 0.03, adsSpread: 0.006,
    recoil: 1.5, recoilH: 0.7, mag: 30, reserve: 180, reload: 2.4, range: 30, maxRange: 85,
    headMult: 3.0, pierce: 1, moveMult: 0.92, adsFov: 0.78, ramp: { per: 0.05, max: 0.7, reset: 0.3 },
    tierNames: ['AK-47 Mk I', 'AK-47 Mk II', 'Kalash Rubro'],
  },
  // Brazilian paratrooper FAL: folding skeleton stock, 20-round 7.62 NATO magazine.
  parafal: {
    id: 'parafal', name: 'Parafal M964A1', category: 'ar', rarity: 'rare', boxWeight: 8, family: 'parafal',
    caliber: '7,62×51 mm NATO', variant: 'IMBEL M964A1 MD1 ParaFAL: coronha esqueletada rebatível, alça de transporte, carregador de 20',
    damage: 99, pellets: 1, rpm: 520, auto: true, spread: 0.03, adsSpread: 0.005,
    recoil: 1.9, recoilH: 0.6, mag: 20, reserve: 140, reload: 2.5, range: 35, maxRange: 95,
    headMult: 3.0, pierce: 1, moveMult: 0.92, adsFov: 0.76, tierNames: ['Parafal Mk I', 'Parafal Mk II', 'Boina Negra'],
  },
  // SCAR heavy pattern in flat dark earth: accurate 7.62 with a quick reload.
  scar: {
    id: 'scar', name: 'SCAR-H', category: 'ar', rarity: 'rare', boxWeight: 8, family: 'scar',
    caliber: '7,62×51 mm NATO', variant: 'SCAR-H (Mk 17) cor areia, coronha rebatível, alavanca de manejo à esquerda, carregador de 20',
    damage: 96, pellets: 1, rpm: 540, auto: true, spread: 0.026, adsSpread: 0.0045,
    recoil: 1.7, recoilH: 0.5, mag: 20, reserve: 140, reload: 2.3, range: 35, maxRange: 95,
    headMult: 3.0, pierce: 1, moveMult: 0.93, adsFov: 0.76, tierNames: ['SCAR-H Mk I', 'SCAR-H Mk II', 'Cicatriz'],
  },
  // Lever-action saddle carbine: precise, steady cadence, loaded round by round through the gate.
  frontier: {
    id: 'frontier', name: 'Frontier Carbine', category: 'ar', rarity: 'rare', boxWeight: 8, family: 'repeater',
    caliber: '.44-40 WCF', variant: 'Carabina de alavanca com receptor de aço, anel de sela e portinhola lateral',
    damage: 208, pellets: 1, rpm: 115, auto: false, spread: 0.02, adsSpread: 0.0015,
    recoil: 3.2, recoilH: 0.6, mag: 10, reserve: 70, reload: 0.38, shellReload: 0.38, range: 35, maxRange: 90,
    headMult: 3.7, pierce: 2, moveMult: 0.96, adsFov: 0.78, tierNames: ['Frontier Mk I', 'Frontier Mk II', 'Fronteira Sangrenta'],
  },
  // Slide-action rifle: the pump cycles faster than a lever.
  pilgrim: {
    id: 'pilgrim', name: 'Pilgrim Slide', category: 'ar', rarity: 'epic', boxWeight: 5.5, family: 'repeater',
    caliber: '.44-40 WCF', variant: 'Rifle de ação por bomba (slide-action) com cano octogonal e telha de madeira estriada',
    damage: 221, pellets: 1, rpm: 150, auto: false, spread: 0.018, adsSpread: 0.0014,
    recoil: 3.0, recoilH: 0.6, mag: 12, reserve: 84, reload: 0.36, shellReload: 0.36, range: 38, maxRange: 95,
    headMult: 3.7, pierce: 2, moveMult: 0.95, adsFov: 0.76, tierNames: ['Pilgrim Mk I', 'Pilgrim Mk II', 'Peregrino'],
  },
  // Engraved brass-frame lever rifle with a long tube loaded from the front.
  goldcrest: {
    id: 'goldcrest', name: 'Goldcrest Repeater', category: 'ar', rarity: 'legendary', boxWeight: 2.5, family: 'repeater',
    caliber: '.44 Henry', variant: 'Rifle de alavanca com báscula de latão gravada, cano octogonal e tubo carregado pela frente',
    damage: 273, pellets: 1, rpm: 160, auto: false, spread: 0.016, adsSpread: 0.0012,
    recoil: 3.2, recoilH: 0.6, mag: 15, reserve: 105, reload: 0.34, shellReload: 0.34, range: 40, maxRange: 100,
    headMult: 4.0, pierce: 3, moveMult: 0.95, adsFov: 0.76, tierNames: ['Goldcrest Mk I', 'Goldcrest Mk II', 'Coroa Dourada'],
  },
  // Compact submachine gun fed through the pistol grip, with a folding stock.
  viper: {
    id: 'viper', name: 'Viper 9', category: 'smg', rarity: 'rare', boxWeight: 8, family: 'smg',
    caliber: '9×19 mm', variant: 'Submetralhadora compacta de chapa estampada, carregador no punho e coronha rebatível',
    damage: 52, pellets: 1, rpm: 780, auto: true, spread: 0.032, adsSpread: 0.011,
    recoil: 0.9, recoilH: 0.5, mag: 32, reserve: 192, reload: 1.95, range: 15, maxRange: 48,
    headMult: 2.8, pierce: 0, moveMult: 1.0, adsFov: 0.85, ramp: { per: 0.05, max: 0.6, reset: 0.25 },
    tierNames: ['Viper Mk I', 'Viper Mk II', 'Víbora Negra'],
  },
  // Integrally suppressed roller-delayed SMG: quiet and accurate.
  hush: {
    id: 'hush', name: 'Hush SD9', category: 'smg', rarity: 'epic', boxWeight: 5.5, family: 'smg', suppressed: true,
    caliber: '9×19 mm', variant: 'Submetralhadora com supressor integral, ferrolho retardado por roletes e tubo de manejo',
    damage: 60, pellets: 1, rpm: 800, auto: true, spread: 0.026, adsSpread: 0.008,
    recoil: 0.75, recoilH: 0.35, mag: 30, reserve: 210, reload: 2.1, range: 18, maxRange: 52,
    headMult: 3.1, pierce: 0, moveMult: 1.0, adsFov: 0.84, ramp: { per: 0.04, max: 0.5, reset: 0.25 },
    tierNames: ['Hush Mk I', 'Hush Mk II', 'Silêncio Eterno'],
  },
  // Drum-fed wartime SMG with a wood stock and a perforated jacket: 71 rounds at a furious rate.
  tempest: {
    id: 'tempest', name: 'Tempest 71', category: 'smg', rarity: 'legendary', boxWeight: 2.5, family: 'smg',
    caliber: '7,62×25 mm', variant: 'Submetralhadora de tambor (71) com coronha de madeira e camisa perfurada',
    damage: 57, pellets: 1, rpm: 1000, auto: true, spread: 0.036, adsSpread: 0.012,
    recoil: 0.9, recoilH: 0.6, mag: 71, reserve: 284, reload: 2.9, range: 15, maxRange: 48,
    headMult: 2.9, pierce: 1, moveMult: 0.97, adsFov: 0.84, ramp: { per: 0.035, max: 0.7, reset: 0.25 },
    tierNames: ['Tempest Mk I', 'Tempest Mk II', 'Tormenta'],
  },
  // 1928 pattern Thompson: finned barrel, Cutts compensator, vertical foregrip, 30-round stick.
  thompson: {
    id: 'thompson', name: 'Thompson M1928', category: 'smg', rarity: 'rare', boxWeight: 8, family: 'thompson',
    caliber: '.45 ACP', variant: 'Thompson M1928A1: cano aletado, compensador Cutts, punho frontal vertical, carregador reto de 30',
    damage: 70, pellets: 1, rpm: 640, auto: true, spread: 0.03, adsSpread: 0.011,
    recoil: 1.15, recoilH: 0.55, mag: 30, reserve: 180, reload: 2.2, range: 16, maxRange: 50,
    headMult: 2.8, pierce: 0, moveMult: 0.97, adsFov: 0.84, ramp: { per: 0.05, max: 0.8, reset: 0.25 },
    tierNames: ['Thompson Mk I', 'Thompson Mk II', 'Máquina de Escrever de Chicago'],
  },
  // ------------------------------------------------------------------ scrap line (common wall buys)
  // Twelve improvised weapons built from junk: cheap, sold only on walls (some from a given round on),
  // useful through the first rounds and always weaker than the rare / epic guns they lead up to.

  // Gas-can hopper over a rusty pipe, a fuel nozzle for a grip: throws a fistful of scrap (bolts,
  // bottle necks, nuts) that flies and drops like thrown junk. Moderate damage, very wide pattern.
  junk: {
    id: 'junk', name: 'Atirador de Lixo', category: 'special', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 650,
    caliber: 'Sucata a granel', variant: 'Cano de ferro sobre galão de combustível, bico de bomba como empunhadura e câmara de pressão',
    damage: 30, pellets: 5, rpm: 95, auto: false, spread: 0.1, adsSpread: 0.075,
    recoil: 4.2, recoilH: 1.4, mag: 6, reserve: 36, reload: 2.7, range: 9, maxRange: 26,
    headMult: 1.8, pierce: 0, moveMult: 0.93, adsFov: 0.9,
    projectile: { speed: 36, gravity: 7, radius: 0, splash: 0, kind: 'junk', impact: true },
    tierNames: ['Atirador de Lixo Mk I', 'Atirador de Lixo Mk II', 'Caçamba do Fim do Mundo'],
  },
  // Braced slingshot with surgical tubing: one stone or steel ball per pull, accurate, rewards headshots.
  sling: {
    id: 'sling', name: 'Estilingue Reforçado', category: 'special', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 350,
    caliber: 'Pedras e esferas de aço', variant: 'Forquilha de madeira reforçada com tubo cirúrgico, apoio de pulso e bolsa de couro',
    damage: 62, pellets: 1, rpm: 80, auto: false, spread: 0.012, adsSpread: 0.003,
    recoil: 0.8, recoilH: 0.3, mag: 8, reserve: 64, reload: 2.1, range: 22, maxRange: 50,
    headMult: 3.6, pierce: 0, moveMult: 1.0, adsFov: 0.86,
    projectile: { speed: 44, gravity: 8, radius: 0, splash: 0, kind: 'stone', impact: true },
    tierNames: ['Estilingue Mk I', 'Estilingue Mk II', 'Davi'],
  },
  // CO2 framing nailer with the safety tip removed: fast, accurate, nails punch through a first body.
  nailer: {
    id: 'nailer', name: 'Pistola de Pregos', category: 'pistol', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 450,
    caliber: 'Pregos de 3"', variant: 'Pregadeira pneumática a cilindro de CO2, pente de pregos em fita e guia de nariz',
    damage: 32, pellets: 1, rpm: 380, auto: false, spread: 0.018, adsSpread: 0.005,
    recoil: 0.9, recoilH: 0.35, mag: 24, reserve: 144, reload: 2.0, range: 16, maxRange: 40,
    headMult: 3.5, pierce: 1, moveMult: 1.0, adsFov: 0.86,
    tierNames: ['Pregadeira Mk I', 'Pregadeira Mk II', 'Crucificadora'],
  },
  // Bell-mouthed blunderbuss with a wooden stock: lobs a whole coconut that bowls creatures over.
  coconut: {
    id: 'coconut', name: 'Lança-Coco', category: 'special', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 850, wallRound: 3,
    caliber: 'Cocos inteiros', variant: 'Bacamarte de boca de sino com coronha de madeira, culatra basculante e mola de compressão',
    damage: 150, pellets: 1, rpm: 70, auto: false, spread: 0.01, adsSpread: 0.004,
    recoil: 5.5, recoilH: 1.2, mag: 1, reserve: 18, reload: 1.7, range: 30, maxRange: 30,
    headMult: 2.0, pierce: 0, moveMult: 0.92, adsFov: 0.88,
    projectile: { speed: 24, gravity: 11, radius: 0, splash: 0, kind: 'coconut', impact: true, knock: 1.5, bounces: 2, bounce: 0.42 },
    tierNames: ['Lança-Coco Mk I', 'Lança-Coco Mk II', 'Queda de Coqueiro'],
  },
  // Welded pipe with a gas valve and a striker: one charge of bolts and nails, brutal up close,
  // then a slow muzzle-up reload.
  pipecannon: {
    id: 'pipecannon', name: 'Canhão de Cano', category: 'shotgun', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 750, wallRound: 2,
    caliber: 'Carga de parafusos', variant: 'Cano soldado com registro de gás, percussor de mola e culatra rosqueada',
    damage: 56, pellets: 8, rpm: 60, auto: false, spread: 0.11, adsSpread: 0.09,
    recoil: 8, recoilH: 2.2, mag: 1, reserve: 16, reload: 2.6, range: 5, maxRange: 16,
    headMult: 1.8, pierce: 0, moveMult: 0.95, adsFov: 0.92,
    tierNames: ['Canhão de Cano Mk I', 'Canhão de Cano Mk II', 'Bocarra de Ferro'],
  },
  // Rack of four bottle rockets lit by a lighter: wobbly little rockets with small blasts.
  bottlerocket: {
    id: 'bottlerocket', name: 'Lança-Foguetes de Garrafa', category: 'special', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 1000, wallRound: 3,
    caliber: 'Foguetes de vareta', variant: 'Feixe de quatro tubos de papelão e lata, isqueiro de pederneira e pavio de ignição',
    damage: 55, pellets: 1, rpm: 110, auto: false, spread: 0.03, adsSpread: 0.018,
    recoil: 1.8, recoilH: 0.8, mag: 4, reserve: 24, reload: 3.0, range: 40, maxRange: 40,
    headMult: 1.5, pierce: 0, moveMult: 0.95, adsFov: 0.88,
    projectile: { speed: 22, gravity: 1.5, radius: 2.6, splash: 130, kind: 'bottle', impact: true, wobble: 1.5, fuse: 2.4 },
    tierNames: ['Garrafa Mk I', 'Garrafa Mk II', 'Réveillon dos Mortos'],
  },
  // Industrial dart pistol fed from a stick of steel darts: very fast, accurate, light hits.
  dartgun: {
    id: 'dartgun', name: 'Zarabatana Industrial', category: 'smg', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 600,
    caliber: 'Dardos de aço', variant: 'Pistola de dardos a ar comprimido, pente reto de dardos e acumulador sob o cano',
    damage: 22, pellets: 1, rpm: 660, auto: true, spread: 0.022, adsSpread: 0.007,
    recoil: 0.5, recoilH: 0.35, mag: 30, reserve: 180, reload: 1.9, range: 15, maxRange: 40,
    headMult: 3.0, pierce: 0, moveMult: 1.0, adsFov: 0.86,
    tierNames: ['Zarabatana Mk I', 'Zarabatana Mk II', 'Enxame de Agulhas'],
  },
  // Pocket stun gun overvolted with a scavenged capacitor bank: short sparks that slow what they hit.
  shock: {
    id: 'shock', name: 'Choque de Bolso', category: 'pistol', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 750, wallRound: 2,
    caliber: 'Célula de capacitor', variant: 'Atordoador de bolso com banco de capacitores, eletrodos expostos e bobina de ignição',
    damage: 40, pellets: 1, rpm: 260, auto: true, spread: 0.02, adsSpread: 0.01,
    recoil: 0.6, recoilH: 0.4, mag: 16, reserve: 96, reload: 2.2, range: 10, maxRange: 14,
    headMult: 1.6, pierce: 0, moveMult: 1.0, adsFov: 0.9,
    chain: { targets: 1, radius: 3.2, falloff: 0.5 }, shock: { dur: 2.2, mult: 0.5 },
    tierNames: ['Choque Mk I', 'Choque Mk II', 'Tempestade de Bolso'],
  },
  // Spring speargun with an air tank: one heavy harpoon, huge single-target damage, slow to reload.
  harpoon: {
    id: 'harpoon', name: 'Arpão Improvisado', category: 'special', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 1100, wallRound: 3,
    caliber: 'Arpão de aço', variant: 'Arbalete de pesca com elásticos duplos, tanque de ar e carretel de cabo',
    damage: 420, pellets: 1, rpm: 50, auto: false, spread: 0.008, adsSpread: 0.002,
    recoil: 3.4, recoilH: 0.8, mag: 1, reserve: 14, reload: 2.4, range: 40, maxRange: 40,
    headMult: 2.2, pierce: 0, moveMult: 0.93, adsFov: 0.8,
    projectile: { speed: 58, gravity: 3.5, radius: 0, splash: 0, kind: 'harpoon', impact: true },
    tierNames: ['Arpão Mk I', 'Arpão Mk II', 'Baleeiro'],
  },
  // Paintball marker with a gravity hopper: capsules burst into clouds that leave creatures groping blind.
  paint: {
    id: 'paint', name: 'Lança-Tinta', category: 'smg', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 700, wallRound: 2,
    caliber: 'Cápsulas de tinta', variant: 'Marcador de paintball com reservatório por gravidade, cilindro de CO2 e cano longo',
    damage: 18, pellets: 1, rpm: 420, auto: true, spread: 0.026, adsSpread: 0.012,
    recoil: 0.5, recoilH: 0.3, mag: 40, reserve: 160, reload: 2.3, range: 30, maxRange: 30,
    headMult: 2.0, pierce: 0, moveMult: 1.0, adsFov: 0.88,
    projectile: { speed: 40, gravity: 5, radius: 0, splash: 0, kind: 'paint', impact: true, cloud: { radius: 2.6, dur: 5 } },
    tierNames: ['Lança-Tinta Mk I', 'Lança-Tinta Mk II', 'Arco-Íris Cego'],
  },
  // Taped-grip revolver with a drilled barrel shroud: five heavy rounds through a loading gate.
  scraprevolver: {
    id: 'scraprevolver', name: 'Revólver de Sucata', category: 'pistol', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 800,
    caliber: '.38 recarregado', variant: 'Revólver de cinco tiros com camisa de cano furada, cabo enfaixado e ejetor de vareta',
    damage: 96, pellets: 1, rpm: 150, auto: false, spread: 0.017, adsSpread: 0.004,
    recoil: 4.2, recoilH: 1.0, mag: 5, reserve: 40, reload: 0.5, shellReload: 0.5, range: 20, maxRange: 55,
    headMult: 3.5, pierce: 0, moveMult: 1.0, adsFov: 0.82,
    tierNames: ['Revólver de Sucata Mk I', 'Revólver de Sucata Mk II', 'Ferro-Velho'],
  },
  // Sawed-off side-by-side with exposed hammers and a rope-wrapped grip: two shots, wide flat pattern.
  doublebarrel: {
    id: 'doublebarrel', name: 'Dupla de Cano', category: 'shotgun', rarity: 'common', boxWeight: 0, family: 'scrap', wallCost: 900, wallRound: 2,
    caliber: '12 ga chumbo grosso', variant: 'Paralela serrada com cães externos, empunhadura enrolada em corda e abertura basculante',
    damage: 40, pellets: 8, rpm: 260, auto: false, spread: 0.12, adsSpread: 0.1, spreadAspect: 1.7,
    recoil: 7, recoilH: 2.0, mag: 2, reserve: 30, reload: 2.4, range: 5, maxRange: 16,
    headMult: 1.8, pierce: 0, moveMult: 0.97, adsFov: 0.92,
    tierNames: ['Dupla de Cano Mk I', 'Dupla de Cano Mk II', 'Gêmeas do Ferro-Velho'],
  },
  // ------------------------------------------------------------------ uncommon line (experimental wall buys)
  // Eight experimental machines, a step above the scrap line: each one does something no gun does (areas,
  // statuses, piercing, shoving). Sold only on walls, from a given round on, for more than any scrap gun and
  // less than the classic rares; their single-target damage sits between the two lines, their crowd work
  // is what they are bought for.

  // Pressurised tank of corrosive sludge, a hand pump and a spray lance: a hissing stream that coats what it
  // hits (corrosion over time, eating visibly into the creature) and leaves smoking puddles that burn
  // whatever walks through them.
  acid: {
    id: 'acid', name: 'Pulverizador de Ácido', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1500, wallRound: 4,
    caliber: 'Lama corrosiva pressurizada', variant: 'Tanque de vidro blindado, bomba manual de pressão, lança de pulverização com válvula de agulha',
    damage: 14, pellets: 1, rpm: 600, auto: true, stream: true, spread: 0.035, adsSpread: 0.025,
    recoil: 0.15, recoilH: 0.12, mag: 60, reserve: 240, reload: 3.0, range: 14, maxRange: 14,
    headMult: 1.2, pierce: 0, moveMult: 0.95, adsFov: 0.92,
    projectile: { speed: 21, gravity: 9, radius: 0, splash: 0, kind: 'acid', impact: true, puddle: { radius: 1.1, dur: 6, dps: 34 } },
    acid: { dps: 55, dur: 3 },
    tierNames: ['Pulverizador Mk I', 'Pulverizador Mk II', 'Banho de Sal Grosso'],
  },
  // Belt-fed rotary nailer: four barrels around a hub fed from a drum of collated nails, spinning up as the
  // trigger is held; nails pass through the first creatures in line.
  nailgun: {
    id: 'nailgun', name: 'Metralhadora de Pregos', category: 'lmg', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1600, wallRound: 4,
    caliber: 'Pregos de 3" em tambor', variant: 'Cubo rotativo de quatro canos, tambor de pregos colados, compressor e mangueira',
    damage: 28, pellets: 1, rpm: 900, auto: true, spinup: { time: 0.55, from: 0.35 }, spread: 0.032, adsSpread: 0.018,
    recoil: 0.35, recoilH: 0.3, mag: 90, reserve: 270, reload: 3.4, range: 18, maxRange: 42,
    headMult: 2.6, pierce: 2, moveMult: 0.9, adsFov: 0.88, ramp: { per: 0.02, max: 0.5, reset: 0.3 },
    tierNames: ['Metralhadora de Pregos Mk I', 'Metralhadora de Pregos Mk II', 'Linha de Montagem'],
  },
  // Backpack-less flamethrower: a fuel bottle under the barrel, a pilot flame at the nozzle; a short roaring
  // cone that sets the whole front of a crowd alight.
  incinerator: {
    id: 'incinerator', name: 'Incinerador Portátil', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1750, wallRound: 5,
    caliber: 'Combustível gelificado', variant: 'Garrafa de combustível sob o cano, chama-piloto, bocal com defletor e regulador de pressão',
    damage: 18, pellets: 1, rpm: 600, auto: true, stream: true, spread: 0, adsSpread: 0,
    recoil: 0.1, recoilH: 0.1, mag: 100, reserve: 300, reload: 3.2, range: 7, maxRange: 7,
    headMult: 1, pierce: 0, moveMult: 0.93, adsFov: 0.94,
    cone: { range: 7, angle: 0.3, max: 8 }, burn: { dps: 55, dur: 3 },
    tierNames: ['Incinerador Mk I', 'Incinerador Mk II', 'Fornalha Ambulante'],
  },
  // Coilgun: a stack of copper coils around a rail, a capacitor bank that has to charge before each slug
  // leaves; the slug crosses a whole line of creatures.
  railgun: {
    id: 'railgun', name: 'Canhão Magnético', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1800, wallRound: 5,
    caliber: 'Lingote de aço ferromagnético', variant: 'Seis bobinas de cobre em série, trilho guia, banco de capacitores e mira de anel',
    damage: 420, pellets: 1, rpm: 50, auto: false, charge: { time: 0.7 }, spread: 0.006, adsSpread: 0.001,
    recoil: 4.5, recoilH: 0.8, mag: 5, reserve: 30, reload: 2.8, range: 60, maxRange: 80,
    headMult: 2.0, pierce: 8, pierceKeep: 0.9, moveMult: 0.92, adsFov: 0.7,
    tierNames: ['Canhão Magnético Mk I', 'Canhão Magnético Mk II', 'Acelerador de Partículas Caseiro'],
  },
  // Pneumatic canister launcher: lobs gas canisters that hiss open where they land, a green cloud that eats at
  // whatever stands in it.
  gaslauncher: {
    id: 'gaslauncher', name: 'Lança-Gás', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1400, wallRound: 3,
    caliber: 'Cilindros de gás tóxico', variant: 'Lançador pneumático de cano largo, cilindro de ar comprimido e tambor de quatro cápsulas',
    damage: 40, pellets: 1, rpm: 70, auto: false, spread: 0.02, adsSpread: 0.01,
    recoil: 2.6, recoilH: 0.8, mag: 4, reserve: 24, reload: 2.8, range: 30, maxRange: 30,
    headMult: 1.5, pierce: 0, moveMult: 0.94, adsFov: 0.88,
    projectile: { speed: 24, gravity: 9, radius: 0, splash: 0, kind: 'gas', impact: true, bounces: 1, bounce: 0.3, fuse: 1.6, gas: { radius: 2.8, dur: 7, dps: 70 } },
    tierNames: ['Lança-Gás Mk I', 'Lança-Gás Mk II', 'Névoa da Peste'],
  },
  // Ricochet launcher: magnetically wound steel spheres fired off an accelerator ring, bouncing off walls and
  // bodies alike until they burst.
  ricochet: {
    id: 'ricochet', name: 'Ricocheteador', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1450, wallRound: 3,
    caliber: 'Esferas de aço carregadas', variant: 'Anel acelerador frontal, tambor de seis esferas e núcleo de carga visível',
    damage: 70, pellets: 1, rpm: 150, auto: false, spread: 0.012, adsSpread: 0.004,
    recoil: 2.2, recoilH: 0.7, mag: 6, reserve: 36, reload: 2.6, range: 30, maxRange: 30,
    headMult: 1.6, pierce: 0, moveMult: 0.97, adsFov: 0.86,
    projectile: { speed: 30, gravity: 1.2, radius: 2.2, splash: 110, kind: 'ricochet', impact: true, bounces: 5, bounce: 0.92, fuse: 2.6, ricochet: true, pierce: { max: 5, loss: 0.08, minSpeed: 6 } },
    tierNames: ['Ricocheteador Mk I', 'Ricocheteador Mk II', 'Fliperama do Juízo'],
  },
  // Sonic emitter: a horn of stacked ceramic transducers in front of a capacitor; each pull is a pressure wave
  // that shoves the front of a crowd back and leaves it reeling.
  sonic: {
    id: 'sonic', name: 'Emissor Sônico', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1300, wallRound: 3,
    caliber: 'Célula de pulso acústico', variant: 'Corneta de transdutores cerâmicos, diafragma, capacitor de pulso e dissipadores',
    damage: 45, pellets: 1, rpm: 75, auto: false, spread: 0, adsSpread: 0,
    recoil: 3.2, recoilH: 0.6, mag: 8, reserve: 48, reload: 2.5, range: 8, maxRange: 8,
    headMult: 1, pierce: 0, moveMult: 0.97, adsFov: 0.92,
    cone: { range: 8, angle: 0.5, max: 10 }, blast: { push: 8, stun: 1.4 },
    tierNames: ['Emissor Sônico Mk I', 'Emissor Sônico Mk II', 'Trombeta de Jericó'],
  },
  // Saw launcher: a motor spins a circular blade up to speed and flings it; the blade cuts through a line of
  // creatures (taking limbs as it goes), glances off walls, and loses its bite with every body.
  sawlauncher: {
    id: 'sawlauncher', name: 'Lança-Serras', category: 'special', rarity: 'uncommon', boxWeight: 0, family: 'lab', wallCost: 1650, wallRound: 4,
    caliber: 'Discos de serra de 9"', variant: 'Motor elétrico com embreagem, braço de lançamento, guia de discos e carregador de seis lâminas',
    damage: 150, pellets: 1, rpm: 130, auto: false, spread: 0.008, adsSpread: 0.003,
    recoil: 2.0, recoilH: 0.9, mag: 6, reserve: 36, reload: 2.9, range: 35, maxRange: 35,
    headMult: 2.0, pierce: 0, moveMult: 0.95, adsFov: 0.86,
    projectile: { speed: 34, gravity: 1.5, radius: 0, splash: 0, kind: 'saw', impact: true, bounces: 2, bounce: 0.75, pierce: { max: 5, loss: 0.18, minSpeed: 9 } },
    tierNames: ['Lança-Serras Mk I', 'Lança-Serras Mk II', 'Serraria do Apocalipse'],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS);
/** The revolver line (box tiers rare / epic / legendary plus Vega's own). */
export const REVOLVER_IDS = ['drifter', 'undertaker', 'sovereign', 'lodestar'] as const;

/** The pistol line added with the survivors' own sidearms (wall / Ossian / Marlow). */
export const PISTOL_IDS = ['marshal', 'wraith', 'lancet'] as const;

/** The arsenal expansion, by family (bazooka, machine guns, precision rifles, shotguns, rifles,
 * repeaters, AK-47, Parafal, submachine guns, SCAR, Thompson). */
export const EXPANSION_IDS = [
  'bazooka', 'bulwark', 'ravager', 'huntsman', 'bastion', 'requiem', 'trench', 'ferryman', 'vanguard', 'deadwood',
  'garrison', 'talon', 'frontier', 'pilgrim', 'goldcrest', 'ak47', 'parafal', 'viper', 'hush', 'tempest', 'scar', 'thompson',
] as const;

/** The scrap line: twelve improvised commons sold only on walls (shared/mapgen places them per map). */
export const SCRAP_IDS = [
  'junk', 'sling', 'nailer', 'coconut', 'pipecannon', 'bottlerocket', 'dartgun', 'shock', 'harpoon', 'paint', 'scraprevolver', 'doublebarrel',
] as const;

/** The uncommon line: eight experimental machines sold only on walls (shared/mapgen places them per map). */
export const UNCOMMON_IDS = ['acid', 'nailgun', 'incinerator', 'railgun', 'gaslauncher', 'ricochet', 'sonic', 'sawlauncher'] as const;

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
/** Hand-cycled action after a shot (pump, bolt, lever) lasting `base` s, shortened to fit the fire interval. */
export function actionCycle(def: WeaponDef, tier: number, base: number): number {
  return Math.min(base, fireInterval(def, tier) * 0.92);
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
