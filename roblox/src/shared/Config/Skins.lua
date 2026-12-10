--!strict
-- Skins das armas: puramente COSMÉTICAS (nunca mudam dano, precisão, cadência, recuo ou qualquer atributo).
--
-- Sistema de regiões: cada peça de uma arma importada carrega o atributo `Finish` (o acabamento do original,
-- render/gunMaterials.ts FINISH: steel, blued, polymer, walnut...). O acabamento define a REGIÃO da peça
-- (Metal, Polimero, Madeira, Detalhe; lentes e brilhos nunca mudam). Uma skin troca o acabamento de uma ou
-- mais regiões, então qualquer arma nova importada com os atributos certos recebe todas as skins sem código novo.
--
-- As skins reaproveitam a paleta de acabamentos do próprio jogo (Generated/Finishes.lua). A skin "fabrica" é a
-- aparência original de cada arma e todo jogador a possui.

export type SkinDef = {
	id: string,
	name: string,
	rarity: string, -- common | uncommon | rare | epic | legendary (cores de raridade do original)
	description: string,
	regions: { [string]: string }, -- região -> chave de acabamento (Generated/Finishes.lua)
	weapons: { string }?, -- nil = serve em qualquer arma
}

local Skins = {}

Skins.DefaultId = "fabrica"

Skins.RegionOrder = { "Metal", "Polimero", "Madeira", "Detalhe" }
Skins.RegionLabel = { Metal = "Metal", Polimero = "Polímero", Madeira = "Madeira e cabo", Detalhe = "Detalhes" }

-- Acabamento original -> região. Chaves fora desta tabela (acabamentos próprios de uma arma, ex. "drifter:grip")
-- são classificadas pelo exportador de modelos (scripts/roblox/export-weapon-models.ts) e gravadas no atributo
-- `SkinRegion` da peça.
Skins.FinishRegion = {
	steel = "Metal",
	blued = "Metal",
	bare = "Metal",
	alu = "Metal",
	gunBlue = "Metal",
	blackened = "Metal",
	casehard = "Metal",
	nickel = "Metal",
	engraved = "Metal",
	lead = "Metal",
	polymer = "Polimero",
	olive = "Polimero",
	tan = "Polimero",
	rubber = "Polimero",
	wood = "Madeira",
	walnut = "Madeira",
	walnutCheck = "Madeira",
	rosewood = "Madeira",
	rosewoodCheck = "Madeira",
	oxblood = "Madeira",
	bone = "Madeira",
	brass = "Detalhe",
	copper = "Detalhe",
	gold = "Detalhe",
	agedCopper = "Detalhe",
	lens = "Optica",
} :: { [string]: string }

Skins.Items = {
	fabrica = {
		id = "fabrica",
		name = "Padrão de Fábrica",
		rarity = "common",
		description = "O acabamento original de cada arma do Apocalypse Protocol.",
		regions = {},
	},
	azulado = {
		id = "azulado",
		name = "Oxidado a Fogo",
		rarity = "common",
		description = "Aço oxidado azul-escuro em todo o metal.",
		regions = { Metal = "gunBlue" },
	},
	verde_oliva = {
		id = "verde_oliva",
		name = "Verde Oliva",
		rarity = "common",
		description = "Polímero oliva militar sobre metal enegrecido.",
		regions = { Metal = "blackened", Polimero = "olive" },
	},
	deserto = {
		id = "deserto",
		name = "Deserto",
		rarity = "uncommon",
		description = "Polímero cor de areia com metal nu escovado.",
		regions = { Metal = "bare", Polimero = "tan", Madeira = "tan" },
	},
	cementado = {
		id = "cementado",
		name = "Cementado",
		rarity = "uncommon",
		description = "Têmpera colorida (mosqueado azul e palha) com madeira de nogueira quadriculada.",
		regions = { Metal = "casehard", Madeira = "walnutCheck" },
	},
	niquelado = {
		id = "niquelado",
		name = "Niquelado",
		rarity = "rare",
		description = "Níquel polido com cabo de jacarandá.",
		regions = { Metal = "nickel", Madeira = "rosewood" },
	},
	sangue_de_boi = {
		id = "sangue_de_boi",
		name = "Sangue de Boi",
		rarity = "rare",
		description = "Laca vermelho-escura sobre aço oxidado.",
		regions = { Metal = "blued", Polimero = "oxblood", Madeira = "oxblood" },
	},
	cobre_velho = {
		id = "cobre_velho",
		name = "Cobre Velho",
		rarity = "epic",
		description = "Cobre envelhecido com detalhes em latão.",
		regions = { Metal = "agedCopper", Detalhe = "brass" },
	},
	osso = {
		id = "osso",
		name = "Ossário",
		rarity = "epic",
		description = "Cabo e coronha de osso sobre metal enegrecido.",
		regions = { Metal = "blackened", Polimero = "bone", Madeira = "bone" },
	},
	gravado_ouro = {
		id = "gravado_ouro",
		name = "Coroa Gravada",
		rarity = "legendary",
		description = "Aço gravado a mão, detalhes em ouro e madeira de nogueira.",
		regions = { Metal = "engraved", Detalhe = "gold", Madeira = "walnut", Polimero = "rubber" },
	},
} :: { [string]: SkinDef }

Skins.Order = { "fabrica", "azulado", "verde_oliva", "deserto", "cementado", "niquelado", "sangue_de_boi", "cobre_velho", "osso", "gravado_ouro" }

function Skins.get(id: string): SkinDef?
	return Skins.Items[id]
end

function Skins.appliesTo(skin: SkinDef, weaponId: string): boolean
	if not skin.weapons then
		return true
	end
	for _, w in skin.weapons do
		if w == weaponId then
			return true
		end
	end
	return false
end

return Skins
