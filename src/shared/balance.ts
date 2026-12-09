/**
 * Central balance sheet for the horde: enemy health, speed, aggression and horde size.
 *
 * Every number that shapes how hard a round feels lives here. The simulation (solo and the
 * multiplayer server run the same shared code) only reads these tables through the helpers below,
 * so a change here applies everywhere at once. `npm run balance` prints the resulting
 * health / speed / shots-to-kill table (docs/BALANCEAMENTO.md).
 *
 * Reference feel: classic round-based zombie survival. Early rounds are slow walkers that die in a
 * few pistol shots; health then grows gradually (never compounding without limit) and the horde
 * gets faster round after round, so pressure comes from speed and numbers rather than bullet sponges.
 */

import type { MatchSettings } from './protocol';

// ------------------------------------------------------------------------------------ health
/**
 * Health of a common zombie: a gentle linear opening, then a flat amount added per round that
 * shrinks a little every round (never below `incMin`). Nothing compounds, so the curve can never
 * run away: round 10 is ~5.5x round 1, round 20 ~10x, round 30 ~13x (the previous curve reached
 * 7.5x / 14x / 20x and turned the zombies into sponges). Later rounds get harder through speed,
 * aggression, numbers and a slightly stronger bite instead (see SPEED, AGGRESSION, HORDE, LATE).
 */
export const HEALTH_CURVE = {
  /** health of a common zombie in round 1 */
  base: 100,
  /** flat health added each round during the opening rounds */
  linearPerRound: 50,
  /** last round of the linear phase */
  linearUntil: 9,
  /** health added by the first round after the linear phase */
  incStart: 50,
  /** each further round adds this fraction of the previous round's increment (the curve flattens) */
  incDecay: 0.975,
  /** the increment never drops below this, so late rounds still get tougher */
  incMin: 22,
  /** hard ceiling for a common zombie */
  max: 3000,
} as const;

// ------------------------------------------------------------------------------------ speed
/** Gaits of the common zombie (m/s). Player walks at 4.6 m/s and sprints at 7.0 m/s. */
export const GAITS = {
  walker: { min: 1.55, max: 1.95 },
  jogger: { min: 2.8, max: 3.3 },
  runner: { min: 4.1, max: 4.7 },
  sprinter: { min: 5.4, max: 6.0 },
} as const;
export type Gait = keyof typeof GAITS;
export const GAIT_ORDER: Gait[] = ['walker', 'jogger', 'runner', 'sprinter'];

/**
 * Share of each gait among common zombies, by round (linear blend between rows; the last row holds).
 * Columns: round, walker, jogger, runner, sprinter.
 */
export const GAIT_MIX: [number, number, number, number, number][] = [
  [1, 100, 0, 0, 0],
  [2, 80, 20, 0, 0],
  [4, 35, 50, 15, 0],
  [6, 12, 43, 45, 0],
  [8, 3, 25, 64, 8],
  [11, 0, 10, 70, 20],
  [15, 0, 3, 62, 35],
  [20, 0, 0, 45, 55],
  [28, 0, 0, 30, 70],
];

export const SPEED = {
  /** every zombie gets a little faster per round after this one ... */
  lateFrom: 18,
  lateStep: 0.006,
  /** ... up to this multiplier */
  lateMax: 1.1,
  /** no zombie outruns a sprinting player (7.0 m/s): escaping must stay possible */
  cap: 6.8,
  /** steering acceleration (1/s): how fast velocity follows the desired direction */
  accel: 11,
  /** turn rate while walking / facing the target (rad/s) */
  turnRate: 8,
  /** boss and brute values */
  heavyAccel: 4,
  bossTurnRate: 2.2,
  /** last zombies of a round that linger this long start sprinting */
  stallTime: 40,
  stallSpeed: 5.4,
} as const;

// ------------------------------------------------------------------------------------ aggression
export const AGGRESSION = {
  /** attack wind-up shrinks by this much per round, down to the minimum multiplier */
  windupPerRound: 0.01,
  windupMin: 0.72,
  /** time between swings shrinks by this much per round, down to the minimum multiplier */
  cooldownPerRound: 0.015,
  cooldownMin: 0.6,
} as const;

// ------------------------------------------------------------------------------------ late rounds
/**
 * Pressure for the long run that does not come from more health: zombie hits get a little
 * stronger and a few more zombies may be alive at the same time.
 */
