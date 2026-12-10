--!strict
-- Componentes da interface: criação de instâncias, botões com estados (normal, hover, pressionado, selecionado,
-- desabilitado), controle deslizante, campo de texto (com máscara de senha), seletor segmentado, abas, lista
-- rolável, modal de confirmação e aviso (toast). Todos usam Theme e tocam os sons de navegação.

local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Theme = require(script.Parent.Theme)
local Format = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared").Util.Format)
local Icons = require(script.Parent.Icons)
local Audio = require(script.Parent.Parent.Controllers.AudioController)

local C = Theme.Color
local Kit = {}

-- ------------------------------------------------------------------------------------------ básicos
function Kit.new(className: string, props: { [string]: any }?, children: { Instance }?): any
	local inst = Instance.new(className)
	local parent = nil
	if props then
		for k, v in props do
			if k == "Parent" then
				parent = v
			else
				(inst :: any)[k] = v
			end
		end
	end
	if children then
		for _, c in children do
			c.Parent = inst
		end
	end
	if parent then
		inst.Parent = parent
	end
	return inst
end

function Kit.tween(inst: Instance, info: TweenInfo, goal: { [string]: any }): Tween
	local t = TweenService:Create(inst, info, goal)
	t:Play()
	return t
end

function Kit.corner(parent: Instance, r: number?): UICorner
	return Kit.new("UICorner", { CornerRadius = UDim.new(0, r or 2), Parent = parent })
end

function Kit.stroke(parent: Instance, color: Color3?, thickness: number?, transparency: number?): UIStroke
	return Kit.new("UIStroke", {
		Color = color or C.Line,
		Thickness = thickness or 1,
		Transparency = transparency or 0,
		ApplyStrokeMode = Enum.ApplyStrokeMode.Border,
		Parent = parent,
	})
end

function Kit.pad(parent: Instance, all: number, h: number?): UIPadding
	local hp = h or all
	return Kit.new("UIPadding", {
		PaddingTop = UDim.new(0, all),
		PaddingBottom = UDim.new(0, all),
		PaddingLeft = UDim.new(0, hp),
		PaddingRight = UDim.new(0, hp),
		Parent = parent,
	})
end

function Kit.list(parent: Instance, gap: number?, horizontal: boolean?, align: Enum.HorizontalAlignment?): UIListLayout
	return Kit.new("UIListLayout", {
		Padding = UDim.new(0, gap or 8),
		FillDirection = if horizontal then Enum.FillDirection.Horizontal else Enum.FillDirection.Vertical,
		SortOrder = Enum.SortOrder.LayoutOrder,
		HorizontalAlignment = align or Enum.HorizontalAlignment.Left,
		VerticalAlignment = if horizontal then Enum.VerticalAlignment.Center else Enum.VerticalAlignment.Top,
		Parent = parent,
	})
end

function Kit.frame(props: { [string]: any }?): Frame
	local p = props or {}
	if p.BackgroundTransparency == nil and p.BackgroundColor3 == nil then
		p.BackgroundTransparency = 1
	end
	p.BorderSizePixel = 0
	return Kit.new("Frame", p)
end

function Kit.panel(props: { [string]: any }?): Frame
	local p = props or {}
	p.BackgroundColor3 = p.BackgroundColor3 or C.Panel
	p.BackgroundTransparency = p.BackgroundTransparency or 0.08
	p.BorderSizePixel = 0
	local f = Kit.new("Frame", p)
	Kit.stroke(f, C.Line, 1, 0.2)
	return f
end

