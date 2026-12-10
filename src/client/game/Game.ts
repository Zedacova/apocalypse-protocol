import * as THREE from 'three';
import { CELL, INPUT_RATE, INTERACT_RANGE, REVIVE_RANGE, type CharacterId } from '../../shared/constants';
import { ENEMY_DEFS, EnemyType } from '../../shared/enemies';
import { type MapData } from '../../shared/mapgen';
import { buildMatchMap } from '../../shared/maps';
import { PERKS } from '../../shared/perks';
import {
  BOX_IDLE, BOX_OFFER, BOX_ROLLING, PAP_IDLE, PAP_READY, PHASE_OVER, PROJ_KINDS, PS_ALIVE, PS_DEAD, PS_DOWNED,
  type ClientMsg, type GameEvent, type MatchSettings, type PlayerInfo, type PlayerSnap, type ServerMsg, type Snapshot,
  ES_WALL, ES_WIND,
} from '../../shared/protocol';
import { UPGRADES } from '../../shared/upgrades';
import {
  MYSTERY_BOX_COST, RARITY_COLOR, RARITY_LABEL, REVOLVER_IDS, TIER_COLOR, TIER_COST, WEAPONS, ammoCost, fireInterval, rampMult, startingWeapon, tierMag, tierReserve, weaponName,
} from '../../shared/weapons';
import { ARSENAL_IDS, recordObtained } from '../arsenal';
import { World } from '../../shared/world';
import { audio, type EnvKind } from '../audio/Audio';
import { music } from '../audio/Music';
import type { Transport } from '../net/transport';
import type { UserPrefs } from '../prefs';
import { GasClouds, burstFx, landFx, ruptureFx, screamFx } from '../render/specialFx';
import { isSpecialType } from '../render/specialAnim';
import { Effects } from '../render/effects';
import { EnemyViews } from '../render/enemyViews';
import { LightPool } from '../render/LightPool';
import { CheapMaterials } from '../render/cheapMaterials';
import { DistanceCull, StaticChunks } from '../render/chunking';
import { QUALITY_LABELS, QUALITY_ULTRA, fogForDistance, gfxProfile, type GfxProfile } from '../render/gfx';
import { Machines } from '../render/machines';
import { Barricades } from '../render/barricades';
import { inRebuildReach } from '../../shared/sim/barricades';
import { BARRICADE, paidBoards } from '../../shared/balance';
import { buildMap, type BuiltMap } from '../render/MapBuilder';
import { buildSchoolDecor } from '../render/schoolDecor';
import { GROUND } from '../../shared/school';
import { Materials } from '../render/materials';
import { Pickups } from '../render/pickups';
import { ScrapFx } from '../render/scrapFx';
import { LabFx } from '../render/labFx';
import { loadDance, preloadDances } from '../render/dance';
import { PlayerViews } from '../render/playerViews';
import { DanceWheel } from '../ui/DanceWheel';
import { NO_DANCE, validDance } from '../../shared/dances';
import { buildProps, type PropView } from '../render/props';
import { Renderer } from '../render/Renderer';
import { Viewmodel } from '../render/Viewmodel';
import { camoTime } from '../render/weaponModels';
import { setRevolverEnvironment } from '../render/gunMaterials';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Hud, type HudLocal } from '../ui/Hud';
import { Input } from './Input';
import { PlayerController } from './PlayerController';

export interface MatchStats { stats: NonNullable<Snapshot['stats']>; you: number; solo: boolean }

export interface GameOptions {
  transport: Transport;
  settings: MatchSettings;
  you: number;
  players: PlayerInfo[];
  prefs: UserPrefs;
  container: HTMLElement;
  onPauseRequest: () => void;
  onOver: (s: MatchStats) => void;
  onDisconnect: (reason: string) => void;
}

interface Interactable { text: string; cost: number; afford: boolean; send: ClientMsg | null; dist: number; revive?: number; rebuild?: number }

const tmpV = new THREE.Vector3();
/** muzzle light of the scrap line: [colour, intensity] (air, rubber and springs make none) */
const SCRAP_FLASH: Record<string, [number, number]> = {
  junk: [0, 0], sling: [0, 0], nailer: [0, 0], coconut: [0, 0], harpoon: [0, 0], dartgun: [0, 0], paint: [0, 0],
  pipecannon: [0xff9a40, 9], bottlerocket: [0xffa040, 4], shock: [0x80b0ff, 5], doublebarrel: [0xffa850, 9], scraprevolver: [0xffb060, 6],
};
/** muzzle light of the experimental line (the flame lights itself, the railgun's path its own flash) */
const LAB_FLASH: Record<string, [number, number]> = {
  acid: [0, 0], nailgun: [0xffd090, 2.5], incinerator: [0, 0], railgun: [0x80e8ff, 10], gaslauncher: [0, 0], ricochet: [0x40ffe0, 5], sonic: [0, 0], sawlauncher: [0xffc080, 2],
};
const tmpC = new THREE.Vector3();
/** what a scrap projectile sounds like when it lands (bottle rockets explode instead) */
const PIMPACT_SOUND: Record<string, string> = { junk: 'impJunk', stone: 'impStone', coconut: 'impCoconut', harpoon: 'impHarpoon', paint: 'impPaint', acid: 'impAcid', ricochet: 'impRicochet' };
/** a projectile impact's sound, by kind and by what it hit (0 wall, 1 body, 2 floor, 3 the gas canister blowing) */
function pimpactSound(kind: string, hit: number): string | undefined {
  if (kind === 'gas') return hit === 3 ? 'gasRelease' : 'impCanister';
  if (kind === 'saw') return hit === 1 ? 'sawCut' : 'impSaw';
  return PIMPACT_SOUND[kind];
}
/** hitscan machines that strike a sound of their own where their round lands in the world */
const HITSCAN_IMPACT: Record<string, string> = { nailer: 'impNail', dartgun: 'impDart', nailgun: 'impNailgun', railgun: 'impRail' };
const isRevolver = (id: string | undefined) => !!id && (REVOLVER_IDS as readonly string[]).includes(id);
const tmpN = new THREE.Vector3();

const MOON_SKY = new THREE.Color(0x9fb4d8);
const MOON_GROUND = new THREE.Color(0x3a4230);

export class Game {
  /** 0 indoors, 1 out on the Escola's campus (moonlight) */
  private moonT = 0;
  readonly map: MapData;
  readonly world: World;
  readonly renderer: Renderer;
  readonly M: Materials;
  private built: BuiltMap;
  private props: PropView;
  private fx: Effects;
  private enemyViews: EnemyViews;
  private machines: Machines;
  private playerViews: PlayerViews;
  private pickups: Pickups;
  /** the scrap line's own effects (muzzles, stuck nails, paint, clouds, fireworks) */
  private scrapFx: ScrapFx;
  private labFx: LabFx;
  private lights: LightPool;
  private vm: Viewmodel;
  readonly hud: Hud;
  readonly input: Input;
  private ctrl: PlayerController;
  private t: Transport;
  private o: GameOptions;
  private myId: number;
  private prefs: UserPrefs;

  private snaps: { s: Snapshot; at: number }[] = [];
  latest: Snapshot | null = null;
  private serverClock = 0; // estimated server time
  private time = 0;
  private raf = 0;
  private last = 0;
  private running = false;
  paused = false;
  private inputSeq = 0;
  private inputTimer = 0;
  private lastCorr = -1;
  private appliedDoors = new Set<number>();
  private appliedSecrets = new Set<number>();
  private appliedDestroyed = 0;
  private zoneOpen = new Set<number>();

  // weapon state
  private nextFire = 0;
  private burstLeft = 0;
  private localMag = 0;
  private localMagKey = '';
  private lastFireTime = -10;
  /** consecutive shots of the current automatic burst (progressive recoil, mirrors the server) */
  private sprayN = 0;
  /** experimental line: coil charge time (-1: not charging), barrel spin 0..1 */
  private chargeT = -1;
  private spin = 0;
  private barrelHeat = 0;
  private pendingSlot = -1;
  private pendingSlotT = 0;
  private prevRl = 0;
  /** weapon being reloaded (slot:id) and the real frame time, for the viewmodel's reload clock */
  private rlKey = '';
  private realDt = 0;
  /** other players' last weapon / reload / state, for their positional foley */
  private remoteAudio = new Map<number, { id: string; rl: number; st: number }>();
  /** weapons whose sound banks were requested */
  private audioReady = new Set<string>();
  private gunEnv: THREE.WebGLRenderTarget | null = null;
  /** character-bound weapons already written to the arsenal record this match */
  private arsenalSeen = new Set<string>();
  /** the survivor this client plays (picks their own starting sidearm) */
  private character: CharacterId;
  private reloadDur = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private ads = 0;
  private adsToggled = false;
  private spreadKick = 0;
  private sprintBlock = 0;
  private flashlightOn = true;
  private shake = 0;
  private gas!: GasClouds;
  /** smoothed hearing loss (Gritador) and toxic-cloud exposure, for the screen and the mix */
  private daze = 0;
  private gasK = 0;
  private wasHeld = 0;
  private hurtFlash = 0;
  private screenFlash = 0;
  private lookDX = 0;
  private lookDY = 0;
  private reviving = -1;
  /** barricade this player is holding E on (-1 none), and how far the gun is lowered for it (0..1) */
  private rebuilding = -1;
  private rebuildLower = 0;
  /** seconds left of the "barricade repaired" confirmation, and which one */
  private rebuiltFlash = 0;
  private rebuiltId = -1;
  private barricades!: Barricades;
  private spectate = -1;
  private wasState = PS_ALIVE;
  private overSent = false;
  /** seconds since the game was lost (the zombies dance before the results), -1 while playing */
  private overT = -1;
  private overStats: MatchStats | null = null;
  static readonly OVER_SHOW = 8;
  // ---- dances (B): the local player's dance, when it began on the shown server clock and the facing it keeps
  private dance = NO_DANCE;
  private danceT0 = 0;
  private danceYaw = 0;
  /** the server has confirmed the current dance / when it was asked for (performance.now) */
  private danceAck = false;
  private danceSent = 0;
  private lastDance = 0;
  /** B is being watched for a tap or a hold (1), or not (-1) */
  private bHeld = -1;
  /** a B press up to this long (ms) is a tap, longer opens the wheel */
  static readonly TAP_MS = 220;
  private orbitYaw = 0;
  private orbitPitch = 0;
  private orbitDist = 0;
  private wheel!: DanceWheel;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 60;
  /** graphics level in use (the player's quality preference) and its budgets */
  private gfx: GfxProfile;
  private cheap: CheapMaterials;
  /** the static scenery cut into chunks (frustum and distance culling), and the separate objects culled by distance */
  private chunks: StaticChunks;
  private culler: DistanceCull;
  /** measured times of the last frames (ms) for the FPS panel: frame interval and the CPU time of step() */
  private frameLog = new Float32Array(1200);
  private cpuLog = new Float32Array(1200);
  private frameN = 0;
  private perfT = 0;
  private perf: HudLocal['perf'] = null;
  private fovKick = 0;

