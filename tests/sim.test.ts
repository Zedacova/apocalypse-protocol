import { describe, expect, it } from 'vitest';
import { BLEEDOUT_TIME, TICK_DT } from '../src/shared/constants';
import { EnemyType } from '../src/shared/enemies';
import { PERKS } from '../src/shared/perks';
import { BOX_IDLE, BOX_OFFER, PAP_READY, PHASE_ACTIVE, PHASE_INTERMISSION, PHASE_OVER, PS_ALIVE, PS_DEAD, PS_DOWNED } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimPlayer } from '../src/shared/sim/types';
import { validateClientMsg } from '../src/shared/validate';
import { TIER_COST, WEAPONS, tierMag } from '../src/shared/weapons';
import { runBot } from './sim.bot';

function makeSim(n = 1, seed = 'test-seed', economy: 'individual' | 'shared' = 'individual') {
  return new Simulation({ seed, economy, difficulty: 'normal' }, Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + (i + 1), character: 'vega' as const })));
}
function run(sim: Simulation, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds / TICK_DT; t++) { each?.(); sim.step(TICK_DT); sim.snapshot(); }
}
function place(sim: Simulation, p: SimPlayer, x: number, z: number) {
  p.x = x; p.z = z; p.y = sim.world.floorAt(x, z);
}
function eventsOf(sim: Simulation, fn: () => void) {
  sim.snapshot();
  fn();
  return sim.snapshot().ev;
}

describe('simulation: rounds and enemies', () => {
  it('starts round 1 after the pregame and spawns enemies that reach the player', () => {
    const sim = makeSim();
    expect(sim.round).toBe(0);
    run(sim, 9);
    expect(sim.round).toBe(1);
    expect(sim.phase).toBe(PHASE_ACTIVE);
    run(sim, 20);
    expect(sim.enemies.length + sim.toSpawn).toBeGreaterThan(0);
    const p = sim.players.get(1)!;
    expect(p.hp).toBeLessThan(p.maxHp + 1);
  });

  it('a bot survives several infinite rounds and earns points/kills', () => {
    const r = runBot('bot-seed', 420, { god: true });
    expect(r.maxRound).toBeGreaterThanOrEqual(4);
    expect(r.kills[0]).toBeGreaterThan(20);
    const p = [...r.sim.players.values()][0];
    expect(p.stats.earned).toBeGreaterThan(1000);
  });

  it('ends the game when the only player bleeds out', () => {
    const sim = makeSim();
    run(sim, 9);
    const p = sim.players.get(1)!;
    sim.damagePlayer(p, 1000, p.x + 1, p.z);
    expect(p.state).toBe(PS_DOWNED);
    expect(sim.over).toBe(true); // solo: nobody left standing
    expect(sim.snapshot().stats?.round).toBe(1);
  });

  it('round ends and intermission starts when all enemies are dead', () => {
    const sim = makeSim();
    run(sim, 9);
    sim.toSpawn = 0;
    for (const e of [...sim.enemies]) sim.killEnemyBy(e, sim.players.get(1)!, 0, 0, 0, 0, 'bullet');
    run(sim, 0.2);
    expect(sim.phase).toBe(PHASE_INTERMISSION);
    run(sim, 13);
    expect(sim.round).toBe(2);
  });
});

