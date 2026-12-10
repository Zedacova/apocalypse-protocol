--!strict
-- Dados persistentes dos jogadores (DataStoreService), com:
--  * trava de sessão: só um servidor por vez escreve o perfil (evita perda e duplicação ao trocar de servidor);
--  * esquema versionado com migração (Schema.lua);
--  * chamadas protegidas com novas tentativas e espera crescente;
--  * salvamento periódico, ao sair e no desligamento do servidor (BindToClose);
--  * operações exclusivas por jogador (compras/aberturas não rodam em paralelo: chamadas repetidas são recusadas).

local Schema = require(script.Parent.Schema)

local DataService = {}
DataService.__index = DataService

DataService.LOCK_STALE = 150 -- s sem renovação = sessão de servidor morto
DataService.AUTOSAVE = 60
DataService.LOAD_ATTEMPTS = 8

export type Profile = {
	userId: number,
	data: any,
	meta: any,
	dirty: boolean,
	busy: boolean,
	released: boolean,
}

type Deps = {
	store: any, -- DataStore
	jobId: string,
	now: () -> number,
	wait: (number) -> (),
	onChanged: ((player: any, profile: Profile) -> ())?,
	log: ((string) -> ())?,
}

function DataService.new(deps: Deps)
	local self = setmetatable({
		store = deps.store,
		jobId = deps.jobId,
		now = deps.now,
		wait = deps.wait,
		onChanged = deps.onChanged,
		log = deps.log or warn,
		profiles = {} :: { [any]: Profile },
		loading = {} :: { [any]: boolean },
		waiters = {} :: { [any]: { thread } },
	}, DataService)
	return self
end

local function deepCopy(v: any): any
	if type(v) ~= "table" then
		return v
	end
	local out = {}
	for k, x in v do
		out[k] = deepCopy(x)
	end
	return out
end
DataService.deepCopy = deepCopy

local function key(userId: number): string
	return "player_" .. tostring(userId)
end

-- Chamada protegida com novas tentativas (erros de rede/limite do DataStore).
function DataService._retry(self, what: string, fn: () -> any): (boolean, any)
	local delay = 1
	local lastErr
	for attempt = 1, 4 do
		local ok, result = pcall(fn)
		if ok then
			return true, result
		end
		lastErr = result
		self.log(string.format("[DataService] %s falhou (tentativa %d): %s", what, attempt, tostring(result)))
		if attempt < 4 then
			self.wait(delay)
			delay *= 2
		end
	end
	return false, lastErr
end

-- Carrega e trava o perfil. Retorna o perfil ou nil + motivo.
function DataService.load(self, player: any): (Profile?, string?)
	if self.profiles[player] then
		return self.profiles[player], nil
	end
	if self.loading[player] then
		return nil, "loading"
	end
	self.loading[player] = true
	local userId = player.UserId
	local doc, reason
	for attempt = 1, DataService.LOAD_ATTEMPTS do
		local blocked = false
		local migrateErr: string? = nil
		local ok, result = self:_retry("load " .. key(userId), function()
			return self.store:UpdateAsync(key(userId), function(old)
				blocked = false
				migrateErr = nil
				local d, err = Schema.migrate(old)
				if not d then
					migrateErr = err
					return nil
				end
				local lock = d.meta.lock
				if lock and lock.job ~= self.jobId and self.now() - (lock.t or 0) < DataService.LOCK_STALE then
					blocked = true
					return nil -- não escreve: outro servidor ainda está com o perfil
				end
				d.meta.lock = { job = self.jobId, t = self.now() }
				return d
			end)
		end)
		if not ok then
			reason = "datastore_error"
			break
		end
		if migrateErr then
			reason = migrateErr
			break
		end
		if not blocked and type(result) == "table" then
			doc = result
			break
		end
		reason = "locked"
		if player.Parent == nil then
			break
		end
		self.wait(math.min(2 * attempt, 6))
	end
	self.loading[player] = nil
	if not doc then
		self:_wake(player)
		return nil, reason
	end
	-- valor retornado pelo UpdateAsync já é o documento salvo: migramos de novo para garantir as tabelas
	local d = Schema.migrate(doc)
	local profile: Profile = { userId = userId, data = d.data, meta = d.meta, dirty = false, busy = false, released = false }
	if player.Parent == nil then
		-- saiu durante o carregamento: libera a trava
		self.profiles[player] = profile
		self:release(player)
		self:_wake(player)
		return nil, "left"
	end
	self.profiles[player] = profile
	self:_wake(player)
	self:changed(player)
	return profile, nil
end

function DataService._wake(self, player: any)
	local list = self.waiters[player]
	self.waiters[player] = nil
	if list then
		for _, th in list do
			task.spawn(th)
		end
	end
