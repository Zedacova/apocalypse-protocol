import * as THREE from 'three';
import { EF_ACID, EF_ACID_SHIFT, EF_BURN, EF_PAINT, EF_PAINT_SHIFT, EF_SHOCK, PAINT_COLORS } from '../../shared/protocol';

/**
 * What the scrap line leaves on a creature, drawn as a thin shell over its body parts (the same twin-mesh
 * technique as the round's last-zombie outline: the twins copy the part's world matrix, so severed limbs and
 * ragdolls never carry it away):
 *
 *   paint  — splotches of the capsule's colour, blotchy and wet, fixed to the body (object-space noise), with
 *            runs dripping down;
 *   shock  — a flickering blue sheen crawling over the skin while the stun gun's charge slows it down;
 *   acid   — the experimental sprayer's sludge: a glossy yellow-green coat that bubbles and creeps down the body
 *            and eats in as it stays on, four stages: wet patches, then raw pits opening under it with a glowing
 *            rim, spreading until most of the creature is eaten through; once the coat is gone the scars stay;
 *   burn   — the incinerator's fire: tongues of flame crawling up the body (world-space noise rising), brighter
 *            at the silhouette, a few patches at a time.
 *
 * One material per paint colour plus one for the shock: a handful of draw calls at most, and only for the
 * creatures carrying it.
 */

const NOISE = /* glsl */ `
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

/**
 * Paint is matter, not light: a lit standard material (wet and glossy, so it catches the same lamps and
 * muzzle flashes as the skin under it), with the splotch / drip pattern cut in by discard.
 */
function paintMaterial(color: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 0.32, metalness: 0, flatShading: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjP; varying vec3 vWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObjP = position;
        vWP = (modelMatrix * vec4(position, 1.0)).xyz;
        float sc = max(length(modelMatrix[0].xyz), 1e-3);
        transformed += normal * 0.006 * smoothstep(0.02, 0.2, sc) / sc;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObjP; varying vec3 vWP;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // big splats, their ragged edges, and runs dripping down the body (stretched along world Y)
        float s = n3(vObjP * 7.0) * 0.65 + n3(vObjP * 19.0) * 0.35;
        float run = n3(vec3(vWP.x * 26.0, vWP.y * 3.0, vWP.z * 26.0));
        if (smoothstep(0.5, 0.56, s) + smoothstep(0.72, 0.78, run) * 0.8 < 0.5) discard;
        diffuseColor.rgb *= 0.8 + 0.3 * s; // thicker where it pooled`);
  };
  m.customProgramCacheKey = () => 'scrap-paint-coat';
  return m;
}

/** shared clock of the animated coats (acid bubbling and creeping) */
const COAT_TIME = { value: 0 };

/**
 * Corrosion, stage `level` (0..3); `wet` while the coat is still on (glossy, bubbling, running), dry scars after.
 * Lit, like the paint: it is matter on the body, only its eaten rims glow.
 */
