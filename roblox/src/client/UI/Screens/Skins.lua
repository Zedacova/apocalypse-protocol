--!strict
-- SKINS DE ARMAS (arsenal completo, por categoria) e CAIXAS.
-- Skins são só cosméticas: trocam o acabamento de regiões do modelo (Metal, Polímero, Madeira, Detalhes) e
-- nunca mexem em atributos. Equipar é por arma e passa pelo servidor (SkinService confere a posse).
-- CAIXAS: tudo o que aparece (recompensas, raridades, probabilidades, preços, o que está liberado) vem do
-- servidor (CrateService:status), que aplica as regras de itens aleatórios pagos e o PolicyService.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Skins = require(Shared.Config.Skins)
local SkinRules = require(Shared.Rules.SkinRules)
local Format = require(Shared.Util.Format)
local WeaponModels = require(Shared.Models.WeaponModels)
local CrateModel = require(Shared.Models.CrateModel)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)
local Viewport = require(UI.Widgets.Viewport)
local CrateOpening = require(UI.Widgets.CrateOpening)

local C = Theme.Color

return function(ctx: any)
	local Remote = ctx.Remote
	local State = ctx.State
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })
	local body = Kit.frame({ Size = UDim2.fromScale(1, 1), Parent = frame })
	Kit.pad(body, 8, 40)

	local section = "skins"
	local category = Catalog.CategoryOrder[1]
	local weaponId: string = Catalog.byCategory(category)[1]
	local pages: { [string]: Frame } = {}
	local renderSkins: () -> () = function() end
	local renderCrates: (boolean?) -> () = function() end

	local tabs = Kit.tabs({
		options = { { id = "skins", label = "SKINS" }, { id = "crates", label = "CAIXAS" } },
		value = section,
		onChange = function(v)
			section = v
			for id, p in pages do
				p.Visible = id == v
			end
			if v == "skins" then
				renderSkins()
			else
				renderCrates(true)
			end
		end,
	})
	tabs.frame.Parent = body
	local function page(id: string): Frame
		local p = Kit.frame({ Size = UDim2.new(1, 0, 1, -56), Position = UDim2.fromOffset(0, 56), Visible = id == section, Parent = body })
		pages[id] = p
		return p
	end

	-- =========================================================================================== SKINS
	do
		local p = page("skins")
		local catRow = Kit.scroll({ Size = UDim2.new(1, 0, 0, 46) }, 6, true)
		catRow.Parent = p
		local catButtons: { [string]: any } = {}
		for i, cat in Catalog.CategoryOrder do
			catButtons[cat] = Kit.button({ text = Format.upper(Catalog.CategoryLabel[cat]), style = "tile", size = UDim2.fromOffset(210, 40), textSize = 15, layoutOrder = i, parent = catRow, onClick = function()
				category = cat
				weaponId = Catalog.byCategory(cat)[1]
				renderSkins()
			end })
		end
		local weaponsPane = Kit.scroll({ Size = UDim2.new(0, 330, 1, -56), Position = UDim2.fromOffset(0, 56) }, 4)
		weaponsPane.Parent = p
		local detail = Kit.panel({ Size = UDim2.new(1, -350, 1, -56), Position = UDim2.fromOffset(350, 56), Parent = p })
		Kit.pad(detail, 18)
		local view = Viewport.new(UDim2.new(0.55, -10, 0.5, 0))
		view.frame.Parent = detail
		-- sem modelo importado: amostras de acabamento por região (o que a skin troca)
		local swatches = Kit.frame({ Size = UDim2.new(0.55, -10, 0.5, 0), Parent = detail })
		local head = Kit.frame({ Size = UDim2.new(0.45, -10, 0.5, 0), Position = UDim2.new(0.55, 10, 0, 0), Parent = detail })
		Kit.list(head, 6)
		local wName = Kit.text("", "display", { TextSize = 28, LayoutOrder = 1, Parent = head })
		local wSub = Kit.text("", "label", { TextSize = 15, TextColor3 = C.Accent, LayoutOrder = 2, Parent = head })
		local sName = Kit.text("", "label", { TextSize = 20, LayoutOrder = 3, Parent = head })
		local sDesc = Kit.text("", "small", { LayoutOrder = 4, Parent = head })
		Kit.text("Skins são apenas cosméticas: não alteram dano, precisão, cadência, recuo nem nenhum atributo.", "small", { TextColor3 = C.TextMute, LayoutOrder = 5, Parent = head })
		local equipBtn = Kit.button({ text = "EQUIPAR SKIN", name = "EquipSkin", style = "primary", size = UDim2.new(1, 0, 0, 50), layoutOrder = 6, sound = "confirm", parent = head })
		local skinGrid = Kit.scroll({ Size = UDim2.new(1, 0, 0.5, -14), Position = UDim2.new(0, 0, 0.5, 14) })
		skinGrid.Parent = detail
		Kit.new("UIGridLayout", { CellSize = UDim2.fromOffset(176, 92), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder, Parent = skinGrid })

		local previewSkin = Skins.DefaultId
		local equipCb: (() -> ())? = nil
		equipBtn.frame.Activated:Connect(function()
			if equipCb then
				equipCb()
			end
		end)

		local function ownsSkin(data: any, id: string): boolean
			return id == Skins.DefaultId or ((data.skins and data.skins.owned and data.skins.owned[id]) or 0) > 0
		end
		local function equippedSkin(data: any, wid: string): string
			return (data.skins and data.skins.equipped and data.skins.equipped[wid]) or Skins.DefaultId
		end

		local function drawSwatches(skinId: string)
			Kit.clear(swatches)
			Kit.list(swatches, 8)
			Kit.text("MODELO 3D PENDENTE DE IMPORTAÇÃO — prévia dos acabamentos por região:", "small", { TextColor3 = C.TextMute, LayoutOrder = 0, Parent = swatches })
			local skin = Skins.get(skinId) :: any
			for i, region in Skins.RegionOrder do
				local fin = skin.regions[region]
				local row = Kit.frame({ Size = UDim2.new(1, 0, 0, 34), LayoutOrder = i, Parent = swatches })
				local ap = if fin then SkinRules.finishAppearance(fin, nil) else nil
				local sw = Kit.frame({ BackgroundColor3 = if ap then ap.Color else C.Track, BackgroundTransparency = if ap then 0 else 0.6, Size = UDim2.fromOffset(34, 34), Parent = row })
				Kit.stroke(sw, C.Line, 1)
				Kit.text(Format.upper(Skins.RegionLabel[region]) .. ": " .. (if fin then fin .. (if ap then " · " .. ap.Material.Name else "") else "original da arma"), "label", { TextSize = 15, TextColor3 = if fin then C.Text else C.TextMute, Position = UDim2.fromOffset(46, 0), Size = UDim2.new(1, -46, 1, 0), AutomaticSize = Enum.AutomaticSize.None, Parent = row })
			end
		end

		renderSkins = function()
			local data = State.profile
			if not data then
				return
			end
			for cat, b in catButtons do
				b.setSelected(cat == category)
			end
			Kit.clear(weaponsPane)
			for i, id in Catalog.byCategory(category) do
				local d = Catalog.weapon(id)
				local eq = equippedSkin(data, id)
				local b: TextButton = Kit.new("TextButton", { Name = "Weapon_" .. id, Text = "", AutoButtonColor = false, BackgroundColor3 = if id == weaponId then C.PanelHi else C.Panel, BackgroundTransparency = 0.05, Size = UDim2.new(1, -8, 0, 52), LayoutOrder = i, Parent = weaponsPane })
				Kit.stroke(b, if id == weaponId then C.Accent else C.Line, 1)
				Kit.frame({ BackgroundColor3 = Catalog.rarityColor(d.rarity), BackgroundTransparency = 0, Size = UDim2.new(0, 3, 1, 0), Parent = b })
				Kit.text(Format.upper(d.name), "label", { TextSize = 16, Position = UDim2.fromOffset(14, 4), Size = UDim2.new(1, -20, 0, 24), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, Parent = b })
				local s = Skins.get(eq)
				Kit.text("Skin: " .. (if s then s.name else eq) .. (if WeaponModels.has(id) then "" else " · modelo pendente"), "small", { Position = UDim2.fromOffset(14, 28), Size = UDim2.new(1, -20, 0, 18), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = b })
				b.MouseEnter:Connect(function()
					ctx.Audio.ui("hover")
				end)
				b.Activated:Connect(function()
					ctx.Audio.ui("click")
					weaponId = id
					previewSkin = equippedSkin(data, id)
					renderSkins()
				end)
			end
			local d = Catalog.weapon(weaponId)
			wName.Text = Format.upper(d.name)
			wSub.Text = Format.upper(Catalog.RarityLabel[d.rarity]) .. " · " .. Format.upper(Catalog.CategoryLabel[d.category])
			local model = WeaponModels.get(weaponId)
			if model then
				SkinRules.apply(model, previewSkin)
			end
			view.set(model, { pitch = -0.1 })
			view.frame.Visible = model ~= nil
			swatches.Visible = model == nil
			if not model then
				drawSwatches(previewSkin)
			end
			local skin = Skins.get(previewSkin) :: any
			sName.Text = Format.upper(skin.name) .. " · " .. Format.upper(Catalog.RarityLabel[skin.rarity])
			sName.TextColor3 = Catalog.rarityColor(skin.rarity)
			sDesc.Text = skin.description
			local eq = equippedSkin(data, weaponId)
			local owned = ownsSkin(data, previewSkin)
			if eq == previewSkin then
				equipBtn.setText("SKIN EQUIPADA")
				equipBtn.setDisabled(true)
				equipCb = nil
			elseif owned then
				equipBtn.setText("EQUIPAR SKIN")
				equipBtn.setDisabled(false)
				local wid, sid = weaponId, previewSkin
				equipCb = function()
					local res = Remote.call("EquipSkin", { weapon = wid, skin = sid })
					if res.ok then
						Kit.toast(skin.name .. " equipada na " .. d.name .. ".", "ok")
					else
						Kit.toast(Remote.errorText(res), "error")
					end
				end
			else
				equipBtn.setText("BLOQUEADA · OBTENHA EM CAIXAS")
				equipBtn.setDisabled(true)
				equipCb = nil
			end
			Kit.clear(skinGrid)
			local order = 0
			for _, sid in Skins.Order do
				local s = Skins.get(sid) :: any
				if not Skins.appliesTo(s, weaponId) then
					continue
				end
				order += 1
				local isOwned = ownsSkin(data, sid)
				local isEq = eq == sid
				local card: TextButton = Kit.new("TextButton", { Name = "Skin_" .. sid, Text = "", AutoButtonColor = false, BackgroundColor3 = if sid == previewSkin then C.PanelHi else C.Panel, BackgroundTransparency = if isOwned then 0.05 else 0.45, LayoutOrder = order, Parent = skinGrid })
				Kit.stroke(card, if sid == previewSkin then C.Accent else C.Line, if sid == previewSkin then 2 else 1)
				Kit.frame({ BackgroundColor3 = Catalog.rarityColor(s.rarity), BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 3), Parent = card })
				-- faixa de cores da skin (regiões trocadas)
				local strip = Kit.frame({ Size = UDim2.new(1, -16, 0, 12), Position = UDim2.fromOffset(8, 12), Parent = card })
				Kit.list(strip, 2, true)
				for k, region in Skins.RegionOrder do
					local fin = s.regions[region]
					local ap = if fin then SkinRules.finishAppearance(fin, nil) else nil
					Kit.frame({ BackgroundColor3 = if ap then ap.Color else C.Track, BackgroundTransparency = if ap then 0 else 0.5, Size = UDim2.new(0.25, -2, 1, 0), LayoutOrder = k, Parent = strip })
				end
				Kit.text(Format.upper(s.name), "label", { TextSize = 15, Position = UDim2.fromOffset(8, 30), Size = UDim2.new(1, -16, 0, 22), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, TextColor3 = if isOwned then C.Text else C.TextMute, Parent = card })
				Kit.text(if isEq then "EQUIPADA" elseif isOwned then "DESBLOQUEADA" else "BLOQUEADA", "small", { TextSize = 12, Position = UDim2.fromOffset(8, 56), Size = UDim2.new(1, -16, 0, 18), AutomaticSize = Enum.AutomaticSize.None, TextColor3 = if isEq then C.Accent elseif isOwned then C.Ok else C.TextMute, Parent = card })
				card.MouseEnter:Connect(function()
					ctx.Audio.ui("hover")
				end)
				card.Activated:Connect(function()
					ctx.Audio.ui("click")
					previewSkin = sid
					renderSkins()
				end)
			end
		end
	end

	-- =========================================================================================== CAIXAS
	do
		local p = page("crates")
		local banner = Kit.text("", "small", { TextColor3 = C.Warn, Size = UDim2.new(1, 0, 0, 0), Parent = p })
		local list = Kit.scroll({ Size = UDim2.new(1, 0, 1, -30), Position = UDim2.fromOffset(0, 30) }, 14)
		list.Parent = p
		local status: any = nil
		local loading = false
		local opening = false
		local views: { any } = {}

		local function oddsModal(crate: any)
			local overlay = Kit.overlay()
			local shade: TextButton = Kit.new("TextButton", { Text = "", AutoButtonColor = false, BackgroundColor3 = C.Overlay, BackgroundTransparency = 0.35, Size = UDim2.fromScale(1, 1), ZIndex = 50, Parent = overlay })
			local box = Kit.panel({ Size = UDim2.fromOffset(620, 0), AutomaticSize = Enum.AutomaticSize.Y, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 0, ZIndex = 51, Parent = shade })
			Kit.pad(box, 24)
			Kit.list(box, 8)
			Kit.text("DETALHES DAS PROBABILIDADES", "display", { TextSize = 24, LayoutOrder = 1, Parent = box })
			Kit.text(crate.name, "label", { TextColor3 = C.Accent, LayoutOrder = 2, Parent = box })
			local total = 0
			for i, c in crate.contents do
				local row = Kit.frame({ Size = UDim2.new(1, 0, 0, 30), LayoutOrder = 10 + i, Parent = box })
				Kit.frame({ BackgroundColor3 = Catalog.rarityColor(c.rarity), BackgroundTransparency = 0, Size = UDim2.fromOffset(4, 22), Position = UDim2.fromOffset(0, 4), Parent = row })
				Kit.text(c.name, "label", { TextSize = 17, Position = UDim2.fromOffset(14, 0), Size = UDim2.new(0.5, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.None, Parent = row })
				Kit.text(Format.upper(Catalog.RarityLabel[c.rarity] or c.rarity), "small", { Position = UDim2.fromScale(0.5, 0), Size = UDim2.new(0.25, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.None, TextColor3 = Catalog.rarityColor(c.rarity), Parent = row })
				Kit.text(if c.odds then Format.basisPoints(c.odds) else "PENDENTE", "label", { TextSize = 17, Position = UDim2.fromScale(0.75, 0), Size = UDim2.new(0.25, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = if c.odds then C.Text else C.Warn, Parent = row })
				total += c.odds or 0
			end
			Kit.frame({ BackgroundColor3 = C.Line, BackgroundTransparency = 0, Size = UDim2.new(1, 0, 0, 1), LayoutOrder = 90, Parent = box })
			Kit.text(if crate.oddsValid then "TOTAL: " .. Format.basisPoints(total) else ("PROBABILIDADES PENDENTES — " .. (crate.oddsProblem or "não definidas") .. ". Nenhuma compra é liberada até que sejam definidas e somem exatamente 100%."), if crate.oddsValid then "label" else "small", { LayoutOrder = 91, TextColor3 = if crate.oddsValid then C.Accent else C.Warn, Parent = box })
			Kit.text("O resultado é sorteado pelo servidor no momento em que a caixa é aberta, com estas probabilidades. A animação só mostra o resultado já decidido.", "small", { LayoutOrder = 92, Parent = box })
			local close = Kit.button({ text = "FECHAR", style = "ghost", size = UDim2.fromOffset(160, 44), layoutOrder = 93, sound = "back", parent = box, onClick = function()
				shade:Destroy()
			end })
			local _c = close
			for _, d in shade:GetDescendants() do
				if d:IsA("GuiObject") then
					d.ZIndex = 52
				end
			end
		end

		local function crateCard(i: number, crate: any)
			local data = State.profile
			local owned = (data and data.crates and data.crates[crate.id]) or 0
			local card = Kit.panel({ Size = UDim2.new(1, -8, 0, 300), LayoutOrder = i, Parent = list })
			Kit.pad(card, 18)
			local v = Viewport.new(UDim2.fromOffset(260, 220))
			v.frame.Parent = card
			local built = CrateModel.build(CFrame.new(), false)
			built.setGlow(0.8)
			v.set(built.model, { pitch = -0.3, yaw = 0.7 })
			table.insert(views, v)
			local col = Kit.frame({ Size = UDim2.new(1, -290, 1, 0), Position = UDim2.fromOffset(280, 0), Parent = card })
			Kit.list(col, 6)
			Kit.text(Format.upper(crate.name) .. (if crate.studioOnly then "  · SOMENTE NO STUDIO" else ""), "display", { TextSize = 26, LayoutOrder = 1, Parent = col })
			Kit.text(crate.description, "small", { LayoutOrder = 2, Parent = col })
			Kit.text("Você tem: " .. tostring(owned), "label", { TextColor3 = C.Accent, TextSize = 16, LayoutOrder = 3, Parent = col })
			-- recompensas possíveis (todas, antes da compra)
			Kit.text("RECOMPENSAS POSSÍVEIS", "small", { TextSize = 12, LayoutOrder = 4, Parent = col })
			local chips = Kit.frame({ Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = 5, Parent = col })
			local cl = Kit.new("UIGridLayout", { CellSize = UDim2.fromOffset(150, 26), CellPadding = UDim2.fromOffset(6, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = chips })
			local _cl = cl
			for k, c in crate.contents do
				local chip = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0, LayoutOrder = k, Parent = chips })
				Kit.frame({ BackgroundColor3 = Catalog.rarityColor(c.rarity), BackgroundTransparency = 0, Size = UDim2.new(0, 3, 1, 0), Parent = chip })
				Kit.text(c.name .. (if c.odds then " · " .. Format.basisPoints(c.odds) else ""), "small", { TextSize = 12, TextColor3 = C.Text, Position = UDim2.fromOffset(8, 0), Size = UDim2.new(1, -10, 1, 0), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, Parent = chip })
			end
			local problems = {}
			if not crate.currencyEnabled and crate.currencyProblem then
				table.insert(problems, "Pontos: " .. crate.currencyProblem)
			end
			if not crate.robuxEnabled and crate.robuxProblem then
				table.insert(problems, "Robux: " .. crate.robuxProblem)
			end
			Kit.text(table.concat(problems, "\n"), "small", { TextColor3 = C.Warn, LayoutOrder = 6, Parent = col })
			local row = Kit.frame({ Size = UDim2.new(1, 0, 0, 46), LayoutOrder = 7, Parent = col })
			Kit.list(row, 8, true)
			local priceText = if type(crate.price) == "number" then Format.thousands(crate.price) .. " " .. Format.upper(crate.currencyName or State.currencyName) else "PREÇO PENDENTE"
			Kit.button({ text = "COMPRAR · " .. priceText, name = "BuyCrate_" .. crate.id, style = "primary", size = UDim2.fromOffset(250, 44), textSize = 15, disabled = not crate.currencyEnabled, layoutOrder = 1, parent = row, onClick = function()
				Kit.confirm({ title = "COMPRAR " .. Format.upper(crate.name), body = "Pagar " .. priceText .. "? Confira as recompensas e as probabilidades antes de comprar.", confirm = "COMPRAR", onResult = function(yes)
					if yes then
						local res = Remote.call("BuyCrate", { crate = crate.id })
						if res.ok then
							Kit.toast(crate.name .. " comprada.", "ok")
						else
							Kit.toast(Remote.errorText(res), "error")
						end
						renderCrates(true)
					end
				end })
			end })
			if not crate.studioOnly then
				Kit.button({ name = "RobuxCrate_" .. crate.id, text = if crate.robuxPrice then ("COMPRAR · R$ " .. Format.thousands(crate.robuxPrice)) else "COMPRAR COM ROBUX", style = "ghost", size = UDim2.fromOffset(230, 44), textSize = 15, disabled = not crate.robuxEnabled, layoutOrder = 2, parent = row, onClick = function()
					-- o servidor abre a janela oficial de compra; a caixa só é entregue pelo ProcessReceipt
					local res = Remote.call("PromptCrateRobux", { crate = crate.id })
					if not res.ok then
						Kit.toast(Remote.errorText(res), "error")
					end
				end })
			end
			Kit.button({ text = "ABRIR CAIXA", name = "OpenCrate_" .. crate.id, icon = "crate", style = if owned > 0 then "primary" else "ghost", size = UDim2.fromOffset(190, 44), textSize = 15, disabled = owned <= 0 or opening, layoutOrder = 3, sound = "confirm", parent = row, onClick = function()
				if opening then
					return
				end
				opening = true
				local res = Remote.call("OpenCrate", { crate = crate.id })
				if not res.ok then
					opening = false
					Kit.toast(Remote.errorText(res), "error")
					renderCrates(true)
					return
				end
				CrateOpening.play(ctx, res, function()
					opening = false
					renderCrates(true)
				end)
			end })
			Kit.button({ text = "PROBABILIDADES", name = "Odds_" .. crate.id, style = "ghost", size = UDim2.fromOffset(170, 44), textSize = 15, layoutOrder = 4, parent = row, onClick = function()
				oddsModal(crate)
			end })
		end

		renderCrates = function(fetch: boolean?)
			if fetch and not loading then
				loading = true
				local res = Remote.call("GetCrateStatus")
				loading = false
				if res.ok then
					status = res
				else
					Kit.toast(Remote.errorText(res), "error")
				end
			end
			for _, v in views do
				v.destroy()
			end
			table.clear(views)
			Kit.clear(list)
			if not status then
				return
			end
			banner.Text = if status.paidRandomAllowed then "" else "Itens aleatórios pagos não estão disponíveis na sua conta/região (PolicyService): compras de caixas desabilitadas. Caixas que você já tem continuam podendo ser abertas."
			banner.Size = UDim2.new(1, 0, 0, if banner.Text == "" then 0 else 24)
			for i, crate in status.crates do
				crateCard(i, crate)
			end
			if #status.crates == 0 then
				Kit.text("Nenhuma caixa disponível.", "body", { TextColor3 = C.TextDim, Parent = list })
			end
		end
	end

	local lastCrates: { [string]: number } = {}
	State.ProfileChanged:Connect(function(data)
		-- entrega de compra por Robux chega aqui (ProcessReceipt -> ProfileUpdated)
		local crates = data and data.crates or {}
		for id, n in crates do
			if lastCrates[id] ~= nil and n > lastCrates[id] then
				Kit.toast("Caixa recebida! Abra em SKINS DE ARMAS > CAIXAS.", "ok")
			end
			lastCrates[id] = n
		end
		if ctx.Router.current() == "Skins" then
			if section == "skins" then
				renderSkins()
			else
				renderCrates(false)
			end
		end
	end)

	return {
		frame = frame,
		title = "SKINS DE ARMAS",
		onShow = function()
			if section == "skins" then
				renderSkins()
			else
				renderCrates(true)
			end
		end,
	}
end
