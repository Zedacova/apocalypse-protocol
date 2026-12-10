--!strict
-- Casca da interface e navegação entre telas.
--  * ScreenGui com ScreenInsets = CoreUISafeInsets (áreas seguras de celulares e da barra do Roblox)
--  * UIScale calculado pelo tamanho da tela (base 1280 × 720) com mínimo maior em telas de toque
--  * cabeçalho com VOLTAR, título da tela e saldo; pilha de telas com transição (desvanecer + deslizar)
--  * ESC / botão B do controle voltam uma tela

local Players = game:GetService("Players")
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")
local ContextActionService = game:GetService("ContextActionService")

local Theme = require(script.Parent.Theme)
local Kit = require(script.Parent.Kit)
local Icons = require(script.Parent.Icons)
local State = require(script.Parent.Parent.Controllers.State)
local Format = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared").Util.Format)

local C = Theme.Color
local Router = {}

export type Screen = {
	frame: GuiObject,
	title: string?,
	header: boolean?, -- false = sem cabeçalho (menu principal)
	onShow: ((params: any?) -> ())?,
	onHide: (() -> ())?,
	onBack: (() -> boolean)?, -- true = a tela tratou o voltar
}

local factories: { [string]: (ctx: any) -> Screen } = {}
local instances: { [string]: Screen } = {}
local stack: { string } = {}
local ctx: any = nil

local gui: ScreenGui
local root: Frame
local content: Frame
local header: Frame
local titleLabel: TextLabel
local balanceLabel: TextLabel
local backButton: any
local busy = false

local DESIGN = Vector2.new(1280, 720)

local function rescale(scale: UIScale)
	local cam = workspace.CurrentCamera
	if not cam then
		return
	end
	local vp = cam.ViewportSize
	local s = math.min(vp.X / DESIGN.X, vp.Y / DESIGN.Y)
	local minS = if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then 0.62 else 0.5
	s = math.clamp(s, minS, 1.6)
	scale.Scale = s
	root.Size = UDim2.fromScale(1 / s, 1 / s)
end

function Router.init(context: any): ScreenGui
	ctx = context
	local player = Players.LocalPlayer
	gui = Kit.new("ScreenGui", {
		Name = "ApocalypseMenu",
		ResetOnSpawn = false,
		IgnoreGuiInset = true,
		ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets,
		ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
		DisplayOrder = 5,
	})
	-- fundo: escurece a esquerda para leitura sobre o cenário 3D, vinheta nas bordas
	local shade = Kit.frame({ BackgroundColor3 = C.Bg, BackgroundTransparency = 0, Size = UDim2.fromScale(1, 1), Parent = gui })
	Kit.new("UIGradient", {
		Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.08),
			NumberSequenceKeypoint.new(0.45, 0.45),
			NumberSequenceKeypoint.new(1, 0.82),
		}),
		Parent = shade,
	})
	local vignette = Kit.frame({ BackgroundColor3 = C.Bg, BackgroundTransparency = 0, Size = UDim2.fromScale(1, 1), Parent = gui })
	Kit.new("UIGradient", {
		Rotation = 90,
		Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.35),
			NumberSequenceKeypoint.new(0.18, 1),
			NumberSequenceKeypoint.new(0.8, 1),
			NumberSequenceKeypoint.new(1, 0.25),
		}),
		Parent = vignette,
	})

	root = Kit.frame({ Name = "Root", Size = UDim2.fromScale(1, 1), Parent = gui })
	local scale = Kit.new("UIScale", { Parent = root })
	rescale(scale)
	local cam = workspace.CurrentCamera
	if cam then
		cam:GetPropertyChangedSignal("ViewportSize"):Connect(function()
			rescale(scale)
		end)
	end

	-- cabeçalho das telas internas
	header = Kit.frame({ Name = "Header", Size = UDim2.new(1, 0, 0, 84), Parent = root })
	Kit.pad(header, 0, 40)
	backButton = Kit.button({
		text = "VOLTAR",
		icon = "back",
		style = "ghost",
		size = UDim2.fromOffset(150, 46),
		sound = "back",
		parent = header,
		onClick = function()
			Router.back()
		end,
	})
	backButton.frame.AnchorPoint = Vector2.new(0, 0.5)
	backButton.frame.Position = UDim2.new(0, 0, 0.5, 6)
	titleLabel = Kit.text("", "display", {
		Size = UDim2.new(0.6, 0, 0, 44),
		AutomaticSize = Enum.AutomaticSize.None,
		Position = UDim2.new(0, 176, 0.5, 6),
		AnchorPoint = Vector2.new(0, 0.5),
		TextSize = 34,
		TextWrapped = false,
		Parent = header,
	})
	local chip = Kit.panel({ Size = UDim2.fromOffset(0, 46), AutomaticSize = Enum.AutomaticSize.X, AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, 0, 0.5, 6), Parent = header })
	Kit.pad(chip, 0, 16)
	Kit.list(chip, 10, true)
	local coin = Icons.make("coin", 20, C.Accent)
	coin.LayoutOrder = 1
	coin.Parent = chip
	balanceLabel = Kit.text("", "label", { Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextWrapped = false, TextSize = 20, LayoutOrder = 2, Parent = chip })

	content = Kit.frame({ Name = "Content", Size = UDim2.new(1, 0, 1, -84), Position = UDim2.fromOffset(0, 84), Parent = root })
	local overlay = Kit.frame({ Name = "Overlay", Size = UDim2.fromScale(1, 1), ZIndex = 40, Parent = root })
	Kit.setOverlayHost(overlay)

	local function updateBalance()
		balanceLabel.Text = Format.thousands(State.currency()) .. " " .. Format.upper(State.currencyName)
	end
	State.ProfileChanged:Connect(updateBalance)
	updateBalance()

	ContextActionService:BindActionAtPriority("AP_MenuBack", function(_, st)
		if st ~= Enum.UserInputState.Begin then
			return Enum.ContextActionResult.Pass
		end
		if #stack > 1 then
			Router.back()
			return Enum.ContextActionResult.Sink
		end
		return Enum.ContextActionResult.Pass
	end, false, 2000, Enum.KeyCode.ButtonB)
	UserInputService.InputBegan:Connect(function(input, processed)
		if not processed and input.KeyCode == Enum.KeyCode.Escape and #stack > 1 and not GuiService.MenuIsOpen then
			Router.back()
		end
	end)

	gui.Parent = player:WaitForChild("PlayerGui")
	return gui
