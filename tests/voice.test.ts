import { describe, expect, it } from 'vitest';
import { TICK_DT } from '../src/shared/constants';
import { BOX_OFFER, PS_DOWNED } from '../src/shared/protocol';
import { Simulation } from '../src/shared/sim/Simulation';
import { WEAPONS } from '../src/shared/weapons';
import { MAX_SPEAKERS, MIN_GAP, VoiceDirector, type Speaker, type VoiceHandle, type VoicePlayer } from '../src/client/audio/Voice';
import {
  CATEGORY_RULES, CHARACTER_VOICE, VOICE_CATEGORIES, VOICE_LINES, VoiceLibrary, parseVoiceFile, pickTake, speechGain, type VoiceCategory, type VoiceTake,
} from '../src/client/audio/voiceLines';

// ------------------------------------------------------------------ helpers
/** a library with one take per catalogue line, for the default voice (or `voices`) */
function fullLibrary(voices = ['padrao'], cats: readonly VoiceCategory[] = VOICE_CATEGORIES) {
  const lib = new VoiceLibrary();
  for (const v of voices) for (const c of cats) for (const l of VOICE_LINES[c]) lib.add(parseVoiceFile(`assets/voice/${v}/${c}/${l.id}.mp3`)!);
  return lib;
}

/** fake engine: every take lasts `dur` seconds; records what was played and stopped */
class FakePlayer implements VoicePlayer {
  played: { take: VoiceTake; sp: Speaker; gainDb: number; at: number }[] = [];
  stopped: string[] = [];
  loaded = new Set<string>();
  readyAll = true;
  constructor(private clock: { t: number }, public dur = 1.5) {}
  ready(t: VoiceTake) { return this.readyAll || this.loaded.has(t.url); }
  load(t: VoiceTake) { this.loaded.add(t.url); }
  play(take: VoiceTake, sp: Speaker, gainDb: number): VoiceHandle {
    this.played.push({ take, sp, gainDb, at: this.clock.t });
    const h = { end: this.clock.t + this.dur, stop: () => { this.stopped.push(take.url); h.end = this.clock.t; } };
    return h;
  }
}

function setup(lib = fullLibrary(), dur = 1.5) {
  const clock = { t: 100 };
  const player = new FakePlayer(clock, dur);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const dir = new VoiceDirector(lib, player, () => clock.t, random);
  const say = (sp: Speaker, c: VoiceCategory) => { dir.request(sp, c); dir.flush(); return dir.log[dir.log.length - 1]; };
  return { clock, player, dir, say };
}
const ME: Speaker = { key: 'p1', character: 'kade', local: true };
const ALLY = (n: number): Speaker => ({ key: 'p' + n, character: 'vega', local: false });

