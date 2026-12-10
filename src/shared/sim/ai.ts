import { CELL, PLAYER_RADIUS } from '../constants';
import { GAITS, SPECIALS, SPEED, aggression, entrySlots, lateDamageMult } from '../balance';
import { ENEMY_DEFS, EnemyType } from '../enemies';
import { armsLost, feetLost, handsLost, legsLost, ARM_L, ARM_R } from '../body';
import {
  EF_ACID, EF_ACID_SHIFT, EF_BURN, EF_CEIL, EF_CRAWLING, EF_GAS, EF_LIMP, EF_LURED, EF_NOARM_L, EF_NOARM_R, EF_PAINT, EF_PAINT_SHIFT, EF_RUNNER, EF_SHOCK, EF_STUN, EF_WOUNDED,
  ES_ATTACK, ES_BREACH, ES_CHARGE, ES_CHASE, ES_FALL, ES_IDLE, ES_LEAP, ES_RECOVER, ES_RETREAT, ES_ROAR, ES_SLAM, ES_SPAWN, ES_SPECIAL, ES_STAGGER, ES_THROW, ES_VENT,
  ES_WALL, ES_WIND,
  PROJ_KINDS, PS_ALIVE,
} from '../protocol';
import { destroyProp, explode } from './combat';
import { assignSlots, enterPassage, entryDepth, joinPassage, leavePassage, pickEntry, updateBreach } from './barricades';
import type { FlowField } from '../nav';
import { checkHolds, isSpecial, seeksWall, specialChase, specialState, type Move } from './specials';
import type { Simulation } from './Simulation';
import type { SimEnemy, SimPlayer } from './types';

const G = 22;

/**
 * Condition flags sent to clients. Conditions combine freely (a creature can limp AND miss an arm);
 * they are derived from the integrity of every limb rather than stored as exclusive states.
 */
export function enemyFlags(e: SimEnemy): number {
  let f = e.flags & ~(EF_RUNNER | EF_CRAWLING | EF_NOARM_L | EF_NOARM_R | EF_LIMP | EF_WOUNDED | EF_CEIL | EF_SHOCK | EF_PAINT | (3 << EF_PAINT_SHIFT)
    | EF_BURN | EF_ACID | (3 << EF_ACID_SHIFT) | EF_STUN | EF_GAS);
  if (e.surf === 2) f |= EF_CEIL;
  if (e.runner) f |= EF_RUNNER;
  if (e.crawling) f |= EF_CRAWLING;
  if (e.severed & ARM_L) f |= EF_NOARM_L;
  if (e.severed & ARM_R) f |= EF_NOARM_R;
  if (!e.crawling && (legsLost(e.severed) === 1 || feetLost(e.severed) > 0)) f |= EF_LIMP;
  if (e.hp < e.maxHp * 0.5) f |= EF_WOUNDED;
  if (e.slow && e.slow > 0) f |= EF_SHOCK;
  if (e.blind && e.blind > 0) f |= EF_PAINT | (((e.paint ?? 0) & 3) << EF_PAINT_SHIFT);
  if (e.burn && e.burn > 0) f |= EF_BURN;
  if (e.acid && e.acid > 0) f |= EF_ACID;
  // how deep the acid has eaten in (0..3) stays after the coat is gone
  f |= Math.min(3, Math.round((e.corroded ?? 0) * 3)) << EF_ACID_SHIFT;
  if (e.stun && e.stun > 0) f |= EF_STUN;
  if (e.gas && e.gas > 0) f |= EF_GAS;
  return f;
}

/** Movement speed after injuries. */
export function injuredSpeed(e: SimEnemy, base: number): number {
  const legs = legsLost(e.severed);
  if (e.crawling || legs >= 2) return Math.min(base * 0.4, e.type === EnemyType.Crawler ? 1.7 : 1.05);
  if (legs === 1) return Math.min(base * 0.38, 1.25);
  const feet = feetLost(e.severed);
  if (feet) base *= feet === 2 ? 0.55 : 0.72;
  return base;
}

/** Melee capability after injuries: no arms means it can only lunge and bite. */
export function attackProfile(e: SimEnemy) {
  const arms = armsLost(e.severed);
  const hands = handsLost(e.severed);
  let dmg = arms === 0 ? 1 : arms === 1 ? 0.75 : 0.55;
  dmg *= 1 - 0.1 * hands;
  let reach = arms >= 2 ? 0.7 : 1;
  let wind = arms >= 2 ? 0.8 : arms === 1 ? 1.15 : 1;
  if (e.crawling) { reach *= 0.85; dmg *= 0.8; wind *= 1.1; }
  return { dmg, reach, wind, bite: arms >= 2 };
}

function setState(e: SimEnemy, s: number) {
  e.state = s;
  e.stateT = 0;
}

function angleTo(a: number, b: number, maxStep: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-maxStep, Math.min(maxStep, d));
}

