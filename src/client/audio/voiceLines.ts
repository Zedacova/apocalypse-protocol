/**
 * Catalogue of the survivors' shouted lines: categories (trigger, priority, cool-down), the lines of each
 * category with their vocal direction, and the voice of each character.
 *
 * The recordings themselves are found on disk, not listed here: every audio file under
 * `src/client/assets/voice/<voice>/<Category>/` is a take (see parseVoiceFile). A new phrase is a new file in a
 * category folder; it does not need an entry here (the entry only documents its text and direction for the
 * recording script, docs/VOZES.md). Takes of the same line: `<line>.mp3`, `<line>_2.mp3`, `<line>_3.mp3`...
 *
 * Pure data and pure functions (no WebAudio): the director (Voice.ts) and the tests use them.
 */
import type { CharacterId } from '../../shared/constants';

export const VOICE_CATEGORIES = ['Downed', 'LegendaryWeapon', 'EpicWeapon', 'Grenade', 'Reload'] as const;
export type VoiceCategory = (typeof VOICE_CATEGORIES)[number];

export interface CategoryRule {
  /** higher wins: a line never interrupts one of equal or higher priority */
  priority: number;
  /** seconds before the same speaker may use this category again (0 = every occurrence) */
  cooldown: number;
  /** mix trim in dB on top of the voice bus (the legendary celebration is pushed hardest) */
  gainDb: number;
  /** category whose takes stand in when this one has no recording for the voice */
  fallback?: VoiceCategory;
  /** what triggers it, for the recording script */
  trigger: string;
  /** how the whole category is performed */
  direction: string;
}

/** Priority order asked for: downed > legendary > epic > grenade > reload. */
export const CATEGORY_RULES: Record<VoiceCategory, CategoryRule> = {
  Downed: {
    priority: 5, cooldown: 0, gainDb: 1,
    trigger: 'a vida chega a zero e o jogador cai, precisando ser reanimado (uma vez por queda)',
    direction: 'desespero de verdade, dor e urgência; cercado de zumbis; umas falas mais sofridas, outras mais engraçadas',
  },
  LegendaryWeapon: {
    priority: 4, cooldown: 0, gainDb: 2.5, fallback: 'EpicWeapon',
    trigger: 'pega da caixa uma arma LENDÁRIA',
    direction: 'a comemoração mais intensa do jogo: grito de vitória, arrogância total, quase rindo de tanta empolgação',
  },
  EpicWeapon: {
    priority: 3, cooldown: 0, gainDb: 1,
    trigger: 'pega da caixa uma arma ÉPICA',
    direction: 'comemoração explosiva, confiante e arrogante, sensação de poder',
  },
  Grenade: {
    priority: 2, cooldown: 2.5, gainDb: 1,
    trigger: 'lança uma granada (no instante do lançamento)',
    direction: 'agressivo, provocando a horda, explosivo e rápido; o grito acompanha o arremesso',
  },
  Reload: {
    priority: 1, cooldown: 6, gainDb: 0,
    trigger: 'começa uma recarga (no início dela; armas sem recarga nunca falam)',
    direction: 'urgência e pressa, voz projetada, vulnerável, pedindo ajuda no meio do cerco',
  },
};

export interface VoiceLine { id: string; text: string; direction: string }

