export const enum EnemyType {
  Common = 0,
  Brute = 1,
  Leaper = 2,
  Crawler = 3,
  Hunter = 4,
  Boss = 5,
}

export interface EnemyDef {
  type: EnemyType;
  name: string;
  radius: number;
  height: number;
  headY: number; // head center height
  headR: number;
  hpMult: number;
  walkSpeed: number;
  runSpeed: number;
  damage: number;
  reach: number;
  windup: number; // attack telegraph time
  attackCooldown: number;
  pointsMult: number;
  introRound: number;
  weight: number; // spawn weight after intro
  knockbackResist: number;
}

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  [EnemyType.Common]: {
    type: EnemyType.Common, name: 'Infectado', radius: 0.38, height: 1.8, headY: 1.62, headR: 0.2,
    hpMult: 1, walkSpeed: 1.25, runSpeed: 4.6, damage: 45, reach: 1.35, windup: 0.42, attackCooldown: 1.0,
    pointsMult: 1, introRound: 1, weight: 100, knockbackResist: 0,
  },
  [EnemyType.Brute]: {
    type: EnemyType.Brute, name: 'Brutamontes', radius: 0.75, height: 2.6, headY: 2.35, headR: 0.28,
    hpMult: 9, walkSpeed: 1.9, runSpeed: 3.0, damage: 85, reach: 2.1, windup: 0.8, attackCooldown: 1.8,
    pointsMult: 6, introRound: 10, weight: 2.5, knockbackResist: 0.9,
  },
  [EnemyType.Leaper]: {
    type: EnemyType.Leaper, name: 'Saltador', radius: 0.36, height: 1.7, headY: 1.5, headR: 0.19,
    hpMult: 0.7, walkSpeed: 3.2, runSpeed: 6.4, damage: 30, reach: 1.3, windup: 0.25, attackCooldown: 0.8,
    pointsMult: 1.4, introRound: 7, weight: 12, knockbackResist: 0,
  },
  [EnemyType.Crawler]: {
    type: EnemyType.Crawler, name: 'Rastejante', radius: 0.4, height: 0.75, headY: 0.55, headR: 0.2,
    hpMult: 0.55, walkSpeed: 3.0, runSpeed: 5.4, damage: 28, reach: 1.2, windup: 0.22, attackCooldown: 0.75,
    pointsMult: 1.2, introRound: 4, weight: 14, knockbackResist: 0,
  },
  [EnemyType.Hunter]: {
    type: EnemyType.Hunter, name: 'Caçador', radius: 0.36, height: 1.85, headY: 1.66, headR: 0.19,
    hpMult: 1.15, walkSpeed: 4.0, runSpeed: 6.8, damage: 40, reach: 1.4, windup: 0.3, attackCooldown: 0.9,
    pointsMult: 1.5, introRound: 6, weight: 12, knockbackResist: 0.3,
  },
  [EnemyType.Boss]: {
    type: EnemyType.Boss, name: 'O Colosso', radius: 1.15, height: 3.4, headY: 3.05, headR: 0.42,
    hpMult: 1, walkSpeed: 2.2, runSpeed: 3.2, damage: 70, reach: 3.0, windup: 1.1, attackCooldown: 2.2,
    pointsMult: 20, introRound: 15, weight: 0, knockbackResist: 1,
  },
};

/** Base health for common enemies at a given round. */
export function roundHealth(round: number): number {
  const r = Math.min(round, 70);
  if (r < 10) return 150 + 100 * (r - 1);
  return 950 * Math.pow(1.1, r - 9);
}

/** Total enemies to spawn this round. */
export function roundEnemyCount(round: number, players: number): number {
  const base = 4 + 2 * round + 0.1 * round * round;
  const pf = [1, 1, 1.5, 2, 2.5][Math.max(1, Math.min(4, players))];
  const early = round <= 3 ? 0.8 : 1;
  return Math.max(6, Math.round(base * pf * early));
}

export function isBossRound(round: number): boolean {
  return round === 15 || (round > 15 && (round - 15) % 10 === 0);
}

/** Fraction of commons that sprint, increasing with round. */
export function runnerChance(round: number): number {
  if (round <= 2) return 0;
  return Math.min(0.95, (round - 2) * 0.13);
}

export function spawnInterval(round: number): number {
  return Math.max(0.25, 2.0 - round * 0.09);
}
