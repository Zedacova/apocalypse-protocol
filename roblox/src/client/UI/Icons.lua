--!strict
-- Ícones próprios desenhados com formas da interface (sem imagens enviadas): mira, pistola, losango,
-- controles, voltar, cadeado, atualizar, moeda, usuários, copiar, confirmar, fechar, coroa, olho, caixa.

local Icons = {}

local function part(parent: Instance, props: { [string]: any }): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundTransparency = 0
	for k, v in props do
		(f :: any)[k] = v
	end
	f:SetAttribute("IconFill", true)
	f.Parent = parent
	return f
end

local function ring(parent: Instance, size: number, thick: number, pos: UDim2?, anchor: Vector2?): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundTransparency = 1
	f.Size = UDim2.fromOffset(size, size)
	f.AnchorPoint = anchor or Vector2.new(0.5, 0.5)
	f.Position = pos or UDim2.fromScale(0.5, 0.5)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(1, 0)
	c.Parent = f
	local s = Instance.new("UIStroke")
	s.Thickness = thick
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s:SetAttribute("IconStroke", true)
	s.Parent = f
	f.Parent = parent
	return f
end

local function box(parent: Instance, w: number, h: number, thick: number, pos: UDim2, radius: number?): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundTransparency = 1
	f.Size = UDim2.fromOffset(w, h)
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = pos
	if radius then
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(0, radius)
		c.Parent = f
	end
	local s = Instance.new("UIStroke")
	s.Thickness = thick
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s:SetAttribute("IconStroke", true)
	s.Parent = f
	f.Parent = parent
	return f
end

-- barra centrada em (cx, cy) com comprimento, espessura e rotação (graus), em pixels do ícone
local function bar(parent: Instance, cx: number, cy: number, len: number, thick: number, rot: number?): Frame
	return part(parent, {
		Size = UDim2.fromOffset(len, thick),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromOffset(cx, cy),
		Rotation = rot or 0,
	})
end

local DRAW: { [string]: (Frame, number) -> () } = {}

DRAW.crosshair = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	ring(f, s * 0.62, t)
	bar(f, s / 2, s * 0.08, t, s * 0.2)
	bar(f, s / 2, s * 0.92, t, s * 0.2)
	bar(f, s * 0.08, s / 2, s * 0.2, t)
	bar(f, s * 0.92, s / 2, s * 0.2, t)
	bar(f, s / 2, s / 2, t, t)
end

DRAW.pistol = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	-- ferrolho, empunhadura inclinada, guarda-mato
	part(f, { Size = UDim2.fromOffset(s * 0.82, s * 0.2), Position = UDim2.fromOffset(s * 0.08, s * 0.24) })
	part(f, { Size = UDim2.fromOffset(s * 0.2, s * 0.44), Position = UDim2.fromOffset(s * 0.2, s * 0.42), Rotation = -12 })
	bar(f, s * 0.5, s * 0.56, s * 0.18, t)
	bar(f, s * 0.58, s * 0.5, s * 0.12, t, 90)
end

DRAW.diamond = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	local d = box(f, s * 0.56, s * 0.56, t, UDim2.fromScale(0.5, 0.5))
	d.Rotation = 45
	bar(f, s / 2, s / 2, s * 0.16, s * 0.16, 45)
end

DRAW.sliders = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	for i, k in { 0.3, 0.7, 0.45 } do
		local y = s * (0.2 + (i - 1) * 0.3)
		bar(f, s / 2, y, s * 0.86, t)
		part(f, { Size = UDim2.fromOffset(s * 0.18, s * 0.18), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromOffset(s * k, y) })
	end
end

DRAW.back = function(f, s)
	local t = math.max(2, math.floor(s / 9))
	bar(f, s * 0.42, s * 0.34, s * 0.36, t, -45)
	bar(f, s * 0.42, s * 0.66, s * 0.36, t, 45)
end

DRAW.lock = function(f, s)
	local t = math.max(2, math.floor(s / 10))
	local shackle = box(f, s * 0.44, s * 0.5, t, UDim2.fromOffset(s / 2, s * 0.36), s)
	shackle.ClipsDescendants = false
	part(f, { Size = UDim2.fromOffset(s * 0.64, s * 0.44), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromOffset(s / 2, s * 0.46) })
