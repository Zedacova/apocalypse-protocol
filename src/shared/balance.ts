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
export const HEALTH_CURVE = {
  /** health of a common zombie in round 1 */
  base: 95,
  /** flat health added each round during the opening rounds */
  linearPerRound: 70,
  /** last round of the linear phase */
  linearUntil: 9,
  /** percentage growth of the first round after the linear phase (0.09 = +9%) */
  growthStart: 0.085,
  /** each further round grows by this fraction of the previous round's rate (the curve flattens) */
  growthDecay: 0.95,
  /** the growth rate never drops below this, so late rounds still get tougher */
  growthMin: 0.012,
  /** hard ceiling for a common zombie */
  max: 5000,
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
} satisfies Record<string, EnemyBalance>;

export const BOSS = {
  health: 26000,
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

/** Health of a common zombie in a round (before difficulty). Linear opening, then a decaying growth rate, capped. */
export function commonHealth(round: number): number {
  const H = HEALTH_CURVE;
  const r = Math.max(1, Math.floor(round));
  if (r <= H.linearUntil) return Math.min(H.max, H.base + H.linearPerRound * (r - 1));
  let hp = H.base + H.linearPerRound * (H.linearUntil - 1);
  let rate: number = H.growthStart;
  for (let k = H.linearUntil + 1; k <= r; k++) {
    hp *= 1 + rate;
    if (hp >= H.max) return H.max;
    rate = Math.max(H.growthMin, rate * H.growthDecay);
  }
  return Math.round(hp);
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
