import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_PREFS, sanitizePrefs } from '../src/client/prefs';
import { QUALITY_LABELS, QUALITY_ULTRA, fogForDistance, gfxProfile } from '../src/client/render/gfx';
import { StaticChunks, DistanceCull } from '../src/client/render/chunking';
import { bakeStatic } from '../src/client/render/bake';
import { CheapMaterials } from '../src/client/render/cheapMaterials';
import { benchModes } from '../src/client/game/benchmark';

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const sceneTris = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) n += tris(m.geometry); });
  return n;
};

describe('modo gráfico Ultra Desempenho: preferência', () => {
  it('é salvo e lido de volta (nível -1), sem mexer nos outros níveis', () => {
    expect(sanitizePrefs({ quality: QUALITY_ULTRA }).quality).toBe(-1);
    for (const q of [0, 1, 2]) expect(sanitizePrefs({ quality: q }).quality).toBe(q);
    const saved = JSON.parse(JSON.stringify(sanitizePrefs({ ...DEFAULT_PREFS, quality: -1 })));
    expect(sanitizePrefs(saved).quality).toBe(-1);
  });
  it('valores inválidos continuam caindo no padrão ou no limite', () => {
    expect(sanitizePrefs({ quality: -5 }).quality).toBe(-1);
    expect(sanitizePrefs({ quality: 9 }).quality).toBe(2);
    expect(sanitizePrefs({ quality: Number.NaN }).quality).toBe(DEFAULT_PREFS.quality);
  });
  it('tem a descrição pedida para a interface', () => {
    expect(QUALITY_LABELS[QUALITY_ULTRA].name).toBe('Ultra Desempenho');
    expect(QUALITY_LABELS[QUALITY_ULTRA].desc).toBe('Prioriza a máxima performance. Reduz sombras, efeitos visuais, distância de renderização e qualidade gráfica para melhorar significativamente o FPS em computadores fracos.');
  });
});

describe('perfis gráficos', () => {
  it('os níveis antigos mantêm o que tinham', () => {
    const lo = gfxProfile(0), mid = gfxProfile(1), hi = gfxProfile(2);
    expect([lo.lights, mid.lights, hi.lights]).toEqual([4, 7, 10]);
    expect([lo.shadows, mid.shadows, hi.shadows]).toEqual([false, false, true]);
    expect([lo.bloom, mid.bloom, hi.bloom]).toEqual([false, true, true]);
    expect([lo.cones, mid.cones, hi.cones]).toEqual([false, true, true]);
    expect([lo.msaa, mid.msaa, hi.msaa]).toEqual([0, 0, 4]);
    expect([lo.dust, mid.dust, hi.dust]).toEqual([250, 700, 700]);
    for (const p of [lo, mid, hi]) {
      expect(p.post).toBe(true);
      expect(p.cheapMaterials).toBe(false);
      expect(p.particleKeep).toBe(1);
      expect(p.viewDist).toBe(0);
    }
  });
  it('Ultra corta o que pesa e mantém o essencial', () => {
    const u = gfxProfile(QUALITY_ULTRA), lo = gfxProfile(0);
    expect(u.shadows).toBe(false);
    expect(u.post).toBe(false);
    expect(u.bloom).toBe(false);
    expect(u.cheapMaterials).toBe(true);
    expect(u.dynamicRes).toBe(true);
    expect(u.renderScale).toBeLessThan(lo.renderScale);
    expect(u.minScale).toBeLessThanOrEqual(u.renderScale);
    expect(u.maxScale).toBeGreaterThanOrEqual(u.renderScale);
    expect(u.lights).toBeLessThan(lo.lights);
    expect(u.lights).toBeGreaterThan(0);
    expect(u.particleKeep).toBeGreaterThan(0);
    expect(u.particleKeep).toBeLessThan(1);
    // the creatures near the player are always animated at full rate, and nothing is drawn past the far plane
    // that the fog has not already hidden
    expect(u.animNear).toBeGreaterThanOrEqual(12);
    expect(Math.exp(-((fogForDistance(u.viewDist) * u.far) ** 2))).toBeLessThan(0.01);
    expect(u.propDist).toBeLessThanOrEqual(u.far);
    expect(u.litterDist).toBeLessThanOrEqual(u.decorDist);
    expect(u.decorDist).toBeLessThanOrEqual(u.propDist);
  });
  it('o benchmark compara o nível salvo com o Ultra por padrão', () => {
    expect(benchModes(null, 2)).toEqual([2, -1]);
    expect(benchModes(null, -1)).toEqual([1, -1]);
    expect(benchModes('2,1,0,-1', 1)).toEqual([2, 1, 0, -1]);
    expect(benchModes('7,x', 0)).toEqual([0, -1]);
  });
});

