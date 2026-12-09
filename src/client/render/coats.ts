import * as THREE from 'three';
import { EF_PAINT, EF_PAINT_SHIFT, EF_SHOCK, PAINT_COLORS } from '../../shared/protocol';

/**
 * What the scrap line leaves on a creature, drawn as a thin shell over its body parts (the same twin-mesh
 * technique as the round's last-zombie outline: the twins copy the part's world matrix, so severed limbs and
 * ragdolls never carry it away):
 *
 *   paint  — splotches of the capsule's colour, blotchy and wet, fixed to the body (object-space noise), with
 *            runs dripping down;
 *   shock  — a flickering blue sheen crawling over the skin while the stun gun's charge slows it down.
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

  constructor() { this.group.name = 'creature-coats'; }

  tick(time: number) { this.shock.uniforms.uTime.value = time; }

  /** Call once per frame per creature, after its world matrices are current. */
  update(id: number, meshes: THREE.Mesh[], root: THREE.Object3D, flags: number) {
    const paint = (flags & EF_PAINT) !== 0 ? (flags >> EF_PAINT_SHIFT) & 3 : -1;
    this.sync(this.painted, id, meshes, root, paint, paint >= 0 ? this.paint[paint] : null);
    const shock = (flags & EF_SHOCK) !== 0 ? 0 : -1;
    this.sync(this.shocked, id, meshes, root, shock, shock >= 0 ? this.shock : null);
  }

  private sync(map: Map<number, Coat>, id: number, meshes: THREE.Mesh[], root: THREE.Object3D, kind: number, mat: THREE.Material | null) {
    let c = map.get(id);
    if (c && c.kind !== kind) { this.drop(map, id); c = undefined; }
    if (!mat) return;
    if (!c) {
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
  remove(id: number) { this.drop(this.painted, id); this.drop(this.shocked, id); }
  clear() { for (const id of [...this.painted.keys(), ...this.shocked.keys()]) this.remove(id); }
  get count() { return this.painted.size + this.shocked.size; }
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
