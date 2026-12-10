--!strict
-- Fachada de leitura do arsenal gerado (Generated/Weapons.lua): listas por categoria, raridade e regras de obtenção
-- do jogo original. Toda a interface e o servidor consultam o catálogo por aqui.

local Generated = script.Parent.Generated
local W = require(Generated.Weapons)
local Original = require(Generated.Original)

local Catalog = {}

Catalog.Weapons = W.Weapons :: { [string]: any }
Catalog.Order = W.Order :: { string }
Catalog.CategoryOrder = W.CategoryOrder :: { string }
Catalog.CategoryLabel = W.CategoryLabel :: { [string]: string }
Catalog.FamilyLabel = W.FamilyLabel :: { [string]: string }
Catalog.RarityOrder = W.RarityOrder :: { string }
Catalog.RarityLabel = W.RarityLabel :: { [string]: string }
Catalog.RarityColorHex = W.RarityColor :: { [string]: string }
Catalog.StartingWeapon = W.StartingWeapon :: { [string]: string }
Catalog.DefaultStartingWeapon = W.DefaultStartingWeapon :: string
Catalog.MeleeBase = W.Melee :: { damage: number, range: number, cooldown: number }
Catalog.MysteryBoxCost = W.MysteryBoxCost :: number
Catalog.Characters = Original.Characters :: { { id: string, name: string, role: string, color: string, accent: string } }

local characterById: { [string]: any } = {}
for _, c in Original.Characters do
	characterById[c.id] = c
end

function Catalog.weapon(id: string): any?
	return Catalog.Weapons[id]
end

function Catalog.isWeapon(id: any): boolean
	return type(id) == "string" and Catalog.Weapons[id] ~= nil
end

function Catalog.character(id: string): any?
	return characterById[id]
end

function Catalog.isCharacter(id: any): boolean
	return type(id) == "string" and characterById[id] ~= nil
end

function Catalog.defaultCharacter(): string
	return Original.Characters[1].id
end

function Catalog.rarityRank(rarity: string): number
	for i, r in Catalog.RarityOrder do
		if r == rarity then
			return i
		end
	end
	return 0
end

function Catalog.rarityColor(rarity: string): Color3
	local hex = Catalog.RarityColorHex[rarity] or "#c9c4b8"
	return Color3.fromHex(hex)
end

-- Armas de uma categoria, na ordem do catálogo original.
function Catalog.byCategory(category: string): { string }
	local out = {}
	for _, id in Catalog.Order do
		if Catalog.Weapons[id].category == category then
			table.insert(out, id)
		end
	end
	return out
end

-- Todas as armas de mão (categoria "pistol": pistolas, revólveres e as de sucata dessa categoria).
function Catalog.sidearms(): { string }
	return Catalog.byCategory("pistol")
end

-- Sobrevivente que começa com esta arma (pelas regras de startingWeapon do original), ou nil.
function Catalog.starterOf(weaponId: string): string?
	for charId, wid in Catalog.StartingWeapon do
		if wid == weaponId then
			return charId
		end
	end
	return nil
end

-- Como a arma é obtida no jogo original (texto para a interface).
function Catalog.obtainText(id: string): string
	local d = Catalog.Weapons[id]
	if not d then
		return ""
	end
	if d.exclusive then
		local c = characterById[d.exclusive]
		return "Exclusiva de " .. (if c then c.name else d.exclusive)
	end
	local parts = {}
	if d.wallCost and not d.boxOnly then
		table.insert(parts, "Parede: " .. tostring(d.wallCost) .. " pontos" .. (if d.wallRound then " (a partir da rodada " .. d.wallRound .. ")" else ""))
	end
	if d.boxWeight > 0 then
		table.insert(parts, "Caixa Misteriosa")
	end
	local starter = Catalog.starterOf(id)
	if starter then
		local c = characterById[starter]
		table.insert(parts, "Inicial de " .. (if c then c.name else starter))
	end
	if #parts == 0 then
		return "—"
	end
	return table.concat(parts, " · ")
end

return Catalog
