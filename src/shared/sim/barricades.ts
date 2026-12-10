import { CELL, PLAYER_RADIUS } from '../constants';
import { BARRICADE, SPECIALS, activeEntries, aggression, barricadeHit, boardRebuildTime, entrySlots, lateDamageMult, paidBoards } from '../balance';
import { ENEMY_DEFS, EnemyType } from '../enemies';
import type { EntryDef } from '../mapgen';
import { ES_BREACH, ES_CHASE, ES_CLIMB, ES_SPAWN, ES_TEAR, PS_ALIVE, PS_DEAD } from '../protocol';
import type { Simulation } from './Simulation';
import type { SimEnemy, SimPlayer } from './types';

/**
 * Boarded zombie entries (server authoritative; solo runs the same code).
 *
 * A zombie appears at the dark end of an entry passage, walks to its place at the planks, tears them off
 * swing by swing and, once the last one is gone, climbs through into the room and starts hunting. While
 * it is in the passage it moves on a fixed line (no path finding, no wall collision), so it can never get
 * stuck or slip through intact planks. On the Escola map the entries are windows: nobody appears in them, the zombies
 * walk up to them across the campus (see Simulation.windowMode), step into the window's bay from outside and climb
 * over the sill once the boards are gone. Players rebuild by holding the use key in front of the opening:
 * one plank per BARRICADE rebuild time, each plank paid once, to the player who nailed it.
 */

export const BOARD_FULL = BARRICADE.boards * BARRICADE.boardHp;
/** Depth into the passage (m, from the wall plane) of the planks' attackers, of the queue and of the spawn point. */
export const SLOT_DEPTH = 0.5;
const QUEUE_DEPTH = 1.22;
const QUEUE_STEP = 0.38;
export const SPAWN_DEPTH = 2.6;
/** Where a climbing zombie leaves the rails, in front of the opening (negative depth = inside the room). */
const EXIT_DEPTH = -1.0;
/** Distance (m) from the point in front of the opening within which a player can rebuild it. */
export const REBUILD_RANGE = 1.75;

/** Planks still up for a barricade health. */
export function boardsLeft(hp: number): number {
  return Math.max(0, Math.min(BARRICADE.boards, Math.ceil(hp / BARRICADE.boardHp - 1e-6)));
}

/** World position `depth` metres into the passage (negative: into the room) and `lat` metres to the side. */
export function entryPoint(en: EntryDef, depth: number, lat: number): [number, number] {
  return [en.x - en.nx * depth + en.nz * lat, en.z - en.nz * depth - en.nx * lat];
}

/** Depth of a point into the passage (positive behind the wall plane). */
export function entryDepth(en: EntryDef, x: number, z: number): number {
  return -((x - en.x) * en.nx + (z - en.z) * en.nz);
}

/** Can someone standing at (x, z) reach the planks of `en` to rebuild them? */
export function inRebuildReach(en: EntryDef, x: number, z: number): boolean {
  const fx = en.x + en.nx * CELL * 0.45, fz = en.z + en.nz * CELL * 0.45;
  if (Math.hypot(x - fx, z - fz) > REBUILD_RANGE) return false;
  return entryDepth(en, x, z) < -0.1;
}

/** Can player `p` rebuild barricade `id` right now? */
export function canRebuild(sim: Simulation, p: SimPlayer, id: number): boolean {
  const en = sim.map.entries[id];
  if (!en || p.state !== PS_ALIVE || Math.abs(p.y - sim.map.floorH[en.cell]) > 1) return false;
  if (sim.barHp[id] >= BOARD_FULL) return false;
  return inRebuildReach(en, p.x, p.z);
}

/** Player messages: hold (id >= 0) or let go (-1). */
export function setRebuild(sim: Simulation, p: SimPlayer, id: number) {
  if (id < 0 || !sim.map.entries[id]) { p.rebuild = -1; p.rebuildT = 0; return; }
  if (p.rebuild === id) return;
  p.rebuild = canRebuild(sim, p, id) ? id : -1;
  p.rebuildT = 0;
}

