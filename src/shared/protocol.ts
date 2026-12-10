import type { MapId } from './maps';
import type { CharacterId } from './constants';

export interface MatchSettings {
  seed: string;
  economy: 'shared' | 'individual';
  difficulty: 'normal' | 'hard';
  /** map of the match (shared/maps.ts MAP_IDS); the original 'rooms' map when absent */
  map?: MapId;
}

export interface PlayerInfo {
  id: number;
  name: string;
  character: CharacterId;
}

export interface LobbyPlayer extends PlayerInfo {
  ready: boolean;
}

export type UseKind = 'door' | 'wall' | 'perk' | 'box' | 'pap' | 'relic';

export type ClientMsg =
  | { t: 'create'; name: string; character: CharacterId; map?: MapId }
  | { t: 'join'; code: string; name: string; character: CharacterId }
  | { t: 'lobby'; character?: CharacterId; ready?: boolean }
  | { t: 'settings'; settings: Partial<MatchSettings> }
  | { t: 'start' }
  | { t: 'leave' }
  | { t: 'input'; seq: number; x: number; y: number; z: number; yaw: number; pitch: number; crouch: boolean; sprint: boolean; ads: boolean }
  | { t: 'fire'; slot: number; ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }
  | { t: 'reload' }
  | { t: 'switch'; slot: number }
  | { t: 'use'; kind: UseKind; id: number }
  | { t: 'melee'; dx: number; dz: number }
  | { t: 'grenade'; ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }
  | { t: 'revive'; target: number }
  | { t: 'pick'; index: number }
  /** start a dance (index into DANCES) or stop it (-1) */
  | { t: 'emote'; d: number }
  /** hold to rebuild barricade `id` (index into map.entries); -1 lets go */
  | { t: 'rebuild'; id: number }
  | { t: 'ping'; time: number }
  /** charging (on) / released (off) a weapon that charges: relayed to every client */
  | { t: 'charge'; on: boolean }
  | { t: 'loaded' };

export interface WeaponState {
  id: string;
  tier: number;
  mag: number;
  reserve: number;
}

export const PS_ALIVE = 0, PS_DOWNED = 1, PS_DEAD = 2;

export interface PlayerSnap {
  id: number;
  name: string;
  ch: CharacterId;
  x: number; y: number; z: number;
  yaw: number; pitch: number;
  crouch: boolean; ads: boolean; sprint: boolean;
  hp: number; maxHp: number;
  st: number; // PS_*
  bleed: number; // seconds left when downed
  rv: number; // revive progress 0..1
  pts: number;
  slot: number;
  w: WeaponState[];
  rl: number; // reload remaining (s), 0 when not reloading
  perks: string[];
  up: Record<string, number>;
  gren: number;
  choice: string[] | null;
  picks: number;
  kills: number;
  relic: boolean;
  corr: number; // incremented when server rejected movement (client must snap)
  ack: number;
  conn: boolean;
  /** dance being played (index into DANCES, -1 none) and the simulation time it began: every client plays it in step */
  emo: number;
  emt: number;
  /** barricade being rebuilt (-1 none), progress of the plank in hand (0..1), planks paid this round */
  rb: number;
  rbp: number;
  rbn: number;
  /** stunned hearing after a Gritador's scream: 0..1, decays on the server */
  df: number;
  /** held by a creature (HOLD_*) and the id of the creature (-1 none): the client follows the server position */
  hold: number;
  hb: number;
}

/** A survivor caught by a creature: pinned to the floor by a Desmembrado, dragged by an Aberração's arm. */
export const HOLD_NONE = 0, HOLD_GRAB = 1, HOLD_PULL = 2;

/** Packed enemy: [id, type, x, y, z, yaw, hpFrac(0..1000), state, flags, anim, severedMask, packedWounds] */
export type EnemySnap = number[];
export const ES_SPAWN = 0, ES_CHASE = 1, ES_ATTACK = 2, ES_LEAP = 3, ES_STAGGER = 4, ES_VENT = 5, ES_CHARGE = 6, ES_ROAR = 7, ES_THROW = 8, ES_SLAM = 9, ES_IDLE = 10, ES_RETREAT = 11, ES_FALL = 12;
/** In an entry passage: walking up to / waiting at the barricade; tearing at the planks (or swinging through the gaps); climbing in. */
export const ES_BREACH = 13, ES_TEAR = 14, ES_CLIMB = 15;
/**
 * Special infected. ES_WIND: the tell before an ability (Gritador inhales, Aberração draws its arm back, Espectro
 * crouches, Aracnídeo coils on the ceiling, Desmembrado rears up). ES_SPECIAL: the ability (scream, arm lash and
 * pull, dash, drop, grab). ES_RECOVER: getting back to it. ES_WALL: Aracnídeo climbing a wall (yaw faces the wall).
 */
