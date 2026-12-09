import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS, TICK_DT } from '../src/shared/constants';
import { WALLBUY_EXPANSION, WALLBUY_EXPANSION_SLOTS, generateMap } from '../src/shared/mapgen';
import { PHASE_ACTIVE, PROJ_KINDS } from '../src/shared/protocol';
import { explode, updateProjectiles } from '../src/shared/sim/combat';
import { Simulation } from '../src/shared/sim/Simulation';
import { EnemyType } from '../src/shared/enemies';
import {
  EXPANSION_IDS, FAMILY_LABEL, WEAPONS, actionCycle, boxPool, canUseWeapon, fireInterval, type WeaponDef, type WeaponFamily,
} from '../src/shared/weapons';
import { ARSENAL_IDS, arsenalSources } from '../src/client/arsenal';
import { Viewmodel } from '../src/client/render/Viewmodel';
import { WEAPON_LOD, buildWeapon, buildWorldWeapon } from '../src/client/render/weaponModels';

const std = () => new THREE.MeshStandardMaterial();
const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (t[k] = std())),
}) as never;

const D = (id: string) => WEAPONS[id];
/** Damage per second over a whole magazine including the reload (single loaders: one round at a time). */
const sustained = (d: WeaponDef) => (d.damage * d.pellets * d.mag) / (d.mag * fireInterval(d, 0) + (d.shellReload ? d.shellReload * d.mag : d.reload));

