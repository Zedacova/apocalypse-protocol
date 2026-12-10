import {
  BASE_HP, BLEEDOUT_TIME, CELL, CHARACTER_IDS, CROUCH_EYE_HEIGHT, DOWNED_EYE_HEIGHT, DOWNED_SPEED, EYE_HEIGHT, INTERACT_RANGE,
  MAX_ALIVE_ENEMIES, MAX_WEAPONS, POINTS, REVIVE_RANGE, REVIVE_TIME, ROGUELITE_EVERY, SPRINT_SPEED, roundClearBonus,
} from '../constants';
import { DIFFICULTY, GAITS, HORDE, SPECIALS, SPEED, aliveCap, lateSpeedMult, pickGait, specialCap } from '../balance';
import { ENEMY_DEFS, ENEMY_TYPES, EnemyType, SPECIAL_TYPES, enemyHealth, isBossRound, roundEnemyCount, spawnInterval } from '../enemies';
import { isGallery, type MapData, type SpawnerDef } from '../mapgen';
import { buildMatchMap } from '../maps';
import { FlowField } from '../nav';
import { PERKS } from '../perks';
import {
  BOX_IDLE, BOX_MOVING, BOX_OFFER, BOX_ROLLING, EF_MARKED, ES_SPAWN, PAP_IDLE, PAP_READY, PAP_WORKING, PHASE_ACTIVE, PHASE_INTERMISSION, PHASE_OVER,
  PHASE_PREGAME, POWERUP_KINDS, PS_ALIVE, PS_DEAD, PS_DOWNED,
  type BoxSnap, type ClientMsg, type GameEvent, type MatchSettings, type PapSnap, type PlayerInfo, type PlayerSnap, type Snapshot,
} from '../protocol';
import { Rng, hashSeed } from '../rng';
import { UPGRADES, UPGRADE_IDS, UPGRADE_RARITY_WEIGHT } from '../upgrades';
import { MAX_GRENADES, MYSTERY_BOX_COST, TIER_COST, WEAPONS, ammoCost, boxPool, canUseWeapon, startingWeapon, tierMag, tierReserve, type WeaponDef } from '../weapons';
import { World } from '../world';
import { PARTS, PART_COUNT, packWounds } from '../body';
import { enemyFlags, updateEnemies } from './ai';
import { doFire, doGrenade, doMelee, killEnemy, updateClouds, updateProjectiles } from './combat';
import type { SimCloud, SimEnemy, SimPlayer, SimPowerup, SimProjectile } from './types';
import { DANCE_LEASH, NO_DANCE, STOPS_DANCE, validDance } from '../dances';
import { BOARD_FULL, assignSlots, enterPassage, pickEntry, setRebuild, updateRebuilds } from './barricades';
import { lightMap, releaseHold, updateSpecialWorld } from './specials';

const REBUILD_STOPS = new Set<ClientMsg['t']>(['fire', 'reload', 'switch', 'use', 'melee', 'grenade', 'emote']);
const PREGAME_TIME = 8;
const INTERMISSION_TIME = 12;
const BOX_ROLL_TIME = 4.2;
const BOX_OFFER_TIME = 10;
const BOX_MOVE_TIME = 6;
const PAP_WORK_TIME = 4;
const PAP_READY_TIME = 20;

export class Simulation {
  readonly map: MapData;
  readonly world: World;
  readonly settings: MatchSettings;
  readonly rng: Rng;
  time = 0;
  tick = 0;
  players = new Map<number, SimPlayer>();
  enemies: SimEnemy[] = [];
  projectiles: SimProjectile[] = [];
  /** areas of the scrap and experimental lines: paint clouds, gas clouds, acid puddles (by `kind`) */
  clouds: SimCloud[] = [];
  powerups: SimPowerup[] = [];
  fields = new Map<number, FlowField>();
  fieldTimer = 0;
  nextId = 1;
  round = 0;
  phase = PHASE_PREGAME;
  phaseT = PREGAME_TIME;
  toSpawn = 0;
  spawnTimer = 0;
  powerupsThisRound = 0;
  bossAlive = false;
  bossCount = 0;
  teamPoints = POINTS.startPoints;
  zoneOpen = new Set<number>();
  destroyed: number[] = [];
  secretHp: number[];
  /** health of every barricade (index = map.entries), BOARD_FULL when intact */
  barHp: number[];
  /** zombies inside each entry passage, in arrival order (rebuilt every tick by assignSlots) */
  entryOccupants: SimEnemy[][];
  entryQueue = 0;
  /**
   * Window maps (Escola): every entry is a window in an outer wall with campus outside it. Zombies never appear in
   * them: they come in from the edges of the campus and walk up (each window has its own flow field to its outside
   * cell), or hunt the survivors out on the campus.
   */
  readonly windowMode: boolean;
  /** zombies walking to each window (rebuilt every tick by assignSlots) */
  entryClaims: number[];
  private approachFields = new Map<number, FlowField>();
  buffs = { double: 0, insta: 0 };
  box: BoxSnap;
  boxRolls = 0;
  pap: PapSnap = { state: PAP_IDLE, t: 0, owner: -1, weapon: '', tier: 0 };
  events: GameEvent[] = [];
  hazards: { x: number; z: number; r: number; t: number; dmg: number }[] = [];
  startTime = 0; // time when round 1 began
  endTime = 0;
  over = false;
  private roundStallTimer = 0;
  private forceBruteAt = -1;
  /** creatures that make their debut this round: each is guaranteed to show up once, mid-round */
  private forcedIntro: { type: EnemyType; at: number }[] = [];
  /** how bright every map cell is (0..1), from the map's lamps: the Espectro stalks the dark cells */
  light: Float32Array;
  /** Inchado corpses about to burst (seconds left on the fuse) */
  bursts: { x: number; y: number; z: number; t: number }[] = [];
  /** toxic clouds left by burst Inchados (snapshot `gas`) */
  toxic: { id: number; x: number; y: number; z: number; r: number; t: number; tick: number }[] = [];

  constructor(settings: MatchSettings, players: PlayerInfo[]) {
    this.settings = settings;
    this.map = buildMatchMap(settings);
    this.world = new World(this.map);
    this.rng = new Rng(hashSeed(settings.seed + ':sim'));
    this.zoneOpen.add(this.map.zoneOfRoom[this.map.startRoom]);
    this.secretHp = this.map.secrets.map(() => 500);
    this.barHp = this.map.entries.map(() => BOARD_FULL);
    this.entryOccupants = this.map.entries.map(() => []);
    this.windowMode = this.map.entries.length > 0 && this.map.entries.every((en) => en.out !== undefined);
    this.entryClaims = this.map.entries.map(() => 0);
    this.box = { spot: this.rng.int(0, this.map.boxSpots.length - 1), state: BOX_IDLE, t: 0, weapon: '', owner: -1, uses: 0 };
    this.light = lightMap(this);
    players.forEach((p, i) => this.addPlayer(p, i));
  }

  get shared() { return this.settings.economy === 'shared'; }