export const ES_WIND = 16, ES_SPECIAL = 17, ES_RECOVER = 18, ES_WALL = 19;
export const EF_RUNNER = 1, EF_CRAWLING = 2, EF_NOARM_L = 4, EF_NOARM_R = 8, EF_PHASE2 = 16, EF_PHASE3 = 32, EF_LIMP = 64, EF_WOUNDED = 128;
/** One of the last zombies of the round: every client outlines it (decided by the simulation, see HORDE.markLast). */
export const EF_MARKED = 256;
/** Electrified by the pocket stun gun: slowed down, sparks crawl over it. */
export const EF_SHOCK = 512;
/** Splashed by a paint capsule / standing in a paint cloud: blinded, gropes around. Colour in bits 11-12. */
export const EF_PAINT = 1024;
export const EF_PAINT_SHIFT = 11;
/** Paint colours of the Lança-Tinta (capsules, clouds and splashed creatures). */
export const PAINT_COLORS = [0xff2d8a, 0x2bd3ff, 0xb6ff2b, 0xffa21f] as const;
/** Set alight by the incinerator: burning, damage over time. */
export const EF_BURN = 1 << 13;
/** Coated by the acid sprayer: corroding, damage over time; how far it has eaten in (0..3) in bits 15-16. */
export const EF_ACID = 1 << 14;
export const EF_ACID_SHIFT = 15;
/** Stunned by the sonic emitter's pressure wave. */
export const EF_STUN = 1 << 17;
/** Choking in a toxic gas cloud. */
export const EF_GAS = 1 << 18;
/** Area kinds of the snapshot's `clouds` list (index 7). */
export const AREA_PAINT = 0, AREA_GAS = 1, AREA_ACID = 2;
/** Aracnídeo hanging from the ceiling (its y is the ceiling); stirred up by a scream (rushing to it). */
export const EF_CEIL = 1 << 19, EF_LURED = 1 << 20;
/** Espectro caught in the light where a survivor is looking (it slows to a creep). */
export const EF_SEEN = 1 << 21;
/** Knockdown lengths: falls and gets back up / falls and starts crawling. */
export const FALL_GETUP = 2.1, FALL_CRAWL = 1.1;

export interface BoxSnap { spot: number; state: number; t: number; weapon: string; owner: number; uses: number }
export const BOX_IDLE = 0, BOX_ROLLING = 1, BOX_OFFER = 2, BOX_MOVING = 3;
export interface PapSnap { state: number; t: number; owner: number; weapon: string; tier: number }
export const PAP_IDLE = 0, PAP_WORKING = 1, PAP_READY = 2;

export const PHASE_PREGAME = 0, PHASE_ACTIVE = 1, PHASE_INTERMISSION = 2, PHASE_OVER = 3;

