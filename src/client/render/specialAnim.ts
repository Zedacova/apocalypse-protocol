import type * as THREE from 'three';
import { SPECIALS } from '../../shared/balance';
import { EnemyType } from '../../shared/enemies';
import { EF_CEIL, EF_LURED, EF_SEEN, ES_ATTACK, ES_BREACH, ES_CLIMB, ES_RECOVER, ES_SPAWN, ES_SPECIAL, ES_TEAR, ES_WALL, ES_WIND } from '../../shared/protocol';
import type { RigDims } from './rig';
import { EXTRA, HOST_BULGES } from './specialModels';

/**
 * Procedural animation of the special infected: their own gaits (waddle, stalk, spider crawl, broken-armed
 * drag, scuttle), breathing and twitches, and every ability as tell -> action -> recovery, driven by the
 * server state of the creature. Poses are joint targets; EnemyViews blends them like every other zombie's.
 */

export const isSpecialType = (t: number) => t >= EnemyType.Bloater && t <= EnemyType.Parasite;

/** Low bodies that never stand up (no standing knockdown / window-climb animation). */
export const isLowType = (t: number) => t === EnemyType.Arachnid || t === EnemyType.Dismembered || t === EnemyType.Parasite;

/** Stride length (m per step cycle) of each special's gait. */
export function specialStride(t: number): number {
  switch (t) {
    case EnemyType.Bloater: return 1.15;
    case EnemyType.Aberration: return 2.0;
    case EnemyType.Spectre: return 1.35;
    case EnemyType.Arachnid: return 0.95;
    case EnemyType.Dismembered: return 0.8;
    case EnemyType.Parasite: return 0.32;
    default: return 1.5;
  }
}

/** Per-view animation memory. */
export interface SpecialState {
  /** 0 floor .. 1 on the wall / on the ceiling (smoothed orientation of the Aracnídeo) */
  wallK: number;
  ceilK: number;
  /** the Aberração's reaching arm stretch (0..1) */
  stretch: number;
  /** a corpse swelling before it bursts (Inchado): seconds since death, -1 alive */
  swell: number;
}

export const newSpecialState = (): SpecialState => ({ wallK: 0, ceilK: 0, stretch: 0, swell: -1 });

export interface SpecialCtx {
  type: EnemyType;
  J: Record<string, THREE.Group>;
  root: THREE.Object3D;
  d: RigDims;
  state: number;
  /** seconds in the state */
  t: number;
  /** gait phase, gait amplitude (0 standing .. 1 full speed), speed m/s */
  ph: number;
  amp: number;
  speed: number;
  flags: number;
  id: number;
  /** ms clock */
  now: number;
  dt: number;
  /** attack wind-up of this round (s) */
  wind: number;
  armL: boolean;
  armR: boolean;
  /** the creature holds a survivor (Desmembrado / Aberração in ES_SPECIAL) */
  holding: boolean;
  st: SpecialState;
  /** the standard shambling walk (legs, hips, torso) */
  walk: () => void;
}

const S = Math.sin, C = Math.cos, PI = Math.PI;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };

// --------------------------------------------------------------------------------------------- gaits

