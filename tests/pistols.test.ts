import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { CHARACTER_IDS, TICK_DT, type CharacterId } from '../src/shared/constants';
import { generateMap } from '../src/shared/mapgen';
import { PHASE_ACTIVE, PS_DEAD, type GameEvent } from '../src/shared/protocol';
import { partCapsule } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimPlayer } from '../src/shared/sim/types';
import { EnemyType } from '../src/shared/enemies';
import { Part } from '../src/shared/body';
import { PISTOL_IDS, WEAPONS, ammoCost, boxPool, canUseWeapon, fireInterval, rampMult, startingWeapon } from '../src/shared/weapons';
import { ARSENAL_IDS, arsenalSources, loadArsenal, recordObtained, sanitizeArsenal } from '../src/client/arsenal';
import { Viewmodel } from '../src/client/render/Viewmodel';
import { buildWeapon } from '../src/client/render/weaponModels';

const std = () => new THREE.MeshStandardMaterial();
const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (t[k] = std())),
}) as never;

function makeSim(character: CharacterId, seed = 'pistol-seed') {
  return new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character }]);
}
function run(sim: Simulation, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds / TICK_DT; t++) { each?.(); sim.step(TICK_DT); sim.snapshot(); }
}
function openAll(sim: Simulation) {
  for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
}
/** Trigger held for `seconds`: one fire message per tick, as the client sends while the button is down and the gun is ready. */
function hold(sim: Simulation, p: SimPlayer, seconds: number) {
  const eye = sim.eyeHeight(p);
  let shots = 0;
  for (let t = 0; t < seconds / TICK_DT; t++) {
    const before = p.weapons[p.slot].mag;
    sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + eye, oz: p.z, dx: 0, dy: 0, dz: -1 });
    if (p.weapons[p.slot].mag < before) shots++;
    sim.step(TICK_DT); sim.snapshot();
  }
  return shots;
}
const M_ = WEAPONS.marshal, W_ = WEAPONS.wraith, L_ = WEAPONS.lancet;

