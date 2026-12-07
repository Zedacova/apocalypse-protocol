/**
 * Prints the balance table: enemy health and speed per round, and shots needed to kill a common
 * zombie with every weapon (body and head, base and upgraded). Run: npm run balance
 * Writes docs/BALANCEAMENTO.md.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { GAITS, GAIT_ORDER, aggression, gaitMix, hordeCount, lateSpeedMult } from '../src/shared/balance';
import { ENEMY_DEFS, EnemyType, enemyHealth } from '../src/shared/enemies';
import { PARTS, Part } from '../src/shared/body';
import { TIER_MULT, WEAPONS, fireInterval, type WeaponDef } from '../src/shared/weapons';

const ROUNDS = [1, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50];
const TTK_ROUNDS = [1, 5, 10, 15, 20, 30];
const TIERS = [0, 1, 3];

/** Damage of one trigger pull on a common zombie: chest (body) or head, all pellets landing (close range). */
export function shotDamage(w: WeaponDef, tier: number, head: boolean): number {
  const per = w.damage * TIER_MULT[tier].damage * (head ? w.headMult : PARTS[Part.Chest].mult);
  return per * w.pellets;
}
export function shotsToKill(w: WeaponDef, tier: number, round: number, head: boolean): number {
  const hp = enemyHealth(EnemyType.Common, round, 'normal');
  return Math.ceil(hp / shotDamage(w, tier, head));
}

function table(head: string[], rows: (string | number)[][]) {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

const out: string[] = [];
out.push('# Balanceamento da horda', '', 'Gerado por `npm run balance` a partir de `src/shared/balance.ts`. Valores do modo Normal, 1 jogador.', '');

out.push('## Vida por rodada', '');
out.push(table(['Rodada', 'Infectado', 'Saltador', 'Rastejante', 'Caçador', 'Brutamontes', 'Zumbis na rodada'],
  ROUNDS.map((r) => [r, ...[EnemyType.Common, EnemyType.Leaper, EnemyType.Crawler, EnemyType.Hunter, EnemyType.Brute].map((t) => enemyHealth(t, r, 'normal')), hordeCount(r, 1)])));
out.push('');

out.push('## Velocidade e agressividade (Infectado)', '', 'Jogador: 4,6 m/s andando, 7,0 m/s correndo.', '');
out.push(table(['Rodada', 'Andarilho', 'Trotador', 'Corredor', 'Disparado', 'Velocidade média (m/s)', 'Preparo do golpe', 'Intervalo entre golpes'],
  ROUNDS.map((r) => {
    const mix = gaitMix(r);
    const avg = GAIT_ORDER.reduce((s, g) => s + mix[g] * (GAITS[g].min + GAITS[g].max) / 2, 0) * lateSpeedMult(r);
    const a = aggression(r);
    const pct = (g: keyof typeof mix) => `${Math.round(mix[g] * 100)}%`;
    const c = ENEMY_DEFS[EnemyType.Common];
    return [r, pct('walker'), pct('jogger'), pct('runner'), pct('sprinter'), avg.toFixed(2), `${(c.windup * a.windup).toFixed(2)} s`, `${(c.attackCooldown * a.cooldown).toFixed(2)} s`];
  })));
out.push('');

out.push('## Tiros para matar um Infectado', '', 'Corpo = peito; cabeça usa o multiplicador da arma; escopetas com todos os chumbos acertando (curta distância).',
  'Cada célula: corpo / cabeça. Tempo = tempo de disparo contínuo para matar pelo corpo.', '');
for (const tier of TIERS) {
  out.push(`### ${tier === 0 ? 'Arma base' : `Melhoria nível ${tier} (dano ×${TIER_MULT[tier].damage})`}`, '');
  out.push(table(['Arma', ...TTK_ROUNDS.map((r) => `R${r}`), `Tempo R10`, `Tempo R20`],
    Object.values(WEAPONS).filter((w) => !w.projectile && !w.chain).map((w) => {
      const t = (r: number) => `${((shotsToKill(w, tier, r, false) - 1) * fireInterval(w, tier)).toFixed(2)} s`;
      return [w.name, ...TTK_ROUNDS.map((r) => `${shotsToKill(w, tier, r, false)} / ${shotsToKill(w, tier, r, true)}`), t(10), t(20)];
    })));
  out.push('');
}

mkdirSync('docs', { recursive: true });
writeFileSync('docs/BALANCEAMENTO.md', out.join('\n') + '\n');
console.log(out.join('\n'));