/** Base locomotion and idle (breathing, twitches) of a special. */
export function specialBase(c: SpecialCtx) {
  const { J, d, ph, amp, now, id } = c;
  const legH = d.thigh + d.shin;
  const breath = S(now * 0.0021 + id);
  switch (c.type) {
    case EnemyType.Bloater: {
      // waddles under its own weight: wide stance, rolling hips, leaning back, arms held out from the belly
      c.walk();
      J.thighL.rotation.z = 0.16; J.thighR.rotation.z = -0.16;
      J.hips.rotation.z = S(ph) * 0.16 * amp;
      J.hips.position.y = legH - 0.03 - Math.abs(C(ph)) * 0.07 * amp;
      J.spine.rotation.x = -0.14 + breath * 0.03;
      J.spine.rotation.z = -S(ph) * 0.09 * amp;
      J.shoulderL.rotation.set(-0.35 + S(ph) * 0.25 * amp, 0, 0.5);
      J.shoulderR.rotation.set(-0.35 - S(ph) * 0.25 * amp, 0, -0.5);
      J.elbowL.rotation.x = J.elbowR.rotation.x = -0.5;
      J.neck.rotation.x = 0.25; J.neck.rotation.z = S(now * 0.0013 + id) * 0.12;
      J.jaw.rotation.x = 0.2 + Math.max(0, breath) * 0.2;
      bellyPose(c, 1);
      break;
    }
    case EnemyType.Screamer: {
      // gangly lope, the long neck snaking forward ahead of the body
      c.walk();
      J.spine.rotation.x = 0.32;
      J.neck.rotation.x = 0.4 + S(now * 0.003 + id) * 0.18;
      J.neck.rotation.z = S(now * 0.0021 + id * 2) * 0.24 + (S(now * 0.017 + id) > 0.96 ? 0.35 : 0);
      J.shoulderL.rotation.set(-0.15 + S(ph) * 0.4 * amp, 0, 0.12);
      J.shoulderR.rotation.set(-0.15 - S(ph) * 0.4 * amp, 0, -0.12);
      J.elbowL.rotation.x = J.elbowR.rotation.x = -0.35;
      J.jaw.rotation.x = 0.1 + Math.max(0, breath) * 0.25;
      throatPose(c, 1 + breath * 0.06);
      break;
    }
    case EnemyType.Aberration: {
      // bent double, the endless arms hanging to the floor and dragging the knuckles
      c.walk();
      J.thighL.rotation.x *= 1.1; J.thighR.rotation.x *= 1.1;
      J.hips.position.y -= 0.08;
      J.spine.rotation.x = 0.58 + S(ph * 2) * 0.04 * amp + breath * 0.03;
      J.neck.rotation.x = -0.55; J.neck.rotation.z = S(now * 0.0012 + id) * 0.15;
      const sway = S(now * 0.0016 + id) * 0.06;
      J.shoulderL.rotation.set(-0.42 - S(ph) * 0.28 * amp, 0, 0.14 + sway);
      J.shoulderR.rotation.set(-0.42 + S(ph) * 0.28 * amp, 0, -0.14 + sway);
      J.elbowL.rotation.x = J.elbowR.rotation.x = -0.22;
      J.wristL.rotation.x = J.wristR.rotation.x = 0.75;
      J.jaw.rotation.x = 0.2 + Math.max(0, breath) * 0.25;
      J.shoulderL.scale.setScalar(1); J.shoulderR.scale.setScalar(1);
      break;
    }
    case EnemyType.Spectre: {
      // stalks crouched, light-footed, arms forward, the head tilting slowly; when a survivor looks at it, it freezes
      c.walk();
      const seen = (c.flags & EF_SEEN) !== 0;
      J.hips.position.y = legH * 0.8;
      J.thighL.rotation.x -= 0.5; J.thighR.rotation.x -= 0.5;
      J.kneeL.rotation.x += 0.85; J.kneeR.rotation.x += 0.85;
      J.spine.rotation.x = 0.82;
      J.neck.rotation.x = -0.75;
      J.neck.rotation.z = seen ? 0.55 + (S(now * 0.05) > 0.7 ? 0.15 : 0) : S(now * 0.0011 + id) * 0.3;
      J.shoulderL.rotation.set(-0.75 + S(ph) * 0.3 * amp, 0, 0.22);
      J.shoulderR.rotation.set(-0.75 - S(ph) * 0.3 * amp, 0, -0.22);
      J.elbowL.rotation.x = J.elbowR.rotation.x = -0.6;
      J.wristL.rotation.x = J.wristR.rotation.x = 0.45;
      J.jaw.rotation.x = 0.05;
      if (seen) J.spine.rotation.z = S(now * 0.04) * 0.03;
      break;
    }
    case EnemyType.Host: {
      // lurches lopsided, one arm clutching the heaving belly; the things under the skin crawl and pulse
      c.walk();
      J.spine.rotation.x = 0.36 + breath * 0.04;
      J.spine.rotation.z = 0.13;
      J.neck.rotation.x = -0.2; J.neck.rotation.z = 0.32 + S(now * 0.0019 + id) * 0.1;
      J.shoulderR.rotation.set(-0.55, 0, 0.35);
      J.elbowR.rotation.x = -1.75;
      J.shoulderL.rotation.set(-0.25 + S(ph) * 0.35 * amp, 0, 0.18);
      J.elbowL.rotation.x = -0.3;
      J.jaw.rotation.x = 0.25 + Math.max(0, S(now * 0.006 + id)) * 0.2;
      bulgePose(c, 1);
      break;
    }
    case EnemyType.Arachnid:
      spiderCrawl(c, 1);
      break;
    case EnemyType.Dismembered:
      brokenDrag(c, 1);
      break;
    case EnemyType.Parasite:
      scuttle(c);
      break;
  }
  if (c.flags & EF_LURED) J.neck.rotation.x -= 0.15; // called by a scream: head up, rushing
}

