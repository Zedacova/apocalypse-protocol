import { CELL, PLAYER_RADIUS } from '../constants';
import { SPECIALS, hostParasites, lateDamageMult } from '../balance';
import { ENEMY_DEFS, EnemyType } from '../enemies';
import { feetLost, legsLost } from '../body';
import { EF_SEEN, ES_CHASE, ES_RECOVER, ES_SPECIAL, ES_WALL, ES_WIND, HOLD_GRAB, HOLD_NONE, HOLD_PULL, PS_ALIVE } from '../protocol';
import type { Simulation } from './Simulation';
import type { SimEnemy, SimPlayer } from './types';

/**
 * The seven special infected (server authoritative; solo runs the same code).
 *
 * Every ability goes tell -> action -> recovery: ES_WIND (a visible and audible wind-up), ES_SPECIAL (the ability),
 * ES_RECOVER. Damage during a wind-up can choke it, a stagger cancels it, and each has a counter: distance, line of
 * sight, stepping aside, shooting the creature. Movement of held survivors is decided here and corrected on clients.
 */

const G = 22;
const S = SPECIALS;

/** Steering and speed the generic locomotion applies after an ability or chase tweak. */
export interface Move { x: number; z: number; speed: number; face: boolean }

export const isSpecial = (t: EnemyType) => t >= EnemyType.Bloater && t <= EnemyType.Parasite;

function set(e: SimEnemy, s: number) { e.state = s; e.stateT = 0; }

function recover(e: SimEnemy, dur: number) { e.recover = dur; set(e, ES_RECOVER); }

function mobile(e: SimEnemy) { return legsLost(e.severed) === 0 && feetLost(e.severed) === 0 && !e.crawling; }

function cd(sim: Simulation, r: readonly [number, number]) { return sim.rng.range(r[0], r[1]); }

/** Line of sight between a creature's chest and a survivor's. */
function sees(sim: Simulation, e: SimEnemy, p: SimPlayer, h = 1.2) {
  return sim.world.lineOfSight(e.x, e.y + h, e.z, p.x, p.y + 1.2, p.z);
}

// ------------------------------------------------------------------------------------------- holds

/** Lets go of whoever the creature holds; the survivor's client snaps to the server position. */
export function releaseHold(sim: Simulation, e: SimEnemy) {
  if (e.holdP < 0) return;
  const p = sim.players.get(e.holdP);
  e.holdP = -1; e.holdT = 0;
  if (p && p.holdBy === e.id) {
    p.hold = HOLD_NONE; p.holdBy = -1;
    p.corr++;
    sim.events.push({ e: 'release', id: e.id, p: p.id });
  }
}

function seize(sim: Simulation, e: SimEnemy, p: SimPlayer, kind: number) {
  p.hold = kind; p.holdBy = e.id;
  p.rebuild = -1; p.rebuildT = 0;
  e.holdP = p.id; e.holdT = 0;
}

/** A survivor that can be caught: alive and not already held by something else. */
function catchable(p: SimPlayer | undefined | null): p is SimPlayer {
  return !!p && p.state === PS_ALIVE && p.hold === HOLD_NONE;
}

// ------------------------------------------------------------------------------------------- light

/** Light level of every cell (0 dark .. 1 lit) from the map's lamps; the Espectro keeps to the dark. */
export function lightMap(sim: Simulation): Float32Array {
  const m = sim.map, W = m.w;
  const out = new Float32Array(m.w * m.h);
  const R = 7.5;
  for (const l of m.lights) {
    if (l.intensity <= 0) continue;
    const cx = Math.floor(l.x / CELL), cz = Math.floor(l.z / CELL);
    const rc = Math.ceil(R / CELL);
    for (let z = cz - rc; z <= cz + rc; z++) for (let x = cx - rc; x <= cx + rc; x++) {
      if (x < 0 || z < 0 || x >= m.w || z >= m.h) continue;
      const d = Math.hypot((x + 0.5) * CELL - l.x, (z + 0.5) * CELL - l.z);
      if (d > R) continue;
      const k = 1 - d / R;
      out[z * W + x] = Math.min(1, out[z * W + x] + l.intensity * (l.flicker ? 0.6 : 1) * k * k * 1.3);
    }
  }
  return out;
}

