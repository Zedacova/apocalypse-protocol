/**
 * Exporta o áudio do Apocalypse Protocol para envio ao Roblox (Creator Hub / Asset Manager).
 *
 *   npx tsx scripts/roblox/export-audio.ts [--only=warden,marshal] [--no-ogg]      (npm run roblox:export-audio)
 *
 * Saída em roblox/assets/export/audio/ (fora do git: são arquivos gerados):
 *   weapons/<id>.ogg + <id>.json  atlas por arma com TODAS as camadas que o jogo pré-renderiza para ela
 *                                 (Audio.prepareWeapon: fp, tail, tp, crack, dist, foley por superfície, impactos,
 *                                 explosões, loops) e as regiões de cada camada (Sound.PlaybackRegion no Roblox)
 *   weapons/comum.ogg + .json    camadas comuns (cápsulas por superfície, explosões genéricas) pré-carregadas por Audio.init
 *   music/*.mp3                   as 5 trilhas gravadas do original, copiadas sem alteração
 *   ui/*.ogg                      sons do menu: compra/erro/caixa/revelação renderizados com as MESMAS receitas do
 *                                 original (Audio.buy, deny, boxJingle, pick, revived); hover/click/back são novos
 *                                 (o original não tem sons de navegação) e ficam marcados como novos no manifesto
 *   manifest.json                 lista completa (arquivo → chave original → campo de Config/AssetIds.lua)
 *
 * O DSP é o do próprio jogo (src/client/audio/synth.ts render(), que é código puro): nenhum som genérico entra
 * no lugar de um som original. Os sons gerados em tempo real por grafos WebAudio (zumbis, ambiente, passos,
 * jingles de perk/rodada...) não passam por render() e estão listados em docs/roblox/INVENTARIO_ASSETS.md.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPON_IDS } from '../../src/shared/weapons';
import { VARIANTS, isAutoWeapon, render } from '../../src/client/audio/synth';
import { SCRAP_FLOOR, SCRAP_IMPACTS } from '../../src/client/audio/scrapSynth';
import { LAB_FLOOR, LAB_IMPACTS, LAB_LOOPS } from '../../src/client/audio/labSynth';
import { shotProfile } from '../../src/client/audio/weaponProfiles';
import { foleySize, weaponFoley } from '../../src/client/audio/foleyMap';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'roblox/assets/export/audio');
const SR = 48000;
const GAP = 0.08; // silêncio entre camadas no atlas (s)

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const ogg = !args.includes('--no-ogg');

// ------------------------------------------------------------------------------------------ chaves por arma
// Mesma enumeração de Audio.prepareWeapon (local = true: inclui as camadas do próprio atirador).
const FLOOR_EVENTS = new Set(['magDropP', 'magDropS', 'casesFall', 'casePistol', 'caseHull', ...SCRAP_FLOOR, ...LAB_FLOOR]);
const IMPACT_FLOOR = new Set([...SCRAP_FLOOR, ...LAB_FLOOR]);
const SURFACES = ['concrete', 'metal', 'dirt'];
const foleyKey = (ev: string, size: string, v: number, floor: boolean, surf = 'concrete') =>
  `foley/${ev}/${size}/${v}` + (floor ? '/' + surf : '');

export function weaponKeys(id: string): string[] {
  const keys: string[] = [];
  for (let v = 0; v < VARIANTS.fp; v++) keys.push(`shot/${id}/fp/${v}`);
  if (isAutoWeapon(id)) for (let v = 0; v < VARIANTS.tail; v++) keys.push(`shot/${id}/tail/${v}`);
  const size = foleySize(id);
  for (const ev of weaponFoley(id)) for (let v = 0; v < VARIANTS.foley; v++) {
    if (FLOOR_EVENTS.has(ev)) for (const surf of SURFACES) keys.push(foleyKey(ev, size, v, true, surf));
    else keys.push(foleyKey(ev, size, v, false));
  }
  for (const ev of [...(SCRAP_IMPACTS[id] ?? []), ...(LAB_IMPACTS[id] ?? [])]) for (let v = 0; v < VARIANTS.foley; v++) {
    if (IMPACT_FLOOR.has(ev)) for (const surf of SURFACES) keys.push(foleyKey(ev, 'medium', v, true, surf));
    else keys.push(foleyKey(ev, 'medium', v, false));
  }
  if (id === 'bottlerocket') for (let v = 0; v < VARIANTS.boom; v++) keys.push(`boom/bottle/near/${v}`, `boom/bottle/dist/${v}`);
  if (id === 'ricochet') for (let v = 0; v < VARIANTS.boom; v++) keys.push(`boom/ricochet/near/${v}`, `boom/ricochet/dist/${v}`);
  for (const l of LAB_LOOPS[id] ?? []) keys.push(`loop/${l}`);
  for (let v = 0; v < VARIANTS.tp; v++) keys.push(`shot/${id}/tp/${v}`);
  if (shotProfile(id).crack > 0.3) for (let v = 0; v < VARIANTS.crack; v++) keys.push(`shot/${id}/crack/${v}`);
  for (let v = 0; v < VARIANTS.dist; v++) keys.push(`shot/${id}/dist/${v}`);
  return keys;
}

// ------------------------------------------------------------------------------------------ áudio utilitário
/** Reamostragem com sinc janelada (Hann, 32 taps): as camadas distantes do jogo são renderizadas a 24 kHz. */
function resample(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x;
  const ratio = from / to;
  const n = Math.floor(x.length / ratio);
  const y = new Float32Array(n);
  const cutoff = Math.min(1, to / from);
  const half = 16;
  for (let i = 0; i < n; i++) {
    const pos = i * ratio;
    const c = Math.floor(pos);
    let acc = 0;
    for (let k = c - half + 1; k <= c + half; k++) {
      if (k < 0 || k >= x.length) continue;
      const t = pos - k;
      const s = t === 0 ? 1 : Math.sin(Math.PI * t * cutoff) / (Math.PI * t * cutoff);
      const w = 0.5 + 0.5 * Math.cos((Math.PI * t) / half);
      acc += x[k] * s * w * cutoff;
    }
    y[i] = acc;
  }
  return y;
}

