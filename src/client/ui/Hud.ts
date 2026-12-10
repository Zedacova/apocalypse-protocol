import { CHARACTERS } from '../../shared/constants';
import { PERKS, PERK_IDS } from '../../shared/perks';
import { PS_DEAD, PS_DOWNED, type PlayerSnap, type Snapshot } from '../../shared/protocol';
import { UPGRADES } from '../../shared/upgrades';
import { RARITY_COLOR, RARITY_LABEL, TIER_COLOR, WEAPONS, weaponName } from '../../shared/weapons';
import { drawPerkIcon } from '../render/textures';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

export function perkIcon(perk: string, size = 34): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  c.style.width = c.style.height = size + 'px';
  const g = c.getContext('2d')!;
  const def = PERKS[perk];
  g.translate(size, size);
  g.fillStyle = 'rgba(10,10,12,0.85)';
  g.strokeStyle = def.css;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-size + 3, -size + 3, size * 2 - 6, size * 2 - 6, 10);
  g.fill(); g.stroke();
  g.shadowColor = def.css; g.shadowBlur = 10;
  drawPerkIcon(g, PERK_IDS.indexOf(perk), def.css, size * 0.62);
  return c;
}

export interface HudLocal {
  ammoMag: number;
  reserve: number;
  reloading: number; // 0..1 progress, -1 none
  prompt: string | null;
  promptCost: number;
  canAfford: boolean;
  holdProgress: number; // revive hold
  spread: number; // crosshair gap px
  ads: number;
  scoped: boolean;
  spectating: string | null;
  fps: number;
  /** measured frame statistics (FPS panel): average and 1% low over ~10 s, frame and CPU time (ms), resolution scale */
  perf?: { avg: number; low: number; ms: number; cpu: number; scale: number; frames: number } | null;
  showFps: boolean;
  ping: number;
  /** players the server is still waiting for before the match clock starts */
  loading: number;
}

/** Minimal modern DOM HUD. */
export class Hud {
  readonly root: HTMLElement;
  private roundEl: HTMLElement;
  private leftEl: HTMLElement;
  private pointsEl: HTMLElement;
  private popups: HTMLElement;
  private hpFill: HTMLElement;
  private hpGhost: HTMLElement;
  private hpText: HTMLElement;
  private perksEl: HTMLElement;
  private upsEl: HTMLElement;
  private grenEl: HTMLElement;
  private weaponEl: HTMLElement;
  private ammoEl: HTMLElement;
  private reserveEl: HTMLElement;
  private reloadEl: HTMLElement;
  private reloadFill: HTMLElement;
  private slotsEl: HTMLElement;
  private teamEl: HTMLElement;
  private cross: HTMLElement;
  private hit: HTMLElement;
  private prompt: HTMLElement;
  private hold: HTMLElement;
  private holdFill: HTMLElement;
  private dmgDirs: HTMLElement;
  private banner: HTMLElement;
  private feed: HTMLElement;
  private buffs: HTMLElement;
  private center: HTMLElement;
  private choices: HTMLElement;
  private scope: HTMLElement;
  private fpsEl: HTMLElement;
  private fpsText = '';
  private bossBar: HTMLElement;
  private bossFill: HTMLElement;
  private hitT = 0;
  private bannerT = 0;
  private lastPerks = '';
  private lastUps = '';
  private lastTeam = '';
  private lastRound = -1;
  private lastPts = -1;
  private ghostHp = 1;
  private choiceKey = '';
  onPick: ((i: number) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud', parent);
    const tl = el('div', 'hud-tl', this.root);
    this.roundEl = el('div', 'hud-round', tl, '');
    this.leftEl = el('div', 'hud-left', tl, '');
    this.teamEl = el('div', 'hud-team', this.root);
    const tr = el('div', 'hud-tr', this.root);
    this.pointsEl = el('div', 'hud-points', tr, '0');
    this.popups = el('div', 'hud-popups', tr);
    this.buffs = el('div', 'hud-buffs', tr);
    this.fpsEl = el('div', 'hud-fps', this.root);

    const bl = el('div', 'hud-bl', this.root);
    this.perksEl = el('div', 'hud-perks', bl);
    const hp = el('div', 'hud-hp', bl);
    this.hpGhost = el('div', 'hud-hp-ghost', hp);
    this.hpFill = el('div', 'hud-hp-fill', hp);
    this.hpText = el('div', 'hud-hp-text', hp);
    this.upsEl = el('div', 'hud-ups', bl);

    const br = el('div', 'hud-br', this.root);
    this.slotsEl = el('div', 'hud-slots', br);
    this.weaponEl = el('div', 'hud-weapon', br);
    const ammo = el('div', 'hud-ammo', br);
    this.ammoEl = el('span', 'hud-mag', ammo, '0');
    this.reserveEl = el('span', 'hud-reserve', ammo, '/ 0');
    this.grenEl = el('div', 'hud-gren', br);
    this.reloadEl = el('div', 'hud-reload', this.root);
    el('span', '', this.reloadEl, 'RECARREGANDO');
    const rb = el('div', 'hud-reload-bar', this.reloadEl);
    this.reloadFill = el('div', '', rb);

    this.cross = el('div', 'hud-cross', this.root);
    for (const d of ['t', 'b', 'l', 'r']) el('i', 'c-' + d, this.cross);
    el('b', 'c-dot', this.cross);
    this.hit = el('div', 'hud-hit', this.root);
    for (let i = 0; i < 4; i++) el('i', '', this.hit);
    this.prompt = el('div', 'hud-prompt', this.root);
    this.hold = el('div', 'hud-hold', this.root);
    this.holdFill = el('div', '', this.hold);
    this.dmgDirs = el('div', 'hud-dmg', this.root);
    this.banner = el('div', 'hud-banner', this.root);
    this.feed = el('div', 'hud-feed', this.root);
    this.center = el('div', 'hud-center', this.root);
    this.choices = el('div', 'hud-choices', this.root);
    this.scope = el('div', 'hud-scope', this.root);
    // duplex reticle with mil-dots; the centre of the SVG is exactly the screen centre (the shot ray)
    const dots = [-4, -3, -2, -1, 1, 2, 3, 4].map((i) => `<circle cx="${i * 30}" cy="0" r="2.2"/><circle cx="0" cy="${i * 30}" r="2.2"/>`).join('');
    this.scope.innerHTML = `<div class="hud-scope-lens"></div><svg class="hud-scope-ret" viewBox="-320 -320 640 640" aria-hidden="true">
      <g fill="#050505" stroke="none">
        <rect x="-320" y="-3.5" width="186" height="7"/><rect x="134" y="-3.5" width="186" height="7"/>
        <rect x="-3.5" y="134" width="7" height="186"/><rect x="-3.5" y="-320" width="7" height="186"/>
        <rect x="-134" y="-0.6" width="268" height="1.2"/><rect x="-0.6" y="-134" width="1.2" height="268"/>
        ${dots}
      </g>
      <circle cx="0" cy="0" r="1.6" fill="#ff2a14"/>
    </svg>`;
    this.bossBar = el('div', 'hud-boss', this.root);
    el('div', 'hud-boss-name', this.bossBar, 'COLOSSO DA CARNE');
    const bb = el('div', 'hud-boss-track', this.bossBar);
    this.bossFill = el('div', '', bb);
  }