describe('arsenal expansion: definitions', () => {
  it('adds the 22 weapons of the request, grouped in the 11 families', () => {
    expect(EXPANSION_IDS.length).toBe(22);
    const byFamily: Record<string, string[]> = {};
    for (const id of EXPANSION_IDS) {
      const d = D(id);
      expect(d, id).toBeTruthy();
      expect(d.id).toBe(id);
      expect(d.family, id).toBeTruthy();
      expect(d.caliber, id).toBeTruthy();
      expect(d.variant, id).toBeTruthy();
      expect(d.tierNames.length, id).toBe(3);
      (byFamily[d.family!] ??= []).push(id);
    }
    expect(byFamily).toEqual({
      bazooka: ['bazooka'],
      hmg: ['bulwark', 'ravager'],
      sniper: ['huntsman', 'bastion', 'requiem'],
      shotgun: ['trench', 'ferryman', 'vanguard', 'deadwood'],
      rifle: ['garrison', 'talon'],
      repeater: ['frontier', 'pilgrim', 'goldcrest'],
      ak: ['ak47'], parafal: ['parafal'],
      smg: ['viper', 'hush', 'tempest'],
      scar: ['scar'], thompson: ['thompson'],
    });
    // the scrap line (12 improvised commons) is its own family, outside the expansion, and so is the experimental line (8 uncommons)
    expect(Object.keys(FAMILY_LABEL).filter((f) => f !== 'scrap' && f !== 'lab').sort()).toEqual(Object.keys(byFamily).sort() as WeaponFamily[]);
    // names are unique across the whole sheet
    const names = Object.values(WEAPONS).map((w) => w.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('rarities: rare / epic / legendary only, with the legendary at the top of its family', () => {
    const rarity = Object.fromEntries(EXPANSION_IDS.map((id) => [id, D(id).rarity]));
    expect(rarity).toEqual({
      bazooka: 'epic', bulwark: 'rare', ravager: 'epic', huntsman: 'rare', bastion: 'epic', requiem: 'legendary',
      trench: 'rare', ferryman: 'rare', vanguard: 'epic', deadwood: 'legendary', garrison: 'rare', talon: 'epic',
      frontier: 'rare', pilgrim: 'epic', goldcrest: 'legendary', ak47: 'epic', parafal: 'rare',
      viper: 'rare', hush: 'epic', tempest: 'legendary', scar: 'rare', thompson: 'rare',
    });
  });
});

describe('arsenal expansion: how each weapon is obtained', () => {
  it('every one is in the mystery box with a weight set by rarity; nobody owns one', () => {
    const weight = { rare: [7, 8], epic: [4, 5.5], legendary: [2.5, 2.5] } as const;
    for (const id of EXPANSION_IDS) {
      const d = D(id);
      const [lo, hi] = weight[d.rarity as keyof typeof weight];
      expect(d.boxWeight, id).toBeGreaterThanOrEqual(lo);
      expect(d.boxWeight, id).toBeLessThanOrEqual(hi);
      expect(d.exclusive, id).toBeUndefined();
      for (const c of CHARACTER_IDS) expect(canUseWeapon(c, id)).toBe(true);
    }
    for (const c of CHARACTER_IDS) {
      const pool = boxPool(c, []).map((w) => w.id);
      for (const id of EXPANSION_IDS) expect(pool).toContain(id);
    }
  });

  it('only the eight rare wall weapons carry a price; epics, legendaries and the bazooka are box-only', () => {
    expect([...WALLBUY_EXPANSION].sort()).toEqual(EXPANSION_IDS.filter((id) => D(id).wallCost).sort());
    for (const id of WALLBUY_EXPANSION) expect(D(id).rarity, id).toBe('rare');
    for (const id of ['bazooka', 'ravager', 'bastion', 'requiem', 'vanguard', 'deadwood', 'talon', 'pilgrim', 'goldcrest', 'ak47', 'hush', 'tempest']) {
      expect(D(id).wallCost, id).toBeUndefined();
    }
    // the obtain method stays configurable per weapon: the arsenal reads it from each definition
    for (const id of EXPANSION_IDS) {
      expect(ARSENAL_IDS).toContain(id);
      expect(arsenalSources(id)).toEqual(D(id).wallCost ? ['box', 'wall'] : ['box']);
    }
  });

  it('each map hangs at most three expansion weapons; the classic layout and the Marshal stay', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const map = generateMap('arsenal-walls-' + i);
      const ids = map.wallbuys.map((w) => w.weapon);
      const extra = ids.filter((w) => WALLBUY_EXPANSION.includes(w));
      expect(extra.length, 'seed ' + i).toBeLessThanOrEqual(WALLBUY_EXPANSION_SLOTS);
      expect(new Set(extra).size).toBe(extra.length);
      expect(ids.filter((w) => w === 'marshal').length, 'seed ' + i).toBe(1);
      for (const w of ids) expect(WEAPONS[w].wallCost, w).toBeGreaterThan(0);
      // nothing box-only ever goes on a wall
      for (const w of ids) if ((EXPANSION_IDS as readonly string[]).includes(w)) expect(WALLBUY_EXPANSION).toContain(w);
      extra.forEach((w) => seen.add(w));
    }
    expect([...seen].sort()).toEqual([...WALLBUY_EXPANSION].sort());
    // same seed, same map
    expect(generateMap('arsenal-walls-3').wallbuys).toEqual(generateMap('arsenal-walls-3').wallbuys);
  }, 30000);
});

describe('arsenal expansion: balance', () => {
  it('within each family the rarer weapon sustains more damage per second', () => {
    const order = { rare: 0, epic: 1, legendary: 2 } as const;
    const fams = new Set(EXPANSION_IDS.map((id) => D(id).family));
    for (const f of fams) {
      const ws = EXPANSION_IDS.map(D).filter((w) => w.family === f && w.rarity !== 'common');
      for (const a of ws) for (const b of ws) {
        if (order[a.rarity as keyof typeof order] < order[b.rarity as keyof typeof order]) expect(sustained(a), `${a.id} < ${b.id}`).toBeLessThan(sustained(b));
      }
    }
  });

  it('rares sit with the classic sheet; nothing in the box outruns it by more than the legendary margin', () => {
    const ref = sustained(D('ranger'));
    for (const id of EXPANSION_IDS) {
      const d = D(id);
      if (d.family === 'bazooka') continue;
      const r = sustained(d) / ref;
      if (d.rarity === 'rare') { expect(r, id).toBeGreaterThan(0.5); expect(r, id).toBeLessThan(1.25); }
      expect(r, id).toBeLessThan(2.2);
    }
  });

  it('the bazooka is an explosive specialist, not a replacement for conventional guns', () => {
    const b = D('bazooka');
    expect(b.projectile?.kind).toBe('rocket');
    expect(b.projectile!.splash).toBeGreaterThan(b.damage);
    expect(b.projectile!.radius).toBeGreaterThanOrEqual(5);
    expect(b.mag).toBe(1);
    expect(b.mag + b.reserve).toBeLessThanOrEqual(8);
    expect(b.reload).toBeGreaterThanOrEqual(3);
    // single-target damage over time far below an ordinary rifle
    expect(sustained(b)).toBeLessThan(sustained(D('ranger')) * 0.4);
    expect(b.moveMult).toBeLessThan(1);
  });

  it('hand-cycled actions never take longer than the gun\'s own fire interval', () => {
    for (const id of EXPANSION_IDS) {
      const d = D(id);
      for (let t = 0; t < 4; t++) expect(actionCycle(d, t, 0.82)).toBeLessThanOrEqual(fireInterval(d, t));
    }
  });
});

describe('arsenal expansion: the rocket in the simulation', () => {
  function setup() {
    const sim = new Simulation({ seed: 'rocket-seed', economy: 'individual', difficulty: 'normal' }, [{ id: 1, name: 'P1', character: 'kade' }]);
    sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(1)!;
    sim.giveWeapon(p, 'bazooka');
    p.slot = p.weapons.findIndex((w) => w.id === 'bazooka');
    p.fireClock = 0; // skip the raise delay of a freshly handed weapon
    return { sim, p };
  }

  it('firing launches one rocket projectile and empties the tube', () => {
    const { sim, p } = setup();
    const w = p.weapons[p.slot];
    expect(w.mag).toBe(1);
    sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: 0, dy: 0, dz: -1 });
    expect(w.mag).toBe(0);
    expect(sim.projectiles.length).toBe(1);
    expect(PROJ_KINDS[sim.projectiles[0].kind]).toBe('rocket');
    expect(sim.projectiles[0].weapon).toBe('bazooka');
  });

  it('the blast hurts every zombie in its radius and the shooter when too close', () => {
    const { sim, p } = setup();
    const x = p.x, y = p.y + 0.9, z = p.z;
    const near = sim.spawnEnemy(EnemyType.Common, undefined, true)!, far = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    near.x = x + 1.2; near.z = z; near.y = p.y;
    far.x = x + 40; far.z = z; far.y = p.y;
    const nearHp = near.hp, farHp = far.hp, hp = p.hp;
    explode(sim, x + 0.8, y, z, D('bazooka').projectile!.radius, D('bazooka').projectile!.splash, p, 'explosive', true);
    expect(near.hp < nearHp || !sim.enemies.includes(near)).toBe(true);
    expect(far.hp).toBe(farHp);
    expect(p.hp).toBeLessThan(hp);
    expect(hp - p.hp).toBeLessThanOrEqual(35); // self damage is capped
  });

  it('a rocket flying into a wall explodes there', () => {
    const { sim, p } = setup();
    sim.handle(1, { t: 'fire', slot: p.slot, ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: 1, dy: 0, dz: 0 });
    let exploded = false;
    for (let t = 0; t < 6 / TICK_DT && !exploded; t++) {
      sim.events.length = 0;
      updateProjectiles(sim, TICK_DT);
      if (sim.events.some((e) => e.e === 'explode')) exploded = true;
    }
    expect(exploded).toBe(true);
    expect(sim.projectiles.length).toBe(0);
  });
});

