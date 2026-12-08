// Prepares studio recordings of the survivors' lines for the game.
//
//   node scripts/prepare-voices.mjs <pasta-das-gravações> <voz>
//
// <pasta-das-gravações> mirrors the game's categories: Grenade/, Downed/, Reload/, EpicWeapon/, LegendaryWeapon/,
// each with one file per take, named after the line (docs/VOZES.md): `engole-essa-filha-da-puta.wav`,
// `engole-essa-filha-da-puta_2.wav` for a second take... Any audio format ffmpeg reads.
// <voz> is padrao, vega, kade, marlow or ossian (src/client/assets/voice/<voz>).
//
// Each take is converted to mono 44.1 kHz, rumble below 70 Hz removed, the silence before and after the shout
// trimmed (the line must start the instant its event happens), loudness-normalised (EBU R128, -16 LUFS,
// true peak -1.5 dBTP) and encoded as MP3 (VBR ~130 kb/s) into src/client/assets/voice/<voz>/<Categoria>/.
// The game normalises again when it loads them; this keeps the files consistent and small.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CATEGORIES = ['Grenade', 'Downed', 'Reload', 'EpicWeapon', 'LegendaryWeapon'];
const VOICES = ['padrao', 'vega', 'kade', 'marlow', 'ossian'];
const AUDIO = new Set(['.wav', '.flac', '.aif', '.aiff', '.mp3', '.ogg', '.m4a', '.opus']);

const [src, voice] = process.argv.slice(2);
if (!src || !voice || !VOICES.includes(voice)) {
  console.error(`uso: node scripts/prepare-voices.mjs <pasta-das-gravações> <${VOICES.join('|')}>`);
  process.exit(1);
}
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { console.error('ffmpeg não encontrado no PATH'); process.exit(1); }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src/client/assets/voice', voice);
let done = 0, skipped = 0;
for (const cat of CATEGORIES) {
  const dir = join(resolve(src), cat);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
  const out = join(root, cat);
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(dir).sort()) {
    if (!AUDIO.has(extname(f).toLowerCase())) continue;
    const name = basename(f, extname(f)).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!name) { console.warn('nome inválido, ignorado:', f); skipped++; continue; }
    const dest = join(out, name + '.mp3');
    // trim: leading silence, then (reversed) trailing silence; keep 30 ms before the attack
    const filter = [
      'highpass=f=70',
      'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03',
      'areverse', 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12', 'areverse',
      'loudnorm=I=-16:TP=-1.5:LRA=9',
    ].join(',');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, f), '-af', filter, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '4', dest], { stdio: 'inherit' });
    console.log(`${cat}/${f} -> ${voice}/${cat}/${name}.mp3`);
    done++;
  }
}
console.log(`${done} takes preparados para a voz "${voice}"${skipped ? `, ${skipped} ignorados` : ''}.`);
if (!done) console.log('Nenhum arquivo encontrado: a pasta deve ter subpastas Grenade/, Downed/, Reload/, EpicWeapon/, LegendaryWeapon/.');
