import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AREA_ACID, AREA_GAS, EF_ACID, EF_ACID_SHIFT, EF_BURN, EF_GAS, EF_STUN, PROJ_KINDS } from '../../shared/protocol';
import type { World } from '../../shared/world';
import type { Effects } from './effects';
import { StuckPool } from './scrapFx';

/**
 * Visual effects of the experimental line, a step above the scrap line's and each machine its own:
 *
 *   incinerator — a continuous turbulent flame: hot white at the nozzle, orange tongues curling out, smoke rolling
 *                 off the end, embers; it lights the room as it goes (flickering flashes) and sets creatures alight
 *   acid        — a spray of glowing globs leaving droplets; splashes; puddles that smoke and bubble on the floor
 *   nailgun     — rotor exhaust and sparks at the hub, steel streaks, three-inch nails left sticking in the walls
 *   railgun     — a coil-gun slug's path: a white-hot core, an electromagnetic sheath rippling with coil rings that
 *                 swells and fades, a helix of ionised sparks, arcs jumping off it, a flare where it ends; while
 *                 another player charges, sparks drawn into their coils
 *   gaslauncher — a tumbling canister leaking gas, its valve blowing a toxic yellow-green cloud that churns low,
 *                 the empty canister left on the floor
 *   ricochet    — a glowing charged sphere streaking, sparking off every bounce, bursting into an electric flower
 *   sonic       — visible pressure fronts: curved shells expanding out of the horn with rings running over them,
 *                 dust shoved along the floor and off the creatures they strike
 *   sawlauncher — a toothed blade spinning in flight (with a blur disc), sparks off the walls it bites, blades left
 *                 buried in walls and lying on the floor
 *
 * Statuses on the creatures (burning, corroding, choking, stunned) get their particles here; their body coats are
 * in coats.ts. Everything is pooled: shared particle systems, instanced stuck items, a fixed set of beams, wave
 * shells and puddles; status particles have a per-frame budget so a burning crowd stays cheap on a Chromebook.
 */

const R = Math.random;
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1);

// ----------------------------------------------------------------------------------------------- projectiles
interface LabGeo { glob: THREE.BufferGeometry; can: THREE.BufferGeometry; canBand: THREE.BufferGeometry; canCap: THREE.BufferGeometry; ball: THREE.BufferGeometry; halo: THREE.BufferGeometry; saw: THREE.BufferGeometry; blur: THREE.BufferGeometry }
interface LabMat { acid: THREE.Material; olive: THREE.Material; band: THREE.Material; steel: THREE.Material; core: THREE.Material; halo: THREE.Material; blade: THREE.Material; blur: THREE.Material }
let G: LabGeo | null = null, MT: LabMat | null = null;

/** a circular saw blade (radius r, `n` hooked teeth) lying in the XZ plane, with its arbor hole */
function sawGeometry(r: number, n: number, thick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.62) / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
    const p = (a: number, rr: number) => [Math.cos(a) * rr, Math.sin(a) * rr] as const;
    const [x0, y0] = p(a0, r * 0.86), [x1, y1] = p(a1, r), [x2, y2] = p(a2, r * 0.86);
    if (i === 0) s.moveTo(x0, y0); else s.lineTo(x0, y0);
    s.lineTo(x1, y1); s.lineTo(x2, y2);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.14, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -thick / 2); g.rotateX(-Math.PI / 2);
  return g;
}
function labAssets(): { g: LabGeo; m: LabMat } {
  if (G && MT) return { g: G, m: MT };
  G = {
    glob: new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1, 2.2),
    can: new THREE.CylinderGeometry(0.034, 0.034, 0.15, 12).rotateX(Math.PI / 2),
    canBand: new THREE.CylinderGeometry(0.0355, 0.0355, 0.03, 12).rotateX(Math.PI / 2),
    canCap: mergeGeometries([
      new THREE.CylinderGeometry(0.024, 0.03, 0.025, 10).rotateX(Math.PI / 2).translate(0, 0, -0.087),
      new THREE.CylinderGeometry(0.008, 0.008, 0.025, 6).rotateX(Math.PI / 2).translate(0, 0, -0.11),
    ])!,
    ball: new THREE.SphereGeometry(0.04, 14, 10),
    halo: new THREE.SphereGeometry(0.075, 10, 8),
    saw: sawGeometry(0.115, 24, 0.003),
    blur: new THREE.RingGeometry(0.03, 0.118, 32).rotateX(-Math.PI / 2),
  };
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  MT = {
    acid: std(0x7ed321, 0.15, 0, { emissive: new THREE.Color(0x4fd01a), emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }),
    olive: std(0x4f5a2c, 0.6, 0.35),
    band: std(0xc9d12a, 0.55, 0.1, { emissive: new THREE.Color(0x5a6010), emissiveIntensity: 0.4 }),
    steel: std(0x9aa0a6, 0.32, 0.9),
    core: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 2.0), toneMapped: false }),
    halo: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.55, 0.5), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    blade: std(0xb9bec4, 0.22, 0.95),
    blur: new THREE.MeshBasicMaterial({ color: 0xc8ccd0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  };
  return { g: G, m: MT };
}

/** Per-frame motion of a lab projectile (spin, flicker), set as userData.tick by buildLabProj. */
export type ProjTick = (g: THREE.Object3D, dt: number) => void;

/** A projectile of the experimental line, modelled from shared geometry (a spray fires ten a second). */
export function buildLabProj(kind: string, variant: number, id: number): { g: THREE.Object3D; aligned: boolean; light: { color: number; intensity: number; range: number } | null } | null {
  const { g: geo, m } = labAssets();
  const g = new THREE.Group();
  switch (kind) {
    case 'acid': {
      // a stretched glob of glowing sludge (nose along -Z)
      const b = new THREE.Mesh(geo.glob, m.acid);
      b.scale.setScalar(0.75 + ((variant + id) % 4) * 0.12);
      g.add(b);
      return { g, aligned: true, light: null };
    }
    case 'gas': {
      // an olive canister with a hazard band and its valve cap, tumbling
      const inner = new THREE.Group();
      inner.add(new THREE.Mesh(geo.can, m.olive), new THREE.Mesh(geo.canBand, m.band), new THREE.Mesh(geo.canCap, m.steel));
      g.add(inner);
      g.userData.tick = ((o, dt) => { const i = o.children[0]; i.rotation.x += dt * 7; i.rotation.y += dt * 2.5; }) as ProjTick;
      return { g, aligned: false, light: null };
    }
    case 'ricochet': {
      const core = new THREE.Mesh(geo.ball, m.core);
      const halo = new THREE.Mesh(geo.halo, m.halo);
      g.add(core, halo);
      g.userData.tick = ((o, dt) => { o.rotation.y += dt * 20; const h = o.children[1]; h.scale.setScalar(0.85 + R() * 0.35); }) as ProjTick;
      return { g, aligned: false, light: { color: 0x40ffe0, intensity: 2.6, range: 3.5 } };
    }
    case 'saw': {
      // the blade flies flat, spinning fast; a faint blur disc sells the speed the frame rate cannot show
      const blade = new THREE.Mesh(geo.saw, m.blade);
      const blur = new THREE.Mesh(geo.blur, m.blur);
      g.add(blade, blur);
      g.userData.tick = ((o, dt) => { o.children[0].rotation.y -= dt * 26; o.children[1].rotation.y -= dt * 9; }) as ProjTick;
      return { g, aligned: false, light: null };
    }
  }
  return null;
}

