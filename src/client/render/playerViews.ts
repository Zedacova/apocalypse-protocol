import * as THREE from 'three';
import { CHARACTERS } from '../../shared/constants';
import { PS_DEAD, PS_DOWNED, type PlayerSnap } from '../../shared/protocol';
import type { Materials } from './materials';
import { HUMAN, buildHumanoid, resetPose, type Rig } from './rig';
import { labelTex } from './textures';
import { buildWeapon } from './weaponModels';

interface PView { rig: Rig; root: THREE.Group; weapon: THREE.Group | null; weaponKey: string; tag: THREE.Sprite; bar: THREE.Sprite; phase: number; lx: number; lz: number; speed: number }

/** Third-person survivor models for teammates. */
export class PlayerViews {
  readonly group = new THREE.Group();
  private views = new Map<number, PView>();
  constructor(private M: Materials) {}

  private create(p: PlayerSnap): PView {
    const ch = CHARACTERS.find((c) => c.id === p.ch) ?? CHARACTERS[0];
    const jacket = this.M.fabric.clone(); jacket.color = new THREE.Color(ch.color);
    const pants = this.M.fabric.clone(); pants.color = new THREE.Color(ch.accent);
    const skin = new THREE.MeshStandardMaterial({ color: 0xc69c7a, roughness: 0.7 });
    const rig = buildHumanoid(HUMAN, { skin, shirt: jacket, pants, shoes: this.M.rubber, eyes: new THREE.MeshBasicMaterial({ color: 0x111111 }), hair: this.M.rubber });
    // vest + backpack
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.28), this.M.polymer);
    vest.position.set(0, 0.38, 0); rig.joints.spine.add(vest);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), pants);
    pack.position.set(0, 0.36, -0.2); rig.joints.spine.add(pack);
    const root = new THREE.Group();
    root.add(rig.root);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex([p.name], '#ffffff', 'rgba(0,0,0,0.5)', 256, 64), depthTest: false, transparent: true }));
    tag.scale.set(0.9, 0.22, 1);
    tag.position.y = 2.15;
    tag.renderOrder = 50;
    root.add(tag);
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3333, depthTest: false }));
    bar.scale.set(0.8, 0.06, 1);
    bar.position.y = 1.95;
    bar.visible = false;
    bar.renderOrder = 51;
    root.add(bar);
    this.group.add(root);
    const v: PView = { rig, root, weapon: null, weaponKey: '', tag, bar, phase: 0, lx: p.x, lz: p.z, speed: 0 };
    this.views.set(p.id, v);
    return v;
  }

  update(players: PlayerSnap[], myId: number, dt: number, spectating: number) {
    const seen = new Set<number>();
    for (const p of players) {
      if (p.id === myId) continue;
      seen.add(p.id);
      const v = this.views.get(p.id) ?? this.create(p);
      v.root.visible = p.st !== PS_DEAD && p.id !== spectating;
      v.root.position.set(p.x, p.y, p.z);
      v.root.rotation.y = p.yaw + Math.PI;
      const sp = Math.hypot(p.x - v.lx, p.z - v.lz) / Math.max(dt, 1e-4);
      v.speed += (Math.min(sp, 9) - v.speed) * Math.min(1, dt * 8);
      v.lx = p.x; v.lz = p.z;
      v.phase += dt * v.speed * 2.2;
      const J = v.rig.joints;
      resetPose(v.rig);
      const a = Math.min(1, v.speed / 4) * 0.7;
      J.thighL.rotation.x = -Math.sin(v.phase) * a; J.thighR.rotation.x = Math.sin(v.phase) * a;
      J.kneeL.rotation.x = Math.max(0, Math.sin(v.phase - 1)) * a * 1.4; J.kneeR.rotation.x = Math.max(0, -Math.sin(v.phase - 1)) * a * 1.4;
      // aiming pose
      J.shoulderR.rotation.x = -1.35 - p.pitch * 0.8; J.elbowR.rotation.x = -0.3;
      J.shoulderL.rotation.x = -1.2 - p.pitch * 0.8; J.shoulderL.rotation.z = -0.5; J.elbowL.rotation.x = -0.6;
      J.neck.rotation.x = -p.pitch * 0.6;
      if (p.crouch) { J.hips.position.y -= 0.35; J.thighL.rotation.x -= 1; J.thighR.rotation.x -= 1; J.kneeL.rotation.x += 1.6; J.kneeR.rotation.x += 1.6; }
      if (p.st === PS_DOWNED) {
        J.hips.position.y = 0.25; J.spine.rotation.x = -1.2; J.neck.rotation.x = 0.9;
        J.thighL.rotation.x = -0.2; J.thighR.rotation.x = 0.1;
        J.shoulderR.rotation.x = -2.5;
        v.bar.visible = true;
        v.bar.scale.x = 0.8 * Math.max(0.02, p.rv > 0 ? p.rv : p.bleed / 30);
        (v.bar.material as THREE.SpriteMaterial).color.set(p.rv > 0 ? 0x44ff66 : 0xff3333);
      } else v.bar.visible = false;
      // held weapon
      const w = p.w[p.slot];
      const key = w ? w.id + ':' + w.tier : '';
      if (key !== v.weaponKey) {
        v.weaponKey = key;
        if (v.weapon) v.weapon.removeFromParent();
        v.weapon = null;
        if (w) {
          const m = buildWeapon(w.id, this.M, w.tier).group;
          m.rotation.set(Math.PI / 2, Math.PI, 0);
          m.position.set(0, -0.32, 0.05);
          J.elbowR.add(m);
          v.weapon = m;
        }
      }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.root.removeFromParent(); this.views.delete(id); }
  }
}
