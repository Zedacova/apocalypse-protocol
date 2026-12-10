--!strict
-- Inicialização do servidor do Apocalypse Protocol (Roblox).
-- Monta os serviços com os serviços reais do Roblox e liga os remotes. Toda operação importante é decidida aqui.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local DataStoreService = game:GetService("DataStoreService")
local MemoryStoreService = game:GetService("MemoryStoreService")
local MessagingService = game:GetService("MessagingService")
local TeleportService = game:GetService("TeleportService")
local MarketplaceService = game:GetService("MarketplaceService")
local PolicyService = game:GetService("PolicyService")
local TextService = game:GetService("TextService")
local HttpService = game:GetService("HttpService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local Places = require(Shared.Config.Places)
local Economy = require(Shared.Config.Economy)
local Crates = require(Shared.Config.Crates)

local Services = script.Parent.Services
local Util = script.Parent.Util
local Validate = require(Util.Validate)
local LocalStores = require(Util.LocalStores)
local NetService = require(Services.NetService)
local DataService = require(Services.DataService)
local RoomService = require(Services.RoomService)
local MatchService = require(Services.MatchService)
local MapRegistry = require(Services.MapRegistry)
local LoadoutService = require(Services.LoadoutService)
local SkinService = require(Services.SkinService)
local CrateService = require(Services.CrateService)
local PurchaseService = require(Services.PurchaseService)
local SettingsService = require(Services.SettingsService)

local isStudio = RunService:IsStudio()
local jobId = if game.JobId ~= "" then game.JobId else ("studio-" .. HttpService:GenerateGUID(false))
local random = Random.new()

-- ------------------------------------------------------------------------------------------- armazenamentos
-- Na experiência publicada: DataStore e MemoryStore reais. No Studio sem acesso às APIs, armazenamento local
-- (com aviso): permite testar o menu, mas NADA é persistido.
local persistent = true
local playerStore: any, roomMap: any, publicMap: any, matchMap: any, messaging: any
do
	local ok = pcall(function()
		playerStore = DataStoreService:GetDataStore("AP_PlayerData_v1")
		roomMap = MemoryStoreService:GetHashMap("AP_Rooms")
		publicMap = MemoryStoreService:GetSortedMap("AP_PublicRooms")
		matchMap = MemoryStoreService:GetHashMap("AP_Matches")
		-- confirma o acesso (no Studio sem permissão isto falha)
		playerStore:GetAsync("__probe")
	end)
	if not ok then
		if not isStudio then
			error("[Apocalypse Protocol] DataStore/MemoryStore indisponíveis")
		end
		persistent = false
		warn("[Apocalypse Protocol] Studio sem acesso às APIs: usando armazenamento LOCAL. Nada será salvo. "
			.. "Ative 'Game Settings > Security > Enable Studio Access to API Services' para testar a persistência.")
		local clock = os.time
		playerStore = LocalStores.map(LocalStores.backend(), clock)
		roomMap = LocalStores.map(LocalStores.backend(), clock)
		publicMap = LocalStores.map(LocalStores.backend(), clock)
		matchMap = LocalStores.map(LocalStores.backend(), clock)
		messaging = LocalStores.messaging({})
	else
		messaging = MessagingService
	end
end
ReplicatedStorage:SetAttribute("AP_Persistent", persistent)
ReplicatedStorage:SetAttribute("AP_Studio", isStudio)

-- ------------------------------------------------------------------------------------------- serviços
local net = NetService.new(ReplicatedStorage, Net)

local data = DataService.new({
	store = playerStore,
	jobId = jobId,
	now = os.time,
	wait = task.wait,
	onChanged = function(player, profile)
		net:fire("ProfileUpdated", player, DataService.view(profile))
	end,
})

local function filterName(player: Player, text: string): string?
	local ok, result = pcall(function()
		local filtered = TextService:FilterStringAsync(text, player.UserId, Enum.TextFilterContext.PublicChat)
		return filtered:GetNonChatStringForBroadcastAsync()
	end)
	if ok and type(result) == "string" then
		return result
	end
	return nil
end

local match = MatchService.new({
	teleport = TeleportService,
	sessions = matchMap,
	placeId = Places.MatchPlaceId or game.PlaceId,
	ttl = Places.MatchSessionTtl,
	now = os.time,
	wait = task.wait,
})

local rooms = RoomService.new({
	hashMap = roomMap,
	sortedMap = publicMap,
	messaging = messaging,
	jobId = jobId,
	now = os.time,
	wait = task.wait,
	random = random,
	filterName = filterName,
	notify = function(player, view, reason)
		net:fire("LobbyUpdated", player, view, reason)
	end,
	getPlayer = function(userId)
		return Players:GetPlayerByUserId(userId)
	end,
	matchStart = function(room)
		return match:start(room)
	end,
	matchTeleport = function(players, room)
		return match:teleportPlayers(players, room)
	end,
	isStudio = isStudio,
})

local loadout = LoadoutService.new({ data = data, now = os.time })
local skins = SkinService.new({ data = data })
local settings = SettingsService.new({ data = data })

local crates = CrateService.new({
	data = data,
	random = random,
	now = os.time,
	isStudio = isStudio,
	getPolicy = function(player)
		local ok, info = pcall(function()
			return PolicyService:GetPolicyInfoForPlayerAsync(player)
		end)
		if not ok or type(info) ~= "table" then
			return false, nil
		end
		return true, info.ArePaidRandomItemsRestricted
	end,
	prompt = function(player, productId)
		MarketplaceService:PromptProductPurchase(player, productId)
	end,
	productPrice = function(productId)
		local ok, info = pcall(function()
			return MarketplaceService:GetProductInfo(productId, Enum.InfoType.Product)
		end)
		if ok and type(info) == "table" and type(info.PriceInRobux) == "number" then
			return info.PriceInRobux
		end
		return nil
	end,
})

local purchases = PurchaseService.new({
	data = data,
	getPlayer = function(userId)
		return Players:GetPlayerByUserId(userId)
	end,
	now = os.time,
	wait = task.wait,
	decision = { Granted = Enum.ProductPurchaseDecision.PurchaseGranted, NotProcessed = Enum.ProductPurchaseDecision.NotProcessedYet },
})
MarketplaceService.ProcessReceipt = function(receipt)
	return purchases:processReceipt(receipt)
end

-- ------------------------------------------------------------------------------------------- partida
-- Servidor reservado = partida: aceita só os membros da sala e carrega o mapa pelo id.
local matchContext = match:bootstrap(game.PrivateServerId, game.PrivateServerOwnerId)
if matchContext then
	workspace:SetAttribute("AP_MatchMap", matchContext.map)
	workspace:SetAttribute("AP_RoomCode", matchContext.code)
	task.spawn(function()
		MapRegistry.load(matchContext.map)
	end)
end

-- ------------------------------------------------------------------------------------------- jogadores
local function onPlayerAdded(player: Player)
	if matchContext and not match:isAllowed(player.UserId) then
		player:Kick("Você não faz parte desta partida.")
		return
	end
	local profile, reason = data:load(player)
	if not profile and reason ~= "left" and player.Parent then
		player:Kick(if reason == "locked"
			then "Seus dados ainda estão abertos em outro servidor. Aguarde alguns segundos e entre de novo."
			else "Não foi possível carregar seus dados agora. Tente novamente em instantes.")
	end
end
Players.PlayerAdded:Connect(onPlayerAdded)
for _, p in Players:GetPlayers() do
	task.spawn(onPlayerAdded, p)
end

Players.PlayerRemoving:Connect(function(player)
	rooms:playerRemoving(player)
	crates:playerRemoving(player)
	net:playerRemoving(player)
	data:release(player)
end)

game:BindToClose(function()
	data:releaseAll()
end)

task.spawn(function()
	while true do
		task.wait(DataService.AUTOSAVE)
		data:autosave()
	end
end)

if not matchContext then
	task.spawn(function()
		local ok, err = pcall(function()
			messaging:SubscribeAsync(RoomService.TOPIC, function(message)
				rooms:onMessage(message.Data)
			end)
		end)
		if not ok then
			warn("[Apocalypse Protocol] MessagingService indisponível; salas sincronizam só pelo batimento: " .. tostring(err))
		end
	end)
	task.spawn(function()
		while true do
			task.wait(RoomService.HEARTBEAT)
			rooms:heartbeat()
		end
	end)
end

-- ------------------------------------------------------------------------------------------- remotes
local S = Validate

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

print(string.format("[Apocalypse Protocol] servidor pronto (%s, persistência %s)", if matchContext then "partida" else "menu", if persistent then "ativa" else "LOCAL"))
