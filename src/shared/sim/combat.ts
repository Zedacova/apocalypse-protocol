import { isSpecial, onSpecialDeath, releaseHold } from './specials';
import { CELL, POINTS, killPoints } from '../constants';
import { ENEMY_DEFS, EnemyType, roundHealth } from '../enemies';
import {
  Build, PARTS, PART_CORE, bodyBuild, PART_COUNT, POSE_CEIL, POSE_PRONE, POSE_QUAD, POSE_STAND, POSE_WALL, Part, SEVER_MASK, bit, legsLost, localCapsules, partResist, rayCapsule, raySphere, severable,
} from '../body';
import { EF_PHASE2, EF_PHASE3, ES_FALL, ES_ROAR, ES_SPAWN, ES_VENT, AREA_PAINT, FALL_CRAWL, FALL_GETUP, PROJ_KINDS, PS_ALIVE, PS_DOWNED, type ClientMsg } from '../protocol';
import type { ProjectileSpec } from '../weapons';
import { GRENADE_DAMAGE, GRENADE_FUSE, GRENADE_RADIUS, MELEE_COOLDOWN, MELEE_DAMAGE, MELEE_RANGE, TIER_MULT, WEAPONS, fireInterval, rampMult } from '../weapons';
import { HIT_FLOOR, HIT_NONE, HIT_SECRET, type RayHit } from '../world';
import type { Simulation } from './Simulation';
import type { SimEnemy, SimPlayer, SimProjectile } from './types';
import { acidPuddle, chestY, corrode, fireCone, gasCloud, updateLab } from './lab';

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
  // flesh the acid has eaten into gives way: up to +30% damage from anything
  if (e.corroded) d *= 1 + 0.3 * e.corroded;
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

function perturb(sim: Simulation, dx: number, dy: number, dz: number, spread: number, aspect = 1): [number, number, number] {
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
  // aspect > 1 stretches the cone sideways (keeping its area): a wide, flat pattern
  const ca = Math.cos(a) * r * Math.sqrt(aspect), sa = Math.sin(a) * r / Math.sqrt(aspect);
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
  // a charging weapon only fires once its coils were held long enough
  if (def.charge) {
    if ((p.chargeAt ?? -1) < 0 || sim.time - p.chargeAt! < def.charge.time * 0.75) return;
    p.chargeAt = -1;
  }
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

  if (def.cone) {
    // flame / pressure wave: no ray, a cone in front of the muzzle (the shot's end marks its reach)
    fireCone(sim, p, def, w.tier, m.ox, m.oy, m.oz, dx, dy, dz);
    const r = def.cone.range;
    sim.events.push({ e: 'shot', p: p.id, w: w.id, tier: w.tier, o: [+m.ox.toFixed(2), +m.oy.toFixed(2), +m.oz.toFixed(2)],
      ends: [+(m.ox + dx * r).toFixed(2), +(m.oy + dy * r).toFixed(2), +(m.oz + dz * r).toFixed(2), 2] });
    return;
  }

  if (def.projectile) {
    const pr = def.projectile;
    const kind = PROJ_KINDS.indexOf(pr.kind);
    for (let k = 0; k < def.pellets; k++) {
      // a fistful of scrap leaves in a cone; single rounds follow the (spread-perturbed) aim ray
      const [px, py, pz] = pr.impact ? perturb(sim, dx, dy, dz, spread, def.spreadAspect) : [dx, dy, dz];
      const sp = pr.speed * (def.pellets > 1 ? sim.rng.range(0.85, 1.1) : 1);
      sim.projectiles.push({
        // straight-flying bolts start exactly on the aim ray; lobbed grenades from the launcher's bore below it
        id: sim.nextId++, kind, owner: p.id, x: m.ox + px * 0.6, y: m.oy + py * 0.6 - (pr.gravity > 0 ? 0.1 : 0), z: m.oz + pz * 0.6,
        vx: px * sp, vy: py * sp, vz: pz * sp, fuse: pr.fuse ?? 6, damage: def.damage * dmgMult,
        splash: pr.splash * dmgMult, radius: pr.radius * (1 + 0.12 * w.tier), gravity: pr.gravity, age: 0, weapon: w.id,
        bounces: pr.bounces ?? 0, variant: pr.kind === 'junk' || pr.kind === 'paint' || pr.kind === 'acid' ? sim.rng.int(0, 3) : pr.kind === 'stone' ? sim.rng.int(0, 1) : 0,
        ...(pr.pierce ? { hits: [], energy: 1 } : {}),
      });
    }
    sim.events.push({ e: 'shot', p: p.id, w: w.id, tier: w.tier, o: [m.ox, m.oy, m.oz], ends: [] });
    return;
  }

  const ends: number[] = [];
  // per-enemy aggregate (one damage / points / hitmarker per shot), while every pellet wounds its own body part
  const hitEnemies = new Map<SimEnemy, { dmg: number; region: number; part: number; x: number; y: number; z: number; fatal: boolean }>();
  let anyHit = false;
  for (let k = 0; k < def.pellets; k++) {
    const [px, py, pz] = perturb(sim, dx, dy, dz, spread, def.spreadAspect);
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
      falloffMult *= def.pierceKeep ?? 0.75;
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
    if (def.shock) electrify(sim, e, def.shock.dur * (1 + 0.25 * w.tier), def.shock.mult, h.x, h.y, h.z, killed);
    if (def.chain) {
      chainArc(sim, p, e, h.x, h.y, h.z, def.chain.targets + w.tier, def.chain.radius, h.dmg * def.chain.falloff, def.chain.falloff, [m.ox, m.oy - 0.15, m.oz], def.shock);
    } else if (!killed && p.upgrades.static && sim.rng.chance(0.12 * p.upgrades.static)) {
      chainArc(sim, p, e, h.x, h.y, h.z, 2, 6, Math.max(120, h.dmg * 0.3), 1, null);
    } else if (killed && w.tier === 3 && sim.rng.chance(0.15)) {
      chainArc(sim, p, e, h.x, h.y, h.z, 2, 6, Math.max(150, h.dmg * 0.4), 1, null);
    }
  }
}

