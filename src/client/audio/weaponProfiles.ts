/**
 * Acoustic profile of every weapon: the physical traits its report is synthesised from (muzzle energy, barrel,
 * bullet speed, suppressor, compensator / brake, cylinder gap, action) and the mechanism its handling foley
 * comes from. Each gun is tuned individually; the class only selects the synthesis recipe.
 */

export type ShotClass =
  | 'pistol' | 'revolver' | 'smg' | 'rifle' | 'battle' | 'repeater' | 'sniper' | 'antimat'
  | 'shotgun' | 'lmg' | 'gl' | 'rocket' | 'plasma' | 'arc'
  /** scrap line: each weapon has its own physical recipe (audio/scrapSynth.ts) */
  | 'scrap'
  /** experimental line: each machine has its own physical recipe (audio/labSynth.ts) */
  | 'lab';

/**
 * Action noise heard by the shooter right after the report:
 * slide — light pistol slide; slideHeavy — big-bore slide; cylinder — revolver hand / bolt clicking the cylinder round;
 * openBolt — SMG / pan-gun bolt slamming forward; di — AR carrier + buffer spring twang; piston — long-stroke
 * steel carrier (AK); battle — heavy op-rod / short-stroke 7.62 action; belt — belt-fed feed pawl and link
 * strip; semiShotgun — big bolt of an auto shotgun; gl — launcher cylinder index; manual — none (the hand
 * cycles it, cued by the viewmodel); energy — capacitor whine.
 */
export type MechKind = 'slide' | 'slideHeavy' | 'cylinder' | 'openBolt' | 'di' | 'piston' | 'battle' | 'belt' | 'semiShotgun' | 'gl' | 'manual' | 'energy' | 'none';
/** Handling foley size: drives the pitch and mass of every mechanical sound of the gun. */
export type FoleySize = 'light' | 'medium' | 'heavy' | 'huge';

export interface ShotProfile {
  cls: ShotClass;
  /** muzzle energy, log-ish (0.3 suppressed 9 mm … 2 .50 BMG) */
  power: number;
  /** fundamental of the low boom (Hz) */
  body: number;
  /** centre of the mid "bark" (Hz) */
  bark: number;
  /** HF content of the blast (short barrels and compensators are brighter) 0..1 */
  bright: number;
  /** supersonic crack strength 0..1 (0 = subsonic) */
  crack: number;
  /** N-wave length (ms): grows with bullet length / diameter */
  bullet: number;
  suppressed?: boolean;
  /** muzzle brake / compensator side blast 0..1 */
  brake?: number;
  /** revolver cylinder-gap jet 0..1 */
  gap?: number;
  mech: MechKind;
  /** action noise delay after the report (ms) and level */
  mechT: number;
  mechGain: number;
  /** pitch scale of the action's steel (1 = rifle) */
  steel: number;
  /** gun's own decay length (s) */
  tail: number;
  /** rolling low "thunder" of big cartridges 0..1 */
  roll: number;
  /** loudness offset (dB) against the common target */
  loud: number;
  size: FoleySize;
}

const P = (cls: ShotClass, o: Partial<ShotProfile>): ShotProfile => ({
  cls, power: 0.8, body: 110, bark: 1800, bright: 0.7, crack: 0.8, bullet: 0.25, mech: 'none', mechT: 30, mechGain: 0.5,
  steel: 1, tail: 0.6, roll: 0, loud: 0, size: 'medium', ...o,
});

