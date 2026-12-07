import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { CHARACTER_IDS, TICK_DT, type CharacterId } from '../src/shared/constants';
import { generateMap } from '../src/shared/mapgen';
import { BOX_OFFER, PS_DEAD } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';
import type { SimPlayer } from '../src/shared/sim/types';
import { REVOLVER_IDS, WEAPONS, boxPool, canUseWeapon, startingWeapon } from '../src/shared/weapons';
import { loadArsenal, recordObtained, sanitizeArsenal } from '../src/client/arsenal';
import { RevolverAnim } from '../src/client/render/revolverAnim';
import { Viewmodel } from '../src/client/render/Viewmodel';
import { buildWeapon } from '../src/client/render/weaponModels';

const std = () => new THREE.MeshStandardMaterial();
const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (t[k] = std())),
}) as never;

function makeSim(character: CharacterId, seed = 'rev-seed') {
  return new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character }]);
}
function run(sim: Simulation, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds / TICK_DT; t++) { each?.(); sim.step(TICK_DT); sim.snapshot(); }
}
function atBox(sim: Simulation, p: SimPlayer) {
  for (const d of sim.map.doors) { sim.world.openDoor(d.id); sim.zoneOpen.add(sim.map.zoneOfRoom[d.a]); sim.zoneOpen.add(sim.map.zoneOfRoom[d.b]); }
  const s = sim.map.boxSpots[sim.box.spot];
  p.x = s.useX; p.z = s.useZ; p.y = sim.world.floorAt(s.useX, s.useZ);
}

describe('revolvers: definitions and rarity', () => {
  it('exactly four revolvers with the agreed rarities and obtain rules', () => {
    expect(REVOLVER_IDS).toHaveLength(4);
    const [r, e, l, v] = REVOLVER_IDS.map((id) => WEAPONS[id]);
    expect([r.rarity, e.rarity, l.rarity, v.rarity]).toEqual(['rare', 'epic', 'legendary', 'common']);
    for (const d of [r, e, l]) { expect(d.boxOnly).toBe(true); expect(d.boxWeight).toBeGreaterThan(0); expect(d.exclusive).toBeUndefined(); expect(d.wallCost).toBeUndefined(); }
    expect(v.exclusive).toBe('vega');
    expect(v.boxWeight).toBe(0);
    // rarer = harder hitting; the box weights follow the rarity
    expect(e.damage).toBeGreaterThan(r.damage);
    expect(l.damage).toBeGreaterThan(e.damage);
    expect(l.spread).toBeLessThan(r.spread);
    expect(r.boxWeight).toBeGreaterThan(e.boxWeight);
    expect(e.boxWeight).toBeGreaterThan(l.boxWeight);
    expect(e.reload).toBeGreaterThan(0);
    expect(e.shellReload).toBeGreaterThan(0); // single loading through the gate
  });

  it('Vega starts with her Lodestar; the survivors without a sidearm of their own start with the Warden', () => {
    const own: Partial<Record<string, string>> = { vega: 'lodestar', ossian: 'wraith', marlow: 'lancet' };
    for (const c of CHARACTER_IDS) {
      expect(startingWeapon(c)).toBe(own[c] ?? 'warden');
      expect(canUseWeapon(c, 'lodestar')).toBe(c === 'vega');
      for (const id of ['drifter', 'undertaker', 'sovereign']) expect(canUseWeapon(c, id)).toBe(true);
    }
  });
});

describe('revolvers: mystery box', () => {
  it('the box pool never holds the Lodestar or anything the survivor cannot use', () => {
    for (const c of CHARACTER_IDS) {
      const pool = boxPool(c, []).map((w) => w.id);
      expect(pool).not.toContain('lodestar');
      expect(pool).toEqual(expect.arrayContaining(['drifter', 'undertaker', 'sovereign']));
      for (const id of pool) expect(canUseWeapon(c, id)).toBe(true);
      // weapons already held are not offered again
      expect(boxPool(c, ['drifter']).map((w) => w.id)).not.toContain('drifter');
    }
  });

  it('box rolls over many seeds offer the revolvers but never the Lodestar', () => {
    const seen = new Set<string>();
    for (const c of ['vega', 'kade'] as const) {
      for (let i = 0; i < 70; i++) {
        const sim = makeSim(c, 'box-' + c + '-' + i);
        const p = sim.players.get(1)!;
        atBox(sim, p);
        p.points = 100000;
        sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot });
        const w = sim.box.weapon;
        expect(w).not.toBe('lodestar');
        if (w !== 'skull') { expect(WEAPONS[w]).toBeTruthy(); expect(canUseWeapon(c, w)).toBe(true); }
        seen.add(w);
      }
    }
    expect([...seen]).toEqual(expect.arrayContaining(['drifter']));
  }, 60000);

  it('taking a box revolver gives a working weapon and emits the buy event (arsenal record)', () => {
    let sim: Simulation | null = null, offered = '';
    for (let i = 0; i < 400 && !REVOLVER_IDS.includes(offered as never); i++) {
      sim = makeSim('kade', 'take-' + i);
      const p = sim.players.get(1)!;
      atBox(sim, p);
      p.points = 100000;
      sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot });
      offered = sim.box.weapon;
    }
    expect(REVOLVER_IDS).toContain(offered as never);
    const p = sim!.players.get(1)!;
    run(sim!, 4.5, () => { p.hp = p.maxHp; });
    expect(sim!.box.state).toBe(BOX_OFFER);
    sim!.snapshot();
    sim!.handle(1, { t: 'use', kind: 'box', id: sim!.box.spot });
    const ev = sim!.snapshot().ev;
    expect(ev).toContainEqual(expect.objectContaining({ e: 'buy', what: 'box', item: offered }));
    const w = p.weapons.find((q) => q.id === offered)!;
    expect(w.mag).toBe(WEAPONS[offered].mag);
    expect(w.reserve).toBe(WEAPONS[offered].reserve);
  }, 60000);

  it('box-only and character-bound weapons are never sold on walls', () => {
    for (let i = 0; i < 40; i++) {
      const map = generateMap('walls-' + i);
      for (const wb of map.wallbuys) {
        expect(WEAPONS[wb.weapon].boxOnly, wb.weapon).toBeFalsy();
        expect(WEAPONS[wb.weapon].exclusive, wb.weapon).toBeUndefined();
      }
    }
  });
});