end

function DataService.get(self, player: any): Profile?
	local p = self.profiles[player]
	if p and not p.released then
		return p
	end
	return nil
end

-- Espera o perfil carregar (para handlers que chegam cedo). Retorna nil se não carregar.
function DataService.waitFor(self, player: any, timeout: number): Profile?
	local p = self:get(player)
	if p then
		return p
	end
	if not self.loading[player] then
		return nil
	end
	local list = self.waiters[player] or {}
	self.waiters[player] = list
	local th = coroutine.running()
	table.insert(list, th)
	task.delay(timeout, function()
		local l = self.waiters[player]
		if l then
			local i = table.find(l, th)
			if i then
				table.remove(l, i)
				task.spawn(th)
			end
		end
	end)
	coroutine.yield()
	return self:get(player)
end

function DataService.markDirty(self, player: any)
	local p = self.profiles[player]
	if p then
		p.dirty = true
	end
end

function DataService.changed(self, player: any)
	local p = self.profiles[player]
	if p then
		p.dirty = true
		if self.onChanged then
			self.onChanged(player, p)
		end
	end
end

-- Executa `fn(profile)` com exclusividade por jogador. Uma segunda chamada enquanto a primeira roda é recusada
-- ("busy"): cliques repetidos e chamadas duplicadas não compram duas vezes.
function DataService.exclusive(self, player: any, fn: (Profile) -> ...any): ...any
	local p = self:get(player)
	if not p then
		return { ok = false, err = "no_profile" }
	end
	if p.busy then
		return { ok = false, err = "busy" }
	end
	p.busy = true
	local results = table.pack(pcall(fn, p))
	p.busy = false
	if not results[1] then
		self.log("[DataService] erro numa operação exclusiva: " .. tostring(results[2]))
		return { ok = false, err = "bad_request" }
	end
	return table.unpack(results, 2, results.n)
end

-- Grava o perfil. `release` = libera a trava (saída do jogador). Retorna true se gravou.
function DataService.save(self, player: any, release: boolean?): boolean
	local p = self.profiles[player]
	if not p or p.released then
		return false
	end
	Schema.trimReceipts(p.meta.receipts)
	local snapshot = deepCopy(p.data)
	local receipts = deepCopy(p.meta.receipts)
	local stolen = false
	local ok = self:_retry("save " .. key(p.userId), function()
		return self.store:UpdateAsync(key(p.userId), function(old)
			stolen = false
			local d, migrateErr = Schema.migrate(old)
			if migrateErr then
				-- documento de versão mais nova gravado por outro servidor: nunca sobrescrever
				stolen = true
				return nil
			end
			local lock = d and d.meta.lock
			if lock and lock.job ~= self.jobId then
				stolen = true
				return nil
			end
			-- recibos gravados por outra sessão anterior não se perdem
			local mergedReceipts = receipts
			if d then
				for id, t in d.meta.receipts do
					if mergedReceipts[id] == nil then
						mergedReceipts[id] = t
					end
				end
			end
			return {
				schema = Schema.VERSION,
				data = snapshot,
				meta = {
					lock = if release then nil else { job = self.jobId, t = self.now() },
					receipts = mergedReceipts,
					created = if d then d.meta.created else self.now(),
					updated = self.now(),
					saves = (if d then d.meta.saves else 0) + 1,
				},
			}
		end)
	end)
	if stolen then
		self.log("[DataService] trava perdida para outro servidor: " .. key(p.userId))
		p.released = true
		return false
	end
	if ok then
		p.dirty = false
		if release then
			p.released = true
		end
	end
	return ok
end

function DataService.release(self, player: any)
	local p = self.profiles[player]
	if p and not p.released then
		self:save(player, true)
	end
	self.profiles[player] = nil
end

-- Renova a trava e grava os perfis alterados (chamado a cada AUTOSAVE segundos).
function DataService.autosave(self)
	for player, p in self.profiles do
		if not p.released then
			self:save(player, false)
		end
	end
end

function DataService.releaseAll(self)
	local pending = 0
	for player in self.profiles do
		pending += 1
		task.spawn(function()
			self:release(player)
			pending -= 1
		end)
	end
	local t = 0
	while pending > 0 and t < 25 do
		self.wait(0.5)
		t += 0.5
	end
end

-- Dados que o cliente pode ver (sem trava, sem recibos).
function DataService.view(profile: Profile)
	local d = profile.data
	return {
		currency = d.currency,
		character = d.character,
		records = d.records,
		owned = d.owned,
		loadout = d.loadout,
		skins = d.skins,
		crates = d.crates,
		settings = d.settings,
	}
end

return DataService
