import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from '../../shared/constants';
import { facetMaterial } from './lowpoly';
import { buildSurvivor } from './survivorModel';

let cache: Partial<Record<CharacterId, string>> | null = null;

/**
 * Bust portraits of every survivor, rendered once from their actual low-poly models (for the character picker).
 * Returns an empty map when WebGL is unavailable, so the picker falls back to colour swatches.
 */
export function survivorPortraits(): Partial<Record<CharacterId, string>> {
  if (cache) return cache;
  cache = {};
  let r: THREE.WebGLRenderer | null = null;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(2);
    r.setSize(96, 96, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xb8c8d8, 0x202224, 1.1));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
    key.position.set(1.2, 2.5, 2.4);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 10);
    cam.position.set(0.42, 1.62, 1.45);
    cam.lookAt(0, 1.5, 0);
    const mat = facetMaterial();
    for (const c of CHARACTERS) {
      const rig = buildSurvivor(c.id, mat);
      rig.root.rotation.y = 0.18;
      scene.add(rig.root);
      r.render(scene, cam);
      cache[c.id] = r.domElement.toDataURL('image/png');
      scene.remove(rig.root);
      rig.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    }
    mat.dispose();
  } catch {
    cache = {};
  } finally {
    r?.dispose();
    r?.forceContextLoss();
  }
  return cache;
}