/** Is the creature standing in light (or in a flashlight beam) where a survivor is looking at it? */
export function exposed(sim: Simulation, e: SimEnemy): boolean {
  const c = sim.world.cellAt(e.x, e.z);
  const lit = c >= 0 && sim.light[c] > S.spectre.dark;
  for (const p of sim.players.values()) {
    if (p.state !== PS_ALIVE) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d > 26 || d < 0.1) continue;
    // where the survivor looks (yaw 0 faces -Z)
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const dot = (dx * fx + dz * fz) / d;
    if (dot < 0.55) continue;
    // a flashlight beam lights it up close in front of the survivor
    const beam = d < 11 && dot > 0.9;
    if (!lit && !beam) continue;
    if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, e.x, e.y + 1.2, e.z)) return true;
  }
  return false;
}

/** Next waypoint towards the target through the darkest cell that still gets closer. */
function darkStep(sim: Simulation, e: SimEnemy, tgt: SimPlayer, wx: number, wz: number): [number, number] {
  const f = sim.fields.get(tgt.id);
  if (!f) return [wx, wz];
  const w = sim.world, W = w.W;
  const c = w.cellAt(e.x, e.z);
  if (c < 0) return [wx, wz];
  const here = f.at(e.x, e.z);
  const cx = c % W, cz = (c / W) | 0;
  let best: [number, number] = [wx, wz], bs = Infinity;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue;
    const nx = cx + dx, nz = cz + dz;
    if (nx < 0 || nz < 0 || nx >= W || nz >= w.H) continue;
    const n = nz * W + nx;
    if (w.blocked[n] || sim.map.navBlock[n]) continue;
    // diagonals only when both side cells are open (no corner cutting)
    if (dx && dz && (w.blocked[cz * W + nx] || w.blocked[nz * W + cx])) continue;
    const px = (nx + 0.5) * CELL, pz = (nz + 0.5) * CELL;
    const v = f.at(px, pz);
    if (!(v < here)) continue;
    const s = sim.light[n] * 3 + (v - here) * 0.6;
    if (s < bs) { bs = s; best = [px, pz]; }
  }
  return best;
}

// ------------------------------------------------------------------------------------------- chase

/**
 * Chasing: may start an ability (returns true: the state changed, stand still this tick) and adjusts the
 * steering of the generic chase (`m` holds the flow-field waypoint and speed on entry).
 */