export const LATE = {
  /** zombie hits grow by `damagePerRound` per round after `damageFrom`, up to `damageMax` */
  damageFrom: 15,
  damagePerRound: 0.012,
  damageMax: 1.3,
  /** one more zombie may be alive at once every `aliveEvery` rounds after `aliveFrom` (MAX_ALIVE_ENEMIES still caps it) */
  aliveFrom: 12,
  aliveEvery: 4,
} as const;

// ------------------------------------------------------------------------------------ enemy types
export interface EnemyBalance {
  /** health = hpMult x common health of the round + hpFlat */
  hpMult: number;
  hpFlat: number;
  /** movement speed range (m/s) for every type except the common zombie, which uses GAITS */
  speed: [number, number];
  /** damage of one hit on a player (before armor and difficulty) */
  damage: number;
  reach: number;
  windup: number;
  attackCooldown: number;
  /** damage multiplier on headshots is capped at this value (brutes and boss wear their armor on the head) */
  headMultCap: number;
}

export const ENEMY_BALANCE = {
  /** Infectado: the bulk of every horde */
  common: { hpMult: 1, hpFlat: 0, speed: [1.55, 6.0], damage: 45, reach: 1.35, windup: 0.42, attackCooldown: 1.0, headMultCap: 99 },
  /** Brutamontes: slow tank with devastating swings and a charge */
  brute: { hpMult: 4.5, hpFlat: 1000, speed: [2.5, 2.9], damage: 80, reach: 2.1, windup: 0.8, attackCooldown: 1.8, headMultCap: 2 },
  /** Saltador: fragile and fast, closes distance with leaps */
  leaper: { hpMult: 0.6, hpFlat: 0, speed: [5.0, 5.6], damage: 30, reach: 1.3, windup: 0.25, attackCooldown: 0.8, headMultCap: 99 },
  /** Rastejante: low target, quick on all fours, travels through vents */
  crawler: { hpMult: 0.5, hpFlat: 0, speed: [3.4, 3.9], damage: 28, reach: 1.2, windup: 0.22, attackCooldown: 0.75, headMultCap: 99 },
  /** Caçador: fast flanker that splits the team and backs off after striking */
  hunter: { hpMult: 0.85, hpFlat: 0, speed: [5.3, 5.9], damage: 38, reach: 1.4, windup: 0.3, attackCooldown: 0.9, headMultCap: 99 },
  /** O Colosso: boss; health set by BOSS below */
  boss: { hpMult: 0, hpFlat: 0, speed: [3.0, 3.0], damage: 70, reach: 3.0, windup: 1.1, attackCooldown: 2.2, headMultCap: 1.5 },
  // ---- special infected: dangerous for what they do (see SPECIALS), not for a pile of health
  /** Inchado: slow and heavy; its death is the threat */
  bloater: { hpMult: 1.6, hpFlat: 0, speed: [1.5, 1.8], damage: 40, reach: 1.4, windup: 0.6, attackCooldown: 1.4, headMultCap: 99 },
  /** Gritador: frail, keeps its distance and screams */
  screamer: { hpMult: 0.9, hpFlat: 0, speed: [3.0, 3.4], damage: 25, reach: 1.3, windup: 0.4, attackCooldown: 1.0, headMultCap: 99 },
  /** Aberração: tall, tough-ish; its arms reach 3.6 m */
  aberration: { hpMult: 3.0, hpFlat: 200, speed: [2.7, 3.1], damage: 40, reach: 3.6, windup: 0.7, attackCooldown: 1.6, headMultCap: 3 },
  /** Espectro: fragile once spotted; fast strike out of a dash */
  spectre: { hpMult: 0.75, hpFlat: 0, speed: [3.4, 3.8], damage: 42, reach: 1.4, windup: 0.25, attackCooldown: 1.2, headMultCap: 99 },
  /** Hospedeiro: a little sturdier, slow; the parasites are the danger */
  host: { hpMult: 1.8, hpFlat: 0, speed: [1.9, 2.3], damage: 38, reach: 1.35, windup: 0.5, attackCooldown: 1.2, headMultCap: 99 },
  /** Aracnídeo: quick and light; hard to hit up on the ceiling */
  arachnid: { hpMult: 0.8, hpFlat: 0, speed: [3.6, 4.2], damage: 30, reach: 1.3, windup: 0.3, attackCooldown: 0.9, headMultCap: 99 },
  /** Desmembrado: crawls, long reach, grabs */
  dismembered: { hpMult: 1.4, hpFlat: 0, speed: [2.4, 2.8], damage: 30, reach: 2.0, windup: 0.45, attackCooldown: 1.3, headMultCap: 99 },
  /** Parasita: tiny, very fast, dies to a hit or two */
  parasite: { hpMult: 0.12, hpFlat: 25, speed: [5.2, 6.2], damage: 9, reach: 0.9, windup: 0.18, attackCooldown: 0.55, headMultCap: 99 },
} satisfies Record<string, EnemyBalance>;

