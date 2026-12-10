import * as THREE from 'three';
import { CELL } from '../../shared/constants';
import type { MapData } from '../../shared/mapgen';
import { PERKS, PERK_IDS } from '../../shared/perks';
import { BOX_MOVING, BOX_OFFER, BOX_ROLLING, PAP_READY, PAP_WORKING, type Snapshot } from '../../shared/protocol';
import { TIER_COLOR, WEAPONS, WEAPON_IDS } from '../../shared/weapons';
import type { World } from '../../shared/world';
import type { Effects } from './effects';
import type { DynLight } from './LightPool';
import { YARD_WALL } from './MapBuilder';
import type { Materials } from './materials';
import { rbox } from './rig';
import { chalkTex, labelTex, perkSignTex } from './textures';
import { buildWorldWeapon } from './weaponModels';
import { bakeStatic } from './bake';

interface DoorView { group: THREE.Group; panel: THREE.Group; open: boolean; t: number; style: number; height: number }

/**
 * Interactive world machines: doors, secret walls, wall buys, perk machines, the mystery box,
 * the weapon reforge altar and the relic shrine.
 */
export class Machines {
  readonly group = new THREE.Group();
  readonly lights: DynLight[] = [];
  private doors: DoorView[] = [];
  private secrets: { mesh: THREE.Group; broken: boolean; light: DynLight }[] = [];
  private boxes: { group: THREE.Group; box: THREE.Group; lid: THREE.Object3D; beam: THREE.Mesh; marker: THREE.Mesh; light: DynLight }[] = [];
  private boxDisplay = new THREE.Group();
  private boxDisplayId = '';
  private boxCycleT = 0;
  private weaponCache = new Map<string, THREE.Object3D>();
  private pap!: { group: THREE.Group; rings: THREE.Object3D[]; core: THREE.Mesh; display: THREE.Group; displayKey: string; light: DynLight };
  private relic: { group: THREE.Group; gem: THREE.Mesh; light: DynLight } | null = null;
  private time = 0;
  private lastBoxState = -1;
  private boxMoveT = 0;

  constructor(private map: MapData, private M: Materials, private world: World, private fx: Effects) {
    this.buildDoors();
    this.buildSecrets();
    this.buildWallbuys();
    this.buildPerks();
    this.buildBoxes();
    this.buildPap();
    this.buildRelic();
    this.group.add(this.boxDisplay);
  }

  private weaponModel(id: string, tier = 0): THREE.Object3D {
    const key = id + ':' + tier;
    let g = this.weaponCache.get(key);
    if (!g) {
      // on display the weapon never moves its parts: one mesh per material
      g = bakeStatic(buildWorldWeapon(id, this.M, tier).group);
      this.weaponCache.set(key, g);
    }
    return g.clone();
  }