describe('arsenal expansion: models', () => {
  const box = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); };

  it('every weapon is its own detailed model with a muzzle and a firing control', () => {
    const sizes = new Map<string, string>();
    for (const id of EXPANSION_IDS) {
      const m = buildWeapon(id, M, 0);
      expect(m.tris, id).toBeGreaterThan(6000);
      expect(m.trigger, id).toBeTruthy();
      expect(m.muzzle.position.z, id).toBeLessThan(-0.2);
      const s = box(m.group);
      const key = [s.x, s.y, s.z].map((v) => v.toFixed(3)).join(',');
      expect(sizes.has(key), `${id} shares its silhouette with ${sizes.get(key)}`).toBe(false);
      sizes.set(key, id);
    }
  });

  it('moving parts match each mechanism', () => {
    const m = (id: string) => buildWeapon(id, M, 0);
    for (const id of ['frontier', 'goldcrest', 'deadwood']) { expect(m(id).kind, id).toBe('lever'); expect(m(id).lever, id).toBeTruthy(); expect(m(id).bolt, id).toBeTruthy(); }
    for (const id of ['trench', 'pilgrim']) { expect(m(id).kind, id).toBe('pump'); expect(m(id).pump, id).toBeTruthy(); }
    for (const id of ['huntsman', 'requiem']) { expect(m(id).kind, id).toBe('bolt'); expect(m(id).bolt, id).toBeTruthy(); }
    expect(m('requiem').long?.straightPull).toBe(true);
    expect(m('huntsman').long?.load).toBe('stripper');
    expect(m('garrison').long?.load).toBe('enbloc');
    expect(m('ferryman').kind).toBe('break');
    expect(m('ferryman').breech).toBeTruthy();
    expect(m('vanguard').kind).toBe('tubeAuto');
    expect(m('bazooka').kind).toBe('rocket');
    expect(m('bazooka').breech).toBeTruthy();
    expect(m('ravager').cover).toBeTruthy();
    expect(m('ak47').long?.magRock).toBeGreaterThan(0);
  });

  it('the bazooka tube is open at the muzzle', () => {
    const m = buildWeapon('bazooka', M, 0);
    m.group.updateWorldMatrix(true, true);
    const z = m.muzzle.position.z;
    const rc = new THREE.Raycaster(new THREE.Vector3(0, 0, z - 0.05), new THREE.Vector3(0, 0, 1), 0, 0.3);
    const hits = rc.intersectObject(m.group, true).filter((h) => (h.object as THREE.Mesh).visible && h.object.parent !== m.mag);
    // open bore with only the dark bore shade deep inside the muzzle (as on every gun of the game)
    expect(hits.length === 0 || hits[0].point.z > z + 0.025).toBe(true);
  });

  it('world models switch to a lighter level of detail with distance and vanish far away', () => {
    for (const id of EXPANSION_IDS) {
      const full = buildWeapon(id, M, 0), low = buildWeapon(id, M, 0, true);
      expect(low.tris, id).toBeLessThan(full.tris * 0.75);
      const { group } = buildWorldWeapon(id, M, 0);
      expect(group.levels.map((l) => l.distance)).toEqual([0, WEAPON_LOD.low, WEAPON_LOD.cull]);
    }
  });
});

