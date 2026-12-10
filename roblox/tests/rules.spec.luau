-- Regras compartilhadas: catálogo, preços, corpo a corpo, acessórios, caixas, configurações, salas, SHA-256.
return function(H)
	local h = H.new()
	local Catalog = h.module("Shared/Catalog")
	local Pricing = h.module("Shared/Rules/Pricing")
	local Melee = h.module("Shared/Config/Melee")
	local LoadoutRules = h.module("Shared/Rules/LoadoutRules")
	local CrateRules = h.module("Shared/Rules/CrateRules")
	local Crates = h.module("Shared/Config/Crates")
	local Skins = h.module("Shared/Config/Skins")
	local SettingsSchema = h.module("Shared/Rules/SettingsSchema")
	local RoomRules = h.module("Shared/Rules/RoomRules")
	local Finishes = h.module("Shared/Generated/Finishes")
	local sha256 = h.module("Server/Util/Sha256")

	H.section("Catálogo e preços")
	H.test("catálogo gerado tem as 63 armas do original", function()
		H.eq(#Catalog.Order, 63, "armas")
	end)
	H.test("equipamento inicial só aceita armas de mão (categoria pistol)", function()
		local list = LoadoutRules.pistolIds()
		H.truthy(#list >= 10, "pistolas")
		for _, id in list do
			H.eq(Catalog.weapon(id).category, "pistol", id)
		end
		for _, id in { "ranger", "wasp", "breacher", "longshot", "grinder", "ak47", "thumper" } do
			H.eq(LoadoutRules.isStartingCategory(id), false, id)
		end
	end)
	H.test("preços derivados do original", function()
		H.eq(Pricing.pistol("warden", "kade").status, "free", "warden")
		local m = Pricing.pistol("marshal", "kade")
		H.eq(m.status, "buy", "marshal status")
		H.eq(m.price, 850, "marshal = preço de parede")
		H.eq(Pricing.pistol("nailer", "kade").price, 450, "pistola de pregos")
		H.eq(Pricing.pistol("revenant", "kade").status, "box_only", "revenant")
		H.eq(Pricing.pistol("sovereign", "kade").status, "box_only", "sovereign")
		H.eq(Pricing.pistol("lodestar", "kade").status, "exclusive", "lodestar p/ kade")
		H.eq(Pricing.pistol("lodestar", "vega").status, "free", "lodestar p/ vega")
		H.eq(Pricing.pistol("wraith", "ossian").status, "free", "wraith p/ ossian")
		H.eq(Pricing.pistol("lancet", "marlow").status, "free", "lancet p/ marlow")
		H.eq(Pricing.pistol("lancet", "kade").status, "box_only", "lancet p/ kade")
		H.eq(Pricing.pistol("ranger", "kade").status, "invalid", "rifle")
	end)
	H.test("preços não definidos no original ficam pendentes", function()
		H.eq(Pricing.melee("faca_combate").status, "free", "faca")
		H.eq(Pricing.melee("machado_incendio").status, "pending", "machado")
		H.eq(Pricing.accessory("supressor").status, "pending", "supressor")
	end)

	H.section("Armas corpo a corpo")
	H.test("cinco categorias, cada uma com arma própria e estilo próprio", function()
		local styles = {}
		for _, cat in Melee.CategoryOrder do
			local found = false
			for _, id in Melee.Order do
				local d = Melee.Items[id]
				if d.category == cat then
					found = true
					H.truthy(styles[d.style] == nil, "estilo repetido " .. d.style)
					styles[d.style] = true
				end
			end
			H.truthy(found, "categoria sem arma: " .. cat)
		end
	end)
	H.test("a faca é a do original e as outras têm DPS entre 84% e 104% dela", function()
		local base = Melee.Items.faca_combate
		H.eq(base.damage, Catalog.MeleeBase.damage, "dano")
		H.eq(base.range, Catalog.MeleeBase.range, "alcance")
		H.eq(base.cooldown, Catalog.MeleeBase.cooldown, "cooldown")
		local ref = Melee.dps(base)
		for _, id in Melee.Order do
			local d = Melee.Items[id]
			local r = Melee.dps(d) / ref
			H.truthy(r >= 0.84 and r <= 1.04, id .. " DPS relativo " .. r)
			local t = d.timing.windup + d.timing.hit + d.timing.recover
			H.truthy(math.abs(t - d.cooldown) < 1e-6, id .. " tempos somam o cooldown")
		end
	end)

	H.section("Acessórios")
	H.test("compatibilidade individual", function()
		H.eq(LoadoutRules.isCompatible("warden", "supressor"), true, "warden+supressor")
		H.eq(LoadoutRules.isCompatible("wraith", "supressor"), false, "wraith já é suprimida")
		H.eq(LoadoutRules.isCompatible("lancet", "carregador_estendido"), false, "lancet já é estendida")
		H.eq(LoadoutRules.isCompatible("drifter", "carregador_estendido"), false, "revólver")
		H.eq(LoadoutRules.isCompatible("ranger", "mira_reflex"), false, "rifle")
	end)
	H.test("atributos com acessórios e limites", function()
		local s = LoadoutRules.computeStats("warden", { "carregador_estendido", "supressor", "mira_reflex" })
		H.eq(s.base.mag, 8, "mag base")
		H.eq(s.final.mag, 12, "mag estendido")
		H.eq(s.final.reserve, s.base.reserve, "munição total não muda")
		H.eq(s.final.damage, s.base.damage, "dano não muda")
		H.eq(s.final.suppressed, true, "suprimida")
		H.truthy(s.final.range < s.base.range, "supressor reduz alcance")
		-- incompatível é ignorado
		local s2 = LoadoutRules.computeStats("drifter", { "carregador_estendido" })
		H.eq(s2.final.mag, s2.base.mag, "revólver sem carregador")
		-- dois acessórios do mesmo encaixe: só o primeiro conta
		local s3 = LoadoutRules.computeStats("warden", { "supressor", "compensador" })
		H.eq(s3.final.spread, s3.base.spread, "compensador ignorado (mesmo encaixe)")
	end)

	H.section("Caixas e probabilidades")
	H.test("caixa sem probabilidades fica pendente e sem compra", function()
		local st = CrateRules.status(Crates.Items.caixa_protocolo, false, true)
		H.eq(st.oddsValid, false, "odds")
		H.eq(st.currencyEnabled, false, "pontos")
		H.eq(st.robuxEnabled, false, "robux")
	end)
	H.test("validação exige soma exata de 100%", function()
		local c = { id = "x", name = "x", description = "", contents = { "azulado", "niquelado" }, odds = { azulado = 5000, niquelado = 4999 }, price = 10 }
		H.eq((CrateRules.validateOdds(c)), false, "99,99%")
		c.odds.niquelado = 5000
		H.eq((CrateRules.validateOdds(c)), true, "100%")
		c.odds.extra = 1
		H.eq((CrateRules.validateOdds(c)), false, "item fora do conteúdo")
		c.odds.extra = nil
		c.odds.niquelado = 4999.5
		H.eq((CrateRules.validateOdds(c)), false, "fração")
	end)
	H.test("sorteio respeita os limites", function()
		local c = Crates.Items.teste_studio
		H.eq(CrateRules.pick(c, 1), "azulado", "1")
		H.eq(CrateRules.pick(c, 2500), "azulado", "2500")
		H.eq(CrateRules.pick(c, 2501), "niquelado", "2501")
		H.eq(CrateRules.pick(c, 10000), "gravado_ouro", "10000")
	end)
	H.test("caixa de teste só existe no Studio", function()
		H.eq(CrateRules.status(Crates.Items.teste_studio, false, true).visible, false, "publicado")
		H.eq(CrateRules.status(Crates.Items.teste_studio, true, true).currencyEnabled, true, "studio")
	end)
	H.test("restrição de itens aleatórios pagos desabilita Robux", function()
		local Products = h.module("Shared/Config/Products")
		Products.DeveloperProducts.caixa_protocolo.ProductId = 123
		local c = table.clone(Crates.Items.caixa_protocolo)
		c.odds = { azulado = 2000, verde_oliva = 2000, deserto = 1500, cementado = 1500, niquelado = 1000, sangue_de_boi = 800, cobre_velho = 600, osso = 400, gravado_ouro = 200 }
		c.price = 100
		H.eq(CrateRules.status(c, false, true).robuxEnabled, true, "liberado")
		local restricted = CrateRules.status(c, false, false)
		H.eq(restricted.robuxEnabled, false, "restrito")
		-- moeda não comprável com Robux: caixa com Pontos continua permitida
		H.eq(restricted.currencyEnabled, true, "pontos sem robux")
		-- se a moeda passar a ser vendida por Robux, a caixa com Pontos também é bloqueada
		local Economy = h.module("Shared/Config/Economy")
		Economy.CurrencyPurchasableWithRobux = true
		H.eq(CrateRules.status(c, false, false).currencyEnabled, false, "pontos comprados com robux")
		Economy.CurrencyPurchasableWithRobux = false
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
	end)
	H.test("toda skin usa acabamentos que existem no original", function()
		for _, id in Skins.Order do
			for region, fin in Skins.Items[id].regions do
				H.truthy(Finishes[fin] ~= nil, id .. "." .. region .. " -> " .. fin)
			end
		end
		for fin, region in Skins.FinishRegion do
			H.truthy(Finishes[fin] ~= nil, "acabamento " .. fin)
			H.truthy(region ~= nil, fin)
		end
	end)

	H.section("Configurações")
	H.test("saneamento de valores do cliente", function()
		local s = SettingsSchema.sanitize({
			audio = { master = 5, music = -1, effects = 0 / 0, weapons = "x" },
			sensitivity = { horizontal = 0.01, vertical = 99, ads = 0.555, invertY = 1 },
			graphics = { quality = 7, fov = 200, showFps = true },
		})
		H.eq(s.audio.master, 1, "master")
		H.eq(s.audio.music, 0, "music")
		H.eq(s.audio.effects, 1, "NaN -> padrão")
		H.eq(s.audio.weapons, 1, "tipo errado -> padrão")
		H.eq(s.sensitivity.horizontal, 0.2, "mín")
		H.eq(s.sensitivity.vertical, 3, "máx")
		H.truthy(math.abs(s.sensitivity.ads - 0.56) < 1e-9, "passo")
		H.eq(s.sensitivity.invertY, false, "booleano estrito")
		H.eq(s.graphics.quality, 2, "qualidade")
		H.eq(s.graphics.fov, 105, "fov")
		local d = SettingsSchema.sanitize(nil)
		H.eq(d.audio.master, 0.8, "padrão do original")
		H.eq(d.graphics.quality, 1, "qualidade padrão do original")
	end)

	H.section("Salas")
	H.test("código normalizado e alfabeto sem ambíguos", function()
		H.eq(RoomRules.normalizeCode("abcd-efgh"), "ABCDEFGH", "normaliza")
		H.eq(RoomRules.normalizeCode("ABCDEFG0"), nil, "zero proibido")
		H.eq(RoomRules.normalizeCode("ABC"), nil, "curto")
		H.eq(RoomRules.normalizeCode(123), nil, "tipo")
	end)
	H.test("senha obrigatória em sala privada", function()
		H.eq((RoomRules.validatePassword("", "private")), false, "privada sem senha")
		H.eq((RoomRules.validatePassword("", "public")), true, "pública aberta")
		H.eq((RoomRules.validatePassword("abc", "public")), false, "curta")
		H.eq((RoomRules.validatePassword("abcd", "private")), true, "ok")
	end)

	H.section("SHA-256")
	H.test("vetores de teste do FIPS 180-4", function()
		H.eq(sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "vazio")
		H.eq(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "abc")
		H.eq(
			sha256("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
			"248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
			"448 bits"
		)
	end)
end
