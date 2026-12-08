import { isSpecial, onSpecialDeath, releaseHold } from './specials';
import { CELL, POINTS, killPoints } from '../constants';
import { ENEMY_DEFS, EnemyType, roundHealth } from '../enemies';
import {
  Build, PARTS, PART_CORE, bodyBuild, PART_COUNT, POSE_CEIL, POSE_PRONE, POSE_QUAD, POSE_STAND, POSE_WALL, Part, SEVER_MASK, bit, legsLost, localCapsules, partResist, rayCapsule, raySphere, severable,
} from '../body';
import { EF_PHASE2, EF_PHASE3, ES_FALL, ES_ROAR, ES_SPAWN, ES_VENT, FALL_CRAWL, FALL_GETUP, PROJ_KINDS, PS_ALIVE, PS_DOWNED, type ClientMsg } from '../protocol';
import { GRENADE_DAMAGE, GRENADE_FUSE, GRENADE_RADIUS, MELEE_COOLDOWN, MELEE_DAMAGE, MELEE_RANGE, TIER_MULT, WEAPONS, fireInterval, rampMult } from '../weapons';
import { HIT_FLOOR, HIT_NONE, HIT_SECRET, type RayHit } from '../world';
import type { Simulation } from './Simulation';
import type { SimEnemy, SimPlayer } from './types';

export const R_BODY = 0, R_HEAD = 1, R_LEGS = 2, R_CORE = 4;

const tmpHit: RayHit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: HIT_NONE, id: -1 };

export interface EnemyRayHit { t: number; e: SimEnemy; region: number; part: number }

/** Coarse region (hitmarkers, points, stats) of a body part. */
export function partRegion(part: number): number {
  if (part === Part.Head) return R_HEAD;
  if (part === PART_CORE) return R_CORE;
  if (part >= Part.ThighL) return R_LEGS;
  return R_BODY;
}

/** Pose the authoritative hitboxes are laid out in. */
export function enemyPose(e: SimEnemy): { pose: number; armsUp: boolean; build: Build } {
  const build = bodyBuild(e.type, e.anim);
  if (e.type === EnemyType.Arachnid && e.state !== ES_FALL) return { pose: e.surf === 2 ? POSE_CEIL : e.surf === 1 ? POSE_WALL : POSE_QUAD, armsUp: false, build };
  if (e.type === EnemyType.Parasite) return { pose: POSE_QUAD, armsUp: false, build };
  if (e.type === EnemyType.Dismembered) return { pose: POSE_PRONE, armsUp: false, build };
  if (e.type === EnemyType.Crawler && e.state !== ES_FALL) return { pose: POSE_QUAD, armsUp: false, build };
  if (e.crawling || e.state === ES_FALL) return { pose: POSE_PRONE, armsUp: false, build };
  return { pose: POSE_STAND, armsUp: e.type === EnemyType.Common && !e.runner, build };
}

const BOSS_CORES = [[0.5, 2.05], [-0.52, 2.35]];

/** World-space capsule of a part (for tests / debug): [ax, ay, az, bx, by, bz, r] or null when severed. */
export function partCapsule(e: SimEnemy, part: number): number[] | null {
  if (e.severed & bit(part)) return null;
  const { pose, armsUp, build } = enemyPose(e);
  const c = localCapsules(e.type, pose, armsUp, build);
  const cs = Math.cos(e.yaw), sn = Math.sin(e.yaw);
  const k = part * 7;
  const w = (x: number, y: number, z: number) => [e.x + x * cs + z * sn, e.y + y, e.z - x * sn + z * cs];
  return [...w(c[k], c[k + 1], c[k + 2]), ...w(c[k + 3], c[k + 4], c[k + 5]), c[k + 6]];
}

