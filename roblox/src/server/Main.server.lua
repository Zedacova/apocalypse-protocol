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

local Services = script.Parent.Services
local Util = script.Parent.Util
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
local Api = require(Services.Api)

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
Api.register(net, {
	data = data,
	rooms = rooms,
	loadout = loadout,
	skins = skins,
	settings = settings,
	crates = crates,
	persistent = persistent,
	isStudio = isStudio,
	matchContext = matchContext,
})

print(string.format("[Apocalypse Protocol] servidor pronto (%s, persistência %s)", if matchContext then "partida" else "menu", if persistent then "ativa" else "LOCAL"))
