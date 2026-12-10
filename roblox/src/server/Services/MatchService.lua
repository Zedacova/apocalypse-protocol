--!strict
-- Início das partidas: reserva um servidor privado, registra a sessão (membros e mapa) no MemoryStore e
-- teleporta a sala. No servidor reservado, `bootstrap()` lê a sessão, aceita só os membros da sala e entrega o
-- contexto (mapa, código) ao gameplay — que será migrado depois e se liga por MatchService.context().

local MatchService = {}
MatchService.__index = MatchService

type Deps = {
	teleport: any, -- TeleportService
	sessions: any, -- MemoryStore HashMap "AP_Matches"
	placeId: number,
	ttl: number,
	now: () -> number,
	wait: (number) -> (),
	log: ((string) -> ())?,
}

function MatchService.new(deps: Deps)
	return setmetatable({
		teleport = deps.teleport,
		sessions = deps.sessions,
		placeId = deps.placeId,
		ttl = deps.ttl,
		now = deps.now,
		wait = deps.wait,
		log = deps.log or warn,
		ctx = nil :: any,
	}, MatchService)
end

-- Reserva o servidor e grava a sessão. Retorna (true, info) ou (false, erro).
function MatchService.start(self, room: any): (boolean, any)
	local ok, accessCode, privateServerId = pcall(function()
		return self.teleport:ReserveServer(self.placeId)
	end)
	if not ok or type(accessCode) ~= "string" then
		self.log("[MatchService] ReserveServer falhou: " .. tostring(accessCode))
		return false, "teleport_failed"
	end
	local members = {}
	for _, m in room.members do
		table.insert(members, m.id)
	end
	local session = {
		code = room.code,
		map = room.map,
		host = room.host,
		members = members,
		created = self.now(),
	}
	local stored = false
	for _ = 1, 3 do
		stored = pcall(function()
			self.sessions:SetAsync("m:" .. tostring(privateServerId), session, self.ttl)
		end)
		if stored then
			break
		end
		self.wait(0.5)
	end
	if not stored then
		return false, "store_unavailable"
	end
	return true, { placeId = self.placeId, access = accessCode, psid = privateServerId }
end

-- Teleporta os jogadores deste servidor para o servidor reservado da sala.
function MatchService.teleportPlayers(self, players: { any }, room: any): boolean
	local match = room.match
	if type(match) ~= "table" or type(match.access) ~= "string" then
		return false
	end
	for attempt = 1, 3 do
		local ok, err = pcall(function()
			local options = Instance.new("TeleportOptions")
			options.ReservedServerAccessCode = match.access
			options:SetTeleportData({ room = room.code, map = room.map })
			self.teleport:TeleportAsync(match.placeId, players, options)
		end)
		if ok then
			return true
		end
		self.log(string.format("[MatchService] TeleportAsync falhou (%d): %s", attempt, tostring(err)))
		self.wait(1.5 * attempt)
	end
	return false
end

-- No servidor reservado: carrega a sessão. Retorna o contexto ou nil se este servidor não é uma partida.
function MatchService.bootstrap(self, privateServerId: string, privateServerOwnerId: number)
	if privateServerId == "" or privateServerOwnerId ~= 0 then
		return nil
	end
	local session
	for _ = 1, 10 do
		local ok, value = pcall(function()
			return self.sessions:GetAsync("m:" .. privateServerId)
		end)
		if ok and type(value) == "table" then
			session = value
			break
		end
		self.wait(1)
	end
	if not session then
		self.log("[MatchService] sessão da partida não encontrada para " .. privateServerId)
		return nil
	end
	local allowed = {}
	for _, id in session.members do
		allowed[id] = true
	end
	self.ctx = { code = session.code, map = session.map, host = session.host, members = session.members, allowed = allowed }
	return self.ctx
end

function MatchService.context(self)
	return self.ctx
end

function MatchService.isAllowed(self, userId: number): boolean
	return self.ctx == nil or self.ctx.allowed[userId] == true
end

return MatchService