describe('pistols: definitions and obtain rules', () => {
  it('three pistols: wall-bought uncommon Marshal, Ossian\'s Wraith, Marlow\'s automatic Lancet', () => {
    expect([...PISTOL_IDS]).toEqual(['marshal', 'wraith', 'lancet']);
    for (const d of [M_, W_, L_]) expect(d.category).toBe('pistol');
    // Marshal: uncommon (walls only sell commons and uncommons), semi-automatic, sold on walls, never in the box
    expect(M_.rarity).toBe('uncommon');
    expect(M_.auto).toBe(false);
    expect(M_.wallCost).toBeGreaterThan(0);
    expect(M_.boxWeight).toBe(0);
    expect(M_.boxOnly).toBeFalsy();
    expect(M_.exclusive).toBeUndefined();
    // Wraith: Ossian's own, semi-automatic, not in the box, not on walls
    expect(W_.exclusive).toBe('ossian');
    expect(W_.auto).toBe(false);
    expect(W_.boxWeight).toBe(0);
    expect(W_.wallCost).toBeUndefined();
    // Lancet: Marlow's own start, fully automatic, in the box for the others (existing rarity tier), never on walls
    expect(L_.auto).toBe(true);
    expect(L_.burst).toBeUndefined();
    expect(L_.exclusive).toBeUndefined();
    expect(L_.boxWeight).toBeGreaterThan(0);
    expect(L_.boxOnly).toBe(true);
    expect(L_.wallCost).toBeUndefined();
    expect(['common', 'rare', 'epic', 'legendary']).toContain(L_.rarity);
  });

  it('balance follows the existing sidearms: Lancet fastest with the largest magazine and lightest round', () => {
    const dps = (id: string) => WEAPONS[id].damage * WEAPONS[id].rpm / 60;
    const total = (id: string) => WEAPONS[id].damage * (WEAPONS[id].mag + WEAPONS[id].reserve);
    // Marlow's rate and magazine lead the pistols; per-round damage is the lightest
    for (const id of ['marshal', 'wraith', 'warden', 'lodestar', 'revenant']) {
      expect(L_.rpm, id).toBeGreaterThan(WEAPONS[id].rpm);
      expect(L_.mag, id).toBeGreaterThan(WEAPONS[id].mag);
      expect(L_.damage, id).toBeLessThan(WEAPONS[id].damage);
    }
    // ammunition use follows the rate of fire: the Lancet empties its larger magazine fastest
    const emptyTime = (id: string) => WEAPONS[id].mag * fireInterval(WEAPONS[id], 0);
    expect(emptyTime('lancet')).toBeLessThan(emptyTime('marshal'));
    expect(emptyTime('lancet')).toBeLessThan(emptyTime('wraith'));
    // starting sidearms are on a par with each other (Warden / Lodestar), within ±15 % sustained output
    for (const id of ['wraith', 'lancet']) {
      expect(total(id) / total('warden'), id).toBeGreaterThan(0.85);
      expect(total(id) / total('lodestar'), id).toBeLessThan(1.15);
    }
    expect(dps('wraith') / dps('warden')).toBeGreaterThan(0.85);
    expect(dps('wraith') / dps('warden')).toBeLessThan(1.15);
    // the wall Marshal is a real upgrade over the starting sidearms, still below the rifles it shares walls with
    expect(M_.damage).toBeGreaterThan(WEAPONS.warden.damage);
    expect(M_.damage).toBeGreaterThan(W_.damage);
    expect(dps('marshal')).toBeGreaterThan(dps('warden'));
    expect(dps('marshal')).toBeLessThan(dps('ranger'));
    expect(M_.spread).toBeLessThanOrEqual(WEAPONS.warden.spread);
    expect(M_.wallCost!).toBeGreaterThan(WEAPONS.deacon.wallCost!);
    expect(M_.wallCost!).toBeLessThan(WEAPONS.wasp.wallCost!);
    expect(ammoCost(M_, 0)).toBe(Math.round(M_.wallCost! / 2 / 50) * 50);
    // moderate recoil: Marshal kicks more than the 9 mm guns, less than the magnums
    expect(M_.recoil).toBeGreaterThan(W_.recoil);
    expect(M_.recoil).toBeLessThan(WEAPONS.revenant.recoil);
    expect(L_.recoil).toBeLessThan(W_.recoil);
  });

  it('every survivor starts with their own sidearm (Ossian: Wraith, Marlow: Lancet)', () => {
    expect(startingWeapon('ossian')).toBe('wraith');
    expect(startingWeapon('marlow')).toBe('lancet');
    expect(startingWeapon('vega')).toBe('lodestar');
    expect(startingWeapon('kade')).toBe('warden');
  });

  it('the Wraith belongs to Ossian alone; the Lancet and Marshal can be held by anyone', () => {
    for (const c of CHARACTER_IDS) {
      expect(canUseWeapon(c, 'wraith')).toBe(c === 'ossian');
      expect(canUseWeapon(c, 'lancet')).toBe(true);
      expect(canUseWeapon(c, 'marshal')).toBe(true);
    }
  });
});

describe('pistols: starting weapon in every new match', () => {
  for (const [c, id] of [['ossian', 'wraith'], ['marlow', 'lancet']] as const) {
    it(`${c} spawns with the ${id} in a fresh match, full magazine and reserve, and respawns with it`, () => {
      for (const seed of ['m1', 'm2', 'm3']) {
        const sim = makeSim(c, seed);
        const p = sim.players.get(1)!;
        expect(p.weapons.map((w) => w.id)).toEqual([id]);
        expect(p.weapons[0].mag).toBe(WEAPONS[id].mag);
        expect(p.weapons[0].reserve).toBe(WEAPONS[id].reserve);
        expect(p.slot).toBe(0);
      }
      const sim = makeSim(c);
      const p = sim.players.get(1)!;
      run(sim, 9);
      p.state = PS_DEAD; p.weapons = [];
      sim.toSpawn = 0;
      for (const e of [...sim.enemies]) e.hp = 0;
      sim.enemies.length = 0;
      run(sim, 25, () => { sim.enemies.length = 0; sim.toSpawn = 0; });
      expect(p.state).not.toBe(PS_DEAD);
      expect(p.weapons[0].id).toBe(id);
    });
  }

  it('nobody but Ossian can be given or carry the Wraith', () => {
    for (const c of CHARACTER_IDS.filter((x) => x !== 'ossian')) {
      const sim = makeSim(c);
      const p = sim.players.get(1)!;
      expect(sim.giveWeapon(p, 'wraith')).toBe(false);
      expect(p.weapons.map((w) => w.id)).not.toContain('wraith');
    }
  });
});

