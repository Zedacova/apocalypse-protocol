--!strict
-- Salas multiplayer (criação, listagem pública, entrada por código + senha, lobby de preparação, expulsão,
-- transferência de liderança e início da partida).
--
-- Estado efêmero ENTRE servidores no MemoryStoreService (nunca no DataStore):
--   HashMap  "AP_Rooms"        r:<CÓDIGO> -> sala completa (membros, prontos, hash da senha...). Toda alteração
--                              usa UpdateAsync (atômica): duas pessoas entrando ao mesmo tempo nunca passam de 4.
--   SortedMap "AP_PublicRooms" <CÓDIGO>   -> resumo da sala pública (sem senha/hash), lido pela listagem.
-- Sincronização: MessagingService "AP_Rooms" avisa os servidores que têm membros da sala; um batimento a cada
-- HEARTBEAT segundos renova os prazos, marca os membros vivos e remove quem caiu com o servidor.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local RoomRules = require(Shared.Rules.RoomRules)
local Maps = require(Shared.Generated.Maps)

local ServerRoot = script.Parent.Parent
local sha256 = require(ServerRoot.Util.Sha256)
local RateLimiter = require(ServerRoot.Util.RateLimiter)

local RoomService = {}
RoomService.__index = RoomService

RoomService.ROOM_TTL = 180 -- s (renovado pelo batimento)
RoomService.CLOSED_TTL = 60
RoomService.SUMMARY_TTL = 45
RoomService.HEARTBEAT = 10
RoomService.MEMBER_STALE = 40 -- s sem batimento do servidor do membro = removido
RoomService.KICK_BAN = 600 -- s que um expulso não pode voltar
RoomService.LIST_CACHE = 4 -- s de cache da listagem (todos os jogadores do servidor compartilham)
RoomService.LIST_LIMIT = 100
RoomService.TOPIC = "AP_Rooms"

type Deps = {
	hashMap: any,
	sortedMap: any,
	messaging: any?,
	jobId: string,
	now: () -> number,
	wait: (number) -> (),
	random: any, -- Random
	filterName: (player: any, text: string) -> string?,
	notify: (player: any, view: any?, reason: string?) -> (),
	getPlayer: (userId: number) -> any?,
	matchStart: ((room: any) -> (boolean, any))?, -- reserva o servidor da partida
	matchTeleport: ((players: { any }, room: any) -> boolean)?,
	isStudio: boolean?,
	log: ((string) -> ())?,
}

function RoomService.new(deps: Deps)
	local self = setmetatable({
		map = deps.hashMap,
		list = deps.sortedMap,
		messaging = deps.messaging,
		jobId = deps.jobId,
		now = deps.now,
		wait = deps.wait,
		random = deps.random,
		filterName = deps.filterName,
		notify = deps.notify,
		getPlayer = deps.getPlayer,
		matchStart = deps.matchStart,
		matchTeleport = deps.matchTeleport,
		isStudio = deps.isStudio == true,
		log = deps.log or warn,
		memberOf = {} :: { [number]: string }, -- userId local -> código
		watched = {} :: { [string]: boolean },
		teleported = {} :: { [string]: boolean },
		listCache = nil :: { t: number, rooms: { any } }?,
		joinLimiter = RateLimiter.new(8, 30, deps.now),
		passwordLimiter = RateLimiter.new(5, 60, deps.now),
		roomPasswordLimiter = RateLimiter.new(20, 60, deps.now),
	}, RoomService)
	return self
end

local function rkey(code: string): string
	return "r:" .. code
end

-- ------------------------------------------------------------------------------------------------ armazenamento
function RoomService._call(self, what: string, fn: () -> any): (boolean, any)
	local delay = 0.25
	local lastErr
	for attempt = 1, 3 do
		local ok, result = pcall(fn)
		if ok then
			return true, result
		end
		lastErr = result
		self.log(string.format("[RoomService] %s falhou (%d): %s", what, attempt, tostring(result)))
		if attempt < 3 then
			self.wait(delay)
			delay *= 2
		end
	end
	return false, lastErr
