-- Monta "servidores" simulados que compartilham os mesmos armazenamentos (DataStore/MemoryStore/Messaging em
-- memória de Server/Util/LocalStores.lua), com relógio controlado pelo teste.
local World = {}

function World.new(H, h)
	local w = { clock = 1000000, H = H, h = h }
	local LocalStores = h.module("Server/Util/LocalStores")
	local function now()
		return w.clock
	end
	w.now = now
	function w.advance(s)
		w.clock += s
	end
	w.backends = {
		player = LocalStores.backend(),
		rooms = LocalStores.backend(),
		public = LocalStores.backend(),
		matches = LocalStores.backend(),
	}
	w.bus = {}
	w.servers = {}
	w.teleports = {}

	function w.server(name, opts)
		opts = opts or {}
		local s = { name = name, players = {}, notices = {}, fired = {} }
		local DataService = h.module("Server/Services/DataService")
		local RoomService = h.module("Server/Services/RoomService")
		local LoadoutService = h.module("Server/Services/LoadoutService")
		local SkinService = h.module("Server/Services/SkinService")
		local CrateService = h.module("Server/Services/CrateService")
		local PurchaseService = h.module("Server/Services/PurchaseService")
		local SettingsService = h.module("Server/Services/SettingsService")
		local store = opts.store or LocalStores.map(w.backends.player, now)
		s.store = store
		s.data = DataService.new({
			store = store,
			jobId = name,
			now = now,
			wait = function(t)
				w.clock += t
			end,
			onChanged = function(player)
				table.insert(s.fired, { "ProfileUpdated", player.UserId })
			end,
			log = function() end,
		})
		local function getPlayer(userId)
			return s.players[userId]
		end
		s.rooms = RoomService.new({
			hashMap = LocalStores.map(w.backends.rooms, now),
			sortedMap = LocalStores.map(w.backends.public, now),
			messaging = LocalStores.messaging(w.bus),
			jobId = name,
			now = now,
			wait = function(t)
				w.clock += t
			end,
			random = opts.random or H.Random.new(#w.servers * 7919 + 17),
			filterName = function(_p, text)
				if text:find("PALAVRAO") then
					return string.rep("#", #text)
				end
				return text
			end,
			notify = function(player, view, reason)
				table.insert(s.notices, { userId = player.UserId, view = view, reason = reason })
				s.players[player.UserId].lastView = view
				s.players[player.UserId].lastReason = reason
			end,
			getPlayer = getPlayer,
			matchStart = opts.matchStart or function(room)
				return true, { placeId = 1, access = "ACCESS-" .. room.code, psid = "PS-" .. room.code }
			end,
			matchTeleport = function(players, room)
				for _, p in players do
					table.insert(w.teleports, { server = name, userId = p.UserId, code = room.code, map = room.map })
				end
				return true
			end,
			isStudio = opts.isStudio,
			log = function() end,
		})
		local messaging = LocalStores.messaging(w.bus)
		messaging:SubscribeAsync("AP_Rooms", function(msg)
			s.rooms:onMessage(msg.Data)
		end)
		s.loadout = LoadoutService.new({ data = s.data, now = now })
		s.skins = SkinService.new({ data = s.data })
		s.settings = SettingsService.new({ data = s.data })
		s.policyRestricted = false
		s.prompts = {}
		s.crates = CrateService.new({
			data = s.data,
			random = opts.random or H.Random.new(4242),
			now = now,
			isStudio = opts.isStudio == true,
			getPolicy = function()
				return true, s.policyRestricted
			end,
			prompt = function(player, productId)
				table.insert(s.prompts, { player.UserId, productId })
			end,
			productPrice = function()
				return 99
			end,
			log = function() end,
		})
		s.purchases = PurchaseService.new({
			data = s.data,
			getPlayer = getPlayer,
			now = now,
			wait = function(t)
				w.clock += t
			end,
			decision = { Granted = "PurchaseGranted", NotProcessed = "NotProcessedYet" },
			log = function() end,
		})
		function s.join(userId, name)
			local p = H.player(userId, name)
			s.players[userId] = p
			local profile, err = s.data:load(p)
			return p, profile, err
		end
		function s.leave(p)
			s.rooms:playerRemoving(p)
			p.Parent = nil
			s.players[p.UserId] = nil
			s.data:release(p)
		end
		-- servidor caiu: some sem salvar nem sair das salas
		function s.crash()
			for id in s.players do
				s.players[id] = nil
			end
			s.rooms.memberOf = {}
			s.rooms.watched = {}
		end
		table.insert(w.servers, s)
		return s
	end
	return w
end

return World