  constructor(o: GameOptions) {
    this.o = o;
    this.t = o.transport;
    this.myId = o.you;
    this.prefs = o.prefs;
    this.map = buildMatchMap(o.settings);
    this.world = new World(this.map);
    this.zoneOpen.add(this.map.zoneOfRoom[this.map.startRoom]);

    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    o.container.appendChild(canvas);
    this.renderer = new Renderer(canvas, { quality: o.prefs.quality, fov: o.prefs.fov });
    // faint studio reflection on the revolvers' metal (bluing, nickel, case colours)
    {
      const pm = new THREE.PMREMGenerator(this.renderer.renderer);
      this.gunEnv = pm.fromScene(new RoomEnvironment(), 0.04);
      pm.dispose();
      setRevolverEnvironment(this.gunEnv.texture, 0.28);
    }
    const scene = this.renderer.scene;
    this.M = new Materials();
    this.built = buildMap(this.map, this.M, o.prefs.quality);
    scene.add(this.built.group);
    this.props = buildProps(this.map, this.M);
    scene.add(this.props.group);
    this.fx = new Effects(this.M, this.world);
    scene.add(this.fx.group);
    this.enemyViews = new EnemyViews(this.M, this.world, this.fx, this.map);
    scene.add(this.enemyViews.group);
    this.enemyViews.onGrowl = (v) => {
      if (isSpecialType(v.type)) audio.specialIdle(v.type, v, Math.hypot(v.x - this.ctrl.x, v.z - this.ctrl.z));
      else audio.growl(v.type, v);
    };
    // the tells of the special infected: you hear them coming
    this.enemyViews.onState = (v) => {
      const at = { x: v.x, y: v.y + 1.4, z: v.z };
      if (v.state === ES_WIND) {
        if (v.type === EnemyType.Screamer) audio.special('inhale', at);
        else if (v.type === EnemyType.Aberration) audio.special('creak', at);
        else if (v.type === EnemyType.Dismembered) audio.special('grabTell', { x: v.x, y: v.y + 0.5, z: v.z });
        else if (v.type === EnemyType.Arachnid) audio.specialIdle(EnemyType.Arachnid, { x: v.x, y: v.y - 0.5, z: v.z }, 0);
      } else if (v.state === ES_WALL && v.type === EnemyType.Arachnid) audio.specialIdle(EnemyType.Arachnid, at, 0);
    };
    this.gas = new GasClouds(this.M, this.fx);
    scene.add(this.gas.group);
    this.machines = new Machines(this.map, this.M, this.world, this.fx);
    scene.add(this.machines.group);
    this.barricades = new Barricades(this.map, this.M, this.fx);
    scene.add(this.barricades.group);
    this.playerViews = new PlayerViews(this.M);
    scene.add(this.playerViews.group);
    this.pickups = new Pickups(this.M, this.fx);
    this.scrapFx = new ScrapFx(this.fx, this.world);
    scene.add(this.scrapFx.group);
    this.scrapFx.onCloud = (x, y, z) => audio.impact('paintCloud', { x, y, z }, false);
    scene.add(this.pickups.group);
    this.gfx = gfxProfile(o.prefs.quality);
    this.lights = new LightPool(scene, this.gfx.lights, this.built.fixtures, this.built.fixtureMesh);
    // the experimental line's effects: its projectiles' leftovers, statuses on the creatures, room light of the flame
    this.labFx = new LabFx(this.fx, this.world);
    scene.add(this.labFx.group);
    this.labFx.flash = (x, y, z, c, i, r, l) => this.lights.flash(x, y, z, c, i, r, l);
    this.pickups.onGone = (k, x, y, z, dx, dz) => this.labFx.gone(k, x, y, z, dx, dz);
    const camPos = this.renderer.camera.position;
    this.enemyViews.statusFx = (f, p, h, dt) => this.labFx.status(f, p, h, dt, p.distanceToSquared(camPos) < 32 * 32);
    const decor = this.map.school ? buildSchoolDecor(this.map, this.M) : null;
    if (decor) scene.add(decor);
    this.chunks = new StaticChunks(decor ? [this.built.group, decor] : [this.built.group], 64);
    this.culler = new DistanceCull([this.machines.group, this.barricades.group]);
    if (this.map.rooms.some((r) => r.ceil === 0)) this.renderer.addSky(this.M.sprites.sky, new THREE.Vector3(this.map.w, 0, this.map.h));

    const me = o.players.find((p) => p.id === o.you);
    this.character = me?.character ?? o.prefs.character;
    this.vm = new Viewmodel(this.M, this.renderer.vmCamera, this.character);
    this.hud = new Hud(o.container);
    this.hud.onPick = (i) => this.t.send({ t: 'pick', index: i });
    this.wheel = new DanceWheel(this.hud.root);
    preloadDances();
    this.input = new Input(canvas);
    this.input.onLockChange = (locked) => { if (!locked && this.running && !this.overSent) this.o.onPauseRequest(); };
    canvas.addEventListener('click', () => { if (!this.paused && !this.input.locked) this.input.lock(); });

    this.ctrl = new PlayerController(this.world);
    const start = this.map.playerStarts[Math.max(0, o.players.findIndex((p) => p.id === o.you)) % this.map.playerStarts.length];
    this.ctrl.teleport(start[0], this.world.floorAt(start[0], start[1]), start[1]);
    this.ctrl.yaw = Math.random() * Math.PI * 2;
    this.ctrl.onFootstep = (run) => audio.footstep(run, this.stepSurface());
    this.ctrl.onLand = (v) => { audio.land(v); this.vm.land(v); };

    audio.init();
    audio.setVolume(o.prefs.volume, o.prefs.music);
    audio.startAmbient();
    audio.setWind(this.map.school ? 1 : 0);
    // the audio reads the world: the space a sound is in, walls between it and the listener, the floor it lands on
    audio.setProbe({
      env: (x, _y, z) => this.audioEnv(x, z),
      los: (ax, ay, az, bx, by, bz) => this.world.lineOfSight(ax, ay, az, bx, by, bz),
      surface: (x, z) => this.surface(x, z),
    });
    audio.sourcePos = (owner) => {
      const id = owner.startsWith('p') ? +owner.slice(1) : NaN;
      const p = this.latest?.players.find((q) => q.id === id);
      return p ? { x: p.x, y: p.y + 1.1, z: p.z } : null;
    };
    // the graphics level's budgets for everything built above (the renderer read it on its own)
    this.cheap = new CheapMaterials(scene);
    this.applyGfx(o.prefs.quality, false);
    // spent cases ring on the floor they land on (first impact; the baked sound carries its bounces)
    this.fx.casings.onBounce = (x, y, z, speed, size, first) => { if (first) audio.casing(x, y, z, speed, size); };
  }

  start() {
    // 'loaded' is sent from frame() once the first frames are on screen: building the scene is quick,
    // but the first render compiles every shader and can take seconds on weak GPUs
    this.loadedSent = false;
    this.framesDrawn = 0;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    this.input.lock();
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (!p) this.input.lock();
  }

  applyPrefs(p: UserPrefs) {
    this.prefs = p;
    this.renderer.setFov(p.fov);
    audio.setVolume(p.volume, p.music);
    if (p.quality !== this.gfx.level) this.applyGfx(p.quality, true);
  }

  /**
   * Puts a graphics level in place, in the middle of a match if need be: the renderer (resolution, post-processing,
   * shadows, far plane), the lights, the light cones, the materials, the effects' and the creatures' budgets. Only
   * this client's drawing changes: the simulation, the server and the other players never see it.
   */
  private applyGfx(quality: number, live: boolean) {
    const P = gfxProfile(quality);
    this.gfx = P;
    if (live) this.renderer.setProfile(quality);
    this.lights.setCount(P.lights);
    if (this.built.coneMesh) this.built.coneMesh.visible = P.cones;
    this.cheap.setActive(P.cheapMaterials);
    this.fx.setBudget(P);
    this.enemyViews.setProfile(P);
    this.frameN = 0;
    if (live) this.hud.message(quality === QUALITY_ULTRA ? 'Modo Ultra Desempenho ativado.' : `Qualidade gráfica: ${QUALITY_LABELS[quality]?.name ?? quality}.`, '#9aff9a');
  }

  dispose() {
    this.cheap.setActive(false);
    setRevolverEnvironment(null);
    this.gunEnv?.dispose();
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.input.unlock();
    this.input.dispose();
    this.renderer.dispose();
    this.hud.root.remove();
    this.renderer.renderer.domElement.remove();
  }

  /** Acoustic space at a point: the room type (and open sky) decides the reverb and echo. */
  private audioEnv(x: number, z: number): EnvKind {
    const c = this.world.cellAt(x, z);
    const r = c >= 0 && this.map.room[c] >= 0 ? this.map.rooms[this.map.room[c]] : null;
    if (!r) return 'room';
    if (r.ceil === 0 || r.type === 'yard' || this.map.ceilH[c] === 0) return 'outdoor';
    if (r.theme === 'school') {
      switch (r.kind) {
        case 'hall': return 'corridor';
        case 'gym': case 'auditorium': case 'cafeteria': case 'lobby': case 'library': return 'hall';
        case 'restroom': case 'storage': case 'office': case 'infirmary': case 'lockers': return 'small';
      }
      return 'room';
    }
    switch (r.type) {
      case 'corridor': case 'stairwell': return 'corridor';
      case 'tunnel': case 'undercroft': return 'tunnel';
      case 'hall': case 'depot': case 'garage': case 'atrium': case 'grandhall': case 'warehouse': case 'pavilion': case 'ruins': return 'hall';
      case 'small': case 'secret': case 'morgue': return 'small';
      case 'ward': return 'room';
    }
    const area = r.w * r.h * CELL * CELL;
    return area < 50 ? 'small' : area > 320 ? 'hall' : 'room';
  }

  /** The floor underfoot as the footsteps hear it: on the Escola the ground of the cell (grass, asphalt, wood, carpet...). */
  private stepSurface(x = this.ctrl.x, z = this.ctrl.z): string {
    const s = this.map.school;
    const c = this.world.cellAt(x, z);
    if (!s || c < 0) return this.surface(x, z);
    switch (s.ground[c]) {
      case GROUND.GRASS: case GROUND.TURF: return 'grass';
      case GROUND.SAND: return 'sand';
      case GROUND.RUBBER: case GROUND.TRACK: return 'carpet';
      case GROUND.GYM: case GROUND.WOOD: return 'wood';
      case GROUND.CARPET: return 'carpet';
      case GROUND.TILE: case GROUND.TERRAZZO: case GROUND.VINYL: return 'tile';
      case GROUND.ASPHALT: case GROUND.COURT: return 'asphalt';
    }
    return this.surface(x, z);
  }

  private surface(x = this.ctrl.x, z = this.ctrl.z) {
    const c = this.world.cellAt(x, z);
    const s = this.map.school;
    if (s && c >= 0) {
      // the baked impacts know concrete, metal and dirt: soft grounds land as dirt
      const g = s.ground[c];
      return g === GROUND.GRASS || g === GROUND.TURF || g === GROUND.SAND || g === GROUND.RUBBER || g === GROUND.TRACK || g === GROUND.CARPET ? 'dirt' : 'concrete';
    }
    const r = c >= 0 && this.map.room[c] >= 0 ? this.map.rooms[this.map.room[c]] : null;
    if (!r) return 'concrete';
    if (r.theme === 'grand') return 'concrete'; // stone stairs and marble
    if (this.map.stairDir[c] >= 0 || this.map.floorH[c] > 0.5) return 'metal';
    return r.theme === 'yard' || r.theme === 'ruin' ? 'dirt' : 'concrete';
  }

  get me(): PlayerSnap | undefined { return this.latest?.players.find((p) => p.id === this.myId); }

  // ------------------------------------------------------------------ network
  /** Routed in by the app for every in-match server message. */
  receive(m: ServerMsg) {
    if (m.t === 'snap') { this.othersLoading = m.wait ?? 0; this.onSnapshot(m.s); }
    else if (m.t === 'error') this.hud.message(m.msg, '#ff6a5a');
    else if (m.t === 'left') this.o.onDisconnect(m.reason);
  }

  private onSnapshot(s: Snapshot) {
    const now = performance.now() / 1000;
    this.snaps.push({ s, at: now });
    if (this.snaps.length > 30) this.snaps.shift();
    // music follows the round (track per range of rounds), the phase (softer in combat, calmer between rounds)
    // and the boss (his own theme while he is alive)
    music.match(s.round, s.phase, s.enemies.some((e) => e[1] === EnemyType.Boss));
    // server clock estimate (smoothed)
    const est = s.time;
    if (!this.latest || Math.abs(this.serverClock - est) > 0.5) this.serverClock = est;
    else this.serverClock += (est - this.serverClock) * 0.1;
    this.latest = s;

    // world state that affects local collision
    for (const d of s.doors) if (!this.appliedDoors.has(d)) {
      this.appliedDoors.add(d);
      this.world.openDoor(d);
      const dd = this.map.doors[d];
      this.zoneOpen.add(this.map.zoneOfRoom[dd.a]);
      this.zoneOpen.add(this.map.zoneOfRoom[dd.b]);
    }
    for (const id of s.secrets) if (!this.appliedSecrets.has(id)) { this.appliedSecrets.add(id); this.world.breakSecret(id); }
    for (let i = this.appliedDestroyed; i < s.destroyed.length; i++) this.destroyProp(s.destroyed[i]);
    this.appliedDestroyed = s.destroyed.length;

    const me = s.players.find((p) => p.id === this.myId);
    if (me) {
      if (this.lastCorr < 0) { this.lastCorr = me.corr; this.ctrl.teleport(me.x, me.y, me.z); }
      else if (me.corr !== this.lastCorr) { this.lastCorr = me.corr; this.ctrl.teleport(me.x, me.y, me.z); }
      if (me.st !== this.wasState) {
        if (me.st === PS_ALIVE && this.wasState === PS_DEAD) this.ctrl.teleport(me.x, me.y, me.z);
        // going down may end the match: have the game-over track decoded before it is needed
        if (me.st !== PS_ALIVE) music.prepareGameOver();
        this.wasState = me.st;
      }
      // reload start (server-driven)
      if (me.rl > 0 && this.prevRl <= 0) {
        const w = me.w[me.slot];
        const def = w ? WEAPONS[w.id] : null;
        this.reloadDur = me.rl;
        // rounds going in (the single-loading revolver animates each one)
        const rounds = w && def ? Math.max(0, Math.min(tierMag(def, w.tier, 1 + 0.3 * (me.up.ammo ?? 0)) - this.displayMag(me), w.reserve)) : 0;
        this.vm.reload(me.rl, !!def?.shellReload, rounds);
        this.rlKey = me.slot + ':' + (w?.id ?? '');
        // the reload foley is cued frame by frame by the viewmodel choreography (takeCues): an interrupted
        // reload simply stops cueing
      } else if (me.rl <= 0 && this.prevRl > 0) {
        // finished (same gun, and a shell-by-shell load got to a full tube or ran out of shells) -> let the
        // animation play out its last sounds; switched away or a shell load stopped by firing -> cut it
        const w = me.w[me.slot];
        const def = w ? WEAPONS[w.id] : null;
        const same = !!w && this.rlKey === me.slot + ':' + w.id;
        const full = !!w && !!def && (!def.shellReload || w.reserve <= 0 || this.displayMag(me) >= tierMag(def, w.tier, 1 + 0.3 * (me.up.ammo ?? 0)));
        if (same && full) this.vm.finishReload();
        else this.vm.cancelReload();
      }
      this.prevRl = me.rl;
    }
    this.remoteFoley(s);
    this.handleEvents(s.ev, s);
    this.pickups.sync(s.powerups, s.proj);
    this.scrapFx.syncClouds(s.clouds);
    this.labFx.syncAreas(s.clouds);
    if (s.stats && s.phase === PHASE_OVER && !this.overSent) {
      this.overSent = true;
      audio.gameOver();
      this.hud.showBanner('FIM DE JOGO', `Vocês sobreviveram até a rodada ${s.round}`, '#c22b22', 6);
      // the results wait while the zombies dance (click or Space skips)
      this.overStats = { stats: s.stats, you: this.myId, solo: this.t.local };
      this.overT = 0;
    }
  }