export function specialChase(sim: Simulation, e: SimEnemy, tgt: SimPlayer, dist: number, dy: number, m: Move): boolean {
  const def = ENEMY_DEFS[e.type];
  const los = (sim.tick + e.id) % 4 === 0 && sees(sim, e, tgt);
  switch (e.type) {
    case EnemyType.Screamer: {
      const A = S.screamer;
      if (e.specialCd <= 0 && dist <= A.range && Math.abs(dy) < 3 && los) {
        e.abilityHp = e.hp; e.specialCd = 3;
        set(e, ES_WIND);
        return true;
      }
      // keeps its distance while the scream recharges, unless cornered
      if (dist < A.keepAway && dist > def.reach + 0.6 && e.specialCd < 6 && sees(sim, e, tgt)) {
        m.x = e.x - (tgt.x - e.x); m.z = e.z - (tgt.z - e.z);
        m.speed *= 0.7;
      }
      break;
    }
    case EnemyType.Aberration: {
      const A = S.aberration;
      if (e.specialCd <= 0 && mobile(e) && dist >= A.pullMin && dist <= A.pullMax && Math.abs(dy) < 1.5 && los && catchable(tgt)) {
        e.abilityHp = e.hp; e.specialCd = 3;
        e.tx = tgt.x; e.tz = tgt.z;
        set(e, ES_WIND);
        return true;
      }
      break;
    }
    case EnemyType.Spectre: {
      const A = S.spectre;
      if (e.specialCd <= 0 && mobile(e) && dist >= A.dashMin && dist <= A.dashMax && Math.abs(dy) < 1.2 && los) {
        e.specialCd = 3;
        set(e, ES_WIND);
        sim.events.push({ e: 'dash', id: e.id });
        return true;
      }
      // stalks through the dark; slows to a creep when a survivor could see it
      if (dist > 3) [m.x, m.z] = darkStep(sim, e, tgt, m.x, m.z);
      if ((sim.tick + e.id) % 3 === 0) e.flags = exposed(sim, e) ? e.flags | EF_SEEN : e.flags & ~EF_SEEN;
      if (e.flags & EF_SEEN) m.speed *= A.exposedSpeed;
      break;
    }
    case EnemyType.Dismembered: {
      const A = S.dismembered;
      if (e.specialCd <= 0 && dist < A.grabReach && Math.abs(dy) < 1 && catchable(tgt) && sees(sim, e, tgt, 0.5)) {
        e.abilityHp = e.hp; e.specialCd = 2;
        set(e, ES_WIND);
        return true;
      }
      // spasmodic drag: bursts of pulling, then a stall; sudden sideways lurches
      const ph = sim.time * 4.6 + e.id * 1.7;
      m.speed *= 0.45 + 1.05 * Math.max(0, Math.sin(ph));
      if (dist > 3) {
        const side = Math.sin(sim.time * 1.3 + e.id * 2.3) > 0.6 ? 1 : Math.sin(sim.time * 1.1 + e.id) < -0.7 ? -1 : 0;
        if (side) {
          const dx = m.x - e.x, dz = m.z - e.z, l = Math.hypot(dx, dz) || 1;
          m.x += (-dz / l) * side * 1.2; m.z += (dx / l) * side * 1.2;
        }
      }
      break;
    }
    case EnemyType.Arachnid: {
      const A = S.arachnid;
      if (e.surf === 2) {
        m.speed *= A.ceilingSpeed;
        // right above a survivor: coils and drops
        if (e.specialCd <= 0 && Math.hypot(tgt.x - e.x, tgt.z - e.z) < A.dropRange && sim.world.lineOfSight(e.x, e.y - 0.5, e.z, tgt.x, tgt.y + 1.4, tgt.z)) {
          e.specialCd = 1.5;
          set(e, ES_WIND);
          return true;
        }
        break;
      }
      // on the floor: up the nearest wall when it can (it walks over to one a few metres away)
      if (e.specialCd <= 0 && mobile(e)) {
        const w = wallToClimb(sim, e, 4);
        if (w && Math.hypot(w[0] - e.x, w[1] - e.z) < 1.25) {
          e.tx = w[0]; e.tz = w[1]; e.yaw = w[2];
          set(e, ES_WALL);
          e.surf = 1;
          return true;
        }
        if (w && e.stateT < 6) { m.x = w[0]; m.z = w[1]; }
        else if (e.stateT >= 6) { e.specialCd = 2; e.stateT = 0; } // no wall worth the detour: tries again later
      }
      break;
    }
    case EnemyType.Parasite: {
      // scuttles in a zigzag until it is close
      if (dist > 2) {
        const dx = m.x - e.x, dz = m.z - e.z, l = Math.hypot(dx, dz) || 1;
        const s = Math.sin(sim.time * 7 + e.id * 1.3) * 0.9;
        m.x += (-dz / l) * s; m.z += (dx / l) * s;
      }
      break;
    }
  }
  return false;
}

/** An Aracnídeo on the floor heading for a wall to climb (it does not stop to swing on the way). */
export function seeksWall(sim: Simulation, e: SimEnemy): boolean {
  return e.type === EnemyType.Arachnid && e.surf === 0 && e.specialCd <= 0 && e.stateT < 6 && mobile(e) && !!wallToClimb(sim, e, 4);
}