/** Rays against every body-part capsule (and the boss cores). Severed parts no longer block shots. */
export function rayEnemies(sim: Simulation, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): EnemyRayHit[] {
  const out: EnemyRayHit[] = [];
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const lx0 = e.x - ox, lz0 = e.z - oz;
    const along = lx0 * dx + lz0 * dz;
    if (along < -4 || along > maxT + 4) continue;
    // ray in the creature's local frame (+Z forward)
    const cs = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    const wx = ox - e.x, wz = oz - e.z;
    const rox = wx * cs - wz * sn, roz = wx * sn + wz * cs, roy = oy - e.y;
    const rdx = dx * cs - dz * sn, rdz = dx * sn + dz * cs;
    const { pose, armsUp, build } = enemyPose(e);
    const c = localCapsules(e.type, pose, armsUp, build);
    const B = PART_COUNT * 7;
    if (raySphere(rox, roy, roz, rdx, dy, rdz, c[B], c[B + 1], c[B + 2], c[B + 3]) < 0) continue;
    let best = Infinity, part = -1;
    if (e.type === EnemyType.Boss) {
      for (const [f, y] of BOSS_CORES) {
        const t = raySphere(rox, roy, roz, rdx, dy, rdz, 0, y, f, 0.42);
        if (t >= 0 && t < best) { best = t; part = PART_CORE; }
      }
    }
    for (let p = 0; p < PART_COUNT; p++) {
      if (e.severed & (1 << p)) continue;
      const k = p * 7;
      const t = rayCapsule(rox, roy, roz, rdx, dy, rdz, c[k], c[k + 1], c[k + 2], c[k + 3], c[k + 4], c[k + 5], c[k + 6]);
      // the head wins close calls (it sits in front of the neck / shoulders)
      if (t >= 0 && (t < best - (p === Part.Head ? -0.04 : 0))) { best = t; part = p; }
    }
    if (part >= 0 && best <= maxT) out.push({ t: best, e, region: partRegion(part), part });
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

export function playerDamageMult(p: SimPlayer | null): number {
  if (!p) return 1;
  return (1 + 0.25 * (p.upgrades.dmg ?? 0)) * (p.perks.has('overkill') ? 1.35 : 1);
}

export function partMult(e: SimEnemy, part: number, headMult: number): number {
  if (e.type === EnemyType.Boss) return part === PART_CORE ? 3 : part === Part.Head ? 1.5 : 0.6;
  if (part === Part.Head) return Math.min(headMult, ENEMY_DEFS[e.type].headMultCap);
  if (part < 0 || part >= PART_COUNT) return 1;
  const m = PARTS[part].mult;
  return e.type === EnemyType.Brute ? Math.min(1, m) * 0.8 : m;
}

/** Knocks the creature down; it gets back up (or keeps crawling) after `dur`. */
export function knockDown(sim: Simulation, e: SimEnemy, dur: number) {
  if (e.type === EnemyType.Boss || e.type === EnemyType.Brute || e.type === EnemyType.Dismembered || e.type === EnemyType.Parasite) return;
  if (e.state === ES_SPAWN || e.state === ES_VENT || e.entry >= 0) return;
  // knocked off a wall or the ceiling: it drops to the floor and lands (the fall handles the height)
  if (e.surf) e.surf = 0;
  if (isSpecial(e.type)) { releaseHold(sim, e); e.recover = 0; }
  e.state = ES_FALL;
  e.stateT = 0;
  e.fallDur = dur;
  e.stagger = 0;
  if (e.anim < 0) e.anim = -1 - e.anim;
  void sim;
}

/** Removes a limb (and everything attached below it). The creature keeps living. */
export function severPart(sim: Simulation, e: SimEnemy, part: number, dx: number, dy: number, dz: number, explosive = false) {
  if (!severable(e.type, part) || (e.severed & bit(part))) return false;
  const legsBefore = legsLost(e.severed);
  e.severed |= SEVER_MASK[part];
  for (let p = 0; p < PART_COUNT; p++) if (SEVER_MASK[part] & bit(p)) e.partHp[p] = Math.min(e.partHp[p], 0);
  sim.events.push({ e: 'sever', id: e.id, pt: part, dx: +dx.toFixed(2), dy: +dy.toFixed(2), dz: +dz.toFixed(2), ex: explosive });
  const legs = legsLost(e.severed);
  if (legs > legsBefore) {
    if (legs >= 2) {
      e.crawling = true;
      if (e.type !== EnemyType.Crawler) knockDown(sim, e, FALL_CRAWL);
    } else if (e.type !== EnemyType.Crawler) knockDown(sim, e, FALL_GETUP);
  }
  return true;
}

/**
 * Applies damage to one body part: part health, wound level, dismemberment, decapitation and critical torso hits.
 * Returns true when the hit is fatal regardless of the creature's remaining health (head destroyed / decapitated).
 */
export function woundPart(sim: Simulation, e: SimEnemy, part: number, raw: number, kind: string,
  hx: number, hy: number, hz: number, dx: number, dy: number, dz: number): boolean {
  if (part < 0 || part >= PART_COUNT || e.dead || e.invuln > 0) return false;
  if (e.severed & bit(part)) return false;
  const pd = raw * (1 - partResist(e.type, part));
  const max = PARTS[part].hp * e.maxHp;
  e.partHp[part] -= pd;
  e.partHits[part]++;
  const lost = 1 - Math.max(0, e.partHp[part]) / max;
  const hits = e.partHits[part];
  const lv = Math.max(e.wound[part], lost >= 0.7 || hits >= 4 ? 3 : lost >= 0.34 || hits >= 2 ? 2 : 1);
  e.wound[part] = lv;
  if (kind === 'bullet' || kind === 'melee') {
    sim.events.push({
      e: 'wound', id: e.id, pt: part, x: +hx.toFixed(2), y: +hy.toFixed(2), z: +hz.toFixed(2),
      dx: +dx.toFixed(2), dy: +dy.toFixed(2), dz: +dz.toFixed(2), lv, big: raw > 160 || raw > e.maxHp * 0.45, k: kind === 'melee' ? 1 : 0,
    });
  }
  if (e.partHp[part] > 0 || e.type === EnemyType.Boss) return false;
  if (part === Part.Head) { e.headGone = 1; return true; }
  if (part === Part.Neck) { e.headGone = 2; return true; }
  if (severable(e.type, part)) { severPart(sim, e, part, dx, dy, dz, kind === 'explosive'); return false; }
  if ((part === Part.Chest || part === Part.Abdomen) && !(e.critMask & bit(part))) {
    e.critMask |= bit(part);
    if (!e.crawling) knockDown(sim, e, FALL_GETUP);
  }
  return false;
}

const BLAST_PARTS = [Part.UpperArmL, Part.UpperArmR, Part.ForeArmL, Part.ForeArmR, Part.ThighL, Part.ThighR, Part.ShinL, Part.ShinR, Part.FootL, Part.FootR, Part.HandL, Part.HandR];

/** Blast damage tears at the limbs (low parts take more), which is how explosions leave crawlers behind. */
function blastWounds(sim: Simulation, e: SimEnemy, dmg: number, dx: number, dz: number) {
  if (e.type === EnemyType.Boss) return;
  for (const p of BLAST_PARTS) {
    if (e.severed & bit(p)) continue;
    const low = p >= Part.ThighL ? 1.15 : 0.8;
    woundPart(sim, e, p, dmg * low * sim.rng.range(0.1, 0.75), 'explosive', e.x, e.y, e.z, dx, 0.6, dz);
  }
  woundPart(sim, e, Part.Chest, dmg * 0.3, 'explosive', e.x, e.y, e.z, dx, 0.6, dz);
}

export function damageEnemy(sim: Simulation, e: SimEnemy, dmg: number, p: SimPlayer | null, region: number, kind: string,
  ix: number, iy: number, iz: number, hx: number, hy: number, hz: number, award = true, part = -1, fatal = false): boolean {
  if (e.dead) return false;
  if (e.invuln > 0) {
    sim.events.push({ e: 'hit', id: e.id, p: p ? p.id : -1, dmg: 0, r: region, x: hx, y: hy, z: hz, crit: false, pt: part });
    return false;
  }
  let d = dmg;
  let crit = false;
  if (p && (kind === 'bullet' || kind === 'melee') && sim.rng.chance(0.1 * (p.upgrades.crit ?? 0))) { d *= 2; crit = true; }
  if (sim.buffs.insta > 0 && e.type !== EnemyType.Boss && e.type !== EnemyType.Brute) d = Math.max(d, e.hp + 1);
  const before = e.hp;
  if (fatal) d = Math.max(d, e.hp + 1);
  e.hp -= d;
  if (p) p.stats.damage += Math.round(Math.min(before, d));
  if (part >= 0) e.lastPart = part;
  sim.events.push({ e: 'hit', id: e.id, p: p ? p.id : -1, dmg: Math.round(d), r: region, x: +hx.toFixed(2), y: +hy.toFixed(2), z: +hz.toFixed(2), crit, pt: part });
  if (e.hp <= 0) {
    // a heavy round to the head bursts it
    if (region === R_HEAD && !e.headGone && e.type !== EnemyType.Boss && d >= e.maxHp * 0.5) e.headGone = 1;
    sim.killEnemyBy(e, p, region, ix, iy, iz, kind);
    return true;
  }
  if (p && award) sim.give(p, POINTS.hit, false);
  // reactions
  const def = ENEMY_DEFS[e.type];
  if (e.state !== ES_FALL && def.knockbackResist < 0.5) {
    // region-specific reactions: head snaps, leg hits make it stumble, heavy hits stagger
    if (d > e.maxHp * 0.22 && sim.rng.chance(0.6)) e.stagger = 0.3;
    else if (region === R_LEGS && d > e.maxHp * 0.12 && sim.rng.chance(0.4)) e.stagger = 0.35;
    else if (region === R_HEAD && d > e.maxHp * 0.15 && sim.rng.chance(0.5)) e.stagger = 0.22;
  }
  if (e.type === EnemyType.Boss) {
    const f = e.hp / e.maxHp;
    const phase = f < 0.33 ? 3 : f < 0.66 ? 2 : 1;
    if (phase > e.phase) {
      e.phase = phase;
      e.flags |= phase === 2 ? EF_PHASE2 : EF_PHASE3;
      e.invuln = 1.6;
      e.state = ES_ROAR;
      e.stateT = 0;
      sim.events.push({ e: 'boss', phase, id: e.id });
      sim.events.push({ e: 'roar', id: e.id });
    }
  }
  return false;
}

export function killEnemy(sim: Simulation, e: SimEnemy, p: SimPlayer | null, region: number, ix: number, iy: number, iz: number, kind: string) {
  if (e.dead) return;
  e.dead = true;
  e.hp = 0;
  const i = sim.enemies.indexOf(e);
  if (i >= 0) sim.enemies.splice(i, 1);
  const def = ENEMY_DEFS[e.type];
  let pts = 0;
  if (p) {
    const how = kind === 'melee' ? 'melee' : region === R_HEAD ? 'head' : 'body';
    pts = sim.give(p, killPoints(how, sim.round, e.type === EnemyType.Common ? 1 : def.pointsMult), true);
    p.stats.kills++;
    if (region === R_HEAD) p.stats.headshots++;
    if (p.upgrades.vamp && p.state === PS_ALIVE) p.hp = Math.min(p.maxHp, p.hp + 6 * p.upgrades.vamp);
  }
  const explosive = kind === 'explosive' || kind === 'nuke';
  // what the corpse loses at death (limbs already shot off stay off)
  let cut = 0;
  if (e.headGone === 1) cut |= bit(Part.Head);
  else if (e.headGone === 2) cut |= bit(Part.Neck);
  else if (region === R_HEAD && e.type !== EnemyType.Boss) cut |= sim.rng.chance(0.55) ? bit(Part.Head) : sim.rng.chance(0.4) ? bit(Part.Neck) : 0;
  if (explosive && e.type !== EnemyType.Boss) {
    for (const q of [Part.UpperArmL, Part.UpperArmR, Part.ThighL, Part.ThighR]) {
      if (severable(e.type, q) && sim.rng.chance(q >= Part.ThighL ? 0.4 : 0.5)) cut |= bit(q);
    }
    if (sim.rng.chance(0.25)) cut |= bit(Part.Neck);
  }
  if (isSpecial(e.type)) onSpecialDeath(sim, e);
  sim.events.push({ e: 'kill', id: e.id, p: p ? p.id : -1, r: region, ix: +ix.toFixed(2), iy: +iy.toFixed(2), iz: +iz.toFixed(2), t: e.type, ex: explosive, pts, pt: e.lastPart ?? -1, cut });
  if (e.type === EnemyType.Boss) {
    sim.bossAlive = false;
    for (const q of sim.players.values()) {
      sim.give(q, POINTS.bossKill);
      q.pendingPicks++;
      sim.offerChoices(q);
    }
    sim.dropPowerup(e.x, e.y, e.z, 0);
    sim.events.push({ e: 'msg', text: 'O COLOSSO CAIU — Recompensa especial concedida' });
    return;
  }
  if (p && p.upgrades.blast && kind !== 'blast' && sim.rng.chance(Math.min(0.8, 0.2 * p.upgrades.blast))) {
    explode(sim, e.x, e.y + 0.9, e.z, 3.5, roundHealth(sim.round) * 0.7 + 100, p, 'blast', false);
  }
  const chance = e.type === EnemyType.Brute ? 1 : 0.022;
  if (kind !== 'nuke' && sim.powerupsThisRound < 4 && sim.rng.chance(chance)) {
    sim.powerupsThisRound++;
    sim.dropPowerup(e.x, e.y, e.z);
  }
}

function perturb(sim: Simulation, dx: number, dy: number, dz: number, spread: number): [number, number, number] {
  if (spread <= 0) return [dx, dy, dz];
  // random point in cone (uniform-ish in disc)
  const a = sim.rng.next() * Math.PI * 2;
  const r = Math.sqrt(sim.rng.next()) * spread;
  // build basis
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(dy) > 0.95) { ux = 1; uy = 0; }
  // right = d x up
  let rx = dy * uz - dz * uy, ry = dz * ux - dx * uz, rz = dx * uy - dy * ux;
  const rl = Math.hypot(rx, ry, rz); rx /= rl; ry /= rl; rz /= rl;
  // up2 = right x d
  const vx = ry * dz - rz * dy, vy = rz * dx - rx * dz, vz = rx * dy - ry * dx;
  const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
  const ox = dx + rx * ca + vx * sa, oy = dy + ry * ca + vy * sa, oz = dz + rz * ca + vz * sa;
  const l = Math.hypot(ox, oy, oz);
  return [ox / l, oy / l, oz / l];
}