  // ------------------------------------------------------------ doors
  private buildDoors() {
    for (const d of this.map.doors) {
      const g = new THREE.Group();
      g.position.set(d.x, 0, d.z);
      // door plane spans perpendicular to the walking axis
      if (d.axis === 'z') g.rotation.y = 0; else g.rotation.y = Math.PI / 2;
      const c0 = d.cells[0];
      const h = Math.min(4, this.map.ceilH[c0] || 4);
      const kindOf = this.map.school?.doorKind[d.id];
      const style = kindOf === 'glass' ? 3 : kindOf === 'wood' ? 4 : kindOf === 'gate' ? 5 : d.id % 3;
      const panel = new THREE.Group();
      g.add(panel);
      const w = d.width;
      if (style >= 3) this.schoolDoor(panel, style, w, h);
      else if (style === 2) {
        // wooden barricade + debris
        for (let k = 0; k < 7; k++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(w * (0.9 + Math.random() * 0.15), 0.22, 0.08), this.M.wood);
          b.position.set((Math.random() - 0.5) * 0.3, 0.3 + k * 0.5, (k % 2) * 0.1 - 0.05);
          b.rotation.z = (Math.random() - 0.5) * 0.35;
          b.castShadow = true;
          panel.add(b);
        }
        const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.M.black);
        back.position.set(0, h / 2, -0.25);
        panel.add(back);
        const back2 = back.clone(); back2.rotation.y = Math.PI; back2.position.z = 0.25; panel.add(back2);
      } else {
        // industrial shutter
        const slats = Math.ceil(h / 0.25);
        for (let k = 0; k < slats; k++) {
          const s = new THREE.Mesh(rbox(w, 0.24, 0.12, 0.02), style === 0 ? this.M.metal : this.M.rust);
          s.position.set(0, 0.12 + k * 0.25, 0);
          s.castShadow = true;
          panel.add(s);
        }
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 0.14), this.M.hazard);
        stripe.position.set(0, 0.15, 0);
        panel.add(stripe);
      }
      // price sign on both faces
      const tex = labelTex([`${d.cost}`, 'ABRIR'], '#e8d8b0', 'rgba(10,10,10,0.85)', 256, 128);
      const signMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      for (const s of [1, -1]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), signMat);
        sign.userData.sign = true;
        sign.position.set(0, 1.7, s * (style >= 3 ? 0.12 : 0.2));
        if (s < 0) sign.rotation.y = Math.PI;
        panel.add(sign);
      }
      this.group.add(g);
      this.doors.push({ group: g, panel, open: false, t: 0, style, height: h });
    }
  }

  /**
   * The Escola's doors: glass double doors chained shut (entrances), a classroom's wooden door with its narrow window,
   * a chain-link gate in a fence. The leaves are hinged (userData.hinge: direction of the swing) or the gate slides.
   */
  private schoolDoor(panel: THREE.Group, style: number, w: number, h: number) {
    const M = this.M, S = M.school;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = m !== M.glass && m !== S.chain;
      parent.add(mesh);
      return mesh;
    };
    const leafH = Math.min(h, style === 5 ? 2.6 : 2.5);
    if (style === 5) {
      // a gate of chain link in a tubular frame, a padlocked chain round the post
      add(panel, new THREE.PlaneGeometry(w - 0.1, leafH - 0.1), S.chain, 0, leafH / 2 + 0.05);
      for (const y of [0.06, leafH / 2, leafH]) add(panel, new THREE.BoxGeometry(w, 0.06, 0.06), M.darkMetal, 0, y);
      for (const x of [-w / 2, w / 2]) add(panel, new THREE.BoxGeometry(0.06, leafH, 0.06), M.darkMetal, x, leafH / 2);
      add(panel, new THREE.TorusGeometry(0.12, 0.02, 6, 12), M.rust, -w / 2 + 0.1, 1.1, 0.05);
      add(panel, new THREE.BoxGeometry(0.09, 0.12, 0.04), M.hazard, -w / 2 + 0.1, 0.95, 0.07);
      return;
    }
    // two leaves for a wide doorway, one otherwise; hinged at the jambs
    const leaves = w > 2.2 ? [-1, 1] : [-1];
    const lw = w / leaves.length;
    for (const side of leaves) {
      const hinge = new THREE.Group();
      hinge.position.set(side * w / 2, 0, 0);
      hinge.userData.hinge = side < 0 ? -1 : 1;
      panel.add(hinge);
      const cx = -side * lw / 2; // centre of the leaf from its hinge
      if (style === 3) {
        // aluminium-framed glass, push bar
        add(hinge, new THREE.BoxGeometry(lw - 0.16, leafH - 0.24, 0.02), M.glass, cx, leafH / 2);
        for (const y of [0.06, leafH - 0.06]) add(hinge, new THREE.BoxGeometry(lw, 0.12, 0.06), M.metal, cx, y);
        for (const x of [cx - lw / 2 + 0.04, cx + lw / 2 - 0.04]) add(hinge, new THREE.BoxGeometry(0.08, leafH, 0.06), M.metal, x, leafH / 2);
        add(hinge, new THREE.BoxGeometry(lw * 0.7, 0.05, 0.05), M.darkMetal, cx, 1.0, 0.07);
        add(hinge, new THREE.BoxGeometry(lw * 0.7, 0.05, 0.05), M.darkMetal, cx, 1.0, -0.07);
      } else {
        // painted wood, a narrow wired-glass window, the handle
        add(hinge, new THREE.BoxGeometry(lw - 0.04, leafH - 0.02, 0.05), S.paint, cx, leafH / 2);
        add(hinge, new THREE.BoxGeometry(0.22, 0.7, 0.055), S.glassDark, cx + side * 0.15, 1.6);
        for (const z of [0.04, -0.04]) add(hinge, new THREE.BoxGeometry(0.04, 0.16, 0.04), M.metal, cx - side * (lw / 2 - 0.12), 1.0, z);
      }
    }
    if (style === 3) {
      // the chain looped through the push bars and the padlock: this way is shut until someone pays
      const chain = add(panel, new THREE.TorusGeometry(0.2, 0.015, 5, 14), M.rust, 0, 1.0, 0.1);
      chain.rotation.x = 0.3;
      chain.userData.sign = true;
      add(panel, new THREE.BoxGeometry(0.08, 0.1, 0.04), M.hazard, 0.02, 0.8, 0.12).userData.sign = true;
      if (h > leafH + 0.1) add(panel, new THREE.BoxGeometry(w, h - leafH, 0.02), M.glass, 0, leafH + (h - leafH) / 2);
    } else if (h > leafH + 0.1) add(panel, new THREE.BoxGeometry(w, h - leafH, 0.08), M.world.get('wall_school'), 0, leafH + (h - leafH) / 2);
  }

  // ------------------------------------------------------------ secret walls
  private buildSecrets() {
    for (const s of this.map.secrets) {
      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);
      const ch = this.map.ceilH[s.cell] || 4;
      const top = Math.max(ch, this.map.ceilH[this.map.rooms[s.room].y * this.map.w + this.map.rooms[s.room].x] || YARD_WALL);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(CELL, top, CELL), this.M.world.get('wall_concrete')!.clone());
      (wall.material as THREE.MeshStandardMaterial).vertexColors = false;
      wall.position.y = top / 2;
      g.add(wall);
      for (const side of [-1, 1]) {
        const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), this.M.crack);
        if (s.axis === 'x') { crack.position.set(side * (CELL / 2 + 0.01), 1.3, 0); crack.rotation.y = side * Math.PI / 2; }
        else { crack.position.set(0, 1.3, side * (CELL / 2 + 0.01)); if (side < 0) crack.rotation.y = Math.PI; }
        g.add(crack);
      }
      this.group.add(g);
      const light: DynLight = { x: s.x, y: 1.3, z: s.z, color: new THREE.Color(0xff3020), intensity: 1.2, range: 3 };
      this.lights.push(light);
      this.secrets.push({ mesh: g, broken: false, light });
    }
  }

  // ------------------------------------------------------------ wall buys
  private buildWallbuys() {
    for (const w of this.map.wallbuys) {
      const def = WEAPONS[w.weapon];
      const g = new THREE.Group();
      g.position.set(w.x + w.nx * 0.01, w.y, w.z + w.nz * 0.01);
      g.rotation.y = Math.atan2(w.nx, w.nz);
      const chalk = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: chalkTex(def.name, def.wallCost ?? 0, def.category, def.wallRound ?? 0), transparent: true, depthWrite: false }));
      g.add(chalk);
      const model = this.weaponModel(w.weapon);
      model.rotation.y = Math.PI / 2;
      model.position.set(0.1, 0.02, 0.06);
      model.scale.setScalar(def.category === 'pistol' ? 1.7 : 1.15);
      g.add(model);
      this.group.add(g);
    }
  }

  // ------------------------------------------------------------ perk machines
  private buildPerks() {
    for (const p of this.map.perks) {
      const def = PERKS[p.perk];
      const g = new THREE.Group();
      g.position.set(p.x, this.world.floorAt(p.useX, p.useZ), p.z);
      g.rotation.y = p.rot;
      const col = new THREE.Color(def.color);
      const bodyMat = this.M.metal.clone();
      bodyMat.color = col.clone().multiplyScalar(0.55);
      const body = new THREE.Mesh(rbox(0.95, 2.25, 0.75, 0.05), bodyMat);
      body.position.y = 1.125;
      body.castShadow = true;
      g.add(body);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.24), new THREE.MeshBasicMaterial({ map: perkSignTex(def.name, def.css, PERK_IDS.indexOf(p.perk)), toneMapped: false }));
      sign.position.set(0, 1.42, 0.381);
      (sign.material as THREE.MeshBasicMaterial).color.setScalar(1.6);
      g.add(sign);
      const trim = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(3), toneMapped: false });
      for (const x of [-0.46, 0.46]) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.04), trim);
        t.position.set(x, 1.1, 0.36);
        g.add(t);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.6), trim);
      top.position.set(0, 2.3, 0);
      g.add(top);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.05), this.M.black);
      slot.position.set(0, 0.55, 0.38);
      g.add(slot);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 0.85), this.M.darkMetal);
      base.position.y = 0.06;
      g.add(base);
      this.group.add(g);
      const fwdX = Math.sin(p.rot), fwdZ = Math.cos(p.rot);
      this.lights.push({ x: p.x + fwdX * 0.9, y: 1.8, z: p.z + fwdZ * 0.9, color: col, intensity: 6, range: 6 });
    }
  }

  // ------------------------------------------------------------ mystery box
  private buildBoxes() {
    for (const s of this.map.boxSpots) {
      const g = new THREE.Group();
      g.position.set(s.x, this.world.floorAt(s.useX, s.useZ), s.z);
      g.rotation.y = s.rot + Math.PI / 2;
      const box = new THREE.Group();
      g.add(box);
      const crate = new THREE.Mesh(rbox(1.5, 0.75, 0.75, 0.03), this.M.wood);
      crate.position.y = 0.375;
      crate.castShadow = true;
      box.add(crate);
      const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.4, 2.2), toneMapped: false });
      for (const side of [-1, 1]) {
        const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), new THREE.MeshBasicMaterial({ map: labelTex(['?'], '#7fe8ff', 'rgba(0,0,0,0)', 128, 128), transparent: true, toneMapped: false }));
        rune.position.set(0, 0.4, side * 0.38);
        if (side < 0) rune.rotation.y = Math.PI;
        box.add(rune);
      }
      for (const x of [-0.72, 0.72]) for (const z of [-0.35, 0.35]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), this.M.darkMetal);
        corner.position.set(x, 0.39, z);
        box.add(corner);
      }
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.75, -0.375);
      const lid = new THREE.Mesh(rbox(1.52, 0.1, 0.77, 0.03), this.M.wood);
      lid.position.set(0, 0.05, 0.375);
      lidPivot.add(lid);
      const glowLine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.65), runeMat);
      glowLine.position.set(0, 0.74, 0);
      box.add(glowLine, lidPivot);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.5, 0.8), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 7;
      g.add(beam);
      const marker = new THREE.Mesh(new THREE.CircleGeometry(0.6, 6), new THREE.MeshBasicMaterial({ map: labelTex(['?'], 'rgba(220,220,210,0.5)', 'rgba(0,0,0,0)', 128, 128), transparent: true, depthWrite: false }));
      marker.rotation.x = -Math.PI / 2;
      marker.position.y = 0.02;
      g.add(marker);
      this.group.add(g);
      const light: DynLight = { x: s.x, y: 1.4, z: s.z, color: new THREE.Color(0x4ac8ff), intensity: 0, range: 7 };
      this.lights.push(light);
      this.boxes.push({ group: g, box, lid: lidPivot, beam, marker, light });
    }
  }

  // ------------------------------------------------------------ reforge altar (pack-a-punch)
  private buildPap() {
    const s = this.map.pap;
    const g = new THREE.Group();
    g.position.set(s.x, this.world.floorAt(s.useX, s.useZ), s.z);
    g.rotation.y = s.rot;
    const base = new THREE.Mesh(rbox(1.6, 0.9, 1.1, 0.05), this.M.darkMetal);
    base.position.y = 0.45;
    base.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 1.12), this.M.hazard);
    stripe.position.y = 0.1;
    const anvil = new THREE.Mesh(rbox(1.2, 0.25, 0.7, 0.04), this.M.gunMetal);
    anvil.position.y = 1.0;
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.4, 2.8), toneMapped: false });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), coreMat);
    core.position.y = 1.75;
    g.add(base, stripe, anvil, core);
    const rings: THREE.Object3D[] = [];
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.42 + k * 0.12, 0.025, 8, 32), new THREE.MeshStandardMaterial({ color: 0x553366, emissive: 0x8a2be2, emissiveIntensity: 1.5, metalness: 0.8, roughness: 0.3 }));
      r.position.y = 1.75;
      g.add(r);
      rings.push(r);
    }
    for (const x of [-0.65, 0.65]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.4, 10), this.M.rust);
      coil.position.set(x, 1.6, -0.3);
      g.add(coil);
      for (let k = 0; k < 6; k++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12), new THREE.MeshStandardMaterial({ color: 0xb06030, metalness: 0.9, roughness: 0.3 }));
        t.rotation.x = Math.PI / 2;
        t.position.set(x, 1.1 + k * 0.18, -0.3);
        g.add(t);
      }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), coreMat);
      ball.position.set(x, 2.35, -0.3);
      g.add(ball);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: labelTex(['ALTAR DE REFORJA'], '#d9a6ff', 'rgba(10,0,15,0.9)', 512, 128), toneMapped: false }));
    sign.position.set(0, 0.6, 0.56);
    g.add(sign);
    const display = new THREE.Group();
    display.position.y = 1.25;
    g.add(display);
    this.group.add(g);
    const fx = Math.sin(s.rot), fz = Math.cos(s.rot);
    const light: DynLight = { x: s.x + fx * 0.8, y: 2, z: s.z + fz * 0.8, color: new THREE.Color(0xa040ff), intensity: 8, range: 8 };
    this.lights.push(light);
    this.pap = { group: g, rings, core, display, displayKey: '', light };
  }

  private buildRelic() {
    const r = this.map.relic;
    if (!r) return;
    const g = new THREE.Group();
    g.position.set(r.x, this.world.floorAt(r.x, r.z), r.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.0, 8), this.M.concreteProp);
    ped.position.y = 0.5;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.3), toneMapped: false }));
    gem.position.y = 1.4;
    g.add(ped, gem);
    for (let k = 0; k < 5; k++) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2 + k * 0.03, 6), this.M.paper);
      const a = (k / 5) * Math.PI * 2;
      candle.position.set(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8);
      g.add(candle);
    }
    this.group.add(g);
    const light: DynLight = { x: r.x, y: 1.5, z: r.z, color: new THREE.Color(0xff4030), intensity: 5, range: 6 };
    this.lights.push(light);
    this.relic = { group: g, gem, light };
  }

  // ------------------------------------------------------------ per frame
  update(dt: number, s: Snapshot | null, myId: number) {
    this.time += dt;
    const t = this.time;
    // doors
    const open = new Set(s?.doors ?? []);
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      if (!d.open && open.has(i)) {
        d.open = true;
        const dd = this.map.doors[i];
        for (let k = 0; k < 12; k++) this.fx.alpha.spawn({ x: dd.x + (Math.random() - 0.5) * dd.width, y: Math.random() * 2, z: dd.z + (Math.random() - 0.5) * 0.5, vy: 0.5, vx: (Math.random() - 0.5), max: 2, size: 0.6, grow: 1, r: 0.4, g: 0.38, b: 0.35, a: 0.5, drag: 1 });
      }
      if (d.open && d.t < 1) {
        d.t = Math.min(1, d.t + dt * 0.8);
        if (d.style === 3 || d.style === 4) {
          // the leaves swing open on their hinges (and stay open: the doorway is the way through now)
          const e = 1 - (1 - d.t) * (1 - d.t);
          for (const leaf of d.panel.children) if (leaf.userData.hinge) leaf.rotation.y = leaf.userData.hinge * e * 1.45;
          for (const c of d.panel.children) if (c.userData.sign) c.visible = d.t < 0.2;
          if (d.t >= 1) continue;
        } else if (d.style === 5) { d.panel.position.x = d.t * (this.map.doors[i].width + 0.2); if (d.t >= 1) continue; }
        else if (d.style === 2) { d.panel.rotation.x = d.t * 1.4; d.panel.position.y = -d.t * 2; }
        else d.panel.position.y = d.t * d.height;
        if (d.t >= 1) d.group.visible = false;
      }
    }
    // secret walls
    const broken = new Set(s?.secrets ?? []);
    this.secrets.forEach((sw, i) => {
      sw.light.intensity = sw.broken ? 0 : 1 + Math.sin(t * 3 + i) * 0.5;
      if (!sw.broken && broken.has(i)) {
        sw.broken = true;
        sw.mesh.visible = false;
        const sp = this.map.secrets[i];
        const col = new THREE.Color(0.45, 0.47, 0.5);
        for (let k = 0; k < 30; k++) this.fx.debris.spawn(sp.x + (Math.random() - 0.5) * 2, Math.random() * 3, sp.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.1 + Math.random() * 0.2, col, 10);
        for (let k = 0; k < 20; k++) this.fx.alpha.spawn({ x: sp.x, y: 1 + Math.random() * 2, z: sp.z, vx: (Math.random() - 0.5) * 3, vy: Math.random(), vz: (Math.random() - 0.5) * 3, max: 2.5, size: 0.8, grow: 1.2, r: 0.5, g: 0.48, b: 0.45, a: 0.6, drag: 1.5 });
      }
    });
    // box
    if (s) {
      const b = s.box;
      this.boxes.forEach((bx, i) => {
        const active = i === b.spot && b.state !== BOX_MOVING;
        bx.box.visible = active || (i === b.spot && b.state === BOX_MOVING && this.boxMoveT < 3);
        bx.beam.visible = active;
        bx.marker.visible = !active;
        bx.light.intensity = active ? 3 + Math.sin(t * 2) * 0.6 + (b.state === BOX_ROLLING ? 6 : 0) : 0;
        const opening = active && (b.state === BOX_ROLLING || b.state === BOX_OFFER);
        bx.lid.rotation.x += ((opening ? -1.7 : 0) - bx.lid.rotation.x) * Math.min(1, dt * 6);
        (bx.beam.material as THREE.MeshBasicMaterial).opacity = 0.08 + Math.sin(t * 1.5) * 0.03 + (b.state === BOX_ROLLING ? 0.1 : 0);
      });
      if (b.state !== this.lastBoxState) { this.boxCycleT = 0; this.boxMoveT = 0; this.lastBoxState = b.state; }
      this.boxCycleT += dt;
      const spot = this.map.boxSpots[b.spot];
      const bx = this.boxes[b.spot];
      if (b.state === BOX_ROLLING || b.state === BOX_OFFER) {
        const rolling = b.state === BOX_ROLLING;
        const rollT = 4.2 - b.t;
        let id = b.weapon;
        if (rolling) {
          const ids = WEAPON_IDS.filter((w) => WEAPONS[w].boxWeight > 0);
          const interval = 0.06 + Math.pow(rollT / 4.2, 3) * 0.4;
          id = ids[Math.floor(this.boxCycleT / interval) % ids.length];
          if (rollT > 3.6) id = b.weapon;
        }
        if (id !== this.boxDisplayId) this.setDisplay(this.boxDisplay, id);
        this.boxDisplayId = id;
        this.boxDisplay.visible = true;
        const rise = rolling ? Math.min(1, rollT / 3) : 1;
        this.boxDisplay.position.set(bx.group.position.x, bx.group.position.y + 0.8 + rise * 0.7 - (b.state === BOX_OFFER ? (1 - b.t / 10) * 0.6 : 0), bx.group.position.z);
        this.boxDisplay.rotation.y = spot.rot + Math.PI / 2 + (rolling ? Math.sin(t * 3) * 0.3 : Math.sin(t) * 0.2);
        if (rolling && Math.random() < 0.5) this.fx.energy(spot.x + (Math.random() - 0.5), bx.group.position.y + 0.8, spot.z + (Math.random() - 0.5), [0.3, 1.2, 2]);
      } else if (b.state === BOX_MOVING) {
        this.boxMoveT += dt;
        this.boxDisplay.visible = this.boxMoveT < 1.5;
        if (this.boxDisplayId !== 'skull') { this.setDisplay(this.boxDisplay, 'skull'); this.boxDisplayId = 'skull'; }
        bx.box.position.y = Math.max(0, this.boxMoveT - 1.2) * 3;
        bx.box.rotation.y = Math.max(0, this.boxMoveT - 1.2) * 6;
        if (this.boxMoveT > 1.2 && Math.random() < 0.6) this.fx.energy(spot.x, bx.group.position.y + bx.box.position.y + 0.5, spot.z, [1.5, 0.3, 0.2], 0.4, 0.6);
      } else {
        this.boxDisplay.visible = false;
        this.boxDisplayId = '';
        for (const q of this.boxes) { q.box.position.y = 0; q.box.rotation.y = 0; }
      }
      // pap
      const p = s.pap;
      const working = p.state === PAP_WORKING, ready = p.state === PAP_READY;
      this.pap.rings.forEach((r, k) => {
        r.rotation.x = t * (0.6 + k * 0.4) * (working ? 6 : 1);
        r.rotation.y = t * (0.4 + k * 0.3) * (working ? 6 : 1);
      });
      this.pap.core.scale.setScalar(1 + Math.sin(t * (working ? 20 : 3)) * 0.15);
      this.pap.light.intensity = working ? 16 + Math.random() * 10 : 8;
      const key = working || ready ? p.weapon + ':' + p.tier : '';
      if (key !== this.pap.displayKey) {
        this.pap.displayKey = key;
        this.pap.display.clear();
        if (key) {
          const m = this.weaponModel(p.weapon, p.tier);
          m.rotation.y = Math.PI / 2;
          m.scale.setScalar(1.3);
          this.pap.display.add(m);
        }
      }
      this.pap.display.position.y = ready ? 1.25 + 0.3 + Math.sin(t * 2) * 0.05 : 1.15;
      this.pap.display.rotation.y = ready ? t : 0;
      if (working) {
        const pp = this.map.pap;
        const base = this.pap.group.position;
        if (Math.random() < 0.3) this.fx.arc([pp.x + (Math.random() - 0.5) * 1.3, base.y + 2.35, pp.z - 0.3 * Math.cos(pp.rot), pp.x, base.y + 1.2, pp.z], [1.2, 0.5, 2.2], 0.12);
        if (Math.random() < 0.5) this.fx.sparks(pp.x, base.y + 1.1, pp.z, 2, [1.5, 0.6, 2.5], 3);
      }
      if (ready) this.fx.energy(this.map.pap.x, this.pap.group.position.y + 1.55, this.map.pap.z, [((TIER_COLOR[p.tier] >> 16) & 255) / 120, ((TIER_COLOR[p.tier] >> 8) & 255) / 120, (TIER_COLOR[p.tier] & 255) / 120], 0.12, 0.4);
      // relic
      if (this.relic) {
        const me = s.players.find((q) => q.id === myId);
        this.relic.gem.visible = !(me && me.relic);
        this.relic.gem.rotation.y = t * 1.5;
        this.relic.gem.position.y = 1.4 + Math.sin(t * 2) * 0.08;
        this.relic.light.intensity = this.relic.gem.visible ? 5 + Math.sin(t * 5) : 0.5;
      }
    }
  }

  private setDisplay(g: THREE.Group, id: string) {
    g.clear();
    if (id === 'skull') {
      const skull = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.6 }));
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.22), head.material);
      jaw.position.set(0, -0.22, 0.05);
      const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.1), toneMapped: false });
      for (const x of [-0.09, 0.09]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeMat); e.position.set(x, 0.03, 0.21); skull.add(e); }
      skull.add(head, jaw);
      skull.rotation.y = -Math.PI / 2;
      g.add(skull);
      return;
    }
    if (!WEAPONS[id]) return;
    const m = this.weaponModel(id);
    m.scale.setScalar(1.25);
    g.add(m);
  }
}
