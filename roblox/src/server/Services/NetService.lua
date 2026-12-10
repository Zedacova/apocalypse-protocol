--!strict
-- Cria os RemoteFunctions/RemoteEvents de Shared/Net.lua e protege cada um com:
--  * limite de frequência por jogador e por função;
--  * validação estrita do payload (tipos, limites, nenhum campo extra);
--  * pcall: um erro num handler nunca derruba o servidor nem vaza detalhes ao cliente.

local ServerRoot = script.Parent.Parent
local RateLimiter = require(ServerRoot.Util.RateLimiter)
local Validate = require(ServerRoot.Util.Validate)

local NetService = {}
NetService.__index = NetService

type Handler = (player: Player, payload: any) -> any

function NetService.new(parent: Instance, net: any)
	local folder = Instance.new("Folder")
	folder.Name = "Remotes"
	local functions = {}
	local events = {}
	for _, name in net.Functions do
		local rf = Instance.new("RemoteFunction")
		rf.Name = name
		rf.Parent = folder
		functions[name] = rf
	end
	for _, name in net.Events do
		local re = Instance.new("RemoteEvent")
		re.Name = name
		re.Parent = folder
		events[name] = re
	end
	folder.Parent = parent
	return setmetatable({ folder = folder, functions = functions, events = events, limiters = {} }, NetService)
end

-- `shape`: tabela de Validate (campos) ou "none" (payload nil ou tabela vazia) ou função de validação.
function NetService.handle(self, name: string, shape: any, capacity: number, window: number, handler: Handler)
	local rf = self.functions[name]
	assert(rf, "remote inexistente: " .. name)
	local limiter = RateLimiter.new(capacity, window)
	self.limiters[name] = limiter
	rf.OnServerInvoke = function(player: Player, payload: any)
		if not limiter:allow(player.UserId) then
			return { ok = false, err = "rate_limited" }
		end
		local valid
		if shape == "none" then
			valid = payload == nil or (type(payload) == "table" and next(payload) == nil and getmetatable(payload) == nil)
		elseif type(shape) == "function" then
			valid = shape(payload)
		else
			valid = Validate.shape(payload, shape)
		end
		if not valid then
			return { ok = false, err = "bad_request" }
		end
		local ok, result = pcall(handler, player, payload)
		if not ok then
			warn(string.format("[NetService] erro em %s: %s", name, tostring(result)))
			return { ok = false, err = "bad_request" }
		end
		if type(result) ~= "table" then
			return { ok = false, err = "bad_request" }
		end
		return result
	end
end

function NetService.fire(self, name: string, player: Player, ...: any)
	local re = self.events[name]
	if re and player.Parent then
		re:FireClient(player, ...)
	end
end

function NetService.playerRemoving(self, player: Player)
	for _, l in self.limiters do
		l:forget(player.UserId)
	end
end

return NetService