-- Texto: kind = display | label | body | small | mono
function Kit.text(text: string, kind: string?, props: { [string]: any }?): TextLabel
	local k = kind or "body"
	local p = props or {}
	p.BackgroundTransparency = 1
	p.Text = text
	p.TextColor3 = p.TextColor3 or (if k == "small" then C.TextDim else C.Text)
	p.FontFace = p.FontFace
		or (if k == "display" or k == "title" then Theme.Font.Display elseif k == "label" then Theme.Font.DisplayMed elseif k == "mono" then Theme.Font.Mono else Theme.Font.Body)
	p.TextSize = p.TextSize
		or (if k == "title" then Theme.Size.Title elseif k == "display" then Theme.Size.H1 elseif k == "label" then Theme.Size.Label elseif k == "small" then Theme.Size.Small elseif k == "mono" then Theme.Size.H2 else Theme.Size.Body)
	p.TextXAlignment = p.TextXAlignment or Enum.TextXAlignment.Left
	p.TextYAlignment = p.TextYAlignment or Enum.TextYAlignment.Center
	p.TextWrapped = if p.TextWrapped == nil then k == "body" or k == "small" else p.TextWrapped
	if p.Size == nil then
		p.Size = UDim2.new(1, 0, 0, 0)
		p.AutomaticSize = p.AutomaticSize or Enum.AutomaticSize.Y
	end
	return Kit.new("TextLabel", p)
end

-- ------------------------------------------------------------------------------------------ botão
export type Button = {
	frame: TextButton,
	setDisabled: (boolean) -> (),
	setSelected: (boolean) -> (),
	setText: (string) -> (),
	label: TextLabel,
}

-- style: primary (cáqui cheio) | ghost (contorno) | menu (item grande do menu principal) | danger | tile
function Kit.button(opts: {
	text: string,
	style: string?,
	size: UDim2?,
	icon: string?,
	textSize: number?,
	onClick: (() -> ())?,
	disabled: boolean?,
	selected: boolean?,
	sound: string?,
	layoutOrder: number?,
	parent: Instance?,
	name: string?,
}): Button
	local style = opts.style or "ghost"
	local disabled = opts.disabled == true
	local selected = opts.selected == true
	local hovered = false
	local isMenu = style == "menu"
	local btn: TextButton = Kit.new("TextButton", {
		Name = opts.name or ("Btn_" .. opts.text),
		AutoButtonColor = false,
		Text = "",
		Size = opts.size or UDim2.new(0, 220, 0, Theme.Size.Button),
		BackgroundColor3 = C.Panel,
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		LayoutOrder = opts.layoutOrder or 0,
		Selectable = true,
	})
	Kit.corner(btn, 2)
	local stroke = Kit.stroke(btn, C.Line, 1, if isMenu then 1 else 0)
	local scale = Kit.new("UIScale", { Parent = btn })
	local row = Kit.frame({ Size = UDim2.fromScale(1, 1), Parent = btn })
	Kit.list(row, 10, true, if isMenu then Enum.HorizontalAlignment.Left else Enum.HorizontalAlignment.Center)
	Kit.pad(row, 0, if isMenu then 18 else 14)
	local icon: Frame? = nil
	if opts.icon then
		icon = Icons.make(opts.icon, if isMenu then 26 else 18, C.Text)
		;(icon :: Frame).LayoutOrder = 1
		;(icon :: Frame).Parent = row
	end
	local label = Kit.text(opts.text, if isMenu then "display" else "label", {
		Size = UDim2.new(0, 0, 1, 0),
		AutomaticSize = Enum.AutomaticSize.X,
		TextSize = opts.textSize or (if isMenu then 30 else Theme.Size.Label),
		LayoutOrder = 2,
		TextWrapped = false,
		Parent = row,
	})

	local function paint(instant: boolean?)
		local bg, bgT, fg, st, stT
		local active = selected or (hovered and not disabled)
		if style == "primary" then
			bg, bgT = (if disabled then C.Track else C.Accent), 0
			fg = if disabled then C.TextMute else C.OnAccent
			st, stT = C.Accent, if disabled then 1 else 0
			if hovered and not disabled then
				bg = Color3.fromRGB(204, 196, 164)
			end
		elseif style == "danger" then
			bg, bgT = C.Danger, if active then 0 else 0.75
			fg = if disabled then C.TextMute else C.Text
			st, stT = C.Danger, 0
		elseif isMenu or style == "tile" then
			bg, bgT = C.Accent, if active then 0 else 1
			fg = if disabled then C.TextMute elseif active then C.OnAccent else C.Text
			st, stT = C.Line, if isMenu then 1 elseif active then 1 else 0.2
		else -- ghost
			bg, bgT = C.PanelHi, if active then 0 else 0.35
			fg = if disabled then C.TextMute elseif selected then C.Accent else C.Text
			st, stT = if selected or hovered then C.Accent else C.Line, if disabled then 0.6 else 0
		end
		local info = if instant then TweenInfo.new(0) else Theme.Tween.Fast
		Kit.tween(btn, info, { BackgroundColor3 = bg, BackgroundTransparency = bgT })
		Kit.tween(stroke, info, { Color = st, Transparency = stT })
		Kit.tween(label, info, { TextColor3 = fg })
		if icon then
			Icons.setColor(icon, fg)
		end
	end
	paint(true)

	btn.MouseEnter:Connect(function()
		hovered = true
		if not disabled then
			Audio.ui("hover")
		end
		paint()
	end)
	btn.MouseLeave:Connect(function()
		hovered = false
		scale.Scale = 1
		paint()
	end)
	btn.SelectionGained:Connect(function()
		hovered = true
		paint()
	end)
	btn.SelectionLost:Connect(function()
		hovered = false
		paint()
	end)
	btn.MouseButton1Down:Connect(function()
		if not disabled then
			Kit.tween(scale, Theme.Tween.Fast, { Scale = 0.97 })
		end
	end)
	btn.MouseButton1Up:Connect(function()
		Kit.tween(scale, Theme.Tween.Fast, { Scale = 1 })
	end)
	btn.Activated:Connect(function()
		Kit.tween(scale, Theme.Tween.Fast, { Scale = 1 })
		if disabled then
			Audio.ui("error")
			return
		end
		Audio.ui(opts.sound or "click")
		if opts.onClick then
			opts.onClick()
		end
	end)
	if opts.parent then
		btn.Parent = opts.parent
	end
	return {
		frame = btn,
		label = label,
		setDisabled = function(v: boolean)
			disabled = v
			paint()
		end,
		setSelected = function(v: boolean)
			selected = v
			paint()
		end,
		setText = function(t: string)
			label.Text = t
		end,
	}
