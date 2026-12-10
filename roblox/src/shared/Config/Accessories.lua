--!strict
-- Acessórios das armas de mão do equipamento inicial.
--
-- O original não tem acessórios removíveis: algumas armas já vêm com miras (miniReflex, tubeDot em
-- render/weaponModels.ts), supressor integral (Wraith 9 SD, `suppressed`) ou carregador estendido (Lancet 9A).
-- Os acessórios abaixo reproduzem esses mesmos efeitos de forma opcional, com compatibilidade INDIVIDUAL por arma
-- e sempre com uma contrapartida, para não criar vantagem desbalanceada. Os limites globais ficam em `Limits`
-- e são aplicados por Rules/LoadoutRules.lua (no servidor e na prévia da interface).
--
-- `mods` multiplica campos do WeaponDef original; `set` substitui (ex.: suppressed = true).

export type AccessoryDef = {
	id: string,
	name: string,
	slot: string, -- Optic | Muzzle | Magazine
	description: string,
	mods: { [string]: number },
	set: { [string]: any }?,
	compatible: { string },
	modelPart: string, -- peça do modelo (render/weaponModels.ts) a importar como asset
}

local Accessories = {}

Accessories.SlotOrder = { "Optic", "Muzzle", "Magazine" }
Accessories.SlotLabel = { Optic = "Mira", Muzzle = "Cano", Magazine = "Carregador" }

-- Limites somados de todos os acessórios de uma arma (multiplicadores finais).
Accessories.Limits = {
	adsSpread = { min = 0.8, max = 1.2 },
	spread = { min = 0.9, max = 1.1 },
	recoil = { min = 0.75, max = 1.1 },
	recoilH = { min = 0.75, max = 1.1 },
	range = { min = 0.8, max = 1.0 },
	maxRange = { min = 0.85, max = 1.0 },
	mag = { min = 1.0, max = 1.5 },
	reload = { min = 1.0, max = 1.2 },
	adsFov = { min = 0.95, max = 1.0 },
}

local SEMI_AUTO = { "warden", "marshal", "wraith", "lancet", "revenant" }

Accessories.Items = {
	mira_reflex = {
		id = "mira_reflex",
		name = "Mira Reflex",
		slot = "Optic",
		description = "Janela reflex baixa sobre o ferrolho: ponto mais limpo ao mirar e um leve aumento.",
		mods = { adsSpread = 0.85, adsFov = 0.97 },
		compatible = SEMI_AUTO,
		modelPart = "miniReflex",
	},
	mira_microdot = {
		id = "mira_microdot",
		name = "Mira Micro Dot",
		slot = "Optic",
		description = "Ponto vermelho tubular compacto; também monta em revólveres de armação lisa.",
		mods = { adsSpread = 0.9 },
		compatible = { "warden", "marshal", "wraith", "lancet", "revenant", "drifter", "sovereign" },
		modelPart = "tubeDot",
	},
	supressor = {
		id = "supressor",
		name = "Supressor",
		slot = "Muzzle",
		description = "Disparo abafado e clarão mínimo, como o da Wraith 9 SD; custa alcance efetivo.",
		mods = { recoil = 0.9, range = 0.85, maxRange = 0.9 },
		set = { suppressed = true },
		-- a Wraith já tem supressor integral; revólveres não aceitam supressor
		compatible = { "warden", "marshal", "lancet" },
		modelPart = "suppressor",
	},
	compensador = {
		id = "compensador",
		name = "Compensador",
		slot = "Muzzle",
		description = "Desvia os gases para cima: menos recuo, um pouco mais de dispersão sem mirar.",
		mods = { recoil = 0.8, recoilH = 0.85, spread = 1.05 },
		compatible = { "warden", "marshal", "lancet", "revenant" },
		modelPart = "brake",
	},
	carregador_estendido = {
		id = "carregador_estendido",
		name = "Carregador Estendido",
		slot = "Magazine",
		description = "+50% de capacidade no carregador (a munição total não muda); recarga um pouco mais lenta.",
		mods = { mag = 1.5, reload = 1.12 },
		-- a Lancet já usa carregador estendido; revólveres e armas de sucata não têm carregador destacável compatível
		compatible = { "warden", "marshal", "wraith", "revenant" },
		modelPart = "extendedMag",
	},
} :: { [string]: AccessoryDef }

Accessories.Order = { "mira_reflex", "mira_microdot", "supressor", "compensador", "carregador_estendido" }

function Accessories.get(id: string): AccessoryDef?
	return Accessories.Items[id]
end

function Accessories.isSlot(slot: any): boolean
	return slot == "Optic" or slot == "Muzzle" or slot == "Magazine"
end

return Accessories
