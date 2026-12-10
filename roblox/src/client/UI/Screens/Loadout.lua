--!strict
-- PERSONALIZAR LAYOUT: equipamento inicial = uma pistola/revólver + uma arma corpo a corpo + acessórios.
--  * Pistolas: todas as da categoria "pistol" do catálogo original, com os atributos reais e a oferta de
--    Rules/Pricing (grátis / preço de parede do original / só na Caixa Misteriosa / exclusiva / pendente).
--  * Corpo a corpo: Facas, Machados, Tacos, Facões, Frigideiras — cada uma com modelo e golpe próprios.
--  * Acessórios: compatibilidade individual, prévia e comparação de atributos com os limites de balanceamento.
-- Comprar/equipar sempre passa pelo servidor (LoadoutService), que confere saldo, preço, posse e compatibilidade.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Melee = require(Shared.Config.Melee)
local Accessories = require(Shared.Config.Accessories)
local WeaponInfo = require(Shared.Config.WeaponInfo)
local Pricing = require(Shared.Rules.Pricing)
local LoadoutRules = require(Shared.Rules.LoadoutRules)
local SkinRules = require(Shared.Rules.SkinRules)
local Format = require(Shared.Util.Format)
local MeleeModels = require(Shared.Models.MeleeModels)
local WeaponModels = require(Shared.Models.WeaponModels)

local UI = script.Parent.Parent
local Kit = require(UI.Kit)
local Theme = require(UI.Theme)
local Viewport = require(UI.Widgets.Viewport)

local C = Theme.Color

local STYLE_LABEL = { estocada = "Estocada", golpe_cima = "Golpe de cima", balanco = "Balanço horizontal", corte = "Corte diagonal", pancada = "Pancada curta" }

local function m(n: number): string
	return Format.decimal(n, 1) .. " m"
end