function acidMaterial(level: number, wet: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: wet ? 0.22 : 0.85, metalness: 0, flatShading: true,
    emissive: new THREE.Color(0x8fd60a), emissiveIntensity: wet ? 1 : 0.55,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = COAT_TIME;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjP; varying vec3 vWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObjP = position;
        vWP = (modelMatrix * vec4(position, 1.0)).xyz;
        float sc = max(length(modelMatrix[0].xyz), 1e-3);
        transformed += normal * 0.007 * smoothstep(0.02, 0.2, sc) / sc;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; varying vec3 vObjP; varying vec3 vWP;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float L = ${level.toFixed(1)};
        float s = n3(vObjP * 5.0) * 0.6 + n3(vObjP * 14.0) * 0.4;
        // the coat spreads with the stage; drips creep down the body while it is wet
        float cover = 0.6 - 0.07 * L;
        float coat = smoothstep(cover, cover + 0.04, s);
        ${wet ? 'float run = n3(vec3(vWP.x * 24.0, vWP.y * 2.6 + uTime * 0.25, vWP.z * 24.0)); coat += smoothstep(0.74, 0.8, run) * 0.8;' : 'coat *= 0.0;'}
        // eaten through where it sat thickest: raw dark pits, wider and more of them at every stage
        float pitT = 0.9 - 0.085 * L;
        float pit = smoothstep(pitT, pitT + 0.03, s + 0.07 * n3(vObjP * 38.0));
        if (coat + pit < 0.5) discard;
        float rim = pit * (1.0 - pit) * 4.0 + smoothstep(pitT - 0.05, pitT, s) * (1.0 - pit) * 0.6;
        // eaten down to the bone in the deepest pits, once it has had time to work
        float bone = L >= 2.0 ? smoothstep(pitT + 0.07, pitT + 0.1, s + 0.05 * n3(vObjP * 50.0)) : 0.0;
        ${wet ? 'float bub = smoothstep(0.8, 0.88, n3(vObjP * 32.0 + vec3(0.0, uTime * 1.7, uTime * 0.6)));' : 'float bub = 0.0;'}
        // a toxic yellow-lime film, not the skin's green: it has to read as something on the creature
        vec3 slime = vec3(0.86, 0.95, 0.1) * (0.7 + 0.4 * s);
        vec3 raw = mix(vec3(0.16, 0.05, 0.035), vec3(0.05, 0.03, 0.02), smoothstep(0.0, 1.0, s - pitT));
        diffuseColor.rgb = mix(mix(slime, raw, pit), vec3(0.78, 0.72, 0.6), bone) + bub * 0.35;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // only the slime's thin film and the eaten rims glow, faintly; the pits are dark
        totalEmissiveRadiance *= (rim * 1.2 + bub * 0.7 + (1.0 - pit) * ${wet ? '0.22' : '0.0'}) * (1.0 - bone);`);
  };
  m.customProgramCacheKey = () => `lab-acid-coat-${level}-${wet ? 1 : 0}`;
  return m;
}

/** Fire: tongues of flame rising through world space over the body, brighter at the silhouette, additive. */
function burnMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: COAT_TIME },
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec3 vObj; varying vec3 vWP; varying vec3 vN;
      ${NOISE}
      void main() {
        vObj = position; vN = normalize(normalMatrix * normal);
        float gate = smoothstep(0.02, 0.2, length(modelMatrix[0].xyz));
        vec4 w = modelMatrix * vec4(position, 1.0);
        // the flames stand off the skin and lick upwards
        float lick = n3(vec3(w.x * 5.0, w.y * 3.0 - uTime * 5.0, w.z * 5.0));
        w.xyz += normalize(mat3(modelMatrix) * normal) * (0.025 + 0.05 * lick) * gate + vec3(0.0, 0.06 * lick * gate, 0.0);
        vWP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vObj; varying vec3 vWP; varying vec3 vN;
      ${NOISE}
      void main() {
        // tall tongues: the noise is stretched up and scrolls up, a finer layer tears their edges
        vec3 q = vec3(vWP.x * 7.0, vWP.y * 2.4 - uTime * 5.0, vWP.z * 7.0);
        float n = n3(q) * 0.65 + n3(q * 2.3 + 3.0) * 0.35;
        float tongue = smoothstep(0.4, 0.68, n);
        float f = pow(1.0 - clamp(abs(vN.z), 0.0, 1.0), 1.5);
        // a few patches blaze at a time, the rest burns lower
        float zone = 0.45 + 0.55 * smoothstep(0.35, 0.6, n3(vObj * 2.5 + vec3(0.0, -uTime * 0.9, 0.0)));
        float a = tongue * (0.5 + 0.5 * f) * zone * 0.8;
        vec3 c = mix(vec3(1.45, 0.3, 0.03), vec3(1.9, 1.05, 0.32), tongue * tongue);
        gl_FragColor = vec4(c * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  });
}

function shockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vObj; varying vec3 vN;
      void main() {
        vObj = position; vN = normalize(normalMatrix * normal);
        float gate = smoothstep(0.02, 0.2, length(modelMatrix[0].xyz));
        vec4 w = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(mat3(modelMatrix) * normal) * 0.012 * gate, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vObj; varying vec3 vN;
      ${NOISE}
      void main() {
        // thin bright filaments crawling over the skin (a moving ridge of noise), brighter at the silhouette
        float t = floor(uTime * 24.0);
        float n = n3(vObj * 11.0 + vec3(t * 0.37, t * 0.61, t * 0.23));
        float vein = 1.0 - abs(n - 0.5) * 2.0;
        // only a few patches carry current at a time (they jump around every flicker), so the creature
        // reads as crawled over by sparks, not lit up as a whole
        float zone = smoothstep(0.52, 0.68, n3(vObj * 3.2 + vec3(t * 0.53, t * 0.29, t * 0.71)));
        float f = pow(1.0 - clamp(abs(vN.z), 0.0, 1.0), 3.0);
        float a = pow(vein, 16.0) * 1.2 * zone + f * 0.08;
        a *= 0.5 + 0.5 * fract(sin(t * 12.9898) * 43758.5453);
        gl_FragColor = vec4(vec3(0.3, 0.6, 1.25) * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  });
}

interface Coat { kind: number; pairs: { src: THREE.Mesh; twin: THREE.Mesh }[] }

export class CreatureCoats {
  readonly group = new THREE.Group();
  private paint = PAINT_COLORS.map((c) => paintMaterial(c));
  private shock = shockMaterial();
  /** id → paint coat (kind = colour index) / shock coat */
  private painted = new Map<number, Coat>();
  private shocked = new Map<number, Coat>();
  /** acid coats / scars (kind = stage + 4 while wet), burning */
  private acid = new Map<number, Coat>();
  private burning = new Map<number, Coat>();
  private acidMats: THREE.Material[] = [];
  private burn = burnMaterial();

  constructor() { this.group.name = 'creature-coats'; }

  tick(time: number) { this.shock.uniforms.uTime.value = time; COAT_TIME.value = time; }

  private acidMat(kind: number) { return (this.acidMats[kind] ??= acidMaterial(kind & 3, kind >= 4)); }

  /** Call once per frame per creature, after its world matrices are current. */
  update(id: number, meshes: THREE.Mesh[], root: THREE.Object3D, flags: number) {
    const paint = (flags & EF_PAINT) !== 0 ? (flags >> EF_PAINT_SHIFT) & 3 : -1;
    this.sync(this.painted, id, meshes, root, paint, paint >= 0 ? this.paint[paint] : null);
    const shock = (flags & EF_SHOCK) !== 0 ? 0 : -1;
    this.sync(this.shocked, id, meshes, root, shock, shock >= 0 ? this.shock : null);
    const stage = (flags >> EF_ACID_SHIFT) & 3, wet = (flags & EF_ACID) !== 0;
    const acid = wet ? 4 + stage : stage > 0 ? stage : -1;
    this.sync(this.acid, id, meshes, root, acid, acid >= 0 ? this.acidMat(acid) : null, 14);
    const burn = (flags & EF_BURN) !== 0 ? 0 : -1;
    this.sync(this.burning, id, meshes, root, burn, burn >= 0 ? this.burn : null, 12);
  }

  /** `cap`: most creatures carrying this coat at once (the rest still get their particles) */
  private sync(map: Map<number, Coat>, id: number, meshes: THREE.Mesh[], root: THREE.Object3D, kind: number, mat: THREE.Material | null, cap = 64) {
    let c = map.get(id);
    if (c && c.kind !== kind) { this.drop(map, id); c = undefined; }
    if (!mat) return;
    if (!c) {
      if (map.size >= cap) return;
      c = { kind, pairs: [] };
      for (const src of coatParts(meshes)) {
        const twin = new THREE.Mesh(src.geometry, mat);
        twin.matrixAutoUpdate = false;
        twin.matrixWorldAutoUpdate = false;
        twin.castShadow = false;
        twin.receiveShadow = false;
        twin.frustumCulled = src.frustumCulled; // culled with the copied world matrix, like its source
        this.group.add(twin);
        c.pairs.push({ src, twin });
      }
      map.set(id, c);
    }
    for (const { src, twin } of c.pairs) {
      twin.geometry = src.geometry;
      twin.matrixWorld.copy(src.matrixWorld);
      twin.visible = shown(src, root);
    }
  }

  private drop(map: Map<number, Coat>, id: number) {
    const c = map.get(id);
    if (!c) return;
    for (const { twin } of c.pairs) twin.removeFromParent();
    map.delete(id);
  }

  /** a creature view went away */
  remove(id: number) { this.drop(this.painted, id); this.drop(this.shocked, id); this.drop(this.acid, id); this.drop(this.burning, id); }
  clear() { for (const id of [...this.painted.keys(), ...this.shocked.keys(), ...this.acid.keys(), ...this.burning.keys()]) this.remove(id); }
  get count() { return this.painted.size + this.shocked.size + this.acid.size + this.burning.size; }
}

/**
 * Only the biggest pieces carry a coat (torso, head, upper limbs...): the coat reads the same, and a crowd of
 * painted / shocked creatures costs a fixed handful of draw calls each instead of one per finger and tooth.
 */
const COAT_PARTS = 9;
const SV = new THREE.Vector3();
function coatParts(meshes: THREE.Mesh[]): THREE.Mesh[] {
  if (meshes.length <= COAT_PARTS) return meshes;
  const size = (m: THREE.Mesh) => {
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    return (g.boundingSphere?.radius ?? 0) * m.getWorldScale(SV).x;
  };
  return meshes.map((m) => [size(m), m] as const).sort((a, b) => b[0] - a[0]).slice(0, COAT_PARTS).map((x) => x[1]);
}

function shown(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (!p.visible) return false;
    if (p === root) return true;
  }
  return false;
}