end

-- Atualização atômica da sala. `fn(room)` devolve (novaSala | nil, erro?). Retorna (ok, salaOuErro).
function RoomService._update(self, code: string, fn: (any) -> (any, string?), ttl: number?): (boolean, any)
	local err: string? = nil
	local ok, result = self:_call("update " .. code, function()
		return self.map:UpdateAsync(rkey(code), function(old)
			err = nil
			local new, e = fn(old)
			if e then
				err = e
				return nil
			end
			return new
		end, ttl or RoomService.ROOM_TTL)
	end)
	if not ok then
		return false, "store_unavailable"
	end
	if err then
		return false, err
	end
	return true, result
end

function RoomService._read(self, code: string): (boolean, any)
	return self:_call("read " .. code, function()
		return self.map:GetAsync(rkey(code))
	end)
end

function RoomService._publish(self, code: string)
	if not self.messaging then
		return
	end
	task.spawn(function()
		pcall(function()
			self.messaging:PublishAsync(RoomService.TOPIC, { c = code, j = self.jobId })
		end)
	end)
end

function RoomService._summary(room: any)
	return {
		code = room.code,
		name = room.name,
		map = room.map,
		hostName = room.hostName,
		count = #room.members,
		max = RoomRules.MAX_PLAYERS,
		hasPassword = room.pw ~= nil,
		status = room.status,
		updated = room.updated,
	}
end

function RoomService._syncSummary(self, room: any)
	if room.vis ~= "public" then
		return
	end
	if room.status == RoomRules.Status.Closed or #room.members == 0 then
		self:_call("summary remove", function()
			return self.list:RemoveAsync(room.code)
		end)
	else
		self:_call("summary set", function()
			return self.list:SetAsync(room.code, RoomService._summary(room), RoomService.SUMMARY_TTL)
		end)
	end
	self.listCache = nil
end

