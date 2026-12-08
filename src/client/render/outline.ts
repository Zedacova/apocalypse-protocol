import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Silhouette outline for the last zombies of a round (inverted hull).
 *
 * Each body-part mesh of a marked zombie gets a twin drawn with its back faces only, pushed out along
 * smoothed normals by a width that stays the same number of pixels at any distance. The twin is depth
 * tested like any other mesh, so walls and props still hide it (no x-ray), and it is drawn behind the
 * body, so the model itself is untouched. It ignores fog so a marked zombie stays easy to spot far away.
 *
 * The twins are not children of the zombie: they copy the body part's world matrix every frame, so
 * severed limbs and ragdolls (which clone or take over the rig) never carry an outline with them.
 * A severed part is scaled to ~0 by the gore system; the hull collapses with it instead of leaving a dot.
 */

/** outline width in pixels at 1080p (scales with the screen) */
const WIDTH_PX = 4.2;
const COLOR = new THREE.Color(2.4, 0.22, 0.04);

const hulls = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** The faceted parts have one normal per face, which would crack a hull at every edge: weld and smooth them. */
export function hullGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
  let g = hulls.get(src);
  if (!g) {
    const pos = new THREE.BufferGeometry();
    pos.setAttribute('position', src.getAttribute('position'));
    if (src.index) pos.setIndex(src.index);
    g = mergeVertices(pos, 1e-4);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    // the sphere must cover the pushed-out shell, or the hull of a part near the screen edge gets culled early
    if (g.boundingSphere) g.boundingSphere.radius += 0.25;
    hulls.set(src, g);
  }
  return g;
}

export function outlineMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: COLOR.clone() }, uWidth: { value: 0.0021 } },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        // a part scaled away (severed) takes its hull with it
        float gate = smoothstep(0.02, 0.2, length(modelMatrix[0].xyz));
        // width proportional to depth = constant width on screen
        mv.xyz += n * uWidth * clamp(-mv.z, 0.4, 120.0) * gate;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() { gl_FragColor = vec4(uColor, 1.0); }`,
    side: THREE.BackSide,
    fog: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

interface Marked { pairs: { src: THREE.Mesh; hull: THREE.Mesh }[] }

export class MarkOutlines {
  readonly group = new THREE.Group();
  readonly material = outlineMaterial();
  private marked = new Map<number, Marked>();

  constructor() {
    this.group.name = 'mark-outlines';
  }

  /** Width in pixels follows the vertical field of view and the screen height. */
  setView(fovDeg: number, heightPx: number) {
    const radPerPx = THREE.MathUtils.degToRad(fovDeg) / Math.max(1, heightPx);
    this.material.uniforms.uWidth.value = radPerPx * WIDTH_PX * Math.max(0.75, heightPx / 1080);
  }

  get count() { return this.marked.size; }
  has(id: number) { return this.marked.has(id); }

  /** Call once per frame per zombie, after its world matrices are current. */
  update(id: number, meshes: THREE.Mesh[], root: THREE.Object3D, on: boolean) {
    let m = this.marked.get(id);
    if (!on) { if (m) this.remove(id); return; }
    if (!m) {
      m = { pairs: [] };
      for (const src of meshes) {
        const hull = new THREE.Mesh(hullGeometry(src.geometry), this.material);
        hull.matrixAutoUpdate = false;
        hull.matrixWorldAutoUpdate = false;
        hull.castShadow = false;
        hull.receiveShadow = false;
        hull.renderOrder = -1;
        this.group.add(hull);
        m.pairs.push({ src, hull });
      }
      this.marked.set(id, m);
    }
    for (const { src, hull } of m.pairs) {
      if (hull.geometry !== hulls.get(src.geometry)) hull.geometry = hullGeometry(src.geometry);
      hull.matrixWorld.copy(src.matrixWorld);
      hull.visible = shown(src, root);
    }
  }

  remove(id: number) {
    const m = this.marked.get(id);
    if (!m) return;
    for (const { hull } of m.pairs) hull.removeFromParent();
    this.marked.delete(id);
  }

  clear() { for (const id of [...this.marked.keys()]) this.remove(id); }
}

/** Visible all the way up to the zombie's root (venting zombies hide the root). */
function shown(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (!p.visible) return false;
    if (p === root) return true;
  }
  return false;
}
