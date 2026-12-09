/**
 * The uncommon line's mechanics (experimental wall buys), kept apart from the gun code in combat.ts:
 *
 *   cones       — flamethrower and sonic emitter strike every creature inside a short cone with a clear line;
 *   statuses    — burning, corrosion and choking deal damage over time in ticks (one hit event per tick, no
 *                 points per tick: kills still pay); a pressure wave shoves and stuns;
 *   areas       — acid puddles on the floor and toxic gas clouds (the same list as the paint clouds, by kind);
 *   piercing    — saw blades and ricochet spheres pass through creatures (each one once), losing energy.
 *
 * Everything is decided here, on the authoritative simulation; clients only draw what the snapshot and the
 * events say (statuses are flags on the creature, areas are entries of `clouds`), so nothing is duplicated.
 */
import { ENEMY_DEFS, EnemyType } from '../enemies';
import { Part } from '../body';
import { AREA_ACID, AREA_GAS, AREA_PAINT, ES_FALL, ES_SPAWN, ES_VENT } from '../protocol';
import { TIER_MULT, type WeaponDef } from '../weapons';
import type { Simulation } from './Simulation';
import type { SimCloud, SimEnemy, SimPlayer } from './types';
import { MAX_CLOUDS, R_BODY, damageEnemy, playerDamageMult } from './combat';

/** damage over time is dealt in ticks this long (fewer events, same total) */
export const DOT_TICK = 0.25;
/** most gas clouds / acid puddles alive at once (oldest go first) */
export const MAX_GAS = 6, MAX_PUDDLES = 14;

export const chestY = (e: SimEnemy) => e.y + ENEMY_DEFS[e.type].height * (e.crawling ? 0.2 : 0.58);
const heavy = (e: SimEnemy) => ENEMY_DEFS[e.type].knockbackResist >= 0.5;

/**
 * A cone pull (incinerator, sonic emitter): every creature whose chest is within reach and inside the cone,
 * with nothing solid between the muzzle and it. Nearest first, at most `cone.max`.
 */