-- ------------------------------------------------------------------------------------------------ utilidades
function RoomService._genCode(self): string
	local a = RoomRules.CODE_ALPHABET
	local out = table.create(RoomRules.CODE_LENGTH)
	for i = 1, RoomRules.CODE_LENGTH do
		local n = self.random:NextInteger(1, #a)
		out[i] = a:sub(n, n)
	end
	return table.concat(out)
end

function RoomService._salt(self): string
	local parts = table.create(4)
	for i = 1, 4 do
		parts[i] = string.format("%08x", self.random:NextInteger(0, 0x7fffffff))
	end
	return table.concat(parts)
end

local function hashPassword(salt: string, password: string): string
	return sha256(salt .. ":" .. password)
end

local function findMember(room: any, userId: number): (number?, any)
	for i, m in room.members do
		if m.id == userId then
			return i, m
		end
	end
	return nil, nil
end

-- Escolhe o novo criador: quem entrou primeiro entre os que ficaram.
local function transferHost(room: any)
	local best = nil
	for _, m in room.members do
		if not best or m.joined < best.joined then
			best = m
		end
	end
	if best then
		room.host = best.id
		room.hostName = best.dn
	end
end

-- Visão da sala para um jogador (nunca inclui senha/hash).
function RoomService.view(room: any, forUserId: number)
	local members = {}
	local allReady = #room.members > 0
	for _, m in room.members do
		table.insert(members, { userId = m.id, name = m.name, displayName = m.dn, ready = m.ready, isHost = m.id == room.host })
		if not m.ready then
			allReady = false
		end
	end
	local isHost = room.host == forUserId
	return {
		code = room.code,
		name = room.name,
		map = room.map,
		visibility = room.vis,
		hasPassword = room.pw ~= nil,
		hostId = room.host,
		hostName = room.hostName,
		status = room.status,
		members = members,
		max = RoomRules.MAX_PLAYERS,
		you = forUserId,
		isHost = isHost,
		allReady = allReady,
		canStart = isHost and allReady and room.status == RoomRules.Status.Waiting,
	}
end

function RoomService._member(self, player: any)
	return {
		id = player.UserId,
		name = player.Name,
		dn = player.DisplayName,
		ready = false,
		joined = self.now(),
		seen = self.now(),
		job = self.jobId,
	}
end

function RoomService.currentCode(self, player: any): string?
	return self.memberOf[player.UserId]
end

function RoomService._track(self, player: any, code: string?)
	self.memberOf[player.UserId] = code
	self:_recountWatched()
end

function RoomService._recountWatched(self)
	local w = {}
	for _, code in self.memberOf do
		w[code] = true
	end
	self.watched = w
end

-- Envia a sala atual a todos os jogadores DESTE servidor que estão nela (e avisa quem saiu dela).
function RoomService._pushLocal(self, code: string, room: any?)
	for userId, c in self.memberOf do
		if c == code then
			local player = self.getPlayer(userId)
			if player then
				local inRoom = room and findMember(room, userId) ~= nil
				if room and inRoom and room.status ~= RoomRules.Status.Closed then
					self.notify(player, RoomService.view(room, userId), nil)
				else
					local reason = "closed"
					if room and room.kicked and room.kicked[tostring(userId)] then
						reason = "kicked"
					end
					self.memberOf[userId] = nil
					self.notify(player, nil, reason)
				end
			else
				self.memberOf[userId] = nil
			end
		end
	end
	self:_recountWatched()
	-- partida iniciada: este servidor envia os seus membros
	if room and room.status == RoomRules.Status.InMatch and room.match and not self.teleported[code] then
		local local_ = {}
		for _, m in room.members do
			local p = self.getPlayer(m.id)
			if p then
				table.insert(local_, p)
			end
		end
		if #local_ > 0 and self.matchTeleport then
			self.teleported[code] = true
			task.spawn(function()
				local ok = self.matchTeleport(local_, room)
				if not ok then
					self.teleported[code] = nil
					for _, p in local_ do
						self.notify(p, RoomService.view(room, p.UserId), "teleport_failed")
					end
				end
			end)
		end
	end
end

-- ------------------------------------------------------------------------------------------------ operações
function RoomService.create(self, player: any, req: any)
	local okName, nameErr = RoomRules.validateName(req.name)
	if not okName then
		return { ok = false, err = "bad_request", message = nameErr }
	end
	if not RoomRules.isMapId(req.map) then
		return { ok = false, err = "bad_request", message = "Mapa inválido" }
	end
	if not RoomRules.validVisibility(req.visibility) then
		return { ok = false, err = "bad_request", message = "Visibilidade inválida" }
	end
	local okPw, pwErr = RoomRules.validatePassword(req.password, req.visibility)
	if not okPw then
		return { ok = false, err = "bad_request", message = pwErr }
	end
	local name = self.filterName(player, (req.name :: string):match("^%s*(.-)%s*$") :: string)
	if not name or name == "" then
		return { ok = false, err = "name_filtered" }
	end
	if self.memberOf[player.UserId] then
		self:leave(player, "switch")
	end
	local pw = nil
	if type(req.password) == "string" and req.password ~= "" then
		local salt = self:_salt()
		pw = { s = salt, h = hashPassword(salt, req.password) }
	end
	local now = self.now()
	local member = self:_member(player)
	local created: any = nil
	for _ = 1, 12 do
		local code = self:_genCode()
		local ok, result = self:_update(code, function(old)
			if old ~= nil then
				return nil, "collision" -- código já em uso por uma sala ativa: tenta outro
			end
			return {
				v = 1,
				code = code,
				name = name,
				map = req.map,
				vis = req.visibility,
				pw = pw,
				host = player.UserId,
				hostName = player.DisplayName,
				created = now,
				updated = now,
				status = RoomRules.Status.Waiting,
				members = { member },
				kicked = {},
			}, nil
		end)
		if ok then
			created = result
			break
		elseif result ~= "collision" then
			return { ok = false, err = result }
		end
	end
	if not created then
		return { ok = false, err = "store_unavailable" }
	end
	self:_track(player, created.code)
	self:_syncSummary(created)
	local view = RoomService.view(created, player.UserId)
	self.notify(player, view, nil)
	return { ok = true, room = view, code = created.code }
end

function RoomService.join(self, player: any, rawCode: any, password: any)
	if not self.joinLimiter:allow(player.UserId) then
		return { ok = false, err = "rate_limited" }
	end
	local code = RoomRules.normalizeCode(rawCode)
	if not code then
		return { ok = false, err = "not_found" }
	end
	if password ~= nil and type(password) ~= "string" then
		return { ok = false, err = "bad_request" }
	end
	if self.memberOf[player.UserId] == code then
		local ok, room = self:_read(code)
		if ok and room and findMember(room, player.UserId) then
			return { ok = true, room = RoomService.view(room, player.UserId), code = code }
		end
	end
	-- tentativas de senha limitadas por jogador e por sala (força bruta)
	if password ~= nil and password ~= "" then
		if not self.passwordLimiter:allow(player.UserId) or not self.roomPasswordLimiter:allow(code) then
			return { ok = false, err = "too_many_attempts" }
		end
	end
	local member = self:_member(player)
	local now = self.now()
	local ok, result = self:_update(code, function(room)
		if room == nil then
			return nil, "not_found"
		end
		if room.status == RoomRules.Status.Closed then
			return nil, "closed"
		end
		if room.status ~= RoomRules.Status.Waiting then
			return nil, "started"
		end
		local ban = room.kicked and room.kicked[tostring(player.UserId)]
		if ban and ban > now then
			return nil, "kicked"
		end
		if findMember(room, player.UserId) then
			return room, nil
		end
		if room.pw then
			if type(password) ~= "string" or password == "" or hashPassword(room.pw.s, password) ~= room.pw.h then
				return nil, "wrong_password"
			end
		end
		if #room.members >= RoomRules.MAX_PLAYERS then
			return nil, "full"
		end
		table.insert(room.members, member)
		room.updated = now
		return room, nil
	end)
	if not ok then
		return { ok = false, err = result }
	end
	local previous = self.memberOf[player.UserId]
	if previous and previous ~= code then
		self:leave(player, "switch")
	end
	self:_track(player, code)
	self:_syncSummary(result)
	self:_pushLocal(code, result)
	self:_publish(code)
	return { ok = true, room = RoomService.view(result, player.UserId), code = code }
end

-- Sai da sala atual. Se era o criador, a liderança passa para quem entrou primeiro; sem ninguém, a sala é
-- encerrada (fica marcada como "closed" por CLOSED_TTL para que entradas atrasadas recebam "Sala encerrada").
function RoomService.leave(self, player: any, _why: string?)
	local code = self.memberOf[player.UserId]
	if not code then
		return { ok = true }
	end
	self.memberOf[player.UserId] = nil
	self:_recountWatched()
	local userId = player.UserId
	local closed = false
	local ok, result = self:_update(code, function(room)
		if room == nil then
			return nil, "not_found"
		end
		if room.status ~= RoomRules.Status.Waiting and room.status ~= RoomRules.Status.Starting then
			return nil, "gone" -- já foi para a partida: nada a mudar no lobby
		end
		local i = findMember(room, userId)
		if not i then
			return nil, "gone"
		end
		table.remove(room.members, i)
		room.updated = self.now()
		if #room.members == 0 then
			room.status = RoomRules.Status.Closed
			closed = true
		elseif room.host == userId then
			transferHost(room)
		end
		return room, nil
	end, nil)
	if ok then
		if closed then
			-- prazo curto para a sala encerrada
			self:_call("close ttl", function()
				return self.map:SetAsync(rkey(code), result, RoomService.CLOSED_TTL)
			end)
		end
		self:_syncSummary(result)
		self:_pushLocal(code, result)
		self:_publish(code)
	end
	if player.Parent ~= nil then
		self.notify(player, nil, "left")
	end
	return { ok = true }
end

function RoomService.setReady(self, player: any, ready: boolean)
	local code = self.memberOf[player.UserId]
	if not code then
		return { ok = false, err = "not_in_room" }
	end
	local ok, result = self:_update(code, function(room)
		if room == nil then
			return nil, "closed"
		end
		if room.status ~= RoomRules.Status.Waiting then
			return nil, "started"
		end
		local _, m = findMember(room, player.UserId)
		if not m then
			return nil, "not_in_room"
		end
		m.ready = ready
		room.updated = self.now()
		return room, nil
	end)
	if not ok then
		return { ok = false, err = result }
	end
	self:_pushLocal(code, result)
	self:_publish(code)
	return { ok = true, room = RoomService.view(result, player.UserId) }
end

function RoomService.kick(self, player: any, targetId: number)
	local code = self.memberOf[player.UserId]
	if not code then
		return { ok = false, err = "not_in_room" }
	end
	if targetId == player.UserId then
		return { ok = false, err = "self_kick" }
	end
	local ok, result = self:_update(code, function(room)
		if room == nil then
			return nil, "closed"
		end
		if room.host ~= player.UserId then
			return nil, "not_host"
		end
		if room.status ~= RoomRules.Status.Waiting then
			return nil, "started"
		end
		local i = findMember(room, targetId)
		if not i then
			return nil, "bad_request"
		end
		table.remove(room.members, i)
		room.kicked = room.kicked or {}
		room.kicked[tostring(targetId)] = self.now() + RoomService.KICK_BAN
		room.updated = self.now()
		return room, nil
	end)
	if not ok then
		return { ok = false, err = result }
	end
	self:_syncSummary(result)
	self:_pushLocal(code, result)
	self:_publish(code)
	return { ok = true, room = RoomService.view(result, player.UserId) }
end

function RoomService.start(self, player: any)
	local code = self.memberOf[player.UserId]
	if not code then
		return { ok = false, err = "not_in_room" }
	end
	-- 1) o servidor confere de novo: criador, sala aguardando, todos prontos, dentro do limite
	local ok, room = self:_update(code, function(r)
		if r == nil then
			return nil, "closed"
		end
		if r.host ~= player.UserId then
			return nil, "not_host"
		end
		if r.status ~= RoomRules.Status.Waiting then
			return nil, "started"
		end
		if #r.members < 1 or #r.members > RoomRules.MAX_PLAYERS then
			return nil, "bad_request"
		end
		for _, m in r.members do
			if not m.ready then
				return nil, "not_ready"
			end
			-- membro sem batimento recente (servidor caiu): não inicia com ele
			if self.now() - (m.seen or 0) > RoomService.MEMBER_STALE then
				return nil, "not_ready"
			end
		end
		r.status = RoomRules.Status.Starting
		r.updated = self.now()
		return r, nil
	end)
	if not ok then
		return { ok = false, err = room }
	end
	self:_pushLocal(code, room)
	self:_publish(code)
	-- 2) reserva o servidor da partida
	local started, info = false, "teleport_failed"
	if self.isStudio then
		info = "studio_teleport"
	elseif self.matchStart then
		started, info = self.matchStart(room)
	end
	if not started then
		self:_update(code, function(r)
			if r and r.status == RoomRules.Status.Starting then
				r.status = RoomRules.Status.Waiting
				r.updated = self.now()
			end
			return r, nil
		end)
		local _, r2 = self:_read(code)
		if r2 then
			self:_pushLocal(code, r2)
		end
		self:_publish(code)
		return { ok = false, err = if type(info) == "string" then info else "teleport_failed" }
	end
	-- 3) registra a partida na sala; cada servidor envia os seus membros (inclusive este)
	local ok2, final = self:_update(code, function(r)
		if r == nil or r.status ~= RoomRules.Status.Starting then
			return nil, "closed"
		end
		r.status = RoomRules.Status.InMatch
		r.match = info
		r.updated = self.now()
		return r, nil
	end)
	if not ok2 then
		return { ok = false, err = final }
	end
	self:_syncSummary(final)
	self:_pushLocal(code, final)
	self:_publish(code)
	return { ok = true }