/** Nearest alive player by flow-field distance (falls back to euclidean). */
/**
 * Window maps: the way a creature on the campus (or shut in a block) takes to its prey. Returns the flow field to
 * follow to a window when the prey is indoors and the window is the shorter way (or the only one), null to hunt the
 * prey directly on its own field. Steps into the window's bay on arrival (e.entry is then set).
 */
function campusRoute(sim: Simulation, e: SimEnemy, t: SimPlayer, dt: number): FlowField | null {
  const tf = sim.fields.get(t.id);
  const direct = tf ? tf.at(e.x, e.z) : Infinity;
  const W = sim.map.w;
  if (e.goal !== undefined && e.goal >= 0) {
    const en = sim.map.entries[e.goal];
    const af = en ? sim.approachField(en.id) : null;
    const ad = af ? af.at(e.x, e.z) : Infinity;
    const inner = tf && en ? tf.dist[en.cell] : Infinity;
    // the prey can be reached on foot more quickly (it came out, or a door was opened): after it
    if (Number.isFinite(direct) && direct < ad + inner + 6) { e.goal = -1; return null; }
    // this window no longer leads anywhere near the prey: choose again
    if (!Number.isFinite(ad) || ((sim.tick + e.id) % 30 === 0 && !(inner < 30))) e.goal = -1;
    else {
      const ox = ((en.out! % W) + 0.5) * CELL, oz = (Math.floor(en.out! / W) + 0.5) * CELL;
      if (Math.hypot(e.x - ox, e.z - oz) < 1.15) {
        if (sim.entryOccupants[en.id].length < entrySlots(sim.round).capacity) {
          e.goalWait = 0;
          joinPassage(sim, e, en);
          return null;
        }
        // full: waits its turn a moment, then tries another window
        e.goalWait = (e.goalWait ?? 0) + dt;
        if (e.goalWait > 2.5) { e.goalWait = 0; e.goal = -1; return af; }
        return null;
      }
      return af;
    }
  }
  if (Number.isFinite(direct)) return null;
  const en = bestWindow(sim, e, tf);
  if (!en) return null;
  e.goal = en.id;
  e.goalWait = 0;
  e.lastProgress = sim.time; e.bestDist = Infinity;
  return sim.approachField(en.id);
}

/** The open window that gets a creature to its prey soonest: walk to the window, then through the building to the prey. */
function bestWindow(sim: Simulation, e: SimEnemy, tf: FlowField | undefined) {
  const { capacity } = entrySlots(sim.round);
  const ranked: { en: (typeof sim.map.entries)[number]; s: number }[] = [];
  for (const en of sim.map.entries) {
    if (!sim.zoneOpen.has(sim.map.zoneOfRoom[en.room]) || en.out === undefined) continue;
    const inner = tf ? tf.dist[en.cell] : Infinity;
    if (!Number.isFinite(inner)) continue;
    const load = sim.entryOccupants[en.id].length + sim.entryClaims[en.id];
    ranked.push({ en, s: inner + Math.hypot(en.x - e.x, en.z - e.z) / CELL * 1.25 + Math.max(0, load - capacity) * 6 });
  }
  ranked.sort((a, b) => a.s - b.s);
  let best: (typeof ranked)[number]['en'] | null = null, bs = Infinity;
  for (const { en } of ranked.slice(0, 3)) {
    const af = sim.approachField(en.id);
    const ad = af ? af.at(e.x, e.z) : Infinity;
    if (!Number.isFinite(ad)) continue;
    const load = sim.entryOccupants[en.id].length + sim.entryClaims[en.id];
    const s = ad + tf!.dist[en.cell] + Math.max(0, load - capacity) * 6;
    if (s < bs) { bs = s; best = en; }
  }
  return best;
}

