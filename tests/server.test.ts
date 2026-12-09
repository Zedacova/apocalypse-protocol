import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ClientMsg, ServerMsg } from '../src/shared/protocol';
import { startServer } from '../src/server/server';
import { LEG_R, Part } from '../src/shared/body';
import { EnemyType } from '../src/shared/enemies';
import { EF_BURN, EF_MARKED, EF_PAINT, EF_PAINT_SHIFT, ES_CHASE, HOLD_GRAB, HOLD_NONE, PHASE_ACTIVE } from '../src/shared/protocol';
import { CELL } from '../src/shared/constants';
import { partCapsule } from '../src/shared/sim/combat';
import { BOARD_FULL, enterPassage } from '../src/shared/sim/barricades';
import { BARRICADE } from '../src/shared/balance';
import type { GameEvent } from '../src/shared/protocol';

let srv: ReturnType<typeof startServer>;
const PORT = 18000 + Math.floor(Math.random() * 1000);

class TestClient {
  ws: WebSocket;
  msgs: ServerMsg[] = [];
  private waiters: { pred: (m: ServerMsg) => boolean; res: (m: ServerMsg) => void }[] = [];
  constructor() {
    this.ws = new WebSocket(`ws://localhost:${PORT}/ws`);
    this.ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as ServerMsg;
      this.msgs.push(m);
      this.waiters = this.waiters.filter((w) => { if (w.pred(m)) { w.res(m); return false; } return true; });
    });
  }
  open() { return new Promise<void>((r) => (this.ws.readyState === 1 ? r() : this.ws.once('open', () => r()))); }
  send(m: ClientMsg | Record<string, unknown>) { this.ws.send(JSON.stringify(m)); }
  wait<T extends ServerMsg>(pred: (m: ServerMsg) => boolean, ms = 4000): Promise<T> {
    const found = this.msgs.find(pred);
    if (found) return Promise.resolve(found as T);
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), ms);
      this.waiters.push({ pred, res: (m) => { clearTimeout(t); res(m as T); } });
    });
  }
  close() { this.ws.close(); }
}

beforeAll(() => { srv = startServer(PORT); });
afterAll(() => { srv.wss.close(); srv.http.close(); });

