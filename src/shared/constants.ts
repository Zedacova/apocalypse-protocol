export const CELL = 2; // meters per grid cell
export const TICK_RATE = 30;
export const TICK_DT = 1 / TICK_RATE;
export const SNAPSHOT_RATE = 20;
export const INPUT_RATE = 20;
export const MAX_PLAYERS = 4;

export const GRAVITY = 22;
export const PLAYER_RADIUS = 0.35;
export const PLAYER_HEIGHT = 1.75;
export const PLAYER_CROUCH_HEIGHT = 1.15;
export const EYE_HEIGHT = 1.62;
export const CROUCH_EYE_HEIGHT = 1.05;
export const DOWNED_EYE_HEIGHT = 0.55;
export const STEP_HEIGHT = 0.55;
export const JUMP_SPEED = 7.2;

export const WALK_SPEED = 4.6;
export const SPRINT_SPEED = 7.0;
export const CROUCH_SPEED = 2.4;
export const DOWNED_SPEED = 0.9;
export const ADS_SPEED_MULT = 0.62;

export const BASE_HP = 100;
export const INTERACT_RANGE = 2.6;
export const REVIVE_RANGE = 2.2;
export const REVIVE_TIME = 3.0;
export const BLEEDOUT_TIME = 30;
export const MAX_ALIVE_ENEMIES = 28;
export const MAX_WEAPONS = 2;

/**
 * Economy. Every source of points in the match reads from here (shared by solo and the server).
 * Points for hits fall as zombies need fewer shots, so the kill rewards carry most of the income
 * and grow a little with the round (`killPerRound`, capped), alongside a bonus for clearing it.
 */
export const POINTS = {
  /** every non-fatal hit */
  hit: 10,
  /** kill with a body shot / headshot / melee (before the round bonus and the special multiplier) */
  kill: 75,
  headKill: 125,
  meleeKill: 160,
  /** added to every kill for each round played, up to `killRoundCap` */
  killPerRound: 1,
  killRoundCap: 25,
  /** paid to every living or downed player when a round is cleared: base + perRound x round, capped */
  roundBonus: 50,
  roundBonusPerRound: 20,
  roundBonusCap: 600,
  startPoints: 500,
  revive: 200,
  bossKill: 3000,
  nuke: 400,
  cash: 500,
};

/** Points for one kill: kind of kill, round reached and type of creature (specials pay more, up to 6x). */
export function killPoints(kind: 'body' | 'head' | 'melee', round: number, pointsMult = 1): number {
  const base = kind === 'melee' ? POINTS.meleeKill : kind === 'head' ? POINTS.headKill : POINTS.kill;
  const late = Math.min(POINTS.killRoundCap, Math.max(0, round - 1) * POINTS.killPerRound);
  return Math.round((base + late) * Math.min(Math.max(0.25, pointsMult), 6));
}

/** Bonus for clearing a round. */
export function roundClearBonus(round: number): number {
  return Math.min(POINTS.roundBonusCap, POINTS.roundBonus + POINTS.roundBonusPerRound * round);
}

export const ROGUELITE_EVERY = 3; // offer a pick after every Nth round

export const CHARACTERS = [
  { id: 'vega', name: 'Vega', role: 'Engenheira', color: 0xc8742a, accent: 0x2a3a44 },
  { id: 'kade', name: 'Kade', role: 'Soldado', color: 0x4d5a36, accent: 0x1f2418 },
  { id: 'marlow', name: 'Marlow', role: 'Médica', color: 0x7a2c2c, accent: 0xd9d4c7 },
  { id: 'ossian', name: 'Ossian', role: 'Saqueador', color: 0x3a4a6a, accent: 0x141922 },
] as const;
export type CharacterId = (typeof CHARACTERS)[number]['id'];
export const CHARACTER_IDS = CHARACTERS.map((c) => c.id) as CharacterId[];
