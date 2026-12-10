/**
 * Graphics levels. Every rendering system reads its budget from the profile of the player's `quality` preference,
 * so the levels stay one setting (no parallel system) and can be switched in the middle of a match.
 *
 *  -1  Ultra Desempenho: weak machines (Chromebooks, integrated GPUs); performance first.
 *   0  Baixa, 1 Média, 2 Alta: the original levels, unchanged.
 *
 * Only what is drawn on this client changes: the simulation, the server, hitboxes, the number of creatures and the
 * difficulty never depend on it.
 */
export const QUALITY_ULTRA = -1;
export const QUALITY_MIN = QUALITY_ULTRA;
export const QUALITY_MAX = 2;

export const QUALITY_LABELS: Record<number, { name: string; desc: string }> = {
  [-1]: {
    name: 'Ultra Desempenho',
    desc: 'Prioriza a máxima performance. Reduz sombras, efeitos visuais, distância de renderização e qualidade gráfica para melhorar significativamente o FPS em computadores fracos.',
  },
  0: { name: 'Baixa', desc: 'Máximo desempenho dos modos clássicos: sem bloom, sem volumétricos, resolução reduzida.' },
  1: { name: 'Média', desc: 'Bloom e luz volumétrica.' },
  2: { name: 'Alta', desc: 'Sombras dinâmicas, MSAA e mais luzes.' },
};

export interface GfxProfile {
  level: number;
  /** device pixel ratio cap and the scale of the 3D image under it (the HUD is HTML: always at full resolution) */
  pixelRatioCap: number;
  renderScale: number;
  /** dynamic resolution: the scale follows the frame time between these bounds */
  dynamicRes: boolean;
  minScale: number;
  maxScale: number;
  /** frame rate the dynamic resolution aims at (never above what the display shows) */
  targetFps: number;
  /** post-processing chain (HDR target, grading, output pass); off: the scene is drawn straight to the screen */
  post: boolean;
  bloom: boolean;
  msaa: number;
  shadows: boolean;
  /** point lights the light pool keeps on around the camera */
  lights: number;
  dust: number;
  /** volumetric light cones */
  cones: boolean;
  /** Lambert instead of PBR on the world (not on the weapons in hand) */
  cheapMaterials: boolean;
  /** far plane, and the shortest view the fog allows (m); 0 = the map's own fog decides */
  far: number;
  viewDist: number;
  /** props drawn within (m), and small litter within (m); 0 = as far as the fog shows */
  propDist: number;
  litterDist: number;
  /** decoration without collision (0: as far as the props) */
  decorDist: number;
  /** particles: share of the secondary ones spawned, their life, the live cap per system */
  particleKeep: number;
  particleLife: number;
  particleCap: number;
  /** debris, splinters, casings, gore chunks: share spawned and live cap */
  debrisKeep: number;
  debrisCap: number;
  /** decals (blood, bullet holes, scorch) kept at once, as a share of the pools */
  decals: number;
  /** ragdolls lying around at once and how long they stay (s) */
  ragdolls: number;
  ragdollLife: number;
  /** creature animation: full rate within `animNear` m, `animMidHz` within `animMid` m, `animFarHz` beyond */
  animNear: number;
  animMid: number;
  animMidHz: number;
  animFarHz: number;
}

const BASE: GfxProfile = {
  level: 1, pixelRatioCap: 1.25, renderScale: 1, dynamicRes: false, minScale: 1, maxScale: 1, targetFps: 60,
  post: true, bloom: true, msaa: 0, shadows: false, lights: 7, dust: 700, cones: true, cheapMaterials: false,
  far: 220, viewDist: 0, propDist: 0, litterDist: 0, decorDist: 0,
  particleKeep: 1, particleLife: 1, particleCap: 2400, debrisKeep: 1, debrisCap: 300, decals: 1,
  ragdolls: 14, ragdollLife: 14, animNear: 30, animMid: 60, animMidHz: 30, animFarHz: 0,
};

export function gfxProfile(quality: number): GfxProfile {
  switch (quality) {
    case QUALITY_ULTRA:
      return {
        ...BASE, level: QUALITY_ULTRA,
        // a third to half of the pixels of Baixa, kept as high as the frame time allows
        pixelRatioCap: 1, renderScale: 0.62, dynamicRes: true, minScale: 0.45, maxScale: 0.85, targetFps: 80,
        post: false, bloom: false, msaa: 0, shadows: false, lights: 2, dust: 0, cones: false, cheapMaterials: true,
        far: 75, viewDist: 60, propDist: 44, litterDist: 14, decorDist: 26,
        particleKeep: 0.35, particleLife: 0.6, particleCap: 500, debrisKeep: 0.35, debrisCap: 60, decals: 0.3,
        ragdolls: 5, ragdollLife: 6, animNear: 14, animMid: 34, animMidHz: 15, animFarHz: 6,
      };
    case 0:
      return { ...BASE, level: 0, pixelRatioCap: 1, renderScale: 0.7, bloom: false, lights: 4, dust: 250, cones: false };
    case 2:
      return { ...BASE, level: 2, pixelRatioCap: 1.75, msaa: 4, shadows: true, lights: 10 };
    default:
      return { ...BASE };
  }
}

/** Fog density that hides everything past `dist` metres (FogExp2: fully fogged at density * dist ≈ 2). */
export const fogForDistance = (dist: number) => (dist > 0 ? 2 / dist : 0);
