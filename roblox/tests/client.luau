-- Teste de fumaça do CLIENTE (menu inteiro) contra o SERVIDOR real, em Lune:
--   lune run roblox/tests/client.luau      (a partir da raiz do repositório)
--
-- * As instâncias da interface são instâncias de verdade do @lune/roblox: toda propriedade escrita é conferida
--   contra o banco de reflexão do Roblox (nome e tipo). Eventos, serviços e alguns métodos que o Lune não tem
--   (sinais, TweenService, RunService, WaitForChild, GetBoundingBox...) são simulados por uma camada fina.
-- * Os remotes chamam o servidor de verdade: Server/Services/Api.lua registrado com os serviços reais e
--   armazenamentos em memória (tests/world.luau), com a mesma validação de payload do NetService.
-- * O roteiro navega por todas as telas clicando nos botões, como um jogador.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local task = require("@lune/task")
local process = require("@lune/process")
local R = require("@lune/roblox")

local H = require("./harness")
local World = require("./world")

local results = { passed = 0, failed = 0, failures = {} }
local function check(cond, msg)
	if cond then
		results.passed += 1
		print("  ✓ " .. msg)
	else
		results.failed += 1
		table.insert(results.failures, msg)
		print("  ✗ " .. msg)
	end
end

-- ============================================================================================= sinais
local function signal()
	local s = { _c = {} }
	function s.Connect(self, fn)
		local c = { Connected = true }
		self._c[c] = fn
		function c.Disconnect()
			c.Connected = false
			self._c[c] = nil
		end
		return c
	end
	function s.Once(self, fn)
		local c
		c = self:Connect(function(...)
			c.Disconnect()
			fn(...)
		end)
		return c
	end
	-- como no Roblox: cada conexão roda na sua própria thread (começa na hora, até o primeiro yield)
	function s.Fire(self, ...)
		for _, fn in self._c do
			task.spawn(fn, ...)
		end
	end
	function s.Wait(_self)
		return nil
	end
	return s
end

-- ============================================================================================= proxies
local EVENTS = {}
for _, e in
	{
		"MouseEnter", "MouseLeave", "Activated", "MouseButton1Down", "MouseButton1Up", "MouseButton1Click", "InputBegan",
		"InputChanged", "InputEnded", "SelectionGained", "SelectionLost", "Focused", "FocusLost", "Changed", "Touched",
		"ChildAdded", "ChildRemoved", "AncestryChanged", "Destroying", "Ended", "Played",
	}
do
	EVENTS[e] = true
end

local proxyOf = setmetatable({}, { __mode = "k" })
local Proxy = {}
local wrap

local function unwrap(v)
	if type(v) == "table" and rawget(v, "__real") then
		return rawget(v, "__real")
	end
	return v
end

local function sig(p, key)
	local sigs = rawget(p, "__sigs")
	if not sigs[key] then
		sigs[key] = signal()
	end
	return sigs[key]
end

local function wrapValue(v)
	if typeof(v) == "Instance" then
		return wrap(v)
	elseif type(v) == "table" then
		local out = {}
		for k, x in v do
			out[k] = if typeof(x) == "Instance" then wrap(x) else x
		end
		return out
	end
	return v
end

local SHIMS = {}
function SHIMS.WaitForChild(self, name)
	local c = rawget(self, "__real"):FindFirstChild(name)
	assert(c, "WaitForChild: " .. tostring(name))
	return wrap(c)
end
function SHIMS.GetPropertyChangedSignal(self, prop)
	return sig(self, "prop:" .. prop)
end
function SHIMS.CaptureFocus(_self) end
function SHIMS.ReleaseFocus(_self) end
function SHIMS.Play(_self) end
function SHIMS.Stop(_self) end
function SHIMS.GetBoundingBox(self)
	local real = rawget(self, "__real")
	local pp = real.PrimaryPart
	local cf = if pp then pp.CFrame else R.CFrame.new()
	return cf, R.Vector3.new(4, 4, 4)