return function(ctx: any)
	local Remote = ctx.Remote
	local State = ctx.State
	local frame = Kit.frame({ Size = UDim2.fromScale(1, 1) })
	local body = Kit.frame({ Size = UDim2.fromScale(1, 1), Parent = frame })
	Kit.pad(body, 8, 40)

	local tab = "pistol"
	local selected = { pistol = nil :: string?, melee = nil :: string?, accWeapon = nil :: string? }
	local renderAll: () -> () = function() end

	-- ------------------------------------------------------------------ sobrevivente
	local survivorRow = Kit.frame({ Size = UDim2.new(1, 0, 0, 44), Parent = body })
	Kit.list(survivorRow, 8, true)
	Kit.text("SOBREVIVENTE", "label", { TextColor3 = C.TextDim, TextSize = 15, Size = UDim2.new(0, 120, 1, 0), AutomaticSize = Enum.AutomaticSize.None, LayoutOrder = 0, Parent = survivorRow })
	local survivorButtons: { [string]: any } = {}
	for i, c in Catalog.Characters do
		survivorButtons[c.id] = Kit.button({ text = Format.upper(c.name) .. " · " .. Format.upper(c.role), style = "tile", size = UDim2.fromOffset(210, 40), textSize = 15, layoutOrder = i, parent = survivorRow, onClick = function()
			local res = Remote.call("Equip", { kind = "character", id = c.id })
			if not res.ok then
				Kit.toast(Remote.errorText(res), "error")
			end
		end })
	end

	local tabs = Kit.tabs({
		options = { { id = "pistol", label = "PISTOLAS E REVÓLVERES" }, { id = "melee", label = "CORPO A CORPO" }, { id = "accessory", label = "ACESSÓRIOS" } },
		value = tab,
		onChange = function(v)
			tab = v
			renderAll()
		end,
	})
	tabs.frame.Position = UDim2.fromOffset(0, 52)
	tabs.frame.Parent = body

	local main = Kit.frame({ Size = UDim2.new(1, 0, 1, -110), Position = UDim2.fromOffset(0, 108), Parent = body })
	local listPane = Kit.scroll({ Size = UDim2.new(0, 400, 1, 0) }, 6)
	listPane.Parent = main
	local detail = Kit.panel({ Size = UDim2.new(1, -420, 1, 0), Position = UDim2.fromOffset(420, 0), Parent = main })
	Kit.pad(detail, 20)

	-- área de prévia 3D + texto "modelo pendente"
	local view = Viewport.new(UDim2.new(0.5, -10, 0, 250))
	view.frame.Parent = detail
	local pendingModel = Kit.text("", "small", { TextColor3 = C.TextMute, Size = UDim2.new(0.5, -10, 0, 250), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Center, Parent = detail })
	local info = Kit.frame({ Size = UDim2.new(0.5, -10, 0, 250), Position = UDim2.new(0.5, 10, 0, 0), Parent = detail })
	Kit.list(info, 6)
	local dName = Kit.text("", "display", { TextSize = 30, LayoutOrder = 1, Parent = info })
	local dSub = Kit.text("", "label", { TextSize = 15, TextColor3 = C.Accent, LayoutOrder = 2, Parent = info })
	local dDesc = Kit.text("", "body", { TextColor3 = C.TextDim, LayoutOrder = 3, Parent = info })
	local dOffer = Kit.text("", "small", { LayoutOrder = 4, Parent = info })
	local statsBox = Kit.frame({ Size = UDim2.new(1, 0, 1, -330), Position = UDim2.fromOffset(0, 262), Parent = detail })
	local grid = Kit.new("UIGridLayout", { CellSize = UDim2.new(1 / 3, -8, 0, 52), CellPadding = UDim2.fromOffset(8, 8), SortOrder = Enum.SortOrder.LayoutOrder, Parent = statsBox })
	local _g = grid
	local accBox = Kit.scroll({ Size = UDim2.new(1, 0, 1, -330), Position = UDim2.fromOffset(0, 262), Visible = false }, 10)
	accBox.Parent = detail
	local actionRow = Kit.frame({ Size = UDim2.new(1, 0, 0, 56), AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0, 1), Parent = detail })
	Kit.list(actionRow, 10, true, Enum.HorizontalAlignment.Right)
	local actionNote = Kit.text("", "small", { Size = UDim2.new(1, -300, 1, 0), AutomaticSize = Enum.AutomaticSize.None, LayoutOrder = 0, Parent = actionRow })
	local actionCallback: (() -> ())? = nil
	local actionBtn = Kit.button({ text = "", name = "Action", style = "primary", size = UDim2.fromOffset(280, 54), layoutOrder = 1, sound = "confirm", parent = actionRow, onClick = function()
		if actionCallback then
			actionCallback()
		end
	end })

	local function stat(i: number, label: string, value: string, delta: number?)
		local cell = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0.3, LayoutOrder = i, Parent = statsBox })
		Kit.pad(cell, 6, 10)
		Kit.text(label, "small", { TextSize = 12, Size = UDim2.new(1, 0, 0, 16), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = cell })
		Kit.text(value, "label", {
			TextSize = 19,
			TextColor3 = if delta == nil or delta == 0 then C.Text elseif delta > 0 then C.Ok else C.Danger,
			Position = UDim2.fromOffset(0, 18),
			Size = UDim2.new(1, 0, 0, 22),
			AutomaticSize = Enum.AutomaticSize.None,
			TextWrapped = false,
			Parent = cell,
		})
	end

	local busy = false
	local function request(name: string, payload: any, okText: string)
		if busy then
			return
		end
		busy = true
		actionBtn.setDisabled(true)
		local res = Remote.call(name, payload)
		busy = false
		actionBtn.setDisabled(false)
		if res.ok then
			Kit.toast(okText, "ok")
		else
			Kit.toast(Remote.errorText(res), "error")
		end
		renderAll()
	end

	local function setAction(text: string, enabled: boolean, note: string, cb: (() -> ())?, style: string?)
		actionBtn.setText(text)
		actionBtn.setDisabled(not enabled)
		actionNote.Text = note
		actionCallback = cb
		local _ = style
	end

	local function showModel(model: Model?, pendingText: string)
		view.set(model, { pitch = -0.12 })
		view.frame.Visible = model ~= nil
		pendingModel.Visible = model == nil
		pendingModel.Text = pendingText
	end

	local function offerText(o: any): string
		if o.status == "free" then
			return "GRÁTIS"
		elseif o.status == "buy" then
			return Format.thousands(o.price) .. " " .. Format.upper(State.currencyName)
		elseif o.status == "box_only" then
			return "CAIXA MISTERIOSA"
		elseif o.status == "exclusive" then
			return "EXCLUSIVA"
		elseif o.status == "pending" then
			return "PREÇO PENDENTE"
		end
		return "—"
	end

	local function listCard(i: number, title: string, sub: string, right: string, rarity: string?, isSelected: boolean, tag: string?, onClick: () -> (), name: string?)
		local b: TextButton = Kit.new("TextButton", { Name = name or ("Item_" .. title), Text = "", AutoButtonColor = false, BackgroundColor3 = if isSelected then C.PanelHi else C.Panel, BackgroundTransparency = 0.05, Size = UDim2.new(1, -8, 0, 66), LayoutOrder = i, Parent = listPane })
		Kit.stroke(b, if isSelected then C.Accent else C.Line, if isSelected then 2 else 1)
		if rarity then
			Kit.frame({ BackgroundColor3 = Catalog.rarityColor(rarity), BackgroundTransparency = 0, Size = UDim2.new(0, 4, 1, 0), Parent = b })
		end
		Kit.text(Format.upper(title), "label", { TextSize = 19, Position = UDim2.fromOffset(16, 8), Size = UDim2.new(1, -150, 0, 24), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, Parent = b })
		Kit.text(sub, "small", { Position = UDim2.fromOffset(16, 36), Size = UDim2.new(1, -150, 0, 20), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, Parent = b })
		Kit.text(right, "label", { TextSize = 14, TextColor3 = if tag == "equipped" then C.Accent elseif tag == "owned" then C.Ok else C.TextDim, AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -12, 0.5, 0), Size = UDim2.fromOffset(130, 40), AutomaticSize = Enum.AutomaticSize.None, TextXAlignment = Enum.TextXAlignment.Right, Parent = b })
		b.MouseEnter:Connect(function()
			ctx.Audio.ui("hover")
		end)
		b.Activated:Connect(function()
			ctx.Audio.ui("click")
			onClick()
		end)
	end

	-- ------------------------------------------------------------------ pistolas
	local function renderPistols(data: any)
		local equipped = LoadoutRules.effectivePistol(data)
		selected.pistol = selected.pistol or equipped
		for i, id in LoadoutRules.pistolIds() do
			local d = Catalog.weapon(id)
			local owns = LoadoutRules.ownsPistol(data, id)
			local offer = Pricing.pistol(id, data.character)
			local right = if id == equipped then "EQUIPADA" elseif owns then "POSSUÍDA" else offerText(offer)
			listCard(i, d.name, Catalog.RarityLabel[d.rarity] .. " · " .. Catalog.obtainText(id), right, d.rarity, id == selected.pistol, if id == equipped then "equipped" elseif owns then "owned" else nil, function()
				selected.pistol = id
				renderAll()
			end, "Item_" .. id)
		end
		local id = selected.pistol :: string
		local d = Catalog.weapon(id)
		local wi = WeaponInfo.get(id, d)
		local mounted = LoadoutRules.mountedAccessories(data, id)
		local accIds = {}
		for _, a in mounted do
			table.insert(accIds, a)
		end
		local model = WeaponModels.get(id)
		if model then
			local skin = data.skins and data.skins.equipped and data.skins.equipped[id]
			SkinRules.apply(model, skin or "fabrica")
		end
		showModel(model, "MODELO 3D PENDENTE DE IMPORTAÇÃO\n(scripts/roblox/export-weapon-models.ts)")
		dName.Text = Format.upper(d.name)
		dSub.Text = Format.upper(Catalog.RarityLabel[d.rarity]) .. " · " .. Format.upper(Catalog.CategoryLabel[d.category])
		dDesc.Text = wi.description or "O jogo original não traz descrição desta arma."
		local offer = Pricing.pistol(id, data.character)
		dOffer.Text = "Como obter no original: " .. Catalog.obtainText(id) .. "\nNo menu: " .. offer.reason
		local st = LoadoutRules.computeStats(id, accIds)
		local f = st and st.final or d
		local ammo = if wi.ammo then wi.ammo .. (if wi.fromName then " (pelo nome)" else "") else "—"
		local rows = {
			{ "DANO", tostring(d.damage) .. (if d.pellets > 1 then " × " .. d.pellets else "") },
			{ "CADÊNCIA", tostring(d.rpm) .. " tiros/min" .. (if d.auto then " · auto" else "") },
			{ "CARREGADOR", tostring(f.mag) .. " / reserva " .. tostring(d.reserve) },
			{ "RECARGA", Format.decimal(f.reload, 2) .. " s" },
			{ "ALCANCE", m(f.range) .. " (máx. " .. m(f.maxRange) .. ")" },
			{ "MUNIÇÃO", ammo },
			{ "TIRO NA CABEÇA", "× " .. Format.decimal(d.headMult, 1) },
			{ "PERFURAÇÃO", if d.pierce > 0 then tostring(d.pierce) .. " alvo(s)" else "—" },
			{ "PREÇO", offerText(offer) },
		}
		for i, r in rows do
			stat(i, r[1], r[2])
		end
		local owns = LoadoutRules.ownsPistol(data, id)
		if LoadoutRules.effectivePistol(data) == id then
			setAction("EQUIPADA", false, "Esta é a sua arma inicial.", nil)
		elseif owns then
			setAction("EQUIPAR", true, "", function()
				request("Equip", { kind = "pistol", id = id }, d.name .. " equipada.")
			end)
		elseif offer.status == "buy" then
			local can = (data.currency or 0) >= (offer.price or math.huge)
			setAction("COMPRAR · " .. offerText(offer), can, if can then "" else "Saldo insuficiente.", function()
				Kit.confirm({ title = "COMPRAR " .. Format.upper(d.name), body = "Pagar " .. offerText(offer) .. "? A compra é permanente.", confirm = "COMPRAR", onResult = function(yes)
					if yes then
						request("BuyItem", { kind = "pistol", id = id }, d.name .. " comprada.")
					end
				end })
			end)
		else
			setAction(offerText(offer), false, offer.reason, nil)
		end
	end

	-- ------------------------------------------------------------------ corpo a corpo
	local function renderMelee(data: any)
		local equipped = LoadoutRules.effectiveMelee(data)
		selected.melee = selected.melee or equipped
		local i = 0
		for _, cat in Melee.CategoryOrder do
			i += 1
			Kit.text(Format.upper(Melee.CategoryLabel[cat]), "label", { TextSize = 14, TextColor3 = C.TextDim, Size = UDim2.new(1, 0, 0, 26), AutomaticSize = Enum.AutomaticSize.None, LayoutOrder = i, Parent = listPane })
			for _, id in Melee.Order do
				local def = Melee.get(id) :: any
				if def.category == cat then
					i += 1
					local owns = LoadoutRules.ownsMelee(data, id)
					local offer = Pricing.melee(id)
					local right = if id == equipped then "EQUIPADA" elseif owns then "POSSUÍDA" else offerText(offer)
					listCard(i, def.name, STYLE_LABEL[def.style] or def.style, right, nil, id == selected.melee, if id == equipped then "equipped" elseif owns then "owned" else nil, function()
						selected.melee = id
						renderAll()
					end, "Item_" .. id)
				end
			end
		end
		local id = selected.melee :: string
		local def = Melee.get(id) :: any
		showModel(MeleeModels.get(id), "")
		dName.Text = Format.upper(def.name)
		dSub.Text = Format.upper(Melee.CategoryLabel[def.category]) .. " · " .. Format.upper(STYLE_LABEL[def.style] or def.style)
		dDesc.Text = def.description
		dOffer.Text = if def.original then "Arma corpo a corpo do jogo original." else "Nova nesta migração · valores em PROPOSTA DE BALANCEAMENTO (revisar com o combate)."
		local rows = {
			{ "DANO", tostring(def.damage) },
			{ "ALCANCE", m(def.range) },
			{ "INTERVALO", Format.decimal(def.cooldown, 2) .. " s" },
			{ "DANO/SEGUNDO", Format.decimal(Melee.dps(def), 0) },
			{ "ABERTURA", "±" .. tostring(def.arc) .. "°" },
			{ "ALVOS/GOLPE", tostring(def.maxTargets) },
			{ "ATORDOAMENTO", if def.stagger > 0 then Format.decimal(def.stagger, 2) .. " s" else "—" },
			{ "EMPURRÃO", if def.knockback > 0 then Format.decimal(def.knockback, 1) .. " m/s" else "—" },
			{ "PREÇO", offerText(Pricing.melee(id)) },
		}
		for k, r in rows do
			stat(k, r[1], r[2])
		end
		local owns = LoadoutRules.ownsMelee(data, id)
		local offer = Pricing.melee(id)
		if equipped == id then
			setAction("EQUIPADA", false, "", nil)
		elseif owns then
			setAction("EQUIPAR", true, "", function()
				request("Equip", { kind = "melee", id = id }, def.name .. " equipada.")
			end)
		elseif offer.status == "buy" then
			local can = (data.currency or 0) >= (offer.price or math.huge)
			setAction("COMPRAR · " .. offerText(offer), can, if can then "" else "Saldo insuficiente.", function()
				Kit.confirm({ title = "COMPRAR " .. Format.upper(def.name), body = "Pagar " .. offerText(offer) .. "? A compra é permanente.", confirm = "COMPRAR", onResult = function(yes)
					if yes then
						request("BuyItem", { kind = "melee", id = id }, def.name .. " comprada.")
					end
				end })
			end)
		else
			setAction(offerText(offer), false, offer.reason .. " (Config/Economy.lua MeleePrices)", nil)
		end
	end

	-- ------------------------------------------------------------------ acessórios
	local STAT_ROWS = {
		{ "mag", "CARREGADOR", 0, true },
		{ "reload", "RECARGA (s)", 2, false },
		{ "recoil", "RECUO VERTICAL", 2, false },
		{ "recoilH", "RECUO LATERAL", 2, false },
		{ "spread", "DISPERSÃO", 3, false },
		{ "adsSpread", "DISPERSÃO MIRANDO", 4, false },
		{ "range", "ALCANCE (m)", 1, true },
		{ "maxRange", "ALCANCE MÁX. (m)", 1, true },
		{ "adsFov", "ZOOM DA MIRA (FOV)", 2, false },
	}

	local function renderAccessories(data: any)
		-- lista: armas que aceitam acessórios (as possuídas primeiro)
		local weapons = {}
		for _, id in LoadoutRules.pistolIds() do
			if #LoadoutRules.compatibleAccessories(id) > 0 then
				table.insert(weapons, id)
			end
		end
		table.sort(weapons, function(a, b)
			local oa, ob = LoadoutRules.ownsPistol(data, a), LoadoutRules.ownsPistol(data, b)
			if oa ~= ob then
				return oa
			end
			return a < b
		end)
		local eq = LoadoutRules.effectivePistol(data)
		if not selected.accWeapon then
			selected.accWeapon = if table.find(weapons, eq) then eq else weapons[1]
		end
		for i, id in weapons do
			local d = Catalog.weapon(id)
			local owns = LoadoutRules.ownsPistol(data, id)
			local mounted = LoadoutRules.mountedAccessories(data, id)
			local n = 0
			for _ in mounted do
				n += 1
			end
			listCard(i, d.name, string.format("%d acessório(s) compatível(is) · %d montado(s)", #LoadoutRules.compatibleAccessories(id), n), if owns then "POSSUÍDA" else "NÃO POSSUÍDA", d.rarity, id == selected.accWeapon, if owns then "owned" else nil, function()
				selected.accWeapon = id
				renderAll()
			end, "Item_" .. id)
		end
		local wid = selected.accWeapon :: string
		local d = Catalog.weapon(wid)
		local ownsWeapon = LoadoutRules.ownsPistol(data, wid)
		local mounted = LoadoutRules.mountedAccessories(data, wid)
		local accIds = {}
		for _, a in mounted do
			table.insert(accIds, a)
		end
		local model = WeaponModels.get(wid)
		if model then
			for _, a in accIds do
				local acc = Accessories.get(a)
				local part = acc and WeaponModels.accessory(acc.modelPart)
				local mount = acc and model:FindFirstChild("Mount_" .. acc.slot, true)
				if part and mount and mount:IsA("Attachment") then
					part:PivotTo(mount.WorldCFrame)
					part.Parent = model
				end
			end
		end
		showModel(model, "MODELO 3D PENDENTE DE IMPORTAÇÃO\nOs acessórios aparecem montados quando a arma e as peças forem importadas.")
		dName.Text = Format.upper(d.name)
		dSub.Text = "ACESSÓRIOS"
		dDesc.Text = "Um acessório por encaixe (mira, cano, carregador). Toda vantagem tem uma contrapartida e os limites de balanceamento valem para a soma de todos."
		dOffer.Text = if ownsWeapon then "" else "Você ainda não possui esta arma: compre/obtenha a arma para montar acessórios nela."
		-- comparação de atributos
		local st = LoadoutRules.computeStats(wid, accIds)
		statsBox.Visible = false
		accBox.Visible = true
		Kit.clear(accBox)
		local cmp = Kit.frame({ Size = UDim2.new(1, -8, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = 1, Parent = accBox })
		local cg = Kit.new("UIGridLayout", { CellSize = UDim2.new(1 / 3, -8, 0, 46), CellPadding = UDim2.fromOffset(8, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = cmp })
		local _c = cg
		for i, r in STAT_ROWS do
			local key, label, places, higherBetter = r[1], r[2], r[3], r[4]
			local b, f = st.base[key], st.final[key]
			local diff = f - b
			local good = if diff == 0 then 0 elseif (diff > 0) == higherBetter then 1 else -1
			local cell = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0.3, LayoutOrder = i, Parent = cmp })
			Kit.pad(cell, 4, 10)
			Kit.text(label, "small", { TextSize = 12, Size = UDim2.new(1, 0, 0, 16), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = cell })
			local txt = if diff == 0 then Format.decimal(b, places) else Format.decimal(b, places) .. " → " .. Format.decimal(f, places)
			Kit.text(txt, "label", { TextSize = 16, TextColor3 = if good == 0 then C.Text elseif good > 0 then C.Ok else C.Danger, Position = UDim2.fromOffset(0, 16), Size = UDim2.new(1, 0, 0, 22), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = cell })
		end
		if st.final.suppressed ~= st.base.suppressed then
			Kit.text("Disparo suprimido: estampido e clarão menores (só apresentação).", "small", { LayoutOrder = 2, Parent = accBox })
		end
		-- encaixes
		local order = 3
		for _, slot in Accessories.SlotOrder do
			local options = {}
			for _, aid in LoadoutRules.compatibleAccessories(wid) do
				local a = Accessories.get(aid) :: any
				if a.slot == slot then
					table.insert(options, a)
				end
			end
			if #options == 0 then
				continue
			end
			order += 1
			Kit.text(Format.upper(Accessories.SlotLabel[slot]), "label", { TextColor3 = C.TextDim, TextSize = 15, LayoutOrder = order, Parent = accBox })
			for _, a in options do
				order += 1
				local row = Kit.frame({ BackgroundColor3 = C.PanelHi, BackgroundTransparency = 0.35, Size = UDim2.new(1, -8, 0, 64), LayoutOrder = order, Parent = accBox })
				Kit.pad(row, 8, 12)
				local isOn = mounted[slot] == a.id
				Kit.text(Format.upper(a.name) .. (if isOn then "  · MONTADO" else ""), "label", { TextSize = 17, TextColor3 = if isOn then C.Accent else C.Text, Size = UDim2.new(1, -200, 0, 22), AutomaticSize = Enum.AutomaticSize.None, TextWrapped = false, Parent = row })
				Kit.text(a.description, "small", { Position = UDim2.fromOffset(0, 24), Size = UDim2.new(1, -200, 0, 30), AutomaticSize = Enum.AutomaticSize.None, Parent = row })
				local owns = LoadoutRules.ownsAccessory(data, a.id)
				local offer = Pricing.accessory(a.id)
				local text, enabled, cb
				if isOn then
					text, enabled = "REMOVER", true
					cb = function()
						request("Equip", { kind = "accessory", weapon = wid, slot = slot }, a.name .. " removido.")
					end
				elseif owns then
					text, enabled = "MONTAR", ownsWeapon
					cb = function()
						request("Equip", { kind = "accessory", weapon = wid, slot = slot, id = a.id }, a.name .. " montado.")
					end
				elseif offer.status == "buy" then
					text, enabled = "COMPRAR · " .. offerText(offer), (data.currency or 0) >= (offer.price or math.huge)
					cb = function()
						Kit.confirm({ title = "COMPRAR " .. Format.upper(a.name), body = "Pagar " .. offerText(offer) .. "? O acessório fica disponível para todas as armas compatíveis.", confirm = "COMPRAR", onResult = function(yes)
							if yes then
								request("BuyItem", { kind = "accessory", id = a.id }, a.name .. " comprado.")
							end
						end })
					end
				else
					text, enabled = offerText(offer), false
				end
				local b = Kit.button({ text = text, name = "Acc_" .. a.id, style = if isOn then "ghost" else "primary", size = UDim2.fromOffset(190, 42), textSize = 15, disabled = not enabled, parent = row, onClick = function()
					if cb then
						cb()
					end
				end })
				b.frame.AnchorPoint = Vector2.new(1, 0.5)
				b.frame.Position = UDim2.new(1, 0, 0.5, 0)
			end
		end
		setAction("", false, "Preços dos acessórios: Config/Economy.lua (AccessoryPrices). Sem preço definido, o acessório fica indisponível.", nil)
		actionBtn.frame.Visible = false
	end

	renderAll = function()
		local data = State.profile
		if not data then
			return
		end
		for id, b in survivorButtons do
			b.setSelected(id == data.character)
		end
		Kit.clear(listPane)
		for _, c in statsBox:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		statsBox.Visible = true
		accBox.Visible = false
		actionBtn.frame.Visible = true
		if tab == "pistol" then
			renderPistols(data)
		elseif tab == "melee" then
			renderMelee(data)
		else
			renderAccessories(data)
		end
	end

	State.ProfileChanged:Connect(function()
		if ctx.Router.current() == "Loadout" then
			renderAll()
		end
	end)

	return {
		frame = frame,
		title = "PERSONALIZAR LAYOUT",
		onShow = function()
			renderAll()
		end,
	}
end
