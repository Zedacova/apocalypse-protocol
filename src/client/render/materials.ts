import * as THREE from 'three';
import { facetMaterial } from './lowpoly';
import * as T from './textures';

export type MatKey =
  | 'wall_concrete' | 'wall_lab' | 'wall_brick' | 'wall_metal' | 'wall_depot'
  | 'floor_terrazzo' | 'floor_lab' | 'floor_asphalt' | 'floor_dirt' | 'floor_concrete'
  | 'ceil' | 'ceil_metal'
  // expanded map rooms
  | 'wall_ornate' | 'floor_marble' | 'ceil_coffer' | 'wall_hospital' | 'floor_vinyl' | 'wall_tile' | 'floor_quarry'
  | 'wall_corrugated' | 'wall_scorched' | 'floor_scorched'
  // the Escola map: classrooms and halls, the gym, and the campus (its open ground faintly moonlit)
  | 'wall_school' | 'wall_school_red' | 'wall_block' | 'wall_facade' | 'floor_gym' | 'floor_carpet' | 'floor_wood'
  | 'floor_grass' | 'floor_road' | 'floor_paving' | 'floor_rubber' | 'floor_sand';

/**
 * Open ground under the night sky: a faint cold light of its own (the moon), so the campus reads at a distance where no
 * lamp reaches, while the blocks' interiors stay as dark as their lamps leave them.
 */
function moonlit(m: THREE.MeshStandardMaterial, k: number) {
  m.emissive = new THREE.Color(0x8fa4c8);
  m.emissiveMap = m.map;
  m.emissiveIntensity = k;
  return m;
}

function std(set: T.TexSet, opts: THREE.MeshStandardMaterialParameters = {}, normalScale = 1) {
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1, metalness: 0, ...opts,
  });
  m.normalScale.set(normalScale, normalScale);
  return m;
}

/** Room surface materials by key, each built (with its textures) on first use and then shared. */
export class WorldMaterials {
  private made = new Map<MatKey, THREE.MeshStandardMaterial>();
  constructor(private make: Record<MatKey, () => THREE.MeshStandardMaterial>) {}
  get(k: MatKey): THREE.MeshStandardMaterial {
    let m = this.made.get(k);
    if (!m) this.made.set(k, (m = this.make[k]()));
    return m;
  }
}