export function doFire(sim: Simulation, p: SimPlayer, m: Extract<ClientMsg, { t: 'fire' }>) {
  if (p.state !== PS_ALIVE && p.state !== PS_DOWNED) return;
  if (m.slot !== p.slot) return;
  const w = p.weapons[p.slot];
  if (!w) return;
  const def = WEAPONS[w.id];
  if (!def || ![m.ox, m.oy, m.oz, m.dx, m.dy, m.dz].every(Number.isFinite)) return;
  if (p.state === PS_DOWNED && def.category !== 'pistol') return;
  const eye = sim.eyeHeight(p);
  if (Math.hypot(m.ox - p.x, m.oy - (p.y + eye), m.oz - p.z) > 1.6) return;
  const dl = Math.hypot(m.dx, m.dy, m.dz);
  if (dl < 0.5) return;
  const dx = m.dx / dl, dy = m.dy / dl, dz = m.dz / dl;
  if (p.reloadUntil > 0) {
    if (def.shellReload) sim.cancelReload(p); else return;
  }
  if (w.mag <= 0) return;
  // rate limiting with jitter tolerance
  const interval = fireInterval(def, w.tier) / (1 + 0.1 * (p.upgrades.firerate ?? 0)) * (def.burst ? 1 : 0.9);
  p.fireClock = Math.max(p.fireClock, sim.time - 0.3);
  if (p.fireClock > sim.time + 0.12) return;
  p.fireClock += interval;
  w.mag--;
  p.stats.shots++;
  // progressive recoil: a long automatic burst widens the cone shot after shot
  if (def.ramp) {
    p.spray = sim.time - p.lastShot > def.ramp.reset + interval ? 0 : p.spray + 1;
    p.lastShot = sim.time;
  }
  const tm = TIER_MULT[w.tier];
  const dmgMult = tm.damage * playerDamageMult(p);
  let spread = p.ads ? def.adsSpread : def.spread;
  if (p.sprint) spread *= 1.6;
  if (p.crouch) spread *= 0.8;
  if (p.perks.has('steady')) spread *= 0.45;
  if (p.state === PS_DOWNED) spread *= 1.3;
  if (def.ramp) spread *= rampMult(def, p.spray);
  if (def.pellets > 1) spread = Math.max(spread, def.adsSpread);

  if (def.projectile) {
    const pr = def.projectile;
    const kind = PROJ_KINDS.indexOf(pr.kind);
    sim.projectiles.push({
      // straight-flying bolts start exactly on the aim ray; lobbed grenades from the launcher's bore below it
      id: sim.nextId++, kind, owner: p.id, x: m.ox + dx * 0.6, y: m.oy + dy * 0.6 - (pr.gravity > 0 ? 0.1 : 0), z: m.oz + dz * 0.6,
      vx: dx * pr.speed, vy: dy * pr.speed, vz: dz * pr.speed, fuse: pr.fuse ?? 6, damage: def.damage * dmgMult,
      splash: pr.splash * dmgMult, radius: pr.radius * (1 + 0.12 * w.tier), gravity: pr.gravity, age: 0, weapon: w.id,
    });
    sim.events.push({ e: 'shot', p: p.id, w: w.id, tier: w.tier, o: [m.ox, m.oy, m.oz], ends: [] });
    return;
  }

  const ends: number[] = [];
  // per-enemy aggregate (one damage / points / hitmarker per shot), while every pellet wounds its own body part
  const hitEnemies = new Map<SimEnemy, { dmg: number; region: number; part: number; x: number; y: number; z: number; fatal: boolean }>();
  let anyHit = false;
  for (let k = 0; k < def.pellets; k++) {
    const [px, py, pz] = perturb(sim, dx, dy, dz, spread);
    const wh = sim.world.raycast(m.ox, m.oy, m.oz, px, py, pz, def.maxRange, tmpHit);
    const wallT = wh.t;
    const hits = rayEnemies(sim, m.ox, m.oy, m.oz, px, py, pz, wallT);
    let pierce = def.pierce + tm.pierce;
    let falloffMult = 1;
    let endT = wallT, endKind = wh.kind === HIT_NONE ? 2 : 0;
    for (const h of hits) {
      const dist = h.t;
      const rangeMult = dist <= def.range ? 1 : Math.max(0.55, 1 - ((dist - def.range) / Math.max(1, def.maxRange - def.range)) * 0.45);
      const raw = def.damage * dmgMult * rangeMult * falloffMult;
      const dmg = raw * partMult(h.e, h.part, def.headMult);
      const hx = m.ox + px * h.t, hy = m.oy + py * h.t, hz = m.oz + pz * h.t;
      const fatal = woundPart(sim, h.e, h.part, raw, 'bullet', hx, hy, hz, px, py, pz);
      const agg = hitEnemies.get(h.e);
      if (agg) {
        agg.dmg += dmg; agg.fatal ||= fatal;
        if (h.region === R_HEAD) { agg.region = R_HEAD; agg.part = h.part; }
      } else hitEnemies.set(h.e, { dmg, region: h.region, part: h.part, x: hx, y: hy, z: hz, fatal });
      anyHit = true;
      if (pierce-- <= 0) { endT = h.t; endKind = 1; break; }
      falloffMult *= 0.75;
    }
    ends.push(+(m.ox + px * endT).toFixed(2), +(m.oy + py * endT).toFixed(2), +(m.oz + pz * endT).toFixed(2), endKind);
    if (endKind === 0) {
      if (k < 3) sim.events.push({ e: 'impact', x: +wh.x.toFixed(2), y: +wh.y.toFixed(2), z: +wh.z.toFixed(2), nx: wh.nx, ny: wh.ny, nz: wh.nz, k: wh.kind });
      if (wh.kind === HIT_SECRET && wh.id >= 0) damageSecret(sim, wh.id, def.damage * dmgMult, p);
    }
  }
  if (anyHit) p.stats.hits++;
  sim.events.push({ e: 'shot', p: p.id, w: w.id, tier: w.tier, o: [+m.ox.toFixed(2), +m.oy.toFixed(2), +m.oz.toFixed(2)], ends });

  for (const [e, h] of hitEnemies) {
    const killed = damageEnemy(sim, e, h.dmg, p, h.region, 'bullet', dx, dy, dz, h.x, h.y, h.z, true, h.part, h.fatal);
    if (def.chain) {
      chainArc(sim, p, e, h.x, h.y, h.z, def.chain.targets + w.tier, def.chain.radius, h.dmg * def.chain.falloff, def.chain.falloff, [m.ox, m.oy - 0.15, m.oz]);
    } else if (!killed && p.upgrades.static && sim.rng.chance(0.12 * p.upgrades.static)) {
      chainArc(sim, p, e, h.x, h.y, h.z, 2, 6, Math.max(120, h.dmg * 0.3), 1, null);
    } else if (killed && w.tier === 3 && sim.rng.chance(0.15)) {
      chainArc(sim, p, e, h.x, h.y, h.z, 2, 6, Math.max(150, h.dmg * 0.4), 1, null);
    }
  }
}

