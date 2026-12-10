--!strict
-- Skins: equipar por arma (individualmente). Só aparência; nunca toca nos atributos de jogo.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Skins = require(Shared.Config.Skins)

local SkinService = {}
SkinService.__index = SkinService

function SkinService.new(deps: { data: any })
	return setmetatable({ data = deps.data }, SkinService)
end

function SkinService.owns(data: any, skinId: string): boolean
	if skinId == Skins.DefaultId then
		return true
	end
	return (data.skins.owned[skinId] or 0) > 0
end

function SkinService.equip(self, player: any, weaponId: string, skinId: string)
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if not Catalog.isWeapon(weaponId) then
			return { ok = false, err = "bad_request" }
		end
		local skin = Skins.get(skinId)
		if not skin or not Skins.appliesTo(skin, weaponId) then
			return { ok = false, err = "bad_request" }
		end
		if not SkinService.owns(d, skinId) then
			return { ok = false, err = "not_owned" }
		end
		d.skins.equipped[weaponId] = if skinId == Skins.DefaultId then nil else skinId
		self.data:changed(player)
		return { ok = true }
	end)
end

-- Concede uma skin (só chamado por caminhos já validados: abertura de caixa no servidor).
function SkinService.grant(data: any, skinId: string): boolean
	local had = (data.skins.owned[skinId] or 0) > 0
	data.skins.owned[skinId] = (data.skins.owned[skinId] or 0) + 1
	return had
end

return SkinService
