--!strict
-- Equipamento inicial: compra e equipamento de pistolas, armas corpo a corpo e acessórios, e escolha do
-- sobrevivente. Toda decisão é do servidor: preço, saldo, propriedade, compatibilidade e categoria.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Accessories = require(Shared.Config.Accessories)
local Melee = require(Shared.Config.Melee)
local Pricing = require(Shared.Rules.Pricing)
local LoadoutRules = require(Shared.Rules.LoadoutRules)
local Economy = require(Shared.Config.Economy)

local LoadoutService = {}
LoadoutService.__index = LoadoutService

local MAX_LOG = 30

function LoadoutService.new(deps: { data: any, now: () -> number })
	return setmetatable({ data = deps.data, now = deps.now }, LoadoutService)
end

local function logPurchase(profile: any, now: number, kind: string, id: string, price: number)
	local log = profile.data.purchaseLog
	table.insert(log, { t = now, kind = kind, id = id, price = price, cur = Economy.CurrencyName })
	while #log > MAX_LOG do
		table.remove(log, 1)
	end
end

local function offerError(status: string): string
	if status == "invalid" then
		return "bad_request"
	elseif status == "free" then
		return "already_owned"
	elseif status == "exclusive" then
		return "exclusive"
	elseif status == "box_only" then
		return "not_for_sale"
	elseif status == "pending" then
		return "price_pending"
	end
	return "bad_request"
end

-- kind: "pistol" | "melee" | "accessory"
function LoadoutService.buy(self, player: any, kind: string, id: string)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		local offer, ownedSet
		if kind == "pistol" then
			if not LoadoutRules.isStartingCategory(id) then
				return { ok = false, err = "bad_request" }
			end
			offer = Pricing.pistol(id, d.character)
			ownedSet = d.owned.pistols
		elseif kind == "melee" then
			offer = Pricing.melee(id)
			ownedSet = d.owned.melee
		elseif kind == "accessory" then
			offer = Pricing.accessory(id)
			ownedSet = d.owned.accessories
		else
			return { ok = false, err = "bad_request" }
		end
		if offer.status ~= "buy" then
			return { ok = false, err = offerError(offer.status) }
		end
		if ownedSet[id] then
			return { ok = false, err = "already_owned" }
		end
		local price = offer.price :: number
		if type(price) ~= "number" or price < 0 or price % 1 ~= 0 then
			return { ok = false, err = "price_pending" }
		end
		if d.currency < price then
			return { ok = false, err = "insufficient_funds" }
		end
		d.currency -= price
		ownedSet[id] = true
		logPurchase(profile, self.now(), kind, id, price)
		self.data:changed(player)
		task.spawn(function()
			self.data:save(player, false)
		end)
		return { ok = true, kind = kind, id = id, price = price }
	end)
end

function LoadoutService.equipPistol(self, player: any, id: string)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if not LoadoutRules.isStartingCategory(id) then
			return { ok = false, err = "bad_request" }
		end
		local offer = Pricing.pistol(id, d.character)
		if offer.status == "exclusive" then
			return { ok = false, err = "exclusive" }
		end
		if not LoadoutRules.ownsPistol(d, id) then
			return { ok = false, err = "not_owned" }
		end
		d.loadout.pistol = id
		self.data:changed(player)
		return { ok = true }
	end)
end

function LoadoutService.equipMelee(self, player: any, id: string)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if not Melee.isMelee(id) then
			return { ok = false, err = "bad_request" }
		end
		if not LoadoutRules.ownsMelee(d, id) then
			return { ok = false, err = "not_owned" }
		end
		d.loadout.melee = id
		self.data:changed(player)
		return { ok = true }
	end)
end

-- accessoryId nil = remove o acessório do encaixe.
function LoadoutService.equipAccessory(self, player: any, weaponId: string, slot: string, accessoryId: string?)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if not LoadoutRules.isStartingCategory(weaponId) or not Accessories.isSlot(slot) then
			return { ok = false, err = "bad_request" }
		end
		local slots = d.loadout.attachments[weaponId] or {}
		if accessoryId == nil then
			slots[slot] = nil
		else
			local acc = Accessories.get(accessoryId)
			if not acc or acc.slot ~= slot then
				return { ok = false, err = "bad_request" }
			end
			if not LoadoutRules.isCompatible(weaponId, accessoryId) then
				return { ok = false, err = "incompatible" }
			end
			if not LoadoutRules.ownsAccessory(d, accessoryId) then
				return { ok = false, err = "not_owned" }
			end
			slots[slot] = accessoryId
		end
		d.loadout.attachments[weaponId] = if next(slots) then slots else nil
		self.data:changed(player)
		return { ok = true }
	end)
end

function LoadoutService.setCharacter(self, player: any, characterId: string)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if not Catalog.isCharacter(characterId) then
			return { ok = false, err = "bad_request" }
		end
		local oldStarter = Catalog.StartingWeapon[d.character]
		d.character = characterId
		-- quem estava com a arma inicial do sobrevivente anterior passa para a do novo (regra do original)
		if d.loadout.pistol == oldStarter or not LoadoutRules.ownsPistol(d, d.loadout.pistol) then
			d.loadout.pistol = Catalog.StartingWeapon[characterId] or Catalog.DefaultStartingWeapon
		end
		self.data:changed(player)
		return { ok = true }
	end)
end

-- Equipamento efetivo para o servidor da partida (pistola, faca, acessórios e skins validados).
function LoadoutService.matchLoadout(_self, profile: any)
	local d = profile.data
	local pistol = LoadoutRules.effectivePistol(d)
	return {
		character = d.character,
		pistol = pistol,
		accessories = LoadoutRules.mountedAccessories(d, pistol),
		melee = LoadoutRules.effectiveMelee(d),
		skins = d.skins.equipped,
	}
end

return LoadoutService