describe('revolvers: Vega exclusivity', () => {
  it('Vega spawns and respawns with the Lodestar', () => {
    const sim = makeSim('vega');
    const p = sim.players.get(1)!;
    expect(p.weapons.map((w) => w.id)).toEqual(['lodestar']);
    run(sim, 9);
    p.state = PS_DEAD; p.weapons = [];
    // next round start respawns the dead
    sim.toSpawn = 0;
    for (const e of [...sim.enemies]) e.hp = 0;
    sim.enemies.length = 0;
    run(sim, 25, () => { sim.enemies.length = 0; sim.toSpawn = 0; });
    expect(p.state).not.toBe(PS_DEAD);
    expect(p.weapons[0].id).toBe('lodestar');
  });

  it('nobody else can be given, buy or carry the Lodestar', () => {
    for (const c of CHARACTER_IDS.filter((x) => x !== 'vega')) {
      const sim = makeSim(c);
      const p = sim.players.get(1)!;
      const before = p.weapons.map((w) => w.id);
      expect(sim.giveWeapon(p, 'lodestar')).toBe(false);
      expect(p.weapons.map((w) => w.id)).toEqual(before);
    }
    const sim = makeSim('vega');
    const v = sim.players.get(1)!;
    expect(sim.giveWeapon(v, 'drifter')).toBe(true);
    expect(v.weapons.map((w) => w.id)).toContain('lodestar');
  });
});

describe('revolvers: models and rigs', () => {
  it('each revolver is its own model with a full mechanism', () => {
    const tris = new Set<number>();
    const actions = new Set<string>();
    for (const id of REVOLVER_IDS) {
      const m = buildWeapon(id, M, 0);
      expect(m.kind, id).toBe('revolver');
      const r = m.revolver!;
      expect(r, id).toBeTruthy();
      expect(r.rounds, id).toHaveLength(r.chambers);
      expect(m.hammer && m.trigger && m.cylinder, id).toBeTruthy();
      expect(m.handling, id).toBeTruthy();
      // moving parts actually move the parts of this clone
      if (r.action === 'swing') expect(r.crane, id).toBeTruthy();
      if (r.action === 'gate') expect(r.gate && r.ejRod, id).toBeTruthy();
      if (r.action === 'break') expect(r.breakTop && r.latch, id).toBeTruthy();
      for (const o of [r.crane, r.gate, r.breakTop, r.latch, r.ejector, r.ejRod, ...r.rounds]) if (o) expect(m.group.getObjectById(o.id), id).toBeTruthy();
      tris.add(m.tris);
      actions.add(r.action + '/' + r.load + '/' + r.draw);
    }
    expect(tris.size).toBe(4);
    expect(actions.size).toBe(4);
    expect(buildWeapon('sovereign', M, 0).revolver!.chambers).toBe(8);
  });
});