export const BOSS = {
  health: 32000,
  /** extra health per additional player */
  perPlayer: 0.6,
  /** extra health for every boss already defeated in this match */
  perPreviousBoss: 0.5,
} as const;

// ------------------------------------------------------------------------------------ horde
export const HORDE = {
  /** zombies per round (solo) = base + perRound*r + quadratic*r^2 */
  countBase: 4,
  countPerRound: 2,
  countQuadratic: 0.1,
  /** multiplier by player count (index = players) */
  playerFactor: [1, 1, 1.5, 2, 2.5],
  /** gentler opening rounds */
  earlyRounds: 3,
  earlyFactor: 0.8,
  minCount: 6,
  /** seconds between spawns: start, decrease per round, minimum */
  spawnStart: 2.0,
  spawnPerRound: 0.09,
  spawnMin: 0.25,
  /** brutes alive at once: 1, plus one more every `bruteEvery` rounds after their introduction */
  bruteMaxBase: 1,
  bruteEvery: 12,
  /** when no zombie is left to spawn and this many or fewer are alive, all of them are outlined for every player */
  markLast: 5,
  /** zombies alive at the same time */
  aliveBase: 20,
  alivePerPlayer: 2,
} as const;

// ------------------------------------------------------------------------------------ difficulty
/** One multiplier per setting, applied once at spawn (health, speed) or on hit (damage dealt to players). */
export const DIFFICULTY: Record<MatchSettings['difficulty'], { health: number; speed: number; damage: number }> = {
  normal: { health: 1, speed: 1, damage: 1 },
  hard: { health: 1.15, speed: 1.08, damage: 1.3 },
};

// ==================================================================================== helpers

/** Health of a common zombie in a round (before difficulty). Linear opening, then a shrinking flat increment, capped. */
export function commonHealth(round: number): number {
  const H = HEALTH_CURVE;
  const r = Math.max(1, Math.floor(round));
  let hp = H.base + H.linearPerRound * (Math.min(r, H.linearUntil) - 1);
  let inc: number = H.incStart;
  for (let k = H.linearUntil + 1; k <= r; k++) {
    hp += inc;
    inc = Math.max(H.incMin, inc * H.incDecay);
  }
  return Math.min(H.max, Math.round(hp));
}

/** Share of each common gait in a round, normalised to 1. */
export function gaitMix(round: number): Record<Gait, number> {
  const rows = GAIT_MIX;
  let a = rows[0], b = rows[0];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0] <= round) { a = rows[i]; b = rows[Math.min(rows.length - 1, i + 1)]; }
  }
  const t = b[0] > a[0] ? Math.min(1, Math.max(0, (round - a[0]) / (b[0] - a[0]))) : 0;
  const w = [1, 2, 3, 4].map((c) => a[c] + (b[c] - a[c]) * t);
  const sum = w.reduce((s, v) => s + v, 0) || 1;
  return { walker: w[0] / sum, jogger: w[1] / sum, runner: w[2] / sum, sprinter: w[3] / sum };
}

/** Picks a gait for a new common zombie from a uniform random number in [0, 1). */
export function pickGait(round: number, u: number): Gait {
  const mix = gaitMix(round);
  let acc = 0;
  for (const g of GAIT_ORDER) {
    acc += mix[g];
    if (u < acc) return g;
  }
  return 'sprinter';
}

/** Speed multiplier every enemy gets in late rounds. */
export function lateSpeedMult(round: number): number {
  return Math.min(SPEED.lateMax, 1 + Math.max(0, round - SPEED.lateFrom) * SPEED.lateStep);
}

/** Attack wind-up and cooldown multipliers for a round (later rounds swing sooner and more often). */
export function aggression(round: number) {
  return {
    windup: Math.max(AGGRESSION.windupMin, 1 - round * AGGRESSION.windupPerRound),
    cooldown: Math.max(AGGRESSION.cooldownMin, 1 - round * AGGRESSION.cooldownPerRound),
  };
}