/** Flight trail of a lab projectile (called every frame with its position and the direction it came from). */
export function labTrail(fx: Effects, kind: string, x: number, y: number, z: number, bx: number, by: number, bz: number, dt: number) {
  if (kind === 'acid') {
    if (R() < dt * 25) fx.alpha.spawn({ x, y, z, vx: (R() - 0.5) * 0.4, vy: -0.2, vz: (R() - 0.5) * 0.4, max: 0.45, size: 0.014, r: 0.45, g: 0.8, b: 0.12, a: 0.85, grav: 9, collide: true });
    if (R() < dt * 6) fx.alpha.spawn({ x, y, z, vy: 0.3, max: 0.7, size: 0.04, grow: 0.3, r: 0.5, g: 0.62, b: 0.35, a: 0.16, drag: 2 });
  } else if (kind === 'gas') {
    // the canister leaks from its valve as it tumbles
    if (R() < dt * 30) fx.alpha.spawn({ x, y, z, vx: (R() - 0.5) * 0.6, vy: 0.2 + R() * 0.3, vz: (R() - 0.5) * 0.6, max: 0.9, size: 0.05, grow: 0.5, r: 0.55, g: 0.68, b: 0.22, a: 0.32, drag: 2.5, spin: (R() - 0.5) * 2 });
  } else if (kind === 'ricochet') {
    fx.add.spawn({ x: x + bx * 0.05, y: y + by * 0.05, z: z + bz * 0.05, vx: bx * 1.5, vy: by * 1.5, vz: bz * 1.5, max: 0.12, size: 0.07, grow: -0.4, r: 0.25, g: 1.4, b: 1.25 });
    if (R() < dt * 12) fx.add.spawn({ x, y, z, vx: (R() - 0.5) * 2, vy: (R() - 0.5) * 2, vz: (R() - 0.5) * 2, max: 0.25, size: 0.012, r: 0.6, g: 2, b: 1.8, grav: 3, stretch: 1, drag: 2 });
  } else if (kind === 'saw') {
    if (R() < dt * 4) fx.add.spawn({ x, y, z, vx: (R() - 0.5) * 3, vy: R() * 1.5, vz: (R() - 0.5) * 3, max: 0.2, size: 0.012, r: 2, g: 1.4, b: 0.6, grav: 8, stretch: 1, drag: 1 });
  }
}