end

-- Lista as salas públicas (sem as privadas, sem senhas). Cache curto compartilhado pelo servidor.
function RoomService.listPublic(self)
	local now = self.now()
	if self.listCache and now - self.listCache.t < RoomService.LIST_CACHE then
		return { ok = true, rooms = self.listCache.rooms }
	end
	local ok, entries = self:_call("list", function()
		return self.list:GetRangeAsync(Enum.SortDirection.Ascending, RoomService.LIST_LIMIT)
	end)
	if not ok then
		return { ok = false, err = "store_unavailable" }
	end
	local rooms = {}
	for _, e in entries do
		local s = e.value
		if type(s) == "table" and s.status ~= RoomRules.Status.Closed and Maps.Maps[s.map] then
			local joinable = s.status == RoomRules.Status.Waiting and s.count < s.max
			table.insert(rooms, {
				code = s.code,
				name = s.name,
				map = s.map,
				hostName = s.hostName,
				count = s.count,
				max = s.max,
				hasPassword = s.hasPassword,
				status = if s.status == RoomRules.Status.Waiting and s.count >= s.max then "full" else s.status,
				joinable = joinable,
			})
		end
	end
	table.sort(rooms, function(a, b)
		if a.joinable ~= b.joinable then
			return a.joinable
		end
		return a.code < b.code
	end)
	self.listCache = { t = now, rooms = rooms }
	return { ok = true, rooms = rooms }
