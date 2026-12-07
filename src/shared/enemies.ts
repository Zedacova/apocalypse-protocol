import { BOSS, DIFFICULTY, ENEMY_BALANCE, commonHealth, hordeCount, spawnDelay, type EnemyBalance } from './balance';
import type { MatchSettings } from './protocol';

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
  hpFlat: number;
  /** chase speed range (m/s); commons pick a gait instead (see balance.ts) */
  speedMin: number;
  speedMax: number;
  damage: number;
  reach: number;
  windup: number; // attack telegraph time
  attackCooldown: number;
  headMultCap: number;
  pointsMult: number;
  introRound: number;
  weight: number; // spawn weight after intro
  knockbackResist: number;
}

type Shape = Pick<EnemyDef, 'type' | 'name' | 'radius' | 'height' | 'headY' | 'headR' | 'pointsMult' | 'introRound' | 'weight' | 'knockbackResist'>;
/** Body shape and spawn rules here; every combat number comes from the central balance sheet. */
function def(shape: Shape, b: EnemyBalance): EnemyDef {
  return {
    ...shape, hpMult: b.hpMult, hpFlat: b.hpFlat, speedMin: b.speed[0], speedMax: b.speed[1], damage: b.damage,
    reach: b.reach, windup: b.windup, attackCooldown: b.attackCooldown, headMultCap: b.headMultCap,
  };
}

const B = ENEMY_BALANCE;
export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  [EnemyType.Common]: def({
    type: EnemyType.Common, name: 'Infectado', radius: 0.38, height: 1.8, headY: 1.62, headR: 0.2,
    pointsMult: 1, introRound: 1, weight: 100, knockbackResist: 0,
  }, B.common),
  [EnemyType.Brute]: def({
    type: EnemyType.Brute, name: 'Brutamontes', radius: 0.75, height: 2.6, headY: 2.35, headR: 0.28,
    pointsMult: 6, introRound: 10, weight: 2.5, knockbackResist: 0.9,
  }, B.brute),
  [EnemyType.Leaper]: def({
    type: EnemyType.Leaper, name: 'Saltador', radius: 0.36, height: 1.7, headY: 1.5, headR: 0.19,
    pointsMult: 1.4, introRound: 7, weight: 12, knockbackResist: 0,
  }, B.leaper),
  [EnemyType.Crawler]: def({
    type: EnemyType.Crawler, name: 'Rastejante', radius: 0.4, height: 0.75, headY: 0.55, headR: 0.2,
    pointsMult: 1.2, introRound: 4, weight: 14, knockbackResist: 0,
  }, B.crawler),
  [EnemyType.Hunter]: def({
    type: EnemyType.Hunter, name: 'Caçador', radius: 0.36, height: 1.85, headY: 1.66, headR: 0.19,
    pointsMult: 1.5, introRound: 6, weight: 12, knockbackResist: 0.3,
  }, B.hunter),
  [EnemyType.Boss]: def({
    type: EnemyType.Boss, name: 'O Colosso', radius: 1.15, height: 3.4, headY: 3.05, headR: 0.42,
    pointsMult: 20, introRound: 15, weight: 0, knockbackResist: 1,
  }, B.boss),
};

/** Health of a common zombie in a round (see HEALTH_CURVE in balance.ts). */
export function roundHealth(round: number): number {
  return commonHealth(round);
}

/** Health of any enemy type at spawn, difficulty included (boss: also players and bosses already beaten). */
export function enemyHealth(type: EnemyType, round: number, difficulty: MatchSettings['difficulty'], players = 1, bossesBeaten = 0): number {
  const d = ENEMY_DEFS[type];
  const hp = type === EnemyType.Boss
    ? BOSS.health * (1 + BOSS.perPlayer * (Math.max(1, players) - 1)) * (1 + BOSS.perPreviousBoss * bossesBeaten)
    : commonHealth(round) * d.hpMult + d.hpFlat;
  return Math.round(hp * DIFFICULTY[difficulty].health);
}

/** Total enemies to spawn this round. */
export function roundEnemyCount(round: number, players: number): number {
  return hordeCount(round, players);
}

export function isBossRound(round: number): boolean {
  return round === 15 || (round > 15 && (round - 15) % 10 === 0);
}

export function spawnInterval(round: number): number {
  return spawnDelay(round);
}
