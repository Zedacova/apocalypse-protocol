--!strict
-- Configuração CENTRALIZADA da economia persistente da versão Roblox.
--
-- O jogo original só tem a economia DENTRO da partida (src/shared/constants.ts POINTS: pontos por acerto, abate,
-- rodada...). A moeda persistente usa o mesmo nome ("Pontos") e os preços abaixo saem SÓ de valores que já
-- existem no original (preço de parede, `wallCost`). Tudo o que o original não define fica `nil` = PENDENTE:
-- o item aparece na interface, mas o servidor recusa a compra até alguém configurar o valor aqui.

local Economy = {}

Economy.CurrencyName = "Pontos"

-- Saldo de uma conta nova. O original não define saldo persistente inicial: 0.
Economy.StartingBalance = 0

-- Teto de segurança contra estouro/erros de concessão.
Economy.MaxBalance = 1_000_000_000

-- Conversão dos pontos ganhos numa partida para a carteira persistente.
-- PENDENTE: o original não converte pontos de partida em moeda permanente. Enquanto `Rate` for nil, nada é
-- creditado. A concessão em si (servidor da partida → DataService, com esta taxa e teto) ainda NÃO existe: ela
-- será escrita junto com a migração do gameplay, que é quem conhece os pontos reais de cada partida.
Economy.MatchConversion = {
	Rate = nil :: number?, -- ex.: 0.1 = 10% dos pontos da partida
	MaxPerMatch = nil :: number?,
}

-- Preços em Pontos. Regras de resolução (Rules/Pricing.lua):
--  * Pistolas: arma inicial padrão = grátis; arma inicial do sobrevivente escolhido = grátis; com preço de parede
--    no original (wallCost) e vendável na parede = esse preço; caixa misteriosa/exclusivas = não vendável.
--  * Overrides abaixo substituem o preço derivado (use para ajustar sem mexer no catálogo).
Economy.PistolPriceOverrides = {} :: { [string]: number }

-- Armas corpo a corpo, acessórios e caixas: o original não tem preço para eles. PENDENTE (nil) até configurar.
Economy.MeleePrices = {
	faca_combate = 0, -- a faca do jogo original (V), sempre disponível
	machado_incendio = nil,
	taco_beisebol = nil,
	facao_mato = nil,
	frigideira_ferro = nil,
} :: { [string]: number? }

Economy.AccessoryPrices = {
	mira_reflex = nil,
	mira_microdot = nil,
	supressor = nil,
	compensador = nil,
	carregador_estendido = nil,
} :: { [string]: number? }

-- Se a moeda puder ser comprada com Robux (produto de moeda em Config/Products.lua ou esta flag), as caixas pagas
-- com Pontos também seguem as regras de itens aleatórios pagos (PolicyService). Ver Rules/CrateRules.lua.
Economy.CurrencyPurchasableWithRobux = false

return Economy