// ------------------------------------------------------------------ catalogue and files
describe('falas: catálogo e arquivos', () => {
  it('cada categoria tem as frases pedidas, com prioridade na ordem queda > lendária > épica > granada > recarga', () => {
    expect(VOICE_LINES.Grenade.map((l) => l.text)).toEqual(['ESTOURA O CU DESSES ARROMBADOS!', 'ENGOLE ESSA, FILHA DA PUTA!', 'COLOCA NO CU, PORRA!']);
    expect(VOICE_LINES.Downed).toHaveLength(4);
    expect(VOICE_LINES.Reload).toHaveLength(3);
    expect(VOICE_LINES.EpicWeapon).toHaveLength(4);
    expect(VOICE_LINES.LegendaryWeapon.map((l) => l.text)).toEqual(VOICE_LINES.EpicWeapon.map((l) => l.text));
    const p = (c: VoiceCategory) => CATEGORY_RULES[c].priority;
    expect(p('Downed')).toBeGreaterThan(p('LegendaryWeapon'));
    expect(p('LegendaryWeapon')).toBeGreaterThan(p('EpicWeapon'));
    expect(p('EpicWeapon')).toBeGreaterThan(p('Grenade'));
    expect(p('Grenade')).toBeGreaterThan(p('Reload'));
    // the legendary celebration is pushed harder than the epic one
    expect(CATEGORY_RULES.LegendaryWeapon.gainDb).toBeGreaterThan(CATEGORY_RULES.EpicWeapon.gainDb);
    // ids are unique in each category and usable as file names
    for (const c of VOICE_CATEGORIES) {
      const ids = VOICE_LINES[c].map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('lê voz, categoria, frase e take pelo caminho do arquivo; ignora o resto', () => {
    expect(parseVoiceFile('../assets/voice/kade/Grenade/engole-essa-filha-da-puta.mp3', '/x.mp3')).toEqual({ voice: 'kade', category: 'Grenade', line: 'engole-essa-filha-da-puta', take: 1, url: '/x.mp3' });
    expect(parseVoiceFile('../assets/voice/vega/Downed/comeram-meu-rabo_3.wav')).toMatchObject({ voice: 'vega', category: 'Downed', line: 'comeram-meu-rabo', take: 3 });
    expect(parseVoiceFile('../assets/voice/vega/Reload/frase-nova-qualquer.ogg')).toMatchObject({ category: 'Reload', line: 'frase-nova-qualquer' });
    expect(parseVoiceFile('../assets/voice/vega/Taunt/x.mp3')).toBeNull();
    expect(parseVoiceFile('../assets/voice/vega/Reload/notas.txt')).toBeNull();
    expect(parseVoiceFile('../assets/music/x.mp3')).toBeNull();
  });

  it('sem gravação própria usa a voz padrão; lendária sem gravação usa a épica', () => {
    const lib = new VoiceLibrary();
    lib.add(parseVoiceFile('voice/padrao/Grenade/a.mp3')!);
    lib.add(parseVoiceFile('voice/kade/EpicWeapon/b.mp3')!);
    expect(lib.resolve('kade', 'Grenade').map((t) => t.voice)).toEqual(['padrao']);
    expect(lib.resolve('kade', 'LegendaryWeapon').map((t) => [t.voice, t.category])).toEqual([['kade', 'EpicWeapon']]);
    expect(lib.resolve('vega', 'Reload')).toEqual([]);
    for (const c of Object.keys(CHARACTER_VOICE)) expect(CHARACTER_VOICE[c as keyof typeof CHARACTER_VOICE]).toBe(c);
  });

  it('a escolha nunca repete a última frase e passa por todas', () => {
    const takes = fullLibrary().get('padrao', 'Downed');
    let last: string | null = null;
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t: VoiceTake = pickTake(takes, last)!;
      expect(t.line).not.toBe(last);
      seen.add(t.line); last = t.line;
    }
    expect(seen.size).toBe(4);
    // a single line can only repeat
    expect(pickTake(takes.slice(0, 1), takes[0].line)!.line).toBe(takes[0].line);
  });

  it('normaliza o volume das gravações pelo nível da fala, sem estourar o pico', () => {
    const sr = 8000;
    const tone = (amp: number) => { const d = new Float32Array(sr); for (let i = 0; i < sr; i++) d[i] = (i < sr / 4 ? 0 : amp) * Math.sin(i * 0.3); return d; };
    for (const amp of [0.05, 0.1, 0.4]) {
      const d = tone(amp), g = speechGain(d, sr);
      const rms = (amp * g) / Math.SQRT2;
      expect(20 * Math.log10(rms)).toBeCloseTo(-14, 0);
      expect(amp * g).toBeLessThanOrEqual(0.9 + 1e-6);
    }
    // a near-silent file is not blown up by more than 18 dB
    expect(speechGain(tone(0.006), sr)).toBeCloseTo(Math.pow(10, 18 / 20), 3);
    // silence is left alone
    expect(speechGain(new Float32Array(sr), sr)).toBe(1);
  });
});

// ------------------------------------------------------------------ director
describe('falas: diretor (prioridade, intervalos, variedade)', () => {
  it('granada fala na hora; outra granada logo em seguida não repete por cima nem em sequência', () => {
    const { clock, player, say } = setup();
    expect(say(ME, 'Grenade').result).toBe('played');
    clock.t += 0.5;
    expect(say(ME, 'Grenade').result).toBe('busy');
    clock.t += 1.7; // the first line is over (and the breath after it), but not the grenade's cool-down
    expect(say(ME, 'Grenade').result).toBe('cooldown');
    clock.t += CATEGORY_RULES.Grenade.cooldown;
    expect(say(ME, 'Grenade').result).toBe('played');
    expect(player.played).toHaveLength(2);
    // two in a row are different lines
    expect(player.played[0].take.line).not.toBe(player.played[1].take.line);
  });

  it('queda interrompe fala menos importante; nada interrompe a queda', () => {
    const { clock, player, say } = setup();
    say(ME, 'Reload');
    clock.t += 0.3;
    const d = say(ME, 'Downed');
    expect(d).toMatchObject({ result: 'played', interrupted: 'Reload' });
    expect(player.stopped).toHaveLength(1);
    for (const c of ['LegendaryWeapon', 'EpicWeapon', 'Grenade', 'Reload', 'Downed'] as VoiceCategory[]) {
      clock.t += 0.1;
      expect(say(ME, c).result).toBe('busy');
    }
    expect(player.stopped).toHaveLength(1);
  });

  it('lendária interrompe granada e recarga, mas não a queda; recarga não interrompe granada', () => {
    const { clock, say } = setup();
    say(ME, 'Grenade');
    clock.t += 0.2;
    expect(say(ME, 'Reload').result).toBe('busy');
    expect(say(ME, 'LegendaryWeapon')).toMatchObject({ result: 'played', interrupted: 'Grenade' });
  });

  it('eventos no mesmo instante: só o mais importante fala', () => {
    const { dir, player } = setup();
    dir.request(ME, 'Reload');
    dir.request(ME, 'Downed');
    dir.request(ME, 'Grenade');
    dir.flush();
    expect(player.played.map((p) => p.take.category)).toEqual(['Downed']);
    expect(dir.log.filter((l) => l.result === 'superseded').map((l) => l.category).sort()).toEqual(['Grenade', 'Reload']);
  });

  it('um fôlego entre falas de mesma prioridade ou menor', () => {
    const { clock, say } = setup(fullLibrary(), 1);
    say(ME, 'Grenade');
    clock.t += 1 + MIN_GAP / 2;
    expect(say(ME, 'Reload').result).toBe('gap');
    expect(say(ME, 'EpicWeapon').result).toBe('played');
    clock.t += 1 + MIN_GAP + 0.01;
    expect(say(ME, 'Reload').result).toBe('played');
  });

  it('recargas seguidas não falam em toda recarga', () => {
    const { clock, player, say } = setup(fullLibrary(), 1.2);
    const results: string[] = [];
    for (let i = 0; i < 10; i++) { results.push(say(ME, 'Reload').result); clock.t += 2; }
    const played = results.filter((r) => r === 'played').length;
    expect(played).toBeGreaterThanOrEqual(3);
    expect(played).toBeLessThanOrEqual(4);
    for (let i = 1; i < player.played.length; i++) expect(player.played[i].at - player.played[i - 1].at).toBeGreaterThanOrEqual(CATEGORY_RULES.Reload.cooldown);
  });

  it('cada jogador tem a própria voz e o próprio turno; a lendária soa mais alta que a épica', () => {
    const { player, say } = setup(fullLibrary(['padrao', 'vega', 'kade']));
    say(ME, 'EpicWeapon');
    say(ALLY(2), 'LegendaryWeapon');
    expect(player.played.map((p) => [p.sp.key, p.take.voice, p.take.category])).toEqual([['p1', 'kade', 'EpicWeapon'], ['p2', 'vega', 'LegendaryWeapon']]);
    expect(player.played[1].gainDb).toBeGreaterThan(player.played[0].gainDb);
  });

  it(`no máximo ${MAX_SPEAKERS} gritando juntos; o jogador local sempre passa`, () => {
    const { dir, player, say } = setup();
    for (let i = 2; i < 2 + MAX_SPEAKERS + 1; i++) dir.request(ALLY(i), 'Downed');
    dir.flush();
    expect(player.played).toHaveLength(MAX_SPEAKERS);
    expect(dir.log.filter((l) => l.result === 'crowd')).toHaveLength(1);
    // the local player's own shout is never refused for lack of room
    expect(say(ME, 'Grenade').result).toBe('played');
    expect(player.played).toHaveLength(MAX_SPEAKERS + 1);
  });

  it('sem gravações: não toca nada e não quebra; gravação ainda carregando é pedida e pulada', () => {
    const empty = setup(new VoiceLibrary());
    expect(empty.say(ME, 'Downed').result).toBe('missing');
    expect(empty.player.played).toHaveLength(0);
    const s = setup();
    s.player.readyAll = false;
    expect(s.say(ME, 'Grenade').result).toBe('loading');
    expect(s.player.loaded.size).toBe(3);
    expect(s.say(ME, 'Grenade').result).toBe('played');
  });

  it('gravação que termina de carregar logo depois ainda fala; depois do prazo, desiste (nunca fala atrasado)', () => {
    const s = setup();
    s.player.readyAll = false;
    s.player.load = () => {}; // still decoding
    expect(s.say(ME, 'Downed').result).toBe('loading');
    s.clock.t += 0.1; s.dir.flush();
    expect(s.dir.log.at(-1)!.result).toBe('loading');
    s.player.readyAll = true; // decoded
    s.clock.t += 0.1; s.dir.flush();
    expect(s.dir.log.at(-1)).toMatchObject({ result: 'played', category: 'Downed' });
    // too late: given up
    const t = setup();
    t.player.readyAll = false; t.player.load = () => {};
    t.say(ME, 'Grenade');
    for (let i = 0; i < 10; i++) { t.clock.t += 0.1; t.dir.flush(); }
    t.player.readyAll = true;
    t.clock.t += 0.1; t.dir.flush();
    expect(t.player.played).toHaveLength(0);
    expect(t.dir.log.filter((l) => l.result === 'loading').length).toBeLessThanOrEqual(5);
  });

  it('desligado nas configurações: nenhuma fala', () => {
    const { dir, say, player } = setup();
    dir.enabled = false;
    for (const c of VOICE_CATEGORIES) say(ME, c);
    expect(player.played).toHaveLength(0);
  });

  it('silenciar corta quem está falando (saiu da partida)', () => {
    const { dir, say, player } = setup();
    say(ALLY(2), 'Downed');
    dir.silence('p2');
    expect(player.stopped).toHaveLength(1);
    expect(dir.speaking('p2')).toBeNull();
  });
});

// ------------------------------------------------------------------ server events
function makeSim(n = 1) {
  return new Simulation({ seed: 'voz', economy: 'individual', difficulty: 'normal' }, Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + (i + 1), character: 'kade' as const })));
}
function evs(sim: Simulation, fn: () => void) { sim.snapshot(); fn(); return sim.snapshot().ev; }
function run(sim: Simulation, s: number) { for (let t = 0; t < s / TICK_DT; t++) sim.step(TICK_DT); }