/**
 * The nearest wall face within `reach` metres the Aracnídeo can climb (open floor in front of it, a high enough
 * ceiling above, not a barricaded entry): [x, z on the face, yaw facing it].
 */
function wallToClimb(sim: Simulation, e: SimEnemy, reach: number): [number, number, number] | null {
  const w = sim.world, W = w.W;
  const c0 = w.cellAt(e.x, e.z);
  if (c0 < 0) return null;
  const x0 = c0 % W, z0 = (c0 / W) | 0, rc = Math.ceil(reach / CELL);
  let best: [number, number, number] | null = null, bd = reach;
  for (let cz = z0 - rc; cz <= z0 + rc; cz++) for (let cx = x0 - rc; cx <= x0 + rc; cx++) {
    if (cx < 1 || cz < 1 || cx >= W - 1 || cz >= w.H - 1) continue;
    const c = cz * W + cx;
    if (w.blocked[c] || sim.map.navBlock[c]) continue;
    const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
    const ceil = w.ceilAt(mx, mz);
    if (ceil <= 0 || ceil - w.floorAt(mx, mz) < S.arachnid.minCeiling) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (cz + dz) * W + cx + dx;
      if (!w.blocked[n] || sim.map.cells[n] === 4) continue;
      // the point of that face nearest to the creature (kept off the cell corners)
      const fx = dx ? (dx > 0 ? (cx + 1) * CELL : cx * CELL) - dx * 0.02 : Math.max(cx * CELL + 0.4, Math.min((cx + 1) * CELL - 0.4, e.x));
      const fz = dz ? (dz > 0 ? (cz + 1) * CELL : cz * CELL) - dz * 0.02 : Math.max(cz * CELL + 0.4, Math.min((cz + 1) * CELL - 0.4, e.z));
      const d = Math.hypot(fx - e.x, fz - e.z);
      if (d < bd) { bd = d; best = [fx, fz, Math.atan2(dx, dz)]; }
    }
  }
  return best;
}

// ------------------------------------------------------------------------------------------- abilities

/**
 * One tick of an ability state (ES_WIND / ES_SPECIAL / ES_RECOVER / ES_WALL). Returns true when it moved the
 * creature itself (skip the generic locomotion), false to let the generic locomotion apply `m`.
 */
