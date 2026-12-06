import * as THREE from 'three';
import * as T from './textures';

export type MatKey =
  | 'wall_concrete' | 'wall_lab' | 'wall_brick' | 'wall_metal' | 'wall_depot'
  | 'floor_terrazzo' | 'floor_lab' | 'floor_asphalt' | 'floor_dirt' | 'floor_concrete'
  | 'ceil' | 'ceil_metal';

function std(set: T.TexSet, opts: THREE.MeshStandardMaterialParameters = {}, normalScale = 1) {
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1, metalness: 0, ...opts,
  });
  m.normalScale.set(normalScale, normalScale);
  return m;
}

/** Central material library: every texture is generated once and shared. */
export class Materials {
  readonly world = new Map<MatKey, THREE.MeshStandardMaterial>();
  readonly metal: THREE.MeshStandardMaterial;
  readonly rust: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly gunMetal: THREE.MeshStandardMaterial;
  readonly polymer: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly hazard: THREE.MeshStandardMaterial;
  readonly concreteProp: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly greenGlow: THREE.MeshStandardMaterial;
  readonly fabric: THREE.MeshStandardMaterial;
  readonly skin: THREE.MeshStandardMaterial;
  readonly flesh: THREE.MeshStandardMaterial;
  readonly bone: THREE.MeshStandardMaterial;
  readonly bloodyFabric: THREE.MeshStandardMaterial;
  readonly socket: THREE.MeshStandardMaterial;
  readonly teeth: THREE.MeshStandardMaterial;
  readonly wounds: THREE.MeshStandardMaterial;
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
  readonly sprites: { glow: THREE.Texture; flash: THREE.Texture; smoke: THREE.Texture; blood: THREE.Texture; sky: THREE.Texture };
  readonly sets: Record<string, T.TexSet> = {};

  constructor() {
    const concrete = T.concreteTex(1);
    const concreteDepot = T.concreteTex(4, [0.42, 0.43, 0.42]);
    const terr = T.terrazzoTex(2);
    const terrLab = T.terrazzoTex(12, [0.7, 0.72, 0.7]);
    const asphalt = T.asphaltTex(7);
    const dirt = T.dirtTex(8);
    const floorConc = T.concreteTex(21, [0.36, 0.37, 0.38]);
    const ceil = T.ceilingTex(3);
    const lab = T.labTileTex(4);
    const brick = T.brickTex(5);
    const metalW = T.metalTex(6, [0.26, 0.3, 0.3], 2);
    const metalC = T.metalTex(16, [0.2, 0.21, 0.22], 1);
    this.sets.concrete = concrete;
    this.world.set('wall_concrete', std(concrete, { vertexColors: true }, 1));
    this.world.set('wall_depot', std(concreteDepot, { vertexColors: true }, 1));
    this.world.set('wall_lab', std(lab, { vertexColors: true }, 0.8));
    this.world.set('wall_brick', std(brick, { vertexColors: true }, 1));
    this.world.set('wall_metal', std(metalW, { vertexColors: true, metalness: 0.35 }, 1));
    this.world.set('floor_terrazzo', std(terr, { vertexColors: true }, 0.6));
    this.world.set('floor_lab', std(terrLab, { vertexColors: true }, 0.5));
    this.world.set('floor_asphalt', std(asphalt, { vertexColors: true }, 1));
    this.world.set('floor_dirt', std(dirt, { vertexColors: true }, 1.2));
    this.world.set('floor_concrete', std(floorConc, { vertexColors: true }, 0.8));
    this.world.set('ceil', std(ceil, { vertexColors: true }, 0.8));
    this.world.set('ceil_metal', std(metalC, { vertexColors: true, metalness: 0.3 }, 1));

    const pm = T.paintedMetalTex(12, [0.24, 0.27, 0.25]);
    this.metal = std(pm, { metalness: 0.55 });
    this.rust = std(T.metalTex(26, [0.35, 0.2, 0.1], 1), { metalness: 0.4 });
    this.darkMetal = std(T.paintedMetalTex(13, [0.09, 0.095, 0.1]), { metalness: 0.7 });
    this.gunMetal = std(T.paintedMetalTex(14, [0.13, 0.135, 0.14]), { metalness: 0.75 });
    this.polymer = std(T.paintedMetalTex(15, [0.11, 0.11, 0.1]), { metalness: 0.05 });
    this.wood = std(T.woodTex(9));
    this.hazard = std(T.hazardTex());
    this.concreteProp = std(concrete);
    this.rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
    this.glass = new THREE.MeshStandardMaterial({ color: 0x9fd8d0, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
    this.greenGlow = new THREE.MeshStandardMaterial({ color: 0x0a2a1a, emissive: 0x2dff9a, emissiveIntensity: 1.4, roughness: 0.4 });
    const fabric = T.fabricTex(10);
    this.fabric = std(fabric);
    this.skin = std(T.skinTex(11));
    this.flesh = std(T.fleshTex(41), { color: 0xffffff }, 1.2);
    this.bone = new THREE.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 0.55 });
    this.bloodyFabric = std(T.bloodyFabricTex(51));
    this.socket = new THREE.MeshStandardMaterial({ color: 0x140606, roughness: 0.3 });
    this.teeth = new THREE.MeshStandardMaterial({ color: 0xb8a77c, roughness: 0.45 });
    this.wounds = new THREE.MeshStandardMaterial({
      map: T.woundAtlas(), transparent: true, depthWrite: false, roughness: 0.22, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.bark = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 1 });
    this.paper = new THREE.MeshStandardMaterial({ color: 0xbdb6a2, roughness: 1, side: THREE.DoubleSide });
    this.lightPanel = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.black = new THREE.MeshBasicMaterial({ color: 0x020202 });
    this.carPaint = std(T.paintedMetalTex(17, [0.18, 0.22, 0.27]), { metalness: 0.6 });
    this.burnt = std(T.metalTex(18, [0.08, 0.07, 0.06], 1), { metalness: 0.3 });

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
