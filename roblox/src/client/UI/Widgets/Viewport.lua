--!strict
-- Prévia 3D em ViewportFrame: enquadra o modelo pela caixa delimitadora, gira devagar e aceita arrastar para
-- girar. Usado pelas armas (com skin e acessórios), armas corpo a corpo e caixas.

local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Viewport = {}

export type View = {
	frame: ViewportFrame,
	set: (model: Model?, opts: { yaw: number?, pitch: number?, spin: boolean?, distance: number? }?) -> (),
	model: () -> Model?,
	destroy: () -> (),
}

function Viewport.new(size: UDim2): View
	local vp = Instance.new("ViewportFrame")
	vp.BackgroundTransparency = 1
	vp.Size = size
	vp.Ambient = Color3.fromRGB(120, 118, 112)
	vp.LightColor = Color3.fromRGB(255, 244, 228)
	vp.LightDirection = Vector3.new(-0.5, -1, -0.6)
	local cam = Instance.new("Camera")
	cam.FieldOfView = 30
	cam.Parent = vp
	vp.CurrentCamera = cam
	local world = Instance.new("WorldModel")
	world.Parent = vp
	local current: Model? = nil
	local yaw, pitch = 0.6, -0.18
	local spin = true
	local dist = 10
	local center = Vector3.zero
	local dragging = false
	local last: Vector2? = nil
	local hovering = false

	local function place()
		local rot = CFrame.fromEulerAnglesYXZ(pitch, yaw, 0)
		cam.CFrame = CFrame.new(center) * rot * CFrame.new(0, 0, dist)
	end

	local conn = RunService.RenderStepped:Connect(function(dt)
		if not vp.Visible or not current then
			return
		end
		if spin and not dragging and not hovering then
			yaw += dt * 0.35
		end
		place()
	end)
	vp.MouseEnter:Connect(function()
		hovering = true
	end)
	vp.MouseLeave:Connect(function()
		hovering = false
	end)
	vp.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
			dragging = true
			last = Vector2.new(input.Position.X, input.Position.Y)
		end
	end)
	local moved = UserInputService.InputChanged:Connect(function(input)
		if dragging and (input.UserInputType == Enum.UserInputType.MouseMovement or input.UserInputType == Enum.UserInputType.Touch) then
			local p = Vector2.new(input.Position.X, input.Position.Y)
			if last then
				local d = p - last
				yaw -= d.X * 0.01
				pitch = math.clamp(pitch - d.Y * 0.006, -0.9, 0.6)
			end
			last = p
		end
	end)
	local ended = UserInputService.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
			dragging = false
			last = nil
		end
	end)

	local function set(model: Model?, opts: { yaw: number?, pitch: number?, spin: boolean?, distance: number? }?)
		if current then
			current:Destroy()
			current = nil
		end
		if not model then
			return
		end
		local o = opts or {}
		local cf, size = model:GetBoundingBox()
		center = cf.Position
		local radius = size.Magnitude / 2
		dist = (o.distance or 1) * radius / math.tan(math.rad(cam.FieldOfView / 2)) * 1.05
		yaw = o.yaw or 0.6
		pitch = o.pitch or -0.18
		spin = o.spin ~= false
		model.Parent = world
		current = model
		place()
	end

	return {
		frame = vp,
		set = set,
		model = function()
			return current
		end,
		destroy = function()
			conn:Disconnect()
			moved:Disconnect()
			ended:Disconnect()
			vp:Destroy()
		end,
	}
end

return Viewport
