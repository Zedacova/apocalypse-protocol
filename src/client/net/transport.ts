import { TICK_DT } from '../../shared/constants';
import type { ClientMsg, MatchSettings, PlayerInfo, ServerMsg } from '../../shared/protocol';
import { Simulation } from '../../shared/sim/Simulation';

export interface Transport {
  readonly local: boolean;
  send(m: ClientMsg): void;
  onMessage: ((m: ServerMsg) => void) | null;
  onClose: ((reason: string) => void) | null;
  /** Called every frame by the game loop (local transport steps its simulation here). */
  update(dt: number, paused: boolean): void;
  close(): void;
}

/**
 * Solo play: the exact same authoritative Simulation the server runs, executed in the browser.
 * Messages are passed through the same validation path as online play.
 */
export class LocalTransport implements Transport {
  readonly local = true;
  onMessage: ((m: ServerMsg) => void) | null = null;
  onClose: ((reason: string) => void) | null = null;
  readonly sim: Simulation;
  private acc = 0;
  private queue: ClientMsg[] = [];

  constructor(settings: MatchSettings, player: PlayerInfo) {
    this.sim = new Simulation(settings, [player]);
  }

  start() {
    this.onMessage?.({ t: 'start', settings: this.sim.settings, you: [...this.sim.players.keys()][0], players: [...this.sim.players.values()].map((p) => ({ id: p.id, name: p.name, character: p.character })) });
    this.onMessage?.({ t: 'snap', s: this.sim.snapshot() });
  }

  send(m: ClientMsg) { this.queue.push(m); }

  update(dt: number, paused: boolean) {
    const pid = [...this.sim.players.keys()][0];
    if (paused) {
      // keep accepting look/pick inputs but freeze time
      this.queue = this.queue.filter((m) => m.t === 'pick');
      for (const m of this.queue) this.sim.handle(pid, m);
      this.queue = [];
      return;
    }
    for (const m of this.queue) this.sim.handle(pid, m);
    this.queue = [];
    this.acc += Math.min(dt, 0.25);
    let stepped = false;
    while (this.acc >= TICK_DT) {
      this.acc -= TICK_DT;
      this.sim.step(TICK_DT);
      stepped = true;
    }
    if (stepped) this.onMessage?.({ t: 'snap', s: this.sim.snapshot() });
  }

  close() { /* nothing */ }
}

/** Online play over WebSocket against the authoritative Node server. */
export class WsTransport implements Transport {
  readonly local = false;
  onMessage: ((m: ServerMsg) => void) | null = null;
  onClose: ((reason: string) => void) | null = null;
  onOpen: (() => void) | null = null;
  private ws: WebSocket;
  private outbox: string[] = [];
  rtt = 0;
  private pingTimer: ReturnType<typeof setInterval>;

  constructor(url?: string) {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_WS_URL;
    const u = url ?? env ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    this.ws = new WebSocket(u);
    this.ws.onopen = () => {
      for (const s of this.outbox) this.ws.send(s);
      this.outbox = [];
      this.onOpen?.();
    };
    this.ws.onmessage = (ev) => {
      let m: ServerMsg;
      try { m = JSON.parse(ev.data as string); } catch { return; }
      if (m.t === 'pong') { this.rtt = performance.now() - m.time; return; }
      this.onMessage?.(m);
    };
    this.ws.onclose = () => { clearInterval(this.pingTimer); this.onClose?.('Conexão com o servidor encerrada'); };
    this.ws.onerror = () => { /* onclose follows */ };
    this.pingTimer = setInterval(() => this.send({ t: 'ping', time: performance.now() }), 2000);
  }

  get open() { return this.ws.readyState === WebSocket.OPEN; }

  send(m: ClientMsg) {
    const s = JSON.stringify(m);
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(s);
    else if (this.ws.readyState === WebSocket.CONNECTING) this.outbox.push(s);
  }

  update() { /* network driven */ }

  close() {
    clearInterval(this.pingTimer);
    this.onClose = null;
    try { this.ws.close(); } catch { /* ignore */ }
  }
}
