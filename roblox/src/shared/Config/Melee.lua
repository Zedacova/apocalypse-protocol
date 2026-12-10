--!strict
-- Armas corpo a corpo ("facas" na interface) do equipamento inicial.
--
-- Base: a faca do jogo original (src/shared/weapons.ts MELEE_DAMAGE 150, MELEE_RANGE 1.9 m, MELEE_COOLDOWN 0.7 s,
-- ~214 de dano por segundo). As outras quatro são NOVAS (pedido desta migração) e foram balanceadas contra ela:
-- dano por segundo de alvo único entre 84% e 104% da faca (teste em tests/roblox), pagando alcance/área com
-- cadência ou dano. Valores marcados como PROPOSTA DE BALANCEAMENTO: revisar quando o combate for migrado.
--
-- Cada arma tem modelo próprio (Models/MeleeModels.lua), estilo de golpe próprio (animação com tempos próprios) e
-- características próprias. IDs de animação e de som ficam pendentes até o upload (Config/AssetIds.lua).

export type MeleeDef = {
	id: string,
	name: string,
	category: string, -- faca | machado | taco | facao | frigideira
	description: string,
	damage: number,
	range: number, -- metros
	cooldown: number, -- segundos entre golpes
	arc: number, -- meia-abertura do golpe em graus
	maxTargets: number, -- inimigos atingidos por golpe
	stagger: number, -- segundos de atordoamento leve no alvo (não vale para Brutamontes/chefe)
	knockback: number, -- m/s de empurrão
	style: string, -- estocada | golpe_cima | balanco | corte | pancada
	timing: { windup: number, hit: number, recover: number }, -- soma = cooldown
	balance: string,
	original: boolean,
}

local Melee = {}

Melee.CategoryOrder = { "faca", "machado", "taco", "facao", "frigideira" }
Melee.CategoryLabel = {
	faca = "Facas",
	machado = "Machados",
	taco = "Tacos",
	facao = "Facões",
	frigideira = "Frigideiras",
}

Melee.Default = "faca_combate"

Melee.Items = {
	faca_combate = {
		id = "faca_combate",
		name = "Faca de Combate",
		category = "faca",
		description = "A faca do Apocalypse Protocol: estocada rápida e precisa, a arma corpo a corpo original (tecla V).",
		damage = 150,
		range = 1.9,
		cooldown = 0.7,
		arc = 28,
		maxTargets = 1,
		stagger = 0,
		knockback = 0,
		style = "estocada",
		timing = { windup = 0.12, hit = 0.08, recover = 0.5 },
		balance = "original",
		original = true,
	},
	machado_incendio = {
		id = "machado_incendio",
		name = "Machado de Incêndio",
		category = "machado",
		description = "Golpe de cima para baixo, lento e pesado: dano alto e corta até dois zumbis colados.",
		damage = 230,
		range = 2.1,
		cooldown = 1.05,
		arc = 40,
		maxTargets = 2,
		stagger = 0.3,
		knockback = 1.5,
		style = "golpe_cima",
		timing = { windup = 0.34, hit = 0.1, recover = 0.61 },
		balance = "proposta",
		original = false,
	},
	taco_beisebol = {
		id = "taco_beisebol",
		name = "Taco de Beisebol",
		category = "taco",
		description = "Balanço horizontal largo: menos dano por golpe, mas empurra e desequilibra quem estiver na frente.",
		damage = 135,
		range = 2.3,
		cooldown = 0.75,
		arc = 55,
		maxTargets = 2,
		stagger = 0.6,
		knockback = 4,
		style = "balanco",
		timing = { windup = 0.2, hit = 0.1, recover = 0.45 },
		balance = "proposta",
		original = false,
	},
	facao_mato = {
		id = "facao_mato",
		name = "Facão de Mato",
		category = "facao",
		description = "Corte diagonal de lâmina longa: alcance maior que a faca e dano por segundo parecido.",
		damage = 160,
		range = 2.1,
		cooldown = 0.75,
		arc = 45,
		maxTargets = 2,
		stagger = 0.15,
		knockback = 0.5,
		style = "corte",
		timing = { windup = 0.16, hit = 0.09, recover = 0.5 },
		balance = "proposta",
		original = false,
	},
	frigideira_ferro = {
		id = "frigideira_ferro",
		name = "Frigideira de Ferro",
		category = "frigideira",
		description = "Pancada curta e rápida de ferro fundido: o atordoamento mais longo de todas.",
		damage = 120,
		range = 1.8,
		cooldown = 0.62,
		arc = 32,
		maxTargets = 1,
		stagger = 0.8,
		knockback = 2,
		style = "pancada",
		timing = { windup = 0.12, hit = 0.08, recover = 0.42 },
		balance = "proposta",
		original = false,
	},
} :: { [string]: MeleeDef }

Melee.Order = { "faca_combate", "machado_incendio", "taco_beisebol", "facao_mato", "frigideira_ferro" }

function Melee.get(id: string): MeleeDef?
	return Melee.Items[id]
end

function Melee.isMelee(id: any): boolean
	return type(id) == "string" and Melee.Items[id] ~= nil
end

function Melee.dps(def: MeleeDef): number
	return def.damage / def.cooldown
end

return Melee