  private destroyProp(id: number) {
    this.world.destroyProp(id);
    const p = this.props.hide(id);
    if (p) {
      const pr = this.map.props[id];
      const col = new THREE.Color(pr.kind.includes('barrel') ? 0x6a3a22 : 0x6b5a40);
      for (let i = 0; i < 14; i++) this.fx.debris.spawn(p.x, p.y + 0.5, p.z, (Math.random() - 0.5) * 6, Math.random() * 5 + 1, (Math.random() - 0.5) * 6, 0.06 + Math.random() * 0.12, col, 8);
      for (let i = 0; i < 6; i++) this.fx.alpha.spawn({ x: p.x, y: p.y + 0.5, z: p.z, vx: (Math.random() - 0.5) * 2, vy: Math.random(), vz: (Math.random() - 0.5) * 2, max: 2, size: 0.8, grow: 1.5, r: 0.4, g: 0.37, b: 0.33, a: 0.5, drag: 1.5 });
    }
  }

  private playerPos(id: number): THREE.Vector3 | null {
    const p = this.latest?.players.find((q) => q.id === id);
    return p ? new THREE.Vector3(p.x, p.y + 1.4, p.z) : null;
  }

  private enemyPos(id: number): THREE.Vector3 | null {
    const e = this.latest?.enemies.find((q) => q[0] === id);
    if (e) return new THREE.Vector3(e[2], e[3] + 1.2, e[4]);
    return this.enemyViews.headPos(id);
  }

  private addShake(amount: number, x?: number, z?: number) {
    if (x !== undefined && z !== undefined) amount *= Math.max(0, 1 - Math.hypot(x - this.ctrl.x, z - this.ctrl.z) / 25);
    this.shake = Math.min(1, this.shake + amount);
  }

  /**
   * Other players' reloads and weapon switches, heard where they stand: a reload starting plays its positional
   * sequence (stopped if it is interrupted), a switch its holster / draw. Their weapons' sounds are baked ahead.
   */
  private remoteFoley(s: Snapshot) {
    for (const p of s.players) {
      if (p.id === this.myId) {
        for (const w of p.w) if (!this.audioReady.has('me:' + w.id)) { this.audioReady.add('me:' + w.id); audio.prepareWeapon(w.id, true); }
        continue;
      }
      const owner = 'p' + p.id;
      const w = p.w[p.slot];
      const id = w?.id ?? '';
      if (id && !this.audioReady.has(id)) { this.audioReady.add(id); audio.prepareWeapon(id, false); }
      const prev = this.remoteAudio.get(p.id);
      if (prev) {
        if (prev.id !== id && prev.id !== '') audio.remoteSwitch(owner, prev.id, id);
        else if (p.rl > 0 && prev.rl <= 0 && w) {
          const def = WEAPONS[w.id];
          const rounds = def ? Math.max(1, Math.min(tierMag(def, w.tier, 1 + 0.3 * (p.up.ammo ?? 0)) - w.mag, w.reserve)) : 1;
          audio.remoteReload(owner, w.id, p.rl, w.mag <= 0, rounds);
        } else if (p.rl <= 0 && prev.rl > 0) audio.cancelOwner(owner);
        if (p.st !== PS_ALIVE && prev.st === PS_ALIVE) audio.cancelOwner(owner);
      }
      this.remoteAudio.set(p.id, { id, rl: p.rl, st: p.st });
    }
  }