describe('revolvers: first-person animation', () => {
  const step = (a: RevolverAnim, seconds: number) => { let ej = 0; const cues: string[] = []; for (let t = 0; t < seconds; t += 1 / 60) { const P = a.update(1 / 60); ej += P.ejects; cues.push(...P.cues); } return { ej, cues }; };

  it('swing-out and top-break reloads empty the cylinder, throw every case and reload it', () => {
    for (const id of ['drifter', 'sovereign', 'lodestar']) {
      const m = buildWeapon(id, M, 0);
      const a = new RevolverAnim(m);
      a.startReload(2.2, m.revolver!.chambers);
      let hidden = false, ej = 0;
      const cues: string[] = [];
      for (let t = 0; t < 2.4; t += 1 / 60) {
        const P = a.update(1 / 60);
        ej += P.ejects; cues.push(...P.cues);
        if (m.revolver!.rounds.every((r) => !r.visible)) hidden = true;
      }
      expect(hidden, id).toBe(true);
      expect(ej, id).toBe(m.revolver!.chambers);
      expect(cues, id).toEqual(expect.arrayContaining(['open', 'close']));
      expect(m.revolver!.rounds.every((r) => r.visible), id).toBe(true);
      expect(a.reloading, id).toBe(false);
    }
  });

  it('the loading gate reloads one round at a time', () => {
    const m = buildWeapon('undertaker', M, 0);
    const a = new RevolverAnim(m);
    a.startReload(0.35 + 0.42 * 4, 4);
    const r = step(a, 0.35 + 0.42 * 4 + 0.1);
    expect(r.ej).toBe(4);
    expect(r.cues.filter((c) => c === 'round')).toHaveLength(4);
    expect(r.cues.filter((c) => c === 'index')).toHaveLength(4);
    expect(m.revolver!.rounds.every((o) => o.visible)).toBe(true);
  });

  it('single actions thumb the hammer back after a shot; double actions index the cylinder on the trigger', () => {
    const sa = buildWeapon('lodestar', M, 0), a = new RevolverAnim(sa);
    a.update(0.5);
    a.fire();
    a.update(1 / 60);
    expect(sa.hammer!.rotation.x).toBeLessThan(-0.3); // fell
    const r = step(a, 0.4);
    expect(r.cues).toContain('cock');
    expect(Math.abs(sa.hammer!.rotation.x)).toBeLessThan(1e-3); // cocked again
    const da = buildWeapon('drifter', M, 0), b = new RevolverAnim(da);
    b.fire();
    step(b, 0.5);
    expect(Math.abs(da.cylinder!.rotation.z)).toBeCloseTo(Math.PI / 3, 2);
  });

  it('the viewmodel drives revolvers without per-shot casings and plays every flourish', () => {
    const cam = new THREE.PerspectiveCamera();
    for (const id of REVOLVER_IDS) {
      const vm = new Viewmodel(M, cam, 'vega' as never);
      vm.setWeapon(id, 0);
      const idle = { ads: 0, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 };
      for (let i = 0; i < 30; i++) vm.update(1 / 60, idle);
      vm.fire(5, 5);
      for (let i = 0; i < 30; i++) vm.update(1 / 60, idle);
      expect(vm.takeEjects(), id).toBe(0);
      vm.inspect();
      for (let i = 0; i < 200; i++) vm.update(1 / 60, idle);
      const cues = vm.takeCues();
      expect(cues.length, id).toBeGreaterThan(0);
      vm.reload(2, false, 6);
      for (let i = 0; i < 150; i++) vm.update(1 / 60, idle);
      expect(vm.takeEjects(), id).toBeGreaterThan(0);
      // nothing in the pose went NaN
      vm.root.updateMatrixWorld(true);
      vm.root.traverse((o) => { expect(Number.isFinite(o.matrixWorld.elements[12]), id).toBe(true); });
    }
  });
});

describe('arsenal record (unlock persistence)', () => {
  const store = new Map<string, string>();
  const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  afterEach(() => { store.clear(); delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('records the first unlock, counts repeats and survives a reload of the page', () => {
    (globalThis as { localStorage?: unknown }).localStorage = ls;
    expect(loadArsenal()).toEqual({});
    expect(recordObtained('drifter', 1000)).toBe(true);
    expect(recordObtained('drifter', 2000)).toBe(false);
    expect(recordObtained('lodestar', 3000)).toBe(true);
    expect(recordObtained('ranger', 3000)).toBe(false); // not part of the collection
    const a = loadArsenal();
    expect(a.drifter).toEqual({ first: 1000, last: 2000, count: 2, source: 'box' });
    expect(a.lodestar).toMatchObject({ count: 1, source: 'character' });
    expect(a.ranger).toBeUndefined();
  });

  it('drops malformed or foreign entries', () => {
    expect(sanitizeArsenal(null)).toEqual({});
    expect(sanitizeArsenal('x')).toEqual({});
    const s = sanitizeArsenal({ drifter: { first: 5, count: 1 }, sovereign: { first: -1, count: 1 }, undertaker: { first: 1, count: 0 }, wasp: { first: 1, count: 1 }, lodestar: { first: 2, count: 3.7, source: 'box' } });
    expect(Object.keys(s).sort()).toEqual(['drifter', 'lodestar']);
    expect(s.drifter).toEqual({ first: 5, last: 5, count: 1, source: 'box' });
    expect(s.lodestar).toEqual({ first: 2, last: 2, count: 3, source: 'character' }); // source is never taken from the save
  });

  it('works without storage (private mode)', () => {
    expect(loadArsenal()).toEqual({});
    expect(recordObtained('sovereign')).toBe(true);
  });
});