  show(v: boolean) { this.root.style.display = v ? '' : 'none'; }

  hitmarker(head: boolean, kill: boolean) {
    this.hitT = 0.22;
    this.hit.className = 'hud-hit on' + (head ? ' head' : '') + (kill ? ' kill' : '');
  }

  addPoints(n: number) {
    const e = el('div', 'pop' + (n < 0 ? ' neg' : ''), this.popups, (n > 0 ? '+' : '') + n);
    e.style.setProperty('--dx', (Math.random() * 30 - 10).toFixed(0) + 'px');
    setTimeout(() => e.remove(), 1100);
    while (this.popups.childElementCount > 8) this.popups.firstElementChild?.remove();
  }

  damageFrom(angle: number) {
    const e = el('div', 'dir', this.dmgDirs);
    e.style.transform = `translate(-50%,-50%) rotate(${angle}rad)`;
    setTimeout(() => e.remove(), 900);
  }

  showBanner(text: string, sub = '', color = '#c22b22', time = 3.2) {
    this.banner.innerHTML = '';
    el('div', 'b-main', this.banner, text).style.color = color;
    if (sub) el('div', 'b-sub', this.banner, sub);
    this.banner.classList.remove('on');
    void this.banner.offsetWidth;
    this.banner.classList.add('on');
    this.bannerT = time;
  }

  message(text: string, color = '#e8e2d0') {
    const e = el('div', 'msg', this.feed, text);
    e.style.color = color;
    setTimeout(() => e.remove(), 4500);
    while (this.feed.childElementCount > 5) this.feed.firstElementChild?.remove();
  }

