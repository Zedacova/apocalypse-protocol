import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ClientMsg, ServerMsg } from '../src/shared/protocol';
import { startServer } from '../src/server/server';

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
    a.send({ t: 'loaded' });
    b.send({ t: 'loaded' });
    await b.wait((m) => m.t === 'snap' && m.s.time > 0.2);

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
});