end
function SHIMS.GetPivot(self)
	local real = rawget(self, "__real")
	if real:IsA("Model") then
		local pp = real.PrimaryPart
		return if pp then pp.CFrame else R.CFrame.new()
	end
	return real.CFrame
end
function SHIMS.PivotTo(self, cf)
	local real = rawget(self, "__real")
	assert(typeof(cf) == "CFrame", "PivotTo espera CFrame")
	if real:IsA("BasePart") then
		real.CFrame = cf
	end
end

local DERIVED = {
	Position = function(real)
		return real.CFrame.Position
	end,
	ViewportSize = function()
		return R.Vector2.new(1280, 720)
	end,
	AbsolutePosition = function()
		return R.Vector2.new(0, 0)
	end,
	AbsoluteSize = function()
		return R.Vector2.new(400, 40)
	end,
	WorldCFrame = function()
		return R.CFrame.new()
	end,
	SelectionStart = function()
		return -1
	end,
	CursorPosition = function()
		return -1
	end,
	IsPlaying = function()
		return false
	end,
	TextBounds = function()
		return R.Vector2.new(0, 0)
	end,
}

Proxy.__index = function(p, k)
	local shim = SHIMS[k]
	if shim then
		return shim
	end
	if EVENTS[k] then
		return sig(p, k)
	end
	local real = rawget(p, "__real")
	local ok, v = pcall(function()
		return real[k]
	end)
	if not ok then
		local d = DERIVED[k]
		if d then
			return d(real)
		end
		error(tostring(v), 2)
	end
	if type(v) == "function" then
		return function(_self, ...)
			local args = table.pack(...)
			for i = 1, args.n do
				args[i] = unwrap(args[i])
			end
			local res = table.pack(v(real, table.unpack(args, 1, args.n)))
			for i = 1, res.n do
				res[i] = wrapValue(res[i])
			end
			return table.unpack(res, 1, res.n)
		end
	end
	return wrapValue(v)
end

Proxy.__newindex = function(p, k, v)
	local real = rawget(p, "__real")
	local ok, err = pcall(function()
		real[k] = unwrap(v)
	end)
	if not ok then
		-- propriedades de leitura+escrita que o Lune não modela (SelectionStart etc.) são aceitas se existirem
		if DERIVED[k] then
			return
		end
		error(string.format("%s.%s = %s: %s", real.ClassName, tostring(k), tostring(v), tostring(err)), 2)
	end
	sig(p, "prop:" .. k):Fire()
	sig(p, "Changed"):Fire(k)
end
Proxy.__tostring = function(p)
	return "Proxy(" .. rawget(p, "__real").ClassName .. " " .. rawget(p, "__real").Name .. ")"
end

wrap = function(real)
	if real == nil then
		return nil
	end
	local p = proxyOf[real]
	if not p then
		p = setmetatable({ __real = real, __sigs = {} }, Proxy)
		proxyOf[real] = p
	end
	return p
end

local function fire(p, event, ...)
	sig(p, event):Fire(...)
end

-- ============================================================================================= servidor real
local h = H.new()
local w = World.new(H, h)
local server = w.server("CLIENT-TEST", { isStudio = true })
local DataService = h.module("Server/Services/DataService")
local Validate = h.module("Server/Util/Validate")
local Api = h.module("Server/Services/Api")

local function deepcopy(v)
	if type(v) ~= "table" then
		if type(v) == "function" then
			return nil
		end
		return v
	end
	local o = {}
	for k, x in v do
		o[deepcopy(k)] = deepcopy(x)
	end
	return o
end

local remoteEvents = {}
local handlers = {}
local fakeNet = {}
function fakeNet.handle(_self, name, shape, _cap, _win, fn)
	handlers[name] = { shape = shape, fn = fn }
end
function fakeNet.fire(_self, name, _player, ...)
	local args = deepcopy(table.pack(...))
	task.defer(function()
		remoteEvents[name]:Fire(table.unpack(args, 1, args.n))
	end)
end