function chainArc(sim: Simulation, p: SimPlayer, first: SimEnemy, x: number, y: number, z: number, count: number, radius: number, dmg: number, falloff: number, origin: number[] | null) {
  const pts: number[] = origin ? [...origin.map((v) => +v.toFixed(2)), +x.toFixed(2), +y.toFixed(2), +z.toFixed(2)] : [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)];
  const hit = new Set<SimEnemy>([first]);
  let cx = x, cy = y, cz = z;
  let d = dmg;
  for (let k = 0; k < count; k++) {
    let best: SimEnemy | null = null, bd = radius;
    for (const e of sim.enemies) {
      if (hit.has(e) || e.dead) continue;
      const dd = Math.hypot(e.x - cx, e.y + 1 - cy, e.z - cz);
      if (dd < bd && sim.world.lineOfSight(cx, cy, cz, e.x, e.y + 1, e.z)) { bd = dd; best = e; }
    }
    if (!best) break;
    hit.add(best);
    const ny = best.y + Math.min(1.2, ENEMY_DEFS[best.type].height * 0.6);
    pts.push(+best.x.toFixed(2), +ny.toFixed(2), +best.z.toFixed(2));
    damageEnemy(sim, best, d, p, R_BODY, 'electric', best.x - cx, 0, best.z - cz, best.x, ny, best.z, true, Part.Chest);
    cx = best.x; cy = ny; cz = best.z;
    d *= falloff;
  }
  if (pts.length > 3) sim.events.push({ e: 'arc', pts });
}