describe('pistols: wall buy and mystery box', () => {
  it('every map sells the Marshal on a reachable wall, and never the Lancet or the Wraith', () => {
    for (let i = 0; i < 60; i++) {
      const map = generateMap('pistol-walls-' + i);
      const ids = map.wallbuys.map((w) => w.weapon);
      expect(ids.filter((w) => w === 'marshal').length, 'seed ' + i).toBe(1);
      expect(ids).not.toContain('lancet');
      expect(ids).not.toContain('wraith');
    }
  });

  it('buying the Marshal on the wall charges its price and hands over a full gun; ammo is refilled at half price', () => {
    const sim = makeSim('kade');
    openAll(sim);
    const p = sim.players.get(1)!;
    const id = sim.map.wallbuys.findIndex((w) => w.weapon === 'marshal');
    const wb = sim.map.wallbuys[id];
    p.x = wb.x + wb.nx * 0.8; p.z = wb.z + wb.nz * 0.8; p.y = sim.world.floorAt(p.x, p.z);
    p.points = 5000;
    sim.snapshot();
    sim.handle(1, { t: 'use', kind: 'wall', id });
    expect(sim.snapshot().ev).toContainEqual(expect.objectContaining({ e: 'buy', what: 'weapon', item: 'marshal' }));
    expect(p.points).toBe(5000 - M_.wallCost!);
    const w = p.weapons.find((q) => q.id === 'marshal')!;
    expect(w.mag).toBe(M_.mag);
    expect(w.reserve).toBe(M_.reserve);
    w.reserve = 0;
    sim.handle(1, { t: 'use', kind: 'wall', id });
    expect(w.reserve).toBe(M_.reserve);
    expect(p.points).toBe(5000 - M_.wallCost! - ammoCost(M_, 0));
  });

  it('the box pool offers the Lancet to the others, never the Marshal or the Wraith', () => {
    for (const c of CHARACTER_IDS) {
      const pool = boxPool(c, [startingWeapon(c)]).map((w) => w.id);
      expect(pool).not.toContain('marshal');
      expect(pool).not.toContain('wraith');
      // Marlow already holds hers, so the box does not hand her a second one
      if (c === 'marlow') expect(pool).not.toContain('lancet'); else expect(pool).toContain('lancet');
    }
  });

  it('box rolls over many seeds hand out the Lancet but never the Marshal or the Wraith', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 90; i++) {
      const sim = makeSim('kade', 'pbox-' + i);
      const p = sim.players.get(1)!;
      openAll(sim);
      const s = sim.map.boxSpots[sim.box.spot];
      p.x = s.useX; p.z = s.useZ; p.y = sim.world.floorAt(s.useX, s.useZ);
      p.points = 100000;
      sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot });
      seen.add(sim.box.weapon);
    }
    expect(seen.has('lancet')).toBe(true);
    expect(seen.has('marshal')).toBe(false);
    expect(seen.has('wraith')).toBe(false);
  }, 60000);
});

describe('pistols: firing on the server', () => {
  function armed(id: string, c: CharacterId = 'kade') {
    const sim = makeSim(c, 'fire-' + id);
    sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(1)!;
    if (!p.weapons.some((w) => w.id === id)) { p.weapons.push({ id, tier: 0, mag: 0, reserve: 0 }); p.slot = p.weapons.length - 1; }
    p.slot = p.weapons.findIndex((w) => w.id === id);
    p.weapons[p.slot].mag = 200;
    return { sim, p };
  }

  it('the Lancet fires continuously while held at its 900 rpm; the semi-automatics are held to their rate', () => {
    const lancet = armed('lancet', 'marlow');
    const n = hold(lancet.sim, lancet.p, 2);
    // 15 rounds a second (the server lets a 10 % jitter through), a sustained stream
    expect(n).toBeGreaterThanOrEqual(28);
    expect(n).toBeLessThanOrEqual(36);
    const marshal = armed('marshal');
    const m = hold(marshal.sim, marshal.p, 2);
    expect(m).toBeLessThanOrEqual(14);
    expect(m).toBeGreaterThanOrEqual(11);
    expect(n / m).toBeGreaterThan(2.2);
  });

  it('a long Lancet burst ramps the spread up shot after shot; a pause settles it', () => {
    const { sim, p } = armed('lancet', 'marlow');
    hold(sim, p, 1);
    expect(p.spray).toBeGreaterThan(10);
    expect(rampMult(L_, p.spray)).toBeCloseTo(1 + L_.ramp!.max, 5);
    run(sim, 0.5);
    hold(sim, p, TICK_DT);
    expect(p.spray).toBe(0);
    // the semi-automatics have no ramp
    expect(rampMult(M_, 20)).toBe(1);
    expect(rampMult(W_, 20)).toBe(1);
    expect(rampMult(L_, 0)).toBe(1);
    expect(rampMult(L_, 3)).toBeGreaterThan(rampMult(L_, 1));
  });

  it('per-shot damage follows the definitions (Marshal > Wraith > Lancet) on the same body part', () => {
    const dealt: Record<string, number> = {};
    for (const id of ['marshal', 'wraith', 'lancet']) {
      const { sim, p } = armed(id, id === 'wraith' ? 'ossian' : 'kade');
      p.perks.add('steady'); p.ads = true;
      const [sx, sz] = sim.map.playerStarts[0] as [number, number];
      p.x = sx; p.z = sz; p.y = sim.world.floorAt(sx, sz);
      const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        const x = p.x + Math.sin(a) * 4, z = p.z + Math.cos(a) * 4;
        if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 1.2, z)) { e.x = x; e.z = z; e.y = sim.world.floorAt(x, z); break; }
      }
      e.speed = 0; e.attackCd = 99; e.hp = e.maxHp = 1e7; e.partHp = e.partHp.map(() => 1e7);
      const c = partCapsule(e, Part.Chest)!;
      const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
      const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z, l = Math.hypot(tx - ox, ty - oy, tz - oz);
      sim.snapshot();
      sim.handle(1, { t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
      const hit = sim.snapshot().ev.find((q) => q.e === 'wound') as Extract<GameEvent, { e: 'wound' }> | undefined;
      expect(hit, id).toBeTruthy();
      dealt[id] = 1e7 - e.hp;
    }
    expect(dealt.marshal / dealt.lancet).toBeCloseTo(M_.damage / L_.damage, 1);
    expect(dealt.wraith / dealt.lancet).toBeCloseTo(W_.damage / L_.damage, 1);
  });
});

