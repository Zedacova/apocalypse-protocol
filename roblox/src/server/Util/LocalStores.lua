--!strict
-- Armazenamentos em memória com a MESMA interface usada do DataStore e do MemoryStore (UpdateAsync, GetAsync,
-- SetAsync, RemoveAsync, GetRangeAsync) e do MessagingService (PublishAsync/SubscribeAsync).
--
-- Usos:
--  * Roblox Studio SEM "Enable Studio Access to API Services": o menu continua testável num servidor local,
--    com um aviso claro de que nada é persistido (Main.server.lua só usa isto em RunService:IsStudio()).
--  * Testes automatizados (tests/roblox): vários "servidores" compartilham o mesmo backend para simular
--    salas entre servidores.
-- Os valores são copiados na escrita e na leitura (como a serialização real), então ninguém altera o
-- estado guardado por referência.

local LocalStores = {}

local function copy(v: any): any
	if type(v) ~= "table" then
		return v
	end
	local out = {}
	for k, x in v do
		out[k] = copy(x)
	end
	return out
end

-- Backend compartilhado: { values = { [key] = { v = valor, exp = número? } } }
function LocalStores.backend()
	return { values = {} }
end

-- Mapa chave/valor com expiração (HashMap/SortedMap do MemoryStore, ou DataStore sem expiração).
function LocalStores.map(backend: any, clock: () -> number)
	local m = {}
	local function live(key: string)
		local e = backend.values[key]
		if e and e.exp and e.exp <= clock() then
			backend.values[key] = nil
			return nil
		end
		return e
	end
	function m.GetAsync(_self, key: string)
		local e = live(key)
		return if e then copy(e.v) else nil
	end
	function m.SetAsync(_self, key: string, value: any, expiration: number?)
		backend.values[key] = { v = copy(value), exp = if expiration then clock() + expiration else nil }
		return true
	end
	function m.RemoveAsync(_self, key: string)
		backend.values[key] = nil
	end
	function m.UpdateAsync(_self, key: string, transform: (any) -> any, expiration: number?)
		local e = live(key)
		local new = transform(if e then copy(e.v) else nil)
		if new == nil then
			return nil
		end
		local exp = if expiration then clock() + expiration else (if e then e.exp else nil)
		backend.values[key] = { v = copy(new), exp = exp }
		return copy(new)
	end
	function m.GetRangeAsync(_self, _direction: any, count: number)
		local keys = {}
		for k in backend.values do
			if live(k) then
				table.insert(keys, k)
			end
		end
		table.sort(keys)
		local out = {}
		for i = 1, math.min(count, #keys) do
			table.insert(out, { key = keys[i], value = copy(backend.values[keys[i]].v) })
		end
		return out
	end
	return m
end

-- MessagingService em memória (entrega síncrona a todos os inscritos no tópico).
function LocalStores.messaging(bus: any)
	bus.topics = bus.topics or {}
	local s = {}
	function s.SubscribeAsync(_self, topic: string, callback: (any) -> ())
		bus.topics[topic] = bus.topics[topic] or {}
		table.insert(bus.topics[topic], callback)
		return { Disconnect = function() end }
	end
	function s.PublishAsync(_self, topic: string, data: any)
		for _, cb in bus.topics[topic] or {} do
			cb({ Data = copy(data), Sent = 0 })
		end
	end
	return s
end

return LocalStores