  private handleEvents(evs: GameEvent[], s: Snapshot) {
    const me = this.myId;
    for (const ev of evs) {
      switch (ev.e) {
        case 'shot': {
          const def = WEAPONS[ev.w];
          const mine = ev.p === me;
          const tc = ev.tier > 0 ? new THREE.Color(TIER_COLOR[ev.tier]) : null;
          const color = def?.chain ? [0.5, 0.8, 2] : tc ? [tc.r * 1.6, tc.g * 1.6, tc.b * 1.6] : [1.3, 0.95, 0.55];
          let ox = ev.o[0], oy = ev.o[1], oz = ev.o[2];
          if (mine) { ox = this.vm.muzzleWorld.x; oy = this.vm.muzzleWorld.y; oz = this.vm.muzzleWorld.z; }
          else {
            const shooter = s.players.find((p) => p.id === ev.p);
            if (shooter) {
              ox += -Math.sin(shooter.yaw) * 0.6; oz += -Math.cos(shooter.yaw) * 0.6; oy -= 0.15;
            }
            // aim: from the muzzle towards the first ray's end (shapes the blast and the bullet's crack)
            let dir: { x: number; y: number; z: number } | null = null;
            if (ev.ends.length >= 3) {
              const dx = ev.ends[0] - ev.o[0], dy = ev.ends[1] - ev.o[1], dz = ev.ends[2] - ev.o[2];
              const dl = Math.hypot(dx, dy, dz);
              if (dl > 1e-3) dir = { x: dx / dl, y: dy / dl, z: dz / dl };
            }
            if (!dir && shooter) dir = { x: -Math.sin(shooter.yaw), y: 0, z: -Math.cos(shooter.yaw) };
            audio.shot(ev.w, ev.tier, { x: ox, y: oy, z: oz }, dir, 'p' + ev.p);
            const scrap = def?.family === 'scrap';
            if (scrap) { const d = dir ?? { x: 0, y: 0, z: -1 }; this.scrapFx.muzzle(ev.w, ox, oy, oz, d.x, d.y, d.z, false); }
            else if (def?.family === 'lab') {
              if (!def.cone) { const d = dir ?? { x: 0, y: 0, z: -1 }; this.labFx.muzzle(ev.w, ox, oy, oz, d.x, d.y, d.z, false); }
              if (def.charge) this.labFx.setCharging(ev.p, false, () => null); // the shot spends the charge
            }
            else if (!def?.suppressed) this.fx.muzzle(ox, oy, oz);
            if (shooter && def?.projectile?.kind === 'rocket') {
              const bx = Math.sin(shooter.yaw), bz = Math.cos(shooter.yaw);
              this.fx.backBlast(ox + bx * 1.5, oy, oz + bz * 1.5, bx, 0, bz);
            }
            const fl = SCRAP_FLASH[ev.w] ?? LAB_FLASH[ev.w];
            if (!fl) this.lights.flash(ox, oy, oz, 0xffb060, def?.suppressed ? 1.2 : 6, 7, 0.06);
            else if (fl[1] > 0) this.lights.flash(ox, oy, oz, fl[0], fl[1], 6, 0.06);
          }
          // nails, darts and slugs strike their own sound where they land
          const hs = HITSCAN_IMPACT[ev.w];
          if (hs) for (let k = 0; k + 3 < ev.ends.length; k += 4) if (ev.ends[k + 3] === 0) audio.impact(hs, { x: ev.ends[k], y: ev.ends[k + 1], z: ev.ends[k + 2] }, true);
          if (def?.family === 'lab') {
            // the experimental machines draw their own paths (nail streaks, the slug's field); nothing else leaves a tracer
            this.labFx.hitscan(ev.w, ox, oy, oz, ev.ends);
            break;
          }
          if (def?.family === 'scrap') {
            this.scrapFx.hitscan(ev.w, ox, oy, oz, ev.ends);
            // the shocker draws its own arc instead of a tracer; the air guns leave no streak of fire
            if (ev.w === 'shock' || ev.w === 'dartgun' || ev.w === 'nailer') break;
          }
          for (let k = 0; k + 3 < ev.ends.length + 1; k += 4) {
            if (k + 2 >= ev.ends.length) break;
            if (Math.random() < (def && def.pellets > 1 ? 0.45 : 0.9)) this.fx.tracer(ox, oy, oz, ev.ends[k], ev.ends[k + 1], ev.ends[k + 2], color, 0.05);
          }
          break;
        }
        case 'impact':
          tmpV.set(ev.x, ev.y, ev.z); tmpN.set(ev.nx, ev.ny, ev.nz);
          this.fx.impact(tmpV, tmpN, ev.k);
          break;
        case 'pimpact': {
          this.scrapFx.impact(ev.k, ev.x, ev.y, ev.z, ev.nx, ev.ny, ev.nz, ev.hit, ev.v, ev.dx, ev.dy, ev.dz);
          this.labFx.impact(ev.k, ev.x, ev.y, ev.z, ev.nx, ev.ny, ev.nz, ev.hit, ev.dx, ev.dy, ev.dz);
          const snd = pimpactSound(PROJ_KINDS[ev.k], ev.hit);
          if (snd) audio.impact(snd, { x: ev.x, y: ev.y, z: ev.z }, ev.hit === 0 || ev.hit === 2);
          break;
        }
        case 'zap':
          this.scrapFx.zap(ev.x, ev.y, ev.z);
          audio.impact('impZap', { x: ev.x, y: ev.y, z: ev.z }, false);
          this.lights.flash(ev.x, ev.y, ev.z, 0x80b0ff, 5, 4, 0.08);
          break;
        case 'hit': {
          const src = ev.p >= 0 ? s.players.find((p) => p.id === ev.p) : null;
          // damage over time (burning, corrosion, gas: pt -2) twitches the body; no blood spray, no hitmarker, no thud
          const dot = ev.pt === -2;
          this.enemyViews.onHit(ev.id, ev.r, ev.pt ?? -1, dot ? 0 : ev.dmg, ev.x, ev.z, src ? src.x : ev.x, src ? src.z : ev.z);
          if (dot) break;
          if (ev.p === me) { this.hud.hitmarker(ev.r === 1 || ev.crit, false); audio.hitmarker(ev.r === 1, false); }
          audio.flesh({ x: ev.x, y: ev.y, z: ev.z }, ev.dmg > 600);
          break;
        }
        case 'wound':
          this.enemyViews.onWound(ev.id, ev.pt, ev.x, ev.y, ev.z, ev.dx, ev.dy, ev.dz, ev.lv, ev.big, ev.k === 1);
          break;
        case 'sever': {
          this.enemyViews.onSever(ev.id, ev.pt, ev.dx, ev.dy, ev.dz, ev.ex);
          const p = this.enemyPos(ev.id);
          if (p) audio.flesh({ x: p.x, y: p.y, z: p.z }, true);
          break;
        }
        case 'kill': {
          const force = ev.ex ? 14 : 5;
          this.enemyViews.onKill(ev.id, ev.r, ev.ix, ev.iy, ev.iz, ev.ex, force, ev.cut ?? 0, ev.pt ?? -1);
          if (ev.p === me) { this.hud.hitmarker(ev.r === 1, true); audio.hitmarker(ev.r === 1, true); }
          if (ev.t === 5) { this.addShake(0.8); this.hud.showBanner('COLOSSO ABATIDO', 'Recompensa liberada', '#ffb02e', 4); }
          break;
        }
        case 'swell':
          audio.special('swell', { x: ev.x, y: ev.y + 1, z: ev.z });
          break;
        case 'burst': {
          this.enemyViews.burst(ev.x, ev.z);
          burstFx(this.fx, ev.x, ev.y, ev.z, ev.r);
          audio.special('burst', { x: ev.x, y: ev.y + 1, z: ev.z });
          this.lights.flash(ev.x, ev.y + 1, ev.z, 0x9bc13a, 3, 6, 0.15);
          this.addShake(0.45, ev.x, ev.z);
          break;
        }
        case 'scream': {
          screamFx(this.fx, ev.x, ev.y, ev.z);
          audio.special('scream', { x: ev.x, y: ev.y, z: ev.z });
          this.addShake(0.5, ev.x, ev.z);
          break;
        }
        case 'lash': {
          this.enemyViews.lash(ev.id, ev.x, ev.z, ev.p);
          const p = this.enemyPos(ev.id);
          audio.special(ev.p >= 0 ? 'lashHit' : 'lash', p);
          if (ev.p === me) { this.hud.message('Puxado! Atire na Aberração para se soltar', '#ff6a5a'); this.addShake(0.5); }
          break;
        }
        case 'grab': {
          const p = this.enemyPos(ev.id);
          audio.special('grab', p);
          if (ev.p === me) { this.hud.message('Agarrado! Atire no Desmembrado para se soltar', '#ff6a5a'); this.addShake(0.4); }
          if (p) this.fx.bloodHit(p.x, p.y - 0.6, p.z, 0, 0.3, 0, 4);
          break;
        }
        case 'release':
          if (ev.p === me) audio.special('release', null);
          break;
        case 'dash': {
          const p = this.enemyPos(ev.id);
          if (p) audio.special('dash', p);
          break;
        }
        case 'drop': {
          const p = this.enemyPos(ev.id);
          if (p) audio.special('drop', p);
          break;
        }
        case 'land': {
          landFx(this.fx, ev.x, ev.z);
          audio.special('land', { x: ev.x, y: this.world.floorAt(ev.x, ev.z) + 0.3, z: ev.z });
          this.addShake(0.2, ev.x, ev.z);
          break;
        }
        case 'rupture':
          ruptureFx(this.fx, ev.x, ev.y, ev.z);
          audio.special('rupture', { x: ev.x, y: ev.y, z: ev.z });
          break;
        case 'pts':
          if (ev.p === me || (s.eco === 'shared' && ev.p < 0)) this.hud.addPoints(ev.n);
          break;
        case 'hurt':
          if (ev.p === me) {
            const ang = Math.atan2(ev.fx - this.ctrl.x, ev.fz - this.ctrl.z);
            // screen angle: 0 = ahead
            const rel = -(ang - Math.atan2(-Math.sin(this.ctrl.yaw), -Math.cos(this.ctrl.yaw)));
            this.hud.damageFrom(rel);
            audio.hurt();
            this.hurtFlash = Math.min(1, this.hurtFlash + 0.35 + ev.dmg / 120);
            this.addShake(0.25 + ev.dmg / 200);
          }
          break;
        case 'attack': {
          const p = this.enemyPos(ev.id);
          const e = s.enemies.find((q) => q[0] === ev.id);
          if (p && e && Math.random() < 0.6) audio.growl(e[1], p);
          break;
        }
        case 'bhit': {
          this.barricades.hit(ev.id, ev.torn);
          const c = this.barricades.center(ev.id);
          if (c) { if (ev.torn) audio.woodBreak(c); else audio.woodHit(c, Math.random() < 0.5); }
          // the Desmembrado strains and grunts with every plank it rips
          if (c && s.enemies.some((q) => q[1] === EnemyType.Dismembered && Math.hypot(q[2] - c.x, q[4] - c.z) < 4)) audio.special('effort', c);
          break;
        }
        case 'bfix': {
          this.barricades.fixed(ev.id);
          const c = this.barricades.center(ev.id);
          const done = ev.b >= BARRICADE.boards;
          if (c) audio.boardFixed(c, ev.p === me, done);
          if (ev.p === me) {
            if (done) { this.rebuiltFlash = 1.4; this.rebuiltId = ev.id; }
            else if (c) audio.woodHandle(c);
          }
          break;
        }
        case 'bapproach': {
          // a creature has reached a window from the campus: a growl outside and its hands on the frame
          const c = this.barricades.center(ev.id);
          const e = s.enemies.find((q) => q[0] === ev.z);
          if (c) {
            audio.growl(e ? e[1] : 0, c);
            if (Math.random() < 0.6) audio.woodHit(c, false);
          }
          break;
        }
        case 'bswipe': {
          const c = this.barricades.center(ev.id);
          if (c) audio.woodHit(c, false);
          break;
        }
        case 'door': {
          const d = this.map.doors[ev.id];
          audio.door({ x: d.x, y: 1.5, z: d.z });
          if (ev.p === me) audio.buy();
          break;
        }
        case 'secret': {
          const sw = this.map.secrets[ev.id];
          audio.explosion({ x: sw.x, y: 1.5, z: sw.z }, 2, 'secret');
          this.hud.showBanner('PASSAGEM SECRETA', 'Algo antigo aguarda lá dentro', '#ff5a3a', 3.5);
          break;
        }
        case 'buy':
          if (ev.p === me) {
            if (ev.what === 'perk' || ev.what === 'relic') {
              audio.perkJingle(ev.item);
              const pk = PERKS[ev.item];
              if (pk) this.hud.showBanner(pk.name.toUpperCase(), pk.desc, pk.css, 3);
              if (ev.what === 'relic') this.hud.message('A relíquia concedeu uma vantagem e uma mutação!', '#ff7a5a');
            } else audio.buy();
            if ((ev.what === 'box' || ev.what === 'weapon') && ARSENAL_IDS.includes(ev.item) && recordObtained(ev.item, Date.now(), ev.what === 'box' ? 'box' : 'wall')) {
              const d = WEAPONS[ev.item];
              const rev = isRevolver(ev.item);
              this.hud.showBanner(d.name.toUpperCase(), `${rev ? 'Revólver' : 'Pistola'} ${RARITY_LABEL[d.rarity].toLowerCase()} ${rev ? 'adicionado' : 'adicionada'} ao Arsenal`, RARITY_COLOR[d.rarity], 3);
            }
            if (ev.what === 'weapon' || ev.what === 'box' || ev.what === 'pap') this.hud.message(`Você pegou: ${weaponName(ev.item, ev.what === 'pap' ? (this.me?.w.find((w) => w.id === ev.item)?.tier ?? 0) : 0)}`);
            if (ev.what === 'ammo') this.hud.message('Munição reabastecida');
          }
          break;
        case 'deny':
          if (ev.p === me) { audio.deny(); this.hud.message(ev.why, '#ff6a5a'); }
          break;
        case 'boxroll': {
          const b = this.map.boxSpots[ev.spot];
          audio.boxJingle({ x: b.x, y: 1.2, z: b.z });
          break;
        }
        case 'boxmove':
          this.hud.message('A caixa misteriosa fugiu para outro lugar...', '#9ad0ff');
          audio.roar({ x: this.map.boxSpots[ev.from].x, y: 1, z: this.map.boxSpots[ev.from].z }, false);
          break;
        case 'pap':
          audio.papSound({ x: this.map.pap.x, y: 1.4, z: this.map.pap.z });
          break;
        case 'explode':
          this.explode(ev.x, ev.y, ev.z, ev.r, ev.k);
          break;
        case 'charge':
          // another player's coils charging (the local player hears and sees their own through labHold / the viewmodel)
          if (ev.p !== me) {
            audio.labCharge('p' + ev.p, ev.on, WEAPONS.railgun.charge?.time ?? 0.7);
            const pid = ev.p;
            this.labFx.setCharging(pid, ev.on, () => {
              const q = this.latest?.players.find((pp) => pp.id === pid);
              return q ? tmpC.set(q.x - Math.sin(q.yaw) * 0.55, q.y + 1.35, q.z - Math.cos(q.yaw) * 0.55) : null;
            });
          }
          break;
        case 'cone': case 'wave': {
          // the flame stream and the pressure fronts of other players (the local player's own are drawn as they fire)
          if (ev.p !== me) {
            const shooter = s.players.find((p) => p.id === ev.p);
            let ox = ev.o[0], oy = ev.o[1] - 0.15, oz = ev.o[2];
            if (shooter) { ox += -Math.sin(shooter.yaw) * 0.6; oz += -Math.cos(shooter.yaw) * 0.6; }
            if (ev.e === 'cone') this.labFx.flame(ox, oy, oz, ev.d[0], ev.d[1], ev.d[2], ev.r, false, ev.p);
            else this.labFx.wave(ox, oy, oz, ev.d[0], ev.d[1], ev.d[2], ev.r, ev.a, false);
          }
          if (ev.e === 'wave') for (const id of ev.ids) {
            const e = s.enemies.find((q) => q[0] === id);
            if (e) this.labFx.waveHit(e[2], e[3], e[4], ev.d[0], ev.d[2]);
          }
          break;
        }
        case 'arc':
          this.fx.arc(ev.pts);
          if (ev.pts.length >= 3) audio.zap({ x: ev.pts[0], y: ev.pts[1], z: ev.pts[2] }, 0.7);
          if (ev.pts.length >= 6) this.lights.flash(ev.pts[3], ev.pts[4], ev.pts[5], 0x80b0ff, 10, 6, 0.15);
          break;
        case 'round':
          audio.roundStart(ev.boss);
          this.hud.showBanner(`RODADA ${ev.n}`, ev.boss ? 'O COLOSSO DESPERTOU' : ev.n === 1 ? 'Sobreviva' : '', '#c22b22', 4);
          break;
        case 'roundEnd':
          audio.roundEnd();
          this.hud.showBanner(`RODADA ${ev.n} SOBREVIVIDA`, '', '#e8e2d0', 3);
          break;
        case 'power': {
          audio.powerup(ev.k);
          const names: Record<string, [string, string]> = {
            ammo: ['MUNIÇÃO MÁXIMA', 'Reservas reabastecidas para todos'], double: ['PONTOS EM DOBRO', '30 segundos'],
            insta: ['MORTE INSTANTÂNEA', '30 segundos'], nuke: ['DETONAÇÃO', 'Todos os infectados próximos eliminados'], cash: ['SUPRIMENTOS', 'Pontos extras para a equipe'],
          };
          const n = names[ev.k];
          if (n) this.hud.showBanner(n[0], n[1], '#6cff5a', 3);
          if (ev.k === 'nuke') { this.screenFlash = 1.2; this.addShake(0.7); }
          break;
        }
        case 'down': {
          const p = s.players.find((q) => q.id === ev.p);
          if (ev.p === me) { audio.downed(); this.input.lmb = false; }
          else this.hud.message(`${p?.name ?? 'Aliado'} caiu! Segure E perto dele para reanimar`, '#ff6a5a');
          break;
        }
        case 'revived': {
          const p = s.players.find((q) => q.id === ev.p);
          if (ev.p === me) audio.revived();
          this.hud.message(`${p?.name ?? 'Aliado'} foi reanimado`, '#6cff8a');
          break;
        }
        case 'dead': {
          const p = s.players.find((q) => q.id === ev.p);
          this.hud.message(ev.p === me ? 'Você sangrou até a morte' : `${p?.name ?? 'Aliado'} morreu`, '#ff4a3a');
          break;
        }
        case 'respawn':
          if (ev.p === me) { const p = this.playerPos(me); if (p) this.ctrl.teleport(p.x, p.y - 1.4, p.z); this.hud.message('Você voltou à luta'); }
          break;
        case 'boss':
          this.hud.showBanner(ev.phase === 2 ? 'O COLOSSO ENFURECE' : 'FÚRIA FINAL', 'Mire nos núcleos brilhantes', '#ff4a2a', 3);
          this.addShake(0.6);
          break;
        case 'slam':
          this.fx.shockwave(ev.x, ev.z, ev.r * 1.5);
          audio.slam({ x: ev.x, y: 0.5, z: ev.z });
          this.addShake(0.3 + ev.r * 0.08, ev.x, ev.z);
          for (let i = 0; i < 10; i++) this.fx.debris.spawn(ev.x, this.world.floorAt(ev.x, ev.z) + 0.1, ev.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.05 + Math.random() * 0.1, new THREE.Color(0x5a5550), 5);
          break;
        case 'warn':
          this.fx.shockwave(ev.x, ev.z, ev.r * 1.3, [1.6, 0.25, 0.1]);
          break;
        case 'destroy':
          break; // handled via destroyed list
        case 'leap': {
          const p = this.enemyPos(ev.id);
          if (p) audio.screech(p);
          break;
        }
        case 'roar': {
          const p = this.enemyPos(ev.id);
          const e = s.enemies.find((q) => q[0] === ev.id);
          if (p) audio.roar(p, e ? e[1] === 5 : false);
          if (e && e[1] === 5) this.addShake(0.4, p?.x, p?.z);
          break;
        }
        case 'vent':
          audio.mech(0, { x: ev.x, y: 2, z: ev.z });
          for (let i = 0; i < 8; i++) this.fx.alpha.spawn({ x: ev.x, y: 2.2, z: ev.z, vx: (Math.random() - 0.5) * 2, vy: -0.5, vz: (Math.random() - 0.5) * 2, max: 1.5, size: 0.5, grow: 1, r: 0.35, g: 0.33, b: 0.3, a: 0.4 });
          break;
        case 'melee':
          if (ev.p === me) audio.melee(ev.hit);
          break;
        case 'throw':
          if (ev.p < 0) { const p = this.enemyPos(-ev.p); if (p) audio.roar(p, false); }
          break;
        case 'pick':
          if (ev.p === me) { audio.pick(); const u = UPGRADES[ev.up]; if (u) this.hud.message(`Mutação: ${u.name}`, '#b05cff'); }
          break;
        case 'msg':
          this.hud.message(ev.text);
          break;
      }
    }
  }