export const VOICE_LINES: Record<VoiceCategory, VoiceLine[]> = {
  Grenade: [
    { id: 'estoura-o-cu-desses-arrombados', text: 'ESTOURA O CU DESSES ARROMBADOS!', direction: 'gritado com prazer, acento forte em "ESTOURA" e "ARROMBADOS", soltando o ar no arremesso' },
    { id: 'engole-essa-filha-da-puta', text: 'ENGOLE ESSA, FILHA DA PUTA!', direction: 'provocação rápida e cuspida; pausa mínima na vírgula; "PUTA" esticado' },
    { id: 'coloca-no-cu-porra', text: 'COLOCA NO CU, PORRA!', direction: 'curto e explosivo, como quem acerta um soco; "PORRA" no ápice do grito' },
  ],
  Downed: [
    { id: 'me-ajuda-aqui-porra', text: 'ME AJUDA AQUI, PORRA!', direction: 'pedido desesperado, voz falhando de dor; "PORRA" quase chorando de raiva' },
    { id: 'comeram-meu-rabo', text: 'COMERAM MEU RABO!', direction: 'cômico mas sofrido: indignação e dor juntas, como quem não acredita que caiu' },
    { id: 'me-revive-logo-filho-da-puta', text: 'ME REVIVE LOGO, FILHO DA PUTA!', direction: 'urgência máxima e irritação; rápido, atropelando as palavras' },
    { id: 'puta-que-pariu-me-fudi', text: 'PUTA QUE PARIU, ME FUDI!', direction: 'grito de dor que vira frustração; "PARIU" alto, "ME FUDI" derrotado' },
  ],
  Reload: [
    { id: 'me-da-cobertura-porra', text: 'ME DÁ COBERTURA, PORRA!', direction: 'ordem gritada e apressada, sem fôlego' },
    { id: 'essa-desgraca-acabou-a-municao', text: 'ESSA DESGRAÇA ACABOU A MUNIÇÃO!', direction: 'revolta com a arma, falado rápido enquanto troca o carregador' },
    { id: 'municao-do-satanas', text: 'MUNIÇÃO DO SATANÁS!', direction: 'xingamento indignado, quase engraçado; "SATANÁS" arrastado' },
  ],
  EpicWeapon: [
    { id: 'agora-esses-filhos-da-puta-vao-ver', text: 'AGORA ESSES FILHOS DA PUTA VÃO VER!', direction: 'ameaça confiante, sorriso na voz' },
    { id: 'esses-arrombados-tao-fudidos', text: 'ESSES ARROMBADOS TÃO FUDIDOS!', direction: 'deboche arrogante, saboreando cada palavra' },
    { id: 'agora-que-eu-estouro-o-cu-desses-putos', text: 'AGORA QUE EU ESTOURO O CU DESSES PUTOS!', direction: 'empolgação crescente até o fim da frase' },
    { id: 'era-disso-que-eu-tava-falando', text: 'ERA DISSO QUE EU TAVA FALANDO!', direction: 'comemoração de quem acertou na loteria, quase rindo' },
  ],
  // same phrases, a second, much more intense performance
  LegendaryWeapon: [
    { id: 'agora-esses-filhos-da-puta-vao-ver', text: 'AGORA ESSES FILHOS DA PUTA VÃO VER!', direction: 'berrado no limite, triunfante, como um grito de guerra' },
    { id: 'esses-arrombados-tao-fudidos', text: 'ESSES ARROMBADOS TÃO FUDIDOS!', direction: 'euforia insana, risada no meio da frase' },
    { id: 'agora-que-eu-estouro-o-cu-desses-putos', text: 'AGORA QUE EU ESTOURO O CU DESSES PUTOS!', direction: 'grito de vitória do começo ao fim, sem segurar nada' },
    { id: 'era-disso-que-eu-tava-falando', text: 'ERA DISSO QUE EU TAVA FALANDO!', direction: 'explosão de alegria, "ERA DISSO" quase rouco de tanto gritar' },
  ],
};

export interface VoiceProfile {
  /** folder under assets/voice */
  id: string;
  label: string;
  /** timbre, pitch, intensity, pace and way of shouting: for casting and directing the recording */
  identity: string;
  /** level trim in dB after loudness normalisation (a naturally piercing voice can sit a little lower) */
  gainDb: number;
}

/**
 * One voice per survivor (a different actor or performance each, never the same take pitched up or down),
 * plus a shared default voice that stands in for a survivor whose own recordings do not exist yet.
 */
export const VOICES: Record<string, VoiceProfile> = {
  padrao: { id: 'padrao', label: 'Voz padrão', identity: 'voz masculina média, soldado debochado; usada por quem ainda não tem gravações próprias', gainDb: 0 },
  vega: { id: 'vega', label: 'Vega (Engenheira)', identity: 'feminina, médio-aguda, rápida e sarcástica; grita cortante e ri da desgraça', gainDb: -0.5 },
  kade: { id: 'kade', label: 'Kade (Soldado)', identity: 'masculina grave e rouca, sargento de quartel; frases secas e latidas, muito volume', gainDb: 0 },
  marlow: { id: 'marlow', label: 'Marlow (Médica)', identity: 'feminina, médio-grave, nervosa e intensa; fala atropelada, grito que falha no desespero', gainDb: 0 },
  ossian: { id: 'ossian', label: 'Ossian (Saqueador)', identity: 'masculina arranhada, malandro desequilibrado; arrasta as vogais e gargalha nos gritos', gainDb: 0 },
};
export const DEFAULT_VOICE = 'padrao';
export const CHARACTER_VOICE: Record<CharacterId, string> = { vega: 'vega', kade: 'kade', marlow: 'marlow', ossian: 'ossian' };