function chooseTarget(sim: Simulation, e: SimEnemy): SimPlayer | null {
  let best: SimPlayer | null = null, bd = Infinity;
  // hunters prefer the player that the fewest enemies are chasing (to split the team)
  const load = new Map<number, number>();
  if (e.type === EnemyType.Hunter) for (const o of sim.enemies) load.set(o.target, (load.get(o.target) ?? 0) + 1);
  for (const p of sim.players.values()) {
    if (p.state !== PS_ALIVE) continue;
    const f = sim.fields.get(p.id);
    let d = f ? f.at(e.x, e.z) * CELL : Infinity;
    if (!isFinite(d)) d = Math.hypot(p.x - e.x, p.z - e.z) + 200;
    if (e.type === EnemyType.Hunter) d += (load.get(p.id) ?? 0) * 3;
    if (p.id === e.target) d *= 0.85; // stickiness
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function updateEnemies(sim: Simulation, dt: number) {
  const round = sim.round;
  const agg = aggression(round);
  const aggro = agg.cooldown;
  const windMult = agg.windup;
  // spatial buckets for separation
  const buckets = new Map<number, SimEnemy[]>();
  for (const e of sim.enemies) {
    const c = sim.world.cellAt(e.x, e.z);
    let b = buckets.get(c);
    if (!b) buckets.set(c, (b = []));
    b.push(e);
  }
  const W = sim.world.W;
  assignSlots(sim);
  const mv: Move = { x: 0, z: 0, speed: 0, face: false };

  for (const e of [...sim.enemies]) {
    if (e.dead) continue;
    const def = ENEMY_DEFS[e.type];
    e.stateT += dt;
    e.attackCd -= dt;
    e.specialCd -= dt;
    if (e.invuln > 0) e.invuln -= dt;

    // retarget periodically
    if (e.target < 0 || ((sim.tick + e.id) % 20 === 0)) {
      const t = chooseTarget(sim, e);
      e.target = t ? t.id : -1;
    }
    const tgt = sim.players.get(e.target);
    const tAlive = tgt && tgt.state === PS_ALIVE ? tgt : null;
    let desiredX = 0, desiredZ = 0, speed = 0, faceTarget = false;
    // called by a scream: rushing towards it
    const lured = e.lure > sim.time;
    if (lured) e.flags |= EF_LURED; else e.flags &= ~EF_LURED;

    // breaking in through a barricaded entry: scripted on the passage line until it climbs out
    if (e.entry >= 0) {
      e.stagger = 0;
      // window maps: still outside the boards while its prey went out onto the campus, where it can be reached on foot
      if (sim.windowMode && e.state === ES_BREACH && tAlive && (sim.tick + e.id) % 8 === 0) {
        const en = sim.map.entries[e.entry];
        if (en && en.out !== undefined && entryDepth(en, e.x, e.z) > 0.35 && sim.isOutdoors(tAlive.x, tAlive.z)) {
          const tf = sim.fields.get(tAlive.id);
          if (tf && Number.isFinite(tf.dist[en.out])) { leavePassage(sim, e, en); continue; }
        }
      }
      if (updateBreach(sim, e, dt, injuredSpeed(e, e.speed), attackProfile(e))) continue;
    }

    // (an Aracnídeo halfway up a wall or dropping through the air finishes the move first)
    const airborne = e.state === ES_WALL || (e.type === EnemyType.Arachnid && e.state === ES_SPECIAL);
    if (e.stagger > 0 && airborne) e.stagger = 0;
    if (e.stagger > 0 && e.state !== ES_SPAWN && e.state !== ES_LEAP && e.state !== ES_VENT && e.state !== ES_FALL) {
      e.stagger -= dt;
      if (e.state !== ES_STAGGER) setState(e, ES_STAGGER);
      if (e.stagger <= 0) setState(e, ES_CHASE);
    }

    switch (e.state) {
      case ES_SPAWN: {
        const dur = e.type === EnemyType.Boss ? 3 : 1.5;
        const t = Math.min(1, e.stateT / dur);
        const s = t * t * (3 - 2 * t);
        if (e.type !== EnemyType.Boss || sim.windowMode) {
          e.x = e.ox + (e.spawnX - e.ox) * s;
          e.z = e.oz + (e.spawnZ - e.oz) * s;
        }
        if (e.stateT === dt && e.type === EnemyType.Boss) sim.events.push({ e: 'roar', id: e.id });
        if (t >= 1) setState(e, ES_CHASE);
        e.y = sim.world.floorAt(e.x, e.z);
        continue;
      }
      case ES_VENT: {
        if (e.stateT > 2.2) {
          const sp = tAlive ? sim.pickSpawner({ x: tAlive.x, z: tAlive.z }, 'vent') : null;
          if (sp) {
            e.ox = sp.x; e.oz = sp.z;
            e.spawnX = (sp.cell % W + 0.5) * CELL; e.spawnZ = (Math.floor(sp.cell / W) + 0.5) * CELL;
            e.x = e.ox; e.z = e.oz;
            sim.events.push({ e: 'vent', id: e.id, x: sp.x, z: sp.z, out: true });
          }
          e.lastProgress = sim.time; e.bestDist = Infinity;
          setState(e, ES_SPAWN);
          e.stateT = 0.6; // emerge faster
        }
        continue;
      }
      case ES_STAGGER:
        speed = 0;
        break;
      case ES_WIND:
      case ES_SPECIAL:
      case ES_RECOVER:
      case ES_WALL: {
        // special infected abilities (specials.ts): tell, action, recovery
        mv.x = e.x; mv.z = e.z; mv.speed = 0; mv.face = false;
        if (specialState(sim, e, dt, tAlive, mv)) continue;
        desiredX = mv.x - e.x; desiredZ = mv.z - e.z; speed = mv.speed; faceTarget = mv.face;
        break;
      }
      case ES_FALL:
        // knocked down: falls, struggles and gets back up (or starts crawling)
        speed = 0;
        if (e.stateT >= e.fallDur) setState(e, ES_CHASE);
        break;
      case ES_ROAR: {
        speed = 0;
        faceTarget = true;
        if (e.type === EnemyType.Boss && e.stateT >= 1.5) {
          setState(e, ES_CHASE);
        } else if (e.type !== EnemyType.Boss && e.stateT > 1) setState(e, ES_CHASE);
        break;
      }
      case ES_ATTACK: {
        faceTarget = true;
        const prof = attackProfile(e);
        const wind = def.windup * windMult * prof.wind;
        if (e.stateT >= wind && e.anim >= 0) {
          // resolve hit once
          e.anim = -1 - e.anim;
          if (e.type === EnemyType.Aberration) {
            // a wide horizontal sweep of the long arms: everyone in the arc in front is hit
            const R = def.reach * prof.reach + PLAYER_RADIUS + 0.2;
            for (const p of sim.players.values()) {
              if (p.state !== PS_ALIVE || Math.abs(p.y - e.y) > 2.2) continue;
              const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
              if (d > R) continue;
              let a = Math.atan2(dx, dz) - e.yaw;
              while (a > Math.PI) a -= Math.PI * 2;
              while (a < -Math.PI) a += Math.PI * 2;
              if (d < 0.9 || Math.abs(a) <= SPECIALS.aberration.sweepArc) sim.damagePlayer(p, def.damage * prof.dmg * lateDamageMult(sim.round), e.x, e.z);
            }
          } else if (tAlive) {
            const d = Math.hypot(tAlive.x - e.x, tAlive.z - e.z);
            if (d <= def.reach * prof.reach + PLAYER_RADIUS + 0.35 && Math.abs(tAlive.y - e.y) < 2.2) {
              sim.damagePlayer(tAlive, (def.damage * prof.dmg) * lateDamageMult(sim.round), e.x, e.z);
            }
          }
          if (e.type === EnemyType.Brute) {
            sim.events.push({ e: 'slam', x: e.x + Math.sin(e.yaw) * 1.2, z: e.z + Math.cos(e.yaw) * 1.2, r: 2.6 });
            for (const p of sim.players.values()) {
              if (p === tAlive || p.state !== PS_ALIVE) continue;
              if (Math.hypot(p.x - e.x, p.z - e.z) < 2.8) sim.damagePlayer(p, (def.damage * 0.6) * lateDamageMult(sim.round), e.x, e.z);
            }
          }
        }
        if (e.stateT >= wind + 0.45) {
          if (e.anim < 0) e.anim = -1 - e.anim;
          e.attackCd = def.attackCooldown * aggro;
          setState(e, e.type === EnemyType.Hunter ? ES_RETREAT : ES_CHASE);
        }
        speed = e.type === EnemyType.Hunter ? e.speed * 0.3 : 0;
        if (tAlive && speed > 0) { desiredX = tAlive.x - e.x; desiredZ = tAlive.z - e.z; }
        break;
      }
      case ES_RETREAT: {
        if (tAlive) { desiredX = e.x - tAlive.x; desiredZ = e.z - tAlive.z; }
        speed = e.speed * 0.75;
        if (e.stateT > 0.9) setState(e, ES_CHASE);
        break;
      }
      case ES_LEAP: {
        if (e.stateT < 0.35) { faceTarget = true; speed = 0; break; }
        if (e.grounded) {
          // launch
          const tx = e.leapTx, tz = e.leapTz;
          const d = Math.hypot(tx - e.x, tz - e.z);
          const T = Math.max(0.45, Math.min(0.85, d / 11));
          const ty = sim.world.floorAt(tx, tz);
          e.vx = (tx - e.x) / T; e.vz = (tz - e.z) / T;
          e.vy = (ty - e.y + 0.5 * G * T * T) / T;
          e.grounded = false;
          sim.events.push({ e: 'leap', id: e.id });
        }
        e.vy -= G * dt;
        e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
        if (sim.world.collide(e, def.radius, def.height * 0.6)) { e.vx *= 0.3; e.vz *= 0.3; }
        const ceil = sim.world.ceilAt(e.x, e.z);
        if (ceil > 0 && e.y + def.height > ceil) { e.y = ceil - def.height; e.vy = Math.min(0, e.vy); }
        const fl = sim.world.floorAt(e.x, e.z);
        if (e.y <= fl && e.vy <= 0) {
          e.y = fl; e.vy = 0; e.grounded = true;
          // pounce
          for (const p of sim.players.values()) {
            if (p.state === PS_ALIVE && Math.hypot(p.x - e.x, p.z - e.z) < def.reach + 0.6) { sim.damagePlayer(p, (def.damage * 1.3) * lateDamageMult(sim.round), e.x, e.z); break; }
          }
          e.specialCd = 3.5 + sim.rng.next() * 3;
          e.attackCd = 0.6;
          setState(e, ES_CHASE);
        }
        if (e.stateT > 3) { e.grounded = true; setState(e, ES_CHASE); }
        continue;
      }
      case ES_CHARGE: {
        const wind = e.type === EnemyType.Boss ? 0.9 : 0.7;
        if (e.stateT < wind) { faceTarget = true; speed = 0; break; }
        const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
        const sp = e.type === EnemyType.Boss ? 10.5 : 9;
        e.x += fx * sp * dt; e.z += fz * sp * dt;
        const bumped = sim.world.collide(e, Math.min(def.radius, 0.8), def.height);
        // trample players
        for (const p of sim.players.values()) {
          if (p.state !== PS_ALIVE || e.anim < 0) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) < def.radius + 0.7) {
            sim.damagePlayer(p, (e.type === EnemyType.Boss ? 60 : 55) * lateDamageMult(sim.round), e.x, e.z);
            e.anim = -1 - e.anim;
          }
        }
        // smash props
        for (const pr of sim.map.props) {
          if (!pr.solid || !sim.world.propAlive[pr.id] || pr.kind === 'deadtree') continue;
          if (Math.hypot(pr.x - e.x, pr.z - e.z) < def.radius + 1.1) destroyProp(sim, pr.id);
        }
        e.y = sim.world.floorAt(e.x, e.z);
        if (bumped || e.stateT > wind + (e.type === EnemyType.Boss ? 1.8 : 1.3)) {
          if (e.anim < 0) e.anim = -1 - e.anim;
          e.specialCd = 5 + sim.rng.next() * 3;
          if (bumped) { e.stagger = e.type === EnemyType.Boss ? 1.2 : 0.9; setState(e, ES_STAGGER); sim.events.push({ e: 'slam', x: e.x, z: e.z, r: 1.5 }); }
          else setState(e, ES_CHASE);
        }
        continue;
      }
      case ES_SLAM: {
        faceTarget = true;
        const wind = 1.1 * Math.max(0.75, windMult);
        if (e.stateT >= wind && e.anim >= 0) {
          e.anim = -1 - e.anim;
          const cx = e.x + Math.sin(e.yaw) * 1.6, cz = e.z + Math.cos(e.yaw) * 1.6;
          sim.events.push({ e: 'slam', x: cx, z: cz, r: 4.5 });
          for (const p of sim.players.values()) {
            if (p.state !== PS_ALIVE) continue;
            const d = Math.hypot(p.x - cx, p.z - cz);
            if (d < 4.5) sim.damagePlayer(p, (def.damage * (1 - d / 9)) * lateDamageMult(sim.round), cx, cz);
          }
          for (const pr of sim.map.props) {
            if (pr.solid && sim.world.propAlive[pr.id] && pr.kind !== 'deadtree' && Math.hypot(pr.x - cx, pr.z - cz) < 4) destroyProp(sim, pr.id);
          }
        }
        if (e.stateT >= wind + 0.8) {
          if (e.anim < 0) e.anim = -1 - e.anim;
          e.attackCd = def.attackCooldown * (e.phase === 3 ? 0.7 : 1);
          setState(e, ES_CHASE);
        }
        break;
      }
      case ES_THROW: {
        faceTarget = true;
        if (e.stateT >= 0.9 && e.anim >= 0) {
          e.anim = -1 - e.anim;
          if (tAlive) {
            const sx = e.x + Math.sin(e.yaw) * 0.6, sy = e.y + 3.3, sz = e.z + Math.cos(e.yaw) * 0.6;
            const tx = tAlive.x, ty = tAlive.y + 0.6, tz = tAlive.z;
            const d = Math.hypot(tx - sx, tz - sz);
            const T = Math.max(0.5, d / 17);
            const g = 14;
            sim.projectiles.push({
              id: sim.nextId++, kind: PROJ_KINDS.indexOf('rock'), owner: -1, x: sx, y: sy, z: sz,
              vx: (tx - sx) / T, vy: (ty - sy + 0.5 * g * T * T) / T, vz: (tz - sz) / T,
              fuse: 6, damage: 0, splash: 48, radius: 2.8, gravity: g, age: 0, weapon: 'rock',
            });
          }
        }
        if (e.stateT >= 1.5) {
          if (e.anim < 0) e.anim = -1 - e.anim;
          setState(e, ES_CHASE);
        }
        break;
      }
      case ES_IDLE:
      case ES_CHASE:
      default: {
        if (!tAlive) {
          if (e.state !== ES_IDLE) setState(e, ES_IDLE);
          // wander slowly
          desiredX = Math.sin(sim.time * 0.3 + e.id) ; desiredZ = Math.cos(sim.time * 0.27 + e.id * 1.7);
          speed = 0.6;
          break;
        }
        if (e.state === ES_IDLE) setState(e, ES_CHASE);
        const dx = tAlive.x - e.x, dz = tAlive.z - e.z;
        const dist = Math.hypot(dx, dz);
        const dy = tAlive.y - e.y;
        speed = injuredSpeed(e, e.speed) * (lured ? SPECIALS.screamer.lureSpeed : 1);
        // blinded by paint: it lost its prey and gropes around, striking only what it bumps into
        if (e.blind && e.blind > 0 && dist > 1.7) {
          const a = sim.time * 1.3 + e.id * 2.1;
          desiredX = Math.sin(a) + dx / dist * 0.25; desiredZ = Math.cos(a * 0.8) + dz / dist * 0.25;
          speed = Math.min(speed, 0.9) * 0.7;
          break;
        }
        const mobile = legsLost(e.severed) === 0 && feetLost(e.severed) === 0 && !e.crawling;
        // attack (a Desmembrado ready to grab, or an Aracnídeo on the ceiling, does not swing)
        const reach = def.reach * attackProfile(e).reach + PLAYER_RADIUS;
        const holdsOff = (e.type === EnemyType.Dismembered && e.specialCd <= 0) || e.surf === 2 || seeksWall(sim, e);
        if (dist < reach && Math.abs(dy) < 2.0 && e.attackCd <= 0 && !holdsOff) {
          if (e.type === EnemyType.Boss) { setState(e, ES_SLAM); }
          else { setState(e, ES_ATTACK); sim.events.push({ e: 'attack', id: e.id }); }
          speed = 0;
          break;
        }
        // specials
        const losCheck = (sim.tick + e.id) % 6 === 0;
        if (e.type === EnemyType.Leaper && mobile && e.specialCd <= 0 && dist > 3.5 && dist < 11 && Math.abs(dy) < 2 && losCheck
          && sim.world.lineOfSight(e.x, e.y + 1.2, e.z, tAlive.x, tAlive.y + 1.2, tAlive.z)) {
          e.leapTx = tAlive.x - (dx / dist) * 0.8; e.leapTz = tAlive.z - (dz / dist) * 0.8;
          setState(e, ES_LEAP);
          break;
        }
        if (e.type === EnemyType.Brute && e.specialCd <= 0 && dist > 5 && dist < 15 && losCheck
          && sim.world.lineOfSight(e.x, e.y + 1.5, e.z, tAlive.x, tAlive.y + 1.2, tAlive.z)) {
          setState(e, ES_CHARGE);
          sim.events.push({ e: 'roar', id: e.id });
          break;
        }
        if (e.type === EnemyType.Crawler && e.specialCd <= 0) {
          const f = sim.fields.get(tAlive.id);
          const fd = f ? f.at(e.x, e.z) : Infinity;
          if (fd > 14 && sim.map.spawners.some((s) => s.kind === 'vent' && sim.zoneOpen.has(sim.map.zoneOfRoom[s.room]))) {
            sim.events.push({ e: 'vent', id: e.id, x: e.x, z: e.z, out: false });
            setState(e, ES_VENT);
            e.specialCd = 12;
            continue;
          }
          e.specialCd = 3;
        }
        if (e.type === EnemyType.Boss && e.specialCd <= 0) {
          bossSpecial(sim, e, tAlive, dist);
          if (e.state !== ES_CHASE) break;
        }
        // window maps: off to a window when its prey is indoors out of reach on foot
        let route: FlowField | null = null;
        if (sim.windowMode) {
          route = campusRoute(sim, e, tAlive, dt);
          if (e.entry >= 0) continue; // stepped into the window's bay
          if (e.goal !== undefined && e.goal >= 0 && !route) { speed = 0; faceTarget = true; break; } // waiting at a full window
        }
        // movement
        let wx = tAlive.x, wz = tAlive.z;
        const direct = !route && dist < 3.2 && Math.abs(dy) < 1.0;
        if (!direct) {
          const f = route ?? sim.fields.get(tAlive.id);
          const nxt = f ? f.next(e.x, e.z) : null;
          if (nxt) { wx = nxt[0]; wz = nxt[1]; }
          // progress tracking (stuck detection)
          const fd = f ? f.at(e.x, e.z) : Infinity;
          // nowhere to go on foot and no window to make for (the prey is shut in elsewhere): it prowls where it is
          if (sim.windowMode && !route && !Number.isFinite(fd)) { wx = e.x + Math.sin(sim.time * 0.4 + e.id); wz = e.z + Math.cos(sim.time * 0.37 + e.id * 1.3); speed *= 0.35; }
          if (fd < e.bestDist - 0.5) { e.bestDist = fd; e.lastProgress = sim.time; }
        } else { e.lastProgress = sim.time; }
        if (e.type === EnemyType.Hunter && mobile && dist > 3.5 && dist < 16) {
          const px = -dz / dist, pz = dx / dist;
          const fx = tAlive.x + px * e.side * 3.5, fz = tAlive.z + pz * e.side * 3.5;
          const c = sim.world.cellAt(fx, fz);
          if (c >= 0 && !sim.world.blocked[c] && !sim.map.navBlock[c] && losCheck !== undefined
            && sim.world.lineOfSight(e.x, e.y + 1, e.z, fx, e.y + 1, fz)) {
            wx = fx * 0.7 + wx * 0.3; wz = fz * 0.7 + wz * 0.3;
          }
          if (dist < 6) speed *= 1.2;
        }
        if (isSpecial(e.type)) {
          mv.x = wx; mv.z = wz; mv.speed = speed; mv.face = false;
          if (specialChase(sim, e, tAlive, dist, dy, mv)) { speed = 0; break; }
          wx = mv.x; wz = mv.z; speed = mv.speed;
        }
        desiredX = wx - e.x; desiredZ = wz - e.z;
        // window maps: never put back in an entry. Stuck once, it finds another way (another window); stuck again, it is
        // brought back in from the edge of the campus, out of sight and far from everyone
        if (sim.windowMode) {
          if (sim.time - e.lastProgress > 9 && dist > 6) {
            e.lastProgress = sim.time; e.bestDist = Infinity;
            e.stuck = (e.stuck ?? 0) + 1;
            e.goal = -1;
            if (e.stuck >= 2 && sim.relocateOnCampus(e)) { e.stuck = 0; continue; }
          }
        // stuck: start over from an entry near the target (it has to break in again if the planks are up)
        } else if (sim.time - e.lastProgress > 9 && dist > 14 && e.type !== EnemyType.Boss && sim.map.entries.length) {
          const en = pickEntry(sim, { x: tAlive.x, z: tAlive.z });
          if (en) {
            enterPassage(sim, e, en);
            e.lastProgress = sim.time; e.bestDist = Infinity;
            continue;
          }
        } else if (sim.time - e.lastProgress > 9 && dist > 14 && e.type !== EnemyType.Boss) {
          const sp = sim.pickSpawner({ x: tAlive.x, z: tAlive.z });
          if (sp) {
            e.ox = sp.x; e.oz = sp.z; e.x = sp.x; e.z = sp.z;
            e.spawnX = (sp.cell % W + 0.5) * CELL; e.spawnZ = (Math.floor(sp.cell / W) + 0.5) * CELL;
            e.lastProgress = sim.time; e.bestDist = Infinity;
            setState(e, ES_SPAWN);
            continue;
          }
        }
        break;
      }
    }

    // electrified: legs seize up
    if (e.slow && e.slow > 0) speed *= e.slowMult ?? 0.5;
    // choking in gas: it staggers on, half-blind
    if (e.gas && e.gas > 0) speed *= 0.72;
    // ---- locomotion
    const dl = Math.hypot(desiredX, desiredZ);
    let tvx = 0, tvz = 0;
    if (dl > 1e-3 && speed > 0) { tvx = (desiredX / dl) * speed; tvz = (desiredZ / dl) * speed; }
    // separation
    const c = sim.world.cellAt(e.x, e.z);
    const cx = c % W, cz = (c / W) | 0;
    let sx = 0, sz = 0;
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
      const b = buckets.get((cz + oz) * W + cx + ox);
      if (!b) continue;
      for (const o of b) {
        if (o === e || o.dead || o.state === ES_VENT || Math.abs(o.y - e.y) > 1.5) continue;
        const ddx = e.x - o.x, ddz = e.z - o.z;
        const rr = def.radius + ENEMY_DEFS[o.type].radius;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (rr - d) / rr;
          const wgt = o.type === EnemyType.Boss || o.type === EnemyType.Brute ? 2 : 1;
          sx += (ddx / d) * push * wgt; sz += (ddz / d) * push * wgt;
        }
      }
    }
    const sepK = e.type === EnemyType.Boss ? 0.5 : 3.5;
    tvx += sx * sepK; tvz += sz * sepK;
    const accel = e.type === EnemyType.Boss || e.type === EnemyType.Brute ? SPEED.heavyAccel : SPEED.accel;
    // thrown by a pressure wave: the feet barely grip until the shove is spent
    const k = Math.min(1, accel * dt * (e.shove && e.shove > 0 ? 0.12 : 1));
    e.vx += (tvx - e.vx) * k;
    e.vz += (tvz - e.vz) * k;
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    if (e.surf === 2) {
      // on the ceiling: walls stop it, furniture below does not
      const body = { x: e.x, y: e.y - def.height, z: e.z };
      sim.world.collide(body, 0.4, def.height);
      e.x = body.x; e.z = body.z;
      const c = sim.world.ceilAt(e.x, e.z);
      if (c > 0 && c - sim.world.floorAt(e.x, e.z) >= 1.9) e.y = c;
      else { e.surf = 0; e.y = Math.max(sim.world.floorAt(e.x, e.z), e.y - 1); e.vy = 0; } // no ceiling to hold on to: lets go
      if (Math.hypot(e.vx, e.vz) > 0.3) e.yaw = angleTo(e.yaw, Math.atan2(e.vx, e.vz), SPEED.turnRate * dt);
      continue;
    }
    sim.world.collide(e, e.type === EnemyType.Boss ? 0.85 : Math.min(def.radius, 0.6), def.height);
    // don't overlap players
    for (const p of sim.players.values()) {
      if (p.state === 2) continue;
      const ddx = e.x - p.x, ddz = e.z - p.z;
      const rr = def.radius * 0.8 + PLAYER_RADIUS;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < rr * rr && d2 > 1e-6 && Math.abs(p.y - e.y) < 1.5) {
        const d = Math.sqrt(d2);
        e.x += (ddx / d) * (rr - d); e.z += (ddz / d) * (rr - d);
      }
    }
    sim.world.collide(e, e.type === EnemyType.Boss ? 0.85 : Math.min(def.radius, 0.6), def.height);
    // vertical
    const fl = sim.world.floorAt(e.x, e.z);
    if (e.y > fl + 0.05) { e.vy -= G * dt; e.y = Math.max(fl, e.y + e.vy * dt); }
    else { e.y = fl; e.vy = 0; }
    // facing
    const turn = (e.type === EnemyType.Boss ? SPEED.bossTurnRate : SPEED.turnRate) * dt;
    if (faceTarget && tAlive) e.yaw = angleTo(e.yaw, Math.atan2(tAlive.x - e.x, tAlive.z - e.z), turn);
    else if (Math.hypot(e.vx, e.vz) > 0.3) e.yaw = angleTo(e.yaw, Math.atan2(e.vx, e.vz), turn);
  }

  checkHolds(sim);
  // boss hazards (falling debris)
  for (let i = sim.hazards.length - 1; i >= 0; i--) {
    const h = sim.hazards[i];
    h.t -= dt;
    if (h.t <= 0) {
      explode(sim, h.x, sim.world.floorAt(h.x, h.z) + 0.3, h.z, h.r, h.dmg, null, 'boss', false);
      sim.hazards.splice(i, 1);
    }
  }
}