  private renderTeam(s: Snapshot, myId: number) {
    const others = s.players.filter((p) => p.id !== myId);
    const key = others.map((p) => `${p.id}:${p.hp}:${p.maxHp}:${p.st}:${p.pts}:${p.conn}:${Math.ceil(p.bleed)}:${p.kills}`).join('|') + s.eco;
    if (key === this.lastTeam) return;
    this.lastTeam = key;
    this.teamEl.innerHTML = '';
    for (const p of others) {
      const ch = CHARACTERS.find((c) => c.id === p.ch) ?? CHARACTERS[0];
      const row = el('div', 'tm' + (p.st === PS_DOWNED ? ' downed' : p.st === PS_DEAD ? ' dead' : '') + (p.conn ? '' : ' dc'), this.teamEl);
      const badge = el('div', 'tm-badge', row, ch.name[0]);
      badge.style.background = hex(ch.color);
      const info = el('div', 'tm-info', row);
      const top = el('div', 'tm-top', info);
      el('span', 'tm-name', top, p.name);
      el('span', 'tm-pts', top, s.eco === 'shared' ? `${p.kills} abates` : `${p.pts}`);
      const bar = el('div', 'tm-bar', info);
      const f = el('div', '', bar);
      f.style.width = (p.st === PS_ALIVE_ ? (p.hp / p.maxHp) * 100 : p.st === PS_DOWNED ? (p.bleed / 30) * 100 : 0) + '%';
      if (p.st === PS_DOWNED) el('div', 'tm-state', info, `CAÍDO — ${Math.ceil(p.bleed)}s`);
      else if (p.st === PS_DEAD) el('div', 'tm-state', info, 'MORTO — volta na próxima rodada');
      else if (!p.conn) el('div', 'tm-state', info, 'desconectado');
    }
  }

  private renderChoices(me: PlayerSnap) {
    const key = me.choice ? me.choice.join(',') : '';
    if (key === this.choiceKey) return;
    this.choiceKey = key;
    this.choices.innerHTML = '';
    this.choices.classList.toggle('on', !!me.choice);
    if (!me.choice) return;
    el('div', 'ch-title', this.choices, 'ESCOLHA UMA MUTAÇÃO');
    el('div', 'ch-sub', this.choices, 'Pressione 1, 2 ou 3 (ou clique) — efeitos acumulam');
    const row = el('div', 'ch-row', this.choices);
    me.choice.forEach((id, i) => {
      const u = UPGRADES[id];
      if (!u) return;
      const card = el('button', 'ch-card', row);
      card.style.setProperty('--rc', RARITY_COLOR[u.rarity]);
      el('div', 'ch-key', card, String(i + 1));
      el('div', 'ch-rarity', card, RARITY_LABEL[u.rarity]);
      el('div', 'ch-name', card, u.name);
      el('div', 'ch-desc', card, u.desc);
      const stacks = me.up[id] ?? 0;
      el('div', 'ch-stack', card, `Nível ${stacks} → ${stacks + 1} (máx. ${u.max})`);
      card.onclick = () => this.onPick?.(i);
    });
  }