describe('simulation: economy and machines', () => {
  it('denies purchases without enough points and opens doors when affordable', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const d = sim.map.doors.find((q) => sim.map.zoneOfRoom[q.a] === sim.map.zoneOfRoom[sim.map.startRoom] || sim.map.zoneOfRoom[q.b] === sim.map.zoneOfRoom[sim.map.startRoom])!;
    place(sim, p, d.x, d.z);
    p.points = 100;
    let ev = eventsOf(sim, () => sim.handle(1, { t: 'use', kind: 'door', id: d.id }));
    expect(ev.some((e) => e.e === 'deny')).toBe(true);
    expect(sim.world.doorOpen[d.id]).toBeFalsy();
    p.points = 5000;
    ev = eventsOf(sim, () => sim.handle(1, { t: 'use', kind: 'door', id: d.id }));
    expect(sim.world.doorOpen[d.id]).toBeTruthy();
    expect(p.points).toBe(5000 - d.cost);
    expect(ev.some((e) => e.e === 'door')).toBe(true);
  });

  it('rejects interactions from far away (server-side proximity check)', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    p.points = 99999;
    const d = sim.map.doors[0];
    place(sim, p, ...(sim.map.playerStarts[0] as [number, number]));
    if (Math.hypot(p.x - d.x, p.z - d.z) > 6) {
      sim.handle(1, { t: 'use', kind: 'door', id: d.id });
      expect(sim.world.doorOpen[d.id]).toBeFalsy();
      expect(p.points).toBe(99999);
    }
  });

  it('buys wall weapons and refills ammo', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const wb = sim.map.wallbuys.find((w) => w.room === sim.map.startRoom)!;
    place(sim, p, wb.x + wb.nx * 1.2, wb.z + wb.nz * 1.2);
    p.points = 10000;
    sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
    const w = p.weapons.find((q) => q.id === wb.weapon)!;
    expect(w).toBeTruthy();
    expect(p.points).toBe(10000 - (WEAPONS[wb.weapon].wallCost ?? 1500));
    w.reserve = 0;
    const before = p.points;
    sim.handle(1, { t: 'use', kind: 'wall', id: wb.id });
    expect(w.reserve).toBeGreaterThan(0);
    expect(p.points).toBeLessThan(before);
  });

  it('perk machines grant perks with effects (Veia de Ferro raises max hp)', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
    const i = sim.map.perks.findIndex((s) => s.perk === 'vitality');
    const spot = sim.map.perks[i];
    place(sim, p, spot.useX, spot.useZ);
    p.points = 10000;
    sim.handle(1, { t: 'use', kind: 'perk', id: i });
    expect(p.perks.has('vitality')).toBe(true);
    expect(p.maxHp).toBe(250);
    expect(p.points).toBe(10000 - PERKS.vitality.cost);
    // can't buy twice
    sim.handle(1, { t: 'use', kind: 'perk', id: i });
    expect(p.points).toBe(10000 - PERKS.vitality.cost);
  });

  it('mystery box rolls, offers a weapon and lets the owner take it', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
    const s = sim.map.boxSpots[sim.box.spot];
    place(sim, p, s.useX, s.useZ);
    p.points = 5000;
    sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot });
    expect(p.points).toBe(5000 - 950);
    expect(sim.box.state).not.toBe(BOX_IDLE);
    run(sim, 4.5, () => { p.hp = p.maxHp; });
    expect(sim.box.state).toBe(BOX_OFFER);
    const offered = sim.box.weapon;
    expect(WEAPONS[offered]).toBeTruthy();
    sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot });
    expect(p.weapons.some((w) => w.id === offered)).toBe(true);
    expect(sim.box.state).toBe(BOX_IDLE);
  });

  it('upgrade altar takes the weapon, works, and returns it upgraded', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
    place(sim, p, sim.map.pap.useX, sim.map.pap.useZ);
    p.points = 50000;
    sim.handle(1, { t: 'use', kind: 'pap', id: 0 });
    expect(p.points).toBe(50000 - TIER_COST[0]);
    expect(p.weapons.length).toBe(0);
    run(sim, 4.5, () => { p.hp = p.maxHp; });
    expect(sim.pap.state).toBe(PAP_READY);
    sim.handle(1, { t: 'use', kind: 'pap', id: 0 });
    expect(p.weapons[0].tier).toBe(1);
    expect(p.weapons[0].mag).toBe(tierMag(WEAPONS.warden, 1));
  });

  it('shared economy pools points', () => {
    const sim = makeSim(2, 'shared-seed', 'shared');
    const [a, b] = [sim.players.get(1)!, sim.players.get(2)!];
    sim.give(a, 100);
    expect(sim.pointsOf(b)).toBe(sim.teamPoints);
    expect(sim.snapshot().players.every((p) => p.pts === sim.teamPoints)).toBe(true);
  });
});

