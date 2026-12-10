--!strict
-- Caixa de suprimentos do menu (caixas de skins e cenário): reconstrução da Caixa Misteriosa do original
-- (src/client/render/machines.ts buildBoxes) com as mesmas medidas e cores:
--   caixote de madeira 1,5 × 0,75 × 0,75 m, cantoneiras de metal escuro 0,08 m, tampa articulada 1,52 × 0,1 × 0,77,
--   runas "?" ciano #7fe8ff nas duas faces, linha de brilho sob a tampa, feixe ciano e luz 0x4ac8ff (alcance 7 m).
-- Montada só com peças nativas (sem upload), então funciona já no Studio.

local CrateModel = {}

CrateModel.STUDS_PER_METER = 1 / 0.28
local S = CrateModel.STUDS_PER_METER

local WOOD = Color3.fromRGB(91, 65, 39) -- textures.ts woodTex: (0,42; 0,30; 0,18) × brilho médio
local DARK_METAL = Color3.fromRGB(23, 24, 26) -- materials.ts darkMetal (0,09; 0,095; 0,1)
local RUNE = Color3.fromHex("#7fe8ff")
local LIGHT = Color3.fromHex("#4ac8ff")

export type Crate = {
	model: Model,
	root: BasePart,
	lid: BasePart,
	glow: BasePart,
	beam: BasePart,
	light: PointLight,
	setLid: (angle: number) -> (),
	setGlow: (amount: number) -> (),
}

local function part(parent: Instance, name: string, size: Vector3, color: Color3, material: Enum.Material): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size * S
	p.Color = color
	p.Material = material
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function rune(target: BasePart, face: Enum.NormalId)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.LightInfluence = 0
	gui.Brightness = 3
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 60
	gui.Parent = target
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.AnchorPoint = Vector2.new(0.5, 0.5)
	t.Position = UDim2.fromScale(0.5, 0.55)
	t.Size = UDim2.fromScale(0.25, 0.48) -- 0,35 m num lado de 1,5 m
	t.Text = "?"
	t.TextScaled = true
	t.TextColor3 = RUNE
	t.FontFace = Font.fromEnum(Enum.Font.Oswald)
	t.Parent = gui
end

-- `cf` = posição do centro da base no chão.
function CrateModel.build(cf: CFrame, withBeam: boolean?): Crate
	local model = Instance.new("Model")
	model.Name = "CaixaProtocolo"
	local body = part(model, "Body", Vector3.new(1.5, 0.75, 0.75), WOOD, Enum.Material.Wood)
	body.CFrame = cf * CFrame.new(0, 0.375 * S, 0)
	model.PrimaryPart = body
	rune(body, Enum.NormalId.Front)
	rune(body, Enum.NormalId.Back)
	for _, x in { -0.72, 0.72 } do
		for _, z in { -0.35, 0.35 } do
			local c = part(model, "Corner", Vector3.new(0.08, 0.78, 0.08), DARK_METAL, Enum.Material.Metal)
			c.CFrame = cf * CFrame.new(x * S, 0.39 * S, z * S)
		end
	end
	local glow = part(model, "GlowLine", Vector3.new(1.4, 0.02, 0.65), RUNE, Enum.Material.Neon)
	glow.CFrame = cf * CFrame.new(0, 0.74 * S, 0)
	glow.CastShadow = false
	local lid = part(model, "Lid", Vector3.new(1.52, 0.1, 0.77), WOOD, Enum.Material.Wood)
	-- dobradiça na borda de trás, no topo do caixote
	local hinge = cf * CFrame.new(0, 0.75 * S, -0.375 * S)
	local lidOffset = CFrame.new(0, 0.05 * S, 0.375 * S)
	lid.CFrame = hinge * lidOffset
	local beam = part(model, "Beam", Vector3.new(14, 1.2, 1.2), LIGHT, Enum.Material.Neon)
	beam.Shape = Enum.PartType.Cylinder
	beam.CFrame = cf * CFrame.new(0, 7 * S, 0) * CFrame.Angles(0, 0, math.rad(90))
	beam.Transparency = if withBeam then 0.88 else 1
	beam.CastShadow = false
	local light = Instance.new("PointLight")
	light.Color = LIGHT
	light.Range = 7 * S
	light.Brightness = 0
	light.Shadows = false
	light.Parent = glow
	model:SetAttribute("AP_Crate", true)

	local function setLid(angle: number)
		lid.CFrame = hinge * CFrame.Angles(-angle, 0, 0) * lidOffset
	end
	local function setGlow(amount: number)
		glow.Transparency = 1 - math.clamp(amount, 0, 1) * 0.9
		light.Brightness = 2.5 * amount
		if withBeam then
			beam.Transparency = 1 - (0.12 * math.clamp(amount, 0, 1))
		end
	end
	setGlow(0.35)
	return { model = model, root = body, lid = lid, glow = glow, beam = beam, light = light, setLid = setLid, setGlow = setGlow }
end

return CrateModel
