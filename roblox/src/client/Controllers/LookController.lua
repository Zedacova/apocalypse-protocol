--!strict
-- Sensibilidade da câmera em primeira pessoa, com a MESMA fórmula do original (src/client/game/Game.ts):
--   giro (rad) = pixels × 0,0022 × sensibilidade × (1 − mira × 0,45 × (luneta ? 1,4 : 1))
-- Aqui a sensibilidade é separada em horizontal e vertical, e a da mira (ADS) multiplica o fator de mira.
-- Com horizontal = vertical = 1 e ADS = 1 o resultado é idêntico ao original.
--
-- O futuro controlador da câmera FPS chama LookController.rotate(); o teste de CONFIGURAÇÕES usa o mesmo
-- caminho (LookController.startTest) para o jogador sentir a sensibilidade antes de jogar.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")
local ContextActionService = game:GetService("ContextActionService")

local Original = require(ReplicatedStorage:WaitForChild("Shared").Generated.Original)

local LookController = {}

local CAM = Original.Camera
local MAX_PITCH = math.rad(85)

export type Sens = { horizontal: number, vertical: number, ads: number, invertY: boolean }

-- Multiplicador da mira: ads = 0..1 (quanto a arma está mirada), scope = luneta.
function LookController.factor(sens: Sens, ads: number, scope: boolean): number
	local f = 1 - ads * CAM.adsReduction * (if scope then CAM.scopeAdsBoost else 1)
	if ads > 0 then
		f *= 1 + (sens.ads - 1) * ads
	end
	return f
end

-- Converte o movimento do mouse (pixels) em giro (radianos) de guinada e arfagem.
function LookController.rotate(sens: Sens, dx: number, dy: number, ads: number, scope: boolean): (number, number)
	local f = LookController.factor(sens, ads, scope)
	local yaw = -dx * CAM.radiansPerPixel * sens.horizontal * f
	local pitch = -dy * CAM.radiansPerPixel * sens.vertical * f * (if sens.invertY then -1 else 1)
	return yaw, pitch
end

-- ---------------------------------------------------------------------------------------- modo de teste
local testing: { stop: () -> () }? = nil

-- Libera a câmera do cenário do menu para olhar em volta com a sensibilidade atual (lida a cada quadro, então
-- mexer nos controles durante o teste muda na hora). Botão direito = mira. ESC/Enter/toque em SAIR encerra.
function LookController.startTest(camera: Camera, getSens: () -> Sens, getFov: () -> number, onState: (ads: number) -> (), onExit: () -> ())
	if testing then
		return
	end
	local base = camera.CFrame
	local baseX, baseY = base:ToOrientation()
	local yaw, pitch = 0, baseX
	local ads, adsTarget = 0, 0
	local touchLast: Vector2? = nil
	local conns: { RBXScriptConnection } = {}
	local prevBehavior = UserInputService.MouseBehavior
	local prevIcon = UserInputService.MouseIconEnabled
	local baseFov = camera.FieldOfView
	local function stop()
		if not testing then
			return
		end
		testing = nil
		for _, c in conns do
			c:Disconnect()
		end
		ContextActionService:UnbindAction("AP_SensTestExit")
		UserInputService.MouseBehavior = prevBehavior
		UserInputService.MouseIconEnabled = prevIcon
		camera.FieldOfView = baseFov
		camera.CFrame = base
		onExit()
	end
	testing = { stop = stop }
	UserInputService.MouseBehavior = Enum.MouseBehavior.LockCenter
	UserInputService.MouseIconEnabled = false
	ContextActionService:BindActionAtPriority("AP_SensTestExit", function(_, st)
		if st == Enum.UserInputState.Begin then
			stop()
		end
		return Enum.ContextActionResult.Sink
	end, false, 3000, Enum.KeyCode.Escape, Enum.KeyCode.Return, Enum.KeyCode.ButtonB)
	table.insert(conns, UserInputService.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton2 or input.KeyCode == Enum.KeyCode.ButtonL2 then
			adsTarget = 1
		end
	end))
	table.insert(conns, UserInputService.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton2 or input.KeyCode == Enum.KeyCode.ButtonL2 then
			adsTarget = 0
		elseif input.UserInputType == Enum.UserInputType.Touch then
			touchLast = nil
		end
	end))
	table.insert(conns, UserInputService.TouchMoved:Connect(function(touch, processed)
		if processed then
			return
		end
		local p = Vector2.new(touch.Position.X, touch.Position.Y)
		if touchLast then
			local d = p - touchLast
			local s = getSens()
			local dy, dp = LookController.rotate(s, d.X, d.Y, ads, false)
			yaw += dy
			pitch = math.clamp(pitch + dp, -MAX_PITCH, MAX_PITCH)
		end
		touchLast = p
	end))
	table.insert(conns, RunService.RenderStepped:Connect(function(dt)
		local s = getSens()
		local d = UserInputService:GetMouseDelta()
		if d.Magnitude > 0 then
			local dy, dp = LookController.rotate(s, d.X, d.Y, ads, false)
			yaw += dy
			pitch = math.clamp(pitch + dp, -MAX_PITCH, MAX_PITCH)
		end
		ads += (adsTarget - ads) * math.min(1, dt * 12)
		-- FOV vertical das configurações (igual ao original); a mira aproxima como a Warden (adsFov 0,85)
		camera.FieldOfView = getFov() * (1 - 0.15 * ads)
		camera.CFrame = CFrame.new(base.Position) * CFrame.fromEulerAnglesYXZ(pitch, baseY + yaw, 0)
		onState(ads)
	end))
end

function LookController.stopTest()
	if testing then
		testing.stop()
	end
end

function LookController.isTesting(): boolean
	return testing ~= nil
end

return LookController