export function hordeCount(round: number, players: number): number {
  const H = HORDE;
  const base = H.countBase + H.countPerRound * round + H.countQuadratic * round * round;
  const pf = H.playerFactor[Math.max(1, Math.min(4, players))];
  const early = round <= H.earlyRounds ? H.earlyFactor : 1;
  return Math.max(H.minCount, Math.round(base * pf * early));
}

export function spawnDelay(round: number): number {
  return Math.max(HORDE.spawnMin, HORDE.spawnStart - round * HORDE.spawnPerRound);
}

/** Multiplier on every zombie hit on a player in a round (1 until LATE.damageFrom). */
export function lateDamageMult(round: number): number {
  return Math.min(LATE.damageMax, 1 + Math.max(0, round - LATE.damageFrom) * LATE.damagePerRound);
}

/** Zombies alive at the same time (before the global MAX_ALIVE_ENEMIES cap). */
export function aliveCap(round: number, players: number): number {
  return HORDE.aliveBase + Math.max(1, players) * HORDE.alivePerPlayer + Math.floor(Math.max(0, round - LATE.aliveFrom) / LATE.aliveEvery);
}

// ------------------------------------------------------------------------------------ barricades
/**
 * Boarded zombie entries. Every regular zombie climbs in through a short passage in a wall, blocked by
 * planks it has to tear off first; players hold the use key in front of it to nail planks back on.
 * Early rounds give time to learn the rebuild (one zombie at a time, two swings per plank); later
 * rounds bring more zombies per entry, harder swings and more entries working at once.
 */
export const BARRICADE = {
  boards: 6,
  boardHp: 100,
  /** damage of one swing on the planks: base + perRound x round, capped (100 = one plank per swing) */
  hitBase: 50,
  hitPerRound: 5,
  hitMax: 100,
  /** a brute tears this many planks' worth with one swing */
  bruteMult: 3,
  /** a swing at the planks: wind-up (scaled by the round's aggression) and recovery, in seconds */
  swingWindup: 0.6,
  swingRecover: 0.55,
  /** pause between swings (scaled by the round's aggression) */
  swingCooldown: 0.65,
  /** zombies working on the planks at once: 1 until `pairFrom`, then 2 */
  pairFrom: 5,
  /** zombies waiting in the passage behind them: 1 until `queueFrom`, then 2 */
  queueFrom: 12,
  /** entries receiving zombies at the same time: base + 1 per `activeEvery` rounds + 1 per extra player, capped */
  activeBase: 2,
  activeEvery: 4,
  activeMax: 9,
  /** zombies at the planks can swing at a player standing at the opening once only this many planks are left */
  windowBoards: 3,
  /** seconds to nail one plank back: base + perRound x round, capped; Mãos Rápidas makes it faster */
  rebuildBase: 0.7,
  rebuildPerRound: 0.012,
  rebuildMax: 1.0,
  rebuildQuick: 0.65,
  /** points for each plank nailed back (the same as a hit), paid up to a per-round number of planks per player */
  boardPoints: 10,
  paidBase: 6,
  paidPerRound: 1,
  paidMax: 40,
} as const;

/** Damage of one swing at the planks. */
export function barricadeHit(round: number, brute: boolean): number {
  const h = Math.min(BARRICADE.hitMax, BARRICADE.hitBase + BARRICADE.hitPerRound * Math.max(0, round - 1));
  return brute ? h * BARRICADE.bruteMult : h;
}

/** Zombies that may tear at one barricade at once, and the most that fit in its passage. */
export function entrySlots(round: number): { attackers: number; capacity: number } {
  const attackers = round >= BARRICADE.pairFrom ? 2 : 1;
  return { attackers, capacity: attackers + (round >= BARRICADE.queueFrom ? 2 : 1) };
}

/** Entries that receive zombies at the same time. */
export function activeEntries(round: number, players: number): number {
  return Math.min(BARRICADE.activeMax, BARRICADE.activeBase + Math.floor(Math.max(0, round - 1) / BARRICADE.activeEvery) + Math.max(0, players - 1));
}

/** Seconds to nail one plank back. */
export function boardRebuildTime(round: number, quick: boolean): number {
  const t = Math.min(BARRICADE.rebuildMax, BARRICADE.rebuildBase + BARRICADE.rebuildPerRound * Math.max(0, round - 1));
  return quick ? t * BARRICADE.rebuildQuick : t;
}

/** Planks a player is paid for in a round (rebuilding past this still works, for free). */
export function paidBoards(round: number): number {
  return Math.min(BARRICADE.paidMax, BARRICADE.paidBase + BARRICADE.paidPerRound * Math.max(1, round));
}

