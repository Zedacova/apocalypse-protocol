-- Equipamento inicial e skins: compras, propriedade, equipar, acessórios, sobrevivente, persistência.
local World = require("./world")

return function(H)
	H.section("Equipamento inicial (LoadoutService)")
	local h = H.new()
	local Economy = h.module("Shared/Config/Economy")

	local function setup(currency)
		local w = World.new(H, h)
		local a = w.server("A")
		local p, profile = a.join(100)
		profile.data.currency = currency or 0
		return w, a, p, profile
	end

	H.test("comprar pistola valida saldo no servidor", function()
		local _, a, p, profile = setup(500)
		local r = a.loadout:buy(p, "pistol", "marshal")
		H.eq(r.err, "insufficient_funds", "sem saldo")
		profile.data.currency = 1000
		r = a.loadout:buy(p, "pistol", "marshal")
		H.eq(r.ok, true, "comprou")
		H.eq(profile.data.currency, 150, "descontou 850")
		H.eq(profile.data.owned.pistols.marshal, true, "no inventário")
		H.eq(profile.data.purchaseLog[#profile.data.purchaseLog].id, "marshal", "registrada")
	end)

	H.test("compra repetida não cobra de novo", function()
		local _, a, p, profile = setup(5000)
		a.loadout:buy(p, "pistol", "marshal")
		local r = a.loadout:buy(p, "pistol", "marshal")
		H.eq(r.err, "already_owned", "já possui")
		H.eq(profile.data.currency, 4150, "cobrou uma vez")
	end)

	H.test("itens que não estão à venda", function()
		local _, a, p = setup(1e6)
		H.eq(a.loadout:buy(p, "pistol", "sovereign").err, "not_for_sale", "caixa misteriosa")
		H.eq(a.loadout:buy(p, "pistol", "wraith").err, "exclusive", "exclusiva do Ossian")
		H.eq(a.loadout:buy(p, "pistol", "warden").err, "already_owned", "grátis")
		H.eq(a.loadout:buy(p, "pistol", "ranger").err, "bad_request", "rifle")
		H.eq(a.loadout:buy(p, "melee", "machado_incendio").err, "price_pending", "preço pendente")
		H.eq(a.loadout:buy(p, "accessory", "supressor").err, "price_pending", "preço pendente")
		H.eq(a.loadout:buy(p, "hack", "x").err, "bad_request", "tipo")
	end)

	H.test("comprar e equipar corpo a corpo e acessório (preços configurados)", function()
		local _, a, p, profile = setup(10000)
		Economy.MeleePrices.machado_incendio = 2000
		Economy.AccessoryPrices.supressor = 1500
		H.eq(a.loadout:equipMelee(p, "machado_incendio").err, "not_owned", "antes da compra")
		H.eq(a.loadout:buy(p, "melee", "machado_incendio").ok, true, "machado")
		H.eq(a.loadout:equipMelee(p, "machado_incendio").ok, true, "equipou")
		H.eq(profile.data.loadout.melee, "machado_incendio", "salvo no loadout")
		H.eq(a.loadout:buy(p, "accessory", "supressor").ok, true, "supressor")
		H.eq(a.loadout:equipAccessory(p, "wraith", "Muzzle", "supressor").err, "incompatible", "wraith")
		H.eq(a.loadout:equipAccessory(p, "warden", "Optic", "supressor").err, "bad_request", "encaixe errado")
		H.eq(a.loadout:equipAccessory(p, "warden", "Muzzle", "supressor").ok, true, "warden")
		H.eq(profile.data.loadout.attachments.warden.Muzzle, "supressor", "montado")
		H.eq(a.loadout:equipAccessory(p, "warden", "Muzzle", nil).ok, true, "desequipar")
		H.eq(profile.data.loadout.attachments.warden, nil, "removido")
		H.eq(profile.data.currency, 6500, "saldo")
		Economy.MeleePrices.machado_incendio = nil
		Economy.AccessoryPrices.supressor = nil
	end)

	H.test("equipar pistola: propriedade e sobrevivente", function()
		local _, a, p, profile = setup(0)
		H.eq(a.loadout:equipPistol(p, "marshal").err, "not_owned", "não comprada")
		H.eq(a.loadout:equipPistol(p, "warden").ok, true, "padrão")
		H.eq(a.loadout:equipPistol(p, "wraith").err, "exclusive", "do Ossian")
		H.eq(a.loadout:setCharacter(p, "ossian").ok, true, "vira Ossian")
		H.eq(a.loadout:equipPistol(p, "wraith").ok, true, "agora pode")
		H.eq(a.loadout:setCharacter(p, "kade").ok, true, "vira Kade")
		H.eq(profile.data.loadout.pistol, "warden", "arma inicial do Kade (Warden)")
		H.eq(a.loadout:setCharacter(p, "zumbi").err, "bad_request", "inválido")
	end)

	H.test("equipamento persiste entre servidores", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		local p, profile = a.join(200)
		profile.data.currency = 900
		a.loadout:buy(p, "pistol", "marshal")
		a.loadout:equipPistol(p, "marshal")
		a.leave(p)
		local _, again = b.join(200)
		H.eq(again.data.owned.pistols.marshal, true, "possui")
		H.eq(again.data.loadout.pistol, "marshal", "equipada")
		H.eq(again.data.currency, 50, "saldo")
	end)

	H.test("equipamento efetivo entregue à partida", function()
		local _, a, p, profile = setup(0)
		profile.data.loadout.attachments.lodestar = { Optic = "mira_reflex" } -- incompatível com revólver
		local lo = a.loadout:matchLoadout(profile)
		H.eq(lo.pistol, "lodestar", "pistola")
		H.eq(lo.accessories.Optic, nil, "incompatível não vai para a partida")
		H.eq(lo.melee, "faca_combate", "faca")
	end)

	H.section("Skins (SkinService)")
	H.test("equipar skin exige posse; padrão sempre disponível", function()
		local _, a, p, profile = setup(0)
		H.eq(a.skins:equip(p, "warden", "niquelado").err, "not_owned", "sem a skin")
		profile.data.skins.owned.niquelado = 1
		H.eq(a.skins:equip(p, "warden", "niquelado").ok, true, "equipou")
		H.eq(a.skins:equip(p, "ak47", "niquelado").ok, true, "individual por arma")
		H.eq(profile.data.skins.equipped.warden, "niquelado", "warden")
		H.eq(a.skins:equip(p, "warden", "fabrica").ok, true, "volta ao padrão")
		H.eq(profile.data.skins.equipped.warden, nil, "padrão não ocupa espaço")
		H.eq(profile.data.skins.equipped.ak47, "niquelado", "ak47 mantém")
		H.eq(a.skins:equip(p, "naoexiste", "fabrica").err, "bad_request", "arma inválida")
	end)

	H.test("skin não altera atributos de jogo", function()
		local SkinRules = h.module("Shared/Rules/SkinRules")
		local Catalog = h.module("Shared/Catalog")
		local before = table.clone(Catalog.weapon("warden"))
		local a = SkinRules.partAppearance("gravado_ouro", "blued", "Metal", nil)
		H.truthy(a ~= nil, "aparência")
		for k, v in before do
			H.eq(Catalog.weapon("warden")[k], v, k)
		end
	end)

	H.test("skin sobre peças importadas: região trocada, acabamento próprio, lente e mira intocadas", function()
		local roblox = require("@lune/roblox")
		local SkinRules = h.module("Shared/Rules/SkinRules")
		local model = roblox.Instance.new("Model")
		local function part(name, finish, region, color, metal, rough)
			local p = roblox.Instance.new("Part")
			p.Name = name
			p:SetAttribute("Finish", finish)
			p:SetAttribute("SkinRegion", region)
			if color then
				p:SetAttribute("BaseColor", color)
				p:SetAttribute("BaseMetal", metal)
				p:SetAttribute("BaseRough", rough)
			end
			p.Material = roblox.Enum.Material.Glass
			p.Parent = model
			return p
		end
		-- acabamento próprio de arma (como "mFrame" do Marshal): polímero, sem entrada em Generated/Finishes
		local frame = part("body__mFrame__1", "mFrame", "Polimero", "#76664a", 0.05, 0.64)
		local slide = part("slide__blued__1", "blued", "Metal")
		local lens = part("body__lens__1", "lens", "Optica")
		local dot = part("body__reticle__1", "reticle", "Brilho", "#ff2a1a", 0, 1)
		dot.Material = roblox.Enum.Material.Neon
		local n = SkinRules.apply(model, "fabrica")
		H.eq(n, 2, "só as peças com região de skin")
		H.eq(frame.Material, roblox.Enum.Material.SmoothPlastic, "polímero próprio não vira metal")
		H.eq(frame.Color:ToHex():lower(), "76664a", "cor original do acabamento próprio")
		H.eq(slide.Material, roblox.Enum.Material.Metal, "aço oxidado")
		H.eq(lens.Material, roblox.Enum.Material.Glass, "lente intocada")
		H.eq(dot.Material, roblox.Enum.Material.Neon, "mira luminosa intocada")
		local gold = SkinRules.partAppearance("gravado_ouro", "blued", "Metal", nil)
		SkinRules.apply(model, "gravado_ouro")
		H.truthy(gold ~= nil and slide.Color == gold.Color, "região Metal recebe o acabamento da skin")
	end)

	H.section("Configurações (SettingsService)")
	H.test("salvar configurações saneadas", function()
		local _, a, p, profile = setup(0)
		local r = a.settings:save(p, { audio = { master = 0.5 }, graphics = { quality = -1 } })
		H.eq(r.ok, true, "ok")
		H.eq(profile.data.settings.audio.master, 0.5, "master")
		H.eq(profile.data.settings.graphics.quality, -1, "ultra desempenho")
		H.eq(profile.data.settings.audio.music, 0.7, "resto padrão")
	end)
end
