--!strict
-- Produtos de desenvolvedor (Developer Products) do Roblox.
--
-- NÃO invente IDs: crie os produtos no Creator Dashboard (Monetização > Produtos de desenvolvedor) e cole aqui
-- o ID numérico de cada um. Enquanto um ID for nil, a compra correspondente fica DESABILITADA na interface e
-- recusada no servidor. O preço em Robux é o definido no painel; o menu lê o preço real com
-- MarketplaceService:GetProductInfo, nunca de um valor fixo no código.

local Products = {}

-- chave lógica -> { ProductId, o que concede }
Products.DeveloperProducts = {
	caixa_protocolo = { ProductId = nil :: number?, grant = { kind = "crate", id = "caixa_protocolo", amount = 1 } },
}

-- Produtos que vendem a moeda do jogo (Pontos) por Robux. Nenhum existe hoje. Se algum for criado, as caixas
-- pagas com Pontos passam automaticamente a exigir a liberação de itens aleatórios pagos (Rules/CrateRules.lua).
Products.CurrencyProducts = {} :: { [string]: { ProductId: number?, amount: number } }

return Products
