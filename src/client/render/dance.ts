import * as THREE from 'three';
import { DANCES, DANCE_JOINTS } from '../../shared/dances';
import type { Rig } from './rig';

/**
 * Playback of the dance clips (see scripts/convert-dances.mts for the format). Clips are fetched on first
 * use and cached; `poseDance` writes one pose onto any humanoid rig, blended with the pose already there.
 */
export interface DanceClip {
  frames: number;
  fps: number;
  duration: number;
  data: Int16Array;
}

const urls = import.meta.glob('../assets/dances/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const cache = new Map<number, DanceClip>();
const pending = new Map<number, Promise<DanceClip | null>>();

export function decodeDance(buf: ArrayBuffer): DanceClip {
  const data = new Int16Array(buf);
  const [version, frames, fps, joints] = data;
  if (version !== 1 || joints !== DANCE_JOINTS.length || data.length !== 4 + frames * (3 + joints * 4)) throw new Error('dance clip: bad format');
  return { frames, fps, duration: frames / fps, data };
}

function urlOf(i: number): string | undefined {
  const id = DANCES[i]?.id;
  return id ? Object.entries(urls).find(([k]) => k.endsWith(`/${id}.bin`))?.[1] : undefined;
}

/** The clip if it is already loaded; otherwise starts loading it and returns null. */
export function danceClip(i: number): DanceClip | null {
  const c = cache.get(i);
  if (c) return c;
  void loadDance(i);
  return null;
}

export function loadDance(i: number): Promise<DanceClip | null> {
  let p = pending.get(i);
  if (!p) {
    const url = urlOf(i);
    p = !url ? Promise.resolve(null) : fetch(url).then((r) => r.arrayBuffer()).then((b) => { const c = decodeDance(b); cache.set(i, c); return c; }).catch(() => null);
    pending.set(i, p);
  }
  return p;
}

export function preloadDances() { for (let i = 0; i < DANCES.length; i++) void loadDance(i); }

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const STRIDE = 3 + DANCE_JOINTS.length * 4;

/**
 * Poses `rig` at time `t` (seconds, looping) of `clip`. `weight` < 1 blends from the rig's current pose
 * (used to ease in and out of a dance).
 */
export function poseDance(rig: Rig, clip: DanceClip, t: number, weight = 1) {
  const f = (((t * clip.fps) % clip.frames) + clip.frames) % clip.frames;
  const i0 = Math.floor(f), i1 = (i0 + 1) % clip.frames, a = f - i0;
  const d = clip.data;
  const o0 = 4 + i0 * STRIDE, o1 = 4 + i1 * STRIDE;
  const w = Math.max(0, Math.min(1, weight));
  const leg = rig.dims.thigh + rig.dims.shin;
  const hx = (d[o0] + (d[o1] - d[o0]) * a) / 10000 * leg;
  const hy = (d[o0 + 1] + (d[o1 + 1] - d[o0 + 1]) * a) / 10000 * leg + leg;
  const hz = (d[o0 + 2] + (d[o1 + 2] - d[o0 + 2]) * a) / 10000 * leg;
  const hips = rig.joints.hips.position;
  hips.set(hips.x + (hx - hips.x) * w, hips.y + (hy - hips.y) * w, hips.z + (hz - hips.z) * w);
  for (let j = 0; j < DANCE_JOINTS.length; j++) {
    const k0 = o0 + 3 + j * 4, k1 = o1 + 3 + j * 4;
    qa.set(d[k0] / 32767, d[k0 + 1] / 32767, d[k0 + 2] / 32767, d[k0 + 3] / 32767);
    qb.set(d[k1] / 32767, d[k1 + 1] / 32767, d[k1 + 2] / 32767, d[k1 + 3] / 32767);
    qa.slerp(qb, a).normalize();
    const jt = rig.joints[DANCE_JOINTS[j]];
    if (w >= 1) jt.quaternion.copy(qa);
    else jt.quaternion.slerp(qa, w);
  }
}