export const SHOT_PROFILE: Record<string, ShotProfile> = {
  // ------------------------------------------------------------------ pistols
  warden: P('pistol', { power: 0.5, body: 158, bark: 1900, bright: 0.72, crack: 0.35, bullet: 0.2, mech: 'slide', mechT: 16, mechGain: 0.55, steel: 1.2, tail: 0.45, loud: -1.5, size: 'light' }),
  revenant: P('pistol', { power: 1.0, body: 104, bark: 1300, bright: 0.82, crack: 0.55, bullet: 0.3, mech: 'slideHeavy', mechT: 22, mechGain: 0.6, steel: 0.95, tail: 0.8, roll: 0.15, loud: 0.8, size: 'light' }),
  marshal: P('pistol', { power: 0.66, body: 128, bark: 1450, bright: 0.6, crack: 0.08, bullet: 0.26, mech: 'slideHeavy', mechT: 18, mechGain: 0.55, steel: 1.05, tail: 0.55, loud: -0.8, size: 'light' }),
  wraith: P('pistol', { power: 0.3, body: 172, bark: 900, bright: 0.18, crack: 0, bullet: 0.2, suppressed: true, mech: 'slide', mechT: 12, mechGain: 0.9, steel: 1.2, tail: 0.25, loud: -6.5, size: 'light' }),
  lancet: P('pistol', { power: 0.5, body: 170, bark: 2150, bright: 0.85, crack: 0.35, bullet: 0.2, brake: 0.55, mech: 'slide', mechT: 13, mechGain: 0.5, steel: 1.28, tail: 0.32, loud: -1.4, size: 'light' }),
  // ------------------------------------------------------------------ revolvers (no slide: the cylinder gap spits gas, the hand indexes the cylinder)
  drifter: P('revolver', { power: 0.85, body: 124, bark: 1600, bright: 0.86, crack: 0.55, bullet: 0.22, gap: 0.7, mech: 'cylinder', mechT: 60, mechGain: 0.25, steel: 1.15, tail: 0.85, roll: 0.1, loud: 0.2, size: 'light' }),
  undertaker: P('revolver', { power: 1.08, body: 98, bark: 1250, bright: 0.8, crack: 0.5, bullet: 0.28, gap: 0.85, mech: 'cylinder', mechT: 70, mechGain: 0.25, steel: 0.95, tail: 1.05, roll: 0.25, loud: 1.0, size: 'light' }),
  sovereign: P('revolver', { power: 0.95, body: 112, bark: 1400, bright: 0.72, crack: 0.3, bullet: 0.27, gap: 0.75, mech: 'cylinder', mechT: 65, mechGain: 0.25, steel: 1.25, tail: 0.95, roll: 0.15, loud: 0.6, size: 'light' }),
  lodestar: P('revolver', { power: 0.72, body: 126, bark: 1500, bright: 0.66, crack: 0.12, bullet: 0.26, gap: 0.6, mech: 'cylinder', mechT: 55, mechGain: 0.25, steel: 1.05, tail: 0.75, loud: -0.5, size: 'light' }),
  // ------------------------------------------------------------------ submachine guns
  wasp: P('smg', { power: 0.4, body: 176, bark: 2250, bright: 0.72, crack: 0.3, bullet: 0.19, mech: 'openBolt', mechT: 22, mechGain: 0.5, steel: 1.2, tail: 0.3, loud: -2.4, size: 'light' }),
  stinger: P('smg', { power: 0.43, body: 166, bark: 2000, bright: 0.68, crack: 0.3, bullet: 0.2, mech: 'di', mechT: 24, mechGain: 0.45, steel: 1.25, tail: 0.32, loud: -2.0, size: 'light' }),
  viper: P('smg', { power: 0.42, body: 170, bark: 2050, bright: 0.7, crack: 0.32, bullet: 0.2, mech: 'openBolt', mechT: 24, mechGain: 0.5, steel: 1.08, tail: 0.32, loud: -2.0, size: 'light' }),
  hush: P('smg', { power: 0.28, body: 176, bark: 950, bright: 0.2, crack: 0.12, bullet: 0.2, suppressed: true, mech: 'openBolt', mechT: 18, mechGain: 0.95, steel: 1.12, tail: 0.24, loud: -6.5, size: 'light' }),
  tempest: P('smg', { power: 0.52, body: 158, bark: 2450, bright: 0.88, crack: 0.62, bullet: 0.21, brake: 0.25, mech: 'openBolt', mechT: 20, mechGain: 0.45, steel: 0.95, tail: 0.3, loud: -1.4, size: 'light' }),
  thompson: P('smg', { power: 0.56, body: 128, bark: 1400, bright: 0.55, crack: 0.05, bullet: 0.26, mech: 'openBolt', mechT: 30, mechGain: 0.6, steel: 0.8, tail: 0.4, loud: -1.3, size: 'medium' }),
  // ------------------------------------------------------------------ rifles
  ranger: P('rifle', { power: 0.8, body: 112, bark: 2100, bright: 0.8, crack: 0.85, bullet: 0.26, mech: 'di', mechT: 26, mechGain: 0.42, steel: 1.0, tail: 0.5, loud: 0, size: 'medium' }),
  kestrel: P('rifle', { power: 0.82, body: 108, bark: 2000, bright: 0.76, crack: 0.86, bullet: 0.27, mech: 'di', mechT: 25, mechGain: 0.42, steel: 0.96, tail: 0.6, loud: 0.2, size: 'medium' }),
  talon: P('rifle', { power: 0.8, body: 115, bark: 2200, bright: 0.82, crack: 0.85, bullet: 0.26, mech: 'di', mechT: 22, mechGain: 0.6, steel: 1.05, tail: 0.5, loud: 0, size: 'medium' }),
  ak47: P('rifle', { power: 0.92, body: 98, bark: 1700, bright: 0.76, crack: 0.86, bullet: 0.3, mech: 'piston', mechT: 30, mechGain: 0.5, steel: 0.86, tail: 0.55, roll: 0.1, loud: 0.5, size: 'medium' }),
  deacon: P('battle', { power: 1.15, body: 90, bark: 1600, bright: 0.72, crack: 0.92, bullet: 0.34, mech: 'battle', mechT: 30, mechGain: 0.42, steel: 0.9, tail: 1.1, roll: 0.35, loud: 1.5, size: 'medium' }),
  garrison: P('battle', { power: 1.25, body: 86, bark: 1500, bright: 0.66, crack: 0.95, bullet: 0.35, mech: 'battle', mechT: 34, mechGain: 0.45, steel: 0.84, tail: 1.05, roll: 0.4, loud: 1.6, size: 'medium' }),
  parafal: P('battle', { power: 1.15, body: 88, bark: 1550, bright: 0.74, crack: 0.94, bullet: 0.34, brake: 0.2, mech: 'battle', mechT: 30, mechGain: 0.45, steel: 0.88, tail: 0.62, roll: 0.25, loud: 1.0, size: 'medium' }),
  scar: P('battle', { power: 1.12, body: 92, bark: 1650, bright: 0.78, crack: 0.94, bullet: 0.33, brake: 0.25, mech: 'piston', mechT: 26, mechGain: 0.42, steel: 1.05, tail: 0.6, roll: 0.25, loud: 1.0, size: 'medium' }),
  hellhound: P('shotgun', { power: 1.1, body: 78, bark: 1100, bright: 0.66, crack: 0.18, bullet: 0.2, mech: 'semiShotgun', mechT: 34, mechGain: 0.5, steel: 0.9, tail: 0.6, roll: 0.2, loud: 1.0, size: 'heavy' }),
  // ------------------------------------------------------------------ black-powder-era repeaters (.44-40 / .44 Henry: big slow bullets, round boom, little crack)
  frontier: P('repeater', { power: 0.8, body: 115, bark: 1300, bright: 0.55, crack: 0.1, bullet: 0.28, mech: 'manual', tail: 0.95, roll: 0.2, loud: 0.2, size: 'medium' }),
  pilgrim: P('repeater', { power: 0.82, body: 118, bark: 1350, bright: 0.57, crack: 0.1, bullet: 0.28, mech: 'manual', tail: 0.95, roll: 0.2, loud: 0.3, size: 'medium' }),
  goldcrest: P('repeater', { power: 0.76, body: 121, bark: 1250, bright: 0.52, crack: 0.06, bullet: 0.28, mech: 'manual', tail: 0.9, roll: 0.15, loud: 0, size: 'medium' }),
  // ------------------------------------------------------------------ shotguns
  breacher: P('shotgun', { power: 1.2, body: 75, bark: 1050, bright: 0.62, crack: 0.15, bullet: 0.2, mech: 'manual', tail: 1.0, roll: 0.35, loud: 1.5, size: 'heavy' }),
  trench: P('shotgun', { power: 1.2, body: 76, bark: 1000, bright: 0.6, crack: 0.15, bullet: 0.2, mech: 'manual', tail: 1.0, roll: 0.35, loud: 1.5, size: 'heavy' }),
  ferryman: P('shotgun', { power: 1.25, body: 72, bark: 980, bright: 0.5, crack: 0.15, bullet: 0.2, mech: 'manual', tail: 1.05, roll: 0.4, loud: 1.6, size: 'heavy' }),
  vanguard: P('shotgun', { power: 1.15, body: 80, bark: 1100, bright: 0.64, crack: 0.15, bullet: 0.2, mech: 'semiShotgun', mechT: 36, mechGain: 0.45, steel: 0.92, tail: 0.85, roll: 0.3, loud: 1.3, size: 'heavy' }),
  deadwood: P('shotgun', { power: 1.45, body: 62, bark: 860, bright: 0.55, crack: 0.12, bullet: 0.2, mech: 'manual', tail: 1.25, roll: 0.55, loud: 2.0, size: 'heavy' }),
  // ------------------------------------------------------------------ precision rifles
  longshot: P('sniper', { power: 1.6, body: 72, bark: 1300, bright: 0.8, crack: 1, bullet: 0.42, brake: 0.5, mech: 'manual', tail: 1.7, roll: 0.8, loud: 2.4, size: 'heavy' }),
  huntsman: P('sniper', { power: 1.3, body: 84, bark: 1450, bright: 0.7, crack: 0.96, bullet: 0.35, mech: 'manual', tail: 1.4, roll: 0.6, loud: 2.0, size: 'medium' }),
  requiem: P('sniper', { power: 1.45, body: 79, bark: 1400, bright: 0.78, crack: 1, bullet: 0.37, brake: 0.3, mech: 'manual', tail: 1.5, roll: 0.7, loud: 2.2, size: 'heavy' }),
  bastion: P('antimat', { power: 2.0, body: 54, bark: 1000, bright: 0.9, crack: 1, bullet: 0.55, brake: 1, mech: 'battle', mechT: 40, mechGain: 0.4, steel: 0.68, tail: 2.0, roll: 1, loud: 3.2, size: 'huge' }),
  // ------------------------------------------------------------------ machine guns
  grinder: P('lmg', { power: 1.0, body: 95, bark: 1700, bright: 0.76, crack: 0.9, bullet: 0.3, mech: 'belt', mechT: 26, mechGain: 0.45, steel: 0.9, tail: 0.55, roll: 0.25, loud: 1.0, size: 'heavy' }),
  bulwark: P('lmg', { power: 1.1, body: 88, bark: 1500, bright: 0.7, crack: 0.92, bullet: 0.33, mech: 'openBolt', mechT: 30, mechGain: 0.55, steel: 0.78, tail: 0.6, roll: 0.3, loud: 1.0, size: 'heavy' }),
  ravager: P('lmg', { power: 1.1, body: 90, bark: 1850, bright: 0.84, crack: 0.95, bullet: 0.33, mech: 'belt', mechT: 20, mechGain: 0.4, steel: 0.95, tail: 0.45, roll: 0.25, loud: 1.0, size: 'heavy' }),
  // ------------------------------------------------------------------ launchers and energy
  thumper: P('gl', { power: 0.7, body: 96, bark: 480, bright: 0.3, crack: 0, bullet: 0, mech: 'gl', mechT: 80, mechGain: 0.35, steel: 0.8, tail: 0.7, loud: -0.5, size: 'heavy' }),
  bazooka: P('rocket', { power: 1.8, body: 50, bark: 700, bright: 0.6, crack: 0, bullet: 0, mech: 'none', tail: 1.6, roll: 0.8, loud: 2.5, size: 'huge' }),
  plasma: P('plasma', { power: 0.8, body: 90, bark: 1600, bright: 0.6, crack: 0, bullet: 0, mech: 'energy', mechT: 40, mechGain: 0.3, tail: 0.5, loud: -1, size: 'medium' }),
  arc: P('arc', { power: 0.8, body: 60, bark: 3000, bright: 0.9, crack: 0, bullet: 0, mech: 'energy', mechT: 40, mechGain: 0.3, tail: 0.6, loud: -1, size: 'medium' }),
  // ------------------------------------------------------------------ scrap line (improvised, early rounds): power is how hard the report
  // ducks the world, loud its level against the arsenal; the sound itself is each weapon's own recipe
  junk: P('scrap', { power: 0.7, body: 150, crack: 0, loud: 0.5, size: 'heavy' }),
  sling: P('scrap', { power: 0.25, body: 128, crack: 0, loud: -4.5, size: 'light' }),
  nailer: P('scrap', { power: 0.35, body: 220, crack: 0, loud: -2.5, size: 'medium' }),
  coconut: P('scrap', { power: 0.6, body: 95, crack: 0, loud: -1, size: 'heavy' }),
  pipecannon: P('scrap', { power: 1.3, body: 70, crack: 0, roll: 0.4, loud: 2.8, size: 'heavy' }),
  bottlerocket: P('scrap', { power: 0.45, body: 170, crack: 0, loud: 0, size: 'medium' }),
  dartgun: P('scrap', { power: 0.25, body: 200, crack: 0, loud: -4.5, size: 'light' }),
  shock: P('scrap', { power: 0.4, body: 75, crack: 0, loud: -2, size: 'light' }),
  harpoon: P('scrap', { power: 0.55, body: 74, crack: 0, loud: -2.5, size: 'heavy' }),
  paint: P('scrap', { power: 0.35, body: 190, crack: 0, loud: -3.5, size: 'medium' }),
  doublebarrel: P('shotgun', { power: 1.1, body: 80, bark: 1050, bright: 0.92, crack: 0, bullet: 0.3, mech: 'manual', tail: 0.75, roll: 0.25, loud: 2.0, size: 'medium' }),
  // ------------------------------------------------------------------ experimental line (uncommon wall buys): no powder,
  // power is the weight of the machine's own report; the continuous parts (flame, spray, motors, charge) are loops
  acid: P('lab', { power: 0.35, body: 140, crack: 0, loud: -3, size: 'heavy' }),
  nailgun: P('lab', { power: 0.5, body: 190, crack: 0, loud: -1.5, size: 'heavy' }),
  incinerator: P('lab', { power: 0.6, body: 80, crack: 0, loud: -1.5, size: 'heavy' }),
  railgun: P('lab', { power: 1.4, body: 60, crack: 0, roll: 0.3, loud: 2.2, size: 'heavy' }),
  gaslauncher: P('lab', { power: 0.8, body: 105, crack: 0, loud: -0.5, size: 'heavy' }),
  ricochet: P('lab', { power: 0.5, body: 210, crack: 0, loud: -2, size: 'medium' }),
  sonic: P('lab', { power: 1.0, body: 50, crack: 0, loud: 1, size: 'heavy' }),
  sawlauncher: P('lab', { power: 0.7, body: 175, crack: 0, loud: 0, size: 'heavy' }),
  scraprevolver: P('revolver', { power: 0.88, body: 132, bark: 1900, bright: 0.9, crack: 0.05, bullet: 0.26, gap: 1, mech: 'cylinder', mechT: 65, mechGain: 0.35, steel: 0.82, tail: 0.85, roll: 0.12, loud: 0.5, size: 'light' }),
};