// ----------------------------------------------------------------------------------------------- beams, wave shells, puddles
const NOISE = /* glsl */ `
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

/** The railgun's path: an open tube along +Z from 0 to 1 (scaled to the shot's length). */
function beamMaterial(sheath: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uAge: { value: 1 }, uLen: { value: 1 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vRim;
      void main() {
        vUv = uv;
        vec3 n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAge, uLen, uTime; varying vec2 vUv; varying float vRim;
      ${NOISE}
      void main() {
        float along = vUv.y * uLen;
        float life = 1.0 - uAge;
        ${sheath ? `
        // the electromagnetic sheath: coil rings running down the path, a shimmering, tearing field
        float rings = pow(0.5 + 0.5 * sin(along * 7.0 - uTime * 55.0), 6.0);
        float tear = n3(vec3(along * 2.5, vUv.x * 6.0, uTime * 9.0));
        float a = (0.25 + 0.75 * rings) * (0.35 + 0.65 * tear) * pow(vRim, 1.5) * life * life;
        gl_FragColor = vec4(vec3(0.25, 0.85, 1.4) * a * 0.9, 1.0);` : `
        // the white-hot core, flickering, cooling to cyan
        float fl = 0.75 + 0.25 * n3(vec3(along * 4.0, 0.0, uTime * 30.0));
        vec3 c = mix(vec3(0.4, 1.4, 1.8), vec3(2.6, 2.8, 3.0), life * life);
        gl_FragColor = vec4(c * fl * life * (0.4 + 0.6 * (1.0 - vRim)), 1.0);`}
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
}

/** A pressure front of the sonic emitter: a spherical cap around +Y (scaled to its distance from the horn). */
function waveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uAge: { value: 1 }, uTime: { value: 0 }, uAngle: { value: 0.5 } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying float vRim;
      void main() {
        vP = position;
        vec3 n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAge, uTime, uAngle; varying vec3 vP; varying float vRim;
      ${NOISE}
      void main() {
        float polar = acos(clamp(vP.y, -1.0, 1.0)) / uAngle;      // 0 at the axis, 1 at the cap's edge
        float rings = pow(0.5 + 0.5 * sin(polar * 18.0 - uTime * 40.0), 4.0);
        float edge = smoothstep(1.0, 0.75, polar);
        float ripple = 0.6 + 0.4 * n3(vP * 9.0 + vec3(0.0, uTime * 4.0, 0.0));
        float life = 1.0 - uAge;
        float a = (0.15 + 0.85 * rings) * ripple * edge * (0.35 + 0.65 * vRim) * life * (0.4 + 0.6 * smoothstep(0.0, 0.15, uAge));
        gl_FragColor = vec4(vec3(0.55, 0.7, 0.95) * a * 0.55, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
}

/** Acid puddles: an irregular pool, glowing faintly, bubbling, fading as it dries (fade and seed per instance). */
function puddleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 aPud; varying vec2 vUv; varying vec2 vPud;
      void main() {
        vUv = uv * 2.0 - 1.0; vPud = aPud;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec2 vPud;
      ${NOISE}
      void main() {
        float fade = vPud.x, seed = vPud.y;
        float r = length(vUv);
        // a ragged outline, shrinking as it dries
        float edge = 0.62 + 0.3 * n3(vec3(vUv * 2.6, seed)) + 0.08 * n3(vec3(vUv * 9.0, seed + 3.0));
        edge *= 0.55 + 0.45 * fade;
        if (r > edge) discard;
        float rim = smoothstep(edge - 0.12, edge, r);
        // bubbles: cells that swell and pop
        vec2 cell = vUv * 7.0;
        vec2 ci = floor(cell), cf = fract(cell) - 0.5;
        float ph = fract(uTime * (0.4 + 0.5 * h3(vec3(ci, seed))) + h3(vec3(ci, seed + 1.0)));
        float bub = smoothstep(0.32 * ph, 0.32 * ph - 0.06, length(cf)) * step(0.55, h3(vec3(ci, seed + 2.0))) * (1.0 - ph);
        float swirl = n3(vec3(vUv * 4.0 + vec2(uTime * 0.15, -uTime * 0.1), seed));
        vec3 deep = vec3(0.08, 0.2, 0.02), lit = vec3(0.45, 0.95, 0.12);
        vec3 c = mix(deep, lit, 0.35 + 0.4 * swirl) + vec3(0.6, 1.0, 0.25) * bub * 0.8 + vec3(0.3, 0.5, 0.05) * rim;
        gl_FragColor = vec4(c * (0.6 + 0.4 * fade), (0.78 - rim * 0.3) * min(1.0, fade * 3.0));
      }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
}

interface Beam { core: THREE.Mesh; sheath: THREE.Mesh; age: number; max: number; len: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
interface Wave { mesh: THREE.Mesh; age: number; max: number; delay: number; x: number; y: number; z: number; r: number }
interface Area { kind: number; x: number; y: number; z: number; r: number; ttl: number; max: number; seen: boolean; slot: number; seed: number }
interface Lying { mesh: THREE.InstancedMesh; next: number; life: Float32Array; max: number }

/** a flicker for the room: Game's light pool */
export type Flash = (x: number, y: number, z: number, color: number, intensity: number, range: number, life: number) => void;

interface Flame { x: number; y: number; z: number; dx: number; dy: number; dz: number; reach: number; fp: boolean; until: number; acc: number }

export class LabFx {
  readonly group = new THREE.Group();
  private beams: Beam[] = [];
  private waves: Wave[] = [];
  private nails: StuckPool;
  private saws: StuckPool;
  private cans: Lying;
  private puddles: THREE.InstancedMesh;
  private pudAttr: THREE.InstancedBufferAttribute;
  private pudMat = puddleMaterial();
  private areas = new Map<number, Area>();
  private freeSlots: number[] = [];
  private time = 0;
  /** players charging their coils (remote): owner → muzzle getter */
  private charging = new Map<number, () => THREE.Vector3 | null>();
  /** status particles spawned this frame (budget) */
  private budget = 0;
  /** live flame streams by shooter (-1 the local player) */
  private flames = new Map<number, Flame>();
  flash: Flash | null = null;

  constructor(private fx: Effects, private world: World) {
    const { g, m } = labAssets();
    // three-inch nails: longer shank and a wide head
    const nail = mergeGeometries([
      new THREE.CylinderGeometry(0.0022, 0.0014, 0.075, 5).rotateX(Math.PI / 2).translate(0, 0, 0.0375),
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 8).rotateX(Math.PI / 2).translate(0, 0, 0.075),
    ])!;
    this.nails = new StuckPool(nail, m.steel, 120);
    // a blade buried edge-first in a wall or lying on the floor: flat, as it flew
    this.saws = new StuckPool(g.saw, m.blade, 10);
    // spent canisters lying on the floor
    const can = mergeGeometries([g.can, g.canBand, g.canCap].map((x) => x.clone().deleteAttribute('uv') as THREE.BufferGeometry).map((x) => x.toNonIndexed()))!;
    const cm = new THREE.InstancedMesh(can, m.olive, 8); cm.frustumCulled = false; cm.count = 8;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 8; i++) cm.setMatrixAt(i, zero);
    this.cans = { mesh: cm, next: 0, life: new Float32Array(8), max: 12 };
    // acid puddles
    const pg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.puddles = new THREE.InstancedMesh(pg, this.pudMat, 16);
    this.pudAttr = new THREE.InstancedBufferAttribute(new Float32Array(32), 2);
    this.pudAttr.setUsage(THREE.DynamicDrawUsage);
    this.puddles.geometry.setAttribute('aPud', this.pudAttr);
    this.puddles.frustumCulled = false; this.puddles.renderOrder = 5;
    for (let i = 0; i < 16; i++) { this.puddles.setMatrixAt(i, zero); this.freeSlots.push(15 - i); }
    // beams and wave shells: a fixed handful, reused
    const tube = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    for (let i = 0; i < 4; i++) {
      const core = new THREE.Mesh(tube, beamMaterial(false)), sheath = new THREE.Mesh(tube, beamMaterial(true));
      core.visible = sheath.visible = false; core.frustumCulled = sheath.frustumCulled = false;
      this.group.add(core, sheath);
      this.beams.push({ core, sheath, age: 1, max: 1, len: 1, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1 });
    }
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 6, 0, Math.PI * 2, 0, 0.6), waveMaterial());
      mesh.visible = false; mesh.frustumCulled = false;
      this.group.add(mesh);
      this.waves.push({ mesh, age: 1, max: 1, delay: 0, x: 0, y: 0, z: 0, r: 1 });
    }
    this.group.add(this.nails.mesh, this.saws.mesh, this.cans.mesh, this.puddles);
  }

  // ------------------------------------------------------------------------------------------- muzzles
  /** The machine's own muzzle effect (x,y,z the muzzle, d the aim); `fp`: the shooter's own (kept smaller). */
  muzzle(id: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, fp: boolean) {
    const fx = this.fx, k = fp ? 0.6 : 1;
    switch (id) {
      case 'acid': // droplets spat off the fan nozzle and a breath of corrosive vapour
        for (let i = 0; i < 3; i++) fx.alpha.spawn({ x, y, z, vx: dx * 3 + (R() - 0.5) * 1.5, vy: dy * 3 + (R() - 0.5) * 1.2, vz: dz * 3 + (R() - 0.5) * 1.5, max: 0.5, size: 0.012 * k, r: 0.5, g: 0.85, b: 0.15, a: 0.9, grav: 9, collide: true });
        if (R() < 0.35) fx.alpha.spawn({ x, y, z, vx: dx * 0.6, vy: 0.3, vz: dz * 0.6, max: 0.6, size: 0.03 * k, grow: 0.25 * k, r: 0.55, g: 0.66, b: 0.4, a: 0.14, drag: 2 });
        break;
      case 'nailgun': // the driver's exhaust out of the motor fins, a spark off the nose
        if (R() < 0.6) fx.alpha.spawn({ x: x - dx * 0.2, y: y + 0.04, z: z - dz * 0.2, vx: (R() - 0.5) * 0.6, vy: 0.8 + R() * 0.6, vz: (R() - 0.5) * 0.6, max: 0.35, size: 0.025 * k, grow: 0.3 * k, r: 0.86, g: 0.87, b: 0.9, a: 0.25, drag: 4 });
        fx.add.spawn({ x, y, z, max: 0.03, size: 0.09 * k, r: 1.6, g: 1.4, b: 1.1 });
        if (R() < 0.5) fx.add.spawn({ x, y, z, vx: dx * 4 + (R() - 0.5) * 2, vy: dy * 4 + R(), vz: dz * 4 + (R() - 0.5) * 2, max: 0.18, size: 0.012, r: 1.8, g: 1.3, b: 0.6, grav: 9, stretch: 1, drag: 1.5 });
        break;
      case 'incinerator': this.flame(x, y, z, dx, dy, dz, 7, fp); break;
      case 'railgun': { // the coils dump: a cold white-cyan flash, a ring of field, sparks
        fx.add.spawn({ x: x + dx * 0.05, y: y + dy * 0.05, z: z + dz * 0.05, max: 0.07, size: 0.5 * k, r: 1.2, g: 2.2, b: 2.6 });
        Q.setFromUnitVectors(FWD, V.set(dx, dy, dz).normalize());
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          V.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(Q);
          fx.add.spawn({ x, y, z, vx: V.x * 3 + dx * 2, vy: V.y * 3 + dy * 2, vz: V.z * 3 + dz * 2, max: 0.18, size: 0.03 * k, grow: -0.1, r: 0.4, g: 1.4, b: 1.9, drag: 5 });
        }
        for (let i = 0; i < 8; i++) fx.add.spawn({ x, y, z, vx: dx * 7 + (R() - 0.5) * 5, vy: dy * 7 + (R() - 0.5) * 5, vz: dz * 7 + (R() - 0.5) * 5, max: 0.3, size: 0.015, r: 1, g: 2, b: 2.4, grav: 6, stretch: 1, drag: 2 });
        fx.alpha.spawn({ x, y, z, vy: 0.3, max: 0.8, size: 0.08 * k, grow: 0.6 * k, r: 0.7, g: 0.75, b: 0.8, a: 0.18, drag: 2 });
        break;
      }
      case 'gaslauncher': // the air sphere dumps: a fat cold puff and a green whiff off the chamber
        for (let i = 0; i < 6; i++) fx.alpha.spawn({ x, y, z, vx: dx * 3 * (0.5 + R()) + (R() - 0.5), vy: dy * 3 + 0.2 + (R() - 0.5) * 0.6, vz: dz * 3 * (0.5 + R()) + (R() - 0.5), max: 0.7, size: 0.06 * k, grow: 0.7 * k, r: 0.85, g: 0.87, b: 0.9, a: 0.25, drag: 3, spin: (R() - 0.5) * 2 });
        for (let i = 0; i < 2; i++) fx.alpha.spawn({ x, y, z, vx: dx + (R() - 0.5) * 0.5, vy: 0.4, vz: dz + (R() - 0.5) * 0.5, max: 1.1, size: 0.05 * k, grow: 0.4 * k, r: 0.55, g: 0.68, b: 0.22, a: 0.2, drag: 2 });
        break;
      case 'ricochet': // the accelerator ring's teal flash and a crackle
        fx.add.spawn({ x, y, z, max: 0.06, size: 0.32 * k, r: 0.3, g: 1.6, b: 1.4 });
        for (let i = 0; i < 6; i++) fx.add.spawn({ x, y, z, vx: dx * 3 + (R() - 0.5) * 3, vy: dy * 3 + (R() - 0.5) * 3, vz: dz * 3 + (R() - 0.5) * 3, max: 0.2, size: 0.012, r: 0.5, g: 2, b: 1.7, grav: 4, stretch: 1, drag: 2 });
        break;
      case 'sonic': this.wave(x, y, z, dx, dy, dz, 8, 0.5, fp); break;
      case 'sawlauncher': // the blade leaving the deck throws sparks off the guard and a little grit
        for (let i = 0; i < 7; i++) fx.add.spawn({ x, y, z, vx: dx * 3 + (R() - 0.5) * 4, vy: R() * 2.5, vz: dz * 3 + (R() - 0.5) * 4, max: 0.3, size: 0.014, r: 2, g: 1.35, b: 0.55, grav: 9, stretch: 1, drag: 1.5, collide: true });
        fx.alpha.spawn({ x, y, z, vx: dx, vy: 0.2, vz: dz, max: 0.5, size: 0.04 * k, grow: 0.4 * k, r: 0.6, g: 0.58, b: 0.55, a: 0.18, drag: 3 });
        break;
    }
  }

  // ------------------------------------------------------------------------------------------- flame
  /**
   * One pulse of the incinerator's stream (ten a second while held): turbulent tongues of flame thrown along the
   * aim, hot and white at the nozzle, orange and curling further out, rolling smoke and embers off the end.
   */
  flame(x: number, y: number, z: number, dx: number, dy: number, dz: number, range: number, fp: boolean, owner = -1) {
    const fx = this.fx;
    // how far the flame gets before something solid stops it
    const hit = this.world.raycast(x, y, z, dx, dy, dz, range);
    const reach = Math.max(0.6, Math.min(range, hit.t ?? range));
    // the stream itself is emitted every frame while the trigger keeps pulsing (see emitFlame)
    let em = this.flames.get(owner);
    if (!em) { em = { x, y, z, dx, dy, dz, reach, fp, until: 0, acc: 0 }; this.flames.set(owner, em); }
    Object.assign(em, { x, y, z, dx, dy, dz, reach, fp, until: this.time + 0.16 });
    // a darker red edge curling up at the end of the stream
    for (let i = 0; i < 2; i++) {
      const t = 0.6 + R() * 0.35;
      fx.add.spawn({ x: x + dx * reach * t, y: y + dy * reach * t, z: z + dz * reach * t, vx: dx * 1.5 + (R() - 0.5), vy: 1 + R(), vz: dz * 1.5 + (R() - 0.5), max: 0.3, size: 0.3, grow: 0.8, r: 1.0, g: 0.26, b: 0.04, grav: -2, drag: 2 });
    }
    // smoke rolling off the end (kept thin: the player has to see through the stream), and embers
    if (R() < 0.7) fx.alpha.spawn({ x: x + dx * reach * 0.85, y: y + dy * reach * 0.85 + 0.2, z: z + dz * reach * 0.85, vx: dx * 0.6 + (R() - 0.5) * 0.4, vy: 0.7 + R() * 0.4, vz: dz * 0.6 + (R() - 0.5) * 0.4, max: 1.6, size: 0.3, grow: 0.9, r: 0.16, g: 0.14, b: 0.13, a: 0.22, drag: 1.2, spin: (R() - 0.5) });
    for (let i = 0; i < 2; i++) fx.add.spawn({ x: x + dx * reach * R(), y: y + dy * reach * R(), z: z + dz * reach * R(), vx: (R() - 0.5) * 2, vy: 1 + R() * 2, vz: (R() - 0.5) * 2, max: 0.6 + R() * 0.5, size: 0.014, r: 2, g: 0.9, b: 0.25, grav: 1.5, stretch: 1, drag: 1 });
    // where it licks a wall it spreads and leaves a scorch now and then
    if (hit.t !== undefined && hit.t < range) {
      for (let i = 0; i < 3; i++) fx.add.spawn({ x: hit.x + hit.nx * 0.1, y: hit.y + hit.ny * 0.1, z: hit.z + hit.nz * 0.1, vx: (R() - 0.5) * 2.5 + hit.nx, vy: 0.6 + R(), vz: (R() - 0.5) * 2.5 + hit.nz, max: 0.3, size: 0.2, grow: 1, r: 1.8, g: 0.6, b: 0.1, grav: -2, drag: 2 });
      if (R() < 0.05) fx.scorch.add(V.set(hit.x, hit.y, hit.z), new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.5 + R() * 0.3);
    }
    // it lights the room, flickering
    this.flash?.(x + dx * reach * 0.45, y + dy * reach * 0.45 + 0.2, z + dz * reach * 0.45, 0xff7a2a, 4 + R() * 3, 6 + reach * 0.5, 0.13);
  }

  /** The local player's nozzle moves with the gun between pulses: keep the stream on it. */
  steerFlame(owner: number, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const em = this.flames.get(owner);
    if (em && em.until > this.time) { em.x = x; em.y = y; em.z = z; em.dx = dx; em.dy = dy; em.dz = dz; }
  }

  /**
   * One frame of a flame stream. Particles are seeded along the whole length (one placed further out starts
   * older: less speed left, bigger, redder), so the stream is continuous at any frame rate: a narrow hot jet
   * of burning fuel at the nozzle, then billows that widen, slow, curl up and redden.
   */
  private emitFlame(em: Flame, dt: number) {
    const fx = this.fx, { x, y, z, dx, dy, dz, reach } = em, k = em.fp ? 0.8 : 1;
    const sp = reach / 0.42;
    const hl = Math.hypot(dx, dz) || 1, ax = -dz / hl, az = dx / hl;
    em.acc += dt * 60;
    const steps = Math.min(4, Math.floor(em.acc)); em.acc -= steps;
    for (let st = 0; st < steps; st++) {
      // the jet
      for (let i = 0; i < 2; i++) {
        const u = R() * 0.3, d = reach * u, wob = d * 0.08;
        fx.add.spawn({
          x: x + dx * d + ax * (R() - 0.5) * wob, y: y + dy * d + (R() - 0.5) * wob, z: z + dz * d + az * (R() - 0.5) * wob,
          vx: dx * sp, vy: dy * sp, vz: dz * sp, max: 0.1 + R() * 0.05, size: (0.07 + u * 0.45) * k, grow: 2.2,
          r: 1.15, g: 0.75, b: 0.32, drag: 1, spin: (R() - 0.5) * 6,
        });
      }
      // the billows
      for (let i = 0; i < 3; i++) {
        const u = Math.sqrt(R()), d = reach * u * 0.92, s = sp * (1 - u * 0.6) * (0.8 + R() * 0.4), wob = 0.1 + d * 0.22;
        const hot = u < 0.35;
        fx.add.spawn({
          x: x + dx * d + ax * (R() - 0.5) * wob, y: y + dy * d + (R() - 0.3) * wob, z: z + dz * d + az * (R() - 0.5) * wob,
          vx: dx * s + ax * (R() - 0.5) * 1.2, vy: dy * s + 0.3 + R() * 0.6, vz: dz * s + az * (R() - 0.5) * 1.2,
          max: 0.2 + R() * 0.15, size: (0.2 + u * 0.6) * k, grow: 1.6 + R() * 0.9,
          r: hot ? 1.2 : 1.0 + R() * 0.25, g: hot ? 0.58 : 0.3 + R() * 0.16, b: hot ? 0.12 : 0.04,
          grav: -2.5, drag: 1.4, spin: (R() - 0.5) * 5,
        });
      }
    }
  }

  // ------------------------------------------------------------------------------------------- sonic
  /** Pressure fronts out of the horn: three curved shells expanding along the aim, dust shoved along the floor. */
  wave(x: number, y: number, z: number, dx: number, dy: number, dz: number, range: number, angle: number, fp: boolean) {
    Q.setFromUnitVectors(UP, V.set(dx, dy, dz).normalize());
    for (let k = 0; k < 3; k++) {
      const w = this.waves.find((v) => v.age >= v.max) ?? this.waves.reduce((a, b) => (a.age / a.max > b.age / b.max ? a : b));
      w.mesh.quaternion.copy(Q);
      w.x = x + dx * 0.1; w.y = y + dy * 0.1; w.z = z + dz * 0.1; w.r = range;
      w.age = 0; w.max = 0.34 + k * 0.04; w.delay = k * 0.055;
      (w.mesh.material as THREE.ShaderMaterial).uniforms.uAngle.value = Math.min(0.6, angle);
      w.mesh.visible = false;
    }
    // dust and grit shoved along the floor in the cone
    const fy = this.world.floorAt(x, z);
    if (y - fy < 2.2) for (let i = 0; i < (fp ? 6 : 9); i++) {
      const a = (R() - 0.5) * angle * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ux = dx * ca - dz * sa, uz = dz * ca + dx * sa, d0 = 0.8 + R() * 2;
      this.fx.alpha.spawn({ x: x + ux * d0, y: fy + 0.08, z: z + uz * d0, vx: ux * (5 + R() * 4), vy: 0.3 + R() * 0.4, vz: uz * (5 + R() * 4), max: 0.8, size: 0.12, grow: 0.9, r: 0.5, g: 0.47, b: 0.43, a: 0.22, drag: 3.5, spin: (R() - 0.5) * 2 });
    }
  }
  /** a creature caught by a pressure front: a burst of dust off it, pushed along the wave */
  waveHit(x: number, y: number, z: number, dx: number, dz: number) {
    for (let i = 0; i < 4; i++) this.fx.alpha.spawn({ x: x + (R() - 0.5) * 0.4, y: y + 0.6 + R() * 0.8, z: z + (R() - 0.5) * 0.4, vx: dx * 3 + (R() - 0.5), vy: 0.3, vz: dz * 3 + (R() - 0.5), max: 0.6, size: 0.12, grow: 0.6, r: 0.55, g: 0.52, b: 0.48, a: 0.2, drag: 3 });
  }

  // ------------------------------------------------------------------------------------------- hitscan
  /** Nail gun streaks and stuck nails; the railgun's slug path. ends: [x, y, z, kind]… (kind 0 = a wall). */
  hitscan(id: string, ox: number, oy: number, oz: number, ends: number[]) {
    for (let k = 0; k + 3 < ends.length; k += 4) {
      const x = ends[k], y = ends[k + 1], z = ends[k + 2], kind = ends[k + 3];
      const dx = x - ox, dy = y - oy, dz = z - oz, L = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / L, uy = dy / L, uz = dz / L;
      if (id === 'nailgun') {
        this.fx.tracer(ox, oy, oz, x, y, z, [0.75, 0.78, 0.82], 0.05);
        if (kind === 0) {
          this.nails.add(x, y, z, ux, uy, uz, 0.03, 30);
          if (R() < 0.6) this.fx.sparks(x - ux * 0.03, y - uy * 0.03, z - uz * 0.03, 2, [1.4, 1.1, 0.7], 3);
          this.fx.alpha.spawn({ x: x - ux * 0.05, y: y - uy * 0.05, z: z - uz * 0.05, vx: -ux * 0.6, vy: 0.2, vz: -uz * 0.6, max: 0.5, size: 0.04, grow: 0.3, r: 0.6, g: 0.58, b: 0.55, a: 0.25, drag: 3 });
        }
      } else if (id === 'railgun') this.beam(ox, oy, oz, x, y, z, kind === 0);
    }
  }

  /** The railgun's path from the muzzle to where the slug stopped. */
  beam(ox: number, oy: number, oz: number, x: number, y: number, z: number, wall: boolean) {
    const dx = x - ox, dy = y - oy, dz = z - oz, L = Math.hypot(dx, dy, dz);
    if (L < 0.3) return;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    const b = this.beams.find((v) => v.age >= v.max) ?? this.beams.reduce((a, c) => (a.age / a.max > c.age / c.max ? a : c));
    Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V.set(ux, uy, uz));
    for (const m of [b.core, b.sheath]) { m.position.set(ox, oy, oz); m.quaternion.copy(Q); m.visible = true; }
    b.age = 0; b.max = 0.55; b.len = L; b.x = ox; b.y = oy; b.z = oz; b.dx = ux; b.dy = uy; b.dz = uz;
    (b.core.material as THREE.ShaderMaterial).uniforms.uLen.value = L;
    (b.sheath.material as THREE.ShaderMaterial).uniforms.uLen.value = L;
    this.setBeam(b);
    // a helix of ionised sparks wound round the path, thrown outward
    const ax = new THREE.Vector3(ux, uy, uz), p1 = new THREE.Vector3().crossVectors(ax, Math.abs(uy) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize(), p2 = new THREE.Vector3().crossVectors(ax, p1);
    const n = Math.min(70, Math.round(L * 5));
    for (let i = 0; i < n; i++) {
      const t = (i / n) * L, a = t * 5.5 + R() * 0.3, c = Math.cos(a), s = Math.sin(a);
      const rx = p1.x * c + p2.x * s, ry = p1.y * c + p2.y * s, rz = p1.z * c + p2.z * s;
      this.fx.add.spawn({ x: ox + ux * t + rx * 0.06, y: oy + uy * t + ry * 0.06, z: oz + uz * t + rz * 0.06, vx: rx * 1.2, vy: ry * 1.2, vz: rz * 1.2, max: 0.35 + R() * 0.25, size: 0.03, grow: -0.04, r: 0.35, g: 1.3, b: 1.8, drag: 3 });
    }
    // arcs jumping off it
    for (let i = 0; i < Math.min(4, Math.ceil(L / 8)); i++) {
      const t = R() * L, pts: number[] = [];
      const bx = ox + ux * t, by = oy + uy * t, bz = oz + uz * t;
      pts.push(bx, by, bz);
      for (let j = 1; j <= 3; j++) pts.push(bx + (R() - 0.5) * 0.5 * j, by + (R() - 0.5) * 0.5 * j, bz + (R() - 0.5) * 0.5 * j);
      this.fx.arc(pts, [0.4, 1.1, 1.8], 0.12);
    }
    // the flare where it ends
    this.fx.add.spawn({ x, y, z, max: 0.12, size: 0.6, r: 1.2, g: 2, b: 2.4 });
    if (wall) {
      this.fx.sparks(x, y, z, 14, [1, 1.9, 2.2], 7);
      for (let i = 0; i < 4; i++) this.fx.alpha.spawn({ x: x - ux * 0.1, y: y - uy * 0.1, z: z - uz * 0.1, vx: -ux + (R() - 0.5), vy: 0.4, vz: -uz + (R() - 0.5), max: 1, size: 0.08, grow: 0.6, r: 0.55, g: 0.55, b: 0.55, a: 0.3, drag: 2.5 });
      this.fx.scorch.add(V.set(x, y, z), new THREE.Vector3(-ux, -uy, -uz), 0.35);
    }
    this.flash?.(ox + ux * Math.min(L, 4), oy + uy * Math.min(L, 4), oz + uz * Math.min(L, 4), 0x70e8ff, 14, 10, 0.18);
  }
  private setBeam(b: Beam) {
    const t = b.age / b.max;
    // the sheath swells as the field collapses; the core thins out
    b.core.scale.set(0.022 * (1 - t * 0.6), 0.022 * (1 - t * 0.6), b.len);
    const r = 0.06 + t * 0.22;
    b.sheath.scale.set(r, r, b.len);
    for (const m of [b.core, b.sheath]) { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uAge.value = t; u.uTime.value = this.time; }
  }

  // ------------------------------------------------------------------------------------------- projectile impacts
  /** A lab projectile struck something (hit 0 wall / 1 creature / 2 floor / 3 a canister blowing). */
  impact(k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, hit: number, dx: number, dy: number, dz: number) {
    const fx = this.fx, kind = PROJ_KINDS[k];
    switch (kind) {
      case 'acid': {
        // a wet splat: droplets flung back off the surface, a hiss of vapour
        const n = hit === 1 ? 5 : 4;
        for (let i = 0; i < n; i++) fx.alpha.spawn({ x, y, z, vx: nx * 1.5 + (R() - 0.5) * 2, vy: ny * 1.5 + R() * 1.2, vz: nz * 1.5 + (R() - 0.5) * 2, max: 0.5, size: 0.018, r: 0.48, g: 0.85, b: 0.14, a: 0.9, grav: 9, collide: true });
        if (R() < 0.4) fx.alpha.spawn({ x, y, z, vy: 0.5, max: 0.9, size: 0.05, grow: 0.35, r: 0.55, g: 0.62, b: 0.45, a: 0.18, drag: 2 });
        break;
      }
      case 'gas':
        if (hit === 3) {
          // the valve blows: a jet of gas and a ring of it hugging the floor (the cloud itself is the area's)
          for (let i = 0; i < 12; i++) { const a = R() * Math.PI * 2; fx.alpha.spawn({ x, y: y + 0.1, z, vx: Math.cos(a) * (1.5 + R() * 2), vy: 0.3 + R() * 1.2, vz: Math.sin(a) * (1.5 + R() * 2), max: 1.3, size: 0.15, grow: 1.1, r: 0.6, g: 0.72, b: 0.25, a: 0.3, drag: 2.5, spin: (R() - 0.5) * 2 }); }
          fx.add.spawn({ x, y: y + 0.1, z, max: 0.15, size: 0.35, r: 0.5, g: 0.9, b: 0.2 });
        } else {
          fx.alpha.spawn({ x, y, z, vx: nx * 0.5, vy: 0.3, vz: nz * 0.5, max: 0.6, size: 0.05, grow: 0.4, r: 0.55, g: 0.53, b: 0.5, a: 0.25, drag: 3 });
          if (hit === 0) fx.sparks(x, y, z, 3, [1.4, 1.1, 0.7], 3);
        }
        break;
      case 'ricochet': {
        // every bounce sparks teal and throws a little ring of light
        fx.add.spawn({ x, y, z, max: 0.08, size: 0.35, r: 0.3, g: 1.5, b: 1.3 });
        for (let i = 0; i < 7; i++) fx.add.spawn({ x, y, z, vx: nx * 2 + (R() - 0.5) * 4, vy: ny * 2 + (R() - 0.5) * 4, vz: nz * 2 + (R() - 0.5) * 4, max: 0.3, size: 0.013, r: 0.5, g: 2, b: 1.8, grav: 6, stretch: 1, drag: 2 });
        if (hit !== 1) fx.holes.add(V.set(x, y, z), new THREE.Vector3(nx, ny, nz), 0.06);
        break;
      }
      case 'saw': {
        if (hit === 1) break; // the body work is the gore's (limbs, blood)
        // the blade biting a wall: a fan of long bright sparks along the cut and grit
        const L = Math.hypot(dx, dz) || 1, tx = dx / L, tz = dz / L;
        for (let i = 0; i < 16; i++) fx.add.spawn({ x, y, z, vx: tx * (3 + R() * 4) + nx * 2 + (R() - 0.5) * 2, vy: R() * 3, vz: tz * (3 + R() * 4) + nz * 2 + (R() - 0.5) * 2, max: 0.35 + R() * 0.3, size: 0.016, r: 2.2, g: 1.5, b: 0.6, grav: 9, stretch: 1, drag: 1, collide: true });
        for (let i = 0; i < 2; i++) fx.alpha.spawn({ x, y, z, vx: nx, vy: 0.3, vz: nz, max: 0.7, size: 0.06, grow: 0.5, r: 0.58, g: 0.55, b: 0.52, a: 0.3, drag: 3 });
        fx.holes.add(V.set(x, y, z), new THREE.Vector3(nx, ny, nz), 0.12);
        this.flash?.(x, y, z, 0xffb060, 3, 3, 0.06);
        break;
      }
    }
  }

  /** A lab projectile left the snapshot where it lay: the blade stays buried, the canister lies empty. */
  gone(kind: string, x: number, y: number, z: number, dx: number, dz: number) {
    if (kind === 'saw') {
      // flat as it flew: half of it buried in the wall, or lying on the floor where it skidded to a stop
      const fy = this.world.floorAt(x, z);
      const onFloor = y - fy < 0.12;
      const yaw = Math.atan2(dx, dz) + (R() - 0.5) * 0.4;
      this.saws.add(x, onFloor ? fy + 0.004 : y, z, Math.sin(yaw), 0, Math.cos(yaw), 0, 14, 0);
    } else if (kind === 'gas') {
      const c = this.cans, i = c.next; c.next = (c.next + 1) % c.life.length;
      const fy = this.world.floorAt(x, z);
      const m = new THREE.Matrix4().compose(V.set(x, fy + 0.034, z), Q.setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(1, 1, 1));
      c.mesh.setMatrixAt(i, m); c.mesh.instanceMatrix.needsUpdate = true; c.life[i] = c.max;
    }
  }

  /** The charged sphere bursting: an electric flower, arcs, a ring of teal light, sparks and a scorch. */
  burst(x: number, y: number, z: number, r: number) {
    const fx = this.fx;
    fx.add.spawn({ x, y, z, max: 0.1, size: r * 0.9, r: 0.6, g: 2, b: 1.9 });
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, e = (R() - 0.3) * Math.PI * 0.8, sp = 4 + R() * 5;
      fx.add.spawn({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 1, vz: Math.sin(a) * Math.cos(e) * sp, max: 0.4 + R() * 0.3, size: 0.02, r: 0.5, g: 2, b: 1.8, grav: 6, drag: 1.8, stretch: 1, collide: true });
    }
    for (let i = 0; i < 5; i++) {
      const pts = [x, y, z];
      const a = R() * Math.PI * 2;
      for (let j = 1; j <= 3; j++) pts.push(x + Math.cos(a) * r * 0.3 * j + (R() - 0.5) * 0.3, y + (R() - 0.4) * 0.6, z + Math.sin(a) * r * 0.3 * j + (R() - 0.5) * 0.3);
      fx.arc(pts, [0.4, 1.4, 1.7], 0.18);
    }
    for (let i = 0; i < 5; i++) fx.alpha.spawn({ x: x + (R() - 0.5) * 0.3, y: y + R() * 0.2, z: z + (R() - 0.5) * 0.3, vx: (R() - 0.5) * 1.2, vy: 0.4 + R(), vz: (R() - 0.5) * 1.2, max: 1.4, size: 0.2, grow: 0.8, r: 0.45, g: 0.5, b: 0.52, a: 0.32, drag: 1.5 });
    fx.shockwave(x, z, r, [0.3, 1.4, 1.3]);
    fx.scorch.add(new THREE.Vector3(x, this.world.floorAt(x, z), z), new THREE.Vector3(0, 1, 0), r * 0.35);
    this.flash?.(x, y + 0.3, z, 0x50ffe0, 18, r * 3, 0.25);
  }

  // ------------------------------------------------------------------------------------------- remote charging
  /** Another player's coils charging: sparks drawn into their gun until they let go or fire. */
  setCharging(owner: number, on: boolean, muzzle: () => THREE.Vector3 | null) {
    if (on) this.charging.set(owner, muzzle); else this.charging.delete(owner);
  }

  // ------------------------------------------------------------------------------------------- areas
  /** The snapshot's gas clouds and acid puddles: [id, x, y, z, radius, ttl, colour, kind]. */
  syncAreas(list: number[][] | undefined) {
    for (const a of this.areas.values()) a.seen = false;
    for (const c of list ?? []) {
      const kind = c[7] ?? 0;
      if (kind !== AREA_GAS && kind !== AREA_ACID) continue;
      const id = c[0];
      let a = this.areas.get(id);
      if (!a) {
        let slot = -1;
        if (kind === AREA_ACID) slot = this.freeSlots.pop() ?? -1;
        a = { kind, x: c[1], y: c[2], z: c[3], r: c[4], ttl: c[5], max: Math.max(0.1, c[5]), seen: true, slot, seed: R() * 50 };
        this.areas.set(id, a);
        if (kind === AREA_GAS) this.gasBurst(a);
      }
      a.x = c[1]; a.y = c[2]; a.z = c[3]; a.r = c[4]; a.ttl = c[5]; a.seen = true;
    }
    for (const [id, a] of this.areas) if (!a.seen) {
      if (a.slot >= 0) { this.puddles.setMatrixAt(a.slot, new THREE.Matrix4().makeScale(0, 0, 0)); this.puddles.instanceMatrix.needsUpdate = true; this.freeSlots.push(a.slot); }
      this.areas.delete(id);
    }
  }
  private gasBurst(a: Area) {
    for (let i = 0; i < 10; i++) {
      const ang = R() * Math.PI * 2;
      this.fx.alpha.spawn({ x: a.x, y: a.y - 0.4, z: a.z, vx: Math.cos(ang) * a.r * 1.4, vy: (R() - 0.2) * a.r * 0.6, vz: Math.sin(ang) * a.r * 1.4, max: 1.6, size: a.r * 0.35, grow: a.r * 0.5, r: 0.5, g: 0.62, b: 0.2, a: 0.32, drag: 2.5, spin: (R() - 0.5) });
    }
  }

  // ------------------------------------------------------------------------------------------- per frame
  update(dt: number) {
    this.time += dt;
    this.budget = 0;
    for (const [k, em] of this.flames) { if (em.until <= this.time) this.flames.delete(k); else this.emitFlame(em, dt); }
    this.nails.update(dt); this.saws.update(dt);
    // spent canisters
    const c = this.cans;
    for (let i = 0; i < c.life.length; i++) if (c.life[i] > 0) { c.life[i] -= dt; if (c.life[i] <= 0) { c.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); c.mesh.instanceMatrix.needsUpdate = true; } }
    // beams
    for (const b of this.beams) {
      if (b.age >= b.max) continue;
      b.age += dt;
      if (b.age >= b.max) { b.core.visible = b.sheath.visible = false; continue; }
      this.setBeam(b);
    }
    // wave shells: out of the horn to the cone's reach, fading
    for (const w of this.waves) {
      if (w.age >= w.max) continue;
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.age += dt;
      if (w.age >= w.max) { w.mesh.visible = false; continue; }
      const t = w.age / w.max, d = 0.25 + (w.r - 0.25) * (1 - Math.pow(1 - t, 2));
      w.mesh.visible = true;
      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.scale.setScalar(d);
      const u = (w.mesh.material as THREE.ShaderMaterial).uniforms; u.uAge.value = t; u.uTime.value = this.time;
    }
    // areas
    this.pudMat.uniforms.uTime.value = this.time;
    let pudDirty = false;
    for (const a of this.areas.values()) {
      const life = Math.min(1, a.ttl / Math.min(a.max, 2.5));
      if (a.kind === AREA_GAS) {
        // the cloud churns low: big slow puffs, a ground haze, thinning as it runs out (thin enough to see through)
        const rate = (2.5 + a.r * 1.6) * life;
        if (R() < dt * rate) {
          const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.r * 0.8;
          const fy = this.world.floorAt(a.x, a.z);
          const low = R() < 0.4;
          this.fx.alpha.spawn({ x: a.x + Math.cos(ang) * d, y: low ? fy + 0.25 : a.y + (R() - 0.6) * a.r * 0.5, z: a.z + Math.sin(ang) * d, vx: (R() - 0.5) * 0.25, vy: low ? 0.02 : 0.08, vz: (R() - 0.5) * 0.25, max: 2.6, size: a.r * (low ? 0.8 : 0.55), grow: a.r * 0.35, r: low ? 0.42 : 0.55, g: low ? 0.52 : 0.66, b: low ? 0.16 : 0.22, a: low ? 0.2 : 0.24, drag: 1, spin: (R() - 0.5) * 0.4 });
        }
        if (R() < dt * 1.5 * life) this.fx.add.spawn({ x: a.x + (R() - 0.5) * a.r, y: a.y + (R() - 0.5) * a.r * 0.4, z: a.z + (R() - 0.5) * a.r, vy: 0.1, max: 1.5, size: 0.04, r: 0.35, g: 0.6, b: 0.1 }); // motes glinting in it
      } else if (a.slot >= 0) {
        const s = a.r;
        this.puddles.setMatrixAt(a.slot, new THREE.Matrix4().compose(V.set(a.x, this.world.floorAt(a.x, a.z) + 0.012, a.z), Q.identity(), new THREE.Vector3(s, 1, s)));
        this.pudAttr.setXY(a.slot, life, a.seed);
        pudDirty = true;
        // it smokes and pops
        if (R() < dt * 2.5 * life) this.fx.alpha.spawn({ x: a.x + (R() - 0.5) * s, y: a.y + 0.05, z: a.z + (R() - 0.5) * s, vx: (R() - 0.5) * 0.1, vy: 0.35 + R() * 0.2, vz: (R() - 0.5) * 0.1, max: 1.6, size: 0.06, grow: 0.35, r: 0.55, g: 0.63, b: 0.42, a: 0.14, drag: 1 });
        if (R() < dt * 4 * life) this.fx.add.spawn({ x: a.x + (R() - 0.5) * s, y: a.y + 0.03, z: a.z + (R() - 0.5) * s, vy: 0.6 + R() * 0.4, max: 0.25, size: 0.016, r: 0.5, g: 1.2, b: 0.2, grav: 6 });
      }
    }
    if (pudDirty) { this.puddles.instanceMatrix.needsUpdate = true; this.pudAttr.needsUpdate = true; }
    // remote charging: sparks drawn into the coils
    for (const [, get] of this.charging) {
      const p = get();
      if (!p || R() > dt * 30) continue;
      const a = R() * Math.PI * 2, e = (R() - 0.5) * 2, d = 0.25 + R() * 0.2;
      const ox = Math.cos(a) * d, oy = e * 0.15, oz = Math.sin(a) * d;
      this.fx.add.spawn({ x: p.x + ox, y: p.y + oy, z: p.z + oz, vx: -ox * 4, vy: -oy * 4, vz: -oz * 4, max: 0.22, size: 0.02, r: 0.4, g: 1.5, b: 2, drag: 1 });
    }
  }

  /**
   * Particles of a creature's statuses (its coats are drawn by coats.ts). `p` its root position, `h` its height,
   * `near` whether it is close enough to the camera to be worth it.
   */
  status(flags: number, p: THREE.Vector3, h: number, dt: number, near: boolean) {
    if (!near || this.budget > 70) return;
    const fx = this.fx;
    // counts follow a rate, not a per-frame chance, so a slow frame doesn't thin the look out
    const n = (rate: number, cap = 4) => Math.min(cap, Math.floor(rate * dt + R()));
    // points on a shell round the body (not inside it, where the body would hide them)
    const shell = (r0: number, r1: number, t0: number, t1: number) => {
      const a = R() * Math.PI * 2, r = r0 + R() * (r1 - r0);
      return V.set(p.x + Math.cos(a) * r, p.y + h * (t0 + R() * (t1 - t0)), p.z + Math.sin(a) * r);
    };
    const w = h / 1.8; // creatures are drawn to scale: a brute's flames are wider
    if (flags & EF_BURN) {
      // tongues of flame climbing the body, embers spat off, and dark smoke trailing off the head
      for (let i = n(42); i > 0; i--, this.budget++) {
        const q = shell(0.12 * w, 0.26 * w, 0.08, 0.95), hot = R() < 0.3;
        fx.add.spawn({ x: q.x, y: q.y, z: q.z, vx: (R() - 0.5) * 0.3, vy: 1 + R() * 0.9, vz: (R() - 0.5) * 0.3, max: 0.3 + R() * 0.25, size: (0.09 + R() * 0.09) * w, grow: -0.12, r: hot ? 2.2 : 1.9, g: hot ? 1.3 : 0.55 + R() * 0.3, b: hot ? 0.45 : 0.08, grav: -1.5, drag: 1.5, spin: (R() - 0.5) * 4 });
      }
      for (let i = n(6, 2); i > 0; i--, this.budget++) {
        const q = shell(0.1, 0.25, 0.3, 0.9);
        fx.add.spawn({ x: q.x, y: q.y, z: q.z, vx: (R() - 0.5) * 1.5, vy: 1.5 + R() * 1.5, vz: (R() - 0.5) * 1.5, max: 0.8, size: 0.012, r: 2, g: 0.85, b: 0.25, grav: 1, stretch: 1, drag: 1 });
      }
      for (let i = n(4, 1); i > 0; i--, this.budget++) fx.alpha.spawn({ x: p.x, y: p.y + h * 1.02, z: p.z, vx: (R() - 0.5) * 0.3, vy: 0.8, vz: (R() - 0.5) * 0.3, max: 1.4, size: 0.18 * w, grow: 0.7, r: 0.12, g: 0.11, b: 0.1, a: 0.3, drag: 1 });
      if (R() < dt * 3) this.flash?.(p.x, p.y + h * 0.6, p.z, 0xff6a20, 2.2, 3, 0.25);
    }
    const lvl = (flags >> EF_ACID_SHIFT) & 3, wet = (flags & EF_ACID) !== 0;
    if (wet || lvl >= 2) {
      // bubbles swelling and popping off the coat, acrid fumes rising, drops running off (more the deeper it has eaten)
      if (wet) for (let i = n(8 + lvl * 5, 3); i > 0; i--, this.budget++) {
        const q = shell(0.14 * w, 0.2 * w, 0.2, 0.95);
        fx.add.spawn({ x: q.x, y: q.y, z: q.z, vy: 0.25, max: 0.35, size: 0.012 + R() * 0.018, grow: 0.07, r: 0.75, g: 1.3, b: 0.12, drag: 2 });
      }
      for (let i = n(wet ? 4 + lvl * 2 : 1.5, 2); i > 0; i--, this.budget++) {
        const q = shell(0.1 * w, 0.22 * w, 0.4, 1);
        fx.alpha.spawn({ x: q.x, y: q.y, z: q.z, vx: (R() - 0.5) * 0.2, vy: 0.45 + R() * 0.3, vz: (R() - 0.5) * 0.2, max: 1.4, size: 0.08 * w, grow: 0.45, r: 0.66, g: 0.72, b: 0.45, a: 0.18, drag: 1.2, spin: (R() - 0.5) });
      }
      if (wet) for (let i = n(6, 2); i > 0; i--, this.budget++) {
        const q = shell(0.15 * w, 0.2 * w, 0.3, 0.8);
        fx.alpha.spawn({ x: q.x, y: q.y, z: q.z, vy: -0.4, max: 0.7, size: 0.018, r: 0.7, g: 0.9, b: 0.1, a: 0.95, grav: 9, collide: true, stretch: 0.6 });
      }
    }
    if (flags & EF_GAS) {
      // choking: a sickly haze hanging round the head and shoulders, puffs coughed out
      for (let i = n(7, 2); i > 0; i--, this.budget++) {
        const q = shell(0.05, 0.3 * w, 0.7, 1.02);
        fx.alpha.spawn({ x: q.x, y: q.y, z: q.z, vx: (R() - 0.5) * 0.25, vy: 0.08, vz: (R() - 0.5) * 0.25, max: 1.3, size: 0.15 * w, grow: 0.45, r: 0.62, g: 0.74, b: 0.2, a: 0.34, drag: 1.5, spin: (R() - 0.5) });
      }
      if (R() < dt * 0.9) for (let i = 0; i < 4; i++, this.budget++) fx.alpha.spawn({ x: p.x, y: p.y + h * 0.86, z: p.z, vx: (R() - 0.5) * 1.6, vy: 0.4 + R() * 0.4, vz: (R() - 0.5) * 1.6, max: 0.8, size: 0.06, grow: 0.5, r: 0.7, g: 0.78, b: 0.4, a: 0.3, drag: 3 });
    }
    if (flags & EF_STUN) {
      // reeling: pale sparks wheeling round over the head (three of them, a halo of trails behind)
      for (let i = n(36, 4); i > 0; i--, this.budget++) {
        const k = Math.floor(R() * 3), a = this.time * 6 + (k * Math.PI * 2) / 3 - R() * 0.5, rr = 0.2 * w;
        fx.add.spawn({ x: p.x + Math.cos(a) * rr, y: p.y + h * 1.06 + Math.sin(a * 2) * 0.03, z: p.z + Math.sin(a) * rr, max: 0.45, size: 0.05, grow: -0.1, r: 1.5, g: 1.6, b: 1.9 });
      }
    }
  }

  get stats() { return { beams: this.beams.filter((b) => b.age < b.max).length, waves: this.waves.filter((w) => w.age < w.max).length, areas: this.areas.size }; }
}