export function damageSecret(sim: Simulation, id: number, dmg: number, p: SimPlayer | null) {
  if (sim.world.secretOpen[id]) return;
  sim.secretHp[id] -= dmg;
  if (sim.secretHp[id] <= 0) {
    sim.world.breakSecret(id);
    const s = sim.map.secrets[id];
    sim.zoneOpen.add(sim.map.zoneOfRoom[s.secretRoom]);
    sim.events.push({ e: 'secret', id, p: p ? p.id : -1 });
    sim.events.push({ e: 'msg', text: 'Uma passagem secreta foi revelada!' });
  }
}

export function doMelee(sim: Simulation, p: SimPlayer, dx: number, dz: number) {
  if (p.state !== PS_ALIVE || sim.time < p.nextMelee || !Number.isFinite(dx) || !Number.isFinite(dz)) return;
  p.nextMelee = sim.time + MELEE_COOLDOWN;
  sim.cancelReload(p);
  const l = Math.hypot(dx, dz) || 1;
  const fx = dx / l, fz = dz / l;
  let best: SimEnemy | null = null, bd = Infinity;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const def = ENEMY_DEFS[e.type];
    const ex = e.x - p.x, ez = e.z - p.z;
    const d = Math.hypot(ex, ez);
    if (d > MELEE_RANGE + def.radius) continue;
    if (Math.abs(e.y - p.y) > 1.6) continue;
    if ((ex * fx + ez * fz) / (d || 1) < 0.4 && d > def.radius + 0.3) continue;
    if (d < bd) { bd = d; best = e; }
  }
  sim.events.push({ e: 'melee', p: p.id, hit: !!best });
  if (best) {
    const raw = MELEE_DAMAGE * playerDamageMult(p);
    // the blade lands where the creature's torso / head is in front of the player
    const part = best.crawling || best.state === ES_FALL ? Part.Head : sim.rng.chance(0.5) ? Part.Chest : sim.rng.chance(0.5) ? Part.Abdomen : (sim.rng.chance(0.5) ? Part.UpperArmL : Part.UpperArmR);
    const cap = partCapsule(best, part) ?? partCapsule(best, Part.Chest);
    const hx = cap ? (cap[0] + cap[3]) / 2 : best.x, hy = cap ? (cap[1] + cap[4]) / 2 : best.y + 1, hz = cap ? (cap[2] + cap[5]) / 2 : best.z;
    const fatal = woundPart(sim, best, part, raw, 'melee', hx, hy, hz, fx, 0.1, fz);
    damageEnemy(sim, best, raw * (part === Part.Head ? 1.5 : 1), p, partRegion(part), 'melee', fx, 0.2, fz, hx, hy, hz, true, part, fatal);
    return;
  }
  // secret walls can be smashed
  for (const s of sim.map.secrets) {
    if (sim.world.secretOpen[s.id]) continue;
    if (Math.hypot(s.x - p.x, s.z - p.z) < CELL * 0.5 + MELEE_RANGE) damageSecret(sim, s.id, 150, p);
  }
}

