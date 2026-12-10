import type { CharacterId } from '../constants';
import type { EnemyType } from '../enemies';
import type { WeaponState } from '../protocol';

export interface SimPlayer {
  id: number;
  name: string;
  character: CharacterId;
  connected: boolean;
  x: number; y: number; z: number;
  yaw: number; pitch: number;
  crouch: boolean; sprint: boolean; ads: boolean;
  lastInputTime: number;
  seq: number;
  corr: number;
  hp: number;
  maxHp: number;
  state: number;
  bleed: number;
  reviveProgress: number;
  reviver: number;
  reviveTarget: number;
  selfRevive: number; // >0 when last stand self revive is in progress
  points: number;
  weapons: WeaponState[];
  slot: number;
  reloadUntil: number;
  reloadStart: number;
  fireClock: number;
  /** consecutive shots of the current burst and when the last one left (progressive recoil) */
  spray: number;
  lastShot: number;
  lastDamage: number;
  perks: Set<string>;
  upgrades: Record<string, number>;
  grenades: number;
  nextMelee: number;
  /** sim time a charging weapon (magnetic cannon) started charging; -1 when not */
  chargeAt?: number;
  nextGrenade: number;
  choices: string[] | null;
  pendingPicks: number;
  relicClaimed: boolean;
  lastStandUsed: boolean;
  /** dance being played (index into DANCES, NO_DANCE when none), when it began and where the player stood */
  emote: number;
  emoteStart: number;
  emoteX: number; emoteY: number; emoteZ: number;
  /** barricade held for rebuilding (-1 none), progress of the plank in hand (0..1), planks paid this round */
  rebuild: number;
  rebuildT: number;
  rebuildPaid: number;
  /** hearing stunned by a scream (0..1, decays) */
  deaf: number;
  /** held by a creature (HOLD_*), and its id (-1 none): the server owns the position while held */
  hold: number;
  holdBy: number;
  stats: { kills: number; headshots: number; damage: number; earned: number; downs: number; revives: number; shots: number; hits: number };
}

export interface SimEnemy {
  id: number;
  type: EnemyType;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: number;
  stateT: number; // time in state
  target: number; // player id
  speed: number;
  runner: boolean;
  crawling: boolean;
  flags: number;
  attackCd: number;
  specialCd: number;
  grounded: boolean;
  spawnX: number; spawnZ: number; // emerge destination (cell center)
  ox: number; oz: number; // emerge origin (wall)
  lastProgress: number;
  bestDist: number;
  side: number; // hunter flank side
  phase: number; // boss phase
  leapTx: number; leapTz: number;
  invuln: number;
  stagger: number;
  dead: boolean;
  anim: number;
  /** entry passage the zombie is breaking in through (-1 once inside), its place at the barricade, arrival order */
  entry: number;
  slot: number;
  queue: number;
  /** player it swings at through the gaps during this ES_TEAR (-1: the swing goes into the planks) */
  tearPlayer: number;
  /**
   * Window maps (Escola): the window it is walking to across the campus (-1: hunting its prey directly), the time it
   * has been waiting at a full one, and how often it got stuck on the way (re-routed, then moved out of sight).
   */
  goal?: number;
  goalWait?: number;
  stuck?: number;
  // ---- special infected
  /** Aracnídeo: 0 floor, 1 climbing a wall, 2 on the ceiling */
  surf: number;
  /** rushing to a scream until this simulation time */
  lure: number;
  /** ability target point (arm lash, wall to climb, dash heading) */
  tx: number; tz: number;
  /** survivor held (-1 none) and how long it has been held */
  holdP: number;
  holdT: number;
  /** health when the current ability began (damage taken since can interrupt it) */
  abilityHp: number;
  /** length of the current ES_RECOVER */
  recover: number;
  // ---- localized damage
  /** remaining health of each body part (see shared/body.ts) */
  partHp: number[];
  /** shots received per part */
  partHits: number[];
  /** wound level 0..3 per part */
  wound: number[];
  /** bitmask of severed parts */
  severed: number;
  /** chest / abdomen already took a critical hit (knockdown happens once per part) */
  critMask: number;
  /** 1 = head destroyed, 2 = decapitated (both kill) */
  headGone: number;
  /** duration of the current knockdown */
  fallDur: number;
  /** last part that was hit (death reaction) */
  lastPart: number;
  /** electrified by the pocket stun gun: seconds left and speed multiplier */
  slow?: number;
  slowMult?: number;
  /** blinded by paint: seconds left, and the paint colour on it */
  blind?: number;
  paint?: number;
  // ---- uncommon line statuses (damage over time is applied in ticks of DOT_TICK)
  /** burning: seconds left, damage per second, who lit it */
  burn?: number; burnDps?: number; burnBy?: number;
  /** corroding: seconds left, damage per second, who coated it; how far the acid has eaten in (0..1, keeps) */
  acid?: number; acidDps?: number; acidBy?: number; corroded?: number;
  /** choking in a gas cloud: seconds left (refreshed while inside) */
  gas?: number;
  /** stunned by a pressure wave: seconds left */
  stun?: number;
  /** shoved: seconds of reduced grip on the floor (the push velocity carries it) */
  shove?: number;
  /** damage over time waiting for the next tick, and the time to it */
  dotAcc?: number; dotT?: number; dotBy?: number;
}

export interface SimProjectile {
  id: number;
  kind: number; // index in PROJ_KINDS
  owner: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  fuse: number;
  damage: number;
  splash: number;
  radius: number;
  gravity: number;
  age: number;
  weapon: string;
  /** scrap line: bounces left, piece / colour variant, swerve phase */
  bounces?: number;
  variant?: number;
  /** piercing rounds: creatures already struck (each one once) */
  hits?: number[];
  /** remaining energy of a piercing round (1 = full) */
  energy?: number;
}

export interface SimCloud {
  id: number;
  x: number; y: number; z: number;
  r: number;
  ttl: number;
  color: number;
  owner: number;
  /** AREA_PAINT (blinds), AREA_GAS (toxic), AREA_ACID (puddle on the floor) */
  kind?: number;
  /** damage per second to the creatures inside (gas, acid) */
  dps?: number;
}

export interface SimPowerup {
  id: number;
  kind: number;
  x: number; y: number; z: number;
  ttl: number;
}
