import { BOSS, DIFFICULTY, ENEMY_BALANCE, commonHealth, hordeCount, spawnDelay, type EnemyBalance } from './balance';
import type { MatchSettings } from './protocol';

export const enum EnemyType {
  Common = 0,
  Brute = 1,
  Leaper = 2,
  Crawler = 3,
  Hunter = 4,
  Boss = 5,
  /** Inchado: bursts into a toxic cloud when it dies */
  Bloater = 6,
  /** Gritador: deafening scream that disorients survivors and calls the horde */
  Screamer = 7,
  /** Aberração: absurdly long arms, wide sweeps and a pull from a distance */
  Aberration = 8,
  /** Espectro: thin, dark, silent stalker that ambushes from the shadows */
  Spectre = 9,
  /** Hospedeiro: carries parasites that burst out when it dies */
  Host = 10,
  /** Aracnídeo: spider-limbed, climbs walls and crawls on the ceiling, drops onto its prey */
  Arachnid = 11,
  /** Desmembrado: drags itself on huge broken arms, grabs survivors, rips planks off */
  Dismembered = 12,
  /** Parasita: small fast creature released by a dying Hospedeiro */
  Parasite = 13,
}

/** Every type, in order (spawn tables, client templates, tests). */
export const ENEMY_TYPES: EnemyType[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
/** The seven special infected (each with its own ability), in order of first appearance. */
export const SPECIAL_TYPES: EnemyType[] = [EnemyType.Arachnid, EnemyType.Bloater, EnemyType.Screamer, EnemyType.Host, EnemyType.Dismembered, EnemyType.Spectre, EnemyType.Aberration];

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
  /** 'uncommon' / 'special' infected (moderate / rare, capped alive at once); absent for the original roster */
  rarity?: 'uncommon' | 'special';
}

type Shape = Pick<EnemyDef, 'type' | 'name' | 'radius' | 'height' | 'headY' | 'headR' | 'pointsMult' | 'introRound' | 'weight' | 'knockbackResist' | 'rarity'>;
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
  [EnemyType.Bloater]: def({
    type: EnemyType.Bloater, name: 'Inchado', radius: 0.62, height: 1.95, headY: 1.74, headR: 0.2,
    pointsMult: 2.5, introRound: 6, weight: 8, knockbackResist: 0.6, rarity: 'uncommon',
  }, B.bloater),
  [EnemyType.Screamer]: def({
    type: EnemyType.Screamer, name: 'Gritador', radius: 0.36, height: 2.15, headY: 1.95, headR: 0.24,
    pointsMult: 3, introRound: 8, weight: 6, knockbackResist: 0.1, rarity: 'uncommon',
  }, B.screamer),
  [EnemyType.Aberration]: def({
    type: EnemyType.Aberration, name: 'Aberração', radius: 0.5, height: 2.55, headY: 2.3, headR: 0.22,
    pointsMult: 8, introRound: 21, weight: 2.5, knockbackResist: 0.7, rarity: 'special',
  }, B.aberration),
  [EnemyType.Spectre]: def({
    type: EnemyType.Spectre, name: 'Espectro', radius: 0.34, height: 2.0, headY: 1.75, headR: 0.18,
    pointsMult: 6, introRound: 17, weight: 3.5, knockbackResist: 0.2, rarity: 'special',
  }, B.spectre),
  [EnemyType.Host]: def({
    type: EnemyType.Host, name: 'Hospedeiro', radius: 0.48, height: 1.85, headY: 1.6, headR: 0.2,
    pointsMult: 5, introRound: 10, weight: 4, knockbackResist: 0.4, rarity: 'special',
  }, B.host),
  [EnemyType.Arachnid]: def({
    type: EnemyType.Arachnid, name: 'Aracnídeo', radius: 0.48, height: 0.9, headY: 0.7, headR: 0.18,
    pointsMult: 3, introRound: 5, weight: 9, knockbackResist: 0.2, rarity: 'uncommon',
  }, B.arachnid),
  [EnemyType.Dismembered]: def({
    type: EnemyType.Dismembered, name: 'Desmembrado', radius: 0.5, height: 0.85, headY: 0.62, headR: 0.2,
    pointsMult: 6, introRound: 11, weight: 4, knockbackResist: 0.5, rarity: 'special',
  }, B.dismembered),
  [EnemyType.Parasite]: def({
    type: EnemyType.Parasite, name: 'Parasita', radius: 0.26, height: 0.42, headY: 0.3, headR: 0.12,
    pointsMult: 0.4, introRound: 999, weight: 0, knockbackResist: 0,
  }, B.parasite),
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