function chainArc(sim: Simulation, p: SimPlayer, first: SimEnemy, x: number, y: number, z: number, count: number, radius: number, dmg: number, falloff: number, origin: number[] | null,
  shock?: { dur: number; mult: number }) {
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
    const dead = damageEnemy(sim, best, d, p, R_BODY, 'electric', best.x - cx, 0, best.z - cz, best.x, ny, best.z, true, Part.Chest);
    if (shock) electrify(sim, best, shock.dur * 0.6, shock.mult, best.x, ny, best.z, dead);
    cx = best.x; cy = ny; cz = best.z;
    d *= falloff;
  }
  if (pts.length > 3) sim.events.push({ e: 'arc', pts });
}

/** Pocket stun gun: the creature is slowed down for a while (the boss shrugs most of it off). */
export function electrify(sim: Simulation, e: SimEnemy, dur: number, mult: number, x: number, y: number, z: number, dead: boolean) {
  if (!dead) {
    const boss = e.type === EnemyType.Boss;
    e.slow = Math.max(e.slow ?? 0, boss ? dur * 0.3 : e.type === EnemyType.Brute ? dur * 0.6 : dur);
    e.slowMult = boss ? Math.max(mult, 0.8) : mult;
  }
  sim.events.push({ e: 'zap', id: e.id, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
}

export const MAX_CLOUDS = 10;

/** A paint capsule bursts: a new cloud, or the nearby one grows and lasts longer. */
export function addCloud(sim: Simulation, x: number, y: number, z: number, r: number, dur: number, color: number, owner: number) {
  for (const c of sim.clouds) {
    if ((c.kind ?? AREA_PAINT) !== AREA_PAINT) continue;
    if (Math.hypot(c.x - x, c.y - y, c.z - z) < c.r * 0.7) {
      c.ttl = Math.max(c.ttl, dur);
      c.r = Math.min(r * 1.45, c.r + 0.12);
      c.x += (x - c.x) * 0.15; c.y += (y - c.y) * 0.15; c.z += (z - c.z) * 0.15;
      return c;
    }
  }
  const paint = sim.clouds.filter((c) => (c.kind ?? AREA_PAINT) === AREA_PAINT);
  if (paint.length >= MAX_CLOUDS) {
    const old = paint.reduce((a, b) => (a.ttl < b.ttl ? a : b));
    sim.clouds.splice(sim.clouds.indexOf(old), 1);
  }
  const c = { id: sim.nextId++, x, y, z, r, ttl: dur, color, owner };
  sim.clouds.push(c);
  return c;
}

function paintEnemy(e: SimEnemy, dur: number, color: number) {
  if (e.type === EnemyType.Boss) return;
  e.blind = Math.max(e.blind ?? 0, e.type === EnemyType.Brute ? dur * 0.5 : dur);
  e.paint = color;
}

/** Clouds fade; the creatures inside them can't see who they were chasing. */
export function updateClouds(sim: Simulation, dt: number) {
  for (let i = sim.clouds.length - 1; i >= 0; i--) {
    const c = sim.clouds[i];
    c.ttl -= dt;
    if (c.ttl <= 0) { sim.clouds.splice(i, 1); continue; }
    if ((c.kind ?? AREA_PAINT) !== AREA_PAINT) continue; // gas and acid: lab.ts
    // the colour sinks and spreads a little as it settles
    c.r = Math.min(c.r + dt * 0.08, 4);
    for (const e of sim.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - c.x, e.y + 1 - c.y, e.z - c.z) < c.r + ENEMY_DEFS[e.type].radius) paintEnemy(e, 0.9, c.color);
    }
  }
  for (const e of sim.enemies) {
    if (e.slow && e.slow > 0) e.slow = Math.max(0, e.slow - dt);
    if (e.blind && e.blind > 0) e.blind = Math.max(0, e.blind - dt);
  }
  updateLab(sim, dt);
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
    const spec = WEAPONS[q.weapon]?.projectile;
    let done = false;
    // home-made rockets swerve (deterministic, so every client sees the same flight from the snapshots)
    if (spec?.wobble) {
      const a = Math.sin(q.age * 11 + q.id * 1.7) * spec.wobble * dt + Math.sin(q.age * 4.3 + q.id) * spec.wobble * 0.4 * dt;
      const ca = Math.cos(a), sa = Math.sin(a);
      const vx = q.vx * ca - q.vz * sa, vz = q.vx * sa + q.vz * ca;
      q.vx = vx; q.vz = vz;
      q.vy += Math.cos(q.age * 9.3 + q.id * 0.7) * spec.wobble * 1.6 * dt;
    }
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
      } else if (spec?.impact) {
        if (q.damage > 0) {
          const eh = rayEnemies(sim, q.x, q.y, q.z, dx, dy, dz, Math.min(dist + 0.12, wh.t));
          const hit = q.hits ? eh.find((h) => !q.hits!.includes(h.e.id)) : eh[0];
          if (hit) {
            q.x += dx * hit.t; q.y += dy * hit.t; q.z += dz * hit.t;
            done = impactEnemy(sim, q, spec, kind, hit, owner, dx, dy, dz);
            if (done) break;
            continue;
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
        if (spec?.impact) {
          done = impactWorld(sim, q, spec, kind, wh, owner, dx, dy, dz);
        } else if (kind === 'frag') {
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
    if (spec?.impact && !done) {
      if (q.gravity === 0 && (kind === 'coconut' || kind === 'stone' || kind === 'junk')) {
        // rolling to a stop on the floor
        q.vx *= Math.pow(0.08, dt); q.vz *= Math.pow(0.08, dt);
        q.y = Math.max(q.y, sim.world.floorAt(q.x, q.z) + 0.1);
        if (Math.hypot(q.vx, q.vz) < 0.4) done = true;
      }
      if (kind === 'bottle') {
        q.fuse -= dt;
        if (q.fuse <= 0) { explode(sim, q.x, q.y, q.z, q.radius, q.splash, owner, 'bottle', false); done = true; }
      }
      if (kind === 'gas' && !done) {
        // the canister rolls to a stop, hissing; its valve blows when the fuse runs out
        if (q.gravity === 0) {
          q.vx *= Math.pow(0.05, dt); q.vz *= Math.pow(0.05, dt);
          q.y = Math.max(q.y, sim.world.floorAt(q.x, q.z) + 0.1);
        }
        q.fuse -= dt;
        if (q.fuse <= 0) { gasCloud(sim, q.x, q.y, q.z, spec.gas!, q.owner); pimpact(sim, q, 3, 0, 1, 0, 0, 1, 0); done = true; }
      }
      if (kind === 'ricochet' && !done) {
        q.fuse -= dt;
        if (q.fuse <= 0) { burst(sim, q, owner); done = true; }
      }
      if (kind === 'saw' && !done && q.damage <= 0 && q.gravity === 0) {
        // a spent blade skids to a stop on the floor
        q.vx *= Math.pow(0.02, dt); q.vz *= Math.pow(0.02, dt);
        q.y = Math.max(q.y, sim.world.floorAt(q.x, q.z) + 0.05);
        if (Math.hypot(q.vx, q.vz) < 0.5) done = true;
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

/** Kinetic round strikes a creature. Returns true when the round is spent. */
function impactEnemy(sim: Simulation, q: SimProjectile, spec: ProjectileSpec, kind: string, hit: EnemyRayHit, owner: SimPlayer | null,
  dx: number, dy: number, dz: number): boolean {
  const def = WEAPONS[q.weapon];
  const e = hit.e;
  if (kind === 'acid') {
    // a gob of acid: no wound channel, it coats and eats in
    const killed = damageEnemy(sim, e, q.damage, owner, hit.region, 'acid', dx, dy, dz, q.x, q.y, q.z, true, hit.part);
    pimpact(sim, q, 1, -dx, -dy, -dz, dx, dy, dz);
    if (!killed && def?.acid) corrode(e, def.acid.dps * (q.damage / Math.max(1, def.damage)), def.acid.dur, q.owner);
    // what runs off the body pools at its feet
    if (spec.puddle && sim.rng.chance(0.3)) acidPuddle(sim, e.x, e.y, e.z, spec.puddle, q.owner, 0.8);
    return true;
  }
  if (spec.pierce) return pierceEnemy(sim, q, spec, kind, hit, owner, dx, dy, dz);
  const fatal = woundPart(sim, e, hit.part, q.damage, 'bullet', q.x, q.y, q.z, dx, dy, dz);
  const dmg = q.damage * partMult(e, hit.part, def?.headMult ?? 1.5);
  const killed = damageEnemy(sim, e, dmg, owner, hit.region, 'bullet', dx, dy, dz, q.x, q.y, q.z, true, hit.part, fatal);
  pimpact(sim, q, 1, -dx, -dy, -dz, dx, dy, dz);
  if (!killed && spec.knock && e.state !== ES_FALL) knockDown(sim, e, spec.knock);
  else if (!killed && kind === 'harpoon' && ENEMY_DEFS[e.type].knockbackResist < 0.5) e.stagger = Math.max(e.stagger, 0.55);
  if (spec.cloud) {
    if (!killed) paintEnemy(e, 2.2, q.variant ?? 0);
    addCloud(sim, q.x, q.y, q.z, spec.cloud.radius * 0.8, spec.cloud.dur, q.variant ?? 0, q.owner);
  }
  if (spec.gas) {
    // the canister cracks open on the body
    gasCloud(sim, q.x, q.y, q.z, spec.gas, q.owner);
    return true;
  }
  if (spec.splash > 0) {
    explode(sim, q.x - dx * 0.2, q.y - dy * 0.2, q.z - dz * 0.2, q.radius, q.splash, owner, kind === 'bottle' ? 'bottle' : 'explosive', false);
    return true;
  }
  if (kind === 'coconut') {
    // the coconut glances off and keeps rolling, spent
    q.damage = 0;
    q.vx *= -0.22; q.vz *= -0.22; q.vy = 2.6; q.gravity = spec.gravity;
    q.x -= dx * 0.25; q.y -= dy * 0.25; q.z -= dz * 0.25;
    return false;
  }
  return true;
}

/** Kinetic round strikes a wall / the floor: it bounces, sticks, bursts or shatters. */
function impactWorld(sim: Simulation, q: SimProjectile, spec: ProjectileSpec, kind: string, wh: RayHit, owner: SimPlayer | null,
  dx: number, dy: number, dz: number): boolean {
  const floor = wh.kind === HIT_FLOOR || wh.ny > 0.7;
  q.x = wh.x + wh.nx * 0.06; q.y = wh.y + wh.ny * 0.06; q.z = wh.z + wh.nz * 0.06;
  const speed = Math.hypot(q.vx, q.vy, q.vz);
  if (speed > 3) pimpact(sim, q, floor ? 2 : 0, wh.nx, wh.ny, wh.nz, dx, dy, dz);
  if (wh.kind === HIT_SECRET && wh.id >= 0 && q.damage > 0) damageSecret(sim, wh.id, q.damage, owner);
  if (spec.puddle) {
    acidPuddle(sim, q.x, q.y, q.z, spec.puddle, q.owner);
    return true;
  }
  if (kind === 'ricochet') {
    if ((q.bounces ?? 0) <= 0) { burst(sim, q, owner); return true; }
    q.bounces = (q.bounces ?? 0) - 1;
    reflect(q, wh.nx, wh.ny, wh.nz, spec.bounce ?? 0.9);
    return false;
  }
  if (kind === 'saw') {
    if (q.damage <= 0) { if (floor) { q.vy = 0; q.gravity = 0; return false; } return true; }
    if ((q.bounces ?? 0) <= 0 || speed < (spec.pierce?.minSpeed ?? 0)) return true; // bites into the wall and stays
    q.bounces = (q.bounces ?? 0) - 1;
    reflect(q, wh.nx, wh.ny, wh.nz, spec.bounce ?? 0.75);
    q.damage *= 0.8;
    return false;
  }
  if (spec.cloud) {
    addCloud(sim, q.x + wh.nx * 0.6, q.y + wh.ny * 0.4 + 0.3, q.z + wh.nz * 0.6, spec.cloud.radius, spec.cloud.dur, q.variant ?? 0, q.owner);
    return true;
  }
  if (spec.splash > 0) {
    explode(sim, wh.x + wh.nx * 0.15, wh.y + wh.ny * 0.15, wh.z + wh.nz * 0.15, q.radius, q.splash, owner, kind === 'bottle' ? 'bottle' : 'explosive', false);
    return true;
  }
  if ((q.bounces ?? 0) > 0 && speed > 2.5) {
    q.bounces = (q.bounces ?? 0) - 1;
    const e = spec.bounce ?? 0.4;
    const vn = q.vx * wh.nx + q.vy * wh.ny + q.vz * wh.nz;
    q.vx -= (1 + e) * vn * wh.nx; q.vy -= (1 + e) * vn * wh.ny; q.vz -= (1 + e) * vn * wh.nz;
    q.vx *= 0.7; q.vz *= 0.7;
    q.damage *= 0.5;
    if (floor && Math.abs(q.vy) < 1.5) { q.vy = 0; q.gravity = 0; }
    return false;
  }
  if (kind === 'gas') {
    // the canister clatters to rest and keeps hissing until its valve blows
    if (floor) { q.vy = 0; q.gravity = 0; q.damage = 0; } else reflect(q, wh.nx, wh.ny, wh.nz, 0.3);
    return false;
  }
  if (floor && kind === 'coconut' && speed > 0.5) {
    // out of bounces: settles and rolls
    q.vy = 0; q.gravity = 0; q.damage = 0;
    return false;
  }
  return true;
}

/** Mirror the velocity off a surface of normal n, keeping `e` of the speed. */
function reflect(q: SimProjectile, nx: number, ny: number, nz: number, e: number) {
  const vn = q.vx * nx + q.vy * ny + q.vz * nz;
  if (vn >= 0) return;
  q.vx -= 2 * vn * nx; q.vy -= 2 * vn * ny; q.vz -= 2 * vn * nz;
  q.vx *= e; q.vy *= e; q.vz *= e;
}

/** The nearest creature a ricochet sphere can carom on to: not struck yet, in sight, within 7 m. */
function carom(sim: Simulation, q: SimProjectile): SimEnemy | null {
  let best: SimEnemy | null = null, bd = 7;
  for (const o of sim.enemies) {
    if (o.dead || q.hits!.includes(o.id) || o.state === ES_SPAWN || o.state === ES_VENT) continue;
    const d = Math.hypot(o.x - q.x, chestY(o) - q.y, o.z - q.z);
    if (d < bd && sim.world.lineOfSight(q.x, q.y, q.z, o.x, chestY(o), o.z)) { bd = d; best = o; }
  }
  return best;
}

/** A ricochet sphere bursts. */
function burst(sim: Simulation, q: SimProjectile, owner: SimPlayer | null) {
  if (q.splash > 0) explode(sim, q.x, q.y, q.z, q.radius, q.splash, owner, 'ricochet', false);
}

/**
 * A saw blade / ricochet sphere goes through a creature: the creature takes the round once, the round loses
 * part of its speed and bite. Blades cut limbs; spheres glance off the body. Returns true when the round is spent.
 */
function pierceEnemy(sim: Simulation, q: SimProjectile, spec: ProjectileSpec, kind: string, hit: EnemyRayHit, owner: SimPlayer | null,
  dx: number, dy: number, dz: number): boolean {
  const def = WEAPONS[q.weapon];
  const e = hit.e;
  const pr = spec.pierce!;
  q.hits!.push(e.id);
  const energy = q.energy ?? 1;
  // a spinning blade takes limbs far more readily than a bullet of the same damage
  const limb = hit.part !== Part.Chest && hit.part !== Part.Abdomen && hit.part !== Part.Head && hit.part !== Part.Neck;
  const raw = q.damage * (kind === 'saw' && limb ? 1.8 : 1);
  const fatal = woundPart(sim, e, hit.part, raw, 'bullet', q.x, q.y, q.z, dx, dy, dz);
  const dmg = q.damage * partMult(e, hit.part, def?.headMult ?? 1.5);
  damageEnemy(sim, e, dmg, owner, hit.region, kind === 'saw' ? 'saw' : 'bullet', dx, dy, dz, q.x, q.y, q.z, true, hit.part, fatal);
  pimpact(sim, q, 1, -dx, -dy, -dz, dx, dy, dz);
  q.energy = energy - pr.loss;
  const k = 1 - pr.loss;
  q.vx *= k; q.vy *= k; q.vz *= k;
  q.damage *= 1 - pr.loss * 0.6;
  if (kind === 'ricochet') {
    // the sphere caroms on to the nearest creature it has not struck yet (in sight, a few meters away),
    // or else glances off the round body, mirrored about the line from its axis to the point struck
    const next = carom(sim, q);
    let nx = q.x - e.x, nz = q.z - e.z;
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    q.x += nx * 0.12; q.z += nz * 0.12;
    if (next) {
      const sp = Math.hypot(q.vx, q.vy, q.vz) * 0.95;
      const tx = next.x - q.x, ty = chestY(next) - q.y, tz = next.z - q.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      q.vx = (tx / tl) * sp; q.vy = (ty / tl) * sp; q.vz = (tz / tl) * sp;
    } else reflect(q, nx, 0, nz, 0.95);
  }
  const spent = q.hits!.length >= pr.max || Math.hypot(q.vx, q.vy, q.vz) < pr.minSpeed;
  if (!spent) return false;
  if (kind === 'ricochet') { burst(sim, q, owner); return true; }
  // a blade out of bite drops out of the air
  q.damage = 0; q.vx *= 0.3; q.vz *= 0.3; q.vy = Math.min(q.vy, 0); q.gravity = 9;
  return false;
}

function pimpact(sim: Simulation, q: SimProjectile, hit: number, nx: number, ny: number, nz: number, dx: number, dy: number, dz: number) {
  sim.events.push({
    e: 'pimpact', k: q.kind, x: +q.x.toFixed(2), y: +q.y.toFixed(2), z: +q.z.toFixed(2), nx: +nx.toFixed(2), ny: +ny.toFixed(2), nz: +nz.toFixed(2),
    hit, v: q.variant ?? 0, id: q.id, dx: +dx.toFixed(2), dy: +dy.toFixed(2), dz: +dz.toFixed(2),
  });
}

// downed players can still be targeted by nothing; utility for AI
export function isTargetable(p: SimPlayer) {
  return p.state === PS_ALIVE;
}
export { PS_DOWNED };