export function specialState(sim: Simulation, e: SimEnemy, dt: number, tgt: SimPlayer | null, m: Move): boolean {
  const def = ENEMY_DEFS[e.type];
  const dmgMult = lateDamageMult(sim.round);
  m.speed = 0; m.face = true;
  if (tgt) { m.x = tgt.x; m.z = tgt.z; }

  if (e.state === ES_RECOVER) {
    if (e.type === EnemyType.Spectre && tgt) {
      // melts back into the shadows
      m.x = e.x - (tgt.x - e.x); m.z = e.z - (tgt.z - e.z);
      m.speed = e.speed; m.face = false;
    }
    if (e.stateT >= e.recover) set(e, ES_CHASE);
    return false;
  }

  if (e.state === ES_WALL) return climbWall(sim, e, dt);

  switch (e.type) {
    // ---------------------------------------------------------------- Gritador
    case EnemyType.Screamer: {
      const A = S.screamer;
      if (e.state === ES_WIND) {
        // a hard enough hit while it fills its lungs chokes the scream
        if (e.hp < e.abilityHp - A.interrupt * e.maxHp) { e.stagger = 0.7; e.specialCd = 4; set(e, ES_CHASE); return false; }
        if (e.stateT >= A.windup) { set(e, ES_SPECIAL); scream(sim, e); }
        return false;
      }
      if (e.stateT >= A.scream) { e.specialCd = cd(sim, A.cooldown); set(e, ES_CHASE); }
      return false;
    }
    // ---------------------------------------------------------------- Aberração
    case EnemyType.Aberration: {
      const A = S.aberration;
      if (e.state === ES_WIND) {
        // tracks its prey, then commits: the last quarter second is the moment to step aside
        if (tgt && e.stateT < A.pullWindup - 0.25) { e.tx = tgt.x; e.tz = tgt.z; }
        m.x = e.tx; m.z = e.tz;
        if (e.hp < e.abilityHp - A.pullBreak * e.maxHp) { e.stagger = 0.5; e.specialCd = 4; set(e, ES_CHASE); return false; }
        if (e.stateT >= A.pullWindup) set(e, ES_SPECIAL);
        return false;
      }
      m.x = e.tx; m.z = e.tz;
      if (e.holdP < 0) {
        if (e.stateT < A.pullTravel) return false;
        // the arm is out: who is on its line?
        const dx = e.tx - e.x, dz = e.tz - e.z, L = Math.min(A.pullMax, Math.hypot(dx, dz) + 0.6) || 1;
        const ux = dx / (Math.hypot(dx, dz) || 1), uz = dz / (Math.hypot(dx, dz) || 1);
        let caught: SimPlayer | null = null;
        for (const p of sim.players.values()) {
          if (!catchable(p) || Math.abs(p.y - e.y) > 1.6) continue;
          const px = p.x - e.x, pz = p.z - e.z;
          const along = px * ux + pz * uz, side = Math.abs(px * uz - pz * ux);
          if (along < 0.5 || along > L || side > A.pullWidth) continue;
          if (!sees(sim, e, p, 1.6)) continue; // never through walls
          if (!caught || along < Math.hypot(caught.x - e.x, caught.z - e.z)) caught = p;
        }
        sim.events.push({ e: 'lash', id: e.id, x: +(e.x + ux * L).toFixed(2), z: +(e.z + uz * L).toFixed(2), p: caught ? caught.id : -1 });
        if (!caught) { e.specialCd = cd(sim, A.pullCooldown) * 0.6; recover(e, 0.7); return false; }
        seize(sim, e, caught, HOLD_PULL);
        sim.damagePlayer(caught, 8 * dmgMult, e.x, e.z);
        return false;
      }
      // reeling the survivor in, sliding along the floor, stopped by anything solid
      const p = sim.players.get(e.holdP);
      e.holdT += dt;
      if (!p || p.holdBy !== e.id || p.state !== PS_ALIVE) { releaseHold(sim, e); recover(e, 0.5); return false; }
      m.x = p.x; m.z = p.z;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      let stop = d <= A.pullStop || e.holdT > A.pullTime || e.hp < e.abilityHp - A.pullBreak * e.maxHp;
      if (!stop) {
        const step = Math.min(d - A.pullStop, A.pullSpeed * dt);
        const probe = { x: p.x + (dx / d) * step, y: p.y, z: p.z + (dz / d) * step };
        sim.world.collide(probe, PLAYER_RADIUS, 1.7);
        const moved = Math.hypot(probe.x - p.x, probe.z - p.z);
        if (moved < step * 0.3) stop = true; // snagged on something: the grip slips
        p.x = probe.x; p.z = probe.z; p.y = sim.world.floorAt(p.x, p.z);
      }
      if (stop) {
        const close = d <= A.pullStop + 0.4;
        releaseHold(sim, e);
        e.specialCd = cd(sim, A.pullCooldown);
        // reeled in: the other hand comes down right away
        if (close) { e.attackCd = 0; set(e, ES_CHASE); } else recover(e, 0.5);
      }
      return false;
    }
    // ---------------------------------------------------------------- Espectro
    case EnemyType.Spectre: {
      const A = S.spectre;
      if (e.state === ES_WIND) {
        if (e.stateT >= A.dashWindup) {
          set(e, ES_SPECIAL);
          const t = tgt ?? null;
          e.tx = t ? t.x : e.x + Math.sin(e.yaw); e.tz = t ? t.z : e.z + Math.cos(e.yaw);
          if (e.anim < 0) e.anim = -1 - e.anim;
        }
        return false;
      }
      // the dash: straight and fast, bending a little towards the prey
      if (tgt) {
        const want = Math.atan2(tgt.x - e.x, tgt.z - e.z);
        let d = want - e.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        e.yaw += Math.max(-2 * dt, Math.min(2 * dt, d));
      }
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      e.x += fx * A.dashSpeed * dt; e.z += fz * A.dashSpeed * dt;
      e.vx = fx * A.dashSpeed; e.vz = fz * A.dashSpeed;
      const bumped = sim.world.collide(e, Math.min(def.radius, 0.6), def.height);
      e.y = sim.world.floorAt(e.x, e.z);
      if (e.anim >= 0) {
        for (const p of sim.players.values()) {
          if (p.state !== PS_ALIVE || Math.abs(p.y - e.y) > 1.5) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) < def.reach + PLAYER_RADIUS) {
            sim.events.push({ e: 'attack', id: e.id });
            sim.damagePlayer(p, A.strike * dmgMult, e.x, e.z);
            e.anim = -1 - e.anim;
            break;
          }
        }
      }
      if (bumped || e.stateT >= A.dashTime || e.anim < 0) {
        if (e.anim < 0) e.anim = -1 - e.anim;
        e.specialCd = cd(sim, A.cooldown);
        e.attackCd = 0.8;
        recover(e, A.retreat);
      }
      return true;
    }
    // ---------------------------------------------------------------- Aracnídeo
    case EnemyType.Arachnid: {
      const A = S.arachnid;
      if (e.state === ES_WIND) {
        // coiled on the ceiling, legs drawn in
        if (e.stateT >= A.dropWindup) {
          set(e, ES_SPECIAL);
          e.surf = 0;
          e.y = Math.max(sim.world.floorAt(e.x, e.z), e.y - 1.0);
          e.vx = e.vz = 0; e.vy = 0; e.grounded = false;
          e.tx = tgt ? tgt.x : e.x; e.tz = tgt ? tgt.z : e.z;
          sim.events.push({ e: 'drop', id: e.id });
        }
        return true;
      }
      // falling onto the prey
      e.vy -= G * dt;
      const dx = e.tx - e.x, dz = e.tz - e.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const st = Math.min(d, 3.5 * dt); e.x += (dx / d) * st; e.z += (dz / d) * st; }
      e.y += e.vy * dt;
      sim.world.collide(e, 0.4, 0.8);
      const fl = sim.world.floorAt(e.x, e.z);
      if (e.y <= fl) {
        e.y = fl; e.vy = 0; e.grounded = true;
        sim.events.push({ e: 'land', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2) });
        for (const p of sim.players.values()) {
          if (p.state !== PS_ALIVE || Math.abs(p.y - fl) > 1) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) < def.reach + 0.45) sim.damagePlayer(p, A.dropDamage * dmgMult, e.x, e.z);
        }
        e.specialCd = cd(sim, A.climbCooldown);
        e.attackCd = 0.5;
        recover(e, A.recover);
      } else if (e.stateT > 3) { e.y = fl; e.grounded = true; recover(e, 0.3); }
      return true;
    }
    // ---------------------------------------------------------------- Desmembrado
    case EnemyType.Dismembered: {
      const A = S.dismembered;
      if (e.state === ES_WIND) {
        if (e.hp < e.abilityHp - A.grabBreak * e.maxHp) { e.stagger = 0.5; e.specialCd = 3; set(e, ES_CHASE); return false; }
        if (e.stateT >= A.grabWindup) {
          set(e, ES_SPECIAL);
          const p = tgt;
          // the arms shoot out: whoever is still within reach is caught
          if (catchable(p) && Math.hypot(p.x - e.x, p.z - e.z) < A.grabReach + 0.25 && Math.abs(p.y - e.y) < 1) {
            seize(sim, e, p, HOLD_GRAB);
            e.abilityHp = e.hp;
            sim.events.push({ e: 'grab', id: e.id, p: p.id });
          } else {
            sim.events.push({ e: 'attack', id: e.id });
            e.specialCd = 2.5;
            recover(e, 0.6);
          }
        }
        return false;
      }
      const p = sim.players.get(e.holdP);
      e.holdT += dt;
      if (!p || p.holdBy !== e.id || p.state !== PS_ALIVE) { releaseHold(sim, e); e.specialCd = cd(sim, A.grabCooldown); recover(e, 0.5); return false; }
      m.x = p.x; m.z = p.z;
      // gnaws and claws while it holds on
      const ticks = Math.floor(e.holdT / A.grabTick) - Math.floor((e.holdT - dt) / A.grabTick);
      if (ticks > 0) sim.damagePlayer(p, A.grabDamage * dmgMult, e.x, e.z);
      if (e.holdT >= A.grabHold || e.hp < e.abilityHp - A.grabBreak * e.maxHp) {
        releaseHold(sim, e);
        e.specialCd = cd(sim, A.grabCooldown);
        e.attackCd = 1;
        recover(e, 0.6);
      }
      return false;
    }
  }
  set(e, ES_CHASE);
  return false;
}

