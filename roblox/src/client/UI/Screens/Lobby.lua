--!strict
-- Lobby da sala (até 4 jogadores). Tudo o que aparece vem do servidor (LobbyUpdated); os botões só pedem.
-- O criador vê INICIAR PARTIDA (habilitado quando todos estão PRONTOS) e EXPULSAR nos outros jogadores.
-- COPIAR: o Roblox não dá acesso à área de transferência, então o código fica num campo selecionado para
-- Ctrl+C / copiar do celular. CONVIDAR: convite de amigos do Roblox levando o código da sala (LaunchData).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SocialService = game:GetService("SocialService")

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

return function(ctx: any)
	local Remote = ctx.Remote
	local State = ctx.State
	local me = Players.LocalPlayer
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })
	local body = Kit.frame({ Size = UDim2.fromScale(1, 1), Parent = frame })
	Kit.pad(body, 8, 40)

	-- ------------------------------------------------------------------ informações da sala (esquerda)
	local info = Kit.panel({ Size = UDim2.new(0, 380, 1, -16), Parent = body })
	Kit.pad(info, 20)
	Kit.list(info, 12)
	local roomName = Kit.text("", "display", { TextSize = 28, LayoutOrder = 1, Parent = info })
	local meta = Kit.text("", "small", { LayoutOrder = 2, Parent = info })
	local previewHolder = Kit.frame({ Size = UDim2.new(1, 0, 0, 200), LayoutOrder = 3, Parent = info })
	local mapName = Kit.text("", "label", { TextColor3 = C.Accent, LayoutOrder = 4, Parent = info })
	Kit.text("CÓDIGO DA SALA", "small", { LayoutOrder = 5, Parent = info })
	local codeRow = Kit.frame({ Size = UDim2.new(1, 0, 0, 52), LayoutOrder = 6, Parent = info })
	local codeBox: TextBox = Kit.new("TextBox", {
		BackgroundColor3 = C.Bg,
		BackgroundTransparency = 0.1,
		Size = UDim2.new(1, -60, 1, 0),
		Text = "",
		TextEditable = false,
		ClearTextOnFocus = false,
		FontFace = Theme.Font.Mono,
		TextSize = 28,
		TextColor3 = C.Accent,
		Parent = codeRow,
	})
	Kit.stroke(codeBox, C.AccentDim, 1)
	local copyHint = Kit.text("", "small", { LayoutOrder = 7, Parent = info })
	local function selectCode()
		codeBox:CaptureFocus()
		codeBox.SelectionStart = 1
		codeBox.CursorPosition = #codeBox.Text + 1
		copyHint.Text = "Código selecionado: Ctrl+C (ou Copiar no celular) para copiar."
	end
	local copyBtn: TextButton = Kit.new("TextButton", { Text = "", AutoButtonColor = false, BackgroundColor3 = C.PanelHi, Size = UDim2.fromOffset(52, 52), AnchorPoint = Vector2.new(1, 0), Position = UDim2.fromScale(1, 0), Parent = codeRow })
	Kit.stroke(copyBtn, C.Line, 1)
	local copyIcon = Icons.make("copy", 24, C.Text)
	copyIcon.AnchorPoint = Vector2.new(0.5, 0.5)
	copyIcon.Position = UDim2.fromScale(0.5, 0.5)
	copyIcon.Parent = copyBtn
	copyBtn.Activated:Connect(function()
		ctx.Audio.ui("click")
		selectCode()
	end)
	local inviteBtn = Kit.button({ text = "CONVIDAR AMIGOS", icon = "users", style = "ghost", size = UDim2.new(1, 0, 0, 44), layoutOrder = 8, parent = info, onClick = function()
		local room = State.room
		if not room then
			return
		end
		local ok, can = pcall(function()
			return SocialService:CanSendGameInviteAsync(me)
		end)
		if not ok or not can then
			Kit.toast("Convites indisponíveis nesta conta/dispositivo. Compartilhe o código.", "error")
			return
		end
		local opts = Instance.new("ExperienceInviteOptions")
		opts.PromptMessage = "Entre na minha sala do Apocalypse Protocol (código " .. room.code .. ")"
		opts.LaunchData = room.code -- só o código; a senha nunca vai no convite
		pcall(function()
			SocialService:PromptGameInvite(me, opts)
		end)
	end })
	local hostLine = Kit.text("", "small", { LayoutOrder = 9, Parent = info })

	-- ------------------------------------------------------------------ jogadores (direita)
	local right = Kit.frame({ Size = UDim2.new(1, -404, 1, -16), Position = UDim2.fromOffset(404, 0), Parent = body })
	local slotsTitle = Kit.text("JOGADORES", "display", { TextSize = 22, Size = UDim2.new(1, 0, 0, 30), AutomaticSize = Enum.AutomaticSize.None, Parent = right })
	local slots = Kit.frame({ Size = UDim2.new(1, 0, 1, -130), Position = UDim2.fromOffset(0, 40), Parent = right })
	local grid = Kit.new("UIGridLayout", { CellSize = UDim2.new(0.5, -8, 0.5, -8), CellPadding = UDim2.fromOffset(16, 16), SortOrder = Enum.SortOrder.LayoutOrder, Parent = slots })
	local _ = grid
	local actions = Kit.frame({ Size = UDim2.new(1, 0, 0, 60), Position = UDim2.new(0, 0, 1, -64), Parent = right })
	Kit.list(actions, 12, true, Enum.HorizontalAlignment.Right)
	local statusLine = Kit.text("", "label", { TextColor3 = C.TextDim, Size = UDim2.new(1, -620, 1, 0), AutomaticSize = Enum.AutomaticSize.None, LayoutOrder = 0, Parent = actions })

	local busy = false
	local function act(name: string, payload: any?, okText: string?)
		if busy then
			return nil
		end
		busy = true
		local res = Remote.call(name, payload)
		busy = false
		if not res.ok then
			Kit.toast(Remote.errorText(res), "error")
		elseif okText then
			Kit.toast(okText, "ok")
		end
		if res.ok and res.room then
			State.room = res.room
			State.RoomChanged:Fire(res.room, nil)
		end
		return res
	end

	local leaveBtn = Kit.button({ text = "SAIR DA SALA", style = "ghost", size = UDim2.fromOffset(180, 54), layoutOrder = 1, sound = "back", parent = actions, onClick = function()
		ctx.Router.back()
	end })
	local _l = leaveBtn
	local readyBtn = Kit.button({ text = "PRONTO", icon = "check", style = "ghost", size = UDim2.fromOffset(190, 54), layoutOrder = 2, parent = actions, onClick = function()
		local room = State.room
		if not room then
			return
		end
		local mine = nil
		for _, m in room.members do
			if m.userId == me.UserId then
				mine = m
			end
		end
		act("SetReady", { ready = not (mine and mine.ready) })
	end })
	local startBtn = Kit.button({ text = "INICIAR PARTIDA", style = "primary", size = UDim2.fromOffset(240, 54), layoutOrder = 3, sound = "confirm", parent = actions, onClick = function()
		local room = State.room
		if not room or not room.canStart then
			Kit.toast(Net.Errors.not_ready, "error")
			return
		end
		act("StartMatch", nil, nil)
	end })

	local function slot(i: number, m: any?, room: any)
		local s = Kit.panel({ LayoutOrder = i, Parent = slots })
		if not m then
			s.BackgroundTransparency = 0.6
			Kit.text("VAGA LIVRE", "label", { TextColor3 = C.TextMute, Size = UDim2.fromScale(1, 1), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Center, Parent = s })
			return
		end
		Kit.pad(s, 16)
		local avatar: ImageLabel = Kit.new("ImageLabel", { BackgroundColor3 = C.PanelHi, BorderSizePixel = 0, Size = UDim2.fromOffset(84, 84), Parent = s })
		task.spawn(function()
			local ok, img = pcall(function()
				return Players:GetUserThumbnailAsync(m.userId, Enum.ThumbnailType.HeadShot, Enum.ThumbnailSize.Size150x150)
			end)
			if ok and avatar.Parent then
				avatar.Image = img
			end
		end)
		local nameRow = Kit.frame({ Size = UDim2.new(1, -100, 0, 34), Position = UDim2.fromOffset(100, 0), Parent = s })
		Kit.list(nameRow, 8, true)
		if m.isHost then
			local crown = Icons.make("crown", 20, C.Accent)
			crown.LayoutOrder = 1
			crown.Parent = nameRow
		end
		Kit.text(Format.upper(m.displayName or m.name), "display", { TextSize = 24, Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextWrapped = false, LayoutOrder = 2, Parent = nameRow })
		Kit.text("@" .. m.name .. (if m.userId == me.UserId then " (você)" else "") .. (if m.isHost then " · criador" else ""), "small", { Position = UDim2.fromOffset(100, 36), Size = UDim2.new(1, -100, 0, 18), AutomaticSize = Enum.AutomaticSize.None, Parent = s })
		local badge = Kit.frame({ BackgroundColor3 = if m.ready then C.Ok else C.Track, BackgroundTransparency = 0, Size = UDim2.fromOffset(130, 30), Position = UDim2.fromOffset(100, 60), Parent = s })
		Kit.text(if m.ready then "PRONTO" else "NÃO PRONTO", "label", { TextSize = 15, TextColor3 = if m.ready then C.OnAccent else C.TextDim, Size = UDim2.fromScale(1, 1), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Center, Parent = badge })
		if room.isHost and m.userId ~= me.UserId and room.status == RoomRules.Status.Waiting then
			local kick = Kit.button({ text = "EXPULSAR", icon = "kick", style = "danger", size = UDim2.fromOffset(140, 38), parent = s, onClick = function()
				Kit.confirm({
					title = "EXPULSAR JOGADOR",
					body = string.format("Expulsar %s da sala? Ele não poderá voltar a esta sala por alguns minutos.", m.displayName or m.name),
					confirm = "EXPULSAR",
					danger = true,
					onResult = function(yes)
						if yes then
							act("KickPlayer", { userId = m.userId }, (m.displayName or m.name) .. " foi expulso.")
						end
					end,
				})
			end })
			kick.frame.AnchorPoint = Vector2.new(1, 1)
			kick.frame.Position = UDim2.fromScale(1, 1)
		end
	end

	local lastMap: string? = nil
	local function render(room: any?)
		if not room then
			return
		end
		roomName.Text = Format.upper(room.name)
		meta.Text = (if room.visibility == "private" then "PRIVADA" else "PÚBLICA") .. (if room.hasPassword then " · COM SENHA" else " · SEM SENHA") .. " · " .. (RoomRules.StatusLabel[room.status] or room.status)
		local map = (Maps.Maps :: any)[room.map]
		mapName.Text = "MAPA: " .. Format.upper(if map then map.name else room.map)
		if lastMap ~= room.map then
			lastMap = room.map
			Kit.clear(previewHolder)
			local pv = MapPreview.build(room.map, UDim2.fromOffset(200, 200))
			pv.Parent = previewHolder
		end
		codeBox.Text = room.code
		hostLine.Text = "Criador: " .. (room.hostName or "—")
		slotsTitle.Text = string.format("JOGADORES %d/%d", #room.members, room.max)
		Kit.clear(slots)
		for i = 1, room.max do
			slot(i, room.members[i], room)
		end
		local mine = nil
		for _, m in room.members do
			if m.userId == me.UserId then
				mine = m
			end
		end
		local waiting = room.status == RoomRules.Status.Waiting
		readyBtn.setText(if mine and mine.ready then "CANCELAR PRONTO" else "PRONTO")
		readyBtn.setSelected(mine ~= nil and mine.ready == true)
		readyBtn.setDisabled(not waiting)
		startBtn.frame.Visible = room.isHost
		startBtn.setDisabled(not room.canStart)
		inviteBtn.frame.Visible = waiting
		if room.status == RoomRules.Status.Starting then
			statusLine.Text = "INICIANDO PARTIDA…"
		elseif room.status == RoomRules.Status.InMatch then
			statusLine.Text = "ENVIANDO PARA O MAPA…"
		elseif room.isHost then
			statusLine.Text = if room.allReady then "Todos prontos." else "Aguardando todos ficarem PRONTOS."
		else
			statusLine.Text = "Aguardando o criador iniciar."
		end
	end

	State.RoomChanged:Connect(function(room, reason)
		if room then
			render(room)
			if reason == "teleport_failed" then
				Kit.toast(Net.Errors.teleport_failed, "error")
			end
			return
		end
		if ctx.Router.current() == "Lobby" then
			if reason == "kicked" then
				Kit.toast(Net.Errors.kicked, "error")
			elseif reason == "closed" then
				Kit.toast(Net.Errors.closed, "error")
			end
			ctx.Router.replace("Play")
		end
	end)

	return {
		frame = frame,
		title = "LOBBY",
		onShow = function()
			if not State.room then
				task.defer(function()
					ctx.Router.replace("Play")
				end)
				return
			end
			render(State.room)
		end,
		-- VOLTAR/ESC no lobby = sair da sala (com confirmação)
		onBack = function()
			Kit.confirm({
				title = "SAIR DA SALA",
				body = if State.room and State.room.isHost
					then "Você é o criador: a liderança passa para o próximo jogador (ou a sala é encerrada se ficar vazia)."
					else "Você vai sair desta sala.",
				confirm = "SAIR",
				onResult = function(yes)
					if yes then
						local res = Remote.call("LeaveRoom")
						if res.ok or res.err == "not_in_room" then
							State.room = nil
							ctx.Router.replace("Play")
						else
							Kit.toast(Remote.errorText(res), "error")
						end
					end
				end,
			})
			return true
		end,
	}
end