  addPlayer(info: PlayerInfo, index = this.players.size) {
    const [sx, sz] = this.map.playerStarts[index % this.map.playerStarts.length];
    const character = CHARACTER_IDS.includes(info.character) ? info.character : 'vega';
    const p: SimPlayer = {
      id: info.id, name: info.name, character, connected: true,
      x: sx, y: this.world.floorAt(sx, sz), z: sz, yaw: 0, pitch: 0, crouch: false, sprint: false, ads: false,
      lastInputTime: 0, seq: 0, corr: 0,
      hp: BASE_HP, maxHp: BASE_HP, state: PS_ALIVE, bleed: 0, reviveProgress: 0, reviver: -1, reviveTarget: -1, selfRevive: 0,
      points: POINTS.startPoints,
      weapons: [this.makeWeapon(startingWeapon(character), 0, {})], slot: 0, reloadUntil: 0, reloadStart: 0, fireClock: 0, spray: 0, lastShot: -99, lastDamage: -99,
      perks: new Set(), upgrades: {}, grenades: 2, nextMelee: 0, nextGrenade: 0,
      choices: null, pendingPicks: 0, relicClaimed: false, lastStandUsed: false,
      emote: NO_DANCE, emoteStart: 0, emoteX: 0, emoteY: 0, emoteZ: 0,
      rebuild: -1, rebuildT: 0, rebuildPaid: 0,
      deaf: 0, hold: 0, holdBy: -1,
      stats: { kills: 0, headshots: 0, damage: 0, earned: 0, downs: 0, revives: 0, shots: 0, hits: 0 },
    };
    this.players.set(p.id, p);
  }