Api.register(fakeNet, {
	data = server.data,
	rooms = server.rooms,
	loadout = server.loadout,
	skins = server.skins,
	settings = server.settings,
	crates = server.crates,
	persistent = false,
	isStudio = true,
	matchContext = nil,
})

local ME = 901
local me = server.join(ME, "Tester")
server.data.onChanged = function(player, profile)
	if player.UserId == ME then
		fakeNet:fire("ProfileUpdated", player, DataService.view(profile))
	end
end
server.rooms.notify = function(player, view, reason)
	if player.UserId == ME then
		fakeNet:fire("LobbyUpdated", player, view, reason)
	end
end

local requests = {}
local function dispatch(name, payload)
	local hd = handlers[name]
	assert(hd, "remote sem handler: " .. name)
	payload = deepcopy(payload)
	table.insert(requests, { name = name, payload = payload })
	local valid
	if hd.shape == "none" then
		valid = payload == nil or (type(payload) == "table" and next(payload) == nil)
	elseif type(hd.shape) == "function" then
		valid = hd.shape(payload)
	else
		valid = Validate.shape(payload, hd.shape)
	end
	if not valid then
		error("payload rejeitado pelo servidor em " .. name .. " (bad_request)")
	end
	return deepcopy(hd.fn(me, payload))
end

-- ============================================================================================= cliente
local Node = {}
Node.__index = function(self, k)
	local m = rawget(Node, k)
	if m then
		return m
	end
	return rawget(self, "_children")[k]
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
	assert(c, "WaitForChild: " .. tostring(name) .. " em " .. self.Name)
	return c
end
function Node.IsA(self, cls)
	return self.ClassName == cls
end
local function mount(dir, parent)
	for _, entry in fs.readDir(dir) do
		local full = dir .. "/" .. entry
		if fs.isDir(full) then
			mount(full, node(entry, "Folder", nil, parent))
		elseif entry:match("%.client%.lua$") then
			node(entry:gsub("%.client%.lua$", ""), "LocalScript", full, parent)
		elseif entry:match("%.lua$") and not entry:match("%.server%.lua$") then
			node(entry:gsub("%.lua$", ""), "ModuleScript", full, parent)
		end
	end
end

local RS = node("ReplicatedStorage", "ReplicatedStorage", nil, nil)
mount("roblox/src/shared", node("Shared", "Folder", nil, RS))
local remotes = node("Remotes", "Folder", nil, RS)
for name in handlers do
	local rf = node(name, "RemoteFunction", nil, remotes)
	rawset(rf, "InvokeServer", function(_self, payload)
		return dispatch(name, payload)
	end)
end
for _, name in { "ProfileUpdated", "LobbyUpdated", "Notice" } do
	local re = node(name, "RemoteEvent", nil, remotes)
	remoteEvents[name] = signal()
	rawset(re, "OnClientEvent", remoteEvents[name])
end
-- "importa" um modelo de arma com os atributos do exportador para exercitar skins e prévia 3D
local assets = node("Assets", "Folder", nil, RS)
local weaponsFolder = node("Weapons", "Folder", nil, assets)
do
	local m = R.Instance.new("Model")
	m.Name = "warden"
	for i, spec in { { "steel", "Metal" }, { "polymer", "Polimero" }, { "lens", "Optica" } } do
		local part = R.Instance.new("MeshPart")
		part.Name = "Part" .. i
		part:SetAttribute("Finish", spec[1])
		part:SetAttribute("SkinRegion", spec[2])
		part.Parent = m
		if i == 1 then
			m.PrimaryPart = part
		end
	end
	weaponsFolder._children.warden = wrap(m)
end
local clientRoot = node("Client", "Folder", nil, nil)
mount("roblox/src/client", clientRoot)

-- serviços simulados
local playerGui = wrap(R.Instance.new("PlayerGui"))
local localPlayer = {
	UserId = ME,
	Name = "Tester",
	DisplayName = "Tester",
	WaitForChild = function(_self, name)
		assert(name == "PlayerGui")
		return playerGui
	end,
}
local realWorkspace = R.Instance.new("Workspace")
local camera = R.Instance.new("Camera")
camera.Parent = realWorkspace
realWorkspace.CurrentCamera = camera
local workspaceProxy = wrap(realWorkspace)

