import { partCapsule } from '../shared/sim/combat';
import './styles.css';
import { CHARACTERS, MAX_PLAYERS, type CharacterId } from '../shared/constants';
import type { LobbyPlayer, MatchSettings, ServerMsg } from '../shared/protocol';
import { randomSeedString } from '../shared/rng';
import { audio } from './audio/Audio';
import { OVER_TRACK, music } from './audio/Music';
import { Game, type MatchStats } from './game/Game';
import { LocalTransport, WsTransport, type Transport } from './net/transport';
import { survivorPortraits } from './render/portraits';
import { DEFAULT_PREFS, loadPrefs, loadRecords, savePrefs, saveRecord, type UserPrefs } from './prefs';
import { ARSENAL_IDS, loadArsenal } from './arsenal';
import { EXPANSION_IDS, FAMILY_LABEL, PISTOL_IDS, RARITY_COLOR, RARITY_LABEL, REVOLVER_IDS, SCRAP_IDS, WEAPONS, startingWeapon, type WeaponFamily } from '../shared/weapons';
import { WALLBUY_SCRAP_EARLY, WALLBUY_SCRAP_SLOTS } from '../shared/mapgen';
import type { WeaponPreview } from './render/weaponPreview';
import { DEFAULT_MAP, MAP_INFO, isMapId, mapIdOf, type MapId } from '../shared/maps';
import { bindMapCards, mapCards } from './mapPreview';
import { QUALITY_LABELS } from './render/gfx';
import { Benchmark, benchModes } from './game/benchmark';

const MAP_KEY = 'ap.map';
const savedMap = (): MapId => { try { const v = localStorage.getItem(MAP_KEY); return isMapId(v) ? v : DEFAULT_MAP; } catch { return DEFAULT_MAP; } };

type Screen = 'main' | 'arsenal' | 'create' | 'solo' | 'join' | 'lobby' | 'settings' | 'controls' | 'loading' | 'pause' | 'over' | 'none';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** Character badge: the survivor's low-poly portrait over its colours (initial as a fallback). */
const badge = (c: (typeof CHARACTERS)[number], cls = '') => {
  const img = survivorPortraits()[c.id];
  return `<span class="char-swatch ${cls}" style="background:linear-gradient(160deg, ${hex(c.color)}, ${hex(c.accent)})">${img ? `<img src="${img}" alt="${c.name}">` : `<b>${c.name[0]}</b>`}</span>`;
};

interface LobbyState { code: string; host: number; you: number; players: LobbyPlayer[]; settings: MatchSettings }

class App {
  prefs: UserPrefs = loadPrefs();
  private ui = $('#ui');
  private gameRoot = $('#game');
  private screen: Screen = 'main';
  private prevScreen: Screen = 'main';
  private game: Game | null = null;
  private transport: Transport | null = null;
  private lobby: LobbyState | null = null;
  /** the map picked last (room creation and solo start with it) */
  private mapPick: MapId = savedMap();
  private soloSettings: MatchSettings = { seed: randomSeedString(), economy: 'individual', difficulty: 'normal', map: this.mapPick };
  private lastStats: MatchStats | null = null;
  private pendingJoin = '';
  private preview: WeaponPreview | null = null;
  private arsenalPick = 'drifter';