export function coneTargets(sim: Simulation, def: WeaponDef, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): { e: SimEnemy; d: number }[] {
  const cone = def.cone!;
  const out: { e: SimEnemy; d: number }[] = [];
  for (const e of sim.enemies) {
    if (e.dead || e.state === ES_SPAWN || e.state === ES_VENT) continue;
    const r = ENEMY_DEFS[e.type].radius;
    const tx = e.x - ox, ty = chestY(e) - oy, tz = e.z - oz;
    const d = Math.hypot(tx, ty, tz);
    if (d > cone.range + r) continue;
    const along = (tx * dx + ty * dy + tz * dz) / Math.max(d, 1e-3);
    // the creature's own width widens the cone it can be caught in
    const ang = Math.acos(Math.max(-1, Math.min(1, along)));
    if (ang > cone.angle + Math.atan2(r, Math.max(d, 0.3))) continue;
    if (d > 0.6 && !sim.world.lineOfSight(ox, oy, oz, e.x, chestY(e), e.z)) continue;
    out.push({ e, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, cone.max);
}

/** Fires a cone weapon (the caller has already spent the round and checked the rate). */
export function fireCone(sim: Simulation, p: SimPlayer, def: WeaponDef, tier: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
  const hits = coneTargets(sim, def, ox, oy, oz, dx, dy, dz);
  const mult = TIER_MULT[tier].damage * playerDamageMult(p);
  const range = def.cone!.range;
  const ids: number[] = [];
  for (const { e, d } of hits) {
    const near = 1 - Math.min(1, d / (range + 0.5)) * 0.4; // a little stronger at the nozzle / horn
    const hx = e.x, hy = chestY(e), hz = e.z;
    ids.push(e.id);
    const killed = damageEnemy(sim, e, def.damage * mult * near, p, R_BODY, def.blast ? 'sonic' : 'fire', dx, dy, dz, hx, hy, hz, true, Part.Chest);
    if (killed) continue;
    if (def.burn) ignite(e, def.burn.dps * mult, def.burn.dur * (1 + 0.2 * tier), p.id);
    if (def.blast) shove(e, dx, dz, def.blast.push * near * (1 + 0.15 * tier), def.blast.stun * (1 + 0.2 * tier));
  }
  const o = [+ox.toFixed(2), +oy.toFixed(2), +oz.toFixed(2)], dir = [+dx.toFixed(3), +dy.toFixed(3), +dz.toFixed(3)];
  if (def.blast) sim.events.push({ e: 'wave', p: p.id, o, d: dir, r: range, a: def.cone!.angle, ids });
  else sim.events.push({ e: 'cone', p: p.id, w: def.id, o, d: dir, r: range, ids });
}

// ------------------------------------------------------------------------------------------------ statuses

export function ignite(e: SimEnemy, dps: number, dur: number, by: number) {
  if (e.type === EnemyType.Boss) dur *= 0.5;
  e.burn = Math.max(e.burn ?? 0, dur);
  e.burnDps = Math.max(e.burnDps ?? 0, dps);
  e.burnBy = by;
}

export function corrode(e: SimEnemy, dps: number, dur: number, by: number) {
  e.acid = Math.max(e.acid ?? 0, dur);
  e.acidDps = Math.max(e.acidDps ?? 0, dps);
  e.acidBy = by;
}

/** Pressure wave: a shove away from the shooter and a stun (the heavy ones barely move and shake it off). */
export function shove(e: SimEnemy, dx: number, dz: number, push: number, stun: number) {
  if (e.state === ES_SPAWN || e.state === ES_VENT) return;
  const l = Math.hypot(dx, dz) || 1;
  const boss = e.type === EnemyType.Boss;
  const k = boss ? 0.1 : heavy(e) ? 0.3 : 1;
  e.vx = (dx / l) * push * k; e.vz = (dz / l) * push * k;
  e.shove = boss ? 0.1 : 0.4;
  const s = boss ? 0 : heavy(e) ? stun * 0.35 : stun;
  if (s > 0) {
    e.stun = Math.max(e.stun ?? 0, s);
    if (e.state !== ES_FALL) e.stagger = Math.max(e.stagger, s);
  }
}

// ------------------------------------------------------------------------------------------------ areas

/** Adds an area (gas cloud / acid puddle) or feeds the one already there. */
export function addArea(sim: Simulation, kind: number, x: number, y: number, z: number, r: number, dur: number, dps: number, owner: number): SimCloud {
  for (const c of sim.clouds) {
    if ((c.kind ?? AREA_PAINT) !== kind) continue;
    if (Math.hypot(c.x - x, (c.y - y) * 2, c.z - z) < c.r * 0.75) {
      c.ttl = Math.max(c.ttl, dur);
      c.r = Math.min(r * (kind === AREA_ACID ? 1.9 : 1.3), c.r + (kind === AREA_ACID ? 0.08 : 0.1));
      c.dps = Math.max(c.dps ?? 0, dps);
      c.x += (x - c.x) * 0.12; c.z += (z - c.z) * 0.12;
      return c;
    }
  }
  const same = sim.clouds.filter((c) => (c.kind ?? AREA_PAINT) === kind);
  if (same.length >= (kind === AREA_ACID ? MAX_PUDDLES : MAX_GAS)) {
    const old = same.reduce((a, b) => (a.ttl < b.ttl ? a : b));
    sim.clouds.splice(sim.clouds.indexOf(old), 1);
  }
  if (sim.clouds.length >= MAX_CLOUDS + MAX_GAS + MAX_PUDDLES) sim.clouds.sort((a, b) => b.ttl - a.ttl).pop();
  const c: SimCloud = { id: sim.nextId++, x, y, z, r, ttl: dur, color: 0, owner, kind, dps };
  sim.clouds.push(c);
  return c;
}

/** An acid round lands: a puddle on the floor under the point (walls drip down into one). */
export function acidPuddle(sim: Simulation, x: number, y: number, z: number, spec: { radius: number; dur: number; dps: number }, owner: number, scale = 1) {
  const fy = sim.world.floorAt(x, z);
  if (y - fy > 2.6) return; // splashed high on a wall / the ceiling: it runs off without pooling
  addArea(sim, AREA_ACID, x, fy + 0.02, z, spec.radius * 0.55 * scale, spec.dur, spec.dps, owner);
}

export function gasCloud(sim: Simulation, x: number, y: number, z: number, spec: { radius: number; dur: number; dps: number }, owner: number) {
  const fy = sim.world.floorAt(x, z);
  addArea(sim, AREA_GAS, x, Math.max(y, fy + 0.9), z, spec.radius, spec.dur, spec.dps, owner);
}

/** Areas age and act on the creatures in them; statuses run down and deal their damage in ticks. */
export function updateLab(sim: Simulation, dt: number) {
  for (const c of sim.clouds) {
    const kind = c.kind ?? AREA_PAINT;
    if (kind === AREA_PAINT) continue;
    // a cloud of gas drifts up and thins at the end; a puddle spreads a little as it soaks the floor
    if (kind === AREA_GAS) c.r = Math.min(c.r + dt * 0.12, 4.2);
    for (const e of sim.enemies) {
      if (e.dead || e.state === ES_SPAWN || e.state === ES_VENT) continue;
      const r = ENEMY_DEFS[e.type].radius;
      if (kind === AREA_GAS) {
        if (Math.hypot(e.x - c.x, e.y + 1 - c.y, e.z - c.z) < c.r + r) {
          e.gas = 0.6;
          addDot(e, (c.dps ?? 0) * dt, c.owner);
        }
      } else if (kind === AREA_ACID) {
        // only what walks through it: feet on the floor
        if (Math.abs(e.y - c.y) < 0.5 && Math.hypot(e.x - c.x, e.z - c.z) < c.r + r * 0.6) {
          corrode(e, (c.dps ?? 0) * 0.5, 1.2, c.owner);
          addDot(e, (c.dps ?? 0) * dt, c.owner);
        }
      }
    }
  }
  for (const e of [...sim.enemies]) {
    if (e.dead) continue;
    if (e.burn && e.burn > 0) { e.burn = Math.max(0, e.burn - dt); addDot(e, (e.burnDps ?? 0) * dt, e.burnBy ?? -1); if (!e.burn) e.burnDps = 0; }
    if (e.acid && e.acid > 0) {
      e.acid = Math.max(0, e.acid - dt);
      addDot(e, (e.acidDps ?? 0) * dt, e.acidBy ?? -1);
      // the longer it is coated, the deeper it eats in (kept after the coat is gone: the scars stay)
      e.corroded = Math.min(1, (e.corroded ?? 0) + dt * 0.22);
      if (!e.acid) e.acidDps = 0;
    }
    if (e.gas && e.gas > 0) e.gas = Math.max(0, e.gas - dt);
    if (e.stun && e.stun > 0) e.stun = Math.max(0, e.stun - dt);
    if (e.shove && e.shove > 0) e.shove = Math.max(0, e.shove - dt);
    if ((e.dotAcc ?? 0) > 0) {
      e.dotT = (e.dotT ?? 0) - dt;
      if (e.dotT <= 0) {
        e.dotT = DOT_TICK;
        const dmg = e.dotAcc!;
        e.dotAcc = 0;
        const by = sim.players.get(e.dotBy ?? -1) ?? null;
        damageEnemy(sim, e, dmg, by, R_BODY, 'dot', 0, 0, 0, e.x, chestY(e), e.z, false, -2);
      }
    }
  }
}

function addDot(e: SimEnemy, dmg: number, by: number) {
  if (dmg <= 0) return;
  e.dotAcc = (e.dotAcc ?? 0) + dmg;
  if (by >= 0) e.dotBy = by;
  if (e.dotT === undefined || e.dotT > DOT_TICK) e.dotT = DOT_TICK;
}