end

function Router.register(name: string, factory: (ctx: any) -> Screen)
	factories[name] = factory
end

local function get(name: string): Screen
	local s = instances[name]
	if not s then
		s = factories[name](ctx)
		local holder = Kit.new("CanvasGroup", {
			Name = "Screen_" .. name,
			BackgroundTransparency = 1,
			Size = UDim2.fromScale(1, 1),
			GroupTransparency = 1,
			Visible = false,
			Parent = content,
		})
		s.frame.Parent = holder
		;(s :: any)._holder = holder
		instances[name] = s
	end
	return s
end

local function showHeader(s: Screen)
	local visible = s.header ~= false
	header.Visible = visible
	content.Position = if visible then UDim2.fromOffset(0, 84) else UDim2.fromOffset(0, 0)
	content.Size = if visible then UDim2.new(1, 0, 1, -84) else UDim2.fromScale(1, 1)
	titleLabel.Text = s.title or ""
end

local function transition(fromName: string?, toName: string, dir: number, params: any?)
	busy = true
	local to = get(toName)
	if fromName then
		local from = instances[fromName]
		if from then
			local h = (from :: any)._holder :: CanvasGroup
			Kit.tween(h, Theme.Tween.Fast, { GroupTransparency = 1, Position = UDim2.fromOffset(-30 * dir, 0) })
			if from.onHide then
				from.onHide()
			end
			task.delay(0.13, function()
				if stack[#stack] ~= fromName then
					h.Visible = false
				end
			end)
		end
	end
	showHeader(to)
	local h = (to :: any)._holder :: CanvasGroup
	h.Position = UDim2.fromOffset(40 * dir, 0)
	h.GroupTransparency = 1
	h.Visible = true
	if to.onShow then
		to.onShow(params)
	end
	Kit.tween(h, Theme.Tween.Med, { GroupTransparency = 0, Position = UDim2.fromOffset(0, 0) })
	task.delay(0.15, function()
		busy = false
	end)
end

function Router.push(name: string, params: any?)
	if busy or stack[#stack] == name then
		return
	end
	local from = stack[#stack]
	table.insert(stack, name)
	transition(from, name, 1, params)
end

-- Troca a tela atual (ex.: entrar na sala substitui a tela JOGAR pelo lobby).
function Router.replace(name: string, params: any?)
	if stack[#stack] == name then
		return
	end
	local from = table.remove(stack)
	table.insert(stack, name)
	transition(from, name, 1, params)
end

-- Volta até a tela `name` (ou a raiz) sem passar pelas intermediárias.
function Router.reset(name: string, params: any?)
	local from = stack[#stack]
	table.clear(stack)
	table.insert(stack, name)
	transition(from, name, -1, params)
end

function Router.back()
	if busy or #stack <= 1 then
		return
	end
	local current = instances[stack[#stack]]
	if current and current.onBack and current.onBack() then
		return
	end
	local from = table.remove(stack)
	transition(from, stack[#stack], -1, nil)
end

function Router.current(): string?
	return stack[#stack]
end

function Router.gui(): ScreenGui
	return gui
end

function Router.setVisible(v: boolean)
	gui.Enabled = v
end

function Router.setBackVisible(v: boolean)
	backButton.frame.Visible = v
end

return Router
