import { CELL } from '../../shared/constants';
import { EnemyType } from '../../shared/enemies';
import { CELL_FLOOR } from '../../shared/mapgen';
import { PS_ALIVE } from '../../shared/protocol';
import type { Simulation } from '../../shared/sim/Simulation';
import { QUALITY_LABELS } from '../render/gfx';
import type { Game } from './Game';

/**
 * Graphics benchmark: the same scripted scenario drawn at several graphics levels, measured on this machine.
 *
 * Open `?bench=1` (solo match, seed BENCH; `&map=school` for the Escola; `&benchModes=2,1,0,-1` to choose the
 * levels, default: the saved level against Ultra Desempenho). For each phase the levels take turns in short
 * slices (A, B, A, B...) so that the scene changes the same way for all of them; the first moments after each
 * switch (shader compilation) are not counted.
 *
 * Phases: standing in the start room, looking around a wide area (the campus outside on the Escola), combat
 * against a horde kept at a steady size, and combat with grenades going off. The player cannot die (the
 * benchmark runs only in a solo match, on the local simulation; nothing of this exists in multiplayer).
 *
 * Everything reported is measured: frame intervals from requestAnimationFrame, draw calls and triangles from
 * the renderer. Results: an on-screen table, `window.__bench` and the console.
 */

export interface BenchRow {
  phase: string;
  level: number;
  name: string;
  frames: number;
  seconds: number;
  avgFps: number;
  low1Fps: number;
  p50Ms: number;
  p95Ms: number;
  worstMs: number;
  drawCalls: number;
  triangles: number;
  pixels: number;
  resScale: number;
  enemies: number;
}

interface Phase { id: string; label: string; setup: () => void; tick: (dt: number, t: number) => void }

const WARMUP = 0.8;
const REPEATS = 2;
const HORDE = 24;

export function benchModes(param: string | null, saved: number): number[] {
  const list = (param ?? '').split(',').map((v) => parseInt(v, 10)).filter((v) => v >= -1 && v <= 2);
  if (list.length) return [...new Set(list)];
  return saved === -1 ? [1, -1] : [saved, -1];
}

export class Benchmark {
  readonly results: BenchRow[] = [];
  done = false;
  private el: HTMLDivElement;
  private raf = 0;

  /** seconds measured per slice (each level gets REPEATS slices per phase) */
  constructor(private game: Game, private sim: Simulation, private modes: number[], container: HTMLElement, private slice = 2.5) {
    this.el = document.createElement('div');
    this.el.className = 'bench-panel';
    this.el.textContent = 'Benchmark: preparando...';
    container.appendChild(this.el);
  }

  async run(): Promise<BenchRow[]> {
    const A = this.game.automation;
    const map = A.map;
    const startQ = A.quality();
    const [sx, sz] = map.playerStarts[0];
    const me = () => this.sim.players.get(A.me);
    // the open place with the most floor: the campus on the Escola, the largest hall on the Rooms map
    const count = new Map<number, number[]>();
    for (let c = 0; c < map.room.length; c++) { const r = map.room[c]; if (r >= 0) { if (!count.has(r)) count.set(r, []); count.get(r)!.push(c); } }
    let wideCells: number[] = [];
    for (const cells of count.values()) if (cells.length > wideCells.length) wideCells = cells;
    let cx = 0, cy = 0;
    for (const c of wideCells) { cx += (c % map.w) + 0.5; cy += Math.floor(c / map.w) + 0.5; }
    const wideSpot = this.spotIn(wideCells, cx / wideCells.length, cy / wideCells.length);

    const place = (x: number, z: number) => {
      const p = me();
      const y = this.sim.world.floorAt(x, z);
      if (p) { p.x = x; p.y = y; p.z = z; }
      A.ctrl.teleport(x, y, z);
    };
    const clearEnemies = () => { for (const e of [...this.sim.enemies]) this.sim.killEnemyBy(e, null, 0, 0, 1, 0, 'nuke'); };
    const p0 = me();
    const hp0 = p0?.maxHp ?? 100;
    // a deep health pool for the benchmark's duration: a horde cannot down the player in one step
    const godMode = () => { const p = me(); if (p && p.state === PS_ALIVE) { p.maxHp = 100000; p.hp = p.maxHp; p.bleed = 0; } };
    const keepHorde = () => {
      const alive = this.sim.enemies.filter((e) => !e.dead).length;
      for (let i = alive; i < HORDE; i++) {
        const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 8;
        const at = this.openNear(A.ctrl.x + Math.cos(a) * d, A.ctrl.z + Math.sin(a) * d);
        this.sim.spawnEnemy(i % 8 === 7 ? EnemyType.Brute : EnemyType.Common, at, true);
      }
    };
    let fireToggle = false;
    let nextBoom = 0;
    const fight = (grenades: boolean, t: number) => {
      const p = me();
      godMode();
      if (p) {
        // the player cannot fall and never runs dry: the scene stays the same for every level
        for (const w of p.weapons) { w.reserve = 999; if (w.mag < 3) w.mag = 30; }
      }
      keepHorde();
      // aim at the nearest creature, like a player would
      let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
      for (const e of this.sim.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - A.ctrl.x, e.z - A.ctrl.z);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        const dx = best.x - A.ctrl.x, dz = best.z - A.ctrl.z, dy = best.y + 1.2 - (A.ctrl.y + A.ctrl.eye);
        A.ctrl.yaw = Math.atan2(-dx, -dz);
        A.ctrl.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      }
      fireToggle = !fireToggle;
      A.input.automate(true, fireToggle);
      // explosions among the horde (frag grenades' blast, drawn by the same code as the server's 'explode' event)
      if (grenades && (t >= nextBoom || t < nextBoom - 1)) {
        nextBoom = t + 0.6;
        const live = this.sim.enemies.filter((e) => !e.dead);
        const e = live[Math.floor(Math.random() * live.length)];
        if (e) A.explode(e.x, e.y + 0.3, e.z, 4, 'frag');
      }
    };