export function doGrenade(sim: Simulation, p: SimPlayer, m: Extract<ClientMsg, { t: 'grenade' }>) {
  if (p.state !== PS_ALIVE || p.grenades <= 0 || sim.time < p.nextGrenade) return;
  if (![m.ox, m.oy, m.oz, m.dx, m.dy, m.dz].every(Number.isFinite)) return;
  if (Math.hypot(m.ox - p.x, m.oy - (p.y + sim.eyeHeight(p)), m.oz - p.z) > 1.6) return;
  const l = Math.hypot(m.dx, m.dy, m.dz) || 1;
  p.grenades--;
  p.nextGrenade = sim.time + 0.9;
  const sp = 17;
  sim.projectiles.push({
    id: sim.nextId++, kind: PROJ_KINDS.indexOf('frag'), owner: p.id, x: m.ox + (m.dx / l) * 0.5, y: m.oy, z: m.oz + (m.dz / l) * 0.5,
    vx: (m.dx / l) * sp, vy: (m.dy / l) * sp + 3, vz: (m.dz / l) * sp, fuse: GRENADE_FUSE, damage: 0,
    splash: GRENADE_DAMAGE + 45 * sim.round, radius: GRENADE_RADIUS, gravity: 20, age: 0, weapon: 'frag',
  });
  sim.events.push({ e: 'throw', p: p.id });
}

