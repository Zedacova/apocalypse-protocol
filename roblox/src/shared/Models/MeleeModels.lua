--!strict
-- Modelos das armas corpo a corpo, um por arma, montados com peças nativas (funcionam no Studio sem upload).
-- Cada um tem silhueta, materiais e ponto de empunhadura próprios; quando houver malhas importadas em
-- ReplicatedStorage.Assets.Melee.<id>, elas têm prioridade (MeleeModels.get).
--
-- Medidas em metros (convertidas para studs), eixo da arma = +Y a partir da mão (attachment "Grip").

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local MeleeModels = {}

local S = 1 / 0.28

local STEEL = Color3.fromRGB(150, 154, 158)
local DARK_STEEL = Color3.fromRGB(62, 64, 68)
local POLYMER = Color3.fromRGB(28, 29, 30)
local RUBBER = Color3.fromRGB(20, 20, 21)
local WOOD = Color3.fromRGB(122, 86, 52)
local ASH = Color3.fromRGB(196, 160, 112)
local FIRE_RED = Color3.fromRGB(150, 28, 24)
local BRASS = Color3.fromRGB(170, 132, 62)
local CAST_IRON = Color3.fromRGB(34, 33, 32)

type Builder = { model: Model, add: (name: string, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material, shape: Enum.PartType?) -> Part }

local function builder(name: string): Builder
	local model = Instance.new("Model")
	model.Name = name
	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.new(0.2, 0.2, 0.2)
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanQuery = false
	root.CanTouch = false
	root.Parent = model
	model.PrimaryPart = root
	local grip = Instance.new("Attachment")
	grip.Name = "Grip"
	grip.Parent = root
	local function add(pname: string, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material, shape: Enum.PartType?): Part
		local p = Instance.new("Part")
		p.Name = pname
		if shape then
			p.Shape = shape
		end
		p.Size = size * S
		p.CFrame = CFrame.new(cf.Position * S) * cf.Rotation
		p.Color = color
		p.Material = mat
		p.Anchored = true
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		p.Parent = model
		return p
	end
	return { model = model, add = add }
end

local function wedge(b: Builder, name: string, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material): WedgePart
	local w = Instance.new("WedgePart")
	w.Name = name
	w.Size = size * S
	w.CFrame = CFrame.new(cf.Position * S) * cf.Rotation
	w.Color = color
	w.Material = mat
	w.Anchored = true
	w.CanCollide = false
	w.CanQuery = false
	w.CanTouch = false
	w.Parent = b.model
	return w
end

local CYL = Enum.PartType.Cylinder
local UP = CFrame.Angles(0, 0, math.rad(90)) -- cilindro do Roblox fica no eixo X: gira para o eixo Y

local BUILD: { [string]: () -> Model } = {}

-- Faca de Combate (a do original): lâmina de 17 cm com ponta, guarda curta, cabo de polímero texturizado.
BUILD.faca_combate = function()
	local b = builder("faca_combate")
	b.add("Handle", Vector3.new(0.12, 0.028, 0.034), CFrame.new(0, 0.05, 0) * UP, POLYMER, Enum.Material.Rubber, CYL)
	b.add("Pommel", Vector3.new(0.014, 0.036, 0.036), CFrame.new(0, -0.017, 0) * UP, DARK_STEEL, Enum.Material.Metal, CYL)
	b.add("Guard", Vector3.new(0.012, 0.016, 0.07), CFrame.new(0, 0.115, 0), DARK_STEEL, Enum.Material.Metal)
	b.add("Blade", Vector3.new(0.004, 0.13, 0.028), CFrame.new(0, 0.186, 0.002), STEEL, Enum.Material.Metal)
	wedge(b, "Tip", Vector3.new(0.004, 0.04, 0.028), CFrame.new(0, 0.271, 0.002), STEEL, Enum.Material.Metal)
	b.add("Spine", Vector3.new(0.005, 0.12, 0.004), CFrame.new(0, 0.18, -0.013), DARK_STEEL, Enum.Material.Metal)
	return b.model
end

-- Machado de Incêndio: cabo de fibra longo (85 cm), cabeça vermelha com gume de aço e ponta de picareta.
BUILD.machado_incendio = function()
	local b = builder("machado_incendio")
	b.add("Shaft", Vector3.new(0.85, 0.034, 0.034), CFrame.new(0, 0.38, 0) * UP, FIRE_RED, Enum.Material.SmoothPlastic, CYL)
	b.add("Grip", Vector3.new(0.22, 0.038, 0.038), CFrame.new(0, 0.06, 0) * UP, RUBBER, Enum.Material.Rubber, CYL)
	b.add("Head", Vector3.new(0.03, 0.09, 0.1), CFrame.new(0, 0.76, 0), FIRE_RED, Enum.Material.Metal)
	b.add("Cheek", Vector3.new(0.026, 0.14, 0.09), CFrame.new(0, 0.76, 0.095), FIRE_RED, Enum.Material.Metal)
	b.add("Edge", Vector3.new(0.012, 0.18, 0.03), CFrame.new(0, 0.76, 0.155), STEEL, Enum.Material.Metal)
	wedge(b, "Pick", Vector3.new(0.022, 0.05, 0.16), CFrame.new(0, 0.77, -0.13) * CFrame.Angles(0, math.rad(180), 0), FIRE_RED, Enum.Material.Metal)
	b.add("Cap", Vector3.new(0.02, 0.04, 0.04), CFrame.new(0, 0.815, 0) * UP, DARK_STEEL, Enum.Material.Metal, CYL)
	return b.model