export const VOICE_EXTENSIONS = ['mp3', 'ogg', 'wav', 'm4a', 'opus'] as const;

export interface VoiceTake { voice: string; category: VoiceCategory; line: string; take: number; url: string }

/**
 * Reads a recording's place in the folder tree: `.../voice/<voice>/<Category>/<line>[_<take>].<ext>`.
 * Anything else (unknown category, other extension, files elsewhere) is ignored.
 */
export function parseVoiceFile(path: string, url = path): VoiceTake | null {
  const m = /(?:^|\/)voice\/([a-z0-9_-]+)\/([A-Za-z]+)\/([^/]+)\.([a-z0-9]+)$/i.exec(path);
  if (!m) return null;
  const [, voice, category, name, ext] = m;
  if (!(VOICE_CATEGORIES as readonly string[]).includes(category)) return null;
  if (!(VOICE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())) return null;
  const t = /^(.*?)_(\d+)$/.exec(name);
  return { voice: voice.toLowerCase(), category: category as VoiceCategory, line: (t ? t[1] : name).toLowerCase(), take: t ? +t[2] : 1, url };
}

/** All the takes, indexed by voice and category. */
export class VoiceLibrary {
  private takes = new Map<string, VoiceTake[]>();
  add(t: VoiceTake) {
    const k = t.voice + '/' + t.category;
    const list = this.takes.get(k) ?? [];
    if (!list.some((x) => x.url === t.url)) list.push(t);
    this.takes.set(k, list);
  }
  get(voice: string, category: VoiceCategory): VoiceTake[] { return this.takes.get(voice + '/' + category) ?? []; }
  /** every take of a voice (for preloading) */
  ofVoice(voice: string): VoiceTake[] { return [...this.takes.entries()].filter(([k]) => k.startsWith(voice + '/')).flatMap(([, v]) => v); }
  get size() { let n = 0; for (const v of this.takes.values()) n += v.length; return n; }

  /**
   * The takes that answer `category` for `voice`: its own recordings, else the default voice's, else the
   * category's fallback (legendary -> epic) for the same voice, else for the default voice.
   */
  resolve(voice: string, category: VoiceCategory): VoiceTake[] {
    const cats: VoiceCategory[] = [category];
    const fb = CATEGORY_RULES[category].fallback;
    if (fb) cats.push(fb);
    for (const c of cats) for (const v of [voice, DEFAULT_VOICE]) {
      const t = this.get(v, c);
      if (t.length) return t;
    }
    return [];
  }
}

/**
 * Pick a take: a random line among the available ones, never the line `last` again when there is another
 * one; then a random take of that line.
 */
export function pickTake(takes: VoiceTake[], last: string | null, random: () => number = Math.random): VoiceTake | null {
  if (!takes.length) return null;
  const lines = [...new Set(takes.map((t) => t.line))];
  const pool = lines.length > 1 && last ? lines.filter((l) => l !== last) : lines;
  const line = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  const ofLine = takes.filter((t) => t.line === line);
  return ofLine[Math.min(ofLine.length - 1, Math.floor(random() * ofLine.length))];
}

/**
 * Loudness normalisation of a take: gain that brings its speech level (RMS of the loudest 50 ms windows, the
 * shouted part, silences and breaths ignored) to `targetDb`, limited so its peak stays under `ceiling` and
 * never boosting more than 18 dB (a near-silent file is not blown up).
 */
export function speechGain(data: Float32Array, sampleRate: number, targetDb = -14, ceiling = 0.9): number {
  const win = Math.max(1, Math.floor(sampleRate * 0.05));
  const levels: number[] = [];
  let peak = 0;
  for (let s = 0; s + win <= data.length; s += win) {
    let acc = 0;
    for (let i = s; i < s + win; i++) { const v = data[i]; acc += v * v; const a = v < 0 ? -v : v; if (a > peak) peak = a; }
    levels.push(Math.sqrt(acc / win));
  }
  for (let i = levels.length * win; i < data.length; i++) { const a = Math.abs(data[i]); if (a > peak) peak = a; }
  const voiced = levels.filter((l) => l > 0.003).sort((a, b) => b - a);
  if (!voiced.length || peak <= 0) return 1;
  const top = voiced.slice(0, Math.max(1, Math.ceil(voiced.length * 0.3)));
  const rms = Math.sqrt(top.reduce((a, l) => a + l * l, 0) / top.length);
  let g = Math.pow(10, targetDb / 20) / rms;
  g = Math.min(g, ceiling / peak, Math.pow(10, 18 / 20));
  return g;
}
