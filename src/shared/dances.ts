/**
 * Dances (emotes). The clips are Mixamo animations retargeted onto the game's skeleton by
 * scripts/convert-dances.mts and shipped as src/client/assets/dances/<id>.bin.
 * Survivors pick one with B; when the team falls, every zombie still standing dances a random one.
 */
export interface DanceDef {
  id: string;
  name: string;
  /** part of the source FBX file name (used by the converter) */
  source: string;
}

export const DANCES: DanceDef[] = [
  { id: 'silly', name: 'Dança Desengonçada', source: 'Silly_Dancing' },
  { id: 'snake', name: 'Hip Hop da Cobra', source: 'Snake_Hip_Hop_Dance' },
  { id: 'twerk', name: 'Twerk', source: 'Dancing_Twerk' },
  { id: 'break90', name: 'Breakdance 1990', source: 'Breakdance_1990' },
  { id: 'flair', name: 'Flair', source: 'Flair' },
];

/** Joints driven by a dance, in the order they are stored (the jaw is left alone). */
export const DANCE_JOINTS = [
  'hips', 'spine', 'neck', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR',
  'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR',
] as const;
export const DANCE_FPS = 30;

/** No dance. */
export const NO_DANCE = -1;

export function validDance(i: unknown): i is number {
  return typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < DANCES.length;
}

/** Dance a zombie performs when the team falls: random per zombie, the same on every client. */
export function zombieDance(id: number): { dance: number; offset: number } {
  let h = (id * 2654435761) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  return { dance: h % DANCES.length, offset: ((h >>> 8) % 1000) / 1000 };
}

/** How far (m) a dancer may drift before the dance counts as walked away from. */
export const DANCE_LEASH = 0.35;
/** Messages that use hands or weapons and so end a dance. */
export const STOPS_DANCE: ReadonlySet<string> = new Set(['fire', 'reload', 'switch', 'use', 'melee', 'grenade', 'revive']);