describe('cenário estático em blocos', () => {
  const bigFloor = () => {
    const root = new THREE.Group();
    const g = new THREE.PlaneGeometry(256, 256, 32, 32).rotateX(-Math.PI / 2).translate(128, 0, 128);
    const mat = new THREE.MeshStandardMaterial();
    root.add(new THREE.Mesh(g, mat));
    const small = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    small.position.set(10, 0.5, 10);
    root.add(small);
    return root;
  };
  it('divide as malhas grandes sem perder nem duplicar triângulos', () => {
    const root = bigFloor();
    const before = sceneTris(root);
    const c = new StaticChunks([root], 64);
    expect(c.split).toBe(1);
    expect(sceneTris(root)).toBe(before);
    expect(root.children.length).toBe(1 + 16); // the small box, the floor in 4×4 pieces
    for (const o of root.children) {
      const m = o as THREE.Mesh;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!;
      if (m.geometry.type === 'BoxGeometry') continue;
      expect(b.max.x - b.min.x).toBeLessThanOrEqual(64 + 256 / 32 + 1e-6);
    }
  });
  it('esconde só o que está além do raio', () => {
    const root = bigFloor();
    const c = new StaticChunks([root], 64);
    c.update(10, 10, 30);
    const shown = root.children.filter((o) => o.visible).length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(root.children.length);
    c.update(128, 128, 1000);
    expect(root.children.every((o) => o.visible)).toBe(true);
  });
  it('objetos separados (máquinas) são escondidos pela distância sem perder a própria visibilidade', () => {
    const g = new THREE.Group();
    const near = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); near.position.set(2, 0, 0);
    const far = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); far.position.set(200, 0, 0);
    far.visible = false; // its own logic hid it (an open door)
    g.add(near, far);
    g.updateMatrixWorld(true);
    const cull = new DistanceCull([g]);
    cull.update(0, 0, 50);
    expect(near.parent!.visible).toBe(true);
    expect(far.parent!.visible).toBe(false);
    cull.update(200, 0, 50);
    expect(far.parent!.visible).toBe(true);
    expect(far.visible).toBe(false);
  });
});

describe('modelos estáticos fundidos', () => {
  it('uma malha por material, mesma geometria e mesma posição', () => {
    const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), i % 3 ? a : b);
      m.position.set(i * 0.3, 0, 0);
      m.rotation.z = i * 0.1;
      root.add(m);
    }
    root.updateMatrixWorld(true);
    const box0 = new THREE.Box3().setFromObject(root);
    const out = bakeStatic(root);
    expect(out).not.toBe(root);
    expect(out.children.length).toBe(2);
    expect(sceneTris(out)).toBe(sceneTris(root));
    out.updateMatrixWorld(true);
    const box1 = new THREE.Box3().setFromObject(out);
    expect(box1.min.distanceTo(box0.min)).toBeLessThan(1e-4);
    expect(box1.max.distanceTo(box0.max)).toBeLessThan(1e-4);
  });
  it('não funde o que mudaria a aparência (peças espelhadas, linhas)', () => {
    const root = new THREE.Group();
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    m2.scale.x = -1;
    root.add(m1, m2);
    expect(bakeStatic(root)).toBe(root);
    const r2 = new THREE.Group();
    r2.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), new THREE.Line(new THREE.BufferGeometry()));
    expect(bakeStatic(r2)).toBe(r2);
  });
});

describe('materiais simplificados (Ultra)', () => {
  it('troca PBR por Lambert e devolve os originais ao sair, sem mexer na arma em primeira pessoa', () => {
    const scene = new THREE.Scene();
    const pbr = new THREE.MeshStandardMaterial({ color: 0x884422, metalness: 0 });
    const custom = new THREE.MeshStandardMaterial();
    custom.onBeforeCompile = () => {};
    const world = new THREE.Mesh(new THREE.BoxGeometry(), pbr);
    const special = new THREE.Mesh(new THREE.BoxGeometry(), custom);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    gun.layers.set(1); // VM_LAYER
    scene.add(world, special, gun);
    const cm = new CheapMaterials(scene);
    cm.setActive(true);
    expect((world.material as THREE.Material).type).toBe('MeshLambertMaterial');
    expect(special.material).toBe(custom);
    expect((gun.material as THREE.Material).type).toBe('MeshStandardMaterial');
    expect(((world.material as unknown as THREE.MeshLambertMaterial).color.getHex())).toBe(0x884422);
    // the original's colour changes (a flash): the twin follows
    pbr.color.setHex(0xff0000);
    cm.update(0.016);
    expect(((world.material as unknown as THREE.MeshLambertMaterial).color.getHex())).toBe(0xff0000);
    cm.setActive(false);
    expect(world.material).toBe(pbr);
  });
  it('um objeto fora da cena na hora da troca recupera o material quando volta', () => {
    const scene = new THREE.Scene();
    const pbr = new THREE.MeshStandardMaterial();
    const pooled = new THREE.Mesh(new THREE.BoxGeometry(), pbr);
    scene.add(pooled);
    const cm = new CheapMaterials(scene);
    cm.setActive(true);
    scene.remove(pooled);
    cm.setActive(false);
    expect((pooled.material as THREE.Material).type).toBe('MeshLambertMaterial');
    scene.add(pooled);
    cm.update(1.1);
    expect(pooled.material).toBe(pbr);
  });
  it('materiais que deixaram de ser usados são liberados (sem crescer numa partida longa)', () => {
    const scene = new THREE.Scene();
    const cm = new CheapMaterials(scene);
    cm.setActive(true);
    for (let i = 0; i < 50; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
      scene.add(m);
      cm.update(0.5);
      scene.remove(m);
    }
    for (let i = 0; i < 40; i++) cm.update(0.5);
    expect(cm.count).toBe(0);
  });
});