function toMono(ch: Float32Array[]): Float32Array {
  if (ch.length === 1) return ch[0];
  const out = new Float32Array(ch[0].length);
  for (const c of ch) for (let i = 0; i < out.length; i++) out[i] += c[i] / ch.length;
  return out;
}

function wav(path: string, channels: Float32Array[], sr: number) {
  const n = channels[0].length;
  const nc = channels.length;
  const buf = Buffer.alloc(44 + n * nc * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(nc, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * nc * 2, 28); buf.writeUInt16LE(nc * 2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * nc * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(channels[c][i] * 32767))), o);
    o += 2;
  }
  writeFileSync(path, buf);
}

function encode(wavPath: string): string {
  if (!ogg) return wavPath;
  const out = wavPath.replace(/\.wav$/, '.ogg');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wavPath, '-c:a', 'libvorbis', '-q:a', '6', out]);
  rmSync(wavPath);
  return out;
}

// ------------------------------------------------------------------------------------------ armas
interface Region { start: number; end: number; channels: number }
/** Camadas comuns a todas as armas que o jogo pré-carrega ao iniciar (Audio.init): cápsulas caindo em cada
 * superfície (Audio.casing) e as explosões genéricas (Audio.explosion: granada, foguete, grande). */
export function commonKeys(): string[] {
  const keys: string[] = [];
  for (const ev of ['casePistol', 'caseRifle', 'caseHull']) for (let v = 0; v < VARIANTS.foley; v++) for (const surf of SURFACES) keys.push(foleyKey(ev, 'medium', v, true, surf));
  for (const s of ['gren', 'rocket', 'big']) for (let v = 0; v < VARIANTS.boom; v++) keys.push(`boom/${s}/near/${v}`, `boom/${s}/dist/${v}`);
  return keys;
}

