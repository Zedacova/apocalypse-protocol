--!strict
-- Menu principal: JOGAR, PERSONALIZAR LAYOUT, SKINS DE ARMAS, CONFIGURAÇÕES.
-- Cartão do jogador só com dados que existem: nome e avatar do Roblox, saldo de Pontos (moeda persistente),
-- os recordes que o original guarda (melhor rodada, mais abates, partidas — prefs.ts loadRecords) e o
-- sobrevivente escolhido. Nada de níveis/XP: o projeto não tem.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Format = require(Shared.Util.Format)
local Economy = require(Shared.Config.Economy)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)
local Icons = require(UI.Icons)

local C = Theme.Color

return function(ctx: any)
	local State = ctx.State
	local player = Players.LocalPlayer
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })

	-- coluna esquerda: título e opções
	local left = Kit.frame({ Size = UDim2.new(0, 520, 1, 0), Parent = frame })
	Kit.pad(left, 64, 64)
	Kit.list(left, 0)
	local brand = Kit.frame({ Size = UDim2.new(1, 0, 0, 170), LayoutOrder = 1, Parent = left })
	Kit.frame({ BackgroundColor3 = C.Accent, BackgroundTransparency = 0, Size = UDim2.fromOffset(48, 4), Position = UDim2.fromOffset(2, 8), Parent = brand })
	Kit.text("APOCALYPSE", "title", { TextSize = 64, Position = UDim2.fromOffset(0, 18), AutomaticSize = Enum.AutomaticSize.None, Size = UDim2.new(1, 0, 0, 66), TextWrapped = false, Parent = brand })
	Kit.text("PROTOCOL", "title", { TextSize = 64, TextColor3 = C.Accent, Position = UDim2.fromOffset(0, 80), AutomaticSize = Enum.AutomaticSize.None, Size = UDim2.new(1, 0, 0, 66), TextWrapped = false, Parent = brand })

	local menu = Kit.frame({ Size = UDim2.new(1, 0, 0, 280), LayoutOrder = 2, Parent = left })
	Kit.list(menu, 6)
	local items = {
		{ text = "JOGAR", icon = "crosshair", screen = "Play" },
		{ text = "PERSONALIZAR LAYOUT", icon = "pistol", screen = "Loadout" },
		{ text = "SKINS DE ARMAS", icon = "diamond", screen = "Skins" },
		{ text = "CONFIGURAÇÕES", icon = "sliders", screen = "Settings" },
	}
	local first: GuiObject? = nil
	for i, it in items do
		local b = Kit.button({
			text = it.text,
			icon = it.icon,
			style = "menu",
			size = UDim2.new(1, 0, 0, 60),
			layoutOrder = i,
			parent = menu,
			onClick = function()
				ctx.Router.push(it.screen)
			end,
		})
		if i == 1 then
			first = b.frame
		end
	end

	local status = Kit.frame({ Size = UDim2.new(1, 0, 0, 80), LayoutOrder = 3, Parent = left })
	Kit.list(status, 4)
	local statusLabel = Kit.text("", "small", { LayoutOrder = 1, Parent = status })

	-- cartão do jogador (direita)
	local card = Kit.panel({ Size = UDim2.fromOffset(400, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -56, 0, 64), Parent = frame })
	Kit.pad(card, 22)
	Kit.list(card, 14)
	local who = Kit.frame({ Size = UDim2.new(1, 0, 0, 72), LayoutOrder = 1, Parent = card })
	local avatar: ImageLabel = Kit.new("ImageLabel", { BackgroundColor3 = C.PanelHi, BorderSizePixel = 0, Size = UDim2.fromOffset(72, 72), Parent = who })
	Kit.stroke(avatar, C.Accent, 1, 0.3)
	task.spawn(function()
		local ok, img = pcall(function()
			return Players:GetUserThumbnailAsync(player.UserId, Enum.ThumbnailType.HeadShot, Enum.ThumbnailSize.Size150x150)
		end)
		if ok then
			avatar.Image = img
		end
	end)
	Kit.text(Format.upper(player.DisplayName), "display", { TextSize = 28, Position = UDim2.fromOffset(88, 6), Size = UDim2.new(1, -88, 0, 34), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, Parent = who })
	Kit.text("@" .. player.Name, "small", { Position = UDim2.fromOffset(88, 42), Size = UDim2.new(1, -88, 0, 20), AutomaticSize = Enum.AutomaticSize.None, Parent = who })

	Kit.frame({ BackgroundColor3 = C.Line, BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 1), LayoutOrder = 2, Parent = card })

	local balanceRow = Kit.frame({ Size = UDim2.new(1, 0, 0, 44), LayoutOrder = 3, Parent = card })
	local coin = Icons.make("coin", 26, C.Accent)
	coin.Position = UDim2.fromOffset(0, 9)
	coin.Parent = balanceRow
	local balance = Kit.text("", "display", { TextSize = 32, Position = UDim2.fromOffset(38, 0), Size = UDim2.new(1, -38, 1, 0), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = balanceRow })

	local survivor = Kit.text("", "label", { TextSize = 17, TextColor3 = C.TextDim, LayoutOrder = 4, Parent = card })

	local records = Kit.frame({ Size = UDim2.new(1, 0, 0, 64), LayoutOrder = 5, Parent = card })
	Kit.list(records, 8, true)
	local recordValues: { [string]: TextLabel } = {}
	for i, r in { { "bestRound", "MELHOR RODADA" }, { "bestKills", "MAIS ABATES" }, { "games", "PARTIDAS" } } do
		local cell = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0.2, Size = UDim2.new(1 / 3, -6, 1, 0), LayoutOrder = i, Parent = records })
		Kit.pad(cell, 8, 10)
		Kit.text(r[2], "small", { TextSize = 12, Size = UDim2.new(1, 0, 0, 16), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = cell })
		recordValues[r[1]] = Kit.text("0", "display", { TextSize = 24, Position = UDim2.fromOffset(0, 18), Size = UDim2.new(1, 0, 0, 28), AutomaticSize = Enum.AutomaticSize.None, Parent = cell })
	end
	local note = Kit.text("", "small", { TextSize = 12, TextColor3 = C.TextMute, LayoutOrder = 6, Parent = card })

	local function refresh()
		local p = State.profile
		if not p then
			balance.Text = "…"
			return
		end
		balance.Text = Format.thousands(p.currency or 0) .. " " .. Format.upper(State.currencyName)
		local c = Catalog.character(p.character)
		survivor.Text = if c then ("SOBREVIVENTE: " .. Format.upper(c.name) .. " · " .. Format.upper(c.role)) else ""
		local rec = p.records or {}
		for k, label in recordValues do
			label.Text = Format.thousands(tonumber(rec[k]) or 0)
		end
		local pending = Economy.MatchConversion.Rate == nil
		note.Text = if pending
			then "Os recordes e os Pontos passam a contar quando as partidas forem migradas para o Roblox."
			else ""
		local lines = {}
		if not State.persistent then
			table.insert(lines, "PERSISTÊNCIA LOCAL: Studio sem acesso às APIs — nada é salvo ao sair.")
		end
		if State.inMatch then
			table.insert(lines, "Servidor de partida: o jogo em si ainda não foi migrado.")
		end
		statusLabel.Text = table.concat(lines, "\n")
		statusLabel.TextColor3 = C.Warn
	end
	State.ProfileChanged:Connect(refresh)
	refresh()

	return {
		frame = frame,
		header = false,
		onShow = function()
			refresh()
			if first and ctx.gamepad() then
				game:GetService("GuiService").SelectedObject = first
			end
		end,
	}
end