describe('pistols: models and animation', () => {
  it('each pistol is its own model with slide, barrel bore, trigger, hammer and a detachable magazine', () => {
    const box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);
    const sizes: Record<string, THREE.Vector3> = {};
    for (const id of PISTOL_IDS) {
      const m = buildWeapon(id, M, 0);
      expect(m.kind, id).toBe('pistol');
      for (const part of [m.slide, m.trigger, m.hammer, m.mag]) expect(part, id).toBeTruthy();
      expect(m.pistol, id).toBeTruthy();
      expect(m.tris, id).toBeGreaterThan(8000);
      m.group.updateWorldMatrix(true, true);
      sizes[id] = box(m.group).getSize(new THREE.Vector3());
      // magazine falls out along the grip axis (down and slightly back)
      expect(m.magDrop.y).toBeLessThan(-0.9);
      expect(m.magDrop.z).toBeGreaterThan(0.2);
      // the bore is open at the muzzle: a ray along the axis from in front of the gun travels in past the muzzle face
      const rc = new THREE.Raycaster(new THREE.Vector3(0, 0, m.muzzle.position.z - 0.05), new THREE.Vector3(0, 0, 1), 0, 0.06);
      const first = rc.intersectObject(m.group, true)[0];
      expect(first ? first.point.z : 1, `${id} bore`).toBeGreaterThan(m.muzzle.position.z + 0.003);
    }
    // distinct silhouettes: suppressed Wraith is by far the longest, the Lancet the tallest (extended magazine)
    expect(sizes.wraith.z).toBeGreaterThan(sizes.marshal.z + 0.1);
    expect(sizes.lancet.y).toBeGreaterThan(sizes.marshal.y);
    expect(sizes.lancet.y).toBeGreaterThan(sizes.wraith.y + 0.02);
    const magLen = (id: string) => { const m = buildWeapon(id, M, 0); m.group.updateWorldMatrix(true, true); return box(m.mag!).getSize(new THREE.Vector3()).y; };
    expect(magLen('lancet')).toBeGreaterThan(magLen('marshal') + 0.03);
    expect(magLen('lancet')).toBeGreaterThan(magLen('wraith') + 0.03);
    // the rig: only the Lancet has a foregrip and its own reload
    expect(buildWeapon('lancet', M, 0).pistol).toMatchObject({ reload: 'machine', foregrip: true });
    expect(buildWeapon('marshal', M, 0).pistol).toMatchObject({ reload: 'drop', foregrip: false });
  });

  const idle = { ads: 0, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 };
  function vmFor(id: string, ch: CharacterId) {
    const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
    const vm = new Viewmodel(M, cam, ch);
    vm.setWeapon(id, 0);
    for (let i = 0; i < 60; i++) vm.update(1 / 60, idle);
    return { vm, m: (vm as unknown as { model: ReturnType<typeof buildWeapon> }).model };
  }

  it('automatic fire: every shot cycles the slide and throws a case, in step with the rate of fire', () => {
    const { vm, m } = vmFor('lancet', 'marlow');
    const dt = 1 / 120, interval = fireInterval(L_, 0);
    let next = 0, shots = 0, ejected = 0, maxSlide = 0, minSlide = 1;
    for (let t = 0; t < 1; t += dt) {
      if (t >= next) { vm.fire(L_.recoil * rampMult(L_, shots), 20 - (shots % 19) - 1); shots++; next += interval; }
      vm.update(dt, idle);
      ejected += vm.takeEjects();
      maxSlide = Math.max(maxSlide, m.slide!.position.z);
      if (t > 0.3) minSlide = Math.min(minSlide, m.slide!.position.z);
    }
    expect(shots).toBe(15);
    expect(ejected).toBe(shots);
    expect(maxSlide).toBeGreaterThan(0.015); // slide runs back
    expect(minSlide).toBeLessThan(maxSlide * 0.5); // and returns between shots
  });

  it('semi-automatic reload drops the magazine; an empty gun ends with the slide racked and released', () => {
    const { vm, m } = vmFor('marshal', 'kade');
    vm.fire(M_.recoil, 0);
    for (let i = 0; i < 20; i++) vm.update(1 / 60, idle);
    const locked = m.slide!.position.z;
    expect(locked).toBeGreaterThan(0.02); // slide locked back on the empty magazine
    vm.reload(M_.reload, false);
    const dur = M_.reload, dt = 1 / 120;
    let magGone = false, racked = 0, t = 0;
    for (; t < dur + 0.1; t += dt) {
      vm.update(dt, idle);
      if (!m.mag!.visible || m.mag!.position.distanceTo(m.mag!.userData.rest as THREE.Vector3) > 0.05) magGone = true;
      if (t / dur > 0.7 && t / dur < 0.85) racked = Math.max(racked, m.slide!.position.z);
    }
    expect(magGone).toBe(true);
    expect(racked).toBeGreaterThan(locked); // pulled past the slide stop
    expect(m.slide!.position.z).toBeLessThan(0.002); // and home again
    expect(m.mag!.position.distanceTo(m.mag!.userData.rest as THREE.Vector3)).toBeLessThan(0.001);
  });

  it('the trigger moves back when pulled; the hammer falls and is cocked again', () => {
    const { vm, m } = vmFor('wraith', 'ossian');
    vm.fire(W_.recoil, 5);
    vm.update(1 / 120, idle);
    expect(m.trigger!.rotation.x).toBeLessThan(-0.1);
    let fell = 0;
    for (let i = 0; i < 30; i++) { vm.update(1 / 240, idle); fell = Math.min(fell, m.hammer!.rotation.x); }
    expect(fell).toBeLessThan(-0.3);
    for (let i = 0; i < 60; i++) vm.update(1 / 60, idle);
    expect(Math.abs(m.hammer!.rotation.x)).toBeLessThan(0.01);
  });
});