function bellyPose(c: SpecialCtx, size: number) {
  const b = c.J[EXTRA.belly];
  if (!b) return;
  const breathe = 1 + S(c.now * 0.0024 + c.id) * 0.035;
  const jiggle = S(c.ph * 2) * 0.045 * c.amp;
  b.scale.set(breathe * size, (breathe - jiggle) * size, (breathe + jiggle * 0.5) * size);
}

function throatPose(c: SpecialCtx, size: number) {
  const g = c.J[EXTRA.throat];
  if (g) g.scale.setScalar(size);
}

function bulgePose(c: SpecialCtx, k: number) {
  for (let i = 0; i < HOST_BULGES; i++) {
    const g = c.J[EXTRA.bulge + i];
    if (!g) continue;
    const base = (g.userData.base ??= g.position.clone()) as THREE.Vector3;
    const p = S(c.now * 0.0055 + i * 1.9 + c.id);
    g.scale.setScalar(k * (0.85 + Math.max(0, p) * 0.35));
    // crawling around under the skin
    g.position.set(base.x + S(c.now * 0.0011 + i * 2.3) * 0.025, base.y + C(c.now * 0.0013 + i) * 0.035, base.z);
  }
}

/** The Aracnídeo: torso flat, limbs splayed out and up like a spider's, diagonal pairs stepping together. */
function spiderCrawl(c: SpecialCtx, move: number) {
  const { J, ph, now, id } = c;
  const amp = Math.max(0.25, c.amp) * move;
  J.hips.position.y = 0.42;
  J.spine.rotation.x = 1.45;
  J.neck.rotation.x = -1.2 + S(now * 0.004 + id) * 0.12;
  J.neck.rotation.z = S(now * 0.017 + id) > 0.95 ? 0.4 : 0;
  J.jaw.rotation.x = 0.2 + Math.max(0, S(now * 0.02 + id)) * 0.25; // chattering
  const leg = (th: THREE.Group, kn: THREE.Group, side: number, off: number) => {
    const p = ph + off;
    const lift = Math.max(0, S(p)) * amp;
    th.rotation.set(0.35 + C(p) * 0.35 * amp, 0, side * (1.85 + lift * 0.4));
    kn.rotation.set(0, 0, -side * (2.25 - lift * 0.3));
  };
  const arm = (sh: THREE.Group, el: THREE.Group, wr: THREE.Group, side: number, off: number) => {
    const p = ph + off;
    const lift = Math.max(0, S(p)) * amp;
    sh.rotation.set(-1.75 - C(p) * 0.35 * amp, 0, side * (0.95 + lift * 0.35));
    el.rotation.set(0, 0, -side * (1.3 - lift * 0.3));
    wr.rotation.x = 0.4;
  };
  arm(J.shoulderL, J.elbowL, J.wristL, 1, 0);
  arm(J.shoulderR, J.elbowR, J.wristR, -1, PI);
  leg(J.thighL, J.kneeL, 1, PI);
  leg(J.thighR, J.kneeR, -1, 0);
}

