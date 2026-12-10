import type { WebSocket } from 'ws';
import { MAX_PLAYERS, SNAPSHOT_RATE, TICK_DT, TICK_RATE, type CharacterId } from '../shared/constants';
import type { ClientMsg, LobbyPlayer, MatchSettings, ServerMsg } from '../shared/protocol';
import { DEFAULT_MAP, isMapId, type MapId } from '../shared/maps';
import { randomSeedString } from '../shared/rng';
import { Simulation } from '../shared/sim/Simulation';

export interface Client {
  id: number;
  ws: WebSocket;
  name: string;
  character: CharacterId;
  room: Room | null;
  ready: boolean;
}

export class Room {
  readonly code: string;
  clients = new Map<number, Client>();
  host = -1;
  settings: MatchSettings = { seed: randomSeedString(), economy: 'individual', difficulty: 'normal' };
  sim: Simulation | null = null;
  private timer: NodeJS.Timeout | null = null;
  private snapAcc = 0;
  private overTimer = 0;
  private loaded = new Set<number>();
  private loadWait = 0;
  /** Seconds the server waits for slow clients to finish building the map before the match clock runs. */
  /** seconds the match clock waits for slow clients (first frame / shader compile on weak GPUs) */
  static LOAD_TIMEOUT = 45;
  onEmpty: (() => void) | null = null;

  constructor(code: string, map: MapId = DEFAULT_MAP) {
    this.code = code;
    // the map is the creator's choice, checked here too (never trusted as sent)
    this.settings.map = isMapId(map) ? map : DEFAULT_MAP;
  }

  get inGame() { return !!this.sim; }

  add(c: Client): string | null {
    if (this.inGame) return 'Partida já em andamento';
    if (this.clients.size >= MAX_PLAYERS) return 'Sala cheia (máx. 4 jogadores)';
    this.clients.set(c.id, c);
    c.room = this;
    c.ready = false;
    if (this.host < 0) this.host = c.id;
    this.broadcastLobby();
    return null;
  }

  remove(c: Client) {
    if (!this.clients.has(c.id)) return;
    this.clients.delete(c.id);
    c.room = null;
    if (this.sim) this.sim.removePlayer(c.id);
    if (this.host === c.id) this.host = this.clients.size ? [...this.clients.keys()][0] : -1;
    if (this.clients.size === 0) {
      this.stop();
      this.onEmpty?.();
      return;
    }
    if (!this.inGame) this.broadcastLobby();
  }

  handle(c: Client, m: ClientMsg) {
    switch (m.t) {
      case 'lobby':
        if (this.inGame) return;
        if (m.character) c.character = m.character;
        if (m.ready !== undefined) c.ready = m.ready;
        this.broadcastLobby();
        return;
      case 'settings':
        if (this.inGame || c.id !== this.host) return;
        {
          // only the known fields, each one valid, are taken (the map must be one the server has)
          const s = m.settings;
          if (typeof s.seed === 'string') this.settings.seed = s.seed;
          if (s.economy === 'shared' || s.economy === 'individual') this.settings.economy = s.economy;
          if (s.difficulty === 'normal' || s.difficulty === 'hard') this.settings.difficulty = s.difficulty;
          if (isMapId(s.map)) this.settings.map = s.map;
        }
        if (!this.settings.seed) this.settings.seed = randomSeedString();
        for (const o of this.clients.values()) if (o.id !== this.host) o.ready = false;
        this.broadcastLobby();
        return;
      case 'start': {
        if (this.inGame || c.id !== this.host) return;
        const notReady = [...this.clients.values()].filter((o) => o.id !== this.host && !o.ready);
        if (notReady.length) {
          this.send(c, { t: 'error', msg: 'Aguardando todos ficarem prontos' });
          return;
        }
        this.startMatch();
        return;
      }
      case 'leave':
        this.remove(c);
        return;
      case 'loaded':
        this.loaded.add(c.id);
        return;
      case 'ping':
        this.send(c, { t: 'pong', time: m.time });
        return;
      default:
        if (this.sim) this.sim.handle(c.id, m);
    }
  }

  private startMatch() {
    const players = [...this.clients.values()].map((c) => ({ id: c.id, name: c.name, character: c.character }));
    try {
      // a copy: the settings the match runs on (and that every client is sent) stay fixed while it runs
      this.sim = new Simulation({ ...this.settings }, players);
    } catch (err) {
      for (const c of this.clients.values()) this.send(c, { t: 'error', msg: 'Falha ao gerar mapa: ' + String(err) });
      return;
    }
    for (const c of this.clients.values()) this.send(c, { t: 'start', settings: { ...this.sim.settings }, you: c.id, players });
    this.snapAcc = 0;
    this.overTimer = 0;
    this.loaded.clear();
    this.loadWait = 0;
    this.timer = setInterval(() => this.tick(), 1000 / TICK_RATE);
  }

  private tick() {
    const sim = this.sim;
    if (!sim) return;
    // hold the match clock until every client has built the map (or the timeout passes)
    const loading = this.loadWait < Room.LOAD_TIMEOUT ? [...this.clients.keys()].filter((id) => !this.loaded.has(id)).length : 0;
    const waiting = loading > 0;
    if (waiting) this.loadWait += TICK_DT;
    else sim.step(TICK_DT);
    this.snapAcc += TICK_DT;
    if (this.snapAcc >= 1 / SNAPSHOT_RATE - 1e-6) {
      this.snapAcc = 0;
      const data = JSON.stringify((waiting ? { t: 'snap', s: sim.snapshot(), wait: loading } : { t: 'snap', s: sim.snapshot() }) satisfies ServerMsg);
      for (const c of this.clients.values()) if (c.ws.readyState === 1) c.ws.send(data);
    }
    if (sim.over) {
      this.overTimer += TICK_DT;
      if (this.overTimer > 4) {
        // back to lobby for another run
        this.stop();
        this.settings.seed = randomSeedString();
        for (const c of this.clients.values()) c.ready = false;
        this.broadcastLobby();
      }
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.sim = null;
  }

  broadcastLobby() {
    const players: LobbyPlayer[] = [...this.clients.values()].map((c) => ({ id: c.id, name: c.name, character: c.character, ready: c.ready || c.id === this.host }));
    for (const c of this.clients.values()) this.send(c, { t: 'lobby', code: this.code, host: this.host, you: c.id, players, settings: this.settings });
  }

  send(c: Client, m: ServerMsg) {
    if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m));
  }
}