  removePlayer(id: number) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    p.state = PS_DEAD;
    this.events.push({ e: 'msg', text: `${p.name} desconectou` });
    this.players.delete(id);
    this.fields.delete(id);
    this.checkGameOver();
  }

  makeWeapon(id: string, tier: number, upgrades: Record<string, number>) {
    const def = WEAPONS[id];
    const am = 1 + 0.3 * (upgrades.ammo ?? 0);
    return { id, tier, mag: tierMag(def, tier, am), reserve: tierReserve(def, tier, am) };
  }

  // ------------------------------------------------------------------ economy
  pointsOf(p: SimPlayer) { return this.shared ? this.teamPoints : p.points; }
  spend(p: SimPlayer, n: number): boolean {
    if (this.pointsOf(p) < n) {
      this.events.push({ e: 'deny', p: p.id, why: 'Pontos insuficientes' });
      return false;
    }
    if (this.shared) this.teamPoints -= n; else p.points -= n;
    return true;
  }
  give(p: SimPlayer, n: number, show = true) {
    let amt = n;
    if (this.buffs.double > 0) amt *= 2;
    amt = Math.round(amt * (1 + 0.2 * (p.upgrades.greed ?? 0)));
    if (this.shared) this.teamPoints += amt; else p.points += amt;
    p.stats.earned += amt;
    if (show) this.events.push({ e: 'pts', p: p.id, n: amt });
    return amt;
  }

  // ------------------------------------------------------------------ messages
  handle(pid: number, msg: ClientMsg) {
    const p = this.players.get(pid);
    if (!p || this.over || !msg || typeof msg !== 'object') return;
    // anything that uses hands or weapons ends a dance
    if (p.emote !== NO_DANCE && STOPS_DANCE.has(msg.t) && !(msg.t === 'revive' && msg.target < 0)) this.stopEmote(p);
    // hands are busy nailing planks: anything else done with them lets go of the barricade
    if (p.rebuild >= 0 && REBUILD_STOPS.has(msg.t)) { p.rebuild = -1; p.rebuildT = 0; }
    switch (msg.t) {
      case 'input': return this.onInput(p, msg);
      case 'emote': return this.onEmote(p, msg.d);
      case 'rebuild': return setRebuild(this, p, msg.id);
      case 'fire': return doFire(this, p, msg);
      case 'reload': return this.startReload(p);
      case 'switch': return this.switchWeapon(p, msg.slot);
      case 'use': return this.onUse(p, msg.kind, msg.id);
      case 'melee': return doMelee(this, p, msg.dx, msg.dz);
      case 'grenade': return doGrenade(this, p, msg);
      case 'revive':
        p.reviveTarget = typeof msg.target === 'number' ? msg.target : -1;
        return;
      case 'pick': return this.pickUpgrade(p, msg.index);
      case 'charge': return this.onCharge(p, msg.on === true);
    }
  }

  /** The held weapon starts / stops charging (magnetic cannon): checked at fire, relayed so others see the coils. */
  private onCharge(p: SimPlayer, on: boolean) {
    const w = p.weapons[p.slot];
    const def = w && WEAPONS[w.id];
    if (!def?.charge) return;
    if (on && (p.state !== PS_ALIVE || p.reloadUntil > 0 || w.mag <= 0)) on = false;
    const was = (p.chargeAt ?? -1) >= 0;
    if (on === was) return;
    p.chargeAt = on ? this.time : -1;
    this.events.push({ e: 'charge', p: p.id, on });
  }

  private onEmote(p: SimPlayer, d: unknown) {
    if (d === NO_DANCE) return this.stopEmote(p);
    if (!validDance(d) || p.state !== PS_ALIVE) return;
    this.cancelReload(p);
    p.emote = d;
    p.emoteStart = this.time;
    p.emoteX = p.x; p.emoteY = p.y; p.emoteZ = p.z;
  }

  stopEmote(p: SimPlayer) { p.emote = NO_DANCE; }

  private onInput(p: SimPlayer, m: Extract<ClientMsg, { t: 'input' }>) {
    if (![m.x, m.y, m.z, m.yaw, m.pitch].every(Number.isFinite)) return;
    p.seq = m.seq | 0;
    p.yaw = m.yaw;
    p.pitch = Math.max(-1.55, Math.min(1.55, m.pitch));
    p.crouch = !!m.crouch; p.sprint = !!m.sprint; p.ads = !!m.ads;
    if (p.state === PS_DEAD) return;
    // held by a creature: the survivor still aims (and shoots) but the creature owns the position
    if (p.hold) { p.lastInputTime = this.time; return; }
    // movement validation: clients predict their own movement; the server bounds it.
    const dt = Math.max(0.05, Math.min(1, this.time - p.lastInputTime));
    p.lastInputTime = this.time;
    const speedMult = (p.perks.has('swift') ? 1.15 : 1) * (1 + 0.08 * (p.upgrades.speed ?? 0));
    const maxSpeed = (p.state === PS_DOWNED ? DOWNED_SPEED + 0.5 : SPRINT_SPEED * speedMult * 1.3) + 1.0;
    const dx = m.x - p.x, dz = m.z - p.z;
    const horiz = Math.hypot(dx, dz);
    const allowed = maxSpeed * dt + 0.35;
    const probe = { x: m.x, y: m.y, z: m.z };
    this.world.collide(probe, 0.3, 1.0);
    const inWall = Math.hypot(probe.x - m.x, probe.z - m.z) > 0.2;
    const floor = this.world.floorAt(m.x, m.z);
    const badY = m.y < floor - 0.6 || m.y > floor + 6;
    if (horiz > allowed || inWall || badY) {
      p.corr++;
      return;
    }
    p.x = m.x; p.y = m.y; p.z = m.z;
    // walking away, jumping, sprinting or aiming ends a dance
    if (p.emote !== NO_DANCE && (Math.hypot(p.x - p.emoteX, p.z - p.emoteZ) > DANCE_LEASH || Math.abs(p.y - p.emoteY) > DANCE_LEASH || p.sprint || p.ads)) this.stopEmote(p);
  }

  startReload(p: SimPlayer) {
    const w = p.weapons[p.slot];
    if (!w || p.state === PS_DEAD || this.time < p.reloadUntil) return;
    const def = WEAPONS[w.id];
    const magSize = tierMag(def, w.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
    if (w.mag >= magSize || w.reserve <= 0) return;
    const t = this.reloadTime(p, def, w.mag);
    p.reloadStart = this.time;
    p.reloadUntil = this.time + t;
  }

  reloadTime(p: SimPlayer, def: WeaponDef, mag: number): number {
    let t = def.reload;
    if (def.shellReload) {
      const w = p.weapons[p.slot];
      const magSize = tierMag(def, w.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
      t = 0.35 + def.shellReload * Math.min(magSize - mag, w.reserve);
    }
    if (p.perks.has('quick')) t *= 0.5;
    t /= 1 + 0.2 * (p.upgrades.reload ?? 0);
    return t;
  }

  finishReload(p: SimPlayer) {
    const w = p.weapons[p.slot];
    if (!w) return;
    const def = WEAPONS[w.id];
    const magSize = tierMag(def, w.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
    const need = Math.min(magSize - w.mag, w.reserve);
    w.mag += need;
    w.reserve -= need;
    p.reloadUntil = 0;
  }

  /** Cancels reload; tube-fed guns keep the shells already loaded. */
  cancelReload(p: SimPlayer) {
    if (p.reloadUntil <= 0) return;
    const w = p.weapons[p.slot];
    if (w) {
      const def = WEAPONS[w.id];
      if (def.shellReload) {
        const scale = (p.perks.has('quick') ? 0.5 : 1) / (1 + 0.2 * (p.upgrades.reload ?? 0));
        const loaded = Math.floor(((this.time - p.reloadStart) / scale - 0.35) / def.shellReload);
        const magSize = tierMag(def, w.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
        const n = Math.max(0, Math.min(loaded, magSize - w.mag, w.reserve));
        w.mag += n; w.reserve -= n;
      }
    }
    p.reloadUntil = 0;
  }

  switchWeapon(p: SimPlayer, slot: number) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= p.weapons.length || slot === p.slot) return;
    this.cancelReload(p);
    p.slot = slot;
    p.fireClock = Math.max(p.fireClock, this.time + 0.3);
    if ((p.chargeAt ?? -1) >= 0) { p.chargeAt = -1; this.events.push({ e: 'charge', p: p.id, on: false }); }
  }

  maxWeapons(p: SimPlayer) { return MAX_WEAPONS + (p.upgrades.mule ? 1 : 0); }

  /** Puts a weapon in the player's hands. Refuses weapons bound to another survivor. */
  giveWeapon(p: SimPlayer, id: string, tier = 0): boolean {
    if (!canUseWeapon(p.character, id)) return false;
    const w = this.makeWeapon(id, tier, p.upgrades);
    this.cancelReload(p);
    const existing = p.weapons.findIndex((q) => q.id === id);
    if (existing >= 0) { p.weapons[existing] = w; p.slot = existing; return true; }
    if (p.weapons.length < this.maxWeapons(p)) {
      p.weapons.push(w);
      p.slot = p.weapons.length - 1;
    } else {
      p.weapons[p.slot] = w;
    }
    p.fireClock = Math.max(p.fireClock, this.time + 0.4);
    return true;
  }

  private near(p: SimPlayer, x: number, z: number, extra = 0) {
    return Math.hypot(p.x - x, p.z - z) <= INTERACT_RANGE + extra;
  }

  private onUse(p: SimPlayer, kind: string, id: number) {
    if (p.state !== PS_ALIVE || !Number.isInteger(id)) return;
    const m = this.map;
    switch (kind) {
      case 'door': {
        const d = m.doors[id];
        if (!d || this.world.doorOpen[id] || !this.near(p, d.x, d.z, d.width / 2)) return;
        if (!this.spend(p, d.cost)) return;
        this.world.openDoor(id);
        this.zoneOpen.add(m.zoneOfRoom[d.a]);
        this.zoneOpen.add(m.zoneOfRoom[d.b]);
        this.events.push({ e: 'door', id, p: p.id });
        return;
      }
      case 'wall': {
        const wb = m.wallbuys[id];
        if (!wb || !this.near(p, wb.x, wb.z) || !this.zoneOpen.has(m.zoneOfRoom[wb.room])) return;
        const def = WEAPONS[wb.weapon];
        if (!def || def.boxOnly || !canUseWeapon(p.character, wb.weapon)) return;
        const owned = p.weapons.find((w) => w.id === wb.weapon);
        if (owned) {
          const full = tierReserve(def, owned.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
          if (owned.reserve >= full) { this.events.push({ e: 'deny', p: p.id, why: 'Munição cheia' }); return; }
          if (!this.spend(p, ammoCost(def, owned.tier))) return;
          owned.reserve = full;
          this.events.push({ e: 'buy', p: p.id, what: 'ammo', item: wb.weapon });
        } else {
          if (def.wallRound && this.round < def.wallRound) {
            this.events.push({ e: 'deny', p: p.id, why: `Disponível a partir da rodada ${def.wallRound}` });
            return;
          }
          if (!this.spend(p, def.wallCost ?? 1500)) return;
          this.giveWeapon(p, wb.weapon);
          this.events.push({ e: 'buy', p: p.id, what: 'weapon', item: wb.weapon });
        }
        return;
      }
      case 'perk': {
        const spot = m.perks[id];
        if (!spot || !this.near(p, spot.useX, spot.useZ, 0.5) || !this.zoneOpen.has(m.zoneOfRoom[spot.room])) return;
        if (p.perks.has(spot.perk)) { this.events.push({ e: 'deny', p: p.id, why: 'Você já possui esta vantagem' }); return; }
        if (!this.spend(p, PERKS[spot.perk].cost)) return;
        this.grantPerk(p, spot.perk);
        this.events.push({ e: 'buy', p: p.id, what: 'perk', item: spot.perk });
        return;
      }
      case 'relic': {
        const r = m.relic;
        if (!r || id !== 0 || !this.near(p, r.useX, r.useZ, 0.5) || p.relicClaimed) return;
        const secret = m.secrets.find((s) => s.secretRoom === r.room);
        if (!secret || !this.world.secretOpen[secret.id]) return;
        p.relicClaimed = true;
        const missing = Object.keys(PERKS).filter((k) => !p.perks.has(k));
        if (missing.length) {
          const perk = this.rng.pick(missing);
          this.grantPerk(p, perk);
          this.events.push({ e: 'buy', p: p.id, what: 'relic', item: perk });
        } else {
          this.give(p, 3000);
        }
        p.pendingPicks++;
        this.offerChoices(p);
        return;
      }
      case 'box': return this.useBox(p, id);
      case 'pap': return this.usePap(p);
    }
  }

  grantPerk(p: SimPlayer, perk: string) {
    p.perks.add(perk);
    if (perk === 'vitality') { p.maxHp = 250; p.hp = 250; }
  }

  private useBox(p: SimPlayer, spot: number) {
    const b = this.box;
    if (spot !== b.spot) return;
    const s = this.map.boxSpots[spot];
    if (!this.near(p, s.useX, s.useZ, 0.5) || !this.zoneOpen.has(this.map.zoneOfRoom[s.room])) return;
    if (b.state === BOX_IDLE) {
      if (!this.spend(p, MYSTERY_BOX_COST)) return;
      b.state = BOX_ROLLING; b.t = BOX_ROLL_TIME; b.owner = p.id; b.uses++;
      this.boxRolls++;
      // after a few uses, the box may flee to another spot
      if (this.boxRolls >= 5 && this.map.boxSpots.length > 1 && this.rng.chance(0.16)) {
        b.weapon = 'skull';
        this.boxRolls = 0;
      } else {
        // only weapons this survivor can actually use (character-bound weapons never come out of the box)
        const pool = boxPool(p.character, p.weapons.map((q) => q.id));
        b.weapon = this.rng.weighted(pool, (w) => w.boxWeight).id;
      }
      this.events.push({ e: 'boxroll', spot, p: p.id });
    } else if (b.state === BOX_OFFER && b.owner === p.id && b.weapon !== 'skull') {
      if (!this.giveWeapon(p, b.weapon)) return;
      this.events.push({ e: 'buy', p: p.id, what: 'box', item: b.weapon });
      b.state = BOX_IDLE; b.owner = -1; b.weapon = '';
    }
  }

  private usePap(p: SimPlayer) {
    const s = this.map.pap;
    if (!this.near(p, s.useX, s.useZ, 0.5) || !this.zoneOpen.has(this.map.zoneOfRoom[s.room])) return;
    const pap = this.pap;
    if (pap.state === PAP_IDLE) {
      const w = p.weapons[p.slot];
      if (!w) return;
      if (w.tier >= 3) { this.events.push({ e: 'deny', p: p.id, why: 'Arma no nível máximo' }); return; }
      if (!this.spend(p, TIER_COST[w.tier])) return;
      this.cancelReload(p);
      p.weapons.splice(p.slot, 1);
      p.slot = Math.max(0, Math.min(p.slot, p.weapons.length - 1));
      pap.state = PAP_WORKING; pap.t = PAP_WORK_TIME; pap.owner = p.id; pap.weapon = w.id; pap.tier = w.tier + 1;
      this.events.push({ e: 'pap', p: p.id, tier: pap.tier });
    } else if (pap.state === PAP_READY && pap.owner === p.id) {
      if (!this.giveWeapon(p, pap.weapon, pap.tier)) return;
      this.events.push({ e: 'buy', p: p.id, what: 'pap', item: pap.weapon });
      pap.state = PAP_IDLE; pap.owner = -1; pap.weapon = '';
    }
  }

  // ------------------------------------------------------------------ roguelite
  offerChoices(p: SimPlayer) {
    if (p.choices || p.pendingPicks <= 0) return;
    const avail = UPGRADE_IDS.filter((id) => (p.upgrades[id] ?? 0) < UPGRADES[id].max);
    const picks: string[] = [];
    while (picks.length < 3 && picks.length < avail.length) {
      const c = this.rng.weighted(avail.filter((a) => !picks.includes(a)), (id) => UPGRADE_RARITY_WEIGHT[UPGRADES[id].rarity]);
      picks.push(c);
    }
    p.choices = picks.length ? picks : null;
  }

  private pickUpgrade(p: SimPlayer, index: number) {
    if (!p.choices || !Number.isInteger(index) || index < 0 || index >= p.choices.length) return;
    const id = p.choices[index];
    p.upgrades[id] = (p.upgrades[id] ?? 0) + 1;
    p.choices = null;
    p.pendingPicks = Math.max(0, p.pendingPicks - 1);
    if (id === 'ammo') {
      // grow magazines/reserves immediately
      for (const w of p.weapons) {
        const def = WEAPONS[w.id];
        w.reserve = Math.max(w.reserve, tierReserve(def, w.tier, 1 + 0.3 * p.upgrades.ammo));
      }
    }
    this.events.push({ e: 'pick', p: p.id, up: id });
    this.offerChoices(p);
  }

  // ------------------------------------------------------------------ damage to players
  damagePlayer(p: SimPlayer, dmg: number, fx: number, fz: number) {
    if (p.state !== PS_ALIVE || this.over) return;
    let d = dmg * Math.pow(0.88, p.upgrades.armor ?? 0);
    d *= DIFFICULTY[this.settings.difficulty].damage;
    p.hp -= d;
    p.lastDamage = this.time;
    this.events.push({ e: 'hurt', p: p.id, dmg: Math.round(d), fx, fz });
    if (p.hp <= 0) this.downPlayer(p);
  }

  downPlayer(p: SimPlayer) {
    p.rebuild = -1; p.rebuildT = 0;
    if (p.hold) {
      const holder = this.enemies.find((e) => e.id === p.holdBy);
      if (holder) releaseHold(this, holder);
    }
    p.hp = 0;
    p.stats.downs++;
    p.state = PS_DOWNED;
    p.bleed = BLEEDOUT_TIME;
    p.reviveProgress = 0;
    p.reviver = -1;
    this.stopEmote(p);
    this.cancelReload(p);
    // lose perks (keep roguelite upgrades)
    p.perks.clear();
    p.maxHp = BASE_HP;
    // downed players fight with their pistol
    const pistol = p.weapons.findIndex((w) => WEAPONS[w.id].category === 'pistol');
    if (pistol >= 0) p.slot = pistol;
    if (p.upgrades.laststand && !p.lastStandUsed) {
      p.lastStandUsed = true;
      p.selfRevive = 4;
    }
    this.events.push({ e: 'down', p: p.id });
    this.checkGameOver();
  }

  revive(p: SimPlayer, by: SimPlayer | null) {
    p.state = PS_ALIVE;
    p.hp = Math.round(p.maxHp * 0.6);
    p.bleed = 0; p.reviveProgress = 0; p.reviver = -1; p.selfRevive = 0;
    p.lastDamage = this.time;
    this.events.push({ e: 'revived', p: p.id, by: by ? by.id : p.id });
    if (by && by !== p) { by.stats.revives++; this.give(by, POINTS.revive); }
  }

  checkGameOver() {
    if (this.over) return;
    const ps = [...this.players.values()];
    if (ps.length === 0) { this.endGame(); return; }
    const anyUp = ps.some((p) => p.state === PS_ALIVE || (p.state === PS_DOWNED && p.selfRevive > 0));
    if (!anyUp) this.endGame();
  }

  endGame() {
    if (this.over) return;
    this.over = true;
    this.phase = PHASE_OVER;
    this.endTime = this.time;
    this.events.push({ e: 'over' });
  }

  // ------------------------------------------------------------------ main loop
  step(dt: number) {
    if (this.over) { this.time += dt; this.tick++; return; }
    this.time += dt;
    this.tick++;
    this.updatePhase(dt);
    this.updatePlayers(dt);
    updateRebuilds(this, dt);
    this.updateFields(dt);
    updateEnemies(this, dt);
    updateProjectiles(this, dt);
    updateClouds(this, dt);
    updateSpecialWorld(this, dt);
    this.updatePowerups(dt);
    this.updateMachines(dt);
    if (this.buffs.double > 0) this.buffs.double = Math.max(0, this.buffs.double - dt);
    if (this.buffs.insta > 0) this.buffs.insta = Math.max(0, this.buffs.insta - dt);
  }

  private updatePhase(dt: number) {
    this.phaseT -= dt;
    if (this.phase === PHASE_PREGAME || this.phase === PHASE_INTERMISSION) {
      if (this.phaseT <= 0) this.startRound(this.round + 1);
      return;
    }
    if (this.phase !== PHASE_ACTIVE) return;
    // spawning
    const alive = this.enemies.length;
    const cap = Math.min(MAX_ALIVE_ENEMIES, aliveCap(this.round, this.players.size));
    this.spawnTimer -= dt;
    if (this.toSpawn > 0 && alive < cap && this.spawnTimer <= 0) {
      if (this.spawnEnemy(this.pickSpawnType())) {
        this.toSpawn--;
        this.spawnTimer = spawnInterval(this.round) * (0.6 + this.rng.next() * 0.8) / Math.sqrt(Math.max(1, this.players.size));
      } else {
        this.spawnTimer = 0.5;
      }
    }
    if (this.toSpawn <= 0 && this.enemies.length === 0) {
      this.endRound();
    }
    // anti-stall: if the last few enemies linger, make them sprint
    if (this.toSpawn <= 0 && this.enemies.length <= 3) {
      this.roundStallTimer += dt;
      if (this.roundStallTimer > SPEED.stallTime) for (const e of this.enemies) { e.runner = true; e.speed = Math.max(e.speed, SPEED.stallSpeed); }
    } else this.roundStallTimer = 0;
  }

  startRound(n: number) {
    this.round = n;
    if (n === 1) this.startTime = this.time;
    this.phase = PHASE_ACTIVE;
    this.phaseT = 0;
    this.powerupsThisRound = 0;
    const pc = Math.max(1, this.players.size);
    this.toSpawn = roundEnemyCount(n, pc);
    const boss = isBossRound(n);
    if (boss) this.toSpawn = Math.round(this.toSpawn * 0.4);
    this.spawnTimer = 2;
    this.forceBruteAt = !boss && n >= 10 && n % 5 === 0 ? Math.floor(this.toSpawn / 2) : -1;
    // a creature's debut round always shows it once, spread over the round (after the first wave of commons)
    const debut = boss ? [] : SPECIAL_TYPES.filter((t) => ENEMY_DEFS[t].introRound === n);
    this.forcedIntro = debut.map((type, i) => ({ type, at: Math.floor(this.toSpawn * (0.7 - 0.25 * i / Math.max(1, debut.length))) }));
    // respawn dead players
    for (const p of this.players.values()) {
      p.rebuildPaid = 0;
      if (p.state === PS_DEAD) {
        const alive = [...this.players.values()].find((q) => q.state === PS_ALIVE);
        const [sx, sz] = alive ? [alive.x, alive.z] : this.map.playerStarts[0];
        p.x = sx; p.z = sz; p.y = this.world.floorAt(sx, sz);
        p.corr++;
        p.state = PS_ALIVE; p.hp = BASE_HP; p.maxHp = BASE_HP;
        p.weapons = [this.makeWeapon(startingWeapon(p.character), 0, p.upgrades)]; p.slot = 0;
        p.grenades = 2;
        this.events.push({ e: 'respawn', p: p.id });
      }
      if (p.state === PS_ALIVE) p.grenades = Math.min(MAX_GRENADES, p.grenades + 2);
    }
    this.events.push({ e: 'round', n, boss });
    if (boss) {
      const ok = this.spawnEnemy(EnemyType.Boss);
      if (ok) this.bossAlive = true;
    }
  }

  private endRound() {
    this.phase = PHASE_INTERMISSION;
    this.phaseT = INTERMISSION_TIME;
    this.events.push({ e: 'roundEnd', n: this.round });
    // clearing the round pays everyone still in the match (into the team purse when the economy is shared)
    const bonus = roundClearBonus(this.round);
    for (const p of this.players.values()) if (p.state !== PS_DEAD) this.give(p, bonus);
    if (this.round % ROGUELITE_EVERY === 0) {
      for (const p of this.players.values()) {
        p.pendingPicks++;
        this.offerChoices(p);
      }
    }
  }

  private pickSpawnType(): EnemyType {
    const r = this.round;
    const count = (t: EnemyType) => { let n = 0; for (const e of this.enemies) if (e.type === t) n++; return n; };
    // round 10 always brings a brute
    if (this.forceBruteAt >= 0 && this.toSpawn <= this.forceBruteAt) { this.forceBruteAt = -1; return EnemyType.Brute; }
    // a creature's debut: it shows up once, guaranteed
    const intro = this.forcedIntro.findIndex((f) => this.toSpawn <= f.at);
    if (intro >= 0) {
      const t = this.forcedIntro[intro].type;
      this.forcedIntro.splice(intro, 1);
      if (count(t) < this.specialLimit(t)) return t;
    }
    let uncommon = 0, special = 0;
    for (const e of this.enemies) {
      const k = ENEMY_DEFS[e.type].rarity;
      if (k === 'uncommon') uncommon++; else if (k === 'special') special++;
    }
    const A = SPECIALS.alive;
    const extra = Math.floor((this.players.size - 1) / 2);
    const uncommonRoom = uncommon < Math.min(A.uncommonMax, 2 + Math.max(0, Math.floor((r - 5) / 5))) + extra;
    const specialRoom = special < Math.min(A.specialMax + 2, 1 + Math.max(0, Math.floor((r - 10) / 8))) + extra;
    return this.rng.weighted(ENEMY_TYPES, (t) => {
      const d = ENEMY_DEFS[t];
      if (d.weight <= 0 || r < d.introRound || t === EnemyType.Boss) return 0;
      if (t === EnemyType.Brute && count(EnemyType.Brute) >= HORDE.bruteMaxBase + Math.floor((r - d.introRound) / HORDE.bruteEvery)) return 0;
      if (t === EnemyType.Common) return d.weight;
      if (d.rarity) {
        if (d.rarity === 'uncommon' ? !uncommonRoom : !specialRoom) return 0;
        if (count(t) >= this.specialLimit(t)) return 0;
        // rare at first, gradually more frequent (never more than the commons)
        return d.weight * Math.min(1.5, 0.35 + (r - d.introRound) * 0.07);
      }
      return d.weight * Math.min(1.6, 0.6 + (r - d.introRound) * 0.08);
    });
  }

  /** How many of one uncommon/special creature may be alive at once (balance.ts specialCap). */
  specialLimit(t: EnemyType): number {
    const d = ENEMY_DEFS[t];
    if (!d.rarity) return Infinity;
    return specialCap(d.rarity, this.round, d.introRound, this.players.size);
  }

  /**
   * Spawns a creature. Regular zombies come in through a barricaded entry near `near` (or the survivors);
   * `inside` puts it straight on the floor at `near` instead (the boss's summoned minions, test setups);
   * the boss appears in the largest open room.
   */
  spawnEnemy(type: EnemyType, near?: { x: number; z: number }, inside = false): SimEnemy | null {
    // window maps: every creature (the boss too) comes from out on the campus, out of sight
    const campus = this.windowMode && !inside ? this.campusOrigin(near) : null;
    if (this.windowMode && !inside && !campus) return null;
    const viaEntry = !campus && !inside && type !== EnemyType.Boss && this.map.entries.length > 0;
    const en = viaEntry ? pickEntry(this, near) : null;
    if (viaEntry && !en) return null;
    const at = inside ? this.insideSpot(near) : null;
    const sp = campus ? campus.from : viaEntry ? null : at ?? this.pickSpawner(near) ?? this.bossSpot();
    if (!sp && !en) return null;
    const def = ENEMY_DEFS[type];
    const r = this.round;
    // every number comes from balance.ts, applied exactly once here
    const hp = enemyHealth(type, r, this.settings.difficulty, this.players.size, this.bossCount);
    if (type === EnemyType.Boss) this.bossCount++;
    let speed: number, runner = true;
    if (type === EnemyType.Common) {
      const g = GAITS[pickGait(r, this.rng.next())];
      speed = this.rng.range(g.min, g.max);
      runner = g !== GAITS.walker;
    } else speed = this.rng.range(def.speedMin, def.speedMax);
    speed = Math.min(SPEED.cap, speed * lateSpeedMult(r) * DIFFICULTY[this.settings.difficulty].speed);
    const o = sp ?? { x: en!.x, z: en!.z, nx: en!.nx, nz: en!.nz, cell: en!.cell };
    const cx = (o.cell % this.map.w + 0.5) * CELL, cz = (Math.floor(o.cell / this.map.w) + 0.5) * CELL;
    const e: SimEnemy = {
      id: this.nextId++, type, x: o.x + o.nx * 0.2, y: this.world.floorAt(cx, cz), z: o.z + o.nz * 0.2,
      vx: 0, vy: 0, vz: 0, yaw: Math.atan2(o.nx, o.nz), hp, maxHp: hp, state: ES_SPAWN, stateT: 0, target: -1,
      speed, runner, crawling: false, flags: 0,
      attackCd: 0, specialCd: 2 + this.rng.next() * 3, grounded: true, spawnX: cx, spawnZ: cz, lastProgress: this.time, bestDist: Infinity,
      side: this.rng.chance(0.5) ? 1 : -1, phase: 1, ox: o.x, oz: o.z, leapTx: 0, leapTz: 0, invuln: 0, stagger: 0, dead: false, anim: this.rng.int(0, 255),
      partHp: PARTS.map((d) => d.hp * hp), partHits: new Array(PART_COUNT).fill(0), wound: new Array(PART_COUNT).fill(0),
      severed: 0, critMask: 0, headGone: 0, fallDur: 0, lastPart: -1,
      entry: -1, slot: 99, queue: 0, tearPlayer: -1, goal: -1,
      surf: 0, lure: 0, tx: 0, tz: 0, holdP: -1, holdT: 0, abilityHp: 0, recover: 0,
    };
    if (en) enterPassage(this, e, en);
    if (at) { e.x = e.ox = e.spawnX = at.x; e.z = e.oz = e.spawnZ = at.z; e.y = this.world.floorAt(at.x, at.z); }
    if (campus) {
      // it rises where it stands (ES_SPAWN without moving), then walks to its window or after its prey
      e.x = e.ox = e.spawnX = campus.from.x; e.z = e.oz = e.spawnZ = campus.from.z;
      e.y = this.world.floorAt(e.x, e.z);
      e.goal = campus.goal;
      if (campus.goal >= 0) this.entryClaims[campus.goal]++;
      if (type === EnemyType.Boss) e.invuln = 3;
    } else if (type === EnemyType.Boss) {
      // boss appears at the center of the largest open room
      const rooms = this.map.rooms.filter((q) => this.zoneOpen.has(this.map.zoneOfRoom[q.id]) && !isGallery(q.type) && q.type !== 'secret');
      const big = rooms.sort((a, b) => b.w * b.h - a.w * a.h)[0];
      if (big) {
        for (let k = 0; k < 40; k++) {
          const x = (big.x + this.rng.int(1, big.w - 2) + 0.5) * CELL, z = (big.y + this.rng.int(1, big.h - 2) + 0.5) * CELL;
          const c = this.world.cellAt(x, z);
          if (c >= 0 && !this.world.blocked[c] && !this.map.navBlock[c]) {
            e.x = x; e.z = z; e.y = this.world.floorAt(x, z); e.spawnX = x; e.spawnZ = z;
            break;
          }
        }
      }
      e.invuln = 3;
    }
    this.enemies.push(e);
    return e;
  }

  /** Is (x, z) out on the campus, under the open sky? */
  isOutdoors(x: number, z: number): boolean {
    const c = this.world.cellAt(x, z);
    return c >= 0 && this.map.ceilH[c] === 0 && this.map.room[c] >= 0 && this.map.rooms[this.map.room[c]].ceil === 0;
  }

  /** Window maps: the walking distance field from every cell to the outside of window `id` (kept until the world changes). */
  approachField(id: number): FlowField | null {
    const en = this.map.entries[id];
    if (!en || en.out === undefined) return null;
    let f = this.approachFields.get(id);
    if (!f) { f = new FlowField(this.world); this.approachFields.set(id, f); }
    if (f.version !== this.world.version || f.goal !== en.out) f.compute(en.out);
    return f;
  }

  /**
   * Window maps: a spot on the campus to bring a creature in from. Out of every survivor's sight (walls, buildings,
   * windows count: a spot seen through a window is seen), at least 12 m from all of them, and on foot `minD`..`maxD`
   * cells from where it is going by `field` (no doors to cross: closed doors and gates are walls to it).
   */
  campusSpot(field: FlowField, minD: number, maxD: number, minNear = 12): SpawnerDef | null {
    const alive = [...this.players.values()].filter((p) => p.state !== PS_DEAD);
    const cands: { s: SpawnerDef; w: number; near: number }[] = [];
    for (const s of this.map.spawners) {
      if (s.kind !== 'edge') continue;
      const d = field.dist[s.cell];
      if (!Number.isFinite(d)) continue;
      let near = Infinity;
      for (const p of alive) near = Math.min(near, Math.hypot(p.x - s.x, p.z - s.z));
      if (near < minNear) continue;
      cands.push({ s, w: d < minD ? 0.12 : d > maxD ? 0.08 : 1, near });
    }
    if (!cands.length) return null;
    // look for hidden ones among a random handful, the best placed first
    this.rng.shuffle(cands);
    cands.sort((a, b) => b.w - a.w);
    const hidden: typeof cands = [];
    for (const q of cands.slice(0, 28)) {
      const y = this.map.floorH[q.s.cell] + 1.3;
      if (alive.every((p) => !this.world.lineOfSight(p.x, p.y + 1.6, p.z, q.s.x, y, q.s.z))) hidden.push(q);
      if (hidden.length >= 6) break;
    }
    const pool = hidden.length ? hidden : cands.filter((q) => q.near >= 24);
    if (!pool.length) return null;
    return this.rng.weighted(pool, (q) => q.w).s;
  }

  /**
   * Window maps: where a new creature comes from and where it goes. A survivor out on the campus is hunted where they
   * are; one indoors draws the creature to a window (picked like any entry), which it walks to from out of sight.
   */
  private campusOrigin(near?: { x: number; z: number }): { from: { x: number; z: number; nx: number; nz: number; cell: number }; goal: number } | null {
    const alive = [...this.players.values()].filter((p) => p.state === PS_ALIVE);
    const ref = !near && alive.length ? alive[this.rng.int(0, alive.length - 1)] : null;
    if (ref && this.isOutdoors(ref.x, ref.z)) {
      const f = this.fields.get(ref.id);
      const s = f && f.goal >= 0 ? this.campusSpot(f, 8, 34) : null;
      if (s) return { from: s, goal: -1 };
    }
    const en = pickEntry(this, near ?? (ref ? { x: ref.x, z: ref.z } : undefined));
    if (!en || en.out === undefined) return null;
    const f = this.approachField(en.id)!;
    const s = this.campusSpot(f, 7, 30);
    if (s) return { from: s, goal: en.id };
    // nowhere unseen that leads to it: it comes round the corner of the building, right outside the window
    const W = this.map.w;
    const x = ((en.out % W) + 0.5) * CELL, z = (Math.floor(en.out / W) + 0.5) * CELL;
    return { from: { x, z, nx: -en.nx, nz: -en.nz, cell: en.out }, goal: en.id };
  }

  /**
   * Window maps: a creature that can get nowhere (stuck twice on its way) is taken off and brought back in from out
   * of sight, 20 m or more from every survivor, still outside: never inside a building, never close to anyone.
   */
  relocateOnCampus(e: SimEnemy): boolean {
    const tgt = this.players.get(e.target);
    let field: FlowField | null = null, goal = -1;
    if (tgt && tgt.state === PS_ALIVE && this.isOutdoors(tgt.x, tgt.z)) field = this.fields.get(tgt.id) ?? null;
    if (!field) {
      const en = pickEntry(this, tgt ? { x: tgt.x, z: tgt.z } : undefined);
      if (en) { field = this.approachField(en.id); goal = en.id; }
    }
    const s = field ? this.campusSpot(field, 6, 34, 20) : null;
    if (!s) return false;
    e.x = e.ox = e.spawnX = s.x; e.z = e.oz = e.spawnZ = s.z;
    e.y = this.world.floorAt(s.x, s.z);
    e.vx = e.vz = e.vy = 0;
    e.goal = goal;
    e.state = ES_SPAWN; e.stateT = 0;
    e.lastProgress = this.time; e.bestDist = Infinity;
    return true;
  }

  /** A free floor spot at or around `near` (the first player's start when not given). */
  private insideSpot(near?: { x: number; z: number }) {
    const [sx, sz] = near ? [near.x, near.z] : this.map.playerStarts[0];
    for (let k = 0; k < 24; k++) {
      const a = k * 2.4, r = k === 0 ? 0 : 1.2 + (k % 4) * 0.5;
      const x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
      const c = this.world.cellAt(x, z);
      if (c >= 0 && !this.world.blocked[c] && !this.map.navBlock[c]) return { x, z, nx: 0, nz: 0, cell: c };
    }
    const c = this.world.cellAt(sx, sz);
    return { x: sx, z: sz, nx: 0, nz: 0, cell: c };
  }

  /** Fallback origin for the boss when the map has no vents (it is moved to the largest room anyway). */
  private bossSpot() {
    const s = this.map.rooms[this.map.startRoom];
    const cell = (s.y + 1) * this.map.w + s.x + 1;
    return { x: (s.x + 1.5) * CELL, z: (s.y + 1.5) * CELL, nx: 0, nz: 1, cell };
  }

  pickSpawner(near?: { x: number; z: number }, kind?: 'vent') {
    const alive = [...this.players.values()].filter((p) => p.state !== PS_DEAD);
    const cands = this.map.spawners.filter((s) => this.zoneOpen.has(this.map.zoneOfRoom[s.room]) && (!kind || s.kind === kind));
    if (!cands.length) return null;
    const scored = cands.map((s) => {
      let best = Infinity;
      const refs = near ? [near] : alive;
      for (const p of refs) best = Math.min(best, Math.hypot(p.x - s.x, p.z - s.z));
      // prefer spawners 6..30m away from the nearest player
      let w = best < 5 ? 0.05 : best < 30 ? 1.5 : best < 50 ? 0.5 : 0.12;
      if (!refs.length) w = 1;
      return { s, w };
    });
    return this.rng.weighted(scored, (q) => q.w).s;
  }

  private updatePlayers(dt: number) {
    for (const p of this.players.values()) {
      if (p.state === PS_ALIVE) {
        if (p.reloadUntil > 0 && this.time >= p.reloadUntil) this.finishReload(p);
        // regeneration
        const regenPerk = p.perks.has('regen');
        const delay = regenPerk ? 1.5 : 4.5;
        if (this.time - p.lastDamage > delay && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + (regenPerk ? 45 : 22) * dt);
        const up = p.upgrades.regen ?? 0;
        if (up && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 4 * up * dt);
        // reviving a teammate
        const tgt = this.players.get(p.reviveTarget);
        if (tgt && tgt.state === PS_DOWNED && Math.hypot(tgt.x - p.x, tgt.z - p.z) <= REVIVE_RANGE && (tgt.reviver === -1 || tgt.reviver === p.id)) {
          tgt.reviver = p.id;
          tgt.reviveProgress += dt / (REVIVE_TIME * (p.perks.has('quick') ? 0.5 : 1));
          if (tgt.reviveProgress >= 1) { this.revive(tgt, p); p.reviveTarget = -1; }
        }
      } else if (p.state === PS_DOWNED) {
        if (p.reloadUntil > 0 && this.time >= p.reloadUntil) this.finishReload(p);
        if (p.selfRevive > 0) {
          p.selfRevive -= dt;
          p.reviveProgress = 1 - p.selfRevive / 4;
          if (p.selfRevive <= 0) { this.revive(p, null); continue; }
        }
        const rv = this.players.get(p.reviver);
        const reviving = rv && rv.state === PS_ALIVE && rv.reviveTarget === p.id && Math.hypot(rv.x - p.x, rv.z - p.z) <= REVIVE_RANGE;
        if (!reviving && p.selfRevive <= 0) {
          p.reviver = -1;
          p.reviveProgress = 0;
          p.bleed -= dt;
          if (p.bleed <= 0) {
            p.state = PS_DEAD;
            p.weapons = [];
            this.events.push({ e: 'dead', p: p.id });
            this.checkGameOver();
          }
        }
      }
    }
  }

  private updateFields(dt: number) {
    this.fieldTimer -= dt;
    const dirty = [...this.fields.values()].some((f) => f.version !== this.world.version);
    if (this.fieldTimer > 0 && !dirty) return;
    this.fieldTimer = 0.25;
    for (const p of this.players.values()) {
      let f = this.fields.get(p.id);
      if (!f) { f = new FlowField(this.world); this.fields.set(p.id, f); }
      const c = this.world.cellAt(p.x, p.z);
      if (c !== f.goal || f.version !== this.world.version) f.compute(c);
    }
  }

  private updatePowerups(dt: number) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.ttl -= dt;
      if (pu.ttl <= 0) { this.powerups.splice(i, 1); continue; }
      for (const p of this.players.values()) {
        if (p.state !== PS_ALIVE) continue;
        if (Math.hypot(p.x - pu.x, p.z - pu.z) < 1.4 && Math.abs(p.y - pu.y) < 2) {
          this.applyPowerup(pu.kind, p);
          this.powerups.splice(i, 1);
          break;
        }
      }
    }
  }

  dropPowerup(x: number, y: number, z: number, kind?: number) {
    const k = kind ?? this.rng.int(0, POWERUP_KINDS.length - 1);
    this.powerups.push({ id: this.nextId++, kind: k, x, y: y + 0.9, z, ttl: 26 });
  }

  applyPowerup(kind: number, by: SimPlayer) {
    const k = POWERUP_KINDS[kind];
    this.events.push({ e: 'power', k, p: by.id });
    switch (k) {
      case 'ammo':
        for (const p of this.players.values()) {
          for (const w of p.weapons) w.reserve = tierReserve(WEAPONS[w.id], w.tier, 1 + 0.3 * (p.upgrades.ammo ?? 0));
          p.grenades = MAX_GRENADES;
        }
        break;
      case 'double': this.buffs.double = 30; break;
      case 'insta': this.buffs.insta = 30; break;
      case 'nuke':
        for (const e of [...this.enemies]) {
          if (e.type === EnemyType.Boss || e.type === EnemyType.Brute) continue;
          this.killEnemyBy(e, null, 0, 0, 1, 0, 'nuke');
        }
        for (const p of this.players.values()) this.give(p, POINTS.nuke);
        break;
      case 'cash':
        for (const p of this.players.values()) this.give(p, POINTS.cash);
        break;
    }
  }

  killEnemyBy(e: SimEnemy, p: SimPlayer | null, region: number, ix: number, iy: number, iz: number, kind: string) {
    killEnemy(this, e, p, region, ix, iy, iz, kind);
  }

  private updateMachines(dt: number) {
    const b = this.box;
    if (b.state !== BOX_IDLE) {
      b.t -= dt;
      if (b.t <= 0) {
        if (b.state === BOX_ROLLING) {
          if (b.weapon === 'skull') {
            // refund and relocate
            const owner = this.players.get(b.owner);
            if (owner) { if (this.shared) this.teamPoints += MYSTERY_BOX_COST; else owner.points += MYSTERY_BOX_COST; }
            b.state = BOX_MOVING; b.t = BOX_MOVE_TIME;
          } else { b.state = BOX_OFFER; b.t = BOX_OFFER_TIME; }
        } else if (b.state === BOX_OFFER) {
          b.state = BOX_IDLE; b.owner = -1; b.weapon = '';
        } else if (b.state === BOX_MOVING) {
          const from = b.spot;
          let to = from;
          while (to === from) to = this.rng.int(0, this.map.boxSpots.length - 1);
          b.spot = to; b.state = BOX_IDLE; b.owner = -1; b.weapon = '';
          this.events.push({ e: 'boxmove', from, to });
        }
      }
    }
    const pap = this.pap;
    if (pap.state !== PAP_IDLE) {
      pap.t -= dt;
      if (pap.t <= 0) {
        if (pap.state === PAP_WORKING) { pap.state = PAP_READY; pap.t = PAP_READY_TIME; }
        else { pap.state = PAP_IDLE; pap.owner = -1; pap.weapon = ''; }
      }
    }
  }

  eyeHeight(p: SimPlayer) {
    return p.state === PS_DOWNED ? DOWNED_EYE_HEIGHT : p.crouch ? CROUCH_EYE_HEIGHT : EYE_HEIGHT;
  }

  /** The round is down to its last few zombies (nothing left to spawn): they get outlined on every client. */
  lastFew(): boolean {
    return this.phase === PHASE_ACTIVE && this.toSpawn <= 0 && this.enemies.length > 0 && this.enemies.length <= HORDE.markLast;
  }

  // ------------------------------------------------------------------ snapshot
  snapshot(): Snapshot {
    const players: PlayerSnap[] = [];
    for (const p of this.players.values()) {
      players.push({
        id: p.id, name: p.name, ch: p.character, x: r3(p.x), y: r3(p.y), z: r3(p.z), yaw: r3(p.yaw), pitch: r3(p.pitch),
        crouch: p.crouch, ads: p.ads, sprint: p.sprint, hp: Math.ceil(p.hp), maxHp: p.maxHp, st: p.state, bleed: r3(p.bleed),
        rv: r3(p.reviveProgress), pts: this.shared ? this.teamPoints : p.points, slot: p.slot, w: p.weapons.map((w) => ({ ...w })),
        rl: p.reloadUntil > 0 ? r3(p.reloadUntil - this.time) : 0, perks: [...p.perks], up: { ...p.upgrades }, gren: p.grenades,
        choice: p.choices, picks: p.pendingPicks, kills: p.stats.kills, relic: p.relicClaimed, corr: p.corr, ack: p.seq, conn: p.connected,
        emo: p.emote, emt: r3(p.emoteStart),
        rb: p.rebuild, rbp: r3(p.rebuildT), rbn: p.rebuildPaid,
        df: r3(p.deaf), hold: p.hold, hb: p.holdBy,
      });
    }
    const mark = this.lastFew() ? EF_MARKED : 0;
    const enemies = this.enemies.map((e) => [e.id, e.type, r3(e.x), r3(e.y), r3(e.z), r3(e.yaw), Math.ceil((e.hp / e.maxHp) * 1000), e.state, enemyFlags(e) | mark, e.anim, e.severed, packWounds(e.wound)]);
    const snap: Snapshot = {
      tick: this.tick, time: r3(this.time), round: this.round, phase: this.phase, phaseT: r3(Math.max(0, this.phaseT)),
      left: this.toSpawn + this.enemies.length, team: this.teamPoints, eco: this.settings.economy,
      players, enemies,
      gas: this.toxic.flatMap((c) => [c.id, r3(c.x), r3(c.y), r3(c.z), r3(c.r), r3(c.t)]),
      proj: this.projectiles.map((q) => [q.id, q.kind, r3(q.x), r3(q.y), r3(q.z), q.variant ?? 0]),
      clouds: this.clouds.map((c) => [c.id, r3(c.x), r3(c.y), r3(c.z), r3(c.r), r3(c.ttl), c.color, c.kind ?? 0]),
      doors: [...this.world.doorOpen].flatMap((v, i) => (v ? [i] : [])),
      secrets: [...this.world.secretOpen].flatMap((v, i) => (v ? [i] : [])),
      destroyed: this.destroyed,
      bar: this.barHp.flatMap((hp, i) => (hp < BOARD_FULL ? [i, Math.round(hp)] : [])),
      box: { ...this.box, t: r3(this.box.t) },
      pap: { ...this.pap, t: r3(this.pap.t) },
      powerups: this.powerups.map((q) => [q.id, q.kind, r3(q.x), r3(q.y), r3(q.z), r3(q.ttl)]),
      buffs: { double: r3(this.buffs.double), insta: r3(this.buffs.insta) },
      ev: this.events,
    };
    if (this.over) snap.stats = this.stats();
    this.events = [];
    return snap;
  }

  stats() {
    return {
      round: this.round,
      duration: Math.max(0, (this.endTime || this.time) - this.startTime),
      seed: this.settings.seed,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, ch: p.character, ...p.stats })),
    };
  }
}

function r3(v: number) {
  return Math.round(v * 1000) / 1000;
}