export function shotProfile(id: string): ShotProfile { return SHOT_PROFILE[id] ?? SHOT_PROFILE.ranger; }

/** Handling family (reload / cycling foley) of each weapon. */
export type HandlingKind = 'pistol' | 'revolver' | 'smg' | 'rifle' | 'pump' | 'bolt' | 'lmg' | 'launcher' | 'energy' | 'lever' | 'break' | 'tubeAuto' | 'rocket'
  /** scrap line: the gun's own cue table (foleyMap SCRAP_CUES) and choreography marks (scrapMarks.ts) */
  | 'scrap';
export const HANDLING: Record<string, HandlingKind> = {
  drifter: 'revolver', undertaker: 'revolver', sovereign: 'revolver', lodestar: 'revolver',
  warden: 'pistol', revenant: 'pistol', marshal: 'pistol', wraith: 'pistol', lancet: 'pistol', wasp: 'smg', stinger: 'smg', deacon: 'rifle', ranger: 'rifle', kestrel: 'rifle',
  breacher: 'pump', hellhound: 'rifle', longshot: 'bolt', grinder: 'lmg', thumper: 'launcher', plasma: 'energy', arc: 'energy',
  bazooka: 'rocket', bulwark: 'lmg', ravager: 'lmg', huntsman: 'bolt', bastion: 'rifle', requiem: 'bolt',
  trench: 'pump', ferryman: 'break', vanguard: 'tubeAuto', deadwood: 'lever',
  garrison: 'rifle', talon: 'rifle', ak47: 'rifle', parafal: 'rifle', scar: 'rifle',
  frontier: 'lever', pilgrim: 'pump', goldcrest: 'lever',
  viper: 'smg', hush: 'smg', tempest: 'smg', thompson: 'smg',
  junk: 'scrap', sling: 'scrap', nailer: 'scrap', coconut: 'scrap', pipecannon: 'scrap', bottlerocket: 'scrap',
  dartgun: 'scrap', shock: 'scrap', harpoon: 'scrap', paint: 'scrap', doublebarrel: 'scrap', scraprevolver: 'revolver',
  // the experimental line plays its own cue tables too (foleyMap LAB_CUES, scrapMarks)
  acid: 'scrap', nailgun: 'scrap', incinerator: 'scrap', railgun: 'scrap', gaslauncher: 'scrap', ricochet: 'scrap', sonic: 'scrap', sawlauncher: 'scrap',
};
export const handling = (id: string): HandlingKind => HANDLING[id] ?? 'rifle';

/** Weapons whose magazines are polymer (drop thud instead of steel clatter). */
export const POLYMER_MAG = new Set(['warden', 'lancet', 'stinger', 'viper', 'hush', 'ranger', 'kestrel', 'talon', 'scar', 'wasp']);
/** Straight-pull bolt (no lift / turn-down clicks). */
export const STRAIGHT_PULL = new Set(['requiem']);