describe('arsenal expansion: viewmodel animation', () => {
  const idle = { ads: 0, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 };
  function vmFor(id: string) {
    const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
    const vm = new Viewmodel(M, cam, 'kade');
    vm.setWeapon(id, 0);
    for (let i = 0; i < 60; i++) vm.update(1 / 60, idle);
    return { vm, m: (vm as unknown as { model: ReturnType<typeof buildWeapon> }).model };
  }
  function play(vm: Viewmodel, dur: number, each?: (t: number) => void) {
    const cues: string[] = [];
    let ejects = 0;
    for (let t = 0; t < dur; t += 1 / 120) { vm.update(1 / 120, idle); each?.(t); cues.push(...vm.takeCues().map(([, c]) => c)); ejects += vm.takeEjects(); }
    return { cues, ejects };
  }

  it('a lever gun works its lever after each shot and throws the case', () => {
    const { vm, m } = vmFor('frontier');
    const rest = m.lever!.rotation.x;
    vm.fire(D('frontier').recoil, 9);
    let open = 0;
    const r = play(vm, 0.7, () => { open = Math.max(open, Math.abs(m.lever!.rotation.x - rest)); });
    expect(open).toBeGreaterThan(0.4);
    expect(Math.abs(m.lever!.rotation.x - rest)).toBeLessThan(0.01);
    expect(r.ejects).toBe(1);
  });

  it('the double gun breaks open, extracts both shells and closes, with its sounds in order', () => {
    const { vm, m } = vmFor('ferryman');
    vm.fire(7, 1); play(vm, 0.4); vm.fire(7, 0); play(vm, 0.4);
    vm.setAmmo(0);
    vm.reload(D('ferryman').reload, false, 2);
    let broke = 0;
    const r = play(vm, D('ferryman').reload + 0.1, () => { broke = Math.max(broke, Math.abs(m.breech!.rotation.x)); });
    expect(broke).toBeGreaterThan(0.4);
    expect(Math.abs(m.breech!.rotation.x)).toBeLessThan(0.01);
    expect(r.cues).toEqual(['breakOpen', 'extract', 'shellGrab', 'shellIn', 'shellGrab', 'shellIn', 'breakClose']);
    expect(r.ejects).toBe(2);
  });

  it('the bazooka opens its venturi, takes a fresh rocket and locks; the tube is empty after the shot', () => {
    const { vm, m } = vmFor('bazooka');
    vm.fire(4.5, 0);
    play(vm, 0.3);
    vm.setAmmo(0);
    vm.update(1 / 60, idle);
    expect(m.mag!.visible).toBe(false);
    vm.reload(D('bazooka').reload, false, 1);
    const r = play(vm, D('bazooka').reload + 0.1);
    expect(r.cues).toEqual(['breechOpen', 'rocketIn', 'breechClose']);
    vm.setAmmo(1); // the server's reload result
    vm.update(1 / 60, idle);
    expect(m.mag!.visible).toBe(true);
  });

  it('single loaders call one sound per round going in', () => {
    for (const [id, rounds, cue] of [['goldcrest', 4, 'roundIn'], ['deadwood', 3, 'shellIn'], ['vanguard', 4, 'shellIn'], ['frontier', 3, 'roundIn']] as const) {
      const { vm } = vmFor(id);
      vm.reload(1.6, false, rounds);
      const r = play(vm, 1.7);
      expect(r.cues.filter((c) => c === cue).length, id).toBe(rounds);
    }
  });

  it('the en-bloc rifle pings its clip out on the last round', () => {
    const { vm } = vmFor('garrison');
    vm.fire(2.8, 0);
    const r = play(vm, 0.3);
    expect(r.cues).toContain('ping');
  });
});