end

-- ------------------------------------------------------------------------------------------ slider
export type Slider = { frame: Frame, set: (number) -> (), get: () -> number }

-- Como nas referências: rótulo à esquerda em caixa alta, valor à direita em cáqui, trilha fina abaixo.
function Kit.slider(opts: {
	label: string,
	min: number,
	max: number,
	step: number,
	value: number,
	format: (number) -> string,
	onChange: (number) -> (),
	onRelease: ((number) -> ())?,
	layoutOrder: number?,
}): Slider
	local value = opts.value
	local frame = Kit.frame({ Size = UDim2.new(1, 0, 0, 62), LayoutOrder = opts.layoutOrder or 0 })
	Kit.text(opts.label, "label", { Size = UDim2.new(0.7, 0, 0, 26), TextColor3 = C.Text, TextSize = 18, Parent = frame })
	local valueLabel = Kit.text("", "label", {
		Size = UDim2.new(0.3, 0, 0, 26),
		Position = UDim2.fromScale(0.7, 0),
		TextXAlignment = Enum.TextXAlignment.Right,
		TextColor3 = C.Accent,
		TextSize = 18,
		Parent = frame,
	})
	local hit: TextButton = Kit.new("TextButton", {
		Text = "",
		AutoButtonColor = false,
		BackgroundTransparency = 1,
		Size = UDim2.new(1, 0, 0, 28),
		Position = UDim2.fromOffset(0, 30),
		Selectable = true,
		Parent = frame,
	})
	local track = Kit.frame({ BackgroundColor3 = C.Track, BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 4), Position = UDim2.new(0, 0, 0.5, -2), Parent = hit })
	local fill = Kit.frame({ BackgroundColor3 = C.Accent, BackgroundTransparency = 0, Size = UDim2.fromScale(0, 1), Parent = track })
	local knob = Kit.frame({ BackgroundColor3 = C.Knob, BackgroundTransparency = 0, Size = UDim2.fromOffset(16, 16), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0, 0.5), Parent = track })
	Kit.corner(knob, 8)

	local function quant(v: number): number
		local inv = math.floor(1 / opts.step + 0.5)
		return math.clamp(math.floor(v * inv + 0.5) / inv, opts.min, opts.max)
	end
	local function render()
		local a = (value - opts.min) / (opts.max - opts.min)
		fill.Size = UDim2.fromScale(a, 1)
		knob.Position = UDim2.fromScale(a, 0.5)
		valueLabel.Text = opts.format(value)
	end
	local function setFromX(x: number)
		local a = math.clamp((x - track.AbsolutePosition.X) / math.max(1, track.AbsoluteSize.X), 0, 1)
		local v = quant(opts.min + a * (opts.max - opts.min))
		if v ~= value then
			value = v
			render()
			opts.onChange(value)
		end
	end
	local dragging = false
	hit.InputBegan:Connect(function(input)
		local t = input.UserInputType
		if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
			dragging = true
			Kit.tween(knob, Theme.Tween.Fast, { Size = UDim2.fromOffset(20, 20) })
			setFromX(input.Position.X)
		end
	end)
	UserInputService.InputChanged:Connect(function(input)
		if dragging and (input.UserInputType == Enum.UserInputType.MouseMovement or input.UserInputType == Enum.UserInputType.Touch) then
			setFromX(input.Position.X)
		end
	end)
	UserInputService.InputEnded:Connect(function(input)
		if dragging and (input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch) then
			dragging = false
			Kit.tween(knob, Theme.Tween.Fast, { Size = UDim2.fromOffset(16, 16) })
			if opts.onRelease then
				opts.onRelease(value)
			end
		end
	end)
	-- teclado/controle: esquerda/direita mudam um passo quando o controle está selecionado
	hit.InputBegan:Connect(function(input)
		if input.KeyCode == Enum.KeyCode.Left or input.KeyCode == Enum.KeyCode.DPadLeft or input.KeyCode == Enum.KeyCode.Right or input.KeyCode == Enum.KeyCode.DPadRight then
			local dir = if input.KeyCode == Enum.KeyCode.Left or input.KeyCode == Enum.KeyCode.DPadLeft then -1 else 1
			local step = math.max(opts.step, (opts.max - opts.min) / 50)
			value = quant(value + dir * step)
			render()
			opts.onChange(value)
			if opts.onRelease then
				opts.onRelease(value)
			end
		end
	end)
	render()
	return {
		frame = frame,
		set = function(v: number)
			value = quant(v)
			render()
		end,
		get = function()
			return value
		end,
	}