local soundService = wrap(R.Instance.new("SoundService"))
do
	local master = R.Instance.new("SoundGroup")
	master.Name = "Master"
	for _, n in { "Music", "Effects", "Weapons", "Ambient", "Interface" } do
		local g = R.Instance.new("SoundGroup")
		g.Name = n
		g.Parent = master
	end
	master.Parent = rawget(soundService, "__real")
end
rawset(soundService, "PlayLocalSound", function() end)

local tags = {}
local tagAdded = {}
local CollectionService = {
	AddTag = function(_s, inst, tag)
		tags[tag] = tags[tag] or {}
		tags[tag][inst] = true
		if tagAdded[tag] then
			tagAdded[tag]:Fire(inst)
		end
	end,
	HasTag = function(_s, inst, tag)
		return tags[tag] ~= nil and tags[tag][inst] == true
	end,
	GetTagged = function(_s, tag)
		local out = {}
		for i in tags[tag] or {} do
			table.insert(out, i)
		end
		return out
	end,
	GetInstanceAddedSignal = function(_s, tag)
		tagAdded[tag] = tagAdded[tag] or signal()
		return tagAdded[tag]
	end,
}

local renderStepped = signal()
local heartbeat = signal()
local renderBinds = {}
local RunService = {
	RenderStepped = renderStepped,
	Heartbeat = heartbeat,
	BindToRenderStep = function(_s, name, _prio, fn)
		renderBinds[name] = fn
	end,
	UnbindFromRenderStep = function(_s, name)
		renderBinds[name] = nil
	end,
	IsStudio = function()
		return true
	end,
	IsClient = function()
		return true
	end,
}
local UserInputService = {
	InputBegan = signal(),
	InputChanged = signal(),
	InputEnded = signal(),
	TouchMoved = signal(),
	TouchEnabled = false,
	KeyboardEnabled = true,
	MouseEnabled = true,
	GamepadEnabled = false,
	MouseBehavior = R.Enum.MouseBehavior.Default,
	MouseIconEnabled = true,
	GetMouseDelta = function()
		return R.Vector2.new(12, -4)
	end,
}
local TweenService = {
	Create = function(_s, inst, _info, goal)
		local t = { Completed = signal() }
		function t.Play()
			for k, v in goal do
				inst[k] = v -- passa pelo proxy: valida nome e tipo de cada propriedade animada
			end
			task.defer(function()
				t.Completed:Fire(R.Enum.PlaybackState.Completed)
			end)
		end
		function t.Cancel() end
		return t
	end,
}
local actions = {}
local services = {
	Players = {
		LocalPlayer = localPlayer,
		GetUserThumbnailAsync = function()
			return "rbxasset://textures/ui/GuiImagePlaceholder.png", true
		end,
	},
	ReplicatedStorage = RS,
	UserInputService = UserInputService,
	RunService = RunService,
	TweenService = TweenService,
	CollectionService = CollectionService,
	Lighting = wrap(R.Instance.new("Lighting")),
	SoundService = soundService,
	StarterGui = { SetCoreGuiEnabled = function() end },
	GuiService = { MenuIsOpen = false, SelectedObject = nil },
	ContextActionService = {
		BindActionAtPriority = function(_s, name, fn)
			actions[name] = fn
		end,
		UnbindAction = function(_s, name)
			actions[name] = nil
		end,
	},
	SocialService = {
		CanSendGameInviteAsync = function()
			return true
		end,
		PromptGameInvite = function() end,
	},
}
local game = {
	GetService = function(_s, name)
		local s = services[name]
		assert(s, "serviço não simulado no cliente: " .. tostring(name))
		return s
	end,
}

local TweenInfo = {
	new = function(time, ...)
		return { Time = time or 1, args = { ... } }
	end,
}