end

-- Taco de Beisebol: freixo claro, 84 cm, afinando do barril (6,6 cm) ao cabo (2,5 cm), fita no punho.
BUILD.taco_beisebol = function()
	local b = builder("taco_beisebol")
	b.add("Knob", Vector3.new(0.018, 0.042, 0.042), CFrame.new(0, -0.01, 0) * UP, ASH, Enum.Material.Wood, CYL)
	b.add("Tape", Vector3.new(0.2, 0.028, 0.028), CFrame.new(0, 0.1, 0) * UP, RUBBER, Enum.Material.Fabric, CYL)
	local segments = { { 0.25, 0.027 }, { 0.36, 0.034 }, { 0.46, 0.044 }, { 0.56, 0.054 }, { 0.66, 0.062 }, { 0.75, 0.066 } }
	local prevY = 0.2
	for i, s in segments do
		local y, d = s[1], s[2]
		local len = (y - prevY) + 0.05
		b.add("Barrel" .. i, Vector3.new(len, d, d), CFrame.new(0, (y + prevY) / 2 + 0.02, 0) * UP, ASH, Enum.Material.Wood, CYL)
		prevY = y
	end
	b.add("End", Vector3.new(0.06, 0.066, 0.066), CFrame.new(0, 0.81, 0), ASH, Enum.Material.Wood, Enum.PartType.Ball)
	return b.model
end

-- Facão de Mato: lâmina longa (45 cm) levemente curva, larga na ponta, cabo de madeira com rebites de latão.
BUILD.facao_mato = function()
	local b = builder("facao_mato")
	b.add("Handle", Vector3.new(0.036, 0.13, 0.03), CFrame.new(0, 0.06, 0), WOOD, Enum.Material.Wood)
	for i, y in { 0.025, 0.065, 0.105 } do
		b.add("Rivet" .. i, Vector3.new(0.04, 0.01, 0.01), CFrame.new(0, y, 0), BRASS, Enum.Material.Metal, CYL)
	end
	local curve = math.rad(4)
	b.add("Ricasso", Vector3.new(0.004, 0.04, 0.034), CFrame.new(0, 0.145, 0), DARK_STEEL, Enum.Material.Metal)
	b.add("BladeA", Vector3.new(0.004, 0.22, 0.04), CFrame.new(0, 0.275, 0.004) * CFrame.Angles(-curve * 0.5, 0, 0), STEEL, Enum.Material.Metal)
	b.add("BladeB", Vector3.new(0.004, 0.2, 0.052), CFrame.new(0, 0.48, 0.02) * CFrame.Angles(-curve * 1.5, 0, 0), STEEL, Enum.Material.Metal)
	wedge(b, "Tip", Vector3.new(0.004, 0.06, 0.052), CFrame.new(0, 0.605, 0.03) * CFrame.Angles(-curve * 2, 0, 0), STEEL, Enum.Material.Metal)
	return b.model
end

-- Frigideira de Ferro: ferro fundido, 26 cm de diâmetro, parede baixa, cabo curto com furo.
BUILD.frigideira_ferro = function()
	local b = builder("frigideira_ferro")
	b.add("Handle", Vector3.new(0.035, 0.17, 0.022), CFrame.new(0, 0.085, 0), CAST_IRON, Enum.Material.Metal)
	b.add("Hole", Vector3.new(0.024, 0.012, 0.012), CFrame.new(0, 0.03, 0) * CFrame.Angles(0, math.rad(90), 0), Color3.fromRGB(10, 10, 10), Enum.Material.SmoothPlastic, CYL)
	local cy = 0.17 + 0.13
	-- fundo: disco no plano XY (frigideira de pé, fundo voltado para o eixo Z)
	b.add("Base", Vector3.new(0.012, 0.25, 0.25), CFrame.new(0, cy, 0) * CFrame.Angles(0, math.rad(90), 0), CAST_IRON, Enum.Material.Metal, CYL)
	-- parede: anel de segmentos
	local n = 16
	for i = 1, n do
		local a = (i / n) * math.pi * 2
		local r = 0.128
		b.add("Wall" .. i, Vector3.new(0.052, 0.008, 0.04), CFrame.new(math.cos(a) * r, cy + math.sin(a) * r, 0.022) * CFrame.Angles(0, 0, a + math.pi / 2), CAST_IRON, Enum.Material.Metal)
	end
	return b.model
end

-- Modelo de uma arma corpo a corpo, centrado na empunhadura (origem do Root). Malha importada tem prioridade.
function MeleeModels.get(id: string): Model?
	local assets = ReplicatedStorage:FindFirstChild("Assets")
	local folder = assets and assets:FindFirstChild("Melee")
	local imported = folder and folder:FindFirstChild(id)
	if imported and imported:IsA("Model") then
		return imported:Clone()
	end
	local build = BUILD[id]
	if not build then
		return nil
	end
	local m = build()
	m:SetAttribute("AP_Procedural", true)
	return m
end

return MeleeModels