  // ------------------------------------------------------------------ interpolation
  private interpolated(): { enemies: number[][]; players: PlayerSnap[] } | null {
    if (!this.snaps.length) return null;
    const delay = this.t.local ? 0.05 : 0.1;
    const rt = this.serverClock - delay;
    let a = this.snaps[0], b = this.snaps[this.snaps.length - 1];
    for (let i = this.snaps.length - 1; i > 0; i--) {
      if (this.snaps[i - 1].s.time <= rt) { a = this.snaps[i - 1]; b = this.snaps[i]; break; }
    }
    const span = b.s.time - a.s.time;
    const f = span > 0 ? Math.max(0, Math.min(1, (rt - a.s.time) / span)) : 1;
    const amap = new Map<number, number[]>();
    for (const e of a.s.enemies) amap.set(e[0], e);
    const enemies = b.s.enemies.map((e) => {
      const p = amap.get(e[0]);
      if (!p) return e;
      const out = e.slice();
      out[2] = p[2] + (e[2] - p[2]) * f;
      out[3] = p[3] + (e[3] - p[3]) * f;
      out[4] = p[4] + (e[4] - p[4]) * f;
      let dy = e[5] - p[5];
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      out[5] = p[5] + dy * f;
      return out;
    });
    const pmap = new Map<number, PlayerSnap>();
    for (const p of a.s.players) pmap.set(p.id, p);
    const players = b.s.players.map((p) => {
      const q = pmap.get(p.id);
      if (!q) return p;
      let dy = p.yaw - q.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      return { ...p, x: q.x + (p.x - q.x) * f, y: q.y + (p.y - q.y) * f, z: q.z + (p.z - q.z) * f, yaw: q.yaw + dy * f, pitch: q.pitch + (p.pitch - q.pitch) * f };
    });
    return { enemies, players };
  }

  // ------------------------------------------------------------------ interactions
  /** Health of barricade `id` in snapshot `s` (full when it is not listed). */
  private barHp(s: Snapshot, id: number): number {
    const b = s.bar;
    if (b) for (let i = 0; i + 1 < b.length; i += 2) if (b[i] === id) return b[i + 1];
    return BARRICADE.boards * BARRICADE.boardHp;
  }