/** Aracnídeo going up a wall: onto the face, up to the ceiling, over onto it. */
function climbWall(sim: Simulation, e: SimEnemy, dt: number): boolean {
  const A = S.arachnid;
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  const ceil = sim.world.ceilAt(e.tx - fx * 0.3, e.tz - fz * 0.3);
  const fl = sim.world.floorAt(e.tx - fx * 0.3, e.tz - fz * 0.3);
  if (e.stateT < 0.25) {
    // onto the face
    const k = Math.min(1, dt / Math.max(0.02, 0.25 - e.stateT + dt));
    e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k;
    e.y = fl;
    return true;
  }
  e.x = e.tx; e.z = e.tz;
  e.y += A.climbSpeed * dt;
  if (ceil <= 0 || e.y >= ceil - 0.35) {
    // over the edge onto the ceiling, hanging a body length into the room
    e.surf = ceil > 0 ? 2 : 0;
    e.x -= fx * 0.75; e.z -= fz * 0.75;
    e.y = ceil > 0 ? ceil : fl;
    e.yaw += Math.PI;
    e.specialCd = sim.rng.range(1.6, 2.8); // hangs there a moment before it picks its drop
    e.lastProgress = sim.time; e.bestDist = Infinity;
    set(e, ES_CHASE);
  }
  return true;
}

