// Headless soak test: a bot plays the simulation (used by vitest + manual runs)
import { Simulation } from '../src/shared/sim/Simulation';
import { ENEMY_DEFS } from '../src/shared/enemies';
import { TICK_DT } from '../src/shared/constants';

export function runBot(seed: string, seconds: number, opts: { god?: boolean; players?: number } = {}) {
  const n = opts.players ?? 1;
  const sim = new Simulation({ seed, economy: 'individual', difficulty: 'normal' }, Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'Bot' + i, character: 'kade' as const })));
  let maxRound = 0;
  const kills: number[] = [];
  for (let t = 0; t < seconds / TICK_DT; t++) {
    for (const p of sim.players.values()) {
      if (opts.god) { p.hp = p.maxHp; if (p.state !== 0) { p.state = 0; } }
      const w = p.weapons[p.slot];
      if (w) {
        w.reserve = 999; // infinite ammo for the soak test
        if (w.mag <= 0) sim.handle(p.id, { t: 'reload' });
      }
      // shoot nearest visible enemy's head
      let best = null as null | (typeof sim.enemies)[number], bd = 1e9;
      for (const e of sim.enemies) {
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bd && sim.world.lineOfSight(p.x, p.y + 1.6, p.z, e.x, e.y + ENEMY_DEFS[e.type].headY, e.z)) { bd = d; best = e; }
      }
      if (best && t % 4 === 0) {
        const ox = p.x, oy = p.y + 1.62, oz = p.z;
        const tx = best.x, ty = best.y + ENEMY_DEFS[best.type].headY * 0.8, tz = best.z;
        const l = Math.hypot(tx - ox, ty - oy, tz - oz);
        sim.handle(p.id, { t: 'fire', slot: p.slot, ox, oy, oz, dx: (tx - ox) / l, dy: (ty - oy) / l, dz: (tz - oz) / l });
      }
    }
    sim.step(TICK_DT);
    sim.snapshot();
    maxRound = Math.max(maxRound, sim.round);
    if (sim.over) break;
  }
  for (const p of sim.players.values()) kills.push(p.stats.kills);
  return { sim, maxRound, kills, over: sim.over };
}