/** Advances every rebuild in progress: the plank in hand goes on when its time is up. */
export function updateRebuilds(sim: Simulation, dt: number) {
  for (const p of sim.players.values()) {
    if (p.rebuild < 0) continue;
    const id = p.rebuild;
    if (!canRebuild(sim, p, id)) { p.rebuild = -1; p.rebuildT = 0; continue; }
    p.rebuildT += dt / boardRebuildTime(sim.round, p.perks.has('quick'));
    if (p.rebuildT < 1) continue;
    p.rebuildT = 0;
    // the next missing plank goes back on (and a cracked one is made good on the way)
    sim.barHp[id] = Math.min(BOARD_FULL, (boardsLeft(sim.barHp[id]) + 1) * BARRICADE.boardHp);
    const now = boardsLeft(sim.barHp[id]);
    sim.events.push({ e: 'bfix', id, p: p.id, b: now });
    if (p.rebuildPaid < paidBoards(sim.round)) {
      p.rebuildPaid++;
      sim.give(p, BARRICADE.boardPoints);
    }
    if (sim.barHp[id] >= BOARD_FULL) { p.rebuild = -1; }
  }
}

/** Arrival order inside each passage decides who stands at the planks and who waits behind. */
export function assignSlots(sim: Simulation) {
  const { attackers } = entrySlots(sim.round);
  const lists = sim.entryOccupants;
  for (const l of lists) l.length = 0;
  const claims = sim.entryClaims;
  claims.fill(0);
  for (const e of sim.enemies) {
    if (e.dead) continue;
    if (e.entry >= 0) lists[e.entry].push(e);
    else if (e.goal !== undefined && e.goal >= 0 && e.goal < claims.length) claims[e.goal]++;
  }
  for (const l of lists) {
    if (!l.length) continue;
    l.sort((a, b) => a.queue - b.queue);
    let units = 0, wait = 0;
    for (const e of l) {
      const u = e.type === EnemyType.Brute ? 2 : 1;
      // the first in line always works the planks; a brute takes the whole opening
      if (units === 0 || units + u <= attackers) { e.slot = units; units += u; }
      else e.slot = 2 + wait++;
    }
    // a lone attacker stands in the middle
    if (units === 1 || (l[0].type === EnemyType.Brute)) l[0].slot = -1;
  }
}

/** Target position of a slot (depth, lateral). */
function slotPos(e: SimEnemy): [number, number] {
  if (e.slot === -1) return [SLOT_DEPTH, 0];
  if (e.slot < 2) return [SLOT_DEPTH, e.slot === 0 ? -0.34 : 0.34];
  const w = e.slot - 2;
  return [QUEUE_DEPTH + w * QUEUE_STEP, w % 2 === 0 ? 0.22 : -0.22];
}

/** Picks the entry a new zombie comes in through: near the survivors, with room in its passage. */
export function pickEntry(sim: Simulation, near?: { x: number; z: number }): EntryDef | null {
  const { capacity } = entrySlots(sim.round);
  const refs = near ? [near] : [...sim.players.values()].filter((p) => p.state !== PS_DEAD);
  // on a window map the zombies still walking up to a window count against it too (a few more may be on their way)
  const load = (en: EntryDef) => sim.entryOccupants[en.id].length + (sim.windowMode ? sim.entryClaims[en.id] : 0);
  const room = capacity + (sim.windowMode ? 2 : 0);
  const open = sim.map.entries.filter((en) => sim.zoneOpen.has(sim.map.zoneOfRoom[en.room]) && load(en) < room);
  if (!open.length) return null;
  // only so many entries work at once: new zombies join the passages already in use first
  const busy = sim.map.entries.filter((en) => load(en) > 0).length;
  let cands = open;
  if (!near && busy >= activeEntries(sim.round, sim.players.size)) {
    const inUse = open.filter((en) => load(en) > 0);
    if (inUse.length) cands = inUse;
  }
  return sim.rng.weighted(cands, (en) => {
    if (!refs.length) return 1;
    let best = Infinity;
    for (const p of refs) best = Math.min(best, Math.hypot(p.x - en.x, p.z - en.z));
    // prefer entries 6..30 m from the nearest survivor (never right on top of one, never far away)
    return best < 4 ? 0.05 : best < 30 ? 1.5 : best < 50 ? 0.4 : 0.1;
  });
}

/** Puts a zombie at the dark end of an entry passage. */
export function enterPassage(sim: Simulation, e: SimEnemy, en: EntryDef) {
  const lat = (sim.rng.next() - 0.5) * 0.4;
  const [x, z] = entryPoint(en, SPAWN_DEPTH, lat);
  e.x = x; e.z = z; e.ox = x; e.oz = z;
  e.y = sim.map.floorH[en.cell];
  e.vx = e.vy = e.vz = 0;
  e.yaw = Math.atan2(en.nx, en.nz);
  e.entry = en.id;
  e.surf = 0;
  e.queue = sim.entryQueue++;
  e.slot = 99;
  e.tearPlayer = -1;
  e.state = ES_BREACH;
  e.stateT = 0;
  e.stagger = 0;
  [e.spawnX, e.spawnZ] = entryPoint(en, -1, 0);
  sim.entryOccupants[en.id].push(e);
}