/** The Gritador's scream: survivors nearby lose their hearing for a while, the horde around rushes to it. */
function scream(sim: Simulation, e: SimEnemy) {
  const A = S.screamer;
  sim.events.push({ e: 'scream', id: e.id, x: +e.x.toFixed(2), y: +(e.y + 1.9).toFixed(2), z: +e.z.toFixed(2) });
  for (const p of sim.players.values()) {
    if (p.state === 2) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d > A.deafRange) continue;
    // walls muffle it
    const k = (1 - d / A.deafRange) * (sees(sim, e, p, 1.8) ? 1 : 0.45);
    p.deaf = Math.min(1, Math.max(p.deaf, 0.35 + k * 0.65));
  }
  const tgt = sim.players.get(e.target);
  for (const o of sim.enemies) {
    if (o === e || o.dead || o.type === EnemyType.Boss) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) > A.lureRange) continue;
    o.lure = sim.time + A.lureTime;
    if (tgt && tgt.state === PS_ALIVE) o.target = tgt.id;
    o.lastProgress = sim.time;
  }
}

// ------------------------------------------------------------------------------------------- deaths and hazards

/** What a special leaves behind when it dies. */
export function onSpecialDeath(sim: Simulation, e: SimEnemy) {
  releaseHold(sim, e);
  if (e.type === EnemyType.Bloater) {
    const y = sim.world.floorAt(e.x, e.z);
    sim.bursts.push({ x: e.x, y, z: e.z, t: S.bloater.fuse });
    sim.events.push({ e: 'swell', id: e.id, x: +e.x.toFixed(2), y: +y.toFixed(2), z: +e.z.toFixed(2), t: S.bloater.fuse });
  } else if (e.type === EnemyType.Host) {
    const alive = sim.enemies.filter((q) => q.type === EnemyType.Parasite).length;
    const n = Math.max(0, Math.min(hostParasites(sim.round), S.host.parasiteCap - alive));
    const y = sim.world.floorAt(e.x, e.z);
    sim.events.push({ e: 'rupture', id: e.id, x: +e.x.toFixed(2), y: +(y + 1).toFixed(2), z: +e.z.toFixed(2), n });
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + sim.rng.next();
      const q = sim.spawnEnemy(EnemyType.Parasite, { x: e.x + Math.sin(a) * 0.5, z: e.z + Math.cos(a) * 0.5 }, true);
      if (!q) continue;
      q.yaw = a;
      // bursts out and lands a step away before it starts running
      q.target = e.target;
      recover(q, 0.45 + i * 0.08);
    }
  }
}