end

-- Mensagem de outro servidor: recarrega a sala se houver membros dela aqui.
function RoomService.onMessage(self, data: any)
	if type(data) ~= "table" or type(data.c) ~= "string" then
		return
	end
	if data.j == self.jobId then
		return
	end
	if not self.watched[data.c] then
		return
	end
	local ok, room = self:_read(data.c)
	if ok then
		self:_pushLocal(data.c, room)
	end
end

-- Batimento: renova prazos, marca os membros deste servidor como vivos e remove membros de servidores mortos.
function RoomService.heartbeat(self)
	local now = self.now()
	for code in self.watched do
		local localIds = {}
		for userId, c in self.memberOf do
			if c == code then
				localIds[userId] = true
			end
		end
		local closed = false
		local ok, room = self:_update(code, function(r)
			if r == nil then
				return nil, "gone"
			end
			if r.status == RoomRules.Status.Closed then
				return nil, "gone"
			end
			for _, m in r.members do
				if localIds[m.id] then
					m.seen = now
					m.job = self.jobId
				end
			end
			if r.status == RoomRules.Status.Waiting then
				local hostAlive = false
				for i = #r.members, 1, -1 do
					local m = r.members[i]
					if now - (m.seen or 0) > RoomService.MEMBER_STALE then
						table.remove(r.members, i)
					elseif m.id == r.host then
						hostAlive = true
					end
				end
				if #r.members == 0 then
					r.status = RoomRules.Status.Closed
					closed = true
				elseif not hostAlive then
					transferHost(r)
				end
				-- expulsões vencidas saem da lista
				for uid, t in r.kicked or {} do
					if t <= now then
						r.kicked[uid] = nil
					end
				end
			end
			return r, nil
		end, nil)
		if ok then
			if closed then
				self:_call("close ttl", function()
					return self.map:SetAsync(rkey(code), room, RoomService.CLOSED_TTL)
				end)
			end
			self:_syncSummary(room)
			self:_pushLocal(code, room)
		elseif room == "gone" then
			local _, r = self:_read(code)
			self:_pushLocal(code, r)
		end
	end
end

function RoomService.playerRemoving(self, player: any)
	if self.memberOf[player.UserId] then
		self:leave(player, "left")
	end
	self.joinLimiter:forget(player.UserId)
	self.passwordLimiter:forget(player.UserId)
end

return RoomService
