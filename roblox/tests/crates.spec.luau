-- Caixas (compra com Pontos, abertura no servidor, política) e recibos Robux (ProcessReceipt).
local World = require("./world")

return function(H)
	H.section("Caixas (CrateService)")
	local h = H.new()
	local Products = h.module("Shared/Config/Products")
	local Crates = h.module("Shared/Config/Crates")

	H.test("caixa pendente: status mostra recompensas e bloqueia compras", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local p = a.join(1)
		local st = a.crates:status(p)
		H.eq(#st.crates, 1, "só a caixa real fora do Studio")
		local c = st.crates[1]
		H.eq(c.id, "caixa_protocolo", "id")
		H.eq(#c.contents, 9, "recompensas listadas antes da compra")
		H.eq(c.oddsValid, false, "probabilidades pendentes")
		H.eq(c.contents[1].odds, nil, "nenhuma probabilidade inventada")
		H.eq(a.crates:buyWithCurrency(p, "caixa_protocolo").err, "crate_disabled", "Pontos")
		H.eq(a.crates:promptRobux(p, "caixa_protocolo").err, "crate_disabled", "Robux")
		H.eq(a.crates:buyWithCurrency(p, "teste_studio").err, "bad_request", "caixa do Studio fora do Studio")
	end)

	H.test("Studio: comprar, abrir e receber a skin sorteada pelo servidor", function()
		local w = World.new(H, h)
		local a = w.server("A", { isStudio = true })
		local p, profile = a.join(2)
		H.eq(a.crates:open(p, "teste_studio").err, "no_crate", "sem caixa")
		H.eq(a.crates:buyWithCurrency(p, "teste_studio").ok, true, "comprou (preço 0)")
		H.eq(profile.data.crates.teste_studio, 1, "no inventário")
		local r = a.crates:open(p, "teste_studio")
		H.eq(r.ok, true, "abriu")
		H.truthy(table.find(Crates.Items.teste_studio.contents, r.skin) ~= nil, "skin do conteúdo")
		H.eq(profile.data.skins.owned[r.skin], 1, "concedida")
		H.eq(profile.data.crates.teste_studio, nil, "consumida")
		H.eq(r.duplicate, false, "primeira cópia")
	end)

	H.test("distribuição do sorteio segue as probabilidades", function()
		local w = World.new(H, h)
		local a = w.server("A", { isStudio = true })
		local p, profile = a.join(3)
		local counts = {}
		local N = 4000
		for _ = 1, N do
			profile.data.crates.teste_studio = 1
			local r = a.crates:open(p, "teste_studio")
			counts[r.skin] = (counts[r.skin] or 0) + 1
		end
		for _, id in Crates.Items.teste_studio.contents do
			local f = (counts[id] or 0) / N
			H.truthy(f > 0.22 and f < 0.28, id .. " ~25% (" .. f .. ")")
		end
	end)

	H.test("política: jogador restrito não compra itens aleatórios com Robux", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local p = a.join(4)
		local crate = Crates.Items.caixa_protocolo
		crate.odds = { azulado = 2000, verde_oliva = 2000, deserto = 1500, cementado = 1500, niquelado = 1000, sangue_de_boi = 800, cobre_velho = 600, osso = 400, gravado_ouro = 200 }
		Products.DeveloperProducts.caixa_protocolo.ProductId = 555
		a.policyRestricted = true
		H.eq(a.crates:promptRobux(p, "caixa_protocolo").err, "crate_disabled", "restrito")
		H.eq(#a.prompts, 0, "nenhuma janela de compra")
		a.crates.policyCache = {}
		a.policyRestricted = false
		H.eq(a.crates:promptRobux(p, "caixa_protocolo").ok, true, "liberado")
		H.eq(a.prompts[1][2], 555, "ProductId real")
		local st = a.crates:status(p)
		H.eq(st.crates[1].robuxPrice, 99, "preço lido do produto")
		H.eq(st.crates[1].contents[9].odds, 200, "probabilidade numérica exibida")
		crate.odds = nil
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
	end)

	H.test("falha ao consultar a política = restrito", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local p = a.join(5)
		a.crates.getPolicy = function()
			return false, nil
		end
		H.eq(a.crates:paidRandomAllowed(p), false, "na dúvida, não")
	end)

	H.section("Recibos Robux (PurchaseService)")
	local function receipt(userId, purchaseId, productId)
		return { PlayerId = userId, PurchaseId = purchaseId, ProductId = productId, CurrencySpent = 99 }
	end

	H.test("produto sem configuração não é concedido", function()
		local w = World.new(H, h)
		local a = w.server("A")
		a.join(10)
		H.eq(a.purchases:processReceipt(receipt(10, "R1", 777)), "NotProcessedYet", "desconhecido")
	end)

	H.test("concede uma vez; recibo repetido não duplica", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local _, profile = a.join(11)
		Products.DeveloperProducts.caixa_protocolo.ProductId = 777
		H.eq(a.purchases:processReceipt(receipt(11, "R2", 777)), "PurchaseGranted", "concedido")
		H.eq(profile.data.crates.caixa_protocolo, 1, "caixa no inventário")
		H.eq(a.purchases:processReceipt(receipt(11, "R2", 777)), "PurchaseGranted", "repetido")
		H.eq(profile.data.crates.caixa_protocolo, 1, "sem duplicar")
		local raw = w.backends.player.values["player_11"].v
		H.eq(raw.data.crates.caixa_protocolo, 1, "salvo junto com o recibo")
		H.truthy(raw.meta.receipts.R2 ~= nil, "recibo gravado")
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
	end)

	H.test("recibo repetido em outro servidor também não duplica", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		local pa = a.join(12)
		Products.DeveloperProducts.caixa_protocolo.ProductId = 777
		a.purchases:processReceipt(receipt(12, "R3", 777))
		a.leave(pa)
		local _, profile = b.join(12)
		H.eq(b.purchases:processReceipt(receipt(12, "R3", 777)), "PurchaseGranted", "já processado")
		H.eq(profile.data.crates.caixa_protocolo, 1, "uma caixa")
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
	end)

	H.test("falha ao salvar desfaz a concessão (NotProcessedYet)", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local p, profile = a.join(13)
		Products.DeveloperProducts.caixa_protocolo.ProductId = 777
		local realSave = a.data.save
		a.data.save = function()
			return false
		end
		H.eq(a.purchases:processReceipt(receipt(13, "R4", 777)), "NotProcessedYet", "não processado")
		H.eq(profile.data.crates.caixa_protocolo, nil, "desfeito")
		H.eq(profile.meta.receipts.R4, nil, "recibo não marcado")
		a.data.save = realSave
		H.eq(a.purchases:processReceipt(receipt(13, "R4", 777)), "PurchaseGranted", "nova tentativa")
		H.eq(profile.data.crates.caixa_protocolo, 1, "concedido uma vez")
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
		local _ = p
	end)

	H.test("jogador fora do servidor: NotProcessedYet", function()
		local w = World.new(H, h)
		local a = w.server("A")
		Products.DeveloperProducts.caixa_protocolo.ProductId = 777
		H.eq(a.purchases:processReceipt(receipt(999, "R5", 777)), "NotProcessedYet", "ausente")
		Products.DeveloperProducts.caixa_protocolo.ProductId = nil
	end)
end