describe('falas: eventos do servidor que disparam as falas', () => {
  it('recarga: um evento por recarga aceita; nada com pente cheio, sem reserva ou já recarregando', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const w = p.weapons[p.slot];
    const count = (e: ReturnType<typeof evs>) => e.filter((x) => x.e === 'reload').length;
    expect(count(evs(sim, () => sim.handle(1, { t: 'reload' })))).toBe(0); // full magazine
    w.mag = 1;
    expect(evs(sim, () => sim.handle(1, { t: 'reload' })).filter((x) => x.e === 'reload')).toEqual([{ e: 'reload', p: 1 }]);
    expect(count(evs(sim, () => { sim.handle(1, { t: 'reload' }); sim.handle(1, { t: 'reload' }); }))).toBe(0); // already reloading
    // the reload completes with no further event
    const after = evs(sim, () => run(sim, 4));
    expect(count(after)).toBe(0);
    expect(w.mag).toBeGreaterThan(1);
    w.mag = 0; w.reserve = 0;
    expect(count(evs(sim, () => sim.handle(1, { t: 'reload' })))).toBe(0); // nothing to load
  });

  it('granada: um evento por lançamento; sem granadas, nada', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const throwIt = () => sim.handle(1, { t: 'grenade', ox: p.x, oy: p.y + sim.eyeHeight(p), oz: p.z, dx: 0, dy: 0, dz: -1 });
    expect(evs(sim, throwIt).filter((x) => x.e === 'throw')).toEqual([{ e: 'throw', p: 1 }]);
    p.grenades = 0; p.nextGrenade = 0;
    expect(evs(sim, throwIt).filter((x) => x.e === 'throw')).toHaveLength(0);
  });

  it('queda: um evento ao cair; ficar no chão, ser reanimado ou começar a reanimação não repetem', () => {
    const sim = makeSim(2);
    const a = sim.players.get(1)!, b = sim.players.get(2)!;
    const downs = evs(sim, () => { sim.damagePlayer(a, 9999, a.x, a.z); sim.damagePlayer(a, 9999, a.x, a.z); });
    expect(downs.filter((x) => x.e === 'down')).toEqual([{ e: 'down', p: 1 }]);
    expect(a.state).toBe(PS_DOWNED);
    b.x = a.x + 0.5; b.z = a.z; b.y = a.y;
    const later = evs(sim, () => { sim.handle(2, { t: 'revive', target: 1 }); run(sim, 1); });
    expect(later.filter((x) => x.e === 'down')).toHaveLength(0);
    const rev = evs(sim, () => sim.revive(a, b));
    expect(rev.filter((x) => x.e === 'down')).toHaveLength(0);
  });

  it('caixa: o evento traz a arma, e a raridade dela decide a comemoração', () => {
    const sim = makeSim();
    const p = sim.players.get(1)!;
    const spot = sim.map.boxSpots[sim.box.spot];
    sim.zoneOpen.add(sim.map.zoneOfRoom[spot.room]);
    p.x = spot.useX; p.z = spot.useZ; p.y = sim.world.floorAt(p.x, p.z);
    const take = (weapon: string): ReturnType<typeof evs> => {
      sim.box.state = BOX_OFFER; sim.box.owner = 1; sim.box.weapon = weapon;
      return evs(sim, () => sim.handle(1, { t: 'use', kind: 'box', id: sim.box.spot })).filter((x) => x.e === 'buy');
    };
    const rarityOf = (id: string) => WEAPONS[id].rarity;
    for (const r of ['legendary', 'epic', 'rare', 'common'] as const) {
      const id = Object.values(WEAPONS).find((w) => w.rarity === r && w.boxWeight > 0 && !w.exclusive && w.category !== 'pistol' && !p.weapons.some((q) => q.id === w.id))!.id;
      const e = take(id);
      expect(e).toEqual([{ e: 'buy', p: 1, what: 'box', item: id }]);
      expect(rarityOf(id)).toBe(r);
    }
  });
});
