--!strict
-- JOGAR: salas públicas, criar sala e entrar em sala privada (SENHA em cima, CÓDIGO embaixo).
-- Toda validação feita aqui é só para responder rápido; o servidor revalida tudo (RoomService).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Format = require(Shared.Util.Format)
local Maps = require(Shared.Generated.Maps)
local RoomRules = require(Shared.Rules.RoomRules)
local Net = require(Shared.Net)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)
local Icons = require(UI.Icons)
local MapPreview = require(UI.Widgets.MapPreview)

local C = Theme.Color
local AUTO_REFRESH = 10 -- segundos (o servidor ainda guarda a lista em cache por 4 s)

return function(ctx: any)
	local Remote = ctx.Remote
	local State = ctx.State
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })
	local body = Kit.frame({ Size = UDim2.new(1, 0, 1, 0), Parent = frame })
	Kit.pad(body, 8, 40)

	local pages: { [string]: Frame } = {}
	local tabValue = "public"
	local visible = false
	local refreshPublic: (boolean?) -> () = function() end
	local prefillCode: (string) -> () = function() end

	local tabs = Kit.tabs({
		options = { { id = "public", label = "SALAS PÚBLICAS" }, { id = "create", label = "CRIAR SALA" }, { id = "private", label = "ENTRAR EM SALA PRIVADA" } },
		value = tabValue,
		onChange = function(v)
			tabValue = v
			for id, p in pages do
				p.Visible = id == v
			end
			if v == "public" then
				refreshPublic(false)
			end
		end,
	})
	tabs.frame.Parent = body

	local function page(id: string): Frame
		local p = Kit.frame({ Size = UDim2.new(1, 0, 1, -60), Position = UDim2.fromOffset(0, 60), Visible = id == tabValue, Parent = body })
		pages[id] = p
		return p
	end

	local joining = false
	local function enterLobby(res: any)
		if res.room then
			State.room = res.room
			State.RoomChanged:Fire(res.room, nil)
		end
		ctx.Router.replace("Lobby")
	end

	-- ------------------------------------------------------------------------------- senha de sala pública
	local function askPassword(room: any)
		local overlay = Kit.overlay()
		local shade: TextButton = Kit.new("TextButton", { Text = "", AutoButtonColor = false, BackgroundColor3 = C.Overlay, BackgroundTransparency = 0.35, Size = UDim2.fromScale(1, 1), ZIndex = 50, Parent = overlay })
		local box = Kit.panel({ Size = UDim2.fromOffset(460, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 0, ZIndex = 51, Parent = shade })
		Kit.pad(box, 24)
		Kit.list(box, 10)
		Kit.text("SALA COM SENHA", "display", { TextSize = 24, LayoutOrder = 1, Parent = box })
		Kit.text(room.name .. " · " .. ((Maps.Maps :: any)[room.map] or { name = room.map }).name, "small", { LayoutOrder = 2, Parent = box })
		local pw = Kit.input({ label = "SENHA", password = true, maxLength = RoomRules.PASSWORD_MAX, layoutOrder = 3 })
		pw.frame.Parent = box
		local row = Kit.frame({ Size = UDim2.new(1, 0, 0, 46), LayoutOrder = 4, Parent = box })
		Kit.list(row, 10, true, Enum.HorizontalAlignment.Right)
		local function close()
			shade:Destroy()
		end
		Kit.button({ text = "CANCELAR", style = "ghost", size = UDim2.fromOffset(140, 44), sound = "back", layoutOrder = 1, parent = row, onClick = close })
		local go
		go = Kit.button({ text = "ENTRAR", style = "primary", size = UDim2.fromOffset(160, 44), layoutOrder = 2, parent = row, onClick = function()
			if joining then
				return
			end
			if pw.get() == "" then
				pw.setError("Digite a senha da sala.")
				return
			end
			joining = true
			go.setDisabled(true)
			local res = Remote.call("JoinRoom", { code = room.code, password = pw.get() })
			joining = false
			go.setDisabled(false)
			if res.ok then
				close()
				enterLobby(res)
			elseif res.err == "wrong_password" or res.err == "too_many_attempts" then
				pw.setError(Remote.errorText(res))
			else
				close()
				Kit.toast(Remote.errorText(res), "error")
				refreshPublic(true)
			end
		end })
		for _, d in shade:GetDescendants() do
			if d:IsA("GuiObject") then
				d.ZIndex = 52
			end
		end
		pw.box:CaptureFocus()
	end

	-- ------------------------------------------------------------------------------- salas públicas
	do
		local p = page("public")
		local bar = Kit.frame({ Size = UDim2.new(1, 0, 0, 46), Parent = p })
		local updated = Kit.text("", "small", { Size = UDim2.new(1, -200, 1, 0), AutomaticSize = Enum.AutomaticSize.None, Parent = bar })
		local refreshBtn = Kit.button({ text = "ATUALIZAR", icon = "refresh", style = "ghost", size = UDim2.fromOffset(180, 44), parent = bar, onClick = function()
			refreshPublic(true)
		end })
		refreshBtn.frame.AnchorPoint = Vector2.new(1, 0)
		refreshBtn.frame.Position = UDim2.fromScale(1, 0)

		local cols = { { "SALA", 0.27 }, { "MAPA", 0.14 }, { "CRIADOR", 0.17 }, { "JOGADORES", 0.11 }, { "STATUS", 0.13 }, { "", 0.18 } }
		local head = Kit.frame({ Size = UDim2.new(1, 0, 0, 30), Position = UDim2.fromOffset(0, 56), Parent = p })
		local x = 0
		for _, c in cols do
			Kit.text(c[1], "small", { TextSize = 13, Size = UDim2.new(c[2] :: number, 0, 1, 0), Position = UDim2.fromScale(x, 0), AutomaticSize = Enum.AutomaticSize.None, Parent = head })
			x += c[2] :: number
		end
		local list = Kit.scroll({ Size = UDim2.new(1, 0, 1, -96), Position = UDim2.fromOffset(0, 92) }, 6)
		list.Parent = p
		local empty = Kit.text("", "body", { TextColor3 = C.TextDim, Size = UDim2.new(1, 0, 0, 60), Position = UDim2.fromOffset(0, 110), Visible = false, TextXAlignment = Enum.TextXAlignment.Center, Parent = p })

		local lastFetch = 0
		local loading = false
		local function row(r: any, i: number)
			local line = Kit.panel({ Size = UDim2.new(1, -8, 0, 58), LayoutOrder = i, Parent = list })
			local xx = 0
			local function cell(text: string, w: number, color: Color3?, kind: string?)
				local t = Kit.text(text, kind or "label", {
					Size = UDim2.new(w, -12, 1, 0),
					Position = UDim2.new(xx, 12, 0, 0),
					AutomaticSize = Enum.AutomaticSize.None,
					TextWrapped = false,
					TextTruncate = Enum.TextTruncate.AtEnd,
					TextColor3 = color or C.Text,
					TextSize = 17,
					Parent = line,
				})
				xx += w
				return t
			end
			local nameCell = cell(r.name, 0.27)
			if r.hasPassword then
				nameCell.Size = UDim2.new(0.27, -40, 1, 0)
				local lock = Icons.make("lock", 16, C.Accent)
				lock.AnchorPoint = Vector2.new(1, 0.5)
				lock.Position = UDim2.new(0.27, -12, 0.5, 0)
				lock.Parent = line
			end
			cell(((Maps.Maps :: any)[r.map] or { name = r.map }).name, 0.14, C.TextDim)
			cell(r.hostName or "—", 0.17, C.TextDim)
			cell(string.format("%d/%d", r.count, r.max), 0.11, if r.count >= r.max then C.Danger else C.Text)
			local st = RoomRules.StatusLabel[r.status] or Format.upper(tostring(r.status))
			cell(st, 0.13, if r.joinable then C.Ok else C.Warn)
			local reason = if r.joinable then nil elseif r.status == "full" then "full" elseif r.status == "closed" then "closed" else "started"
			local btn = Kit.button({ text = "ENTRAR", style = if r.joinable then "primary" else "ghost", size = UDim2.new(0.18, -16, 0, 42), disabled = not r.joinable, parent = line, onClick = function()
				if r.hasPassword then
					askPassword(r)
					return
				end
				if joining then
					return
				end
				joining = true
				local res = Remote.call("JoinRoom", { code = r.code })
				joining = false
				if res.ok then
					enterLobby(res)
				else
					Kit.toast(Remote.errorText(res), "error")
					refreshPublic(true)
				end
			end })
			btn.frame.AnchorPoint = Vector2.new(1, 0.5)
			btn.frame.Position = UDim2.new(1, -8, 0.5, 0)
			if reason then
				btn.frame.Activated:Connect(function()
					Kit.toast(Net.Errors[reason], "error")
				end)
			end
		end

		refreshPublic = function(force: boolean?)
			if loading then
				return
			end
			if not force and os.clock() - lastFetch < 3 then
				return
			end
			loading = true
			refreshBtn.setDisabled(true)
			local res = Remote.call("ListRooms")
			loading = false
			refreshBtn.setDisabled(false)
			lastFetch = os.clock()
			Kit.clear(list)
			if not res.ok then
				empty.Visible = true
				empty.Text = Remote.errorText(res)
				return
			end
			for i, r in res.rooms do
				row(r, i)
			end
			empty.Visible = #res.rooms == 0
			empty.Text = "Nenhuma sala pública aberta agora. Crie uma na aba CRIAR SALA."
			updated.Text = string.format("%d sala(s) pública(s) · atualiza sozinha a cada %d s · salas privadas não aparecem aqui", #res.rooms, AUTO_REFRESH)
		end

		task.spawn(function()
			while true do
				task.wait(AUTO_REFRESH)
				if visible and tabValue == "public" and not loading then
					refreshPublic(false)
				end
			end
		end)
	end

	-- ------------------------------------------------------------------------------- criar sala
	do
		local p = page("create")
		local scroll = Kit.scroll({ Size = UDim2.fromScale(1, 1) }, 14)
		scroll.Parent = p
		local form = Kit.frame({ Size = UDim2.new(0, 760, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Parent = scroll })
		Kit.list(form, 14)
		local nameIn = Kit.input({ label = "NOME DA SALA", placeholder = "Ex.: Esquadrão da madrugada", maxLength = RoomRules.NAME_MAX, layoutOrder = 1 })
		nameIn.frame.Parent = form
		nameIn.set("Sala de " .. Players.LocalPlayer.DisplayName)

		Kit.text("MAPA", "label", { TextColor3 = C.TextDim, TextSize = 15, LayoutOrder = 2, Parent = form })
		local mapRow = Kit.frame({ Size = UDim2.new(1, 0, 0, 250), LayoutOrder = 3, Parent = form })
		Kit.list(mapRow, 14, true)
		local selectedMap = Maps.Default
		local mapCards: { [string]: { stroke: UIStroke, check: Frame } } = {}
		local function paintMaps()
			for id, mc in mapCards do
				local on = id == selectedMap
				mc.stroke.Color = if on then C.Accent else C.Line
				mc.stroke.Thickness = if on then 2 else 1
				mc.check.Visible = on
			end
		end
		for i, mapId in Maps.Order do
			local m = (Maps.Maps :: any)[mapId]
			local card: TextButton = Kit.new("TextButton", { Text = "", AutoButtonColor = false, BackgroundColor3 = C.Panel, BackgroundTransparency = 0.05, Size = UDim2.new(0.5, -7, 1, 0), LayoutOrder = i, Parent = mapRow })
			local stroke = Kit.stroke(card, C.Line, 1)
			local preview = MapPreview.build(mapId, UDim2.fromOffset(170, 170))
			preview.Position = UDim2.fromOffset(12, 12)
			preview.Parent = card
			Kit.text(Format.upper(m.name), "display", { TextSize = 26, Position = UDim2.fromOffset(196, 12), Size = UDim2.new(1, -208, 0, 32), AutomaticSize = Enum.AutomaticSize.None, Parent = card })
			Kit.text(m.desc, "small", { Position = UDim2.fromOffset(196, 50), Size = UDim2.new(1, -208, 0, 140), AutomaticSize = Enum.AutomaticSize.None, TextYAlignment = Enum.TextYAlignment.Top, Parent = card })
			Kit.text(string.format("%d × %d células", m.cells[1], m.cells[2]), "small", { TextColor3 = C.TextMute, Position = UDim2.fromOffset(12, 196), Size = UDim2.new(1, -24, 0, 18), AutomaticSize = Enum.AutomaticSize.None, Parent = card })
			local check = Icons.make("check", 22, C.Accent)
			check.AnchorPoint = Vector2.new(1, 1)
			check.Position = UDim2.new(1, -12, 1, -12)
			check.Parent = card
			mapCards[mapId] = { stroke = stroke, check = check }
			card.Activated:Connect(function()
				ctx.Audio.ui("click")
				selectedMap = mapId
				paintMaps()
			end)
			card.MouseEnter:Connect(function()
				ctx.Audio.ui("hover")
			end)
		end
		paintMaps()

		Kit.text("VISIBILIDADE", "label", { TextColor3 = C.TextDim, TextSize = 15, LayoutOrder = 4, Parent = form })
		local visibility = "public"
		local pwIn = Kit.input({ label = "SENHA (OPCIONAL)", password = true, maxLength = RoomRules.PASSWORD_MAX, layoutOrder = 6 })
		local hint = Kit.text("", "small", { LayoutOrder = 7, Parent = form })
		local function paintVis()
			pwIn.frame:FindFirstChildWhichIsA("TextLabel").Text = if visibility == "private" then "SENHA (OBRIGATÓRIA)" else "SENHA (OPCIONAL)"
			hint.Text = if visibility == "private"
				then "Sala privada: não aparece na lista. Os jogadores entram com o código e a senha."
				else "Sala pública: aparece na lista de salas. Com senha, só entra quem souber a senha."
		end
		local seg = Kit.segmented({ options = { { id = "public", label = "PÚBLICA" }, { id = "private", label = "PRIVADA" } }, value = visibility, layoutOrder = 5, onChange = function(v)
			visibility = v
			pwIn.setError(nil)
			paintVis()
		end })
		seg.frame.Size = UDim2.new(0, 420, 0, 46)
		seg.frame.Parent = form
		pwIn.frame.Parent = form
		paintVis()
		local formError = Kit.text("", "small", { TextColor3 = C.Danger, LayoutOrder = 8, Parent = form })
		local creating = false
		local createBtn
		createBtn = Kit.button({ text = "CRIAR SALA", style = "primary", size = UDim2.fromOffset(260, 52), layoutOrder = 9, parent = form, sound = "confirm", onClick = function()
			if creating then
				return
			end
			formError.Text = ""
			local okN, errN = RoomRules.validateName(nameIn.get())
			if not okN then
				nameIn.setError(errN)
				return
			end
			local okP, errP = RoomRules.validatePassword(pwIn.get(), visibility)
			if not okP then
				pwIn.setError(errP)
				return
			end
			creating = true
			createBtn.setDisabled(true)
			createBtn.setText("CRIANDO…")
			local res = Remote.call("CreateRoom", {
				name = nameIn.get(),
				map = selectedMap,
				visibility = visibility,
				password = if pwIn.get() ~= "" then pwIn.get() else nil,
			})
			creating = false
			createBtn.setDisabled(false)
			createBtn.setText("CRIAR SALA")
			if res.ok then
				pwIn.set("")
				enterLobby(res)
			elseif res.err == "name_filtered" then
				nameIn.setError(Remote.errorText(res))
			else
				formError.Text = Remote.errorText(res)
			end
		end })
	end

	-- ------------------------------------------------------------------------------- entrar em sala privada
	do
		local p = page("private")
		local form = Kit.frame({ Size = UDim2.new(0, 460, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Parent = p })
		Kit.list(form, 12)
		Kit.text("Peça ao criador da sala a senha e o código.", "body", { TextColor3 = C.TextDim, LayoutOrder = 1, Parent = form })
		local pwIn = Kit.input({ label = "SENHA", password = true, maxLength = RoomRules.PASSWORD_MAX, layoutOrder = 2 })
		pwIn.frame.Parent = form
		local codeIn = Kit.input({ label = "CÓDIGO", placeholder = "Ex.: K7M2QX9A", maxLength = RoomRules.CODE_LENGTH + 2, upper = true, mono = true, layoutOrder = 3 })
		codeIn.frame.Parent = form
		prefillCode = function(code: string)
			codeIn.set(code)
		end
		local general = Kit.text("", "small", { TextColor3 = C.Danger, LayoutOrder = 4, Parent = form })
		local joinBtn
		joinBtn = Kit.button({ text = "ENTRAR NA SALA", style = "primary", size = UDim2.new(1, 0, 0, 52), layoutOrder = 5, parent = form, sound = "confirm", onClick = function()
			if joining then
				return
			end
			general.Text = ""
			local code = RoomRules.normalizeCode(codeIn.get())
			if not code then
				codeIn.setError(string.format("O código tem %d letras e números.", RoomRules.CODE_LENGTH))
				return
			end
			if pwIn.get() == "" then
				pwIn.setError("Digite a senha da sala.")
				return
			end
			joining = true
			joinBtn.setDisabled(true)
			local res = Remote.call("JoinRoom", { code = code, password = pwIn.get() })
			joining = false
			joinBtn.setDisabled(false)
			if res.ok then
				pwIn.set("")
				codeIn.set("")
				enterLobby(res)
			elseif res.err == "wrong_password" or res.err == "too_many_attempts" then
				pwIn.setError(Remote.errorText(res))
			elseif res.err == "not_found" then
				codeIn.setError(Remote.errorText(res))
			else
				general.Text = Remote.errorText(res)
			end
		end })
	end

	return {
		frame = frame,
		title = "JOGAR",
		onShow = function()
			visible = true
			-- já está numa sala (ex.: voltou do menu): leva direto ao lobby
			if State.room then
				task.defer(function()
					ctx.Router.replace("Lobby")
				end)
				return
			end
			-- veio por convite de amigo: abre a aba da sala privada com o código preenchido
			if State.invite then
				local code = State.invite
				State.invite = nil
				tabs.set("private")
				tabValue = "private"
				for id, p in pages do
					p.Visible = id == "private"
				end
				prefillCode(code)
				Kit.toast("Convite recebido: digite a senha da sala (se houver) para entrar.", "info")
				return
			end
			if tabValue == "public" then
				task.spawn(refreshPublic, true)
			end
		end,
		onHide = function()
			visible = false
		end,
	}
end