describe('pistols: arsenal record', () => {
  const store = new Map<string, string>();
  const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  afterEach(() => { store.clear(); delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('the pistols join the collection with the sources their rules allow', () => {
    for (const id of PISTOL_IDS) expect(ARSENAL_IDS).toContain(id);
    expect(arsenalSources('marshal')).toEqual(['wall']);
    expect(arsenalSources('wraith')).toEqual(['character']);
    expect(arsenalSources('lancet')).toEqual(['character', 'box']);
  });

  it('records where each one was first obtained and never an impossible source', () => {
    (globalThis as { localStorage?: unknown }).localStorage = ls;
    expect(recordObtained('marshal', 10, 'wall')).toBe(true);
    expect(recordObtained('lancet', 20, 'box')).toBe(true);
    expect(recordObtained('lancet', 30, 'character')).toBe(false);
    expect(recordObtained('wraith', 40, 'box')).toBe(true); // the Wraith never comes from the box
    const a = loadArsenal();
    expect(a.marshal).toEqual({ first: 10, last: 10, count: 1, source: 'wall' });
    expect(a.lancet).toEqual({ first: 20, last: 30, count: 2, source: 'box' });
    expect(a.wraith?.source).toBe('character');
    expect(sanitizeArsenal({ marshal: { first: 1, count: 1, source: 'box' } }).marshal?.source).toBe('wall');
  });
});
