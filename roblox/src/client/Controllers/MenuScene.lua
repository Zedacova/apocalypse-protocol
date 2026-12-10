--!strict
-- Cenário 3D atrás do menu, montado só neste cliente: uma sala escura do complexo "Rooms" com elementos do
-- próprio jogo reconstruídos com as medidas do original (src/client/render/machines.ts):
--   * passagem bloqueada pela barricada de tábuas (7 tábuas de 0,22 × 0,08 m, inclinação aleatória ±0,175 rad)
--   * a Caixa Misteriosa (Shared/Models/CrateModel.lua) com o brilho ciano
--   * lâmpada pendurada piscando, poeira no ar (tag AP_Dust: segue a qualidade gráfica), faixa de perigo
-- Quando o mapa real for importado (ServerStorage.Maps), este cenário pode ser trocado por um recorte dele.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local CollectionService = game:GetService("CollectionService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local CrateModel = require(Shared.Models.CrateModel)

local MenuScene = {}

local S = CrateModel.STUDS_PER_METER
local ORIGIN = CFrame.new(0, 500, 0) -- longe do resto do mundo

local CONCRETE = Color3.fromRGB(58, 58, 56)
local WALL = Color3.fromRGB(70, 66, 62)
local WOOD = Color3.fromRGB(91, 65, 39)
local BLACK = Color3.fromRGB(6, 6, 7)
local HAZARD_A = Color3.fromRGB(196, 160, 40)
local LAMP = Color3.fromRGB(255, 214, 160)

local folder: Folder? = nil
local crate: CrateModel.Crate? = nil
local lampLight: PointLight? = nil
local lampBulb: BasePart? = nil
local camera: Camera? = nil
local mode = "idle" -- idle | focus | free
local swayT = 0
local baseCam = CFrame.new()

local function m(x: number, y: number, z: number): CFrame
	return ORIGIN * CFrame.new(x * S, y * S, z * S)
end

local function block(name: string, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material, tag: string?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size * S
	p.CFrame = cf
	p.Color = color
	p.Material = mat
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = folder
	if tag then
		CollectionService:AddTag(p, tag)
	end
	return p
end

local function build()
	local f = Instance.new("Folder")
	f.Name = "AP_MenuScene"
	folder = f
	local rng = Random.new(1337)
	-- sala 8 × 4 × 9 m
	block("Floor", Vector3.new(8, 0.2, 9), m(0, -0.1, 0), CONCRETE, Enum.Material.Concrete, "AP_Essential")
	block("Ceiling", Vector3.new(8, 0.2, 9), m(0, 4.1, 0), Color3.fromRGB(30, 30, 30), Enum.Material.Concrete)
	block("WallBackL", Vector3.new(2.8, 4, 0.3), m(-2.6, 2, -4.5), WALL, Enum.Material.Plaster)
	block("WallBackR", Vector3.new(2.8, 4, 0.3), m(2.6, 2, -4.5), WALL, Enum.Material.Plaster)
	block("WallBackTop", Vector3.new(2.4, 1.2, 0.3), m(0, 3.4, -4.5), WALL, Enum.Material.Plaster)
	block("WallL", Vector3.new(0.3, 4, 9), m(-4, 2, 0), WALL, Enum.Material.Plaster)
	block("WallR", Vector3.new(0.3, 4, 9), m(4, 2, 0), WALL, Enum.Material.Plaster)
	-- passagem (2,4 m) com escuridão atrás e a barricada de tábuas do original
	block("DoorVoid", Vector3.new(2.4, 2.8, 0.05), m(0, 1.4, -4.75), BLACK, Enum.Material.SmoothPlastic)
	for k = 0, 6 do
		local w = 2.4 * (0.9 + rng:NextNumber() * 0.15)
		local p = block("Plank" .. k, Vector3.new(w, 0.22, 0.08), m((rng:NextNumber() - 0.5) * 0.3, 0.3 + k * 0.38, -4.3 + (k % 2) * 0.1 - 0.05) * CFrame.Angles(0, 0, (rng:NextNumber() - 0.5) * 0.35), WOOD, Enum.Material.Wood, "AP_Essential")
		p.CastShadow = true
	end
	-- faixa de perigo no rodapé
	for i = 0, 9 do
		block("Hazard" .. i, Vector3.new(0.4, 0.14, 0.02), m(-3.6 + i * 0.8, 0.1, -4.33) * CFrame.Angles(0, 0, math.rad(35)), if i % 2 == 0 then HAZARD_A else BLACK, Enum.Material.SmoothPlastic, "AP_Decor")
	end
	-- entulho/decoração (some no Ultra Desempenho a distância)
	for i = 1, 9 do
		local s = 0.15 + rng:NextNumber() * 0.35
		block("Debris" .. i, Vector3.new(s, s * 0.5, s * 0.8), m(-3 + rng:NextNumber() * 6, s * 0.25, -3.8 + rng:NextNumber() * 2.5) * CFrame.Angles(0, rng:NextNumber() * 3, rng:NextNumber() * 0.3), Color3.fromRGB(48 + i * 3, 46 + i * 2, 42), Enum.Material.Slate, "AP_Litter")
	end
	local shelf = block("Shelf", Vector3.new(0.5, 2, 1.6), m(-3.6, 1, -1.5), Color3.fromRGB(40, 42, 44), Enum.Material.DiamondPlate, "AP_Prop")
	shelf.CastShadow = true
	-- Caixa Misteriosa
	local c = CrateModel.build(m(1.4, 0, -2.2) * CFrame.Angles(0, math.rad(-18), 0), true)
	c.model.Parent = f
	crate = c
	-- lâmpada pendurada
	block("Cord", Vector3.new(0.02, 1.0, 0.02), m(-0.4, 3.5, -1.4), BLACK, Enum.Material.SmoothPlastic)
	local shade = block("Shade", Vector3.new(0.4, 0.12, 0.4), m(-0.4, 3.0, -1.4), Color3.fromRGB(30, 34, 30), Enum.Material.Metal)
	shade.CastShadow = false
	local bulb = block("Bulb", Vector3.new(0.1, 0.12, 0.1), m(-0.4, 2.9, -1.4), LAMP, Enum.Material.Neon)
	bulb.CastShadow = false
	lampBulb = bulb
	local light = Instance.new("PointLight")
	light.Color = LAMP
	light.Range = 9 * S
	light.Brightness = 1.6
	light.Shadows = true
	light.Parent = bulb
	CollectionService:AddTag(light, "AP_Light")
	lampLight = light
	-- poeira no feixe da lâmpada
	local dust = Instance.new("ParticleEmitter")
	dust.Name = "Dust"
	dust.Rate = 14
	dust.Lifetime = NumberRange.new(6, 10)
	dust.Speed = NumberRange.new(0.05, 0.2)
	dust.SpreadAngle = Vector2.new(180, 180)
	dust.Size = NumberSequence.new(0.06)
	dust.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.3, 0.55), NumberSequenceKeypoint.new(1, 1) })
	dust.Color = ColorSequence.new(Color3.fromRGB(220, 210, 190))
	dust.LightEmission = 0.2
	dust.LightInfluence = 1
	dust.Parent = bulb
	CollectionService:AddTag(dust, "AP_Dust")
	f.Parent = workspace