/** The Desmembrado: belly on the floor, the long arms bent the wrong way pulling it in jerks, out of step. */
function brokenDrag(c: SpecialCtx, move: number) {
  const { J, ph, now, id } = c;
  const amp = Math.max(0.2, c.amp) * move;
  // seizures: the whole body locks up for an instant
  const fit = Math.pow(Math.max(0, S(now * 0.0047 + id * 3.1)), 12);
  J.hips.position.y = 0.2;
  J.hips.position.z = -0.08;
  J.hips.rotation.x = 1.42;
  J.spine.rotation.x = 0.08 + S(ph * 2) * 0.05 * amp;
  J.spine.rotation.z = S(ph) * 0.14 * amp + fit * 0.2;
  J.hips.rotation.y = S(ph * 0.9) * 0.16 * amp;
  J.neck.rotation.x = -1.3 + S(ph * 2) * 0.1;
  J.neck.rotation.z = (S(now * 0.009 + id) > 0.8 ? 0.6 : S(now * 0.002) * 0.15) + fit * 0.5;
  J.jaw.rotation.x = 0.35 + Math.max(0, S(now * 0.012 + id)) * 0.5;
  // each arm on its own rhythm (one faster than the other): reach overhead, slam down, drag
  const arm = (sh: THREE.Group, el: THREE.Group, wr: THREE.Group, side: number, p: number) => {
    const jerk = p + 0.7 * S(p); // fast slam, slow drag
    const reach = (S(jerk) + 1) / 2;
    sh.rotation.set(-1.45 - reach * 1.4 * amp - (1 - amp) * 0.4, 0, side * (0.55 + reach * 0.2));
    el.rotation.x = 0.55 + (1 - reach) * 1.25; // inverted elbow: the joint points up
    wr.rotation.x = -0.3 + reach * 0.6;
  };
  arm(J.shoulderL, J.elbowL, J.wristL, 1, ph);
  arm(J.shoulderR, J.elbowR, J.wristR, -1, ph * 1.17 + 2.2);
  // the withered legs trail, twitching
  J.thighL.rotation.x = 0.12 + S(now * 0.013 + id) * 0.06 + fit * 0.3; J.thighR.rotation.x = 0.18 - S(now * 0.011) * 0.06;
  J.kneeL.rotation.x = 0.25; J.kneeR.rotation.x = 0.4 + fit * 0.5;
}

/** The parasite: low, fast, skittering, never quite in a straight line. */
function scuttle(c: SpecialCtx) {
  const { J, ph, now, id } = c;
  const amp = Math.max(0.3, c.amp);
  J.hips.position.y = Math.min(0.62, (c.d.thigh + c.d.shin) * 0.82);
  J.spine.rotation.x = 1.45;
  J.spine.rotation.z = S(now * 0.031 + id) * 0.14;
  J.neck.rotation.x = -1.25 + S(now * 0.02 + id) * 0.15;
  J.jaw.rotation.x = 0.3 + Math.max(0, S(now * 0.04 + id)) * 0.4;
  J.shoulderL.rotation.set(-1.45 + S(ph) * 0.8 * amp, 0, 0.6);
  J.shoulderR.rotation.set(-1.45 - S(ph) * 0.8 * amp, 0, -0.6);
  J.elbowL.rotation.x = 0.5 + Math.max(0, S(ph)) * 0.7;
  J.elbowR.rotation.x = 0.5 + Math.max(0, -S(ph)) * 0.7;
  J.thighL.rotation.set(-1.0 - S(ph) * 0.6 * amp, 0, 0.5);
  J.thighR.rotation.set(-1.0 + S(ph) * 0.6 * amp, 0, -0.5);
  J.kneeL.rotation.x = J.kneeR.rotation.x = 1.9;
}

// --------------------------------------------------------------------------------------------- actions