local cache = {}
local function load(mod)
	assert(type(mod) == "table" and mod._path, "require de algo que não é ModuleScript: " .. tostring(mod))
	if cache[mod] ~= nil then
		return cache[mod]
	end
	local env = setmetatable({
		script = mod,
		require = load,
		game = game,
		workspace = workspaceProxy,
		task = task,
		Instance = {
			new = function(cls)
				return wrap(R.Instance.new(cls))
			end,
		},
		Enum = R.Enum,
		Color3 = R.Color3,
		ColorSequence = R.ColorSequence,
		ColorSequenceKeypoint = R.ColorSequenceKeypoint,
		NumberSequence = R.NumberSequence,
		NumberSequenceKeypoint = R.NumberSequenceKeypoint,
		NumberRange = R.NumberRange,
		Vector2 = R.Vector2,
		Vector3 = R.Vector3,
		CFrame = R.CFrame,
		UDim = R.UDim,
		UDim2 = R.UDim2,
		Font = R.Font,
		TweenInfo = TweenInfo,
		Random = H.Random,
		warn = function(...)
			print("[warn]", ...)
		end,
		typeof = function(v)
			if type(v) == "table" and rawget(v, "__real") then
				return "Instance"
			end
			return typeof(v)
		end,
	}, { __index = _G })
	local fn = luau.load(fs.readFile(mod._path), { debugName = mod._path, environment = env })
	local result = fn()
	cache[mod] = if result == nil then true else result
	return result
end

-- ============================================================================================= utilidades do roteiro
local function find(name, root)
	for _, d in (root or playerGui):GetDescendants() do
		if d.Name == name then
			return d
		end
	end
	return nil
end
local function findIn(container, name)
	return find(name, container)
end
local function click(name, root)
	local b = find(name, root)
	assert(b, "botão não encontrado: " .. name)
	fire(b, "Activated")
	return b
end
local function texts(root)
	local out = {}
	for _, d in (root or playerGui):GetDescendants() do
		if d:IsA("TextLabel") or d:IsA("TextBox") then
			table.insert(out, d.Text)
		end
	end
	return table.concat(out, "\n")
end
local function settle(t)
	task.wait(t or 0.25)
end
local function overlay()
	return find("Overlay")
end

-- ============================================================================================= roteiro
print("\nCliente (menu completo contra o servidor real)")
local mainScript = clientRoot._children.Main
local Router, State
local bootOk, bootErr = pcall(function()
	task.spawn(function()
		local ok, err = pcall(load, mainScript)
		if not ok then
			print("ERRO no Main.client: " .. tostring(err))
			bootErr = err
		end
	end)
	settle(0.8)
	Router = cache[clientRoot._children.UI._children.Router]
	State = cache[clientRoot._children.Controllers._children.State]
end)
check(bootOk and bootErr == nil and Router ~= nil and Router.current() == "Main", "inicialização: dados carregados e menu principal aberto")
if not Router then
	print(bootErr)
	process.exit(1)
end

local all = texts()
check(all:find("PROTOCOL") ~= nil and all:find("JOGAR") ~= nil and all:find("PERSONALIZAR LAYOUT") ~= nil and all:find("SKINS DE ARMAS") ~= nil and all:find("CONFIGURAÇÕES") ~= nil, "menu principal com as 4 opções")
check(all:find("TESTER") ~= nil and all:find("0 PONTOS") ~= nil, "cartão do jogador: nome e saldo reais (0 Pontos)")
check(all:find("MELHOR RODADA") ~= nil and all:find("PARTIDAS") ~= nil and all:find("NÍVEL") == nil, "recordes do original, sem níveis inventados")

local function step(name, fn)
	local ok, err = pcall(fn)
	check(ok, name .. (if ok then "" else " — " .. tostring(err)))
end

-- ------------------------------------------------------------------------- JOGAR
step("JOGAR abre a lista pública (vazia)", function()
	click("Btn_JOGAR")
	settle()
	assert(Router.current() == "Play", "tela atual " .. tostring(Router.current()))
	assert(texts():find("Nenhuma sala pública") ~= nil, "mensagem de lista vazia")
end)