end

local function flicker(t: number)
	if not lampLight or not lampBulb then
		return
	end
	-- oscilação leve + quedas curtas aleatórias (lâmpada falhando)
	local base = 1.5 + math.sin(t * 2.1) * 0.08 + math.sin(t * 7.3) * 0.05
	local drop = math.noise(t * 1.7, 3.1) > 0.42
	lampLight.Brightness = if drop then 0.25 else base
	lampBulb.Transparency = if drop then 0.6 else 0
end

function MenuScene.start()
	if folder then
		return
	end
	build()
	local cam = workspace.CurrentCamera
	camera = cam
	cam.CameraType = Enum.CameraType.Scriptable
	cam.FieldOfView = 55
	baseCam = CFrame.lookAt((m(-0.6, 1.65, 2.6)).Position, (m(0.6, 1.1, -2.4)).Position)
	cam.CFrame = baseCam
	RunService:BindToRenderStep("AP_MenuScene", Enum.RenderPriority.Camera.Value + 1, function(dt)
		swayT += dt
		flicker(swayT)
		if mode == "idle" and camera then
			local sway = CFrame.Angles(math.sin(swayT * 0.31) * 0.006, math.sin(swayT * 0.23) * 0.012, 0)
			camera.CFrame = baseCam * sway
		end
	end)
end

function MenuScene.crate(): CrateModel.Crate?
	return crate
end

-- Libera a câmera para o teste de sensibilidade (LookController assume o controle).
function MenuScene.setFree(free: boolean)
	mode = if free then "free" else "idle"
	if not free and camera then
		camera.FieldOfView = 55
		camera.CFrame = baseCam
	end
end

-- Câmera de abertura de caixa: aproxima da Caixa Misteriosa. Retorna a duração.
function MenuScene.focusCrate(): number
	if not camera or not crate then
		return 0
	end
	mode = "focus"
	local target = crate.root.CFrame
	local eye = (target * CFrame.new(0, 0.9 * S, 1.9 * S)).Position
	local look = (target * CFrame.new(0, 0.35 * S, 0)).Position
	local tween = TweenService:Create(camera, TweenInfo.new(1.1, Enum.EasingStyle.Quart, Enum.EasingDirection.InOut), {
		CFrame = CFrame.lookAt(eye, look),
		FieldOfView = 42,
	})
	tween:Play()
	return 1.1
end

function MenuScene.release()
	if not camera then
		return
	end
	local tween = TweenService:Create(camera, TweenInfo.new(0.9, Enum.EasingStyle.Quart, Enum.EasingDirection.InOut), { CFrame = baseCam, FieldOfView = 55 })
	tween:Play()
	tween.Completed:Once(function()
		mode = "idle"
	end)
	if crate then
		crate.setLid(0)
		crate.setGlow(0.35)
	end
end

function MenuScene.stop()
	RunService:UnbindFromRenderStep("AP_MenuScene")
	if folder then
		folder:Destroy()
		folder = nil
	end
end

return MenuScene