/** Bursting bodies, toxic clouds, survivors' hearing. */
export function updateSpecialWorld(sim: Simulation, dt: number) {
  const B = S.bloater;
  for (let i = sim.bursts.length - 1; i >= 0; i--) {
    const b = sim.bursts[i];
    b.t -= dt;
    if (b.t > 0) continue;
    sim.bursts.splice(i, 1);
    sim.events.push({ e: 'burst', x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), r: B.blastRadius });
    for (const p of sim.players.values()) {
      if (p.state !== PS_ALIVE || Math.abs(p.y - b.y) > 2.5) continue;
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d > B.blastRadius || !sim.world.lineOfSight(b.x, b.y + 1, b.z, p.x, p.y + 1, p.z)) continue;
      sim.damagePlayer(p, B.blastDamage * (1 - 0.6 * d / B.blastRadius) * lateDamageMult(sim.round), b.x, b.z);
    }
    if (sim.clouds.length >= B.maxClouds) sim.clouds.shift();
    sim.clouds.push({ id: sim.nextId++, x: b.x, y: b.y, z: b.z, r: B.cloudRadius, t: B.cloudTime, tick: 0 });
  }
  for (let i = sim.clouds.length - 1; i >= 0; i--) {
    const c = sim.clouds[i];
    c.t -= dt;
    if (c.t <= 0) { sim.clouds.splice(i, 1); continue; }
    c.tick -= dt;
    if (c.tick > 0) continue;
    c.tick = B.cloudTick;
    // spreads to full size in a second, thins out in its last two
    const r = c.r * Math.min(1, (B.cloudTime - c.t) + 0.4) * (c.t < 2 ? 0.75 + c.t * 0.125 : 1);
    for (const p of sim.players.values()) {
      if (p.state !== PS_ALIVE || Math.abs(p.y - c.y) > 2.2) continue;
      if (Math.hypot(p.x - c.x, p.z - c.z) < r) sim.damagePlayer(p, B.cloudDps * B.cloudTick, c.x, c.z);
    }
  }
  for (const p of sim.players.values()) if (p.deaf > 0) p.deaf = Math.max(0, p.deaf - dt / S.screamer.deafTime);
}

/** Holds that lost their holder (killed, staggered out of the ability, separated) end. */
export function checkHolds(sim: Simulation) {
  for (const p of sim.players.values()) {
    if (p.hold === HOLD_NONE) continue;
    const e = sim.enemies.find((q) => q.id === p.holdBy);
    if (!e || e.dead || e.holdP !== p.id || e.state !== ES_SPECIAL || p.state !== PS_ALIVE) {
      if (e && e.holdP === p.id) { releaseHold(sim, e); continue; }
      p.hold = HOLD_NONE; p.holdBy = -1; p.corr++;
      sim.events.push({ e: 'release', id: e ? e.id : -1, p: p.id });
    }
  }
}
