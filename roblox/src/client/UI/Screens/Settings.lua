--!strict
-- CONFIGURAÇÕES: ÁUDIO, SENSIBILIDADE, GRÁFICOS.
-- Tudo é aplicado na hora neste cliente e salvo no servidor (SaveSettings, revalidado por SettingsSchema.sanitize)
-- quando o jogador solta o controle. Limites e padrões vêm do original (src/client/prefs.ts).

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local SettingsSchema = require(Shared.Rules.SettingsSchema)
local Original = require(Shared.Generated.Original)
local Format = require(Shared.Util.Format)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)
local Icons = require(UI.Icons)

local C = Theme.Color

local function copy(t: any): any
	if type(t) ~= "table" then
		return t
	end
	local o = {}
	for k, v in t do
		o[k] = copy(v)
	end
	return o
end

return function(ctx: any)
	local Remote = ctx.Remote
	local State = ctx.State
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })
	local body = Kit.frame({ Size = UDim2.fromScale(1, 1), Parent = frame })
	Kit.pad(body, 8, 40)

	local settings = SettingsSchema.sanitize(State.settings())
	local section = "audio"
	local pages: { [string]: Frame } = {}
	local controls: { [string]: any } = {}
	local saveStatus: TextLabel

	-- ------------------------------------------------------------------ salvar (debounce)
	local saveToken = 0
	local function save()
		saveToken += 1
		local token = saveToken
		saveStatus.Text = "Salvando…"
		task.delay(0.6, function()
			if token ~= saveToken then
				return
			end
			local res = Remote.call("SaveSettings", { settings = settings })
			if token ~= saveToken then
				return
			end
			if res.ok then
				saveStatus.Text = if State.persistent then "Configurações salvas." else "Aplicado (Studio: persistência local, não fica salvo ao sair)."
			else
				saveStatus.Text = Remote.errorText(res)
			end
		end)
	end

	local tabs = Kit.tabs({
		options = { { id = "audio", label = "ÁUDIO" }, { id = "sens", label = "SENSIBILIDADE" }, { id = "gfx", label = "GRÁFICOS" } },
		value = section,
		onChange = function(v)
			section = v
			for id, p in pages do
				p.Visible = id == v
			end
		end,
	})
	tabs.frame.Parent = body
	saveStatus = Kit.text("", "small", { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, 0, 0, 12), Size = UDim2.new(0, 460, 0, 20), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Right, Parent = body })

	local function page(id: string): Frame
		local p = Kit.frame({ Size = UDim2.new(1, 0, 1, -60), Position = UDim2.fromOffset(0, 60), Visible = id == section, Parent = body })
		local col = Kit.scroll({ Size = UDim2.new(0, 640, 1, 0) }, 10)
		col.Parent = p
		pages[id] = p
		return col
	end

	-- ------------------------------------------------------------------ áudio
	do
		local col = page("audio")
		for i, key in SettingsSchema.AudioKeys do
			controls["audio." .. key] = Kit.slider({
				label = SettingsSchema.AudioLabel[key],
				min = 0,
				max = 1,
				step = 0.01,
				value = settings.audio[key],
				layoutOrder = i,
				format = function(v)
					return tostring(math.floor(v * 100 + 0.5)) .. "%"
				end,
				onChange = function(v)
					settings.audio[key] = v
					ctx.Audio.apply(settings.audio)
				end,
				onRelease = function()
					ctx.Audio.ui("click")
					save()
				end,
			})
			controls["audio." .. key].frame.Parent = col
		end
		Kit.text("Os volumes mudam só a intensidade de cada grupo; os sons do jogo continuam os mesmos do original.", "small", { LayoutOrder = 20, Parent = col })
	end

	-- ------------------------------------------------------------------ sensibilidade
	local testHud: Frame? = nil
	do
		local col = page("sens")
		local R = SettingsSchema.Ranges
		local readout: TextLabel
		local function updateReadout()
			-- quanto a câmera gira com 100 px de mouse, pela fórmula do original
			local cam = Original.Camera
			local h = math.deg(100 * cam.radiansPerPixel * settings.sensitivity.horizontal)
			local v = math.deg(100 * cam.radiansPerPixel * settings.sensitivity.vertical)
			local f = ctx.Look.factor(settings.sensitivity, 1, false)
			readout.Text = string.format("100 px de mouse giram %s° na horizontal e %s° na vertical (mirando: %s° / %s°).", Format.decimal(h, 1), Format.decimal(v, 1), Format.decimal(h * f, 1), Format.decimal(v * f, 1))
		end
		local function sens(key: string, label: string, range: any, order: number)
			controls["sens." .. key] = Kit.slider({
				label = label,
				min = range.min,
				max = range.max,
				step = range.step,
				value = (settings.sensitivity :: any)[key],
				layoutOrder = order,
				format = function(v)
					return Format.decimal(v, 2)
				end,
				onChange = function(v)
					(settings.sensitivity :: any)[key] = v
					updateReadout()
				end,
				onRelease = function()
					save()
				end,
			})
			controls["sens." .. key].frame.Parent = col
		end
		sens("horizontal", "SENSIBILIDADE HORIZONTAL", R.sensitivity, 1)
		sens("vertical", "SENSIBILIDADE VERTICAL", R.sensitivity, 2)
		sens("ads", "SENSIBILIDADE AO MIRAR (ADS)", R.ads, 3)
		Kit.text("INVERTER EIXO Y", "label", { TextSize = 18, LayoutOrder = 4, Parent = col })
		controls.invert = Kit.segmented({ options = { { id = "no", label = "NÃO" }, { id = "yes", label = "SIM" } }, value = if settings.sensitivity.invertY then "yes" else "no", layoutOrder = 5, onChange = function(v)
			settings.sensitivity.invertY = v == "yes"
			save()
		end })
		controls.invert.frame.Size = UDim2.fromOffset(300, 44)
		controls.invert.frame.Parent = col
		readout = Kit.text("", "small", { LayoutOrder = 6, Parent = col })
		updateReadout()
		Kit.text("Mesma escala do jogo original (0,2 a 3,0; padrão 1,0). A sensibilidade do mouse do próprio Roblox também influencia.", "small", { TextColor3 = C.TextMute, LayoutOrder = 7, Parent = col })
		local testBtn = Kit.button({ text = "TESTAR SENSIBILIDADE", icon = "crosshair", style = "primary", size = UDim2.fromOffset(320, 52), layoutOrder = 8, parent = col, onClick = function()
			if ctx.Look.isTesting() then
				return
			end
			ctx.Router.setVisible(false)
			ctx.Scene.setFree(true)
			local hud: ScreenGui = Kit.new("ScreenGui", { Name = "SensTest", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 30, Parent = ctx.Router.gui().Parent })
			local cross = Icons.make("crosshair", 28, C.Accent)
			cross.AnchorPoint = Vector2.new(0.5, 0.5)
			cross.Position = UDim2.fromScale(0.5, 0.5)
			cross.Parent = hud
			local panel = Kit.panel({ Size = UDim2.fromOffset(560, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -30), Parent = hud })
			Kit.pad(panel, 14)
			Kit.list(panel, 4, false, Enum.HorizontalAlignment.Center)
			Kit.text("TESTE DE SENSIBILIDADE", "label", { TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 1, Parent = panel })
			local live = Kit.text("", "small", { TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 2, Parent = panel })
			Kit.text("Mova o mouse (ou arraste na tela) · botão direito = mirar · ESC ou Enter para voltar", "small", { TextColor3 = C.TextMute, TextXAlignment = Enum.TextXAlignment.Center, LayoutOrder = 3, Parent = panel })
			local exitBtn = Kit.button({ text = "SAIR DO TESTE", style = "ghost", size = UDim2.fromOffset(200, 40), layoutOrder = 4, parent = panel, onClick = function()
				ctx.Look.stopTest()
			end })
			local _e = exitBtn
			testHud = hud :: any
			ctx.Look.startTest(workspace.CurrentCamera, function()
				return settings.sensitivity
			end, function()
				return settings.graphics.fov
			end, function(ads)
				live.Text = string.format("H %s · V %s · ADS %s%s", Format.decimal(settings.sensitivity.horizontal, 2), Format.decimal(settings.sensitivity.vertical, 2), Format.decimal(settings.sensitivity.ads, 2), if ads > 0.5 then " · MIRANDO" else "")
			end, function()
				hud:Destroy()
				testHud = nil
				ctx.Scene.setFree(false)
				ctx.Router.setVisible(true)
			end)
		end })
		local _t = testBtn
	end

	-- ------------------------------------------------------------------ gráficos
	do
		local col = page("gfx")
		Kit.text("QUALIDADE", "label", { TextSize = 18, LayoutOrder = 1, Parent = col })
		local desc: TextLabel
		local options = {}
		for _, q in SettingsSchema.QualityOrder do
			table.insert(options, { id = tostring(q), label = SettingsSchema.QualityLabel[q] })
		end
		controls.quality = Kit.segmented({ options = options, value = tostring(settings.graphics.quality), height = 50, layoutOrder = 2, onChange = function(v)
			settings.graphics.quality = tonumber(v) :: number
			desc.Text = SettingsSchema.QualityDesc[settings.graphics.quality]
			ctx.Graphics.apply(settings.graphics.quality)
			save()
		end })
		controls.quality.frame.Parent = col
		desc = Kit.text(SettingsSchema.QualityDesc[settings.graphics.quality], "small", { LayoutOrder = 3, Parent = col })
		local R = SettingsSchema.Ranges
		controls.fov = Kit.slider({ label = "CAMPO DE VISÃO (FOV)", min = R.fov.min, max = R.fov.max, step = R.fov.step, value = settings.graphics.fov, layoutOrder = 4, format = function(v)
			return tostring(math.floor(v + 0.5)) .. "°"
		end, onChange = function(v)
			settings.graphics.fov = v
		end, onRelease = function()
			save()
		end })
		controls.fov.frame.Parent = col
		Kit.text("MOSTRAR FPS", "label", { TextSize = 18, LayoutOrder = 5, Parent = col })
		controls.fps = Kit.segmented({ options = { { id = "no", label = "NÃO" }, { id = "yes", label = "SIM" } }, value = if settings.graphics.showFps then "yes" else "no", layoutOrder = 6, onChange = function(v)
			settings.graphics.showFps = v == "yes"
			ctx.setFpsVisible(settings.graphics.showFps)
			save()
		end })
		controls.fps.frame.Size = UDim2.fromOffset(300, 44)
		controls.fps.frame.Parent = col
		Kit.text("Só vale para este dispositivo e só mexe no que o jogo controla (pós-processamento, sombras, partículas e decoração do jogo). Inimigos, armas e barricadas continuam sempre visíveis. As configurações gráficas do próprio Roblox não são alteradas.", "small", { TextColor3 = C.TextMute, LayoutOrder = 7, Parent = col })
	end

	local function syncFromProfile()
		settings = SettingsSchema.sanitize(State.settings())
		for _, key in SettingsSchema.AudioKeys do
			controls["audio." .. key].set(settings.audio[key])
		end
		controls["sens.horizontal"].set(settings.sensitivity.horizontal)
		controls["sens.vertical"].set(settings.sensitivity.vertical)
		controls["sens.ads"].set(settings.sensitivity.ads)
		controls.invert.set(if settings.sensitivity.invertY then "yes" else "no")
		controls.quality.set(tostring(settings.graphics.quality))
		controls.fov.set(settings.graphics.fov)
		controls.fps.set(if settings.graphics.showFps then "yes" else "no")
	end

	local _copy = copy
	return {
		frame = frame,
		title = "CONFIGURAÇÕES",
		onShow = function()
			syncFromProfile()
			saveStatus.Text = ""
		end,
		onHide = function()
			if testHud then
				ctx.Look.stopTest()
			end
		end,
	}
end