/**
 * Window maps: a zombie that walked up to the window from the campus steps into its bay and takes its place in the line
 * (where it stands now: no teleport).
 */
export function joinPassage(sim: Simulation, e: SimEnemy, en: EntryDef) {
  e.entry = en.id;
  e.goal = -1;
  e.surf = 0;
  e.queue = sim.entryQueue++;
  e.slot = 99;
  e.tearPlayer = -1;
  e.state = ES_BREACH;
  e.stateT = 0;
  e.stagger = 0;
  e.vx = e.vz = 0;
  [e.spawnX, e.spawnZ] = entryPoint(en, -1, 0);
  sim.entryOccupants[en.id].push(e);
  sim.events.push({ e: 'bapproach', id: en.id, z: e.id });
}

/**
 * Window maps: a zombie still outside the boards whose prey went out onto the campus backs out of the window's bay
 * (walking, ES_SPAWN moves it from where it is to the cell outside the window) and hunts it out there.
 */
export function leavePassage(sim: Simulation, e: SimEnemy, en: EntryDef) {
  e.entry = -1;
  e.slot = 99;
  e.goal = -1;
  e.tearPlayer = -1;
  e.ox = e.x; e.oz = e.z;
  const W = sim.map.w, o = en.out ?? en.pocket;
  e.spawnX = ((o % W) + 0.5) * CELL; e.spawnZ = (Math.floor(o / W) + 0.5) * CELL;
  e.state = ES_SPAWN;
  e.stateT = 0;
  e.lastProgress = sim.time; e.bestDist = Infinity;
}

/** Height of the low outer sill of a window bay (m), and where it is (depth from the inner wall plane). */
export const WINDOW_SILL_OUT = 0.6;
const OUT_SILL_DEPTH = 1.85;

/**
 * Height (m) of a zombie stepping into a window's bay over its outer sill, or climbing over the inner sill into the
 * room, `depth` metres into the opening (0 on non-window entries).
 */
export function vaultLift(en: EntryDef, depth: number, climbing = true): number {
  if (!en.sill) return 0;
  const kin = climbing ? Math.max(0, 1 - Math.abs(depth - 0.15) / 0.7) : 0;
  const kout = Math.max(0, 1 - Math.abs(depth - OUT_SILL_DEPTH) / 0.5);
  return Math.max(en.sill * Math.sin((kin * Math.PI) / 2), WINDOW_SILL_OUT * Math.sin((kout * Math.PI) / 2));
}

