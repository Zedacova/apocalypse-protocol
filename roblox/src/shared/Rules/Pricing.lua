--!strict
-- Resolução de preços e disponibilidade (compartilhada: o servidor decide, a interface só mostra o mesmo cálculo).

local Shared = script.Parent.Parent
local Catalog = require(Shared.Catalog)
local Economy = require(Shared.Config.Economy)
local Melee = require(Shared.Config.Melee)
local Accessories = require(Shared.Config.Accessories)

export type Offer = {
	status: string, -- free | buy | box_only | exclusive | pending | invalid
	price: number?,
	reason: string,
}

local Pricing = {}

local function isPistol(id: string): boolean
	local d = Catalog.weapon(id)
	return d ~= nil and d.category == "pistol"
end

-- Oferta de uma pistola para o sobrevivente `character`.
function Pricing.pistol(id: string, character: string): Offer
	if not isPistol(id) then
		return { status = "invalid", price = nil, reason = "Não é uma pistola do catálogo" }
	end
	local d = Catalog.weapon(id) :: any
	if id == Catalog.DefaultStartingWeapon then
		return { status = "free", price = 0, reason = "Arma inicial padrão" }
	end
	if Catalog.StartingWeapon[character] == id then
		local c = Catalog.character(character)
		return { status = "free", price = 0, reason = "Arma inicial de " .. (if c then c.name else character) }
	end
	if d.exclusive and d.exclusive ~= character then
		local c = Catalog.character(d.exclusive)
		return { status = "exclusive", price = nil, reason = "Exclusiva de " .. (if c then c.name else d.exclusive) }
	end
	local override = Economy.PistolPriceOverrides[id]
	if type(override) == "number" then
		return { status = "buy", price = override, reason = "Preço configurado" }
	end
	if d.wallCost and not d.boxOnly then
		return { status = "buy", price = d.wallCost, reason = "Preço de parede do jogo original" }
	end
	if d.boxOnly or (d.boxWeight or 0) > 0 then
		return { status = "box_only", price = nil, reason = "Só na Caixa Misteriosa, durante a partida" }
	end
	return { status = "pending", price = nil, reason = "Preço ainda não configurado" }
end

function Pricing.melee(id: string): Offer
	if not Melee.isMelee(id) then
		return { status = "invalid", price = nil, reason = "Arma corpo a corpo desconhecida" }
	end
	local p = Economy.MeleePrices[id]
	if p == 0 then
		return { status = "free", price = 0, reason = "Sempre disponível" }
	elseif type(p) == "number" and p > 0 then
		return { status = "buy", price = p, reason = "Preço configurado" }
	end
	return { status = "pending", price = nil, reason = "Preço ainda não configurado" }
end

function Pricing.accessory(id: string): Offer
	if not Accessories.get(id) then
		return { status = "invalid", price = nil, reason = "Acessório desconhecido" }
	end
	local p = Economy.AccessoryPrices[id]
	if p == 0 then
		return { status = "free", price = 0, reason = "Sempre disponível" }
	elseif type(p) == "number" and p > 0 then
		return { status = "buy", price = p, reason = "Preço configurado" }
	end
	return { status = "pending", price = nil, reason = "Preço ainda não configurado" }
end

return Pricing