function bossSpecial(sim: Simulation, e: SimEnemy, t: SimPlayer, dist: number) {
  const phase = e.phase;
  const options: string[] = [];
  const los = sim.world.lineOfSight(e.x, e.y + 2.5, e.z, t.x, t.y + 1.2, t.z);
  if (dist > 5 && los) options.push('throw', 'throw');
  if (phase >= 2 && dist > 6 && dist < 20 && los) options.push('charge', 'charge');
  if (phase >= 2 && sim.enemies.length < 24) options.push('summon');
  if (phase >= 3) options.push('debris', 'debris');
  if (!options.length) { e.specialCd = 1.5; return; }
  const pick = sim.rng.pick(options);
  e.specialCd = (phase === 3 ? 3.5 : phase === 2 ? 4.5 : 5.5) + sim.rng.next() * 2;
  switch (pick) {
    case 'throw':
      setState(e, ES_THROW);
      sim.events.push({ e: 'throw', p: -e.id });
      break;
    case 'charge':
      setState(e, ES_CHARGE);
      sim.events.push({ e: 'roar', id: e.id });
      break;
    case 'summon': {
      setState(e, ES_ROAR);
      sim.events.push({ e: 'roar', id: e.id });
      const n = 3 + sim.players.size;
      for (let i = 0; i < n; i++) {
        // minions rise from the floor around the Colosso
        const m = sim.spawnEnemy(EnemyType.Common, { x: e.x + Math.sin(i * 2.1) * 2.5, z: e.z + Math.cos(i * 2.1) * 2.5 }, true);
        if (m) { m.runner = true; m.speed = (GAITS.runner.min + GAITS.runner.max) / 2; }
      }
      break;
    }
    case 'debris': {
      setState(e, ES_ROAR);
      sim.events.push({ e: 'roar', id: e.id });
      for (const p of sim.players.values()) {
        if (p.state !== PS_ALIVE) continue;
        for (let i = 0; i < 4; i++) {
          const a = sim.rng.next() * Math.PI * 2, r = i === 0 ? 0.3 : sim.rng.range(1.5, 6);
          const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
          const c = sim.world.cellAt(x, z);
          if (c < 0 || sim.world.blocked[c]) continue;
          const tt = 1.6 + i * 0.25;
          sim.hazards.push({ x, z, r: 2, t: tt, dmg: 45 });
          sim.events.push({ e: 'warn', x: +x.toFixed(2), z: +z.toFixed(2), r: 2, t: tt });
        }
      }
      break;
    }
  }
}