  private findInteract(me: PlayerSnap, s: Snapshot): Interactable | null {
    const m = this.map;
    const x = this.ctrl.x, z = this.ctrl.z;
    const pts = me.pts;
    let best: Interactable | null = null;
    const consider = (it: Interactable) => { if (!best || it.dist < best.dist) best = it; };
    const key = '<b class="key">E</b>';
    if (me.st !== PS_ALIVE) return null;
    // revive
    for (const p of s.players) {
      if (p.id === this.myId || p.st !== PS_DOWNED) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= REVIVE_RANGE) consider({ text: `Segure ${key} para reanimar <b>${p.name}</b>`, cost: 0, afford: true, send: null, dist: d - 1, revive: p.id });
    }
    // damaged barricades in reach
    for (const en of m.entries) {
      const up = this.barricades.planksUp(en.id);
      const hp = this.barHp(s, en.id);
      if (hp >= BARRICADE.boards * BARRICADE.boardHp || !inRebuildReach(en, x, z)) continue;
      const dist = Math.hypot(en.x + en.nx - x, en.z + en.nz - z);
      const paid = me.rbn < paidBoards(s.round);
      const pips = Array.from({ length: BARRICADE.boards }, (_, i) => `<i class="${i < up ? 'on' : ''}"></i>`).join('');
      consider({
        text: `SEGURE ${key} PARA RECONSTRUIR${paid ? ` <small>+${BARRICADE.boardPoints} por tábua</small>` : ''}<span class="planks">${pips}</span>`,
        cost: 0, afford: true, send: null, dist: dist - 0.6, rebuild: en.id,
      });
    }
    for (const d of m.doors) {
      if (this.world.doorOpen[d.id]) continue;
      const dist = Math.hypot(d.x - x, d.z - z);
      if (dist <= INTERACT_RANGE + d.width / 2) consider({ text: `${key} Liberar passagem — <b>${d.cost}</b>`, cost: d.cost, afford: pts >= d.cost, send: { t: 'use', kind: 'door', id: d.id }, dist: dist - d.width / 2 });
    }
    for (const wb of m.wallbuys) {
      const dist = Math.hypot(wb.x - x, wb.z - z);
      if (dist > INTERACT_RANGE || !this.zoneOpen.has(m.zoneOfRoom[wb.room])) continue;
      const def = WEAPONS[wb.weapon];
      const owned = me.w.find((w) => w.id === wb.weapon);
      if (owned) {
        const full = tierReserve(def, owned.tier, 1 + 0.3 * (me.up.ammo ?? 0));
        const c = ammoCost(def, owned.tier);
        consider({ text: owned.reserve >= full ? `Munição cheia — ${def.name}` : `${key} Munição ${owned.tier > 0 ? '(aprimorada) ' : ''}— <b>${c}</b>`, cost: c, afford: pts >= c && owned.reserve < full, send: owned.reserve >= full ? null : { t: 'use', kind: 'wall', id: wb.id }, dist });
      } else {
        const c = def.wallCost ?? 1500;
        consider({ text: `${key} Comprar <b>${def.name}</b> — <b>${c}</b>`, cost: c, afford: pts >= c, send: { t: 'use', kind: 'wall', id: wb.id }, dist });
      }
    }
    for (let i = 0; i < m.perks.length; i++) {
      const sp = m.perks[i];
      const dist = Math.hypot(sp.useX - x, sp.useZ - z);
      if (dist > INTERACT_RANGE + 0.5 || !this.zoneOpen.has(m.zoneOfRoom[sp.room])) continue;
      const pk = PERKS[sp.perk];
      if (me.perks.includes(sp.perk)) consider({ text: `${pk.name} — já adquirida`, cost: 0, afford: true, send: null, dist });
      else consider({ text: `${key} <b style="color:${pk.css}">${pk.name}</b> — <b>${pk.cost}</b><br><small>${pk.desc}</small>`, cost: pk.cost, afford: pts >= pk.cost, send: { t: 'use', kind: 'perk', id: i }, dist });
    }
    {
      const b = s.box;
      const sp = m.boxSpots[b.spot];
      const dist = Math.hypot(sp.useX - x, sp.useZ - z);
      if (dist <= INTERACT_RANGE + 0.5 && this.zoneOpen.has(m.zoneOfRoom[sp.room])) {
        if (b.state === BOX_IDLE) consider({ text: `${key} Caixa Misteriosa — <b>${MYSTERY_BOX_COST}</b>`, cost: MYSTERY_BOX_COST, afford: pts >= MYSTERY_BOX_COST, send: { t: 'use', kind: 'box', id: b.spot }, dist });
        else if (b.state === BOX_OFFER && b.owner === this.myId && b.weapon !== 'skull') {
          const def = WEAPONS[b.weapon];
          consider({ text: `${key} Pegar <b style="color:${def ? RARITY_COLOR[def.rarity] : 'inherit'}">${def?.name ?? b.weapon}</b>${def ? ` <small style="color:${RARITY_COLOR[def.rarity]}">${RARITY_LABEL[def.rarity]}</small>` : ''}${me.w.length >= 2 + (me.up.mule ? 1 : 0) ? ' <small>(substitui a arma atual)</small>' : ''}`, cost: 0, afford: true, send: { t: 'use', kind: 'box', id: b.spot }, dist });
        } else if (b.state === BOX_ROLLING) consider({ text: 'A caixa está girando...', cost: 0, afford: true, send: null, dist });
      }
    }
    {
      const sp = m.pap;
      const dist = Math.hypot(sp.useX - x, sp.useZ - z);
      if (dist <= INTERACT_RANGE + 0.5 && this.zoneOpen.has(m.zoneOfRoom[sp.room])) {
        const pap = s.pap;
        const w = me.w[me.slot];
        if (pap.state === PAP_IDLE && w) {
          if (w.tier >= 3) consider({ text: 'Arma já está no nível máximo', cost: 0, afford: false, send: null, dist });
          else {
            const c = TIER_COST[w.tier];
            consider({ text: `${key} Reforjar <b>${weaponName(w.id, w.tier)}</b> → <b style="color:#${TIER_COLOR[w.tier + 1].toString(16).padStart(6, '0')}">${weaponName(w.id, w.tier + 1)}</b> — <b>${c}</b>`, cost: c, afford: pts >= c, send: { t: 'use', kind: 'pap', id: 0 }, dist });
          }
        } else if (pap.state === PAP_READY && pap.owner === this.myId) consider({ text: `${key} Pegar <b>${weaponName(pap.weapon, pap.tier)}</b>`, cost: 0, afford: true, send: { t: 'use', kind: 'pap', id: 0 }, dist });
        else if (pap.state !== PAP_IDLE) consider({ text: 'O altar está em uso...', cost: 0, afford: true, send: null, dist });
      }
    }
    if (m.relic && !me.relic) {
      const r = m.relic;
      const sec = m.secrets.find((q) => q.secretRoom === r.room);
      const dist = Math.hypot(r.useX - x, r.useZ - z);
      if (sec && this.world.secretOpen[sec.id] && dist <= INTERACT_RANGE + 0.5) consider({ text: `${key} Tocar a <b style="color:#ff5a3a">Relíquia Pulsante</b>`, cost: 0, afford: true, send: { t: 'use', kind: 'relic', id: 0 }, dist });
    }
    return best;
  }

  // ------------------------------------------------------------------ frame
  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.realDt = Math.min(0.5, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.fpsAcc += dt; this.fpsFrames++;
    if (this.fpsAcc > 0.5) { this.fps = this.fpsFrames / this.fpsAcc; this.fpsAcc = 0; this.fpsFrames = 0; }
    this.t.update(dt, this.paused);
    if (!this.paused || !this.t.local) this.serverClock += dt;
    const t0 = performance.now();
    try {
      this.step(dt);
    } catch (err) {
      console.error(err);
    }
    this.logFrame(this.realDt * 1000, performance.now() - t0);
    this.input.endFrame();
    if (!this.loadedSent && ++this.framesDrawn >= Game.FRAMES_BEFORE_READY) {
      this.loadedSent = true;
      this.t.send({ t: 'loaded' });
    }
  };

  /**
   * Hooks for the benchmark and the browser checks: the local player's controller and input, the graphics level
   * (switched without touching the saved preference) and what the last frame drew.
   */
  get automation() {
    return {
      ctrl: this.ctrl,
      input: this.input,
      renderer: this.renderer,
      map: this.map,
      me: this.myId,
      latest: () => this.latest,
      quality: () => this.gfx.level,
      setQuality: (q: number) => { if (q !== this.gfx.level) this.applyGfx(q, true); },
      /** the explosion the players would see for a server 'explode' event (drawing only) */
      explode: (x: number, y: number, z: number, r: number, k: string) => this.explode(x, y, z, r, k),
    };
  }

  /** Real frame times for the FPS panel: current, average and 1% low over the last ~10 s, CPU time of a frame. */
  private logFrame(ms: number, cpu: number) {
    const n = this.frameLog.length;
    this.frameLog[this.frameN % n] = ms;
    this.cpuLog[this.frameN % n] = cpu;
    this.frameN++;
    this.perfT += ms;
    if (this.perfT < 500) return;
    this.perfT = 0;
    this.perf = this.frameStats(10000);
  }

  /** Statistics of the frames drawn over the last `windowMs` (measured, never estimated). */
  frameStats(windowMs: number) {
    const n = this.frameLog.length, have = Math.min(this.frameN, n);
    const times: number[] = [];
    let sum = 0, cpu = 0;
    for (let i = 1; i <= have && sum < windowMs; i++) {
      const k = (this.frameN - i) % n;
      times.push(this.frameLog[k]);
      sum += this.frameLog[k];
      cpu += this.cpuLog[k];
    }
    if (times.length < 10) return null;
    const avgMs = sum / times.length;
    times.sort((a, b) => b - a);
    // 1% low: the frame rate of the slowest 1% of frames
    const worst = times.slice(0, Math.max(1, Math.ceil(times.length * 0.01)));
    const lowMs = worst.reduce((a, b) => a + b, 0) / worst.length;
    return { avg: 1000 / avgMs, low: 1000 / lowMs, ms: avgMs, cpu: cpu / times.length, scale: this.renderer.resolutionScale, frames: times.length };
  }

  /** An explosion as the players see and hear it (server 'explode' event). */
  private explode(x: number, y: number, z: number, r: number, k: string) {
    if (k === 'bottle') this.scrapFx.fireworks(x, y, z, r);
    else if (k === 'ricochet') this.labFx.burst(x, y, z, r);
    else this.fx.explosion(x, y, z, r, k);
    audio.explosion({ x, y, z }, r, k);
    if (k !== 'ricochet') this.lights.flash(x, y + 0.5, z, k === 'plasma' ? 0x40ff90 : k === 'bottle' ? 0xffc8a0 : 0xff8a3a, k === 'bottle' ? 14 : 30, r * 3, k === 'bottle' ? 0.2 : 0.35);
    this.addShake((0.15 + r * 0.06) * (k === 'bottle' || k === 'ricochet' ? 0.4 : 1), x, z);
  }

  /** frames that must be drawn before telling the server this client is ready */
  static readonly FRAMES_BEFORE_READY = 3;
  private loadedSent = false;
  private framesDrawn = 0;
  /** players the server is still waiting for (match clock on hold) */
  private othersLoading = 0;

  private step(dt: number) {
    const s = this.latest;
    const me = this.me;
    const inp = this.input;
    const active = inp.locked && !this.paused;
    const def = me && me.w[me.slot] ? WEAPONS[me.w[me.slot].id] : null;
    const w = me ? me.w[me.slot] : undefined;
    const alive = !!me && me.st === PS_ALIVE;
    const downed = !!me && me.st === PS_DOWNED;
    const dead = !!me && me.st === PS_DEAD;
    const over = !!s && s.phase === PHASE_OVER;

    // ---------------- dances (B: tap = dance again / stop, hold = choose on the wheel)
    this.danceInput(me, active, alive, over);

    // ---------------- look
    const sens = 0.0022 * this.prefs.sensitivity * (1 - this.ads * 0.45 * (def?.scope ? 1.4 : 1));
    if (active && this.wheel.open) {
      this.wheel.move(inp.mouseDX, inp.mouseDY);
      this.lookDX = this.lookDY = 0;
    } else if (active && this.dance !== NO_DANCE) {
      // dancing: the mouse swings the camera around the dancer
      this.orbitYaw -= inp.mouseDX * sens;
      this.orbitPitch = Math.max(-1.0, Math.min(0.7, this.orbitPitch - inp.mouseDY * sens * (this.prefs.invertY ? -1 : 1)));
      this.lookDX = this.lookDY = 0;
    } else if (active) {
      this.ctrl.yaw -= inp.mouseDX * sens;
      this.ctrl.pitch -= inp.mouseDY * sens * (this.prefs.invertY ? -1 : 1);
      this.ctrl.pitch = Math.max(-1.5, Math.min(1.5, this.ctrl.pitch));
      this.lookDX = inp.mouseDX; this.lookDY = inp.mouseDY;
    } else { this.lookDX = this.lookDY = 0; }

    // ---------------- choices (roguelite)
    if (me?.choice && active && !this.wheel.open) {
      for (let i = 0; i < 3; i++) if (inp.wasPressed('Digit' + (i + 1))) this.t.send({ t: 'pick', index: i });
    }

    // ---------------- movement
    const k = (c: string) => active && inp.down.has(c);
    const fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    const right = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    if (active && inp.wasPressed('KeyC')) this.crouchToggle = !this.crouchToggle;
    if (fwd < 0 || k('ShiftLeft')) { /* sprint cancels crouch toggle */ if (k('ShiftLeft')) this.crouchToggle = false; }
    // ADS
    if (this.prefs.toggleAds) { if (active && inp.adsPressed) this.adsToggled = !this.adsToggled; }
    const wantAds = (this.prefs.toggleAds ? this.adsToggled : active && inp.rmb) && !!w && (alive || downed) && this.vm.currentKey !== '' && this.prevRl <= 0 || false;
    const speedMult = me ? (me.perks.includes('swift') ? 1.15 : 1) * (1 + 0.08 * (me.up.speed ?? 0)) : 1;
    this.sprintBlock = Math.max(0, this.sprintBlock - dt);
    // held by a creature: the server owns the position (it drags or pins the survivor); aiming and shooting stay free
    const held = !!me && me.hold > 0 && !dead;
    if (held && me) {
      const k = Math.min(1, dt * 14);
      this.ctrl.teleport(this.ctrl.x + (me.x - this.ctrl.x) * k, this.ctrl.y + (me.y - this.ctrl.y) * k, this.ctrl.z + (me.z - this.ctrl.z) * k);
    }
    this.wasHeld = held ? 1 : 0;
    if (!dead) {
      this.ctrl.update(dt, {
        fwd, right, jump: active && inp.wasPressed('Space'), crouch: k('ControlLeft') || k('ControlRight') || this.crouchToggle,
        sprint: k('ShiftLeft') && this.sprintBlock <= 0, ads: wantAds, downed, speedMult, weaponMoveMult: def?.moveMult ?? 1, frozen: over || held,
      });
    }
    // aim-in speed by weapon family: light guns snap up, heavy ones come up slowly
    const adsRate = !def ? 12 : def.scope ? 8 : def.category === 'pistol' ? 15 : def.category === 'smg' ? 14 : def.category === 'lmg' ? 7.5 : def.category === 'shotgun' || def.category === 'special' ? 10 : 11;
    this.ads += ((wantAds && !this.ctrl.sprinting ? 1 : 0) - this.ads) * Math.min(1, dt * adsRate);

    // ---------------- weapons
    // hands busy nailing planks: no shooting (the server would let go of the barricade anyway)
    if (me && s && !over) this.weapons(dt, me, s, active && !this.wheel.open && this.rebuilding < 0, alive, downed);

    // ---------------- interaction
    let prompt: Interactable | null = null;
    if (me && s && !over) {
      prompt = this.findInteract(me, s);
      if (this.rebuilding >= 0 && prompt?.rebuild !== this.rebuilding) { this.rebuilding = -1; this.t.send({ t: 'rebuild', id: -1 }); }
      if (prompt?.revive !== undefined) {
        const holding = k('KeyE');
        if (holding && this.reviving !== prompt.revive) { this.reviving = prompt.revive; this.t.send({ t: 'revive', target: prompt.revive }); }
        if (!holding && this.reviving >= 0) { this.reviving = -1; this.t.send({ t: 'revive', target: -1 }); }
      } else if (prompt?.rebuild !== undefined) {
        // hold E: the server nails a plank on every time the bar fills; letting go stops it (the planks already up stay)
        if (this.reviving >= 0) { this.reviving = -1; this.t.send({ t: 'revive', target: -1 }); }
        const holding = active && k('KeyE');
        if (holding && this.rebuilding !== prompt.rebuild) {
          this.rebuilding = prompt.rebuild;
          this.t.send({ t: 'rebuild', id: prompt.rebuild });
          const c = this.barricades.center(prompt.rebuild);
          if (c) audio.woodHandle(c);
        }
        if (!holding && this.rebuilding >= 0) { this.rebuilding = -1; this.t.send({ t: 'rebuild', id: -1 }); }
      } else {
        if (this.reviving >= 0) { this.reviving = -1; this.t.send({ t: 'revive', target: -1 }); }
        if (prompt?.send && active && inp.wasPressed('KeyE')) {
          if (!prompt.afford && prompt.cost > 0) { audio.deny(); this.hud.message('Pontos insuficientes', '#ff6a5a'); }
          else this.t.send(prompt.send);
        }
      }
    }

    // ---------------- send input
    this.inputTimer -= dt;
    if (this.inputTimer <= 0 && me && !dead) {
      this.inputTimer = 1 / INPUT_RATE;
      this.t.send({
        t: 'input', seq: ++this.inputSeq, x: +this.ctrl.x.toFixed(3), y: +this.ctrl.y.toFixed(3), z: +this.ctrl.z.toFixed(3),
        yaw: +(this.dance !== NO_DANCE ? this.danceYaw : this.ctrl.yaw).toFixed(3), pitch: +(this.dance !== NO_DANCE ? 0 : this.ctrl.pitch).toFixed(3),
        crouch: this.ctrl.crouching, sprint: this.ctrl.sprinting, ads: this.ads > 0.5,
      });
    }

    // ---------------- spectate when dead
    const cam = this.renderer.camera;
    let spectName: string | null = null;
    if (dead && s) {
      const alivePlayers = s.players.filter((p) => p.id !== this.myId && p.st !== PS_DEAD);
      if (alivePlayers.length) {
        if (!alivePlayers.some((p) => p.id === this.spectate) || (active && (inp.firePressed || inp.wasPressed('Space')))) {
          const idx = alivePlayers.findIndex((p) => p.id === this.spectate);
          this.spectate = alivePlayers[(idx + 1) % alivePlayers.length].id;
        }
      } else this.spectate = -1;
    } else this.spectate = -1;

    // ---------------- world views
    const interp = this.interpolated();
    if (interp) {
      if (this.latest) this.enemyViews.round = this.latest.round;
      this.enemyViews.marks.setView(cam.fov, this.renderer.renderer.domElement.height);
      this.enemyViews.holders.clear();
      if (s) for (const p of s.players) if (p.hold > 0) this.enemyViews.holders.add(p.hb);
      this.enemyViews.sync(interp.enemies, dt, cam.position);
      this.enemyViews.updateLashes(dt, (id) => {
        if (id === this.myId) return new THREE.Vector3(this.ctrl.x, this.ctrl.y + 1.4, this.ctrl.z);
        const p = interp.players.find((q) => q.id === id);
        return p ? new THREE.Vector3(p.x, p.y + 1.4, p.z) : null;
      });
      const self = this.dance !== NO_DANCE ? { x: this.ctrl.x, y: this.ctrl.y, z: this.ctrl.z, yaw: this.danceYaw, dance: this.dance, t0: this.danceT0 } : null;
      this.playerViews.update(interp.players, this.myId, dt, this.spectate, this.renderClock, self);
    }
    if (this.overT >= 0) {
      this.overT += this.realDt;
      this.enemyViews.partyTime = this.overT;
      if (this.overStats && (this.overT >= Game.OVER_SHOW || (this.overT > 1.5 && active && (inp.firePressed || inp.wasPressed('Space'))))) {
        const st = this.overStats;
        this.overStats = null;
        this.input.unlock();
        this.o.onOver(st);
      }
    }
    this.machines.update(dt, s, this.myId);
    if (s) this.barricades.sync(s.bar);
    this.barricades.update(dt);
    this.gas.sync(s?.gas, dt);
    this.pickups.update(dt);
    this.fx.update(dt);
    this.scrapFx.update(dt);
    this.labFx.update(dt);
    camoTime.value = this.time;

    // ---------------- camera
    const bob = this.ctrl.bob();
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = this.shake * this.shake;
    this.recoilPitch *= Math.max(0, 1 - dt * 9);
    this.recoilYaw *= Math.max(0, 1 - dt * 9);
    if (this.spectate >= 0 && interp) {
      const p = interp.players.find((q) => q.id === this.spectate)!;
      if (p) {
        cam.position.set(p.x, p.y + (p.st === PS_DOWNED ? 0.55 : p.crouch ? 1.05 : 1.62), p.z);
        cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
        spectName = p.name;
      }
    } else if (over) {
      // the team fell: the camera rises from the last stand and circles the dancing horde
      const t = Math.max(0, this.overT);
      const lift = Math.min(1, t / 1.5);
      const k = lift * lift * (3 - 2 * lift);
      const f = this.overFocus ??= this.hordeFocus();
      const tx = this.ctrl.x + (f.x - this.ctrl.x) * k, tz = this.ctrl.z + (f.z - this.ctrl.z) * k;
      this.orbitCamera(cam, tx, this.ctrl.y + 1.0, tz, f.yaw + t * 0.2, -0.12 - 0.28 * k, 1 + (f.r + 3.4) * k);
    } else if (this.dance !== NO_DANCE) {
      this.orbitDist += (3.1 - this.orbitDist) * Math.min(1, dt * 5);
      this.orbitCamera(cam, this.ctrl.x, this.ctrl.y + 1.2, this.ctrl.z, this.orbitYaw, this.orbitPitch, this.orbitDist);
    } else {
      cam.position.set(this.ctrl.x + bob.x * Math.cos(this.ctrl.yaw), this.ctrl.y + this.ctrl.eye + bob.y + this.ctrl.stepSmooth, this.ctrl.z - bob.x * Math.sin(this.ctrl.yaw));
      // deafened by a scream: the view sways and drifts a little (visual only: aim and movement stay the player's)
      const dz = this.daze;
      cam.rotation.set(
        this.ctrl.pitch + this.recoilPitch + (Math.random() - 0.5) * sh * 0.05 + Math.sin(this.time * 1.1) * 0.012 * dz,
        this.ctrl.yaw + this.recoilYaw + (Math.random() - 0.5) * sh * 0.05 + Math.sin(this.time * 0.73) * 0.03 * dz,
        bob.roll + (downed ? 0.25 : 0) + (Math.random() - 0.5) * sh * 0.03 + Math.sin(this.time * 0.9 + 1) * 0.05 * dz, 'YXZ',
      );
    }
    const adsFov = def ? def.adsFov : 1;
    const targetKick = this.ctrl.sprinting ? 6 : 0;
    this.fovKick += (targetKick - this.fovKick) * Math.min(1, dt * 6);
    const fov = (this.renderer.baseFov + this.fovKick) * (1 + (adsFov - 1) * this.ads);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    const fwdV = tmpV.set(0, 0, -1).applyQuaternion(cam.quaternion);
    audio.setListener(cam.position, fwdV.x, fwdV.y, fwdV.z);

    // viewmodel
    this.renderer.syncViewmodelCamera();
    this.vm.root.visible = !dead && !over && this.spectate < 0 && this.dance === NO_DANCE;
    if (me && alive) this.vm.setAmmo(this.displayMag(me));
    {
      // camera-local velocity (x right, z forward) for the gun's inertia; the camera's own footstep phase
      const sy = Math.sin(this.ctrl.yaw), cy = Math.cos(this.ctrl.yaw);
      const velX = this.ctrl.vx * cy - this.ctrl.vz * sy, velZ = -this.ctrl.vx * sy - this.ctrl.vz * cy;
      this.vm.update(dt, {
        ads: this.ads, sprint: this.ctrl.sprinting, speed: this.ctrl.speed, grounded: this.ctrl.grounded, crouch: this.ctrl.crouching, downed,
        lookDX: this.lookDX, lookDY: this.lookDY, velX, velZ, vy: this.ctrl.vy, gaitPhase: this.ctrl.bobPhase,
      }, this.paused ? dt : this.realDt);
    }
    // nailing planks: the gun goes down out of the way
    this.rebuildLower += ((this.rebuilding >= 0 ? 1 : 0) - this.rebuildLower) * Math.min(1, dt * 9);
    this.vm.root.position.y = -0.34 * this.rebuildLower;
    this.vm.root.rotation.x = -0.75 * this.rebuildLower;
    const scoped = !!def?.scope && this.ads > 0.92 && !dead;
    if (scoped) this.vm.root.visible = false;
    // spent casings and barrel smoke from the (screen-matched) ejection port / muzzle
    this.vm.setFovRatio(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(this.renderer.vmCamera.fov) / 2));
    const ejected = this.vm.takeEjects();
    for (const [id, c] of this.vm.takeCues()) audio.cue(id, c);
    // a survivor's own sidearm enters the arsenal record the first time they play with it
    if (me && def && def.id === startingWeapon(this.character) && ARSENAL_IDS.includes(def.id) && !this.arsenalSeen.has(def.id)) { this.arsenalSeen.add(def.id); recordObtained(def.id, Date.now(), 'character'); }
    if (ejected > 0 && def && !scoped) {
      const kind = def.pellets > 1 ? 2 : def.category === 'pistol' || def.category === 'smg' ? 0 : 1;
      for (let i = 0; i < ejected; i++) this.fx.casing(this.vm.ejectWorld, this.vm.ejectVelocity(new THREE.Vector3()), kind);
    }
    this.barrelHeat = Math.max(0, this.barrelHeat - dt * 0.18);
    if (this.barrelHeat > 0.2 && this.time - this.lastFireTime > 0.15 && !scoped && Math.random() < dt * 14 * Math.min(1, this.barrelHeat)) {
      const mp = this.vm.muzzleWorld;
      this.fx.wisp(mp.x, mp.y, mp.z, 0.05 + Math.min(0.12, this.barrelHeat * 0.08));
    }

    // atmosphere: fog per room
    const c = this.world.cellAt(cam.position.x, cam.position.z);
    const ri = c >= 0 ? this.map.room[c] : -1;
    const rf = ri >= 0 ? this.built.roomFog[ri] : null;
    // (a short view distance thickens the fog so that what is no longer drawn has already faded out)
    if (rf) this.renderer.setFogTarget(rf.color, Math.max(rf.density, fogForDistance(this.gfx.viewDist)));
    // the Escola's campus under a full moon: the open air is lit far brighter than the rooms (eased in and out at the doors)
    if (this.map.school) {
      const outside = ri >= 0 && this.map.rooms[ri].ceil === 0 && this.map.ceilH[c] === 0;
      const amb = this.renderer.ambient;
      this.moonT += ((outside ? 1 : 0) - this.moonT) * Math.min(1, dt * 1.6);
      amb.intensity = 0.85 + this.moonT * 1.55;
      amb.color.setHex(0x7a8696).lerp(MOON_SKY, this.moonT);
      amb.groundColor.setHex(0x2e2824).lerp(MOON_GROUND, this.moonT);
    }
    this.renderer.updateAtmosphere(dt, this.time);
    this.fx.setFog(this.renderer.fog.color, this.renderer.fog.density);
    // props past the point where the fog swallows them are not drawn at all
    {
      const fogR = 2.3 / Math.max(0.02, this.renderer.fog.density);
      const P = this.gfx;
      const propR = P.propDist > 0 ? Math.min(fogR, P.propDist) : fogR;
      this.props.update(cam.position.x, cam.position.z, propR, P.litterDist > 0 ? Math.min(propR, P.litterDist) : propR, P.decorDist > 0 ? Math.min(propR, P.decorDist) : propR);
      // scenery past the fog is not drawn (a little margin: nothing pops at the fog's edge); the machines and
      // barricades as far as the props
      this.chunks.update(cam.position.x, cam.position.z, fogR * 1.15);
      this.culler.update(cam.position.x, cam.position.z, P.propDist > 0 ? propR : fogR * 1.15);
    }
    // flashlight: dim it when a surface is right in front of the lens to avoid blowing out
    {
      const hit = this.world.raycast(cam.position.x, cam.position.y, cam.position.z, fwdV.x, fwdV.y, fwdV.z, 4);
      let d = hit.kind === -1 ? 4 : hit.t;
      // bodies right in front of the lens count too (a zombie grabbing at the player)
      for (const ep of this.enemyViews.positions()) {
        const ex = ep.x - cam.position.x, ey = ep.y + 1.1 - cam.position.y, ez = ep.z - cam.position.z;
        const along = ex * fwdV.x + ey * fwdV.y + ez * fwdV.z;
        if (along <= 0 || along > d) continue;
        const lat = Math.hypot(ex - fwdV.x * along, ey - fwdV.y * along, ez - fwdV.z * along);
        if (lat < 0.9) d = Math.max(0.3, along - 0.35);
      }
      const near = Math.min(1, Math.pow(Math.max(0.05, d) / 4, 1.6));
      this.flashNear += (near - this.flashNear) * Math.min(1, dt * 10);
      this.renderer.flashlight.intensity = this.flashlightOn && this.spectate < 0 ? 24 * Math.max(0.06, this.flashNear) : 0;
    }
    if (active && inp.wasPressed('KeyF')) { this.flashlightOn = !this.flashlightOn; audio.mech(0, null); }

    // lights
    this.lights.dynamic = [...this.machines.lights, ...this.pickups.lights];
    this.lights.update(dt, cam);

    // post
    const lowHp = me && me.st === PS_ALIVE ? Math.max(0, 1 - me.hp / me.maxHp - 0.45) * 1.6 : 0;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.8);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 1.5);
    const g = this.renderer.grade.uniforms;
    g.damage.value = Math.min(1, this.hurtFlash * 0.8 + lowHp * (0.7 + Math.sin(this.time * 6) * 0.3));
    g.downed.value += ((downed ? 1 : 0) - g.downed.value) * Math.min(1, dt * 3);
    g.flash.value = this.screenFlash * 0.8;
    // Gritador: muffled hearing, a ringing whine, a wavering doubled image that fades over a few seconds
    const deaf = me && !dead ? me.df ?? 0 : 0;
    this.daze += (deaf - this.daze) * Math.min(1, dt * (deaf > this.daze ? 10 : 3));
    g.daze.value = this.daze;
    audio.setDeaf(this.daze);
    // standing in an Inchado's cloud: the screen turns sick green
    const inGas = me && alive && s ? this.gas.inside(s.gas, this.ctrl.x, this.ctrl.z) : 0;
    this.gasK += (inGas - this.gasK) * Math.min(1, dt * 4);
    g.gas.value = this.gasK;
    if (alive && lowHp > 0.2) audio.heartbeat(dt, Math.min(1, lowHp));

    // HUD
    if (s) {
      const reloading = this.prevRl > 0 && this.reloadDur > 0 ? Math.max(0, Math.min(1, 1 - (me?.rl ?? 0) / this.reloadDur)) : -1;
      let holdProgress = 0;
      if (this.reviving >= 0) holdProgress = s.players.find((p) => p.id === this.reviving)?.rv ?? 0;
      if (downed && me && me.rv > 0) holdProgress = me.rv;
      if (this.rebuilding >= 0 && me && me.rb === this.rebuilding) holdProgress = Math.max(0.02, me.rbp);
      let promptText = prompt ? prompt.text : null;
      this.rebuiltFlash = Math.max(0, this.rebuiltFlash - dt);
      if (this.rebuiltFlash > 0 && (!prompt || prompt.rebuild !== undefined)) {
        // the barricade just got its last plank back: say so briefly, then the prompt goes away
        const en = this.map.entries[this.rebuiltId];
        if (en && Math.hypot(en.x - this.ctrl.x, en.z - this.ctrl.z) < 4) { promptText = '<span class="done">✔ BARRICADA REPARADA</span>'; holdProgress = 0; }
      }
      this.hud.root.classList.toggle('rebuilt', this.rebuiltFlash > 0 && promptText?.includes('class="done"') === true);
      const L: HudLocal = {
        ammoMag: this.displayMag(me), reserve: w?.reserve ?? 0, reloading, prompt: promptText, promptCost: prompt?.cost ?? 0,
        canAfford: prompt ? prompt.afford : true, holdProgress,
        spread: def ? (((this.ads > 0.5 ? def.adsSpread : def.spread) * (this.ctrl.sprinting ? 1.6 : 1) * (me?.perks.includes('steady') ? 0.45 : 1)) * 900 + this.spreadKick * 14 + this.ctrl.speed * 1.2) : 4,
        ads: this.ads, scoped, spectating: spectName, fps: this.fps, showFps: this.prefs.showFps, perf: this.perf, ping: 'rtt' in this.t ? (this.t as unknown as { rtt: number }).rtt : 0,
        loading: this.othersLoading,
      };
      this.hud.update(dt, s, me, this.myId, L);
      this.hud.root.classList.toggle('dancing', this.dance !== NO_DANCE);
      this.hud.root.classList.toggle('cine', this.overT > 0.4);
    }
    this.spreadKick = Math.max(0, this.spreadKick - dt * 4);

    this.cheap.update(dt);
    this.renderer.render(this.time, this.realDt * 1000);
  }

  private crouchToggle = false;
  private flashNear = 1;

  /** Server time being shown on screen (snapshots are drawn slightly in the past). */
  private get renderClock() { return this.serverClock - (this.t.local ? 0.05 : 0.1); }

  /** B key: a tap dances again (or stops), holding it opens the wheel. Anything else the player does ends the dance. */
  private danceInput(me: PlayerSnap | undefined, active: boolean, alive: boolean, over: boolean) {
    const inp = this.input;
    if (!alive || over || !active) {
      if (this.wheel.open) this.wheel.hide();
      this.bHeld = -1;
      if (this.dance !== NO_DANCE) this.stopDance(alive && !over);
      return;
    }
    // tap or hold is decided from the key events' own times, so a slow frame rate cannot turn one into the other
    if (inp.wasPressed('KeyB')) this.bHeld = 1;
    if (this.bHeld >= 0) {
      const held = inp.heldFor('KeyB');
      if (inp.down.has('KeyB')) {
        if (!this.wheel.open && held > Game.TAP_MS) this.wheel.show(this.lastDance);
      } else {
        if (this.wheel.open) {
          if (this.wheel.selected >= 0) this.startDance(this.wheel.selected);
          this.wheel.hide();
        } else if (held <= Game.TAP_MS) {
          if (this.dance !== NO_DANCE) this.stopDance(true);
          else this.startDance(this.lastDance);
        }
        this.bHeld = -1;
      }
    }
    if (this.wheel.open) {
      for (let i = 0; i < 9; i++) {
        if (validDance(i) && inp.wasPressed('Digit' + (i + 1))) { this.startDance(i); this.wheel.hide(); this.bHeld = -1; return; }
      }
      return;
    }
    if (this.dance === NO_DANCE) return;
    // moving, jumping, aiming, shooting or using anything ends it
    const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ControlLeft', 'ControlRight'];
    const pressed = ['Space', 'KeyC', 'KeyR', 'KeyV', 'KeyG', 'KeyQ', 'KeyE', 'KeyT', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
    const busy = keys.some((k) => inp.down.has(k)) || pressed.some((k) => inp.wasPressed(k)) || inp.lmb || inp.rmb || inp.wheel !== 0;
    // the server ended it (walked off, went down...): only trusted once it had confirmed this dance, since its
    // answer takes a round trip; one it never confirms (refused) is dropped after a while
    if (me && me.emo === this.dance && !this.danceAck) {
      // from here on play it from the server's start time, the one every other player uses
      this.danceAck = true;
      this.danceT0 = me.emt;
    }
    const dropped = !!me && me.emo === NO_DANCE && (this.danceAck || performance.now() - this.danceSent > 3000);
    if (busy) this.stopDance(true);
    else if (dropped) this.stopDance(false);
  }

  private startDance(i: number) {
    if (!validDance(i)) return;
    void loadDance(i);
    if (this.dance === NO_DANCE) {
      this.orbitYaw = this.ctrl.yaw;
      this.orbitPitch = -0.18;
      this.orbitDist = 0.4;
      this.danceYaw = this.ctrl.yaw;
    }
    this.dance = i;
    this.danceAck = false;
    this.danceSent = performance.now();
    this.lastDance = i;
    this.danceT0 = this.renderClock;
    this.adsToggled = false;
    this.burstLeft = 0;
    this.t.send({ t: 'emote', d: i });
  }

  private stopDance(tell: boolean) {
    if (this.dance === NO_DANCE) return;
    this.dance = NO_DANCE;
    if (tell) this.t.send({ t: 'emote', d: NO_DANCE });
    // keep looking where the camera was looking
    this.ctrl.yaw = this.orbitYaw;
    this.ctrl.pitch = Math.max(-1.5, Math.min(1.5, this.orbitPitch));
  }

  private overFocus: { x: number; z: number; yaw: number; r: number } | null = null;

  /** Where the game-over camera looks: the standing zombies nearest the player that are in sight. */
  private hordeFocus(): { x: number; z: number; yaw: number; r: number } {
    const px = this.ctrl.x, py = this.ctrl.y + 1.2, pz = this.ctrl.z;
    const near = this.enemyViews.positions()
      .map((p) => ({ p, d: Math.hypot(p.x - px, p.z - pz) }))
      .filter((q) => q.d < 14 && this.world.lineOfSight(px, py, pz, q.p.x, q.p.y + 1.2, q.p.z))
      .sort((a, b) => a.d - b.d).slice(0, 8);
    if (!near.length) return { x: px, z: pz, yaw: this.ctrl.yaw, r: 1 };
    const x = near.reduce((a, q) => a + q.p.x, 0) / near.length, z = near.reduce((a, q) => a + q.p.z, 0) / near.length;
    const r = Math.min(4, Math.max(...near.map((q) => Math.hypot(q.p.x - x, q.p.z - z))));
    // seen from the player's side: the camera starts behind the player, looking at the horde
    const yaw = Math.hypot(x - px, z - pz) > 0.5 ? Math.atan2(-(x - px), -(z - pz)) : this.ctrl.yaw;
    return { x, z, yaw, r };
  }

  /** Third-person camera looking at a point from behind, pulled in front of any wall in between. */
  private orbitCamera(cam: THREE.PerspectiveCamera, tx: number, ty: number, tz: number, yaw: number, pitch: number, dist: number) {
    const cp = Math.cos(pitch);
    const fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
    const hit = this.world.raycast(tx, ty, tz, -fx, -fy, -fz, dist + 0.3);
    const d = hit.kind === -1 ? dist : Math.max(0.2, Math.min(dist, hit.t - 0.3));
    cam.position.set(tx - fx * d, ty - fy * d, tz - fz * d);
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  private displayMag(me: PlayerSnap | undefined): number {
    const w = me?.w[me.slot];
    if (!w) return 0;
    const key = w.id + ':' + w.tier + ':' + me!.slot;
    if (key !== this.localMagKey || this.time - this.lastFireTime > 0.4 || w.mag > this.localMag + 0 && this.time - this.lastFireTime > 0.4) {
      this.localMagKey = key;
      this.localMag = w.mag;
    }
    if (w.mag < this.localMag) this.localMag = w.mag;
    return this.localMag;
  }

  private weapons(dt: number, me: PlayerSnap, s: Snapshot, active: boolean, alive: boolean, downed: boolean) {
    const inp = this.input;
    // reconcile the viewmodel with the authoritative loadout
    this.pendingSlotT -= dt;
    if (this.pendingSlot >= 0 && (me.slot === this.pendingSlot || this.pendingSlotT <= 0)) this.pendingSlot = -1;
    const slot = this.pendingSlot >= 0 ? this.pendingSlot : me.slot;
    const cur = me.w[slot];
    const key = cur ? cur.id + ':' + cur.tier : '';
    if (this.vm.currentKey !== key) {
      if (this.vm.currentKey === '') this.vm.setWeapon(cur?.id ?? null, cur?.tier ?? 0);
      else this.vm.switchTo(cur?.id ?? null, cur?.tier ?? 0);
    }
    if (!active || (!alive && !downed)) {
      this.burstLeft = 0;
      if (this.chargeT >= 0) { this.chargeT = -1; this.t.send({ t: 'charge', on: false }); }
      return;
    }
    const choosing = !!me.choice;

    // switching
    let want = -1;
    if (!choosing) for (let i = 0; i < me.w.length; i++) if (inp.wasPressed('Digit' + (i + 1))) want = i;
    if (inp.wheel !== 0 && me.w.length > 1) want = (slot + (inp.wheel > 0 ? 1 : me.w.length - 1)) % me.w.length;
    if (inp.wasPressed('KeyQ') && me.w.length > 1) want = (slot + 1) % me.w.length;
    if (want >= 0 && want !== slot && !downed) {
      this.pendingSlot = want; this.pendingSlotT = 0.8;
      this.t.send({ t: 'switch', slot: want });
      const nw = me.w[want];
      this.vm.switchTo(nw.id, nw.tier);
      this.burstLeft = 0;
      this.localMagKey = '';
      this.chargeT = -1; this.spin = 0;
    }

    // inspect
    if (inp.wasPressed('KeyT') && alive && !this.vm.busy) this.vm.inspect();
    // melee
    if (inp.wasPressed('KeyV') && alive && !this.vm.busy) {
      const yaw = this.ctrl.yaw;
      this.t.send({ t: 'melee', dx: -Math.sin(yaw), dz: -Math.cos(yaw) });
      this.vm.melee();
      this.sprintBlock = 0.4;
    }
    // grenade
    if (inp.wasPressed('KeyG') && alive && me.gren > 0 && !this.vm.busy) {
      const cam = this.renderer.camera;
      const d = tmpV.set(0, 0, -1).applyQuaternion(cam.quaternion);
      this.t.send({ t: 'grenade', ox: this.ctrl.x, oy: this.ctrl.y + this.ctrl.eye, oz: this.ctrl.z, dx: d.x, dy: d.y, dz: d.z });
      this.vm.throwGrenade();
    }
    // reload
    const w = me.w[slot];
    if (!w || this.pendingSlot >= 0) return;
    const def = WEAPONS[w.id];
    if (!def) return;
    const mag = this.displayMag(me);
    if (inp.wasPressed('KeyR') && this.prevRl <= 0 && w.reserve > 0) this.t.send({ t: 'reload' });

    // firing
    const reloading = this.prevRl > 0;
    // experimental line: hold to charge (magnetic cannon), spin-up (nail gun), a continuous stream (acid, flame)
    const ready = !this.vm.busy && !this.ctrl.sprinting && !(reloading && !def.shellReload) && mag > 0 && !(downed && def.category !== 'pistol');
    const held = inp.lmb && ready;
    this.spin = def.spinup ? (held ? Math.min(1, this.spin + dt / def.spinup.time) : Math.max(0, this.spin - dt / (def.spinup.time * 1.6))) : 0;
    if (def.charge) {
      if (held && this.time >= this.nextFire) {
        if (this.chargeT < 0) { this.chargeT = 0; this.t.send({ t: 'charge', on: true }); }
        this.chargeT += dt;
      } else if (this.chargeT >= 0) { this.chargeT = -1; this.t.send({ t: 'charge', on: false }); }
    } else this.chargeT = -1;
    const charge = def.charge ? Math.min(1, Math.max(0, this.chargeT) / def.charge.time) : 0;
    const streaming = !!def.stream && held && this.time - this.lastFireTime < 0.25;
    this.vm.setTrigger(held, charge, this.spin, streaming);
    if (def.family === 'lab') audio.labHold(w.id, held, charge, this.spin, streaming);
    // the coils drawing sparks in at the muzzle while they charge
    this.labFx.setCharging(-1, charge > 0, () => this.vm.muzzleWorld);
    // the flame stream stays on the nozzle as the gun sways and the player turns between pulses
    if (def.cone) {
      const mw = this.vm.muzzleWorld, fd = tmpV.set(0, 0, -1).applyQuaternion(this.renderer.camera.quaternion);
      this.labFx.steerFlame(-1, mw.x, mw.y, mw.z, fd.x, fd.y, fd.z);
    }
    let trigger = false;
    if (def.burst) {
      if (inp.firePressed && this.burstLeft <= 0) this.burstLeft = def.burst;
      trigger = this.burstLeft > 0;
    } else if (def.charge) trigger = this.chargeT >= def.charge.time; // released by itself once the coils are full
    else trigger = def.auto ? inp.lmb : inp.firePressed;
    if (!trigger) return;
    if (downed && def.category !== 'pistol') return;
    if (this.vm.busy) return;
    if (reloading && !def.shellReload) return;
    if (this.ctrl.sprinting) { this.sprintBlock = 0.25; return; }
    if (this.time < this.nextFire) return;
    if (mag <= 0) {
      this.burstLeft = 0;
      if (w.reserve > 0 && !reloading) this.t.send({ t: 'reload' });
      else if (inp.firePressed) { audio.empty(w.id); this.vm.dryFire(); }
      return;
    }
    let interval = fireInterval(def, w.tier) / (1 + 0.1 * (me.up.firerate ?? 0));
    // the drum turns up to speed: slow first nails, full rate once spun up
    if (def.spinup) interval /= def.spinup.from + (1 - def.spinup.from) * this.spin;
    this.nextFire = this.time + interval;
    this.chargeT = -1; // the shot spends the charge (the server drops it too)
    if (def.burst) {
      this.burstLeft--;
      if (this.burstLeft <= 0) this.nextFire = this.time + interval * 3;
    }
    this.localMag = mag - 1;
    this.sprayN = def.ramp && this.time - this.lastFireTime <= def.ramp.reset + interval ? this.sprayN + 1 : 0;
    const ramp = rampMult(def, this.sprayN);
    this.lastFireTime = this.time;
    this.sprintBlock = 0.3;
    // direction from the camera including current recoil
    const cam = this.renderer.camera;
    const dir = tmpV.set(0, 0, -1).applyQuaternion(cam.quaternion);
    // the ray starts at the camera itself: the screen centre, where the aimed sight line sits
    this.t.send({ t: 'fire', slot, ox: +cam.position.x.toFixed(4), oy: +cam.position.y.toFixed(4), oz: +cam.position.z.toFixed(4), dx: +dir.x.toFixed(5), dy: +dir.y.toFixed(5), dz: +dir.z.toFixed(5) });
    // local feedback
    const steady = me.perks.includes('steady') ? 0.45 : 1;
    const adsK = this.ads > 0.5 ? 0.6 : 1;
    const rec = (def.recoil * ramp * Math.PI) / 180 * steady * adsK;
    this.ctrl.pitch += rec * 0.55;
    this.recoilPitch += rec * 0.45;
    const h = ((Math.random() - 0.35) * def.recoilH * (ramp > 1 ? ramp * 1.25 : 1) * Math.PI) / 180 * steady * adsK;
    this.ctrl.yaw -= h * 0.5;
    this.recoilYaw -= h * 0.5;
    this.spreadKick = Math.min(3, this.spreadKick + def.recoil * 0.25 * ramp);
    // a shell-by-shell load is stopped by the shot: the loading hand returns at once (the server stops it too)
    if (reloading && def.shellReload) this.vm.cancelReload();
    this.vm.fire(def.recoil * ramp, this.localMag);
    audio.shot(w.id, w.tier, null);
    const mp = this.vm.muzzleWorld;
    const tc = w.tier > 0 ? new THREE.Color(TIER_COLOR[w.tier]) : null;
    const energyGun = !!def.chain || (!!def.projectile && !(def.projectile.gravity > 0));
    if (def.family === 'lab') this.labFx.muzzle(w.id, mp.x, mp.y, mp.z, dir.x, dir.y, dir.z, true);
    else if (def.family === 'scrap') {
      this.scrapFx.muzzle(w.id, mp.x, mp.y, mp.z, dir.x, dir.y, dir.z, true);
      if (def.pellets > 1 || w.id === 'pipecannon' || w.id === 'scraprevolver') this.barrelHeat = Math.min(1.5, this.barrelHeat + 0.3);
    } else if (!energyGun) {
      this.fx.muzzleSmoke(mp.x, mp.y, mp.z, def.pellets > 1 ? 1.6 : def.projectile ? 2 : def.category === 'sniper' ? 1.4 : 1);
      this.barrelHeat = Math.min(1.5, this.barrelHeat + (def.pellets > 1 ? 0.25 : def.category === 'sniper' || def.projectile ? 0.4 : 0.05 + def.recoil * 0.02));
    } else this.fx.energy(mp.x, mp.y, mp.z, def.chain ? [0.6, 0.9, 2.2] : [0.4, 2, 0.9], 0.3, 0.2);
    if (def.projectile?.kind === 'rocket') {
      // the open venturi vents behind the shoulder
      const cp = Math.cos(this.ctrl.pitch), bx = Math.sin(this.ctrl.yaw) * cp, by = -Math.sin(this.ctrl.pitch), bz = Math.cos(this.ctrl.yaw) * cp;
      this.fx.backBlast(this.ctrl.x + bx * 0.9, this.ctrl.y + this.ctrl.eye - 0.1 + by * 0.9, this.ctrl.z + bz * 0.9, bx, by, bz);
      this.lights.flash(this.ctrl.x + bx * 1.2, this.ctrl.y + this.ctrl.eye, this.ctrl.z + bz * 1.2, 0xff9040, 10, 7, 0.09);
    }
    const fl = SCRAP_FLASH[w.id] ?? LAB_FLASH[w.id];
    if (!fl) this.lights.flash(mp.x, mp.y, mp.z, def.chain ? 0x80b0ff : energyGun ? 0x50ff90 : tc ? TIER_COLOR[w.tier] : 0xffb060, def.suppressed ? 1.5 : 8, 8, 0.05);
    else if (fl[1] > 0) this.lights.flash(mp.x, mp.y, mp.z, tc ? TIER_COLOR[w.tier] : fl[0], fl[1], 7, 0.05);
  }
}