/** A living player within swinging reach of a zombie at the planks, if any. */
function playerAtOpening(sim: Simulation, e: SimEnemy, en: EntryDef, reach: number): SimPlayer | null {
  let best: SimPlayer | null = null, bd = reach;
  for (const p of sim.players.values()) {
    if (p.state !== PS_ALIVE || Math.abs(p.y - e.y) > 1.6 || entryDepth(en, p.x, p.z) > 0) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/**
 * One tick of a zombie inside an entry passage. Returns false when it has climbed out (normal AI from now on).
 * `prof` is its melee profile after injuries.
 */
export function updateBreach(sim: Simulation, e: SimEnemy, dt: number, speed: number, prof: { dmg: number; reach: number; wind: number }): boolean {
  const en = sim.map.entries[e.entry];
  if (!en) { e.entry = -1; e.state = ES_CHASE; e.stateT = 0; return false; }
  const def = ENEMY_DEFS[e.type];
  const agg = aggression(sim.round);
  const boards = boardsLeft(sim.barHp[en.id]);
  const front = e.slot < 2;
  const depth = entryDepth(en, e.x, e.z);
  const reach = def.reach * prof.reach + PLAYER_RADIUS + 0.25;
  e.yaw = Math.atan2(en.nx, en.nz);
  e.y = sim.map.floorH[en.cell] + (en.sill && e.state !== ES_CLIMB ? vaultLift(en, depth, false) : 0);

  if (e.state === ES_TEAR) {
    const wind = BARRICADE.swingWindup * agg.windup * prof.wind;
    if (e.stateT >= wind && e.anim >= 0) {
      e.anim = -1 - e.anim; // resolve once
      const victim = e.tearPlayer >= 0 ? sim.players.get(e.tearPlayer) : undefined;
      if (victim) {
        if (victim.state === PS_ALIVE && Math.hypot(victim.x - e.x, victim.z - e.z) <= reach + 0.15) {
          sim.events.push({ e: 'bswipe', id: en.id, z: e.id, p: victim.id });
          sim.damagePlayer(victim, def.damage * prof.dmg * lateDamageMult(sim.round), e.x, e.z);
        }
      } else if (sim.barHp[en.id] > 0) {
        const before = boardsLeft(sim.barHp[en.id]);
        // a Desmembrado rips planks off with its huge arms (still one swing at a time)
        const rip = e.type === EnemyType.Dismembered ? SPECIALS.dismembered.barricadeMult : 1;
        sim.barHp[en.id] = Math.max(0, sim.barHp[en.id] - barricadeHit(sim.round, e.type === EnemyType.Brute) * rip * Math.max(0.5, prof.dmg));
        const after = boardsLeft(sim.barHp[en.id]);
        sim.events.push({ e: 'bhit', id: en.id, z: e.id, b: after, torn: after < before });
      }
    }
    if (e.stateT >= wind + BARRICADE.swingRecover) {
      if (e.anim < 0) e.anim = -1 - e.anim;
      e.tearPlayer = -1;
      e.attackCd = BARRICADE.swingCooldown * agg.cooldown;
      e.state = ES_BREACH; e.stateT = 0;
    }
    return true;
  }

  // a survivor standing at the opening gets hit through the gaps once the planks are thin
  if (front && e.attackCd <= 0 && boards <= BARRICADE.windowBoards && depth < SLOT_DEPTH + 0.25) {
    const p = playerAtOpening(sim, e, en, reach);
    if (p) {
      e.tearPlayer = p.id;
      e.state = ES_TEAR; e.stateT = 0;
      sim.events.push({ e: 'attack', id: e.id });
      return true;
    }
  }

  if (e.state === ES_CLIMB) {
    if (boards > 0 && depth > 0.25) { e.state = ES_BREACH; e.stateT = 0; return true; }
    const [tx, tz] = entryPoint(en, EXIT_DEPTH - 0.2, 0);
    let dx = tx - e.x, dz = tz - e.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const step = Math.min(d, Math.max(1.4, Math.min(speed, 2.6)) * dt);
    const nx = e.x + dx * step, nz = e.z + dz * step;
    // a survivor in the way: swing at them instead of walking through them
    let blocked = false;
    for (const p of sim.players.values()) {
      if (p.state === 2 || Math.abs(p.y - e.y) > 1.5) continue;
      if (Math.hypot(p.x - nx, p.z - nz) < def.radius * 0.8 + PLAYER_RADIUS) blocked = true;
    }
    if (!blocked) { e.x = nx; e.z = nz; }
    else if (e.attackCd <= 0) {
      const p = playerAtOpening(sim, e, en, reach + 0.3);
      if (p) { e.tearPlayer = p.id; e.state = ES_TEAR; e.stateT = 0; sim.events.push({ e: 'attack', id: e.id }); return true; }
    }
    // over the window sill
    e.y = sim.map.floorH[en.cell] + vaultLift(en, entryDepth(en, e.x, e.z));
    if (entryDepth(en, e.x, e.z) <= EXIT_DEPTH) {
      // inside: back to the normal hunt
      e.entry = -1; e.slot = 99;
      e.state = ES_CHASE; e.stateT = 0;
      e.vx = dx * speed * 0.5; e.vz = dz * speed * 0.5;
      e.lastProgress = sim.time; e.bestDist = Infinity;
      return false;
    }
    return true;
  }

  // ES_BREACH: walk to the place in line, then tear at the planks or climb through the empty opening
  const [sd, sl] = slotPos(e);
  const [tx, tz] = entryPoint(en, sd, sl);
  const dx = tx - e.x, dz = tz - e.z;
  const d = Math.hypot(dx, dz);
  const walk = Math.max(0.9, Math.min(speed, 2.4));
  if (d > 1e-3) {
    const step = Math.min(d, walk * dt);
    e.x += (dx / d) * step; e.z += (dz / d) * step;
  }
  if (!front || d > 0.12) return true;
  if (boards === 0) { e.state = ES_CLIMB; e.stateT = 0; return true; }
  if (e.attackCd <= 0) {
    e.tearPlayer = -1;
    e.state = ES_TEAR; e.stateT = 0;
  }
  return true;
}