  constructor() {
    const params = new URLSearchParams(location.search);
    const room = params.get('room');
    if (room) this.pendingJoin = room.toUpperCase().slice(0, 8);
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement && this.screen === 'none') { this.ui.innerHTML = ''; this.ui.className = 'ui hidden'; }
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.screen === 'pause' && this.game) { e.preventDefault(); this.resume(); }
    });
    // Soundtrack: browsers only allow audio after a user gesture, so the AudioContext is created on the
    // first click / key press anywhere; the music then starts with the mood of the current screen.
    music.setVolume(this.prefs.soundtrack, this.prefs.soundtrackMuted);
    const unlock = () => {
      audio.init();
      if (audio.ctx && audio.ctx.state !== 'suspended') { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    const ars = params.get('arsenal');
    if (ars && WEAPONS[ars]) this.arsenalPick = ars;
    this.show(this.pendingJoin ? 'join' : ars ? 'arsenal' : 'main');
    // automation hook for tests: ?autostart=SEED starts a solo match immediately
    // ?bench=1: graphics benchmark in a solo match (see game/benchmark.ts)
    if (params.get('bench')) this.bench = { modes: benchModes(params.get('benchModes'), this.prefs.quality), slice: Math.max(1, Math.min(30, Number(params.get('benchSlice')) || 2.5)) };
    const auto = params.get('autostart') ?? (this.bench ? 'BENCH' : null);
    const autoMap = params.get('map');
    if (isMapId(autoMap)) this.soloSettings.map = autoMap;
    if (auto) {
      this.soloSettings.seed = auto; this.startSolo();
      (window as unknown as { __dbg: unknown }).__dbg = { partCapsule };
    }
    (window as unknown as { __app: App }).__app = this;
  }

  get currentGame() { return this.game; }
  private bench: { modes: number[]; slice: number; run?: Benchmark } | null = null;
  get benchmark() { return this.bench?.run ?? null; }
  /** the music director (used by the automated browser checks) */
  get music() { return music; }

  // ----------------------------------------------------------------- screens
  show(s: Screen): void {
    if (s !== 'settings' && s !== 'controls') this.prevScreen = s;
    this.screen = s;
    if (s !== 'arsenal' && this.preview) { this.preview.dispose(); this.preview = null; }
    this.syncMusic(s);
    this.ui.className = 'ui ' + (s === 'none' ? 'hidden' : s === 'pause' || s === 'over' || s === 'loading' ? 'overlay' : 'menu');
    switch (s) {
      case 'main': return this.renderMain();
      case 'arsenal': return this.renderArsenal();
      case 'create': return this.renderCreate();
      case 'solo': return this.renderSolo();
      case 'join': return this.renderJoin();
      case 'lobby': return this.renderLobby();
      case 'settings': return this.renderSettings();
      case 'controls': return this.renderControls();
      case 'loading': this.ui.innerHTML = `<div class="panel center"><div class="loader"></div><h2>Gerando instalação</h2><p class="muted">Construindo mapa procedural, texturas e criaturas...</p></div>`; return;
      case 'pause': return this.renderPause();
      case 'over': return this.renderOver();
      case 'none': this.ui.innerHTML = ''; return;
    }
  }

  /**
   * Menu-side music: main menu, lobby, settings and results play the menu track; the loading screen fades
   * it out as a match begins. During a match the Game drives the music by round and phase.
   */
  private syncMusic(s: Screen) {
    if (this.game) return;
    if (s === 'loading') { music.loading(); return; }
    if (s === 'none' || s === 'pause') return;
    // the results keep the game-over dance track; the menu track comes back when leaving them
    if (s === 'over' && music.current === OVER_TRACK) return;
    const back = this.musicAfterMatch;
    this.musicAfterMatch = false;
    // back from a match: the piece starts over (after the results stinger on the results screen)
    music.menu(back ? { restart: true, delay: s === 'over' ? 3 : 0 } : {});
  }
  private musicAfterMatch = false;

  private toast(msg: string, bad = true) {
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  private charPicker(selected: CharacterId, taken: CharacterId[] = []) {
    return `<div class="chars">${CHARACTERS.map((c) => `
      <button class="char ${c.id === selected ? 'sel' : ''}" data-char="${c.id}" ${taken.includes(c.id) && c.id !== selected ? 'data-taken="1"' : ''}>
        ${badge(c)}
        <span class="char-name">${c.name}</span><span class="char-role">${c.role}</span>
      </button>`).join('')}</div>`;
  }

  private bindChars(onPick: (c: CharacterId) => void) {
    this.ui.querySelectorAll<HTMLButtonElement>('[data-char]').forEach((b) => (b.onclick = () => onPick(b.dataset.char as CharacterId)));
  }

  private renderMain() {
    const rec = loadRecords();
    this.ui.innerHTML = `
      <div class="title-wrap">
        <h1 class="title">APOCALYPSE<span>PROTOCOL</span></h1>
        <p class="tag">Sobrevivência cooperativa em rodadas infinitas</p>
      </div>
      <div class="panel main-panel">
        <label class="field"><span>Nome</span><input id="name" maxlength="16" value="${esc(this.prefs.name)}"></label>
        <div class="field"><span>Sobrevivente</span>${this.charPicker(this.prefs.character)}</div>
        <div class="btns">
          <button class="btn primary" id="b-solo">Jogar Solo</button>
          <button class="btn" id="b-create">Criar Sala Online</button>
          <button class="btn" id="b-join">Entrar com Código</button>
          <div class="row"><button class="btn small" id="b-arsenal">Arsenal</button><button class="btn small" id="b-settings">Configurações</button><button class="btn small" id="b-controls">Controles</button></div>
        </div>
        <p class="muted rec">${rec.games ? `Recorde: rodada <b>${rec.bestRound}</b> · ${rec.bestKills} abates · ${rec.games} partidas` : 'Nenhuma partida registrada ainda'}</p>
      </div>`;
    const name = $<HTMLInputElement>('#name', this.ui);
    name.oninput = () => { this.prefs.name = name.value.trim().slice(0, 16) || 'Sobrevivente'; savePrefs(this.prefs); };
    this.bindChars((c) => { this.prefs.character = c; savePrefs(this.prefs); this.renderMain(); });
    $('#b-solo', this.ui).onclick = () => this.show('solo');
    $('#b-create', this.ui).onclick = () => this.show('create');
    $('#b-join', this.ui).onclick = () => this.show('join');
    $('#b-settings', this.ui).onclick = () => this.show('settings');
    $('#b-controls', this.ui).onclick = () => this.show('controls');
    $('#b-arsenal', this.ui).onclick = () => this.show('arsenal');
  }

  /** Weapon collection (sidearms and the expansion families): 3D turntable, rarity, how each one is obtained, stats and what was unlocked. */
  private renderArsenal() {
    const ars = loadArsenal();
    const pick = ARSENAL_IDS.includes(this.arsenalPick) ? this.arsenalPick : ARSENAL_IDS[0];
    const d = WEAPONS[pick];
    const e = ars[pick];
    const revolver = (REVOLVER_IDS as readonly string[]).includes(pick);
    const ownerOf = (id: string) => { const w = WEAPONS[id]; return w.exclusive ? CHARACTERS.find((c) => c.id === w.exclusive) ?? null : null; };
    const starterOf = (id: string) => CHARACTERS.find((c) => startingWeapon(c.id) === id) ?? null;
    const owner = ownerOf(pick), starter = starterOf(pick);
    const scrap = (SCRAP_IDS as readonly string[]).includes(pick);
    const expansion = scrap || (EXPANSION_IDS as readonly string[]).includes(pick);
    const onWall = !!d.wallCost && !d.boxOnly;
    const rule = scrap
      ? `Arma comum de <b>parede</b> por ${d.wallCost} pontos${d.wallRound ? `, à venda a partir da <b>rodada ${d.wallRound}</b>` : ', à venda desde a primeira rodada'}. Cada mapa pendura ${WALLBUY_SCRAP_SLOTS} das ${SCRAP_IDS.length} armas de sucata nas primeiras salas (${WALLBUY_SCRAP_EARLY} delas baratas, na sala inicial). Não sai da Caixa Misteriosa.`
        + (d.shock ? ` Descarga elétrica que salta para mais um alvo e deixa os zumbis lentos por ${d.shock.dur} s.` : '')
        + (d.projectile?.cloud ? ` Cada cápsula estoura numa nuvem de tinta que cega os zumbis por alguns segundos.` : '')
        + (d.projectile?.knock ? ` O impacto derruba zumbis comuns.` : '')
        + (d.projectile?.kind === 'bottle' ? ` Foguetes instáveis: explodem em área (raio ${d.projectile.radius} m).` : '')
      : expansion
      ? `Somente na <b>Caixa Misteriosa</b>: armas raras, épicas e lendárias não são vendidas nas paredes nem em lojas.`
      + (d.projectile?.kind === 'rocket' ? ` Dano explosivo em área (raio ${d.projectile.radius} m), que também atinge quem dispara de perto; só ${d.mag + d.reserve} foguetes.` : '')
      : owner
      ? `Arma inicial exclusiva de <b>${owner.name}</b>. Nenhum outro sobrevivente pode obtê-la, recebê-la ou usá-la; não aparece na Caixa Misteriosa nem nas paredes.`
      : onWall ? `Vendida na <b>parede de armas</b> por ${d.wallCost} pontos (toda partida tem uma${d.rarity === 'uncommon' ? ', numa sala atrás de pelo menos duas portas' : ''}). Não sai da Caixa Misteriosa.`
      : starter ? `Arma inicial de <b>${starter.name}</b>. Os demais sobreviventes só a encontram na <b>Caixa Misteriosa</b>; não é vendida nas paredes.`
      : `Somente na <b>Caixa Misteriosa</b>. Não é vendida nas paredes nem em lojas.`;
    const date = (t: number) => new Date(t).toLocaleDateString('pt-BR');
    const from = { box: 'Caixa Misteriosa', character: 'arma do personagem', wall: 'parede de armas' } as const;
    const lockHint = scrap ? 'compre na parede de armas' : expansion ? 'ainda não saiu da caixa' : owner ? `jogue uma partida com ${owner.name}` : onWall ? 'compre na parede de armas' : starter ? `jogue com ${starter.name} ou tire da caixa` : 'ainda não saiu da caixa';
    const status = e
      ? `<span class="ars-ok">Desbloqueado</span> em ${date(e.first)} · obtido ${e.count}× (${from[e.source]})`
      : `<span class="ars-lock">Bloqueado</span> · ${lockHint}`;
    // bars are scaled against the line the weapon belongs to (sidearms or the expansion)
    const line = (scrap ? SCRAP_IDS : expansion ? EXPANSION_IDS : [...REVOLVER_IDS, ...PISTOL_IDS]).map((id) => WEAPONS[id]);
    const top = (f: (w: typeof d) => number) => Math.max(...line.map(f));
    const acc = Math.round(100 * (1 - Math.min(1, d.spread / (expansion ? top((w) => w.spread) * 1.15 : 0.03))));
    const fullReload = (w: typeof d) => (w.shellReload ? w.shellReload * w.mag : w.reload);
    const stat = (label: string, v: number, max: number, txt: string) => `<div class="ars-stat"><span>${label}</span><i><b style="width:${Math.round(Math.max(0.03, Math.min(1, v / max)) * 100)}%"></b></i><em>${txt}</em></div>`;
    const tabs = (ids: readonly string[]) => ids.map((id) => {
      const w = WEAPONS[id], who = ownerOf(id) ?? starterOf(id);
      return `<button class="ars-tab ${id === pick ? 'sel' : ''} ${ars[id] ? '' : 'locked'}" data-rev="${id}" style="--rc:${RARITY_COLOR[w.rarity]}"><b>${w.name}</b><small>${RARITY_LABEL[w.rarity]}${who ? ' · ' + who.name : ''}</small></button>`;
    }).join('');
    this.ui.innerHTML = `
      <div class="panel wide arsenal">
        <h2>Arsenal</h2>
        <div class="ars-groups">
          <h3 class="ars-group">Revólveres</h3>
          <div class="ars-tabs">${tabs(REVOLVER_IDS)}</div>
          <h3 class="ars-group">Pistolas</h3>
          <div class="ars-tabs">${tabs(PISTOL_IDS)}</div>
          ${(Object.keys(FAMILY_LABEL) as WeaponFamily[]).filter((f) => f !== 'scrap').map((f) => `<h3 class="ars-group">${FAMILY_LABEL[f]}</h3><div class="ars-tabs">${tabs(EXPANSION_IDS.filter((id) => WEAPONS[id].family === f))}</div>`).join('')}
          <h3 class="ars-group">${FAMILY_LABEL.scrap}</h3>
          <div class="ars-tabs">${tabs(SCRAP_IDS)}</div>
        </div>
        <div class="ars-body">
          <canvas class="ars-view" id="ars-view"></canvas>
          <div class="ars-info" style="--rc:${RARITY_COLOR[d.rarity]}">
            <div class="ars-name">${d.name}</div>
            <div class="ars-rarity">${RARITY_LABEL[d.rarity]}${owner ? ` · exclusiva de ${owner.name}` : ''} · ${expansion ? (d.family ? FAMILY_LABEL[d.family] : '') + (d.auto ? ' · automática' : '') : d.auto ? 'automática' : revolver ? 'revólver' : 'semiautomática'}</div>
            ${expansion ? `<p class="ars-variant">${d.variant ?? ''}<br><span class="muted">${d.caliber ?? ''}</span></p>` : ''}
            <p class="ars-rule">${rule}</p>
            ${stat('Dano', d.damage * d.pellets, expansion ? top((w) => w.damage * w.pellets) : 260, d.pellets > 1 ? `${d.pellets} × ${d.damage}` : d.projectile?.kind === 'rocket' ? `${d.damage} + ${d.projectile.splash} área` : String(d.damage))}
            ${stat('Cadência', d.rpm, expansion ? top((w) => w.rpm) : revolver ? 260 : 900, d.rpm + ' rpm')}
            ${stat('Precisão', acc, 100, acc + '%')}
            ${stat('Alcance', d.range, expansion ? top((w) => w.range) : 36, d.range + ' m')}
            ${stat(revolver ? 'Tambor' : 'Carregador', d.mag, expansion ? top((w) => w.mag) : revolver ? 8 : 20, d.mag + ' / ' + d.reserve)}
            ${expansion
              ? stat('Recarga', top(fullReload) * 1.1 - fullReload(d), top(fullReload) * 1.1, d.shellReload ? `${d.shellReload}s por cartucho` : d.reload + 's')
              : stat('Recarga', 3 - (d.shellReload ? d.shellReload * 4 : d.reload), 2, d.shellReload ? `${d.shellReload}s por bala` : d.reload + 's')}
            <p class="muted ars-status">${status}</p>
            <p class="muted">Arraste para girar.</p>
          </div>
        </div>
        <div class="row"><button class="btn" id="back">Voltar</button></div>
      </div>`;
    this.ui.querySelectorAll<HTMLButtonElement>('[data-rev]').forEach((b) => (b.onclick = () => { this.arsenalPick = b.dataset.rev!; this.renderArsenal(); }));
    $('#back', this.ui).onclick = () => this.show('main');
    this.ui.querySelector('.ars-tab.sel')?.scrollIntoView({ block: 'nearest' });
    const canvas = $<HTMLCanvasElement>('#ars-view', this.ui);
    this.preview?.dispose();
    this.preview = null;
    void import('./render/weaponPreview').then(({ WeaponPreview }) => {
      if (this.screen !== 'arsenal' || !canvas.isConnected) return;
      try { this.preview = new WeaponPreview(canvas); this.preview.show(pick); (window as unknown as { __preview: WeaponPreview }).__preview = this.preview; } catch { canvas.replaceWith(Object.assign(document.createElement('div'), { className: 'ars-view muted', textContent: 'Pré-visualização 3D indisponível (WebGL).' })); }
    });
  }

  private pickMap(id: MapId) {
    this.mapPick = id;
    try { localStorage.setItem(MAP_KEY, id); } catch { /* private mode */ }
  }

  /** "Criar Sala": the creator picks the map the room will be played on (the server validates it). */
  private renderCreate() {
    this.ui.innerHTML = `
      <div class="panel wide">
        <h2>Criar Sala</h2>
        <h3>Escolha o mapa</h3>
        ${mapCards(this.mapPick)}
        <p class="muted">O mapa escolhido vale para todos os jogadores da sala. Como anfitrião, você ainda pode trocá-lo no lobby antes de iniciar.</p>
        <div class="row end"><button class="btn" id="back">Voltar</button><button class="btn primary" id="go">Criar Sala · ${esc(MAP_INFO[this.mapPick].name)}</button></div>
      </div>`;
    bindMapCards(this.ui, (id) => { this.pickMap(id); this.renderCreate(); }, () => { if (this.screen === 'create') this.renderCreate(); });
    $('#back', this.ui).onclick = () => this.show('main');
    $('#go', this.ui).onclick = () => this.connect({ t: 'create', map: this.mapPick });
  }

  private renderSolo() {
    const s = this.soloSettings;
    const seedNow = () => $<HTMLInputElement>('#seed', this.ui)?.value ?? s.seed;
    this.ui.innerHTML = `
      <div class="panel wide">
        <h2>Partida Solo</h2>
        <h3>Mapa</h3>
        ${mapCards(this.mapPick, false, true)}
        <label class="field"><span>Semente do mapa</span><div class="row"><input id="seed" maxlength="24" value="${esc(s.seed)}"><button class="btn small" id="rnd">Aleatória</button></div></label>
        <label class="field"><span>Dificuldade</span><select id="diff"><option value="normal">Normal</option><option value="hard" ${s.difficulty === 'hard' ? 'selected' : ''}>Difícil (zumbis 8% mais rápidos e 15% mais resistentes, +30% de dano recebido)</option></select></label>
        <p class="muted">A mesma semente sempre gera o mesmo mapa. Compartilhe para desafiar amigos.</p>
        <div class="row"><button class="btn" id="back">Voltar</button><button class="btn primary" id="go">Começar</button></div>
      </div>`;
    const seed = $<HTMLInputElement>('#seed', this.ui);
    const keep = () => { s.seed = seedNow(); s.difficulty = $<HTMLSelectElement>('#diff', this.ui).value === 'hard' ? 'hard' : 'normal'; };
    bindMapCards(this.ui, (id) => { keep(); this.pickMap(id); this.renderSolo(); }, () => { if (this.screen === 'solo') { keep(); this.renderSolo(); } });
    $('#rnd', this.ui).onclick = () => { seed.value = randomSeedString(); };
    $('#back', this.ui).onclick = () => this.show('main');
    $('#go', this.ui).onclick = () => {
      const v = seed.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || randomSeedString();
      this.soloSettings = { seed: v, economy: 'individual', difficulty: $<HTMLSelectElement>('#diff', this.ui).value === 'hard' ? 'hard' : 'normal', map: this.mapPick };
      this.startSolo();
    };
  }

  private renderJoin() {
    this.ui.innerHTML = `
      <div class="panel">
        <h2>Entrar em Sala</h2>
        <label class="field"><span>Código da sala</span><input id="code" class="code-input" maxlength="8" value="${esc(this.pendingJoin)}" placeholder="ABCDE"></label>
        <label class="field"><span>Nome</span><input id="name" maxlength="16" value="${esc(this.prefs.name)}"></label>
        <div class="row"><button class="btn" id="back">Voltar</button><button class="btn primary" id="go">Entrar</button></div>
      </div>`;
    $('#back', this.ui).onclick = () => { this.pendingJoin = ''; history.replaceState(null, '', location.pathname); this.show('main'); };
    $('#go', this.ui).onclick = () => {
      const code = $<HTMLInputElement>('#code', this.ui).value.trim().toUpperCase();
      const nm = $<HTMLInputElement>('#name', this.ui).value.trim().slice(0, 16);
      if (nm) { this.prefs.name = nm; savePrefs(this.prefs); }
      if (!/^[A-Z0-9]{4,8}$/.test(code)) return this.toast('Código inválido');
      this.connect({ t: 'join', code });
    };
  }

  private renderLobby(): void {
    const L = this.lobby;
    if (!L) return this.show('main');
    const isHost = L.you === L.host;
    const me = L.players.find((p) => p.id === L.you);
    const allReady = L.players.every((p) => p.id === L.host || p.ready);
    const link = `${location.origin}${location.pathname}?room=${L.code}`;
    const slots = Array.from({ length: MAX_PLAYERS }, (_, i) => L.players[i]);
    this.ui.innerHTML = `
      <div class="panel wide">
        <div class="lobby-head">
          <div><span class="muted">SALA</span><div class="code">${L.code}</div></div>
          <div class="row"><button class="btn small" id="copy">Copiar convite</button><button class="btn small" id="copycode">Copiar código</button></div>
        </div>
        <div class="lobby-grid">
          <div>
            <h3>Equipe (${L.players.length}/${MAX_PLAYERS})</h3>
            <ul class="plist">${slots.map((p) => {
              if (!p) return `<li class="empty">Aguardando jogador...</li>`;
              const c = CHARACTERS.find((q) => q.id === p.character)!;
              return `<li>${badge(c, 'sm')}
                <span class="pname">${esc(p.name)}${p.id === L.you ? ' <small>(você)</small>' : ''}</span>
                <span class="prole">${c.name} · ${c.role}</span>
                <span class="pstate ${p.id === L.host ? 'host' : p.ready ? 'ready' : ''}">${p.id === L.host ? 'ANFITRIÃO' : p.ready ? 'PRONTO' : 'NÃO PRONTO'}</span></li>`;
            }).join('')}</ul>
            <h3>Seu sobrevivente</h3>
            ${this.charPicker(me?.character ?? this.prefs.character)}
          </div>
          <div>
            <h3>Configurações da partida</h3>
            <div class="field"><span>Mapa <b>${esc(MAP_INFO[mapIdOf(L.settings)].name)}</b></span>${mapCards(mapIdOf(L.settings), !isHost, true)}</div>
            <label class="field"><span>Semente do mapa</span><div class="row"><input id="seed" maxlength="24" value="${esc(L.settings.seed)}" ${isHost ? '' : 'disabled'}>${isHost ? '<button class="btn small" id="rnd">Aleatória</button>' : ''}</div></label>
            <label class="field"><span>Economia</span><select id="eco" ${isHost ? '' : 'disabled'}><option value="individual">Pontos individuais</option><option value="shared" ${L.settings.economy === 'shared' ? 'selected' : ''}>Pontos compartilhados</option></select></label>
            <label class="field"><span>Dificuldade</span><select id="diff" ${isHost ? '' : 'disabled'}><option value="normal">Normal</option><option value="hard" ${L.settings.difficulty === 'hard' ? 'selected' : ''}>Difícil</option></select></label>
            <p class="muted">${isHost ? 'Você é o anfitrião. Inicie quando todos estiverem prontos.' : 'Somente o anfitrião altera as configurações.'}</p>
          </div>
        </div>
        <div class="row end">
          <button class="btn" id="leave">Sair da sala</button>
          ${isHost ? `<button class="btn primary" id="start" ${allReady ? '' : 'disabled'}>${allReady ? 'Iniciar partida' : 'Aguardando prontos...'}</button>`
            : `<button class="btn primary" id="ready">${me?.ready ? 'Cancelar pronto' : 'Estou pronto'}</button>`}
        </div>
      </div>`;
    const copy = (text: string, ok: string) => {
      navigator.clipboard?.writeText(text).then(() => this.toast(ok, false), () => this.toast(text, false));
    };
    $('#copy', this.ui).onclick = () => copy(link, 'Link de convite copiado');
    $('#copycode', this.ui).onclick = () => copy(L.code, 'Código copiado');
    this.bindChars((c) => { this.prefs.character = c; savePrefs(this.prefs); this.transport?.send({ t: 'lobby', character: c }); });
    $('#leave', this.ui).onclick = () => this.leaveOnline();
    if (isHost) {
      const sendSettings = (map: MapId = mapIdOf(L.settings)) => this.transport?.send({ t: 'settings', settings: {
        map,
        seed: $<HTMLInputElement>('#seed', this.ui).value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24),
        economy: $<HTMLSelectElement>('#eco', this.ui).value === 'shared' ? 'shared' : 'individual',
        difficulty: $<HTMLSelectElement>('#diff', this.ui).value === 'hard' ? 'hard' : 'normal',
      } });
      $('#seed', this.ui).onchange = () => sendSettings();
      $('#eco', this.ui).onchange = () => sendSettings();
      $('#diff', this.ui).onchange = () => sendSettings();
      bindMapCards(this.ui, (id) => { this.pickMap(id); sendSettings(id); }, () => { if (this.screen === 'lobby') this.renderLobby(); });
      $('#rnd', this.ui).onclick = () => { $<HTMLInputElement>('#seed', this.ui).value = randomSeedString(); sendSettings(); };
      $('#start', this.ui).onclick = () => this.transport?.send({ t: 'start' });
    } else {
      bindMapCards(this.ui, () => {}, () => { if (this.screen === 'lobby') this.renderLobby(); });
      $('#ready', this.ui).onclick = () => this.transport?.send({ t: 'lobby', ready: !me?.ready });
    }
  }

  private renderSettings() {
    const p = this.prefs;
    this.ui.innerHTML = `
      <div class="panel">
        <h2>Configurações</h2>
        <label class="field"><span>Sensibilidade do mouse <b id="v-sens">${p.sensitivity.toFixed(2)}</b></span><input type="range" id="sens" min="0.2" max="3" step="0.05" value="${p.sensitivity}"></label>
        <label class="field"><span>Campo de visão <b id="v-fov">${p.fov}°</b></span><input type="range" id="fov" min="65" max="105" step="1" value="${p.fov}"></label>
        <label class="field"><span>Volume geral <b id="v-vol">${Math.round(p.volume * 100)}%</b></span><input type="range" id="vol" min="0" max="1" step="0.05" value="${p.volume}"></label>
        <label class="field"><span>Trilha sonora <b id="v-ost">${Math.round(p.soundtrack * 100)}%</b></span><input type="range" id="ost" min="0" max="1" step="0.05" value="${p.soundtrack}" ${p.soundtrackMuted ? 'disabled' : ''}></label>
        <div class="row between"><label class="check"><input type="checkbox" id="ost-mute" ${p.soundtrackMuted ? 'checked' : ''}> Silenciar trilha sonora</label><button class="btn small" id="ost-reset" type="button">Restaurar volume padrão</button></div>
        <label class="field"><span>Ambiente e vinhetas <b id="v-mus">${Math.round(p.music * 100)}%</b></span><input type="range" id="mus" min="0" max="1" step="0.05" value="${p.music}"></label>
        <label class="field"><span>Qualidade gráfica</span><select id="q">
          <option value="-1" ${p.quality === -1 ? 'selected' : ''}>Ultra Desempenho — Chromebooks e GPUs integradas</option>
          <option value="0" ${p.quality === 0 ? 'selected' : ''}>Baixa — máximo desempenho</option>
          <option value="1" ${p.quality === 1 ? 'selected' : ''}>Média — bloom e volumétricos</option>
          <option value="2" ${p.quality === 2 ? 'selected' : ''}>Alta — sombras, MSAA, mais luzes</option></select>
          <small class="field-desc" id="q-desc">${QUALITY_LABELS[p.quality]?.desc ?? ''}</small></label>
        <label class="check"><input type="checkbox" id="inv" ${p.invertY ? 'checked' : ''}> Inverter eixo Y</label>
        <label class="check"><input type="checkbox" id="tads" ${p.toggleAds ? 'checked' : ''}> Mirar alterna (em vez de segurar)</label>
        <label class="check"><input type="checkbox" id="fps" ${p.showFps ? 'checked' : ''}> Mostrar FPS e latência</label>
        <div class="row end"><button class="btn primary" id="back">Salvar e voltar</button></div>
      </div>`;
    const bind = (id: string, label: string, fmt: (v: number) => string, set: (v: number) => void) => {
      const i = $<HTMLInputElement>('#' + id, this.ui);
      i.oninput = () => { const v = parseFloat(i.value); set(v); $('#' + label, this.ui).textContent = fmt(v); this.applyPrefs(); };
    };
    bind('sens', 'v-sens', (v) => v.toFixed(2), (v) => (p.sensitivity = v));
    bind('fov', 'v-fov', (v) => v + '°', (v) => (p.fov = v));
    bind('vol', 'v-vol', (v) => Math.round(v * 100) + '%', (v) => (p.volume = v));
    bind('mus', 'v-mus', (v) => Math.round(v * 100) + '%', (v) => (p.music = v));
    bind('ost', 'v-ost', (v) => Math.round(v * 100) + '%', (v) => (p.soundtrack = v));
    const ost = $<HTMLInputElement>('#ost', this.ui), mute = $<HTMLInputElement>('#ost-mute', this.ui);
    mute.onchange = () => { p.soundtrackMuted = mute.checked; ost.disabled = mute.checked; this.applyPrefs(); };
    $('#ost-reset', this.ui).onclick = () => {
      p.soundtrack = DEFAULT_PREFS.soundtrack; p.soundtrackMuted = false;
      ost.value = String(p.soundtrack); ost.disabled = false; mute.checked = false;
      $('#v-ost', this.ui).textContent = Math.round(p.soundtrack * 100) + '%';
      this.applyPrefs();
    };
    $<HTMLSelectElement>('#q', this.ui).onchange = (e) => {
      p.quality = parseInt((e.target as HTMLSelectElement).value, 10);
      $('#q-desc', this.ui).textContent = QUALITY_LABELS[p.quality]?.desc ?? '';
      this.applyPrefs();
    };
    $<HTMLInputElement>('#inv', this.ui).onchange = (e) => { p.invertY = (e.target as HTMLInputElement).checked; this.applyPrefs(); };
    $<HTMLInputElement>('#tads', this.ui).onchange = (e) => { p.toggleAds = (e.target as HTMLInputElement).checked; this.applyPrefs(); };
    $<HTMLInputElement>('#fps', this.ui).onchange = (e) => { p.showFps = (e.target as HTMLInputElement).checked; this.applyPrefs(); };
    $('#back', this.ui).onclick = () => this.show(this.prevScreen);
  }

  private applyPrefs() {
    savePrefs(this.prefs);
    this.game?.applyPrefs(this.prefs);
    audio.setVolume(this.prefs.volume, this.prefs.music);
    music.setVolume(this.prefs.soundtrack, this.prefs.soundtrackMuted);
  }

  private renderControls() {
    const rows: [string, string][] = [
      ['W A S D', 'Mover'], ['Mouse', 'Olhar'], ['Botão esquerdo', 'Atirar'], ['Botão direito', 'Mirar'], ['Shift', 'Correr'], ['Ctrl / C', 'Agachar'],
      ['Espaço', 'Pular'], ['R', 'Recarregar'], ['1 2 3 / Roda / Q', 'Trocar arma'], ['E', 'Interagir / comprar (segure para reanimar)'], ['V', 'Ataque corpo a corpo'], ['T', 'Inspecionar arma'],
      ['G', 'Granada'], ['F', 'Lanterna'], ['B', 'Dançar (toque: repete · segure: escolher no círculo)'], ['1 2 3', 'Escolher mutação (quando oferecida)'], ['Esc', 'Pausar / menu'],
    ];
    this.ui.innerHTML = `
      <div class="panel">
        <h2>Controles</h2>
        <table class="controls">${rows.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>
        <h3>Dicas</h3>
        <ul class="tips">
          <li>Gaste pontos para abrir passagens, comprar armas da parede e vantagens.</li>
          <li>A Caixa Misteriosa oferece armas raras. Após várias rodadas ela pode fugir.</li>
          <li>O Altar de Reforja aprimora a arma em 3 níveis.</li>
          <li>A cada 3 rodadas, escolha uma mutação. Elas acumulam.</li>
          <li>Paredes rachadas escondem uma sala secreta: atire ou exploda-as.</li>
          <li>Tiros na cabeça causam mais dano. Chefes têm núcleos fracos brilhantes.</li>
        </ul>
        <div class="row end"><button class="btn primary" id="back">Voltar</button></div>
      </div>`;
    $('#back', this.ui).onclick = () => this.show(this.prevScreen);
  }

  private renderPause() {
    const solo = this.transport?.local;
    const s = this.game?.latest;
    this.ui.innerHTML = `
      <div class="panel center">
        <h2>${solo ? 'Pausado' : 'Menu'}</h2>
        ${s ? `<p class="muted">Rodada ${s.round} · Semente <b>${esc(this.game!.map.seedText)}</b>${solo ? '' : ' · a partida continua online'}</p>` : ''}
        <div class="btns">
          <button class="btn primary" id="resume">Continuar</button>
          <button class="btn" id="settings">Configurações</button>
          <button class="btn" id="controls">Controles</button>
          <button class="btn danger" id="quit">${solo ? 'Abandonar partida' : 'Sair da sala'}</button>
        </div>
      </div>`;
    $('#resume', this.ui).onclick = () => this.resume();
    $('#settings', this.ui).onclick = () => this.show('settings');
    $('#controls', this.ui).onclick = () => this.show('controls');
    $('#quit', this.ui).onclick = () => { this.endGame(); if (this.transport && !this.transport.local) this.leaveOnline(); else this.show('main'); };
  }

  private renderOver(): void {
    const S = this.lastStats;
    if (!S) return this.show('main');
    const st = S.stats;
    const me = st.players.find((p) => p.id === S.you);
    const rec = saveRecord(st.round, me?.kills ?? 0);
    const mins = Math.floor(st.duration / 60), secs = Math.floor(st.duration % 60);
    const tot = st.players.reduce((a, p) => ({ kills: a.kills + p.kills, damage: a.damage + p.damage, earned: a.earned + p.earned, headshots: a.headshots + p.headshots }), { kills: 0, damage: 0, earned: 0, headshots: 0 });
    this.ui.innerHTML = `
      <div class="panel wide">
        <h1 class="over-title">VOCÊS SUCUMBIRAM</h1>
        <div class="over-round"><span>RODADA ALCANÇADA</span><b>${st.round}</b>${rec.newBest ? '<em>NOVO RECORDE!</em>' : ''}</div>
        <div class="over-sum">
          <div><b>${tot.kills}</b><span>Abates da equipe</span></div>
          <div><b>${Math.round(tot.damage).toLocaleString('pt-BR')}</b><span>Dano total</span></div>
          <div><b>${tot.earned.toLocaleString('pt-BR')}</b><span>Pontos ganhos</span></div>
          <div><b>${mins}:${String(secs).padStart(2, '0')}</b><span>Tempo sobrevivido</span></div>
        </div>
        <table class="stats">
          <tr><th>Jogador</th><th>Abates</th><th>Na cabeça</th><th>Dano</th><th>Pontos</th><th>Precisão</th><th>Quedas</th><th>Reanimações</th></tr>
          ${st.players.map((p) => `<tr class="${p.id === S.you ? 'me' : ''}"><td>${esc(p.name)}</td><td>${p.kills}</td><td>${p.headshots}</td><td>${Math.round(p.damage).toLocaleString('pt-BR')}</td><td>${p.earned.toLocaleString('pt-BR')}</td><td>${p.shots ? Math.round((p.hits / p.shots) * 100) : 0}%</td><td>${p.downs}</td><td>${p.revives}</td></tr>`).join('')}
        </table>
        <p class="muted">Semente: <b>${esc(st.seed)}</b> · Recorde pessoal: rodada ${rec.rec.bestRound}</p>
        <div class="row end">
          <button class="btn" id="menu">Menu principal</button>
          ${S.solo ? '<button class="btn" id="same">Mesma semente</button><button class="btn primary" id="again">Novo mapa</button>' : '<button class="btn primary" id="lobby">Voltar ao lobby</button>'}
        </div>
      </div>`;
    $('#menu', this.ui).onclick = () => { if (!S.solo) this.leaveOnline(); else this.show('main'); };
    if (S.solo) {
      $('#same', this.ui).onclick = () => this.startSolo();
      $('#again', this.ui).onclick = () => { this.soloSettings.seed = randomSeedString(); this.startSolo(); };
    } else {
      $('#lobby', this.ui).onclick = () => this.show(this.lobby ? 'lobby' : 'main');
    }
  }

  // ----------------------------------------------------------------- flow
  private route = (m: ServerMsg) => {
    switch (m.t) {
      case 'lobby':
        this.lobby = { code: m.code, host: m.host, you: m.you, players: m.players, settings: m.settings };
        this.pendingJoin = '';
        if (location.search) history.replaceState(null, '', location.pathname);
        if (!this.game && this.screen !== 'over' && this.screen !== 'settings' && this.screen !== 'controls') this.show('lobby');
        return;
      case 'start':
        this.beginMatch(m.settings, m.you, m.players.map((p) => ({ ...p })));
        return;
      case 'error':
        if (this.game) this.game.receive(m); else this.toast(m.msg);
        return;
      case 'left':
        this.endGame();
        this.toast(m.reason);
        this.show('main');
        return;
      default:
        this.game?.receive(m);
    }
  };

  private connect(first: { t: 'create'; map: MapId } | { t: 'join'; code: string }) {
    this.closeTransport();
    audio.init();
    const ws = new WsTransport();
    this.transport = ws;
    ws.onMessage = this.route;
    let opened = false;
    ws.onOpen = () => { opened = true; };
    ws.onClose = (reason) => {
      if (this.transport !== ws) return;
      this.endGame();
      this.transport = null;
      this.lobby = null;
      this.toast(opened ? reason : 'Servidor multiplayer indisponível. Inicie-o com "npm start" para jogar online.');
      this.show('main');
    };
    if (first.t === 'create') ws.send({ t: 'create', name: this.prefs.name, character: this.prefs.character, map: first.map });
    else ws.send({ t: 'join', code: first.code, name: this.prefs.name, character: this.prefs.character });
    this.ui.innerHTML = `<div class="panel center"><div class="loader"></div><h2>Conectando...</h2></div>`;
  }

  private leaveOnline() {
    this.endGame();
    if (this.transport && !this.transport.local) this.transport.send({ t: 'leave' });
    this.closeTransport();
    this.lobby = null;
    this.show('main');
  }

  private closeTransport() {
    const t = this.transport;
    this.transport = null;
    if (t) { t.onClose = null; t.close(); }
  }

  private startSolo() {
    this.endGame();
    this.closeTransport();
    audio.init();
    const lt = new LocalTransport(this.soloSettings, { id: 1, name: this.prefs.name, character: this.prefs.character });
    this.transport = lt;
    lt.onMessage = this.route;
    lt.start();
  }

  private beginMatch(settings: MatchSettings, you: number, players: { id: number; name: string; character: CharacterId }[]) {
    this.endGame();
    this.musicAfterMatch = true;
    this.show('loading');
    // let the loading screen paint before the heavy synchronous build
    setTimeout(() => {
      if (!this.transport) return;
      try {
        this.game = new Game({
          transport: this.transport, settings, you, players, prefs: this.prefs, container: this.gameRoot,
          onPauseRequest: () => this.pause(),
          onOver: (s) => { this.lastStats = s; this.endGame(); this.show('over'); },
          onDisconnect: (r) => { this.endGame(); this.toast(r); this.show('main'); },
        });
        this.show('none');
        this.ui.innerHTML = `<div class="click-to-play">Clique para jogar</div>`;
        this.ui.className = 'ui hint';
        this.game.start();
        if (this.bench && !this.bench.run && this.transport instanceof LocalTransport) {
          const b = new Benchmark(this.game, this.transport.sim, this.bench.modes, this.gameRoot, this.bench.slice);
          this.bench.run = b;
          (window as unknown as { __bench: Benchmark }).__bench = b;
          // a couple of seconds for the first frames (shader compilation) before measuring
          setTimeout(() => { void b.run(); }, 2500);
        }
      } catch (err) {
        console.error(err);
        this.toast('Falha ao iniciar a partida: ' + (err as Error).message);
        this.endGame();
        this.show('main');
      }
    }, 50);
  }

  private pause() {
    if (!this.game || this.screen === 'over') return;
    this.game.paused = true;
    this.show('pause');
  }

  private resume() {
    if (!this.game) return;
    this.show('none');
    this.game.setPaused(false);
  }

  private endGame() {
    if (this.game) { this.game.dispose(); this.game = null; }
  }
}

new App();
