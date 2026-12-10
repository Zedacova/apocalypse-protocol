--!strict
-- Regras do equipamento inicial (pistola + arma corpo a corpo + acessórios).
-- Usadas pelo servidor para validar e pela interface para mostrar exatamente o mesmo resultado.

local Shared = script.Parent.Parent
local Catalog = require(Shared.Catalog)
local Melee = require(Shared.Config.Melee)
local Accessories = require(Shared.Config.Accessories)
local Pricing = require(script.Parent.Pricing)

local LoadoutRules = {}

-- Pistolas do equipamento inicial: toda arma da categoria "pistol" do catálogo original (pistolas, revólveres e
-- as de sucata dessa categoria). Rifles, submetralhadoras, shotguns, precisão, metralhadoras e especiais NUNCA.
function LoadoutRules.pistolIds(): { string }
	return Catalog.sidearms()
end

function LoadoutRules.isStartingCategory(weaponId: string): boolean
	local d = Catalog.weapon(weaponId)
	return d ~= nil and d.category == "pistol"
end

function LoadoutRules.ownsPistol(data: any, id: string): boolean
	local offer = Pricing.pistol(id, data.character)
	if offer.status == "free" then
		return true
	end
	if offer.status == "exclusive" or offer.status == "invalid" then
		return false
	end
	return data.owned.pistols[id] == true
end

function LoadoutRules.ownsMelee(data: any, id: string): boolean
	local offer = Pricing.melee(id)
	if offer.status == "free" then
		return true
	end
	if offer.status == "invalid" then
		return false
	end
	return data.owned.melee[id] == true
end

function LoadoutRules.ownsAccessory(data: any, id: string): boolean
	local offer = Pricing.accessory(id)
	if offer.status == "free" then
		return true
	end
	if offer.status == "invalid" then
		return false
	end
	return data.owned.accessories[id] == true
end

function LoadoutRules.isCompatible(weaponId: string, accessoryId: string): boolean
	local acc = Accessories.get(accessoryId)
	if not acc or not LoadoutRules.isStartingCategory(weaponId) then
		return false
	end
	for _, w in acc.compatible do
		if w == weaponId then
			return true
		end
	end
	return false
end

function LoadoutRules.compatibleAccessories(weaponId: string): { string }
	local out = {}
	for _, id in Accessories.Order do
		if LoadoutRules.isCompatible(weaponId, id) then
			table.insert(out, id)
		end
	end
	return out
end

-- Pistola efetiva: a equipada se ainda for válida para o sobrevivente atual, senão a inicial dele.
function LoadoutRules.effectivePistol(data: any): string
	local id = data.loadout.pistol
	if type(id) == "string" and LoadoutRules.isStartingCategory(id) and LoadoutRules.ownsPistol(data, id) then
		return id
	end
	return Catalog.StartingWeapon[data.character] or Catalog.DefaultStartingWeapon
end

function LoadoutRules.effectiveMelee(data: any): string
	local id = data.loadout.melee
	if type(id) == "string" and LoadoutRules.ownsMelee(data, id) then
		return id
	end
	return Melee.Default
end

-- Acessórios efetivamente montados numa arma (descarta incompatíveis ou não possuídos).
function LoadoutRules.mountedAccessories(data: any, weaponId: string): { [string]: string }
	local out = {}
	local slots = data.loadout.attachments[weaponId]
	if type(slots) ~= "table" then
		return out
	end
	for _, slot in Accessories.SlotOrder do
		local accId = slots[slot]
		if type(accId) == "string" then
			local acc = Accessories.get(accId)
			if acc and acc.slot == slot and LoadoutRules.isCompatible(weaponId, accId) and LoadoutRules.ownsAccessory(data, accId) then
				out[slot] = accId
			end
		end
	end
	return out
end

local STAT_FIELDS = { "damage", "rpm", "mag", "reserve", "reload", "recoil", "recoilH", "spread", "adsSpread", "range", "maxRange", "adsFov" }

-- Atributos da arma com os acessórios: base (original), final (com limites) e quais mudaram.
function LoadoutRules.computeStats(weaponId: string, accessoryIds: { string })
	local d = Catalog.weapon(weaponId)
	if not d then
		return nil
	end
	local mult: { [string]: number } = {}
	local set: { [string]: any } = {}
	local usedSlots: { [string]: boolean } = {}
	for _, accId in accessoryIds do
		local acc = Accessories.get(accId)
		if acc and LoadoutRules.isCompatible(weaponId, accId) and not usedSlots[acc.slot] then
			usedSlots[acc.slot] = true
			for field, m in acc.mods do
				mult[field] = (mult[field] or 1) * m
			end
			if acc.set then
				for field, v in acc.set do
					set[field] = v
				end
			end
		end
	end
	local base: { [string]: any } = {}
	local final: { [string]: any } = {}
	for _, f in STAT_FIELDS do
		base[f] = d[f]
		local m = mult[f] or 1
		local lim = (Accessories.Limits :: any)[f]
		if lim then
			m = math.clamp(m, lim.min, lim.max)
		end
		local v = d[f] * m
		if f == "mag" then
			v = math.max(1, math.floor(v + 0.5))
		end
		final[f] = v
	end
	base.suppressed = d.suppressed == true
	final.suppressed = if set.suppressed ~= nil then set.suppressed else d.suppressed == true
	return { base = base, final = final }
end

return LoadoutRules
