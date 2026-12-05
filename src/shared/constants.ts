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

export const POINTS = {
  hit: 10,
  kill: 60,
  headKill: 100,
  meleeKill: 130,
  startPoints: 500,
  revive: 150,
  bossKill: 2500,
  nuke: 400,
  cash: 500,
};

export const ROGUELITE_EVERY = 3; // offer a pick after every Nth round

export const CHARACTERS = [
  { id: 'vega', name: 'Vega', role: 'Engenheira', color: 0xc8742a, accent: 0x2a3a44 },
  { id: 'kade', name: 'Kade', role: 'Soldado', color: 0x4d5a36, accent: 0x1f2418 },
  { id: 'marlow', name: 'Marlow', role: 'Médica', color: 0x7a2c2c, accent: 0xd9d4c7 },
  { id: 'ossian', name: 'Ossian', role: 'Saqueador', color: 0x3a4a6a, accent: 0x141922 },
] as const;
export type CharacterId = (typeof CHARACTERS)[number]['id'];
export const CHARACTER_IDS = CHARACTERS.map((c) => c.id) as CharacterId[];