    const phases: Phase[] = [
      { id: 'idle', label: 'Sala inicial (parado, olhando ao redor)', setup: () => { clearEnemies(); place(sx, sz); }, tick: (_dt, t) => { godMode(); clearEnemies(); A.input.automate(true, false); A.ctrl.yaw = t * 0.6; A.ctrl.pitch = Math.sin(t * 0.7) * 0.15; } },
      { id: 'wide', label: map.school ? 'Área externa da Escola (explorando)' : 'Maior sala do mapa (explorando)', setup: () => { clearEnemies(); place(wideSpot.x, wideSpot.z); }, tick: (_dt, t) => { godMode(); clearEnemies(); A.input.automate(true, false); A.ctrl.yaw = t * 0.45; A.ctrl.pitch = -0.05; } },
      { id: 'combat', label: `Combate (${HORDE} zumbis, tiro contínuo)`, setup: () => { place(sx, sz); }, tick: (_dt, t) => fight(false, t) },
      { id: 'explosions', label: `Combate com explosões (granadas, ${HORDE} zumbis)`, setup: () => { place(sx, sz); }, tick: (_dt, t) => fight(true, t) },
    ];

    for (const ph of phases) {
      ph.setup();
      for (let rep = 0; rep < REPEATS; rep++) {
        for (const q of this.modes) {
          A.setQuality(q);
          const frames = await this.measure(ph, rep, q);
          this.add(ph, q, frames);
        }
      }
    }
    A.input.automate(false, false);
    clearEnemies();
    const p1 = me();
    if (p1) { p1.maxHp = hp0; p1.hp = Math.min(p1.hp, hp0); }
    A.setQuality(startQ);
    this.done = true;
    cancelAnimationFrame(this.raf);
    this.show(true);
    console.log('[bench]', JSON.stringify(this.results));
    return this.results;
  }

  /** One slice: warm up, then record every frame's interval and what it drew. */
  private measure(ph: Phase, rep: number, q: number) {
    const A = this.game.automation;
    return new Promise<{ ms: number[]; calls: number[]; tris: number[]; px: number[]; scale: number[]; enemies: number[] }>((resolve) => {
      const out = { ms: [] as number[], calls: [] as number[], tris: [] as number[], px: [] as number[], scale: [] as number[], enemies: [] as number[] };
      const SLICE = this.slice;
      let last = performance.now(), t = 0, phaseT = rep * SLICE;
      const step = (now: number) => {
        const dt = (now - last) / 1000;
        last = now;
        t += dt; phaseT += dt;
        ph.tick(dt, phaseT);
        if (t > WARMUP) {
          // the stats of the frame drawn just before this callback
          const d = A.renderer.drawStats;
          out.ms.push(dt * 1000); out.calls.push(d.calls); out.tris.push(d.triangles); out.px.push(d.pixels);
          out.scale.push(A.renderer.resolutionScale);
          out.enemies.push(this.sim.enemies.filter((e) => !e.dead).length);
        }
        this.el.textContent = `Benchmark: ${ph.label} — ${QUALITY_LABELS[q]?.name ?? q} (${rep + 1}/${REPEATS})`;
        if (t >= WARMUP + SLICE) { resolve(out); return; }
        this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
  }

  private add(ph: Phase, q: number, f: { ms: number[]; calls: number[]; tris: number[]; px: number[]; scale: number[]; enemies: number[] }) {
    let row = this.results.find((r) => r.phase === ph.label && r.level === q);
    const acc = (row as unknown as { _f?: typeof f })?._f ?? { ms: [], calls: [], tris: [], px: [], scale: [], enemies: [] };
    for (const k of Object.keys(acc) as (keyof typeof f)[]) acc[k].push(...f[k]);
    const ms = [...acc.ms].sort((a, b) => a - b);
    const sum = ms.reduce((a, b) => a + b, 0);
    const worst1 = ms.slice(-Math.max(1, Math.ceil(ms.length * 0.01)));
    const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const next: BenchRow = {
      phase: ph.label, level: q, name: QUALITY_LABELS[q]?.name ?? String(q), frames: ms.length, seconds: sum / 1000,
      avgFps: ms.length / (sum / 1000), low1Fps: 1000 / mean(worst1),
      p50Ms: ms[Math.floor(ms.length * 0.5)], p95Ms: ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))], worstMs: ms[ms.length - 1],
      drawCalls: Math.round(mean(acc.calls)), triangles: Math.round(mean(acc.tris)), pixels: Math.round(mean(acc.px)),
      resScale: mean(acc.scale), enemies: Math.round(mean(acc.enemies)),
    };
    Object.defineProperty(next, '_f', { value: acc, enumerable: false });
    if (row) this.results[this.results.indexOf(row)] = next; else this.results.push(next);
    row = next;
    this.show(false);
  }

  private show(final: boolean) {
    const rows = this.results.map((r) => `<tr><td>${r.phase}</td><td>${r.name}</td><td><b>${r.avgFps.toFixed(1)}</b></td><td>${r.low1Fps.toFixed(1)}</td><td>${r.p95Ms.toFixed(1)}</td><td>${r.drawCalls}</td><td>${(r.triangles / 1000).toFixed(0)}k</td><td>${Math.round(r.resScale * 100)}%</td><td>${r.enemies}</td></tr>`).join('');
    this.el.innerHTML = `<b>${final ? 'Benchmark concluído' : 'Benchmark em andamento...'}</b> <small>${innerWidth}×${innerHeight} · DPR ${devicePixelRatio}</small>
      <table><tr><th>Cenário</th><th>Modo</th><th>FPS médio</th><th>1% low</th><th>p95 ms</th><th>Draw calls</th><th>Triângulos</th><th>Resolução</th><th>Zumbis</th></tr>${rows}</table>`;
  }

  /** The floor cell of `cells` closest to (cx, cy) in cells, as a world point. */
  private spotIn(cells: number[], cx: number, cy: number) {
    const W = this.game.automation.map.w;
    let best = cells[0], bd = Infinity;
    for (const c of cells) {
      if (this.game.automation.map.cells[c] !== CELL_FLOOR || this.sim.world.blocked[c]) continue;
      const d = Math.hypot((c % W) + 0.5 - cx, Math.floor(c / W) + 0.5 - cy);
      if (d < bd) { bd = d; best = c; }
    }
    return { x: ((best % W) + 0.5) * CELL, z: (Math.floor(best / W) + 0.5) * CELL };
  }

  /** An open floor point near (x, z): falls back towards the player when it lands in a wall. */
  private openNear(x: number, z: number) {
    const A = this.game.automation;
    for (let k = 0; k < 6; k++) {
      const f = 1 - k / 6;
      const px = A.ctrl.x + (x - A.ctrl.x) * f, pz = A.ctrl.z + (z - A.ctrl.z) * f;
      const c = this.sim.world.cellAt(px, pz);
      if (c >= 0 && A.map.cells[c] === CELL_FLOOR && !this.sim.world.blocked[c]) return { x: px, z: pz };
    }
    return { x: A.ctrl.x, z: A.ctrl.z };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.el.remove();
  }
}