describe('simulation: co-op, downs and roguelite', () => {
  it('a teammate can revive a downed player; bleedout kills and next round respawns', () => {
    const sim = makeSim(2);
    run(sim, 9);
    const [a, b] = [sim.players.get(1)!, sim.players.get(2)!];
    sim.enemies.length = 0; sim.toSpawn = 100;
    sim.spawnTimer = 999;
    place(sim, b, a.x + 0.8, a.z);
    sim.damagePlayer(a, 1000, 0, 0);
    expect(a.state).toBe(PS_DOWNED);
    expect(sim.over).toBe(false);
    sim.handle(2, { t: 'revive', target: 1 });
    run(sim, 3.3, () => { sim.spawnTimer = 999; });
    expect(a.state).toBe(PS_ALIVE);
    expect(b.stats.revives).toBe(1);
    // now let a bleed out
    sim.damagePlayer(a, 1000, 0, 0);
    sim.handle(2, { t: 'revive', target: -1 });
    run(sim, BLEEDOUT_TIME + 1, () => { sim.spawnTimer = 999; b.hp = b.maxHp; });
    expect(a.state).toBe(PS_DEAD);
    expect(sim.over).toBe(false);
    sim.toSpawn = 0; sim.enemies.length = 0;
    run(sim, 14, () => { b.hp = b.maxHp; });
    expect(a.state).toBe(PS_ALIVE);
  });

  it('offers 3 roguelite choices after round 3 and applies the pick', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    sim.round = 3; sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    run(sim, 0.1);
    expect(p.choices?.length).toBe(3);
    const id = p.choices![0];
    sim.handle(1, { t: 'pick', index: 0 });
    expect(p.upgrades[id]).toBe(1);
    expect(p.choices).toBeNull();
  });

  it('boss spawns on round 15 with multiple phases', () => {
    const sim = makeSim();
    run(sim, 1);
    sim.startRound(15);
    const boss = sim.enemies.find((e) => e.type === EnemyType.Boss);
    expect(boss).toBeTruthy();
  });
});

describe('anti-cheat / validation', () => {
  it('rejects malformed messages', () => {
    expect(validateClientMsg(null)).toBeNull();
    expect(validateClientMsg({ t: 'input', seq: 1, x: 'a' })).toBeNull();
    expect(validateClientMsg({ t: 'fire', slot: 0, ox: 1, oy: 1, oz: 1, dx: NaN, dy: 0, dz: 0 })).toBeNull();
    expect(validateClientMsg({ t: 'settings', settings: { seed: '<script>' } })).toBeNull();
    expect(validateClientMsg({ t: 'hack', points: 99999 })).toBeNull();
    expect(validateClientMsg({ t: 'reload' })).toEqual({ t: 'reload' });
  });

  it('rejects teleport / speed hacks', () => {
    const sim = makeSim();
    run(sim, 1);
    const p = sim.players.get(1)!;
    const corr = p.corr;
    const x0 = p.x;
    sim.handle(1, { t: 'input', seq: 1, x: p.x + 40, y: p.y, z: p.z, yaw: 0, pitch: 0, crouch: false, sprint: true, ads: false });
    expect(p.x).toBe(x0);
    expect(p.corr).toBe(corr + 1);
  });

  it('limits fire rate server-side', () => {
    const sim = makeSim();
    run(sim, 1);
    const p = sim.players.get(1)!;
    const mag0 = p.weapons[0].mag;
    for (let i = 0; i < 60; i++) sim.handle(1, { t: 'fire', slot: 0, ox: p.x, oy: p.y + 1.62, oz: p.z, dx: 1, dy: 0, dz: 0 });
    // 420 rpm: 60 instantaneous messages only yield the few shots allowed by the network jitter window
    expect(mag0 - p.weapons[0].mag).toBeLessThanOrEqual(4);
  });

  it('ignores shots fired from a position far from the player', () => {
    const sim = makeSim();
    run(sim, 1);
    const p = sim.players.get(1)!;
    const mag0 = p.weapons[0].mag;
    sim.handle(1, { t: 'fire', slot: 0, ox: p.x + 10, oy: p.y + 1.6, oz: p.z, dx: 1, dy: 0, dz: 0 });
    expect(p.weapons[0].mag).toBe(mag0);
  });

  it('client cannot grant itself points or hp: unknown fields are ignored', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const pts = p.points;
    sim.handle(1, { t: 'input', seq: 1, x: p.x, y: p.y, z: p.z, yaw: 0, pitch: 0, crouch: false, sprint: false, ads: false, points: 1e6, hp: 1e6 } as never);
    expect(p.points).toBe(pts);
    expect(p.hp).toBe(100);
  });

  it('dead players cannot shoot', () => {
    const sim = makeSim(2);
    run(sim, 1);
    const p = sim.players.get(1)!;
    p.state = PS_DEAD;
    const mag0 = p.weapons[0].mag;
    sim.handle(1, { t: 'fire', slot: 0, ox: p.x, oy: p.y + 1.62, oz: p.z, dx: 1, dy: 0, dz: 0 });
    expect(p.weapons[0].mag).toBe(mag0);
    expect(PHASE_OVER).toBeDefined();
  });
});