export function explode(sim: Simulation, x: number, y: number, z: number, radius: number, dmg: number, owner: SimPlayer | null, kind: string, selfDamage: boolean) {
  sim.events.push({ e: 'explode', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: radius, k: kind });
  if (kind === 'rock' || kind === 'boss') {
    for (const p of sim.players.values()) {
      const d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z);
      if (d < radius && sim.world.lineOfSight(x, y + 0.2, z, p.x, p.y + 1, p.z)) sim.damagePlayer(p, dmg * (1 - (d / radius) * 0.5), x, z);
    }
  } else {
    for (const e of [...sim.enemies]) {
      const def = ENEMY_DEFS[e.type];
      const ey = e.y + Math.min(1, def.height * 0.5);
      const d = Math.hypot(e.x - x, ey - y, e.z - z) - def.radius;
      if (d > radius) continue;
      if (!sim.world.lineOfSight(x, y + 0.15, z, e.x, ey, e.z)) continue;
      const f = 1 - Math.max(0, d / radius) * 0.6;
      const mult = e.type === EnemyType.Boss ? 0.6 : 1;
      const ex = e.x - x, ez = e.z - z, el = Math.hypot(ex, ez) || 1;
      blastWounds(sim, e, dmg * f * mult, ex / el, ez / el);
      damageEnemy(sim, e, dmg * f * mult, owner, R_BODY, kind === 'blast' ? 'blast' : 'explosive', e.x - x, 0.6, e.z - z, e.x, ey, e.z, true);
    }
    if (selfDamage && owner && owner.state === PS_ALIVE) {
      const d = Math.hypot(owner.x - x, owner.y + 0.9 - y, owner.z - z);
      if (d < radius * 0.8) sim.damagePlayer(owner, Math.min(35, 50 * (1 - d / radius)), x, z);
    }
  }
  // break props and secret walls
  for (const pr of sim.map.props) {
    if (!pr.breakable || !sim.world.propAlive[pr.id]) continue;
    if (Math.hypot(pr.x - x, pr.z - z) < radius * 0.8) destroyProp(sim, pr.id);
  }
  for (const s of sim.map.secrets) {
    if (!sim.world.secretOpen[s.id] && Math.hypot(s.x - x, s.z - z) < radius + 1) damageSecret(sim, s.id, dmg, owner);
  }
}