describe('multiplayer server', () => {
  it('creates a room, a second player joins by code, both ready up and start an authoritative match', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Alice', character: 'vega' });
    const lobbyA = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    expect(lobbyA.code).toMatch(/^[A-Z0-9]{5}$/);
    expect(lobbyA.host).toBe(lobbyA.you);

    b.send({ t: 'join', code: lobbyA.code.toLowerCase(), name: 'Bob', character: 'kade' });
    const lobbyB = await b.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby' && m.players.length === 2);
    expect(lobbyB.players.map((p) => p.name).sort()).toEqual(['Alice', 'Bob']);

    // host cannot start before everyone is ready
    a.send({ t: 'start' });
    await a.wait((m) => m.t === 'error');
    // non-host cannot change settings
    b.send({ t: 'settings', settings: { economy: 'shared' } });
    b.send({ t: 'lobby', character: 'marlow', ready: true });
    const ready = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby' && m.players.some((p) => p.name === 'Bob' && p.ready));
    expect(ready.settings.economy).toBe('individual');
    expect(ready.players.find((p) => p.name === 'Bob')!.character).toBe('marlow');

    a.send({ t: 'settings', settings: { seed: 'servertest', economy: 'shared' } });
    // settings change resets ready
    await a.wait((m) => m.t === 'lobby' && m.settings.seed === 'servertest');
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.settings.seed === 'servertest' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const startA = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    const startB = await b.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    expect(startA.settings.seed).toBe('servertest');
    expect(startA.players.length).toBe(2);
    expect(startA.you).not.toBe(startB.you);

    // snapshots arrive with both players
    const snap = await b.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap');
    expect(snap.s.players.length).toBe(2);
    expect(snap.s.eco).toBe('shared');
    // the match clock waits for every client to finish loading
    await new Promise((r) => setTimeout(r, 300));
    expect(b.msgs.filter((m) => m.t === 'snap').every((m) => m.t === 'snap' && m.s.time === 0)).toBe(true);
    // ...and tells the clients how many players are still loading
    expect((b.msgs.filter((m) => m.t === 'snap').at(-1) as Extract<ServerMsg, { t: 'snap' }>).wait).toBe(2);
    a.send({ t: 'loaded' });
    await b.wait((m) => m.t === 'snap' && m.wait === 1);
    await new Promise((r) => setTimeout(r, 200));
    expect(b.msgs.filter((m) => m.t === 'snap').every((m) => m.t === 'snap' && m.s.time === 0)).toBe(true);
    b.send({ t: 'loaded' });
    const go = await b.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap' && m.s.time > 0.2);
    expect(go.wait).toBeUndefined();

    // a third client cannot join a match in progress
    const c = new TestClient();
    await c.open();
    c.send({ t: 'join', code: lobbyA.code, name: 'Carl', character: 'ossian' });
    const err = await c.wait<Extract<ServerMsg, { t: 'error' }>>((m) => m.t === 'error');
    expect(err.msg).toMatch(/andamento/);
    c.close();

    // legit movement is accepted and replicated to the other player
    const meA = snap.s.players.find((p) => p.id === startA.you)!;
    a.send({ t: 'input', seq: 1, x: meA.x + 0.2, y: meA.y, z: meA.z, yaw: 1, pitch: 0, crouch: false, sprint: false, ads: false });
    await new Promise((r) => setTimeout(r, 250));
    const later = await b.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap' && m.s.players.some((p) => p.id === startA.you && p.ack === 1));
    const repl = later.s.players.find((p) => p.id === startA.you)!;
    expect(repl.x).toBeCloseTo(meA.x + 0.2, 2);
    expect(repl.yaw).toBeCloseTo(1, 2);

    // a forged message with points is rejected by validation (no crash, nothing changes)
    a.send({ t: 'points', n: 999999 });
    a.send('garbage' as unknown as Record<string, unknown>);

    // leaving removes the player from the running sim
    b.send({ t: 'leave' });
    const after = await a.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap' && m.s.players.length === 1, 3000);
    expect(after.s.players[0].id).toBe(startA.you);
    a.close(); b.close();
  }, 15000);

  it('validates localized damage on the server and replicates wounds and severed limbs to every client', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Ana', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Beto', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const start = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    await b.wait((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    // test fixture: one zombie standing in front of player A
    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(start.you)!;
    p.hp = p.maxHp = 1e9; p.ads = true; p.perks.add('steady');
    p.weapons.push({ id: 'longshot', tier: 0, mag: 99, reserve: 99 });
    p.slot = p.weapons.length - 1;
    const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    for (let ang = 0; ang < Math.PI * 2; ang += 0.2) {
      const x = p.x + Math.sin(ang) * 4.5, z = p.z + Math.cos(ang) * 4.5;
      if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 0.3, z)) { e.x = x; e.z = z; e.y = sim.world.floorAt(x, z); break; }
    }
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    e.state = ES_CHASE; e.speed = 0; e.runner = false; e.attackCd = 99; e.specialCd = 99; e.hp = e.maxHp = 1e5;

    // forged gore messages from a client are ignored: the client never decides damage
    b.send({ t: 'sever', id: e.id, pt: Part.ThighR });
    b.send({ t: 'wound', id: e.id, pt: Part.Head, lv: 3 });
    await new Promise((r) => setTimeout(r, 150));
    expect(e.severed).toBe(0);

    // A fires (over the network) at the right thigh: the server resolves the hit region
    const c = partCapsule(e, Part.ThighR)!;
    const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
    const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
    const l = Math.hypot(tx - ox, ty - oy, tz - oz);
    a.send({ t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });

    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const hasSever = (m: ServerMsg) => m.t === 'snap' && m.s.ev.some((v) => v.e === 'sever' && v.id === e.id && v.pt === Part.ThighR);
    const [sa, sb] = await Promise.all([a.wait<Snap>(hasSever), b.wait<Snap>(hasSever)]);
    for (const s of [sa, sb]) expect(s.s.ev.some((v) => v.e === 'wound' && v.id === e.id && v.pt === Part.ThighR)).toBe(true);
    // both clients see the same limb state in the authoritative snapshot
    const limb = (m: ServerMsg) => m.t === 'snap' && m.s.enemies.some((en) => en[0] === e.id && (en[10] & LEG_R) === LEG_R);
    const [la, lb] = await Promise.all([a.wait<Snap>(limb), b.wait<Snap>(limb)]);
    const ea = la.s.enemies.find((en) => en[0] === e.id)!, eb = lb.s.enemies.find((en) => en[0] === e.id)!;
    expect(ea[10]).toBe(eb[10]);
    expect(ea[11]).toBe(eb[11]);
    expect(ea[11]).toBeGreaterThan(0);
    a.close(); b.close();
  }, 15000);

  it('marks the same last five zombies for every player, and kills over the network update the marks on both', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Ana', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Beto', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const start = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    await b.wait((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    // fixture: the spawner is empty and six frozen zombies stand around player A
    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.round = 6; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(start.you)!;
    for (const q of sim.players.values()) { q.hp = q.maxHp = 1e9; }
    p.ads = true; p.perks.add('steady');
    p.weapons.push({ id: 'longshot', tier: 0, mag: 99, reserve: 99 });
    p.slot = p.weapons.length - 1;
    const zs: ReturnType<typeof sim.spawnEnemy>[] = [];
    for (let ang = 0; ang < Math.PI * 2 && zs.length < 6; ang += 0.15) {
      const x = p.x + Math.sin(ang) * 4.5, z = p.z + Math.cos(ang) * 4.5;
      if (!sim.world.lineOfSight(p.x, p.y + 1.6, p.z, x, p.y + 1.6, z)) continue;
      if (zs.some((q) => Math.hypot(q!.x - x, q!.z - z) < 1.4)) continue;
      const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
      e.x = x; e.z = z; e.y = sim.world.floorAt(x, z);
      e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
      e.state = ES_CHASE; e.speed = 0; e.runner = false; e.attackCd = 99; e.specialCd = 99;
      zs.push(e);
    }
    expect(zs.length).toBe(6);

    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const markedIn = (m: Snap) => m.s.enemies.filter((q) => (q[8] & EF_MARKED) !== 0).map((q) => q[0]).sort((x, y) => x - y);
    const fresh = (c: TestClient) => c.msgs.length;
    const snapAfter = (c: TestClient, from: number, pred: (m: Snap) => boolean) =>
      c.wait<Snap>((m) => m.t === 'snap' && c.msgs.indexOf(m) >= from && pred(m as Snap));
    const shootHead = (e: NonNullable<(typeof zs)[number]>) => {
      const c = partCapsule(e, Part.Head)!;
      const tx = (c[0] + c[3]) / 2, ty = (c[1] + c[4]) / 2, tz = (c[2] + c[5]) / 2;
      const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
      const l = Math.hypot(tx - ox, ty - oy, tz - oz);
      p.fireClock = 0;
      a.send({ t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
    };

    // six alive: nobody marked on either client
    let fa = fresh(a), fb = fresh(b);
    const six = (m: Snap) => m.s.enemies.length === 6;
    const [s6a, s6b] = await Promise.all([snapAfter(a, fa, six), snapAfter(b, fb, six)]);
    expect(markedIn(s6a)).toEqual([]);
    expect(markedIn(s6b)).toEqual([]);

    // A kills one over the network: the five left are marked, the same ids on both clients
    fa = fresh(a); fb = fresh(b);
    shootHead(zs[0]!);
    const five = (m: Snap) => m.s.enemies.length === 5;
    const [s5a, s5b] = await Promise.all([snapAfter(a, fa, five), snapAfter(b, fb, five)]);
    const alive5 = zs.slice(1).map((e) => e!.id).sort((x, y) => x - y);
    expect(markedIn(s5a)).toEqual(alive5);
    expect(markedIn(s5b)).toEqual(alive5);

    // one more: four marked, the dead one is gone from both
    fa = fresh(a); fb = fresh(b);
    shootHead(zs[1]!);
    const four = (m: Snap) => m.s.enemies.length === 4;
    const [s4a, s4b] = await Promise.all([snapAfter(a, fa, four), snapAfter(b, fb, four)]);
    const alive4 = zs.slice(2).map((e) => e!.id).sort((x, y) => x - y);
    expect(markedIn(s4a)).toEqual(alive4);
    expect(markedIn(s4b)).toEqual(alive4);
    // the kill was paid once, by the server, to the shooter only
    expect(s4a.s.players.find((q) => q.id === start.you)!.pts).toBe(s4b.s.players.find((q) => q.id === start.you)!.pts);
    a.close(); b.close();
  }, 15000);

  it('reports unknown room codes', async () => {
    const a = new TestClient();
    await a.open();
    a.send({ t: 'join', code: 'ZZZZZ', name: 'X', character: 'vega' });
    const e = await a.wait<Extract<ServerMsg, { t: 'error' }>>((m) => m.t === 'error');
    expect(e.msg).toMatch(/não encontrada/);
    a.close();
  });

  it('serves the health endpoint', async () => {
    const r = await fetch(`http://localhost:${PORT}/health`);
    expect(await r.text()).toBe('ok');
  });

  it('dances are decided by the server and replicated to every player with the same start time', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Dani', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Edu', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    await a.wait((m) => m.t === 'start');
    const startB = await b.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    const first = await a.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap' && m.s.time > 0.1);
    const bid = startB.you;
    const seen = (by: TestClient, pred: (p: Extract<ServerMsg, { t: 'snap' }>['s']['players'][number]) => boolean) =>
      by.wait<Extract<ServerMsg, { t: 'snap' }>>((m) => m.t === 'snap' && m.s.time > first.s.time && m.s.players.some((p) => p.id === bid && pred(p)), 3000);
    const mark = () => { a.msgs.length = 0; b.msgs.length = 0; };

    // B starts dance 2: A sees it, with the server's start time; B's own snapshot says the same
    mark();
    b.send({ t: 'emote', d: 2 });
    const onA = (await seen(a, (p) => p.emo === 2)).s.players.find((p) => p.id === bid)!;
    const onB = (await seen(b, (p) => p.emo === 2)).s.players.find((p) => p.id === bid)!;
    expect(onA.emt).toBeGreaterThan(0);
    expect(onB.emt).toBe(onA.emt);
    // forged values are refused and change nothing
    mark();
    for (const d of [9, -5, 1.5, 'x', null]) b.send({ t: 'emote', d });
    await new Promise((r) => setTimeout(r, 250));
    const still = (await seen(a, () => true)).s.players.find((p) => p.id === bid)!;
    expect(still.emo).toBe(2);
    expect(still.emt).toBe(onA.emt);
    // B shoots: the server ends the dance for everyone
    mark();
    const meB = first.s.players.find((p) => p.id === bid)!;
    b.send({ t: 'fire', slot: 0, ox: meB.x, oy: meB.y + 1.6, oz: meB.z, dx: 0, dy: 0, dz: -1 });
    await seen(a, (p) => p.emo === -1);
    // B dances again and walks off: ended too
    mark();
    b.send({ t: 'emote', d: 4 });
    const again = (await seen(a, (p) => p.emo === 4)).s.players.find((p) => p.id === bid)!;
    b.send({ t: 'input', seq: 50, x: again.x + 0.6, y: again.y, z: again.z, yaw: 0, pitch: 0, crouch: false, sprint: false, ads: false });
    await seen(a, (p) => p.emo === -1 && p.ack === 50);
    // B presses B to stop: nothing to stop; then dance 0 and stop explicitly
    mark();
    b.send({ t: 'emote', d: 0 });
    await seen(a, (p) => p.emo === 0);
    b.send({ t: 'emote', d: -1 });
    await seen(a, (p) => p.emo === -1);
    a.close(); b.close();
  }, 15000);

  it('barricades: the server owns their state, rebuilds and rewards, and every client sees the same planks', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Gil', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Hana', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const startA = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    const startB = await b.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.round = 3; sim.toSpawn = 1000; sim.spawnTimer = 1e9; sim.enemies.length = 0;
    for (const q of sim.players.values()) { q.hp = q.maxHp = 1e9; }
    const en = sim.map.entries.find((e) => e.room === sim.map.startRoom)!;
    const pa = sim.players.get(startA.you)!, pb = sim.players.get(startB.you)!;
    const place = (p: typeof pa, side: number) => {
      p.x = en.x + en.nx * 0.9 + en.nz * side; p.z = en.z + en.nz * 0.9 - en.nx * side; p.y = sim.map.floorH[en.cell];
    };
    place(pa, -0.4); place(pb, 0.4);
    const snapAfter = (c: TestClient, from: number, pred: (m: Snap) => boolean, ms = 4000) =>
      c.wait<Snap>((m) => m.t === 'snap' && c.msgs.indexOf(m) >= from && pred(m as Snap), ms);
    const barOf = (m: Snap) => { const i = m.s.bar.findIndex((v, k) => k % 2 === 0 && v === en.id); return i < 0 ? BOARD_FULL : m.s.bar[i + 1]; };

    // a zombie tears planks off on the server: both clients get the same health and the hit events
    const z = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    enterPassage(sim, z, en);
    z.hp = z.maxHp = 1e9;
    let fa = a.msgs.length, fb = b.msgs.length;
    const bhit = (m: Snap) => m.s.ev.some((e) => e.e === 'bhit' && e.id === en.id && e.z === z.id);
    const [ha, hb] = await Promise.all([snapAfter(a, fa, bhit, 8000), snapAfter(b, fb, bhit, 8000)]);
    expect(barOf(ha)).toBeLessThan(BOARD_FULL);
    expect(barOf(hb)).toBe(barOf(ha));
    // freeze the state: the zombie goes away, the damage stays
    sim.enemies.length = 0; sim.entryOccupants[en.id].length = 0;
    sim.barHp[en.id] = 200;
    fa = a.msgs.length; fb = b.msgs.length;
    const [sa, sb] = await Promise.all([snapAfter(a, fa, (m) => barOf(m) === 200), snapAfter(b, fb, (m) => barOf(m) === 200)]);
    expect(barOf(sa)).toBe(barOf(sb));

    // a forged client message cannot set health or pay itself: only the hold request exists
    b.send({ t: 'rebuild', id: en.id, hp: 600, pts: 99999 } as never);
    b.send({ t: 'bar', id: en.id, hp: 600 } as never);
    // both hold E together over the network
    const ptsA = pa.points, ptsB = pb.points;
    a.send({ t: 'rebuild', id: en.id });
    b.send({ t: 'rebuild', id: en.id });
    fa = a.msgs.length; fb = b.msgs.length;
    const [fullA, fullB] = await Promise.all([snapAfter(a, fa, (m) => barOf(m) === BOARD_FULL, 8000), snapAfter(b, fb, (m) => barOf(m) === BOARD_FULL, 8000)]);
    expect(barOf(fullA)).toBe(barOf(fullB));
    const fixesSeen = a.msgs.slice(fa).flatMap((m) => (m.t === 'snap' ? m.s.ev : [])).filter((e) => e.e === 'bfix' && e.id === en.id) as Extract<GameEvent, { e: 'bfix' }>[];
    expect(b.msgs.slice(fb).flatMap((m) => (m.t === 'snap' ? m.s.ev : [])).filter((e) => e.e === 'bfix' && e.id === en.id)).toEqual(fixesSeen);
    expect(fixesSeen.length).toBe(4);
    const byA = fixesSeen.filter((f) => f.p === pa.id).length, byB = fixesSeen.filter((f) => f.p === pb.id).length;
    expect(byA + byB).toBe(4);
    // each paid once, by the server, for exactly what they nailed; both clients agree
    expect(pa.points - ptsA).toBe(byA * BARRICADE.boardPoints);
    expect(pb.points - ptsB).toBe(byB * BARRICADE.boardPoints);
    const later = await snapAfter(b, b.msgs.length, () => true);
    expect(later.s.players.find((q) => q.id === pa.id)!.pts).toBe(pa.points);
    // holding on a full barricade pays nothing more
    a.send({ t: 'rebuild', id: en.id });
    await new Promise((r) => setTimeout(r, 1500));
    expect(pa.points - ptsA).toBe(byA * BARRICADE.boardPoints);
    a.close(); b.close();
  }, 20000);
  it('special infected: abilities run on the server and every client sees the same grab and scream', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Iara', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Joel', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const startA = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    const startB = await b.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.round = 12; sim.toSpawn = 1000; sim.spawnTimer = 1e9; sim.phaseT = 1e9; sim.enemies.length = 0;
    for (const q of sim.players.values()) { q.hp = q.maxHp = 1e9; }
    const pa = sim.players.get(startA.you)!, pb = sim.players.get(startB.you)!;
    // a clear stretch of floor in the start room
    const r = sim.map.rooms[sim.map.startRoom];
    let L: { x: number; z: number } | null = null;
    for (let cz = r.y + r.h - 1; cz >= r.y && !L; cz--) for (let cx = r.x; cx < r.x + r.w - 1 && !L; cx++) {
      const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL;
      const c = sim.world.cellAt(x + 1.8, z);
      if (sim.world.blocked[c] || sim.map.navBlock[c] || sim.map.navBlock[sim.world.cellAt(x, z)]) continue;
      if ([0.4, 1.2].every((h) => sim.world.lineOfSight(x, h, z, x + 1.8, h, z))) L = { x, z };
    }
    expect(L).toBeTruthy();
    pa.x = L!.x; pa.z = L!.z; pa.y = sim.world.floorAt(pa.x, pa.z);
    pb.x = L!.x - 1.2; pb.z = L!.z; pb.y = pa.y;
    const snapAfter = (c: TestClient, from: number, pred: (m: Snap) => boolean, ms = 6000) =>
      c.wait<Snap>((m) => m.t === 'snap' && c.msgs.indexOf(m) >= from && pred(m as Snap), ms);

    // the Desmembrado grabs survivor A: both clients get the grab and see A held by it
    const d = sim.spawnEnemy(EnemyType.Dismembered, { x: L!.x + 1.8, z: L!.z }, true)!;
    d.x = L!.x + 1.8; d.z = L!.z; d.state = ES_CHASE; d.target = pa.id; d.specialCd = 0; d.hp = d.maxHp = 1e9;
    let fa = a.msgs.length, fb = b.msgs.length;
    const grabbed = (m: Snap) => m.s.players.some((q) => q.id === pa.id && q.hold === HOLD_GRAB && q.hb === d.id);
    const [ga, gb] = await Promise.all([snapAfter(a, fa, grabbed), snapAfter(b, fb, grabbed)]);
    expect(ga.s.players.find((q) => q.id === pa.id)!.hb).toBe(gb.s.players.find((q) => q.id === pa.id)!.hb);
    const evA = a.msgs.slice(fa).flatMap((m) => (m.t === 'snap' ? m.s.ev : [])).filter((e) => e.e === 'grab');
    const evB = b.msgs.slice(fb).flatMap((m) => (m.t === 'snap' ? m.s.ev : [])).filter((e) => e.e === 'grab');
    expect(evA.length).toBeGreaterThan(0);
    expect(evB).toEqual(evA);
    // a held client cannot walk away by sending positions: the server owns where it is
    const hx = pa.x;
    a.send({ t: 'input', seq: 1000, x: pa.x - 1, y: pa.y, z: pa.z, yaw: 0, pitch: 0, crouch: false, sprint: false, ads: false } as never);
    await new Promise((res) => setTimeout(res, 150));
    expect(Math.abs(pa.x - hx)).toBeLessThan(0.3);
    // it lets go on its own (limited hold): both clients see it
    const free = (m: Snap) => m.s.players.some((q) => q.id === pa.id && q.hold === HOLD_NONE);
    fa = a.msgs.length; fb = b.msgs.length;
    await Promise.all([snapAfter(a, fa, free), snapAfter(b, fb, free)]);
    sim.enemies.length = 0;

    // a Gritador screams: one scream event for both, deafness carried in the snapshot
    const g = sim.spawnEnemy(EnemyType.Screamer, { x: L!.x + 1.8, z: L!.z }, true)!;
    g.x = L!.x + 1.8; g.z = L!.z; g.state = ES_CHASE; g.target = pa.id; g.specialCd = 0; g.hp = g.maxHp = 1e9;
    fa = a.msgs.length; fb = b.msgs.length;
    const screamed = (m: Snap) => m.s.ev.some((e) => e.e === 'scream' && e.id === g.id);
    const [sa, sb] = await Promise.all([snapAfter(a, fa, screamed), snapAfter(b, fb, screamed)]);
    expect(sa.s.ev.find((e) => e.e === 'scream')).toEqual(sb.s.ev.find((e) => e.e === 'scream'));
    const deaf = await snapAfter(b, b.msgs.indexOf(sb), (m) => (m.s.players.find((q) => q.id === pa.id)!.df ?? 0) > 0.3);
    expect(deaf.s.players.find((q) => q.id === pb.id)!.df).toBeGreaterThan(0);
    a.close(); b.close();
  }, 20000);

  it('scrap projectiles over the network: every client sees each paint capsule land once, the same cloud and the same paint on the creature', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Ana', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Beto', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const start = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    await b.wait((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(start.you)!;
    for (const q of sim.players.values()) q.hp = q.maxHp = 1e9;
    p.weapons.push({ id: 'paint', tier: 0, mag: 40, reserve: 160 });
    p.slot = p.weapons.length - 1;
    const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    for (let ang = 0; ang < Math.PI * 2; ang += 0.2) {
      const x = p.x + Math.sin(ang) * 5, z = p.z + Math.cos(ang) * 5;
      if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 1, z)) { e.x = x; e.z = z; e.y = sim.world.floorAt(x, z); break; }
    }
    e.state = ES_CHASE; e.speed = 0; e.runner = false; e.attackCd = 99; e.specialCd = 99; e.hp = e.maxHp = 1e5;

    // three capsules at the chest, sent by A over the network
    const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
    const tx = e.x, ty = e.y + 1.2, tz = e.z, l = Math.hypot(tx - ox, ty - oy, tz - oz);
    for (let i = 0; i < 3; i++) {
      a.send({ t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
      await new Promise((r) => setTimeout(r, 180));
    }
    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const painted = (m: ServerMsg) => m.t === 'snap' && (m.s.clouds?.length ?? 0) > 0 && m.s.enemies.some((en) => en[0] === e.id && (en[8] & EF_PAINT) !== 0);
    const [sa, sb] = await Promise.all([a.wait<Snap>(painted, 5000), b.wait<Snap>(painted, 5000)]);
    await new Promise((r) => setTimeout(r, 600));
    // each capsule's landing reaches each client exactly once, and both clients got the same set
    const impacts = (c: TestClient) => c.msgs.flatMap((m) => (m.t === 'snap' ? m.s.ev : [])).filter((v) => v.e === 'pimpact').map((v) => (v as { id: number }).id);
    const ia = impacts(a), ib = impacts(b);
    expect(ia.length).toBeGreaterThanOrEqual(1);
    expect(new Set(ia).size).toBe(ia.length);
    expect([...ia].sort()).toEqual([...ib].sort());
    // the same cloud (id, colour) and the same paint colour on the creature for both
    expect(sa.s.clouds!.map((c) => [c[0], c[6]])).toEqual(sb.s.clouds!.map((c) => [c[0], c[6]]));
    const fa = sa.s.enemies.find((en) => en[0] === e.id)![8], fb = sb.s.enemies.find((en) => en[0] === e.id)![8];
    expect((fa >> EF_PAINT_SHIFT) & 3).toBe((fb >> EF_PAINT_SHIFT) & 3);
    a.close(); b.close();
  }, 15000);

  it('experimental guns over the network: one flame cone per pull and one charge per press reach every client, with the same burning creatures', async () => {
    const a = new TestClient();
    const b = new TestClient();
    await Promise.all([a.open(), b.open()]);
    a.send({ t: 'create', name: 'Ana', character: 'vega' });
    const lobby = await a.wait<Extract<ServerMsg, { t: 'lobby' }>>((m) => m.t === 'lobby');
    b.send({ t: 'join', code: lobby.code, name: 'Beto', character: 'kade' });
    await a.wait((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'lobby', ready: true });
    await a.wait((m) => m.t === 'lobby' && m.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const start = await a.wait<Extract<ServerMsg, { t: 'start' }>>((m) => m.t === 'start');
    await b.wait((m) => m.t === 'start');
    a.send({ t: 'loaded' }); b.send({ t: 'loaded' });
    await a.wait((m) => m.t === 'snap' && m.s.time > 0.1);

    const sim = srv.rooms.get(lobby.code)!.sim!;
    sim.phase = PHASE_ACTIVE; sim.toSpawn = 0; sim.enemies.length = 0;
    const p = sim.players.get(start.you)!;
    for (const q of sim.players.values()) q.hp = q.maxHp = 1e9;
    p.weapons.push({ id: 'incinerator', tier: 0, mag: 100, reserve: 300 }, { id: 'railgun', tier: 0, mag: 5, reserve: 30 });
    p.slot = p.weapons.length - 2;
    const e = sim.spawnEnemy(EnemyType.Common, undefined, true)!;
    for (let ang = 0; ang < Math.PI * 2; ang += 0.2) {
      const x = p.x + Math.sin(ang) * 3, z = p.z + Math.cos(ang) * 3;
      if (sim.world.lineOfSight(p.x, p.y + 1.5, p.z, x, p.y + 1, z)) { e.x = x; e.z = z; e.y = sim.world.floorAt(x, z); break; }
    }
    e.state = ES_CHASE; e.speed = 0; e.runner = false; e.attackCd = 99; e.specialCd = 99; e.hp = e.maxHp = 1e5;

    // four pulls of the incinerator at the creature, sent by A
    const ox = p.x, oy = p.y + sim.eyeHeight(p), oz = p.z;
    const tx = e.x, ty = e.y + 1.1, tz = e.z, l = Math.hypot(tx - ox, ty - oy, tz - oz);
    const fire = () => a.send({ t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
    for (let i = 0; i < 4; i++) { fire(); await new Promise((r) => setTimeout(r, 130)); }
    type Snap = Extract<ServerMsg, { t: 'snap' }>;
    const burning = (m: ServerMsg) => m.t === 'snap' && m.s.enemies.some((en) => en[0] === e.id && (en[8] & EF_BURN) !== 0);
    await Promise.all([a.wait<Snap>(burning, 5000), b.wait<Snap>(burning, 5000)]);

    // then the magnetic cannon: press (charge on) once, hold, fire
    a.send({ t: 'switch', slot: p.weapons.length - 1 });
    await new Promise((r) => setTimeout(r, 700));
    a.send({ t: 'charge', on: true });
    await new Promise((r) => setTimeout(r, 1000));
    fire();
    await new Promise((r) => setTimeout(r, 500));

    const evs = (c: TestClient) => c.msgs.flatMap((m) => (m.t === 'snap' ? m.s.ev : []));
    const shots = (c: TestClient, w: string) => evs(c).filter((v) => v.e === 'shot' && v.w === w).length;
    for (const c of [a, b]) {
      // exactly one cone event per incinerator shot, each listing the creature, and one charge on
      const cones = evs(c).filter((v) => v.e === 'cone') as Extract<ServerMsg, { t: 'snap' }>['s']['ev'];
      expect(cones.length).toBe(shots(c, 'incinerator'));
      expect(cones.length).toBeGreaterThanOrEqual(1);
      for (const v of cones) expect((v as { ids: number[] }).ids).toContain(e.id);
      expect(evs(c).filter((v) => v.e === 'charge' && v.on).length).toBe(1);
      expect(shots(c, 'railgun')).toBe(1);
    }
    // the same shots, in the same order, for both players
    const seq = (c: TestClient) => evs(c).filter((v) => v.e === 'shot' || v.e === 'cone' || v.e === 'charge').map((v) => v.e);
    expect(seq(a)).toEqual(seq(b));
    a.close(); b.close();
  }, 20000);
});