function exportWeapon(id: string, keys = weaponKeys(id)) {
  const parts: { key: string; ch: Float32Array[] }[] = [];
  for (const key of keys) {
    const r = render(key, SR);
    // o atlas é estéreo: camadas mono são duplicadas nos dois canais (o Roblox espacializa a partir do Sound)
    const chans = r.ch.length >= 2 ? [r.ch[0], r.ch[1]] : [r.ch[0], r.ch[0]];
    parts.push({ key, ch: chans.map((c) => resample(c, r.sr, SR)) });
  }
  const gap = Math.round(GAP * SR);
  const total = parts.reduce((a, p) => a + p.ch[0].length + gap, gap);
  const L = new Float32Array(total), Rr = new Float32Array(total);
  const regions: Record<string, Region> = {};
  let pos = gap;
  for (const p of parts) {
    L.set(p.ch[0], pos); Rr.set(p.ch[1], pos);
    regions[p.key] = { start: +(pos / SR).toFixed(5), end: +((pos + p.ch[0].length) / SR).toFixed(5), channels: 2 };
    pos += p.ch[0].length + gap;
  }
  let peak = 0;
  for (let i = 0; i < total; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
  // nunca normaliza para cima (preserva o balanço do jogo); só evita clipping na conversão para 16 bits
  if (peak > 0.999) { const k = 0.999 / peak; for (let i = 0; i < total; i++) { L[i] *= k; Rr[i] *= k; } }
  wav(join(OUT, 'weapons', `${id}.wav`), [L, Rr], SR);
  const file = encode(join(OUT, 'weapons', `${id}.wav`));
  const meta = { weapon: id, sampleRate: SR, seconds: +(total / SR).toFixed(3), clipScale: peak > 0.999 ? +(0.999 / peak).toFixed(4) : 1, regions };
  writeFileSync(join(OUT, 'weapons', `${id}.json`), JSON.stringify(meta, null, 1));
  return { file: file.slice(ROOT.length + 1), clips: keys.length, seconds: meta.seconds };
}

// ------------------------------------------------------------------------------------------ interface
// Reprodução offline de Audio.tone / noiseBurst / env / melody (mesmos parâmetros, sem a reverberação da sala).
type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';
function osc(wave: Wave, ph: number) {
  const p = ph - Math.floor(ph);
  switch (wave) {
    case 'sine': return Math.sin(2 * Math.PI * p);
    case 'triangle': return 1 - 4 * Math.abs(p - 0.5);
    case 'square': return p < 0.5 ? 1 : -1;
    case 'sawtooth': return 2 * p - 1;
  }
}
const expRamp = (a: number, b: number, t: number) => a * Math.pow(b / a, Math.min(1, Math.max(0, t)));
function envAt(t: number, a: number, peak: number, dec: number) {
  if (t < 0) return 0;
  if (t < a) return expRamp(0.0001, peak, t / a);
  if (t < a + dec) return expRamp(peak, 0.0001, (t - a) / dec);
  return 0;
}
class Mix {
  buf: Float32Array;
  constructor(seconds: number) { this.buf = new Float32Array(Math.ceil(seconds * SR)); }
  tone(wave: Wave, f0: number, f1: number, dur: number, peak: number, gain: number, t0 = 0, attack = 0.005) {
    let ph = 0;
    const end = t0 + dur + attack + 0.05;
    for (let i = Math.floor(t0 * SR); i < Math.min(this.buf.length, end * SR); i++) {
      const t = i / SR - t0;
      const f = expRamp(f0, Math.max(1, f1), t / dur);
      ph += f / SR;
      this.buf[i] += osc(wave, ph) * envAt(t, attack, peak, dur) * gain;
    }
  }
  noise(type: 'highpass' | 'lowpass' | 'bandpass', freq: number, q: number, dur: number, peak: number, gain: number, t0 = 0, attack = 0.002, seed = 7) {
    // biquad RBJ
    const w = (2 * Math.PI * freq) / SR, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lowpass') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
    else if (type === 'highpass') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
    else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, s = seed;
    for (let i = Math.floor(t0 * SR); i < Math.min(this.buf.length, (t0 + dur + attack) * SR); i++) {
      s = (s * 16807) % 2147483647;
      const x = (s / 2147483647) * 2 - 1;
      const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      this.buf[i] += y * envAt(i / SR - t0, attack, peak, dur) * gain;
    }
  }
  melody(notes: [number, number][], wave: Wave, gain: number, step: number, t0 = 0) {
    notes.forEach(([n, len], i) => {
      if (n <= 0) return;
      const f = 440 * Math.pow(2, (n - 69) / 12);
      this.tone(wave, f, f * 0.999, step * len, 0.35, gain, t0 + i * step, 0.01);
    });
  }
}

interface UiSound { file: string; key: string; source: string; isNew: boolean }
function exportUi(): UiSound[] {
  const out: UiSound[] = [];
  const write = (name: string, m: Mix, source: string, isNew: boolean) => {
    wav(join(OUT, 'ui', `${name}.wav`), [m.buf], SR);
    const file = encode(join(OUT, 'ui', `${name}.wav`));
    out.push({ file: file.slice(ROOT.length + 1), key: name, source, isNew });
  };
  // --- receitas do original
  { const m = new Mix(0.45); m.tone('triangle', 1318, 1318, 0.12, 0.5, 0.4, 0); m.tone('triangle', 1760, 1760, 0.2, 0.5, 0.4, 0.08); m.noise('highpass', 5000, 1, 0.1, 0.2, 0.4, 0); write('confirm', m, 'Audio.buy()', false); }
  { const m = new Mix(0.5); m.tone('square', 180, 160, 0.15, 0.3, 0.35, 0); m.tone('square', 140, 120, 0.2, 0.3, 0.35, 0.12); write('error', m, 'Audio.deny()', false); }
  {
    const seq: [number, number][] = [[76, 1], [79, 1], [83, 1], [84, 1], [83, 1], [79, 1], [76, 1], [72, 1], [74, 1], [77, 1], [81, 1], [83, 1], [81, 1], [77, 1], [74, 1], [71, 2], [76, 1], [79, 1], [83, 1], [88, 3]];
    const m = new Mix(5); m.melody(seq, 'triangle', 0.5, 0.2); m.melody(seq.map(([n, l]) => [n - 12, l] as [number, number]), 'sine', 0.25, 0.2);
    write('crate_open', m, 'Audio.boxJingle() (Caixa Misteriosa)', false);
  }
  { const m = new Mix(0.8); m.melody([[64, 1], [67, 1], [71, 1], [76, 3]], 'triangle', 0.4, 0.12); write('reveal_common', m, 'Audio.revived()', false); }
  { const m = new Mix(0.9); m.melody([[72, 1], [76, 1], [79, 1], [84, 1], [88, 3]], 'square', 0.25, 0.08); write('reveal_rare', m, 'Audio.pick()', false); }
  {
    // lendária: o arpejo do pick() seguido da cauda do boxJingle (mesmas notas e timbres do original)
    const m = new Mix(1.6);
    m.melody([[72, 1], [76, 1], [79, 1], [84, 1], [88, 3]], 'square', 0.25, 0.08);
    m.melody([[76, 1], [79, 1], [83, 1], [88, 4]], 'triangle', 0.5, 0.16, 0.5);
    write('reveal_legendary', m, 'Audio.pick() + final de Audio.boxJingle()', false);
  }
  // --- novos (o original não tem sons de navegação de menu): cliques curtos no mesmo vocabulário (triângulo + ruído)
  { const m = new Mix(0.08); m.noise('bandpass', 3200, 4, 0.018, 0.12, 1, 0); m.tone('triangle', 2400, 2200, 0.02, 0.05, 1, 0); write('hover', m, 'novo', true); }
  { const m = new Mix(0.14); m.noise('bandpass', 2200, 3, 0.03, 0.3, 1, 0); m.tone('triangle', 880, 820, 0.05, 0.18, 1, 0.004); write('click', m, 'novo', true); }
  { const m = new Mix(0.22); m.tone('triangle', 880, 860, 0.05, 0.16, 1, 0); m.tone('triangle', 660, 640, 0.08, 0.16, 1, 0.06); m.noise('bandpass', 1800, 3, 0.03, 0.15, 1, 0); write('back', m, 'novo', true); }
  return out;
}

// ------------------------------------------------------------------------------------------ principal
function main() {
  mkdirSync(join(OUT, 'weapons'), { recursive: true });
  mkdirSync(join(OUT, 'music'), { recursive: true });
  mkdirSync(join(OUT, 'ui'), { recursive: true });
  // com --only, as armas já exportadas antes continuam no manifesto
  const prev = only && existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : null;
  const manifest: Record<string, unknown> = { generated: new Date().toISOString(), sampleRate: SR, weapons: prev?.weapons ?? {}, common: prev?.common, music: [], ui: [] };

  const ids = (only ?? WEAPON_IDS).filter((id) => id !== 'comum');
  for (const id of ids) {
    const t = Date.now();
    const r = exportWeapon(id);
    (manifest.weapons as Record<string, unknown>)[id] = { ...r, assetIdField: `AssetIds.WeaponAudio.${id}` };
    console.log(`arma ${id.padEnd(14)} ${String(r.clips).padStart(3)} camadas  ${r.seconds.toFixed(1).padStart(6)} s  (${Date.now() - t} ms)`);
  }

  const musicDir = join(ROOT, 'src/client/assets/music');
  const roles: Record<string, string> = {
    'stillness-between-the-stones.mp3': 'menu', 'iron-maw-closing.mp3': 'round_a', 'beneath-the-heavy-steel.mp3': 'round_b',
    'titan-at-the-threshold.mp3': 'boss', 'ameba-mode-on.mp3': 'game_over',
  };
  if (existsSync(musicDir)) for (const f of readdirSync(musicDir).filter((x) => x.endsWith('.mp3'))) {
    copyFileSync(join(musicDir, f), join(OUT, 'music', f));
    (manifest.music as unknown[]).push({ file: `roblox/assets/export/audio/music/${f}`, original: `src/client/assets/music/${f}`, assetIdField: roles[f] ? `AssetIds.Music.${roles[f]}` : null });
  }

  if (!only || only.includes('comum')) {
    const r = exportWeapon('comum', commonKeys());
    manifest.common = { ...r, assetIdField: 'AssetIds.CommonAudio' };
    console.log(`comum ${String(r.clips).padStart(3)} camadas  ${r.seconds.toFixed(1)} s`);
  }

  for (const u of exportUi()) (manifest.ui as unknown[]).push({ ...u, assetIdField: `AssetIds.UiSounds.${u.key}` });
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`\nmanifesto: ${join(OUT, 'manifest.json').slice(ROOT.length + 1)}`);
}

main();
