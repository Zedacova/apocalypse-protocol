import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Viewmodel } from '../src/client/render/Viewmodel';
import { buildWeapon } from '../src/client/render/weaponModels';
import { WEAPONS } from '../src/shared/weapons';

// minimal stand-in for the client's Materials (only what the viewmodel touches)
const std = () => new THREE.MeshStandardMaterial();
const M = new Proxy({ sprites: { flash: new THREE.Texture() } } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (t[k] = std())),
}) as never;

const IDS = Object.keys(WEAPONS);
const idle = (ads: number) => ({ ads, sprint: false, speed: 0, grounded: true, crouch: false, downed: false, lookDX: 0, lookDY: 0 });

function settle(id: string, ads: number, cam: THREE.PerspectiveCamera) {
  const vm = new Viewmodel(M, cam, 'vega' as never);
  vm.setWeapon(id, 0);
  for (let i = 0; i < 240; i++) vm.update(1 / 60, idle(ads));
  return vm;
}

describe('weapon models', () => {
  it('every weapon has a model with a sight line, muzzle in front and a sane triangle budget', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(14);
    for (const id of IDS) {
      const m = buildWeapon(id, M, 0);
      expect(m.sight, id).toBeTruthy();
      expect(m.sight.zFront, id).toBeLessThan(m.sight.zRear);
      expect(m.muzzle.position.z, id).toBeLessThan(m.sight.zFront + 0.05);
      expect(m.tris, id).toBeGreaterThan(400);
      expect(m.tris, id).toBeLessThan(30000);
      // moving parts keep their rest pivot after cloning from the template cache
      const again = buildWeapon(id, M, 0);
      if (again.mag) expect(again.mag.userData.rest).toBeInstanceOf(THREE.Vector3);
    }
  });
});

describe('sight picture', () => {
  // the eye sits on the sight line, `relief` behind the rear sight; cast rays from it like the ADS camera does
  const opaque = (o: THREE.Object3D) => {
    // hidden parts (a stripper clip that only exists in the loading hand) cannot block the view
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === 'reticle' || !p.visible) return false;
    const m = (o as THREE.Mesh).material as THREE.Material;
    return !m.transparent && (m as THREE.MeshBasicMaterial).opacity !== 0;
  };
  const hits = (m: ReturnType<typeof buildWeapon>, to: THREE.Vector3) => {
    const s = m.sight;
    const eye = new THREE.Vector3(0, s.y, s.zRear + s.relief);
    m.group.updateWorldMatrix(true, true);
    const meshes: THREE.Object3D[] = [];
    m.group.traverse((o) => { if ((o as THREE.Mesh).isMesh && opaque(o)) meshes.push(o); });
    const dir = to.clone().sub(eye);
    const far = dir.length();
    const rc = new THREE.Raycaster(eye, dir.normalize(), 0, far);
    return rc.intersectObjects(meshes, false);
  };
  for (const id of IDS) {
    it(`${id}: the view along the sight line is clear and the front sight sits on it`, () => {
      const m = buildWeapon(id, M, 0);
      const s = m.sight;
      if (s.kind === 'iron' || s.kind === 'aperture') {
        // just above the front sight: nothing in the way (rear notch / aperture open, nothing on top)
        expect(hits(m, new THREE.Vector3(0, s.y + 0.0012, s.zFront)).map((h) => h.object.parent?.name), `${id} clear above post`).toEqual([]);
        // just below it: the front post itself is there
        expect(hits(m, new THREE.Vector3(0, s.y - 0.0015, s.zFront)).length, `${id} post present`).toBeGreaterThan(0);
      } else {
        // optics: the bore of the sight is hollow up to its objective (only lens and reticle on axis)
        expect(hits(m, new THREE.Vector3(0, s.y, s.zFront)).map((h) => `${h.object.parent?.name} ${h.point.toArray().map((v) => v.toFixed(3))}`), `${id} optic bore clear`).toEqual([]);
      }
    });
  }
});

describe('aim down sights', () => {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
  cam.updateMatrixWorld();
  for (const id of IDS) {
    it(`${id}: rear and front sight project onto the screen centre (the shot ray)`, () => {
      const vm = settle(id, 1, cam);
      const m = (vm as unknown as { model: ReturnType<typeof buildWeapon> }).model;
      m.group.updateWorldMatrix(true, true);
      for (const z of [m.sight.zRear, m.sight.zFront]) {
        const p = m.group.localToWorld(new THREE.Vector3(0, m.sight.y, z)).project(cam);
        expect(Math.abs(p.x), `${id} x@${z}`).toBeLessThan(0.006);
        expect(Math.abs(p.y), `${id} y@${z}`).toBeLessThan(0.006);
        expect(p.z, `${id} in front of the near plane`).toBeGreaterThan(-1);
      }
    });
  }
  it('hip fire keeps the sights below and right of the crosshair, not over it', () => {
    for (const id of IDS) {
      const vm = settle(id, 0, cam);
      const m = (vm as unknown as { model: ReturnType<typeof buildWeapon> }).model;
      m.group.updateWorldMatrix(true, true);
      const p = m.group.localToWorld(new THREE.Vector3(0, m.sight.y, m.sight.zRear)).project(cam);
      expect(p.x, id).toBeGreaterThan(0.05);
      expect(p.y, id).toBeLessThan(-0.05);
    }
  });
  it('effect anchors are screen-matched between the viewmodel and the world camera', () => {
    const world = new THREE.PerspectiveCamera(80, 16 / 9, 0.05, 100);
    world.updateMatrixWorld();
    const vm = settle('ranger', 0, cam);
    vm.setFovRatio(Math.tan(THREE.MathUtils.degToRad(world.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    vm.update(1 / 60, idle(0));
    const m = (vm as unknown as { model: ReturnType<typeof buildWeapon> }).model;
    m.group.updateWorldMatrix(true, true);
    const a = m.muzzle.getWorldPosition(new THREE.Vector3()).project(cam);
    const b = vm.muzzleWorld.clone().project(world);
    expect(b.x).toBeCloseTo(a.x, 3);
    expect(b.y).toBeCloseTo(a.y, 3);
  });
});
