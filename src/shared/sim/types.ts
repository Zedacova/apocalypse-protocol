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
}

export interface SimPowerup {
  id: number;
  kind: number;
  x: number; y: number; z: number;
  ttl: number;
}
