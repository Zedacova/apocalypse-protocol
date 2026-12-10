--!strict
-- Validação das caixas e decisão de quais modalidades de compra podem ser habilitadas.

local Shared = script.Parent.Parent
local Crates = require(Shared.Config.Crates)
local Skins = require(Shared.Config.Skins)
local Products = require(Shared.Config.Products)
local Economy = require(Shared.Config.Economy)

local CrateRules = {}

CrateRules.TOTAL = 10000 -- 100,00% em pontos-base

export type CrateStatus = {
	visible: boolean,
	oddsValid: boolean,
	oddsProblem: string?,
	currencyEnabled: boolean,
	currencyProblem: string?,
	robuxEnabled: boolean,
	robuxProblem: string?,
	productId: number?,
	currencyIsPaid: boolean,
}

-- Valida as probabilidades: toda recompensa listada tem probabilidade inteira > 0, nada fora da lista,
-- soma exatamente 10000 (100%).
function CrateRules.validateOdds(crate: Crates.CrateDef): (boolean, string?)
	if #crate.contents == 0 then
		return false, "Caixa sem recompensas"
	end
	for _, skinId in crate.contents do
		if not Skins.get(skinId) then
			return false, "Skin desconhecida no conteúdo: " .. tostring(skinId)
		end
	end
	local odds = crate.odds
	if odds == nil then
		return false, "Probabilidades ainda não configuradas"
	end
	local listed: { [string]: boolean } = {}
	for _, skinId in crate.contents do
		listed[skinId] = true
	end
	local sum = 0
	for skinId, bp in odds do
		if not listed[skinId] then
			return false, "Probabilidade para item fora do conteúdo: " .. tostring(skinId)
		end
		if type(bp) ~= "number" or bp <= 0 or bp % 1 ~= 0 then
			return false, "Probabilidade inválida para " .. tostring(skinId)
		end
		sum += bp
	end
	for _, skinId in crate.contents do
		if odds[skinId] == nil then
			return false, "Item sem probabilidade: " .. skinId
		end
	end
	if sum ~= CrateRules.TOTAL then
		return false, string.format("As probabilidades somam %.2f%%, e não 100%%", sum / 100)
	end
	return true, nil
end

-- A moeda do jogo pode ser comprada com Robux? Então ela conta como "paga" para as regras de itens aleatórios.
function CrateRules.currencyIsPaid(): boolean
	if Economy.CurrencyPurchasableWithRobux then
		return true
	end
	for _, p in Products.CurrencyProducts do
		if p.ProductId ~= nil then
			return true
		end
	end
	return false
end

function CrateRules.productId(crate: Crates.CrateDef): number?
	local key = crate.robuxProduct
	if not key then
		return nil
	end
	local p = (Products.DeveloperProducts :: any)[key]
	if p and type(p.ProductId) == "number" and p.ProductId > 0 then
		return p.ProductId
	end
	return nil
end

-- `isStudio`: RunService:IsStudio(). `paidRandomAllowed`: resultado do PolicyService para o jogador
-- (false = restrito ou desconhecido; nunca presumir liberado).
function CrateRules.status(crate: Crates.CrateDef, isStudio: boolean, paidRandomAllowed: boolean): CrateStatus
	local visible = not crate.studioOnly or isStudio
	local oddsValid, oddsProblem = CrateRules.validateOdds(crate)
	local currencyIsPaid = CrateRules.currencyIsPaid()
	local st: CrateStatus = {
		visible = visible,
		oddsValid = oddsValid,
		oddsProblem = oddsProblem,
		currencyEnabled = false,
		currencyProblem = nil,
		robuxEnabled = false,
		robuxProblem = nil,
		productId = CrateRules.productId(crate),
		currencyIsPaid = currencyIsPaid,
	}
	if not visible then
		st.currencyProblem = "Indisponível"
		st.robuxProblem = "Indisponível"
		return st
	end
	-- Pontos
	if not oddsValid then
		st.currencyProblem = oddsProblem
	elseif type(crate.price) ~= "number" or (crate.price :: number) < 0 then
		st.currencyProblem = "Preço em " .. Economy.CurrencyName .. " ainda não configurado"
	elseif currencyIsPaid and not paidRandomAllowed then
		st.currencyProblem = "Itens aleatórios pagos não estão disponíveis na sua conta/região"
	else
		st.currencyEnabled = true
	end
	-- Robux
	if not oddsValid then
		st.robuxProblem = oddsProblem
	elseif st.productId == nil then
		st.robuxProblem = "Produto Robux ainda não cadastrado"
	elseif not paidRandomAllowed then
		st.robuxProblem = "Itens aleatórios pagos não estão disponíveis na sua conta/região"
	else
		st.robuxEnabled = true
	end
	return st
end

-- Sorteio por pontos-base. `roll` é um inteiro em [1, 10000] vindo do Random do SERVIDOR.
function CrateRules.pick(crate: Crates.CrateDef, roll: number): string?
	local odds = crate.odds
	if not odds then
		return nil
	end
	local acc = 0
	for _, skinId in crate.contents do -- ordem fixa: a do conteúdo
		acc += odds[skinId] or 0
		if roll <= acc then
			return skinId
		end
	end
	return nil
end

return CrateRules
