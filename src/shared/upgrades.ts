import type { Rarity } from './weapons';

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
  max: number; // max stacks
}

export const UPGRADES: Record<string, UpgradeDef> = {
  dmg: { id: 'dmg', name: 'Munição Perfurante', desc: '+25% de dano', rarity: 'common', max: 6 },
  reload: { id: 'reload', name: 'Dedos Leves', desc: '+20% de velocidade de recarga', rarity: 'common', max: 4 },
  ammo: { id: 'ammo', name: 'Bolsos Fundos', desc: '+30% de munição (carregador e reserva)', rarity: 'common', max: 4 },
  blast: { id: 'blast', name: 'Carne Volátil', desc: '20% de chance de inimigos explodirem ao morrer', rarity: 'rare', max: 4 },
  regen: { id: 'regen', name: 'Metabolismo', desc: 'Regenera 4 de vida por segundo, sempre', rarity: 'common', max: 5 },
  crit: { id: 'crit', name: 'Ponto Fraco', desc: '+10% de chance de crítico (dano x2)', rarity: 'rare', max: 5 },
  speed: { id: 'speed', name: 'Adrenalina', desc: '+8% de velocidade de movimento', rarity: 'common', max: 4 },
  vamp: { id: 'vamp', name: 'Sanguessuga', desc: 'Cura 6 de vida por eliminação', rarity: 'rare', max: 4 },
  greed: { id: 'greed', name: 'Ganância', desc: '+20% de pontos recebidos', rarity: 'common', max: 5 },
  armor: { id: 'armor', name: 'Couraça', desc: '-12% de dano recebido', rarity: 'rare', max: 4 },
  static: { id: 'static', name: 'Descarga Estática', desc: '12% de chance por acerto de eletrocutar 2 inimigos próximos', rarity: 'epic', max: 3 },
  mule: { id: 'mule', name: 'Mula de Carga', desc: 'Carregue uma terceira arma', rarity: 'epic', max: 1 },
  laststand: { id: 'laststand', name: 'Último Suspiro', desc: 'Levante-se sozinho uma vez ao ser incapacitado', rarity: 'legendary', max: 1 },
  firerate: { id: 'firerate', name: 'Gatilho Nervoso', desc: '+10% de cadência de tiro', rarity: 'rare', max: 4 },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);
export const UPGRADE_RARITY_WEIGHT: Record<Rarity, number> = { common: 10, uncommon: 0, rare: 6, epic: 3, legendary: 1.2 };