  update(dt: number, s: Snapshot, me: PlayerSnap | undefined, myId: number, L: HudLocal) {
    // round
    if (s.round !== this.lastRound) {
      this.lastRound = s.round;
      this.roundEl.textContent = s.round > 0 ? String(s.round) : '';
      this.roundEl.classList.remove('pulse'); void this.roundEl.offsetWidth; this.roundEl.classList.add('pulse');
    }
    this.leftEl.textContent = s.phase === 1 ? `${s.left} restantes` : s.phase === 0 ? 'Preparar' : s.phase === 2 ? 'Intervalo' : '';
    this.renderTeam(s, myId);
    // boss
    const boss = s.enemies.find((e) => e[1] === 5);
    this.bossBar.classList.toggle('on', !!boss);
    if (boss) this.bossFill.style.width = boss[6] / 10 + '%';
    // center phase timer
    let centerText = '';
    if (s.phase === 0) centerText = L.loading > 0 ? `Aguardando ${L.loading === 1 ? '1 jogador carregar' : L.loading + ' jogadores carregarem'}…` : `A infecção chega em ${Math.ceil(s.phaseT)}`;
    else if (s.phase === 2) centerText = `Próxima rodada em ${Math.ceil(s.phaseT)}`;
    if (L.spectating) centerText = `Espectando ${L.spectating} — você volta na próxima rodada`;
    if (me && me.st === PS_DOWNED) centerText = me.rv > 0 ? 'SENDO REANIMADO...' : `INCAPACITADO — sangrando: ${Math.ceil(me.bleed)}s`;
    this.center.textContent = centerText;
    this.center.classList.toggle('on', !!centerText);
    this.center.classList.toggle('red', !!me && me.st === PS_DOWNED);

    // buffs
    const b: string[] = [];
    if (s.buffs.double > 0) b.push(`<span class="buff dbl">PONTOS 2X <b>${Math.ceil(s.buffs.double)}</b></span>`);
    if (s.buffs.insta > 0) b.push(`<span class="buff insta">MORTE INSTANTÂNEA <b>${Math.ceil(s.buffs.insta)}</b></span>`);
    const bh = b.join('');
    if (this.buffs.innerHTML !== bh) this.buffs.innerHTML = bh;

    this.fpsEl.style.display = L.showFps ? '' : 'none';
    if (L.showFps) {
      const p = L.perf;
      const txt = `${L.fps.toFixed(0)} FPS` + (p ? ` · média ${p.avg.toFixed(0)} · 1% low ${p.low.toFixed(0)} · ${p.ms.toFixed(1)} ms (CPU ${p.cpu.toFixed(1)}) · res ${Math.round(p.scale * 100)}%` : '') + (L.ping ? ` · ping ${L.ping.toFixed(0)} ms` : '');
      if (txt !== this.fpsText) { this.fpsText = txt; this.fpsEl.textContent = txt; }
    }

    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner.classList.remove('on'); }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) this.hit.className = 'hud-hit'; }

    if (!me) return;
    // points
    if (me.pts !== this.lastPts) {
      this.lastPts = me.pts;
      this.pointsEl.textContent = me.pts.toLocaleString('pt-BR');
    }
    // health
    const hpf = Math.max(0, me.hp / me.maxHp);
    this.hpFill.style.width = hpf * 100 + '%';
    this.ghostHp = Math.max(hpf, this.ghostHp - dt * 0.4);
    this.hpGhost.style.width = this.ghostHp * 100 + '%';
    this.hpFill.classList.toggle('low', hpf < 0.35);
    this.hpText.textContent = `${Math.max(0, me.hp)}`;
    // perks
    const pk = me.perks.join(',');
    if (pk !== this.lastPerks) {
      this.lastPerks = pk;
      this.perksEl.innerHTML = '';
      for (const p of me.perks) if (PERKS[p]) { const c = perkIcon(p, 30); c.title = PERKS[p].name; this.perksEl.appendChild(c); }
    }
    const uk = JSON.stringify(me.up) + me.picks;
    if (uk !== this.lastUps) {
      this.lastUps = uk;
      this.upsEl.innerHTML = '';
      for (const [id, n] of Object.entries(me.up)) {
        const u = UPGRADES[id];
        if (!u || !n) continue;
        const chip = el('span', 'up', this.upsEl, `${u.name}${n > 1 ? ' ×' + n : ''}`);
        chip.style.borderColor = RARITY_COLOR[u.rarity];
      }
    }
    // weapon
    const w = me.w[me.slot];
    if (w) {
      const def = WEAPONS[w.id];
      this.weaponEl.textContent = weaponName(w.id, w.tier);
      this.weaponEl.style.color = w.tier > 0 ? hex(TIER_COLOR[w.tier]) : RARITY_COLOR[def?.rarity ?? 'common'];
      this.ammoEl.textContent = String(L.ammoMag);
      this.ammoEl.classList.toggle('low', L.ammoMag <= Math.ceil((def?.mag ?? 10) * 0.25));
      this.reserveEl.textContent = '/ ' + L.reserve;
    } else {
      this.weaponEl.textContent = '';
      this.ammoEl.textContent = '';
      this.reserveEl.textContent = '';
    }
    const slots = me.w.map((q, i) => `<span class="${i === me.slot ? 'on' : ''}">${i + 1} ${weaponName(q.id, q.tier)}</span>`).join('');
    if (this.slotsEl.innerHTML !== slots) this.slotsEl.innerHTML = slots;
    const gt = `◆ ${me.gren}  <small>G</small>`;
    if (this.grenEl.innerHTML !== gt) this.grenEl.innerHTML = gt;
    this.reloadEl.classList.toggle('on', L.reloading >= 0);
    if (L.reloading >= 0) this.reloadFill.style.width = L.reloading * 100 + '%';
    if (w && L.ammoMag === 0 && L.reserve === 0 && L.reloading < 0) {
      this.reloadEl.classList.add('on');
    }

    // crosshair
    const gap = 6 + L.spread;
    this.cross.style.setProperty('--gap', gap.toFixed(1) + 'px');
    this.cross.style.opacity = String(Math.max(0, 1 - L.ads * 1.6));
    this.cross.style.display = me.st === PS_DEAD ? 'none' : '';
    this.scope.classList.toggle('on', L.scoped);

    // prompt
    if (L.prompt) {
      this.prompt.innerHTML = L.prompt;
      this.prompt.classList.add('on');
      this.prompt.classList.toggle('poor', !L.canAfford);
    } else this.prompt.classList.remove('on');
    this.hold.classList.toggle('on', L.holdProgress > 0);
    this.holdFill.style.width = L.holdProgress * 100 + '%';

    this.renderChoices(me);
  }
}

const PS_ALIVE_ = 0;