export function destroyProp(sim: Simulation, id: number) {
  if (!sim.world.propAlive[id]) return;
  sim.world.destroyProp(id);
  const pr = sim.map.props[id];
  if (!sim.world.propsByCell[pr.cell].length && sim.map.navBlock[pr.cell]) {
    sim.map.navBlock[pr.cell] = 0;
    sim.world.version++;
  }
  sim.destroyed.push(id);
  sim.events.push({ e: 'destroy', id });
}

export function updateProjectiles(sim: Simulation, dt: number) {
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const q = sim.projectiles[i];
    q.age += dt;
    const kind = PROJ_KINDS[q.kind];
    const owner = sim.players.get(q.owner) ?? null;
    let done = false;
    const steps = Math.max(1, Math.ceil((Math.hypot(q.vx, q.vy, q.vz) * dt) / 0.35));
    const h = dt / steps;
    for (let s = 0; s < steps && !done; s++) {
      q.vy -= q.gravity * h;
      const vl = Math.hypot(q.vx, q.vy, q.vz);
      if (vl < 1e-4) break;
      const dist = vl * h;
      const dx = q.vx / vl, dy = q.vy / vl, dz = q.vz / vl;
      const wh = sim.world.raycast(q.x, q.y, q.z, dx, dy, dz, dist + 0.05, tmpHit);
      // direct hits
      if (kind === 'rock') {
        for (const p of sim.players.values()) {
          if (p.state === PS_ALIVE && Math.hypot(p.x - q.x, p.y + 1 - q.y, p.z - q.z) < 1.0) {
            explode(sim, q.x, q.y, q.z, q.radius, q.splash, null, 'rock', false);
            done = true; break;
          }
        }
      } else if (kind !== 'frag') {
        const eh = rayEnemies(sim, q.x, q.y, q.z, dx, dy, dz, Math.min(dist + 0.2, wh.t));
        if (eh.length) {
          const hit = eh[0];
          const hx = q.x + dx * hit.t, hy = q.y + dy * hit.t, hz = q.z + dz * hit.t;
          const fatal = woundPart(sim, hit.e, hit.part, q.damage, 'bullet', hx, hy, hz, dx, dy, dz);
          damageEnemy(sim, hit.e, q.damage * (hit.region === R_HEAD ? 1.5 : 1), owner, hit.region, 'bullet', dx, dy, dz, hx, hy, hz, true, hit.part, fatal);
          explode(sim, hx, hy, hz, q.radius, q.splash, owner, 'explosive', kind === 'grenade' || kind === 'rocket');
          done = true;
          break;
        }
      }
      if (done) break;
      if (wh.kind !== HIT_NONE) {
        if (kind === 'frag') {
          // bounce
          q.x = wh.x + wh.nx * 0.06; q.y = wh.y + wh.ny * 0.06; q.z = wh.z + wh.nz * 0.06;
          const vn = q.vx * wh.nx + q.vy * wh.ny + q.vz * wh.nz;
          q.vx -= 1.4 * vn * wh.nx; q.vy -= 1.4 * vn * wh.ny; q.vz -= 1.4 * vn * wh.nz;
          q.vx *= 0.6; q.vz *= 0.6; q.vy *= 0.5;
          if (wh.kind === HIT_FLOOR && Math.abs(q.vy) < 1.2) { q.vy = 0; q.gravity = 0; q.vx *= 0.7; q.vz *= 0.7; }
        } else {
          const ex = wh.x + wh.nx * 0.15, ey = wh.y + wh.ny * 0.15, ez = wh.z + wh.nz * 0.15;
          explode(sim, ex, ey, ez, q.radius, q.splash, owner, kind === 'rock' ? 'rock' : 'explosive', kind === 'grenade' || kind === 'rocket');
          done = true;
        }
      } else {
        q.x += dx * dist; q.y += dy * dist; q.z += dz * dist;
      }
    }
    if (kind === 'frag' && !done) {
      if (q.gravity === 0) {
        q.vx *= Math.pow(0.05, dt); q.vz *= Math.pow(0.05, dt);
        q.y = Math.max(q.y, sim.world.floorAt(q.x, q.z) + 0.06);
      }
      q.fuse -= dt;
      if (q.fuse <= 0) { explode(sim, q.x, q.y + 0.2, q.z, q.radius, q.splash, owner, 'explosive', true); done = true; }
    }
    if (done || q.age > 8) sim.projectiles.splice(i, 1);
  }
}

// downed players can still be targeted by nothing; utility for AI
export function isTargetable(p: SimPlayer) {
  return p.state === PS_ALIVE;
}
export { PS_DOWNED };
