-- Harness de testes em Lune: monta uma árvore virtual igual à do Rojo (default.project.json) e carrega os
-- ModuleScripts reais do projeto com `script`, `require` e `game` simulados. Assim os testes exercitam o mesmo
-- código que roda no Roblox (serviços do servidor e regras compartilhadas), com armazenamentos em memória.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local task = require("@lune/task")
local roblox = require("@lune/roblox")

local Harness = {}

local ROOT = "roblox/src"

-- ------------------------------------------------------------------------------------------- árvore virtual
local Node = {}
Node.__index = function(self, k)
	local m = rawget(Node, k)
	if m then
		return m
	end
	local children = rawget(self, "_children")
	if children and children[k] then
		return children[k]
	end
	return nil
end

local function node(name, className, path, parent)
	local n = setmetatable({ Name = name, ClassName = className, _path = path, _children = {}, Parent = parent }, Node)
	if parent then
		parent._children[name] = n
	end
	return n
end

function Node.FindFirstChild(self, name)
	return self._children[name]
end
function Node.WaitForChild(self, name)
	local c = self._children[name]
	assert(c, "WaitForChild: " .. tostring(name) .. " não existe em " .. self.Name)
	return c
end
function Node.GetChildren(self)
	local out = {}
	for _, c in self._children do
		table.insert(out, c)
	end
	return out
end
function Node.IsA(self, cls)
	return self.ClassName == cls
end
function Node.SetAttribute(self, k, v)
	self._attrs = self._attrs or {}
	self._attrs[k] = v
end
function Node.GetAttribute(self, k)
	return self._attrs and self._attrs[k]
end

local function mount(dir, parent)
	for _, entry in fs.readDir(dir) do
		local full = dir .. "/" .. entry
		if fs.isDir(full) then
			mount(full, node(entry, "Folder", nil, parent))
		elseif entry:match("%.server%.lua$") then
			node(entry:gsub("%.server%.lua$", ""), "Script", full, parent)
		elseif entry:match("%.client%.lua$") then
			node(entry:gsub("%.client%.lua$", ""), "LocalScript", full, parent)
		elseif entry:match("%.lua$") then
			node(entry:gsub("%.lua$", ""), "ModuleScript", full, parent)
		end
	end
end

-- ------------------------------------------------------------------------------------------- Random simulado
local function makeRandom(seed)
	local state = (seed or 12345) % 2147483647
	if state <= 0 then
		state += 2147483646
	end
	local r = {}
	function r.NextInteger(_self, a, b)
		state = (state * 48271) % 2147483647
		return a + (state % (b - a + 1))
	end
	function r.NextNumber(_self)
		state = (state * 48271) % 2147483647
		return state / 2147483647
	end
	return r
end
Harness.Random = { new = makeRandom }

-- ------------------------------------------------------------------------------------------- carregamento
function Harness.new()
	local h = { cache = {}, services = {} }
	local dm = node("game", "DataModel", nil, nil)
	local RS = node("ReplicatedStorage", "ReplicatedStorage", nil, dm)
	local SSS = node("ServerScriptService", "ServerScriptService", nil, dm)
	mount(ROOT .. "/shared", node("Shared", "Folder", nil, RS))
	mount(ROOT .. "/server", node("Server", "Folder", nil, SSS))
	h.ReplicatedStorage = RS
	h.ServerScriptService = SSS
	h.services.ReplicatedStorage = RS
	h.services.ServerScriptService = SSS
	h.services.ServerStorage = node("ServerStorage", "ServerStorage", nil, dm)

	local game = {}
	function game.GetService(_self, name)
		local s = h.services[name]
		assert(s, "serviço não simulado: " .. tostring(name))
		return s
	end
	h.game = game

	local function req(mod)
		assert(type(mod) == "table" and mod._path, "require de algo que não é ModuleScript")
		if h.cache[mod] ~= nil then
			return h.cache[mod]
		end
		local src = fs.readFile(mod._path)
		local env = setmetatable({
			script = mod,
			require = req,
			game = game,
			workspace = {},
			task = task,
			Enum = roblox.Enum,
			Color3 = roblox.Color3,
			Vector3 = roblox.Vector3,
			CFrame = roblox.CFrame,
			UDim2 = roblox.UDim2,
			Random = Harness.Random,
			warn = function(...)
				if h.verbose then
					print("[warn]", ...)
				end
			end,
		}, { __index = _G })
		local fn = luau.load(src, { debugName = mod._path, environment = env })
		local result = fn()
		h.cache[mod] = result
		return result
	end
	h.require = req

	-- caminho "Shared/Rules/Pricing" ou "Server/Services/RoomService"
	function h.module(path)
		local cur
		local parts = string.split(path, "/")
		if parts[1] == "Shared" then
			cur = RS.Shared
		else
			cur = SSS.Server
		end
		for i = 2, #parts do
			cur = cur:WaitForChild(parts[i])
			assert(cur, "módulo inexistente: " .. path)
		end
		return req(cur)
	end
	return h
end

-- ------------------------------------------------------------------------------------------- jogadores simulados
function Harness.player(userId, name)
	return {
		UserId = userId,
		Name = name or ("Jogador" .. userId),
		DisplayName = name or ("Jogador" .. userId),
		Parent = "Players",
		kicked = nil,
		Kick = function(self, msg)
			self.kicked = msg
		end,
	}
end

-- ------------------------------------------------------------------------------------------- mini executor de testes
local results = { passed = 0, failed = 0, failures = {} }
Harness.results = results

function Harness.test(name, fn)
	local ok, err = pcall(fn)
	if ok then
		results.passed += 1
		print("  ✓ " .. name)
	else
		results.failed += 1
		table.insert(results.failures, name .. ": " .. tostring(err))
		print("  ✗ " .. name .. "\n      " .. tostring(err))
	end
end

function Harness.eq(a, b, msg)
	if a ~= b then
		error(string.format("%s: esperado %s, obtido %s", msg or "valor", tostring(b), tostring(a)), 2)
	end
end

function Harness.truthy(v, msg)
	if not v then
		error((msg or "esperado verdadeiro") .. " (obtido " .. tostring(v) .. ")", 2)
	end
end

function Harness.section(name)
	print("\n" .. name)
end

return Harness