// ------------------------------------------------------------------------------------ special infected
/**
 * Abilities of the seven special infected. Every ability has a tell (wind-up, sound, animation) and a counter
 * (distance, line of sight, shooting it during the wind-up, dodging sideways), and none can kill outright.
 */
export const SPECIALS = {
  /** alive at once: uncommon base / special base, +1 every `every` rounds after the intro, and per extra 2 players */
  alive: { uncommon: 2, special: 1, introRounds: 2, every: 8, uncommonMax: 4, specialMax: 2 },
  bloater: {
    /** seconds between the death and the burst (the body swells: time to step away) */
    fuse: 0.8,
    blastRadius: 3.4, blastDamage: 34,
    cloudRadius: 3.3, cloudTime: 8, cloudDps: 9, cloudTick: 0.5,
    /** at most this many clouds at once (oldest fades first) */
    maxClouds: 6,
  },
  screamer: {
    /** screams when a survivor is in sight this close */
    range: 22,
    /** stays this far from its target while it can scream */
    keepAway: 9,
    windup: 1.0, scream: 1.3, cooldown: [9, 13] as [number, number],
    /** damage taken during the inhale that chokes the scream (fraction of max health) */
    interrupt: 0.18,
    deafRange: 18, deafTime: 4.5,
    /** zombies within this range rush to the scream for `lureTime` seconds, `lureSpeed` faster */
    lureRange: 30, lureTime: 7, lureSpeed: 1.25,
  },
  aberration: {
    /** horizontal sweep: half-angle of the arc in front of it */
    sweepArc: 1.05,
    pullMin: 4.2, pullMax: 13, pullWindup: 0.85, pullTravel: 0.3,
    /** sideways distance (m) from the aimed line that still gets caught: step aside during the wind-up */
    pullWidth: 0.75,
    pullSpeed: 10, pullStop: 1.8, pullTime: 1.4,
    pullCooldown: [8, 11] as [number, number],
    /** damage during the pull that makes it let go (fraction of max health) */
    pullBreak: 0.15,
  },
  spectre: {
    /** light level below which a cell counts as dark (0..1, see Simulation.light) */
    dark: 0.35,
    dashMin: 4, dashMax: 11, dashWindup: 0.5, dashSpeed: 10.5, dashTime: 1.0,
    strike: 42, retreat: 1.2, cooldown: [5, 7] as [number, number],
    /** slows down when lit and in a survivor's view */
    exposedSpeed: 0.45,
  },
  host: {
    parasites: 3, perTenRounds: 1, maxParasites: 5,
    /** parasites alive in the whole match at once */
    parasiteCap: 12,
  },
  arachnid: {
    climbSpeed: 3.0, ceilingSpeed: 0.9,
    /** drops onto a survivor within this horizontal distance under it */
    dropRange: 2.3, dropWindup: 0.5, dropDamage: 34, recover: 0.9,
    /** time on the floor before climbing again */
    climbCooldown: [2.5, 4.5] as [number, number],
    /** ceilings lower than this (doors, ducts) or open sky: it stays on the floor there */
    minCeiling: 2.3,
  },
  dismembered: {
    grabReach: 2.3, grabWindup: 0.45, grabHold: 1.5, grabTick: 0.35, grabDamage: 9,
    /** damage taken while holding that makes it let go (fraction of max health) */
    grabBreak: 0.12,
    grabCooldown: [4, 6] as [number, number],
    /** plank damage multiplier at a barricade (it still tears them swing by swing) */
    barricadeMult: 2,
  },
} as const;

/** Special infected of a rarity allowed alive at once. */
export function specialCap(rarity: 'uncommon' | 'special', round: number, introRound: number, players: number): number {
  const A = SPECIALS.alive;
  const since = round - introRound;
  if (since < 0) return 0;
  if (since < A.introRounds) return 1;
  const base = rarity === 'uncommon' ? A.uncommon : A.special;
  const max = rarity === 'uncommon' ? A.uncommonMax : A.specialMax;
  return Math.min(max, base + Math.floor(since / A.every)) + Math.floor(Math.max(0, players - 1) / 2);
}

/** Parasites released by a dying Hospedeiro in a round. */
export function hostParasites(round: number): number {
  const H = SPECIALS.host;
  return Math.min(H.maxParasites, H.parasites + Math.floor(round / 10) * H.perTenRounds);
}