export type GameEvent =
  | { e: 'shot'; p: number; w: string; tier: number; o: number[]; ends: number[] } // ends: x,y,z,kind per pellet
  | { e: 'impact'; x: number; y: number; z: number; nx: number; ny: number; nz: number; k: number }
  /**
   * A kinetic projectile of the scrap line struck something: k = PROJ_KINDS index, hit 0 wall / 1 creature /
   * 2 floor (bounces send one each), v = variant (junk piece, paint colour), id = projectile id, w = weapon.
   */
  | { e: 'pimpact'; k: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; hit: number; v: number; id: number; dx: number; dy: number; dz: number }
  /** A creature was electrified by the pocket stun gun (sparks on the client). */
  | { e: 'zap'; id: number; x: number; y: number; z: number }
  /** A player started (on) or let go of (off) charging a weapon that charges (magnetic cannon). */
  | { e: 'charge'; p: number; on: boolean }
  /** A pressure wave left a sonic emitter: origin, direction, reach and half-angle; ids = creatures shoved. */
  | { e: 'wave'; p: number; o: number[]; d: number[]; r: number; a: number; ids: number[] }
  /** A cone weapon's pull (flame): origin, direction, reach; ids = creatures caught (they ignite on the client). */
  | { e: 'cone'; p: number; w: string; o: number[]; d: number[]; r: number; ids: number[] }
  | { e: 'hit'; id: number; p: number; dmg: number; r: number; x: number; y: number; z: number; crit: boolean; pt: number }
  /** a projectile wounded a body part: lv = new wound level of the part, big = high-power round (exit wound) */
  | { e: 'wound'; id: number; pt: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; lv: number; big: boolean; k: number }
  /** a limb was shot off */
  | { e: 'sever'; id: number; pt: number; dx: number; dy: number; dz: number; ex: boolean }
  | { e: 'kill'; id: number; p: number; r: number; ix: number; iy: number; iz: number; t: number; ex: boolean; pts: number; pt: number; cut: number }
  | { e: 'pts'; p: number; n: number }
  | { e: 'hurt'; p: number; dmg: number; fx: number; fz: number }
  | { e: 'attack'; id: number }
  | { e: 'door'; id: number; p: number }
  | { e: 'secret'; id: number; p: number }
  | { e: 'buy'; p: number; what: string; item: string }
  | { e: 'deny'; p: number; why: string }
  | { e: 'boxroll'; spot: number; p: number }
  | { e: 'boxmove'; from: number; to: number }
  | { e: 'pap'; p: number; tier: number }
  | { e: 'explode'; x: number; y: number; z: number; r: number; k: string }
  | { e: 'arc'; pts: number[] }
  | { e: 'round'; n: number; boss: boolean }
  | { e: 'roundEnd'; n: number }
  | { e: 'power'; k: string; p: number }
  | { e: 'down'; p: number }
  | { e: 'revived'; p: number; by: number }
  | { e: 'dead'; p: number }
  | { e: 'respawn'; p: number }
  | { e: 'boss'; phase: number; id: number }
  | { e: 'slam'; x: number; z: number; r: number }
  | { e: 'warn'; x: number; z: number; r: number; t: number }
  | { e: 'destroy'; id: number }
  | { e: 'leap'; id: number }
  | { e: 'roar'; id: number }
  | { e: 'vent'; id: number; x: number; z: number; out: boolean }
  | { e: 'melee'; p: number; hit: boolean }
  | { e: 'throw'; p: number }
  | { e: 'pick'; p: number; up: string }
  | { e: 'msg'; text: string; p?: number }
  | { e: 'over' }
  /** zombie `z` swung at barricade `id`: `b` planks left; `torn` when that swing pulled a plank off */
  | { e: 'bhit'; id: number; z: number; b: number; torn: boolean }
  /** player `p` nailed a plank back on barricade `id` (`b` planks now) */
  | { e: 'bfix'; id: number; p: number; b: number }
  /** a zombie swung at player `p` through the gaps of barricade `id` */
  | { e: 'bswipe'; id: number; z: number; p: number }
  /** window maps: zombie `z` walked up from the campus and stepped into the bay of window `id` */
  | { e: 'bapproach'; id: number; z: number }
  /** Inchado: dying body swells (`t` seconds to the burst), then bursts into a toxic cloud */
  | { e: 'swell'; id: number; x: number; y: number; z: number; t: number }
  | { e: 'burst'; x: number; y: number; z: number; r: number }
  /** Gritador screams (and the horde around it is called) */
  | { e: 'scream'; id: number; x: number; y: number; z: number }
  /** Aberração's arm lashes out towards (x, z); `p` is the survivor caught (-1 missed) */
  | { e: 'lash'; id: number; x: number; z: number; p: number }
  /** Desmembrado grabs / lets go of a survivor */
  | { e: 'grab'; id: number; p: number }
  | { e: 'release'; id: number; p: number }
  /** Espectro bursts out of the dark; Aracnídeo lets go of the ceiling / lands */
  | { e: 'dash'; id: number }
  | { e: 'drop'; id: number }
  | { e: 'land'; id: number; x: number; z: number }
  /** Hospedeiro tears open and `n` parasites come out */
  | { e: 'rupture'; id: number; x: number; y: number; z: number; n: number };

export interface PlayerStats {
  id: number;
  name: string;
  ch: CharacterId;
  kills: number;
  headshots: number;
  damage: number;
  earned: number;
  downs: number;
  revives: number;
  shots: number;
  hits: number;
}

export interface Snapshot {
  tick: number;
  time: number;
  round: number;
  phase: number;
  phaseT: number;
  left: number;
  team: number; // shared points pool (shared economy)
  eco: 'shared' | 'individual';
  players: PlayerSnap[];
  enemies: EnemySnap[];
  /** toxic clouds on the ground: [id, x, y, z, radius, seconds left, ...] */
  gas: number[];
  proj: number[][]; // [id, kind, x, y, z, variant]
  /** areas on the ground / in the air: [id, x, y, z, radius, ttl, colour, kind (AREA_*)] */
  clouds?: number[][];
  doors: number[];
  secrets: number[];
  destroyed: number[];
  /** barricades below full strength: [entryId, hp, ...] (hp out of BARRICADE.boards x boardHp; missing = intact) */
  bar: number[];
  box: BoxSnap;
  pap: PapSnap;
  powerups: number[][]; // [id, kindIndex, x, y, z, ttl]
  buffs: { double: number; insta: number };
  ev: GameEvent[];
  stats?: { players: PlayerStats[]; round: number; duration: number; seed: string };
}

export const POWERUP_KINDS = ['ammo', 'double', 'insta', 'nuke', 'cash'] as const;
export const PROJ_KINDS = ['plasma', 'grenade', 'frag', 'rock', 'rocket', 'junk', 'stone', 'coconut', 'bottle', 'harpoon', 'paint', 'acid', 'gas', 'ricochet', 'saw'] as const;

export type ServerMsg =
  | { t: 'lobby'; code: string; host: number; you: number; players: LobbyPlayer[]; settings: MatchSettings }
  | { t: 'error'; msg: string }
  | { t: 'start'; settings: MatchSettings; you: number; players: PlayerInfo[] }
  /** `wait`: players still loading the map (the match clock is on hold while > 0) */
  | { t: 'snap'; s: Snapshot; wait?: number }
  | { t: 'pong'; time: number }
  | { t: 'left'; reason: string };