/** Poses of the abilities and of the shared states a special does its own way. True when it handled the state. */
export function specialAction(c: SpecialCtx): boolean {
  const { J, t, now, id } = c;
  const st = c.st;
  // the Aracnídeo's body turns onto the wall / upside down on the ceiling
  if (c.type === EnemyType.Arachnid) {
    const onWall = c.state === ES_WALL ? clamp01(t / 0.25) : 0;
    const onCeil = (c.flags & EF_CEIL) !== 0 ? 1 : 0;
    const rate = c.state === ES_SPECIAL ? 9 : 14;
    st.wallK += (onWall - st.wallK) * Math.min(1, c.dt * rate);
    st.ceilK += (onCeil - st.ceilK) * Math.min(1, c.dt * rate);
    c.root.rotation.set(-PI / 2 * st.wallK, 0, PI * st.ceilK);
  }
  switch (c.type) {
    case EnemyType.Screamer: {
      if (c.state === ES_WIND) {
        // the tell: it rears back and fills its lungs, the throat sac swelling, arms spreading
        const k = smooth(t / SPECIALS.screamer.windup);
        J.spine.rotation.x = 0.32 - 0.7 * k;
        J.neck.rotation.x = 0.4 - 1.1 * k;
        J.neck.rotation.z = 0;
        J.jaw.rotation.x = 0.05;
        J.shoulderL.rotation.set(0.3 * k, 0, 0.12 + 0.9 * k);
        J.shoulderR.rotation.set(0.3 * k, 0, -0.12 - 0.9 * k);
        J.elbowL.rotation.x = J.elbowR.rotation.x = -0.9 * k;
        throatPose(c, 1 + k * 0.9 + S(now * 0.03) * 0.04 * k);
        return true;
      }
      if (c.state === ES_SPECIAL) {
        // the scream: thrusts the head forward, jaw unhinged, the whole body shaking
        const k = smooth(t / 0.12), shake = S(now * 0.09) * 0.07;
        J.spine.rotation.x = -0.38 + 0.85 * k;
        J.neck.rotation.x = -0.7 + 1.1 * k + shake;
        J.neck.rotation.z = S(now * 0.07 + 1) * 0.1;
        J.jaw.rotation.x = 1.25 * k;
        J.shoulderL.rotation.set(0.7 * k, 0, 1.0);
        J.shoulderR.rotation.set(0.7 * k, 0, -1.0);
        J.elbowL.rotation.x = J.elbowR.rotation.x = -0.3;
        J.wristL.rotation.x = J.wristR.rotation.x = -0.6 + shake;
        throatPose(c, 1.9 - t * 0.55 + shake);
        return true;
      }
      return false;
    }
    case EnemyType.Aberration: {
      // reaching arm: the right one (the left if the right is gone)
      const useR = c.armR || !c.armL;
      const sh = useR ? J.shoulderR : J.shoulderL, el = useR ? J.elbowR : J.elbowL, wr = useR ? J.wristR : J.wristL;
      const side = useR ? -1 : 1;
      let stretch = 0;
      if (c.state === ES_ATTACK) {
        // wide horizontal sweep: wind back out to the side, sweep across the front, follow through
        const k = smooth(t / c.wind), s = t > c.wind ? smooth((t - c.wind) / 0.22) : 0;
        const swing = c.id % 2 ? 1 : -1;
        const a = swing > 0 ? J.shoulderL : J.shoulderR;
        J.spine.rotation.y = swing * (0.75 * k - 1.5 * s);
        J.spine.rotation.x = 0.45 + 0.1 * s;
        a.rotation.set(-0.9 * k - 0.6 * s, 0, swing * (0.5 + 0.9 * k - 1.9 * s));
        (swing > 0 ? J.elbowL : J.elbowR).rotation.x = -0.4 * (1 - s);
        J.jaw.rotation.x = 0.3 + 0.5 * k;
        J.neck.rotation.x = -0.7;
      } else if (c.state === ES_WIND) {
        // the tell: the arm is drawn back high over the shoulder, trembling; the last moment it locks
        const k = smooth(t / (SPECIALS.aberration.pullWindup - 0.25));
        const lock = t > SPECIALS.aberration.pullWindup - 0.25;
        const tremble = lock ? 0 : S(now * 0.06) * 0.07;
        J.spine.rotation.y = side * -0.55 * k;
        J.spine.rotation.x = 0.35;
        sh.rotation.set(1.2 * k + tremble, 0, side * 0.45 * k);
        el.rotation.x = -1.7 * k;
        wr.rotation.x = -0.6 * k;
        J.neck.rotation.x = -0.95;
        J.jaw.rotation.x = 0.7 * k;
      } else if (c.state === ES_SPECIAL) {
        // the arm shoots out and stretches; holding someone it reels them in
        const travel = SPECIALS.aberration.pullTravel;
        stretch = t < travel ? smooth(t / travel) : c.holding ? Math.max(0.15, 1 - (t - travel) / 1.1) : Math.max(0, 1 - (t - travel) / 0.25);
        J.spine.rotation.y = side * 0.35;
        J.spine.rotation.x = 0.35 - (c.holding ? 0.25 : 0);
        sh.rotation.set(-1.45, 0, side * -0.1);
        el.rotation.x = -0.05 - (1 - stretch) * 0.9;
        wr.rotation.x = c.holding ? 0.9 : 0.1;
        J.neck.rotation.x = -0.9; J.jaw.rotation.x = 0.85;
        if (c.holding) { J.hips.position.y -= 0.1; J.thighL.rotation.x = -0.6; J.kneeL.rotation.x = 0.9; J.thighR.rotation.x = 0.3; }
      } else if (c.state === ES_RECOVER) {
        const k = 1 - clamp01(t / 0.6);
        sh.rotation.x = -0.4 - 0.9 * k;
        J.spine.rotation.x = 0.7;
      } else return false;
      st.stretch += (stretch - st.stretch) * Math.min(1, c.dt * 18);
      sh.scale.set(1, 1 + st.stretch * 0.65, 1);
      return true;
    }
    case EnemyType.Spectre: {
      if (c.state === ES_WIND) {
        // coils low like a spring, arms swept back
        const k = smooth(t / SPECIALS.spectre.dashWindup);
        J.hips.position.y -= 0.28 * k;
        J.thighL.rotation.x = J.thighR.rotation.x = -1.2 * k - 0.3;
        J.kneeL.rotation.x = J.kneeR.rotation.x = 1.9 * k + 0.3;
        J.spine.rotation.x = 0.85 + 0.25 * k;
        J.neck.rotation.x = -1.0;
        J.shoulderL.rotation.set(0.8 * k, 0, 0.35); J.shoulderR.rotation.set(0.8 * k, 0, -0.35);
        J.jaw.rotation.x = 0.6 * k;
        J.neck.rotation.z = S(now * 0.06) * 0.05;
        return true;
      }
      if (c.state === ES_SPECIAL) {
        // the dash: flat out, claws reaching
        J.spine.rotation.x = 0.95;
        J.neck.rotation.x = -1.0;
        J.shoulderL.rotation.set(-2.3 + S(c.ph) * 0.2, 0, 0.25); J.shoulderR.rotation.set(-2.2 - S(c.ph) * 0.2, 0, -0.25);
        J.elbowL.rotation.x = J.elbowR.rotation.x = -0.15;
        J.jaw.rotation.x = 0.9;
        return true;
      }
      if (c.state === ES_RECOVER) {
        // slinks backwards into the dark, low, facing its prey
        J.spine.rotation.x = 0.7;
        J.neck.rotation.x = -0.6;
        J.shoulderL.rotation.x = J.shoulderR.rotation.x = -0.4;
        return true;
      }
      return false;
    }
    case EnemyType.Arachnid: {
      if (c.state === ES_WALL) { spiderCrawl(c, 1.4); return true; }
      if (c.state === ES_WIND) {
        // on the ceiling above its prey: legs drawn in, quivering, head hanging down towards it
        spiderCrawl(c, 0);
        const k = smooth(t / SPECIALS.arachnid.dropWindup), q = S(now * 0.08) * 0.06;
        J.hips.position.y = 0.42 - 0.2 * k;
        J.thighL.rotation.z -= 0.7 * k; J.thighR.rotation.z += 0.7 * k;
        J.shoulderL.rotation.z -= 0.5 * k - q; J.shoulderR.rotation.z += 0.5 * k + q;
        J.neck.rotation.x = -1.2 + 1.3 * k;
        J.jaw.rotation.x = 0.9 * k;
        return true;
      }
      if (c.state === ES_SPECIAL) {
        // the drop: flipping over in the air, every limb flung out, mouth open
        spiderCrawl(c, 0);
        J.thighL.rotation.z = 1.2; J.thighR.rotation.z = -1.2;
        J.shoulderL.rotation.set(-2.4, 0, 1.2); J.shoulderR.rotation.set(-2.4, 0, -1.2);
        J.elbowL.rotation.z = J.elbowR.rotation.z = 0;
        J.jaw.rotation.x = 1.0;
        return true;
      }
      if (c.state === ES_RECOVER) {
        // landed hard: flattened, shaking it off, then gathering itself
        spiderCrawl(c, 0.2);
        const k = 1 - clamp01(t / 0.6);
        J.hips.position.y = 0.42 - 0.22 * k;
        J.neck.rotation.z = S(now * 0.05) * 0.3 * k;
        return true;
      }
      if (c.state === ES_ATTACK) {
        // rears the front up and stabs down with both forelimbs
        const k = smooth(t / c.wind), s = t > c.wind ? smooth((t - c.wind) / 0.15) : 0;
        J.spine.rotation.x = 1.45 - 0.7 * k + 0.6 * s;
        J.shoulderL.rotation.set(-2.6 * k + 1.2 * s - 1.2, 0, 0.6); J.shoulderR.rotation.set(-2.6 * k + 1.2 * s - 1.2, 0, -0.6);
        J.jaw.rotation.x = 0.3 + 0.7 * k;
        return true;
      }
      return lowShared(c);
    }
    case EnemyType.Dismembered: {
      if (c.state === ES_WIND) {
        // the tell: rears its chest off the floor, both arms high and wide, a scream
        brokenDrag(c, 0);
        const k = smooth(t / SPECIALS.dismembered.grabWindup), q = S(now * 0.07) * 0.08;
        J.hips.rotation.x = 1.42 - 0.65 * k;
        J.hips.position.y = 0.2 + 0.12 * k;
        J.spine.rotation.x = -0.2 * k;
        J.neck.rotation.x = -1.3 + 0.5 * k;
        J.jaw.rotation.x = 0.4 + 0.8 * k;
        J.shoulderL.rotation.set(-2.9 * k - 0.4, 0, 0.9 * k + q); J.shoulderR.rotation.set(-2.9 * k - 0.4, 0, -0.9 * k - q);
        J.elbowL.rotation.x = J.elbowR.rotation.x = 1.4 * k;
        return true;
      }
      if (c.state === ES_SPECIAL) {
        // the arms slam forward; holding a survivor it hauls itself onto them and gnaws
        brokenDrag(c, 0);
        const k = smooth(t / 0.12);
        const yank = c.holding ? S(now * 0.018) : 0;
        J.hips.rotation.x = 1.15;
        J.hips.position.y = 0.3;
        J.shoulderL.rotation.set(-1.7 - 0.6 * (1 - k) + yank * 0.25, 0, 0.25); J.shoulderR.rotation.set(-1.7 - 0.6 * (1 - k) - yank * 0.25, 0, -0.25);
        J.elbowL.rotation.x = 0.2 + Math.max(0, yank) * 0.6; J.elbowR.rotation.x = 0.2 + Math.max(0, -yank) * 0.6;
        J.wristL.rotation.x = J.wristR.rotation.x = 0.9;
        J.neck.rotation.x = -1.0 + Math.max(0, S(now * 0.025)) * 0.35;
        J.jaw.rotation.x = c.holding ? 0.2 + Math.max(0, S(now * 0.03)) * 0.9 : 0.8;
        return true;
      }
      if (c.state === ES_RECOVER) {
        brokenDrag(c, 0.2);
        J.neck.rotation.x = -0.8;
        return true;
      }
      if (c.state === ES_ATTACK) {
        // claws at the legs: one arm flung up and swung down
        brokenDrag(c, 0);
        const k = smooth(t / c.wind), s = t > c.wind ? smooth((t - c.wind) / 0.15) : 0;
        const sh = c.id % 2 ? J.shoulderL : J.shoulderR;
        sh.rotation.x = -1.5 - 1.4 * k + 1.6 * s;
        J.neck.rotation.x = -1.4; J.jaw.rotation.x = 0.3 + 0.7 * k;
        return true;
      }
      if (c.state === ES_TEAR) {
        // the long arms hook into the planks and rip, the whole body heaving
        brokenDrag(c, 0);
        const pull = Math.max(0, S(now * 0.009 + id));
        J.hips.rotation.x = 1.0;
        J.hips.position.y = 0.32;
        J.shoulderL.rotation.set(-2.7 + pull * 1.3, 0, 0.3); J.shoulderR.rotation.set(-2.6 + (1 - pull) * 1.2, 0, -0.3);
        J.elbowL.rotation.x = 0.3 + pull * 1.2; J.elbowR.rotation.x = 0.3 + (1 - pull) * 1.1;
        J.neck.rotation.x = -1.1; J.jaw.rotation.x = 0.4 + pull * 0.6;
        return true;
      }
      return lowShared(c);
    }
    case EnemyType.Parasite: {
      if (c.state === ES_ATTACK) {
        // springs at the legs, mandibles snapping
        const k = smooth(t / c.wind), s = t > c.wind ? smooth((t - c.wind) / 0.1) : 0;
        J.spine.rotation.x = 1.45 - 0.5 * k + 0.5 * s;
        J.neck.rotation.x = -1.4 + 0.3 * s;
        J.jaw.rotation.x = s > 0.5 ? 0.1 : 0.9;
        return true;
      }
      if (c.state === ES_RECOVER) {
        // just burst out of its host: curled up, unfolding
        const k = 1 - clamp01(t / 0.45);
        J.spine.rotation.x = 1.45 + k * 0.6;
        J.shoulderL.rotation.z = 0.6 - k * 0.6; J.shoulderR.rotation.z = -0.6 + k * 0.6;
        return true;
      }
      return lowShared(c);
    }
    case EnemyType.Bloater: {
      if (c.state === ES_ATTACK) {
        // a two-handed shove with the gut behind it
        const k = smooth(t / c.wind), s = t > c.wind ? smooth((t - c.wind) / 0.2) : 0;
        J.spine.rotation.x = -0.3 * k + 0.5 * s;
        J.shoulderL.rotation.set(-1.2 - 0.6 * k + 0.4 * s, 0, 0.35); J.shoulderR.rotation.set(-1.2 - 0.6 * k + 0.4 * s, 0, -0.35);
        J.elbowL.rotation.x = J.elbowR.rotation.x = -1.0 * (1 - s);
        J.jaw.rotation.x = 0.3 + 0.5 * k;
        bellyPose(c, 1 + 0.05 * s);
        return true;
      }
      return false;
    }
    case EnemyType.Host:
      return false;
  }
  return false;
}

/** Barricade and spawn states for bodies that never stand up. */
function lowShared(c: SpecialCtx): boolean {
  const { J, now, id } = c;
  if (c.state === ES_SPAWN || c.state === ES_CLIMB) return true;
  if (c.state === ES_BREACH || c.state === ES_TEAR) {
    // forelimbs clawing at the wood
    const claw = S(now * (c.state === ES_TEAR ? 0.02 : 0.009) + id);
    J.shoulderL.rotation.x -= 0.6 + claw * 0.5;
    J.shoulderR.rotation.x -= 0.6 - claw * 0.5;
    J.jaw.rotation.x = 0.4 + Math.max(0, claw) * 0.4;
    return true;
  }
  return false;
}
