export interface PerkDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  color: number;
  css: string;
}

export const PERKS: Record<string, PerkDef> = {
  vitality: { id: 'vitality', name: 'Veia de Ferro', desc: 'Vida máxima 100 → 250', cost: 2500, color: 0xd8262b, css: '#d8262b' },
  swift: { id: 'swift', name: 'Passo Ligeiro', desc: '+15% de velocidade e corrida sem penalidade', cost: 2000, color: 0x30d27a, css: '#30d27a' },
  quick: { id: 'quick', name: 'Mãos Rápidas', desc: 'Recarga 50% mais rápida, reviver 2x mais rápido, prega tábuas mais rápido', cost: 3000, color: 0x2fa6ff, css: '#2fa6ff' },
  steady: { id: 'steady', name: 'Mira Firme', desc: '-55% de recuo e dispersão', cost: 1500, color: 0xf2e14c, css: '#f2e14c' },
  regen: { id: 'regen', name: 'Sangue Novo', desc: 'Regeneração rápida de vida', cost: 2000, color: 0xff7ad9, css: '#ff7ad9' },
  overkill: { id: 'overkill', name: 'Excesso', desc: '+35% de dano com todas as armas', cost: 4000, color: 0xff8a1e, css: '#ff8a1e' },
};
export const PERK_IDS = Object.keys(PERKS);