end

-- ------------------------------------------------------------------------------------------ campo de texto
export type Input = { frame: Frame, box: TextBox, get: () -> string, set: (string) -> (), setError: (string?) -> () }

-- O Roblox não tem campo de senha nativo: o texto real fica no TextBox (invisível) e o campo mostra pontos.
-- O botão de olho revela o texto enquanto o jogador quiser.
function Kit.input(opts: {
	label: string,
	placeholder: string?,
	password: boolean?,
	maxLength: number?,
	upper: boolean?,
	mono: boolean?,
	layoutOrder: number?,
	onChanged: ((string) -> ())?,
}): Input
	local frame = Kit.frame({ Size = UDim2.new(1, 0, 0, 92), LayoutOrder = opts.layoutOrder or 0 })
	Kit.text(opts.label, "label", { Size = UDim2.new(1, 0, 0, 22), TextColor3 = C.TextDim, TextSize = 15, Parent = frame })
	local field = Kit.frame({ BackgroundColor3 = C.Bg, BackgroundTransparency = 0.1, Size = UDim2.new(1, 0, 0, 46), Position = UDim2.fromOffset(0, 26), Parent = frame })
	local st = Kit.stroke(field, C.Line, 1)
	Kit.corner(field, 2)
	local reveal = false
	local box: TextBox = Kit.new("TextBox", {
		BackgroundTransparency = 1,
		Size = UDim2.new(1, if opts.password then -52 else -24, 1, 0),
		Position = UDim2.fromOffset(12, 0),
		Text = "",
		PlaceholderText = opts.placeholder or "",
		PlaceholderColor3 = C.TextMute,
		TextColor3 = C.Text,
		FontFace = if opts.mono then Theme.Font.Mono else Theme.Font.BodyBold,
		TextSize = 19,
		TextXAlignment = Enum.TextXAlignment.Left,
		ClearTextOnFocus = false,
		ClipsDescendants = true,
		Parent = field,
	})
	local mask: TextLabel? = nil
	if opts.password then
		mask = Kit.text("", "mono", {
			Size = box.Size,
			Position = box.Position,
			TextSize = 18,
			TextColor3 = C.Text,
			TextWrapped = false,
			AutomaticSize = Enum.AutomaticSize.None,
			Parent = field,
		})
		box.TextTransparency = 1
		local eye = Kit.new("TextButton", {
			Text = "",
			AutoButtonColor = false,
			BackgroundTransparency = 1,
			Size = UDim2.fromOffset(40, 40),
			AnchorPoint = Vector2.new(1, 0.5),
			Position = UDim2.new(1, -4, 0.5, 0),
			Parent = field,
		})
		local eyeIcon = Icons.make("eye", 20, C.TextDim)
		eyeIcon.AnchorPoint = Vector2.new(0.5, 0.5)
		eyeIcon.Position = UDim2.fromScale(0.5, 0.5)
		eyeIcon.Parent = eye
		eye.Activated:Connect(function()
			reveal = not reveal
			box.TextTransparency = if reveal then 0 else 1
			;(mask :: TextLabel).Visible = not reveal
			Icons.setColor(eyeIcon, if reveal then C.Accent else C.TextDim)
		end)
	end
	local errLabel = Kit.text("", "small", { Size = UDim2.new(1, 0, 0, 18), Position = UDim2.fromOffset(0, 74), TextColor3 = C.Danger, AutomaticSize = Enum.AutomaticSize.None, Parent = frame })
	box:GetPropertyChangedSignal("Text"):Connect(function()
		local t = box.Text
		local maxLen = opts.maxLength or 64
		if opts.upper then
			t = Format.upper(t)
		end
		if utf8.len(t) and (utf8.len(t) :: number) > maxLen then
			t = string.sub(t, 1, (utf8.offset(t, maxLen + 1) or (#t + 1)) - 1)
		end
		if t ~= box.Text then
			box.Text = t
			return
		end
		if mask then
			mask.Text = string.rep("•", utf8.len(t) or #t)
		end
		errLabel.Text = ""
		st.Color = C.Line
		if opts.onChanged then
			opts.onChanged(t)
		end
	end)
	box.Focused:Connect(function()
		st.Color = C.Accent
	end)
	box.FocusLost:Connect(function()
		if errLabel.Text == "" then
			st.Color = C.Line
		end
	end)
	return {
		frame = frame,
		box = box,
		get = function()
			return box.Text
		end,
		set = function(t: string)
			box.Text = t
		end,
		setError = function(msg: string?)
			errLabel.Text = msg or ""
			st.Color = if msg then C.Danger else C.Line
		end,
	}
end

-- ------------------------------------------------------------------------------------------ seletor segmentado
export type Segmented = { frame: Frame, set: (string) -> (), get: () -> string }

function Kit.segmented(opts: { options: { { id: string, label: string } }, value: string, onChange: (string) -> (), height: number?, layoutOrder: number? }): Segmented
	local value = opts.value
	local frame = Kit.frame({ Size = UDim2.new(1, 0, 0, opts.height or 46), LayoutOrder = opts.layoutOrder or 0 })
	Kit.list(frame, 6, true)
	local buttons: { [string]: Button } = {}
	local n = #opts.options
	for i, o in opts.options do
		buttons[o.id] = Kit.button({
			text = o.label,
			style = "tile",
			size = UDim2.new(1 / n, -6 * (n - 1) / n, 1, 0),
			selected = o.id == value,
			layoutOrder = i,
			parent = frame,
			onClick = function()
				if value ~= o.id then
					value = o.id
					for id, b in buttons do
						b.setSelected(id == value)
					end
					opts.onChange(value)
				end
			end,
		})
	end
	return {
		frame = frame,
		set = function(v: string)
			value = v
			for id, b in buttons do
				b.setSelected(id == v)
			end
		end,
		get = function()
			return value
		end,
	}
end

-- Abas sublinhadas (topo das telas com várias seções).
function Kit.tabs(opts: { options: { { id: string, label: string } }, value: string, onChange: (string) -> (), layoutOrder: number? })
	local value = opts.value
	local frame = Kit.frame({ Size = UDim2.new(1, 0, 0, 44), LayoutOrder = opts.layoutOrder or 0 })
	Kit.list(frame, 28, true)
	local items: { [string]: { label: TextLabel, bar: Frame } } = {}
	local function paint()
		for id, it in items do
			local on = id == value
			Kit.tween(it.label, Theme.Tween.Fast, { TextColor3 = if on then C.Accent else C.TextDim })
			Kit.tween(it.bar, Theme.Tween.Fast, { BackgroundTransparency = if on then 0 else 1 })
		end
	end
	for i, o in opts.options do
		local b: TextButton = Kit.new("TextButton", {
			Name = "Tab_" .. o.id,
			Text = "",
			AutoButtonColor = false,
			BackgroundTransparency = 1,
			Size = UDim2.new(0, 0, 1, 0),
			AutomaticSize = Enum.AutomaticSize.X,
			LayoutOrder = i,
			Parent = frame,
		})
		local label = Kit.text(o.label, "display", { Size = UDim2.new(0, 0, 1, -4), AutomaticSize = Enum.AutomaticSize.X, TextSize = 22, TextWrapped = false, Parent = b })
		local bar = Kit.frame({ BackgroundColor3 = C.Accent, BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 3), Position = UDim2.new(0, 0, 1, -3), Parent = b })
		items[o.id] = { label = label, bar = bar }
		b.MouseEnter:Connect(function()
			Audio.ui("hover")
		end)
		b.Activated:Connect(function()
			if value ~= o.id then
				Audio.ui("click")
				value = o.id
				paint()
				opts.onChange(value)
			end
		end)
	end
	paint()
	return {
		frame = frame,
		set = function(v: string)
			value = v
			paint()
		end,
	}
end

-- ------------------------------------------------------------------------------------------ rolagem
function Kit.scroll(props: { [string]: any }?, gap: number?, horizontal: boolean?): ScrollingFrame
	local p = props or {}
	p.BackgroundTransparency = 1
	p.BorderSizePixel = 0
	p.ScrollBarThickness = 4
	p.ScrollBarImageColor3 = C.AccentDim
	p.CanvasSize = UDim2.new()
	p.AutomaticCanvasSize = if horizontal then Enum.AutomaticSize.X else Enum.AutomaticSize.Y
	p.ScrollingDirection = if horizontal then Enum.ScrollingDirection.X else Enum.ScrollingDirection.Y
	p.ElasticBehavior = Enum.ElasticBehavior.WhenScrollable
	local s: ScrollingFrame = Kit.new("ScrollingFrame", p)
	if gap then
		Kit.list(s, gap, horizontal)
	end
	return s
end

function Kit.clear(container: Instance)
	for _, c in container:GetChildren() do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
end

-- ------------------------------------------------------------------------------------------ camadas: modal e toast
local overlayHost: Frame? = nil
function Kit.setOverlayHost(host: Frame)
	overlayHost = host
end

function Kit.overlay(): Frame
	return overlayHost :: Frame
end

-- Confirmação modal. `onResult(true)` ao confirmar. Retorna a função que fecha o modal.
function Kit.confirm(opts: { title: string, body: string, confirm: string, cancel: string?, danger: boolean?, onResult: (boolean) -> () }): () -> ()
	assert(overlayHost, "overlay host")
	local shade: TextButton = Kit.new("TextButton", {
		Text = "",
		AutoButtonColor = false,
		BackgroundColor3 = C.Overlay,
		BackgroundTransparency = 1,
		Size = UDim2.fromScale(1, 1),
		ZIndex = 50,
		Parent = overlayHost,
	})
	local box = Kit.panel({ Size = UDim2.fromOffset(520, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.52), BackgroundTransparency = 0, ZIndex = 51, Parent = shade })
	Kit.pad(box, 26)
	Kit.list(box, 14)
	Kit.text(opts.title, "display", { TextSize = 26, LayoutOrder = 1, ZIndex = 52, Parent = box })
	Kit.text(opts.body, "body", { TextColor3 = C.TextDim, LayoutOrder = 2, ZIndex = 52, Parent = box })
	local row = Kit.frame({ Size = UDim2.new(1, 0, 0, 48), LayoutOrder = 3, ZIndex = 52, Parent = box })
	Kit.list(row, 10, true, Enum.HorizontalAlignment.Right)
	local closed = false
	local function close(result: boolean)
		if closed then
			return
		end
		closed = true
		Kit.tween(shade, Theme.Tween.Fast, { BackgroundTransparency = 1 })
		shade:Destroy()
		opts.onResult(result)
	end
	local cancel = Kit.button({ text = opts.cancel or "CANCELAR", style = "ghost", size = UDim2.fromOffset(160, 46), layoutOrder = 1, sound = "back", parent = row, onClick = function()
		close(false)
	end })
	local ok = Kit.button({ text = opts.confirm, style = if opts.danger then "danger" else "primary", size = UDim2.fromOffset(200, 46), layoutOrder = 2, sound = "confirm", parent = row, onClick = function()
		close(true)
	end })
	for _, g in { cancel.frame, ok.frame } do
		g.ZIndex = 53
		for _, d in g:GetDescendants() do
			if d:IsA("GuiObject") then
				d.ZIndex = 54
			end
		end
	end
	Kit.tween(shade, Theme.Tween.Med, { BackgroundTransparency = 0.35 })
	return function()
		close(false)
	end
end

-- Aviso curto no rodapé. kind = info | ok | error
function Kit.toast(text: string, kind: string?)
	if not overlayHost then
		return
	end
	local color = if kind == "error" then C.Danger elseif kind == "ok" then C.Ok else C.Accent
	if kind == "error" then
		Audio.ui("error")
	end
	local t = Kit.panel({
		Size = UDim2.fromOffset(0, 48),
		AutomaticSize = Enum.AutomaticSize.X,
		AnchorPoint = Vector2.new(0.5, 1),
		Position = UDim2.new(0.5, 0, 1, 40),
		BackgroundTransparency = 0,
		ZIndex = 80,
		Parent = overlayHost,
	})
	Kit.pad(t, 0, 20)
	Kit.frame({ BackgroundColor3 = color, BackgroundTransparency = 0, Size = UDim2.new(0, 4, 1, 0), ZIndex = 81, Parent = t })
	Kit.text(text, "label", { Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextWrapped = false, Position = UDim2.fromOffset(14, 0), TextSize = 17, ZIndex = 81, Parent = t })
	Kit.tween(t, Theme.Tween.Med, { Position = UDim2.new(0.5, 0, 1, -28) })
	task.delay(3.2, function()
		Kit.tween(t, Theme.Tween.Med, { Position = UDim2.new(0.5, 0, 1, 60) })
		task.wait(0.3)
		t:Destroy()
	end)
end

return Kit
