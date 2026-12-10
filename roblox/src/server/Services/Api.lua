--!strict
-- Todos os remotes do menu/lobby: forma do payload (validação estrita), limite de frequência e o serviço
-- que atende. Main.server.lua registra com o NetService real; os testes registram com um NetService simulado,
-- então cliente e servidor são exercitados pelo mesmo contrato.

local ServerRoot = script.Parent.Parent
local Shared = game:GetService("ReplicatedStorage"):WaitForChild("Shared")
local Economy = require(Shared.Config.Economy)
local Crates = require(Shared.Config.Crates)
local RoomRules = require(Shared.Rules.RoomRules)
local Validate = require(ServerRoot.Util.Validate)
local DataService = require(script.Parent.DataService)

local Api = {}

export type Deps = {
	data: any,
	rooms: any,
	loadout: any,
	skins: any,
	settings: any,
	crates: any,
	persistent: boolean,
	isStudio: boolean,
	matchContext: any?,
}

function Api.register(net: any, deps: Deps)
	local data, rooms, loadout, skins, settings, crates = deps.data, deps.rooms, deps.loadout, deps.skins, deps.settings, deps.crates
	local persistent, isStudio, matchContext = deps.persistent, deps.isStudio, deps.matchContext
	local S = Validate


	local function inviteCode(player: Player): string?
		local ok, joinData = pcall(function()
			return player:GetJoinData()
		end)
		if ok and type(joinData) == "table" and type(joinData.LaunchData) == "string" then
			return RoomRules.normalizeCode(joinData.LaunchData)
		end
		return nil
	end

	net:handle("GetProfile", "none", 10, 10, function(player)
		local profile = data:waitFor(player, 30)
		if not profile then
			return { ok = false, err = "no_profile" }
		end
		return {
			ok = true,
			profile = DataService.view(profile),
			currencyName = Economy.CurrencyName,
			persistent = persistent,
			studio = isStudio,
			inMatch = matchContext ~= nil,
			room = nil,
			-- convite de amigo (Lobby > CONVIDAR AMIGOS): só o código da sala viaja no LaunchData; a senha nunca
			invite = inviteCode(player),
		}
	end)

	net:handle("ListRooms", "none", 6, 10, function(_player)
		return rooms:listPublic()
	end)

	net:handle("CreateRoom", {
		name = S.string(1, 24),
		map = S.string(1, 16),
		visibility = S.enum({ "public", "private" }),
		password = S.optional(S.string(0, 32)),
	}, 3, 15, function(player, p)
		if not data:get(player) then
			return { ok = false, err = "no_profile" }
		end
		return rooms:create(player, p)
	end)

	net:handle("JoinRoom", {
		code = S.string(1, 16),
		password = S.optional(S.string(0, 32)),
	}, 8, 20, function(player, p)
		if not data:get(player) then
			return { ok = false, err = "no_profile" }
		end
		return rooms:join(player, p.code, p.password)
	end)

	net:handle("LeaveRoom", "none", 6, 10, function(player)
		return rooms:leave(player, "request")
	end)

	net:handle("SetReady", { ready = S.boolean() }, 10, 10, function(player, p)
		return rooms:setReady(player, p.ready)
	end)

	net:handle("KickPlayer", { userId = S.integer(1, 2 ^ 53) }, 6, 10, function(player, p)
		return rooms:kick(player, p.userId)
	end)

	net:handle("StartMatch", "none", 3, 10, function(player)
		return rooms:start(player)
	end)

	net:handle("BuyItem", { kind = S.enum({ "pistol", "melee", "accessory" }), id = S.string(1, 40) }, 6, 10, function(player, p)
		return loadout:buy(player, p.kind, p.id)
	end)

	net:handle("Equip", {
		kind = S.enum({ "pistol", "melee", "accessory", "character" }),
		id = S.optional(S.string(1, 40)),
		weapon = S.optional(S.string(1, 40)),
		slot = S.optional(S.enum({ "Optic", "Muzzle", "Magazine" })),
	}, 15, 10, function(player, p)
		if p.kind == "pistol" and p.id then
			return loadout:equipPistol(player, p.id)
		elseif p.kind == "melee" and p.id then
			return loadout:equipMelee(player, p.id)
		elseif p.kind == "character" and p.id then
			return loadout:setCharacter(player, p.id)
		elseif p.kind == "accessory" and p.weapon and p.slot then
			return loadout:equipAccessory(player, p.weapon, p.slot, p.id)
		end
		return { ok = false, err = "bad_request" }
	end)

	net:handle("EquipSkin", { weapon = S.string(1, 40), skin = S.string(1, 40) }, 15, 10, function(player, p)
		return skins:equip(player, p.weapon, p.skin)
	end)

	net:handle("GetCrateStatus", "none", 6, 10, function(player)
		return crates:status(player)
	end)

	net:handle("BuyCrate", { crate = S.string(1, 40) }, 4, 10, function(player, p)
		return crates:buyWithCurrency(player, p.crate)
	end)

	net:handle("PromptCrateRobux", { crate = S.string(1, 40) }, 3, 10, function(player, p)
		return crates:promptRobux(player, p.crate)
	end)

	net:handle("OpenCrate", { crate = S.string(1, 40) }, 4, 10, function(player, p)
		return crates:open(player, p.crate)
	end)

	-- configurações: só a forma geral é conferida aqui; SettingsSchema.sanitize trata cada valor
	local function settingsShape(p: any): boolean
		if type(p) ~= "table" or getmetatable(p) ~= nil or type(p.settings) ~= "table" then
			return false
		end
		local n = 0
		for k in p do
			n += 1
			if k ~= "settings" or n > 1 then
				return false
			end
		end
		for k, section in p.settings do
			if (k ~= "audio" and k ~= "sensitivity" and k ~= "graphics") or type(section) ~= "table" then
				return false
			end
			local c = 0
			for kk, v in section do
				c += 1
				if c > 12 or type(kk) ~= "string" or (type(v) ~= "number" and type(v) ~= "boolean") then
					return false
				end
			end
		end
		return true
	end
	net:handle("SaveSettings", settingsShape, 6, 10, function(player, p)
		return settings:save(player, p.settings)
	end)

	-- Ferramentas de teste: SOMENTE no Roblox Studio (recusadas na experiência publicada).
	net:handle("DevAction", {
		action = S.enum({ "grant_currency", "grant_crate" }),
		amount = S.optional(S.integer(1, 1_000_000)),
		crate = S.optional(S.string(1, 40)),
	}, 5, 10, function(player, p)
		if not isStudio then
			return { ok = false, err = "bad_request" }
		end
		return data:exclusive(player, function(profile)
			local d = profile.data
			if p.action == "grant_currency" and p.amount then
				d.currency = math.min(Economy.MaxBalance, d.currency + p.amount)
			elseif p.action == "grant_crate" and p.crate and Crates.get(p.crate) then
				d.crates[p.crate] = (d.crates[p.crate] or 0) + 1
			else
				return { ok = false, err = "bad_request" }
			end
			data:changed(player)
			return { ok = true }
		end)
	end)
end

return Api
