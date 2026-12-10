--!strict
-- Ponto de entrada do cliente: cenário 3D, carregamento dos dados (servidor), aplicação das configurações
-- locais e a interface do menu (telas registradas no Router).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")

local Format = require(ReplicatedStorage:WaitForChild("Shared").Util.Format)
ReplicatedStorage:WaitForChild("Remotes")

local Controllers = script.Parent:WaitForChild("Controllers")
local UIFolder = script.Parent:WaitForChild("UI")

local State = require(Controllers.State)
local Remote = require(Controllers.Remote)
local Audio = require(Controllers.AudioController)
local Graphics = require(Controllers.GraphicsController)
local Look = require(Controllers.LookController)
local Scene = require(Controllers.MenuScene)

local Theme = require(UIFolder.Theme)
local Kit = require(UIFolder.Kit)
local Router = require(UIFolder.Router)

local C = Theme.Color
local player = Players.LocalPlayer

-- O menu não usa mochila/vida do Roblox (o lobby não tem personagem).
for _, t in { Enum.CoreGuiType.Backpack, Enum.CoreGuiType.Health } do
	pcall(function()
		StarterGui:SetCoreGuiEnabled(t, false)
	end)
end

State.listen()
Scene.start()
Graphics.start()

-- ---------------------------------------------------------------------------------------- carregamento
local loading: ScreenGui = Kit.new("ScreenGui", { Name = "Loading", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 100, Parent = player:WaitForChild("PlayerGui") })
local cover = Kit.frame({ BackgroundColor3 = C.Bg, BackgroundTransparency = 0, Size = UDim2.fromScale(1, 1), Parent = loading })
local loadingText = Kit.text("CARREGANDO DADOS…", "display", { TextSize = 26, TextXAlignment = Enum.TextXAlignment.Center, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Parent = cover })
local bar = Kit.frame({ BackgroundColor3 = C.Accent, BackgroundTransparency = 0, Size = UDim2.fromOffset(0, 3), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.5, 30), Parent = cover })
Kit.tween(bar, TweenInfo.new(6, Enum.EasingStyle.Quad), { Size = UDim2.fromOffset(260, 3) })

local ok, err = State.load()
if not ok then
	loadingText.Text = Format.upper(err or "Falha ao carregar")
	loadingText.TextColor3 = C.Danger
	return
end

local settings = State.settings()
if settings then
	Audio.apply(settings.audio)
	Graphics.apply(settings.graphics and settings.graphics.quality)
end
Audio.playMenuMusic()

-- ---------------------------------------------------------------------------------------- FPS (opção do original)
local fpsLabel: TextLabel
local function setFpsVisible(v: boolean)
	if fpsLabel then
		fpsLabel.Visible = v
	end
end

-- ---------------------------------------------------------------------------------------- interface
local ctx = {
	State = State,
	Remote = Remote,
	Audio = Audio,
	Graphics = Graphics,
	Look = Look,
	Scene = Scene,
	Router = Router,
	setFpsVisible = setFpsVisible,
	gamepad = function()
		return UserInputService.GamepadEnabled and not UserInputService.MouseEnabled
	end,
}

local gui = Router.init(ctx)
local Screens = UIFolder:WaitForChild("Screens")
for _, name in { "Main", "Play", "Lobby", "Loadout", "Skins", "Settings" } do
	local factory = require(Screens:WaitForChild(name)) :: any
	Router.register(name, factory)
end
Router.push("Main")
-- convite de amigo ou sala em andamento: abre JOGAR direto
if State.invite or State.room then
	task.delay(0.3, function()
		Router.push("Play")
	end)
end

fpsLabel = Kit.text("", "mono", { TextSize = 14, TextColor3 = C.TextDim, AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 8), Size = UDim2.fromOffset(120, 18), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Right, Visible = settings and settings.graphics and settings.graphics.showFps or false, ZIndex = 90, Parent = gui })
local frames, acc = 0, 0
RunService.RenderStepped:Connect(function(dt)
	frames += 1
	acc += dt
	if acc >= 0.5 then
		if fpsLabel.Visible then
			fpsLabel.Text = string.format("%d FPS", math.floor(frames / acc + 0.5))
		end
		frames, acc = 0, 0
	end
end)

State.Notice:Connect(function(kind, text)
	if type(text) == "string" then
		Kit.toast(text, if kind == "error" then "error" elseif kind == "ok" then "ok" else "info")
	end
end)

Kit.tween(cover, Theme.Tween.Slow, { BackgroundTransparency = 1 })
Kit.tween(loadingText, Theme.Tween.Slow, { TextTransparency = 1 })
task.delay(0.5, function()
	loading:Destroy()
end)