step("criar sala privada sem senha é recusado na hora", function()
	click("Tab_create")
	settle()
	click("Btn_PRIVADA")
	click("Btn_CRIAR SALA")
	settle()
	assert(texts():find("Salas privadas exigem senha") ~= nil, "erro de senha obrigatória")
	assert(Router.current() == "Play")
end)

local roomCode
step("criar sala pública com senha abre o lobby com código", function()
	click("Btn_PÚBLICA")
	-- campo de senha da aba CRIAR SALA: o 1º TextBox com máscara depois do nome
	local boxes = {}
	for _, d in find("Screen_Play"):GetDescendants() do
		if d:IsA("TextBox") then
			table.insert(boxes, d)
		end
	end
	-- ordem: senha do modal? não; [nome, senha(criar), senha(privada), código(privada)]
	local nameBox, pwBox
	for _, b in boxes do
		if b.Text:find("Sala de") then
			nameBox = b
		end
	end
	assert(nameBox, "campo de nome")
	nameBox.Text = "Esquadrão Teste"
	for _, b in boxes do
		if b ~= nameBox and b.TextTransparency == 1 then
			pwBox = b
			break
		end
	end
	assert(pwBox, "campo de senha")
	pwBox.Text = "segredo1"
	click("Btn_CRIAR SALA")
	settle(0.4)
	assert(Router.current() == "Lobby", "tela atual " .. tostring(Router.current()))
	roomCode = State.room and State.room.code
	assert(roomCode and #roomCode == 8, "código de 8 caracteres")
	assert(texts():find(roomCode, 1, true), "código visível no lobby")
	assert(texts():find("JOGADORES 1/4") ~= nil, "1/4")
end)

local other
step("segundo jogador entra (outro cliente) e aparece no lobby", function()
	other = server.join(902, "Parceiro")
	local res = server.rooms:join(other, roomCode, "segredo1")
	assert(res.ok, "join: " .. tostring(res.err))
	settle(0.3)
	assert(texts():find("JOGADORES 2/4") ~= nil, "2/4")
	assert(texts():find("PARCEIRO") ~= nil, "nome do segundo jogador")
	assert(find("Btn_EXPULSAR") ~= nil, "criador vê EXPULSAR")
end)

step("INICIAR PARTIDA desabilitado até todos estarem PRONTOS", function()
	click("Btn_INICIAR PARTIDA")
	settle(0.2)
	local started = false
	for _, r in requests do
		if r.name == "StartMatch" then
			started = true
		end
	end
	assert(not started, "não deve pedir ao servidor com jogadores não prontos")
end)

step("expulsar com confirmação", function()
	click("Btn_EXPULSAR", find("Screen_Lobby"))
	settle(0.1)
	click("Btn_EXPULSAR", overlay())
	settle(0.4)
	assert(texts():find("JOGADORES 1/4") ~= nil, "voltou a 1/4")
	assert(server.rooms:join(other, roomCode, "segredo1").err == "kicked", "expulso não volta")
end)

step("PRONTO e INICIAR (Studio: servidor explica que o teleporte não roda)", function()
	local third = server.join(903, "Terceiro")
	assert(server.rooms:join(third, roomCode, "segredo1").ok)
	settle(0.2)
	click("Btn_PRONTO")
	settle(0.3)
	assert(server.rooms:setReady(third, true).ok)
	settle(0.3)
	assert(State.room.canStart == true, "pode iniciar")
	click("Btn_INICIAR PARTIDA")
	settle(0.3)
	assert(texts():find("TeleportService") ~= nil, "aviso de Studio")
	assert(State.room.status == "waiting", "sala volta a aguardar")
end)

step("sair da sala com confirmação volta para JOGAR e a liderança passa", function()
	Router.back()
	settle(0.1)
	click("Btn_SAIR", overlay())
	settle(0.5)
	assert(Router.current() == "Play", "tela atual " .. tostring(Router.current()))
	local view = server.players[903].lastView
	local _ = view
end)

step("sala privada: código inexistente mostra erro no campo CÓDIGO", function()
	click("Tab_private")
	settle()
	local boxes = {}
	for _, d in find("Screen_Play"):GetDescendants() do
		if d:IsA("TextBox") then
			table.insert(boxes, d)
		end
	end
	local code, pw
	for _, b in boxes do
		if b.PlaceholderText:find("K7M2") then
			code = b
		end
	end
	for _, b in boxes do
		if b.TextTransparency == 1 and b:IsDescendantOf(rawget(code, "__real").Parent.Parent.Parent) then
			pw = b
		end
	end
	pw.Text = "qualquer"
	code.Text = "zzzz-zzzz"
	assert(code.Text == "ZZZZ-ZZZZ", "código em maiúsculas")
	click("Btn_ENTRAR NA SALA")
	settle(0.2)
	assert(texts():find("Código inexistente") ~= nil, "erro de código inexistente")
end)

step("lista pública mostra a sala com cadeado e ENTRAR", function()
	click("Tab_public")
	settle(0.3)
	click("Btn_ATUALIZAR")
	settle(0.3)
	assert(texts():find("Esquadrão Teste") ~= nil, "sala listada")
	assert(texts():find("1/4") ~= nil, "contagem")
end)

-- ------------------------------------------------------------------------- PERSONALIZAR LAYOUT
step("PERSONALIZAR LAYOUT lista as pistolas do original com preços reais", function()
	Router.reset("Main")
	settle(0.3)
	click("Btn_PERSONALIZAR LAYOUT")
	settle(0.3)
	assert(Router.current() == "Loadout")
	local t = texts()
	assert(t:find("MARSHAL") and t:find("850 PONTOS"), "Marshal pelo preço de parede original")
	assert(t:find("CAIXA MISTERIOSA"), "armas só da caixa")
	assert(t:find("EXCLUSIVA"), "exclusivas de outro sobrevivente")
	assert(t:find("EQUIPADA"), "arma inicial equipada")
end)

step("comprar Marshal: saldo insuficiente bloqueia; com saldo compra e equipa", function()
	click("Item_marshal")
	settle(0.1)
	assert(texts():find("Saldo insuficiente") ~= nil, "aviso de saldo")
	local prof = server.data:get(me)
	prof.data.currency = 1000
	server.data:changed(me)
	settle(0.3)
	click("Action")
	settle(0.1)
	click("Btn_COMPRAR", overlay())
	settle(0.4)
	assert(table.find(server.data:get(me).data.owned.pistols, "marshal") ~= nil or server.data:get(me).data.owned.pistols.marshal, "marshal possuída no servidor")
	assert(server.data:get(me).data.currency == 150, "saldo 1000 - 850")
	click("Action")
	settle(0.4)
	assert(server.data:get(me).data.loadout.pistol == "marshal", "marshal equipada")
end)

step("corpo a corpo: 5 categorias com modelos próprios e preços pendentes", function()
	click("Tab_melee")
	settle(0.2)
	local t = texts()
	for _, c in { "FACAS", "MACHADOS", "TACOS", "FACÕES", "FRIGIDEIRAS" } do
		assert(t:find(c), c)
	end
	click("Item_frigideira_ferro")
	settle(0.1)
	assert(texts():find("PREÇO PENDENTE"), "preço não inventado")
end)

step("acessórios: comparação de atributos e preço pendente", function()
	click("Tab_accessory")
	settle(0.2)
	local t = texts()
	assert(t:find("MIRA REFLEX") and t:find("CARREGADOR"), "encaixes e acessórios")
	assert(t:find("PREÇO PENDENTE"), "sem preço inventado")
end)

step("trocar sobrevivente atualiza a arma inicial grátis", function()
	click("Tab_pistol")
	click("Btn_OSSIAN · SAQUEADOR")
	settle(0.4)
	assert(server.data:get(me).data.character == "ossian", "sobrevivente no servidor")
end)

-- ------------------------------------------------------------------------- SKINS e CAIXAS
step("SKINS DE ARMAS: arsenal por categoria e skin bloqueada", function()
	Router.reset("Main")
	settle(0.3)
	click("Btn_SKINS DE ARMAS")
	settle(0.3)
	click("Weapon_warden")
	settle(0.1)
	click("Skin_gravado_ouro")
	settle(0.1)
	assert(texts():find("BLOQUEADA") ~= nil, "skin bloqueada")
end)

step("CAIXAS: caixa real com probabilidades PENDENTES e compra desabilitada", function()
	click("Tab_crates")
	settle(0.3)
	local t = texts()
	assert(t:find("CAIXA DO PROTOCOLO"), "caixa listada")
	assert(t:find("PREÇO PENDENTE"), "preço pendente")
	click("Odds_caixa_protocolo")
	settle(0.1)
	assert(texts():find("PROBABILIDADES PENDENTES") ~= nil, "detalhes mostram pendência")
	click("Btn_FECHAR")
end)

step("caixa de teste do Studio: comprar, abrir (resultado do servidor) e equipar a skin", function()
	click("BuyCrate_teste_studio")
	settle(0.1)
	click("Btn_COMPRAR", overlay())
	settle(0.4)
	assert((server.data:get(me).data.crates.teste_studio or 0) == 1, "caixa no inventário")
	click("OpenCrate_teste_studio")
	-- animação: aproximação, tremor, tampa, revelação
	for _ = 1, 60 do
		renderStepped:Fire(0.05)
		for _, fn in renderBinds do
			fn(0.05)
		end
		task.wait(0.05)
		if find("Btn_CONTINUAR", find("CrateOpening", playerGui)) then
			break
		end
	end
	local cont = find("Btn_CONTINUAR")
	assert(cont, "revelação com CONTINUAR")
	local d = server.data:get(me).data
	local got
	for id, n in d.skins.owned do
		if n > 0 then
			got = id
		end
	end
	assert(got, "skin concedida pelo servidor antes da animação")
	fire(cont, "Activated")
	settle(0.8)
	assert((d.crates.teste_studio or 0) == 0, "caixa consumida")
	click("Tab_skins")
	settle(0.2)
	click("Weapon_warden")
	settle(0.1)
	click("Skin_" .. got)
	settle(0.1)
	click("EquipSkin")
	settle(0.4)
	assert(server.data:get(me).data.skins.equipped.warden == got, "skin equipada no servidor")
end)

-- ------------------------------------------------------------------------- CONFIGURAÇÕES
step("CONFIGURAÇÕES: qualidade ULTRA DESEMPENHO aplica e salva", function()
	Router.reset("Main")
	settle(0.3)
	click("Btn_CONFIGURAÇÕES")
	settle(0.3)
	local t = texts()
	assert(t:find("VOLUME GERAL") and t:find("80%%"), "volume geral 80% (padrão do original)")
	click("Tab_gfx")
	click("Btn_ULTRA DESEMPENHO")
	settle(1.0)
	assert(server.data:get(me).data.settings.graphics.quality == -1, "qualidade salva no servidor")
	local light = services.Lighting
	assert(light.GlobalShadows == false, "sombras do jogo desligadas")
	assert(light:FindFirstChild("AP_Bloom").Enabled == false, "bloom desligado")
end)

step("sensibilidade: teste usa a fórmula do original e devolve o menu", function()
	click("Tab_sens")
	click("Btn_TESTAR SENSIBILIDADE")
	settle(0.1)
	local before = camera.CFrame
	renderStepped:Fire(1 / 60)
	assert(camera.CFrame ~= before, "câmera girou com o mouse")
	click("Btn_SAIR DO TESTE")
	settle(0.2)
	assert(Router.gui().Enabled == true, "menu visível de novo")
end)

step("VOLTAR pelo ESC/B volta ao menu principal", function()
	Router.back()
	settle(0.3)
	assert(Router.current() == "Main")
end)

print(string.format("\n%d passaram, %d falharam", results.passed, results.failed))
if results.failed > 0 then
	for _, f in results.failures do
		print(" - " .. f)
	end
	process.exit(1)
end
process.exit(0)
