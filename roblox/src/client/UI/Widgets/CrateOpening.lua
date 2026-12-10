--!strict
-- Abertura cinematográfica da caixa. O RESULTADO JÁ FOI DECIDIDO E GRAVADO PELO SERVIDOR antes desta animação
-- (CrateService:open); aqui só se mostra o que o servidor devolveu.
-- Sequência: câmera aproxima da caixa do cenário → tremor e brilho crescendo → tampa abre → clarão na cor da
-- raridade e troca da luz → revelação da skin (nome, raridade, regiões) → CONTINUAR devolve a câmera.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Lighting = game:GetService("Lighting")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Format = require(Shared.Util.Format)
local Catalog = require(Shared.Catalog)
local Skins = require(Shared.Config.Skins)
local SkinRules = require(Shared.Rules.SkinRules)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)

local C = Theme.Color
local CrateOpening = {}

local running = false

-- result = { skin, name, rarity, duplicate }
function CrateOpening.play(ctx: any, result: any, onDone: () -> ())
	if running then
		return
	end
	running = true
	local scene = ctx.Scene
	local crate = scene.crate()
	local rarityColor = Catalog.rarityColor(result.rarity)
	local rank = Catalog.rarityRank(result.rarity)
	ctx.Router.setVisible(false)

	-- camada própria (o menu fica escondido durante a cena)
	local gui: ScreenGui = Kit.new("ScreenGui", { Name = "CrateOpening", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 20, Parent = ctx.Router.gui().Parent })
	local flash = Kit.frame({ BackgroundColor3 = rarityColor, BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Parent = gui })
	local bars = {}
	for i, y in { 0, 1 } do
		bars[i] = Kit.frame({ BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 0), AnchorPoint = Vector2.new(0, y), Position = UDim2.fromScale(0, y), Parent = gui })
	end
	for _, b in bars do
		Kit.tween(b, Theme.Tween.Slow, { Size = UDim2.new(1, 0, 0.1, 0) })
	end

	local grade = Lighting:FindFirstChild("AP_Grade") :: ColorCorrectionEffect?
	local oldTint = if grade then grade.TintColor else nil
	ctx.Audio.ui("crate_open")
	local wait = scene.focusCrate()
	task.wait(wait)

	-- tremor e brilho crescendo
	local t0 = os.clock()
	local base = if crate then crate.model:GetPivot() else nil
	local shake = RunService.RenderStepped:Connect(function()
		if not crate or not base then
			return
		end
		local t = os.clock() - t0
		local k = math.min(1, t / 1.4)
		local amp = 0.04 * k
		crate.model:PivotTo(base * CFrame.new(math.noise(t * 23, 1) * amp, 0, math.noise(t * 23, 2) * amp) * CFrame.Angles(0, math.noise(t * 17, 3) * amp * 0.3, 0))
		crate.setGlow(0.35 + 0.65 * k)
	end)
	task.wait(1.4)
	shake:Disconnect()
	if crate and base then
		crate.model:PivotTo(base)
	end

	-- tampa abre, luz muda para a cor da raridade
	if crate then
		crate.light.Color = rarityColor
		crate.glow.Color = rarityColor
		local opened = 0
		local open = RunService.RenderStepped:Connect(function(dt)
			opened = math.min(1, opened + dt * 2.4)
			local e = 1 - (1 - opened) ^ 3
			crate.setLid(math.rad(105) * e)
		end)
		task.wait(0.45)
		open:Disconnect()
		crate.setLid(math.rad(105))
	end
	if grade then
		Kit.tween(grade, TweenInfo.new(0.6), { TintColor = rarityColor:Lerp(Color3.new(1, 1, 1), 0.55) })
	end
	flash.BackgroundTransparency = 0.15
	Kit.tween(flash, TweenInfo.new(0.9, Enum.EasingStyle.Quad), { BackgroundTransparency = 1 })
	ctx.Audio.ui(if rank >= 4 then "reveal_legendary" elseif rank >= 3 then "reveal_rare" else "reveal_common") -- épica/lendária, rara, comum/incomum

	-- revelação
	local card = Kit.panel({ Size = UDim2.fromOffset(560, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, 40), BackgroundTransparency = 0.05, Parent = gui })
	Kit.pad(card, 24)
	Kit.list(card, 10, false, Enum.HorizontalAlignment.Center)
	local scale = Kit.new("UIScale", { Scale = 0.85, Parent = card })
	Kit.frame({ BackgroundColor3 = rarityColor, BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 4), LayoutOrder = 0, Parent = card })
	Kit.text(Format.upper(Catalog.RarityLabel[result.rarity] or result.rarity), "label", { TextColor3 = rarityColor, TextSize = 18, TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 1, Parent = card })
	Kit.text(Format.upper(result.name), "title", { TextSize = 46, TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 2, Parent = card })
	local skin = Skins.get(result.skin)
	if skin then
		Kit.text(skin.description, "body", { TextColor3 = C.TextDim, TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 3, Parent = card })
		local chips = Kit.frame({ Size = UDim2.new(1, 0, 0, 34), LayoutOrder = 4, Parent = card })
		Kit.list(chips, 8, true, Enum.HorizontalAlignment.Center)
		for i, region in Skins.RegionOrder do
			local fin = skin.regions[region]
			if fin then
				local ap = SkinRules.finishAppearance(fin, nil)
				local chip = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0, Size = UDim2.fromOffset(0, 34), AutomaticSize = Enum.AutomaticSize.X, LayoutOrder = i, Parent = chips })
				Kit.pad(chip, 0, 10)
				Kit.list(chip, 6, true)
				local sw = Kit.frame({ BackgroundColor3 = if ap then ap.Color else C.Track, BackgroundTransparency = 0, Size = UDim2.fromOffset(16, 16), LayoutOrder = 1, Parent = chip })
				Kit.corner(sw, 8)
				Kit.text(Skins.RegionLabel[region], "small", { Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextWrapped = false, LayoutOrder = 2, Parent = chip })
			end
		end
	end
	Kit.text(if result.duplicate then "Você já tinha esta skin: a cópia foi registrada." else "Skin desbloqueada para todas as armas compatíveis. Equipe em SKINS DE ARMAS.", "small", { TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 5, Parent = card })
	local done = false
	local btn = Kit.button({ text = "CONTINUAR", style = "primary", size = UDim2.fromOffset(240, 50), layoutOrder = 6, parent = card, onClick = function()
		done = true
	end })
	local _b = btn
	Kit.tween(card, Theme.Tween.Slow, { Position = UDim2.new(0.5, 0, 0.9, 0) })
	Kit.tween(scale, Theme.Tween.Slow, { Scale = 1 })
	while not done do
		task.wait(0.05)
	end

	-- volta
	if grade and oldTint then
		Kit.tween(grade, TweenInfo.new(0.6), { TintColor = oldTint })
	end
	if crate then
		crate.light.Color = Color3.fromHex("#4ac8ff")
		crate.glow.Color = Color3.fromHex("#7fe8ff")
	end
	scene.release()
	for _, b in bars do
		Kit.tween(b, Theme.Tween.Med, { Size = UDim2.new(1, 0, 0, 0) })
	end
	Kit.tween(card, Theme.Tween.Med, { Position = UDim2.new(0.5, 0, 1, 300) })
	task.wait(0.35)
	gui:Destroy()
	ctx.Router.setVisible(true)
	running = false
	onDone()
end

return CrateOpening