end

DRAW.refresh = function(f, s)
	local t = math.max(2, math.floor(s / 10))
	ring(f, s * 0.66, t)
	-- ponta de seta sobre o anel
	bar(f, s * 0.78, s * 0.22, s * 0.22, t, 0)
	bar(f, s * 0.69, s * 0.13, s * 0.2, t, 90)
end

DRAW.coin = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	ring(f, s * 0.8, t)
	bar(f, s / 2, s / 2, t * 1.5, s * 0.4)
end

DRAW.users = function(f, s)
	local head = part(f, { Size = UDim2.fromOffset(s * 0.34, s * 0.34), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromOffset(s / 2, s * 0.08) })
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(1, 0)
	c.Parent = head
	local body = part(f, { Size = UDim2.fromOffset(s * 0.7, s * 0.36), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromOffset(s / 2, s * 0.52) })
	local c2 = Instance.new("UICorner")
	c2.CornerRadius = UDim.new(0.5, 0)
	c2.Parent = body
end

DRAW.copy = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	box(f, s * 0.5, s * 0.6, t, UDim2.fromOffset(s * 0.4, s * 0.44), 2)
	box(f, s * 0.5, s * 0.6, t, UDim2.fromOffset(s * 0.6, s * 0.58), 2)
end

DRAW.check = function(f, s)
	local t = math.max(2, math.floor(s / 8))
	bar(f, s * 0.32, s * 0.58, s * 0.3, t, 45)
	bar(f, s * 0.6, s * 0.46, s * 0.54, t, -50)
end

DRAW.close = function(f, s)
	local t = math.max(2, math.floor(s / 9))
	bar(f, s / 2, s / 2, s * 0.8, t, 45)
	bar(f, s / 2, s / 2, s * 0.8, t, -45)
end

DRAW.crown = function(f, s)
	part(f, { Size = UDim2.fromOffset(s * 0.8, s * 0.24), Position = UDim2.fromOffset(s * 0.1, s * 0.62) })
	for _, x in { 0.18, 0.5, 0.82 } do
		bar(f, s * x, s * 0.46, s * 0.24, s * 0.24, 45)
	end
end

DRAW.eye = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	local outer = box(f, s * 0.9, s * 0.5, t, UDim2.fromScale(0.5, 0.5), s)
	outer.ClipsDescendants = false
	local pupil = part(f, { Size = UDim2.fromOffset(s * 0.24, s * 0.24), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5) })
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(1, 0)
	c.Parent = pupil
end

DRAW.crate = function(f, s)
	local t = math.max(2, math.floor(s / 12))
	box(f, s * 0.84, s * 0.5, t, UDim2.fromOffset(s / 2, s * 0.58))
	bar(f, s / 2, s * 0.26, s * 0.9, t * 1.5)
	bar(f, s / 2, s * 0.58, t, s * 0.24)
end

DRAW.knife = function(f, s)
	local t = math.max(2, math.floor(s / 10))
	bar(f, s * 0.62, s * 0.38, s * 0.62, s * 0.16, -45)
	bar(f, s * 0.28, s * 0.72, s * 0.3, t * 1.6, -45)
	bar(f, s * 0.4, s * 0.6, s * 0.24, t, 45)
end

DRAW.kick = function(f, s)
	DRAW.close(f, s)
end

function Icons.make(name: string, size: number, color: Color3): Frame
	local f = Instance.new("Frame")
	f.Name = "Icon_" .. name
	f.BackgroundTransparency = 1
	f.BorderSizePixel = 0
	f.Size = UDim2.fromOffset(size, size)
	local draw = DRAW[name]
	if draw then
		draw(f, size)
	end
	Icons.setColor(f, color)
	return f
end

function Icons.setColor(icon: Frame, color: Color3)
	for _, d in icon:GetDescendants() do
		if d:IsA("Frame") then
			if d:GetAttribute("IconFill") then
				d.BackgroundColor3 = color
			end
		elseif d:IsA("UIStroke") and d:GetAttribute("IconStroke") then
			d.Color = color
		end
	end
end

return Icons
