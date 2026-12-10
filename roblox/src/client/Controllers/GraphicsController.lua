--!strict
-- Qualidade gráfica LOCAL (só este cliente). Mesmos níveis e orçamentos do original (src/client/render/gfx.ts
-- gfxProfile), convertidos de metros para studs. Só mexe no que o jogo controla:
--   * efeitos de pós-processamento criados pelo jogo em Lighting (AP_Grade, AP_Bloom, AP_Atmosphere)
--   * Lighting.GlobalShadows e sombras das luzes do jogo (tag AP_Light)
--   * partículas do jogo (tag AP_VFX: Rate multiplicado; tag AP_Dust: poeira ambiente)
--   * decoração/vegetação/objetos sem colisão (tags AP_Decor, AP_Vegetation, AP_Prop, AP_Litter) além da distância
-- Nunca toca em peças com a tag AP_Essential (inimigos, armas, barricadas, portas, interativos) nem em
-- configurações globais do cliente Roblox (UserGameSettings, nível de gráficos do Roblox).

local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")

local GraphicsController = {}

local STUDS_PER_METER = 1 / 0.28

-- Orçamentos do original por nível (metros; 0 = sem limite)
local PROFILES = {
	[-1] = { post = false, bloom = false, shadows = false, lights = 2, dust = 0, cones = false, particleKeep = 0.35, propDist = 44, litterDist = 14, decorDist = 26 },
	[0] = { post = true, bloom = false, shadows = false, lights = 4, dust = 250 / 700, cones = false, particleKeep = 1, propDist = 0, litterDist = 0, decorDist = 0 },
	[1] = { post = true, bloom = true, shadows = false, lights = 7, dust = 1, cones = true, particleKeep = 1, propDist = 0, litterDist = 0, decorDist = 0 },
	[2] = { post = true, bloom = true, shadows = true, lights = 10, dust = 1, cones = true, particleKeep = 1, propDist = 0, litterDist = 0, decorDist = 0 },
}

local current = PROFILES[1]
local level = 1

local function effect(className: string, name: string, init: (Instance) -> ()): Instance
	local e = Lighting:FindFirstChild(name)
	if not e then
		e = Instance.new(className)
		e.Name = name
		init(e :: Instance)
		e.Parent = Lighting
	end
	return e :: Instance
end

local function ensureEffects()
	effect("ColorCorrectionEffect", "AP_Grade", function(e)
		local c = e :: ColorCorrectionEffect
		c.Contrast = 0.12
		c.Saturation = -0.18
		c.TintColor = Color3.fromRGB(236, 232, 222)
	end)
	effect("BloomEffect", "AP_Bloom", function(e)
		local b = e :: BloomEffect
		b.Intensity = 0.6
		b.Size = 22
		b.Threshold = 1.6
	end)
	effect("Atmosphere", "AP_Atmosphere", function(e)
		local a = e :: Atmosphere
		a.Density = 0.32
		a.Haze = 1.6
		a.Glare = 0
		a.Color = Color3.fromRGB(60, 62, 64)
		a.Decay = Color3.fromRGB(20, 22, 24)
	end)
end

local function scaleEmitter(inst: Instance, keep: number)
	if inst:IsA("ParticleEmitter") then
		local base = inst:GetAttribute("AP_BaseRate")
		if type(base) ~= "number" then
			base = inst.Rate
			inst:SetAttribute("AP_BaseRate", base)
		end
		inst.Rate = (base :: number) * keep
	end
end

local function applyParticles()
	for _, inst in CollectionService:GetTagged("AP_VFX") do
		if not CollectionService:HasTag(inst, "AP_Essential") then
			scaleEmitter(inst, current.particleKeep)
			for _, d in inst:GetDescendants() do
				scaleEmitter(d, current.particleKeep)
			end
		end
	end
	for _, inst in CollectionService:GetTagged("AP_Dust") do
		scaleEmitter(inst, current.dust)
	end
end

local function applyLights()
	for _, inst in CollectionService:GetTagged("AP_Light") do
		if inst:IsA("Light") then
			inst.Shadows = current.shadows and inst:GetAttribute("AP_CastShadow") ~= false
		end
	end
end

function GraphicsController.apply(quality: number?)
	local q = if type(quality) == "number" then math.clamp(math.floor(quality), -1, 2) else 1
	level = q
	current = PROFILES[q]
	ensureEffects()
	local grade = Lighting:FindFirstChild("AP_Grade") :: ColorCorrectionEffect
	local bloom = Lighting:FindFirstChild("AP_Bloom") :: BloomEffect
	local atmo = Lighting:FindFirstChild("AP_Atmosphere") :: Atmosphere
	grade.Enabled = current.post
	bloom.Enabled = current.bloom
	atmo.Density = if current.cones then 0.32 elseif current.post then 0.2 else 0
	for _, e in Lighting:GetChildren() do
		-- efeitos extras que o jogo marcar como dele seguem o nível
		if CollectionService:HasTag(e, "AP_PostFX") and e:IsA("PostEffect") then
			e.Enabled = current.post
		end
	end
	Lighting.GlobalShadows = current.shadows or q >= 1
	applyParticles()
	applyLights()
end

function GraphicsController.level(): number
	return level
end

-- Distância de desenho da decoração (studs) por tag; 0 = sem limite.
local function limitFor(tag: string): number
	local m = if tag == "AP_Prop" then current.propDist elseif tag == "AP_Litter" then current.litterDist else current.decorDist
	return m * STUDS_PER_METER
end

local CULL_TAGS = { "AP_Decor", "AP_Vegetation", "AP_Prop", "AP_Litter" }
local hidden: { [BasePart]: boolean } = {}

local function setHidden(part: BasePart, hide: boolean)
	if (hidden[part] == true) == hide then
		return
	end
	hidden[part] = if hide then true else nil
	part.LocalTransparencyModifier = if hide then 1 else 0
end

local function cullPass()
	local cam = workspace.CurrentCamera
	if not cam then
		return
	end
	local origin = cam.CFrame.Position
	for _, tag in CULL_TAGS do
		local limit = limitFor(tag)
		for _, inst in CollectionService:GetTagged(tag) do
			if CollectionService:HasTag(inst, "AP_Essential") then
				continue
			end
			local parts: { BasePart } = {}
			if inst:IsA("BasePart") then
				table.insert(parts, inst)
			elseif inst:IsA("Model") then
				for _, d in inst:GetDescendants() do
					if d:IsA("BasePart") and not CollectionService:HasTag(d, "AP_Essential") then
						table.insert(parts, d)
					end
				end
			end
			for _, p in parts do
				setHidden(p, limit > 0 and (p.Position - origin).Magnitude > limit)
			end
		end
	end
	for p in hidden do
		if not p.Parent then
			hidden[p] = nil
		end
	end
end

local started = false
function GraphicsController.start()
	if started then
		return
	end
	started = true
	ensureEffects()
	for _, tag in { "AP_VFX", "AP_Dust" } do
		CollectionService:GetInstanceAddedSignal(tag):Connect(function()
			applyParticles()
		end)
	end
	CollectionService:GetInstanceAddedSignal("AP_Light"):Connect(function()
		applyLights()
	end)
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc >= 0.5 then
			acc = 0
			cullPass()
		end
	end)
end

return GraphicsController