/** Central material library: every texture is generated once and shared. */
export class Materials {
  readonly world: WorldMaterials;
  readonly metal: THREE.MeshStandardMaterial;
  readonly rust: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly gunMetal: THREE.MeshStandardMaterial;
  readonly polymer: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  /** weathered single plank (barricades) */
  readonly board: THREE.MeshStandardMaterial;
  /** old stained timber for the barricade supports */
  readonly boardFrame: THREE.MeshStandardMaterial;
  readonly hazard: THREE.MeshStandardMaterial;
  readonly concreteProp: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly greenGlow: THREE.MeshStandardMaterial;
  readonly fabric: THREE.MeshStandardMaterial;
  readonly wounds: THREE.MeshStandardMaterial;
  /** faceted low-poly bodies (vertex colours) */
  readonly facetBody: THREE.MeshStandardMaterial;
  /** faceted wet gore: stumps, torn flesh, bone */
  readonly goreFacet: THREE.MeshStandardMaterial;
  readonly bark: THREE.MeshStandardMaterial;
  readonly paper: THREE.MeshStandardMaterial;
  readonly lightPanel: THREE.MeshBasicMaterial;
  readonly black: THREE.MeshBasicMaterial;
  readonly blood: THREE.MeshStandardMaterial;
  readonly bulletHole: THREE.MeshBasicMaterial;
  readonly puddle: THREE.MeshStandardMaterial;
  readonly crack: THREE.MeshBasicMaterial;
  readonly carPaint: THREE.MeshStandardMaterial;
  readonly burnt: THREE.MeshStandardMaterial;
  /** tarnished brass: chandeliers, balustrade rails of the great hall */
  readonly brass: THREE.MeshStandardMaterial;
  /** chipped white enamel: hospital beds, cabinets, equipment */
  readonly enamel: THREE.MeshStandardMaterial;
  /** old painted structural steel: columns, trusses, girders */
  readonly steel: THREE.MeshStandardMaterial;
  /** night outside a window */
  readonly pane: THREE.MeshBasicMaterial;
  /** warm bulbs (chandeliers, wall lamps) */
  readonly bulb: THREE.MeshBasicMaterial;
  /** Escola map: chain-link fence mesh, hedge leaves, painted wood (houses, benches), roofing felt (built on first use) */
  private _school: { chain: THREE.MeshStandardMaterial; hedge: THREE.MeshStandardMaterial; paint: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial; solar: THREE.MeshStandardMaterial; leaves: THREE.MeshStandardMaterial; whiteboard: THREE.MeshStandardMaterial; chalk: THREE.MeshStandardMaterial; plastic: THREE.MeshStandardMaterial; yellow: THREE.MeshStandardMaterial; glassDark: THREE.MeshStandardMaterial } | null = null;
  get school() {
    if (this._school) return this._school;
    const chainMap = T.chainLinkTex();
    const hedge = T.hedgeTex();
    return (this._school = {
      chain: new THREE.MeshStandardMaterial({ map: chainMap, alphaTest: 0.4, transparent: false, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.6, color: 0xb8bcb8 }),
      hedge: moonlit(std(hedge, {}, 1), 0.1),
      paint: std(T.paintedMetalTex(71, [0.5, 0.48, 0.42]), { metalness: 0.05 }),
      roof: std(T.concreteTex(72, [0.2, 0.2, 0.21])),
      solar: new THREE.MeshStandardMaterial({ color: 0x0c1830, roughness: 0.15, metalness: 0.7 }),
      leaves: moonlit(std(hedge, { color: 0x6f8a58 }, 1), 0.08),
      whiteboard: new THREE.MeshStandardMaterial({ color: 0xc9cbc4, roughness: 0.25 }),
      chalk: new THREE.MeshStandardMaterial({ color: 0x1d3328, roughness: 0.9 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x23507a, roughness: 0.6 }),
      yellow: new THREE.MeshStandardMaterial({ color: 0xc8a020, roughness: 0.5, metalness: 0.1 }),
      glassDark: new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.55, depthWrite: false }),
    });
  }
  readonly sprites: { glow: THREE.Texture; flash: THREE.Texture; smoke: THREE.Texture; blood: THREE.Texture; sky: THREE.Texture };
  readonly sets: Record<string, T.TexSet> = {};

  constructor() {
    const concrete = T.concreteTex(1);
    this.sets.concrete = concrete;
    // room surfaces are generated the first time a room asks for them: a map only pays for the
    // textures of the rooms it has (the expanded map no longer has the original rooms' labs,
    // garages, yards or tunnels, only the start room's concrete)
    const vc = { vertexColors: true };
    this.world = new WorldMaterials({
      wall_concrete: () => std(concrete, vc, 1),
      wall_depot: () => std(T.concreteTex(4, [0.42, 0.43, 0.42]), vc, 1),
      wall_lab: () => std(T.labTileTex(4), vc, 0.8),
      wall_brick: () => std(T.brickTex(5), vc, 1),
      wall_metal: () => std(T.metalTex(6, [0.26, 0.3, 0.3], 2), { ...vc, metalness: 0.35 }, 1),
      floor_terrazzo: () => std(T.terrazzoTex(2), vc, 0.6),
      floor_lab: () => std(T.terrazzoTex(12, [0.7, 0.72, 0.7]), vc, 0.5),
      floor_asphalt: () => std(T.asphaltTex(7), vc, 1),
      floor_dirt: () => std(T.dirtTex(8), vc, 1.2),
      floor_concrete: () => std(T.concreteTex(21, [0.36, 0.37, 0.38]), vc, 0.8),
      ceil: () => std(T.ceilingTex(3), vc, 0.8),
      ceil_metal: () => std(T.metalTex(16, [0.2, 0.21, 0.22], 1), { ...vc, metalness: 0.3 }, 1),
      wall_ornate: () => std(T.ornateWallTex(), vc, 1),
      floor_marble: () => std(T.marbleFloorTex(), vc, 0.6),
      ceil_coffer: () => std(T.cofferTex(), vc, 1.2),
      wall_hospital: () => std(T.hospitalWallTex(), vc, 0.8),
      floor_vinyl: () => std(T.vinylFloorTex(), vc, 0.5),
      wall_tile: () => std(T.whiteTileTex(), vc, 0.8),
      floor_quarry: () => std(T.quarryTileTex(), vc, 0.7),
      wall_corrugated: () => std(T.corrugatedTex(), { ...vc, metalness: 0.3 }, 1.2),
      wall_scorched: () => std(scorched(), vc, 1),
      floor_scorched: () => std(scorched(), vc, 1),
      wall_school: () => std(T.schoolWallTex(), vc, 0.8),
      wall_school_red: () => std(T.schoolWallTex(68, [0.46, 0.16, 0.13]), vc, 0.8),
      wall_block: () => std(T.blockWallTex(), vc, 0.8),
      wall_facade: () => moonlit(std(T.brickTex(5), vc, 1), 0.07),
      floor_gym: () => std(T.gymFloorTex(), vc, 0.6),
      floor_carpet: () => std(T.carpetTex(), vc, 0.6),
      floor_wood: () => std(T.gymFloorTex(69, [0.34, 0.2, 0.11]), vc, 0.6),
      floor_grass: () => moonlit(std(T.grassTex(), vc, 1), 0.16),
      floor_road: () => moonlit(std(T.asphaltTex(7), vc, 1), 0.14),
      floor_paving: () => moonlit(std(T.pavingTex(), vc, 0.8), 0.12),
      floor_rubber: () => moonlit(std(T.rubberTex(), vc, 0.6), 0.12),
      floor_sand: () => moonlit(std(T.dirtTex(70), { ...vc, color: 0xc8b48a }, 1), 0.12),
    });
    let scorchedSet: T.TexSet | null = null;
    const scorched = () => (scorchedSet ??= T.scorchedTex());

    const pm = T.paintedMetalTex(12, [0.24, 0.27, 0.25]);
    this.metal = std(pm, { metalness: 0.55 });
    this.rust = std(T.metalTex(26, [0.35, 0.2, 0.1], 1), { metalness: 0.4 });
    this.darkMetal = std(T.paintedMetalTex(13, [0.09, 0.095, 0.1]), { metalness: 0.7 });
    this.gunMetal = std(T.paintedMetalTex(14, [0.13, 0.135, 0.14]), { metalness: 0.75 });
    this.polymer = std(T.paintedMetalTex(15, [0.11, 0.11, 0.1]), { metalness: 0.05 });
    this.wood = std(T.woodTex(9));
    this.board = std(T.boardTex(31), { color: 0xc9b9a4 });
    this.boardFrame = std(T.woodTex(9), { color: 0x5a4636 });
    this.hazard = std(T.hazardTex());
    this.concreteProp = std(concrete);
    this.rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
    this.glass = new THREE.MeshStandardMaterial({ color: 0x9fd8d0, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
    this.greenGlow = new THREE.MeshStandardMaterial({ color: 0x0a2a1a, emissive: 0x2dff9a, emissiveIntensity: 1.4, roughness: 0.4 });
    const fabric = T.fabricTex(10);
    this.fabric = std(fabric);
    this.wounds = new THREE.MeshStandardMaterial({
      map: T.woundAtlas(), transparent: true, depthWrite: false, roughness: 0.22, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.facetBody = facetMaterial();
    this.goreFacet = facetMaterial({ roughness: 0.38 });
    this.bark = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 1 });
    this.paper = new THREE.MeshStandardMaterial({ color: 0xbdb6a2, roughness: 1, side: THREE.DoubleSide });
    this.lightPanel = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.black = new THREE.MeshBasicMaterial({ color: 0x020202 });
    this.carPaint = std(T.paintedMetalTex(17, [0.18, 0.22, 0.27]), { metalness: 0.6 });
    this.burnt = std(T.metalTex(18, [0.08, 0.07, 0.06], 1), { metalness: 0.3 });
    this.brass = std(T.paintedMetalTex(50, [0.36, 0.27, 0.12]), { metalness: 0.8 });
    this.enamel = std(T.paintedMetalTex(51, [0.6, 0.62, 0.58]), { metalness: 0.1 });
    this.steel = std(T.metalTex(52, [0.3, 0.26, 0.17], 1), { metalness: 0.45 });
    this.pane = new THREE.MeshBasicMaterial({ color: 0x1c2733 });
    this.bulb = new THREE.MeshBasicMaterial({ color: 0xffd39a, toneMapped: false });

    const blood = T.bloodAtlas();
    this.blood = new THREE.MeshStandardMaterial({
      map: blood, transparent: true, depthWrite: false, roughness: 0.25, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.bulletHole = new THREE.MeshBasicMaterial({ map: T.bulletHoleTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.puddle = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    this.crack = new THREE.MeshBasicMaterial({ map: T.crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.sprites = { glow: T.glowTex(), flash: T.flashTex(), smoke: T.smokeTex(), blood, sky: T.skyTex() };
  }
}
