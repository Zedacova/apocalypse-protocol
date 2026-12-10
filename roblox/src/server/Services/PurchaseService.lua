--!strict
-- Processamento de compras com Robux (Developer Products) pelo callback MarketplaceService.ProcessReceipt.
--
--  * A recompensa só é concedida AQUI, nunca ao fechar a janela de compra (PromptProductPurchaseFinished).
--  * Cada PurchaseId é gravado no perfil junto com a recompensa, no mesmo salvamento: um recibo repetido
--    (o Roblox reenvia até receber PurchaseGranted) nunca concede duas vezes.
--  * Se o jogador não está neste servidor, o perfil não carregou ou o salvamento falhou, a concessão é desfeita
--    e devolvemos NotProcessedYet: o Roblox tenta de novo depois (ex.: quando o jogador voltar).

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Products = require(Shared.Config.Products)
local Crates = require(Shared.Config.Crates)
local Economy = require(Shared.Config.Economy)

local PurchaseService = {}
PurchaseService.__index = PurchaseService

type Deps = {
	data: any,
	getPlayer: (userId: number) -> any?,
	now: () -> number,
	wait: (number) -> (),
	decision: { Granted: any, NotProcessed: any }, -- Enum.ProductPurchaseDecision
	log: ((string) -> ())?,
}

function PurchaseService.new(deps: Deps)
	return setmetatable({
		data = deps.data,
		getPlayer = deps.getPlayer,
		now = deps.now,
		wait = deps.wait,
		decision = deps.decision,
		log = deps.log or warn,
	}, PurchaseService)
end

-- Produto configurado para este ProductId (nil = desconhecido/não configurado).
function PurchaseService.productFor(productId: number)
	for key, p in Products.DeveloperProducts do
		if p.ProductId == productId then
			return key, p.grant
		end
	end
	for key, p in Products.CurrencyProducts do
		if p.ProductId == productId then
			return key, { kind = "currency", amount = p.amount }
		end
	end
	return nil, nil
end

-- Aplica a concessão e devolve uma função que a desfaz (para quando o salvamento falhar).
local function applyGrant(data: any, grant: any): (() -> ())?
	if grant.kind == "crate" and Crates.get(grant.id) and type(grant.amount) == "number" and grant.amount > 0 then
		local before = data.crates[grant.id]
		data.crates[grant.id] = (before or 0) + grant.amount
		return function()
			data.crates[grant.id] = before
		end
	elseif grant.kind == "currency" and type(grant.amount) == "number" and grant.amount > 0 then
		local before = data.currency
		data.currency = math.min(Economy.MaxBalance, before + grant.amount)
		return function()
			data.currency = before
		end
	end
	return nil
end

function PurchaseService.processReceipt(self, receipt: any)
	local NOT = self.decision.NotProcessed
	local GRANTED = self.decision.Granted
	local player = self.getPlayer(receipt.PlayerId)
	if not player then
		return NOT
	end
	local profile = self.data:waitFor(player, 15)
	if not profile then
		return NOT
	end
	local purchaseId = tostring(receipt.PurchaseId)
	if profile.meta.receipts[purchaseId] then
		return GRANTED -- já concedido antes (recibo reenviado)
	end
	local key, grant = PurchaseService.productFor(receipt.ProductId)
	if not grant then
		self.log("[PurchaseService] ProductId sem configuração: " .. tostring(receipt.ProductId))
		return NOT
	end
	-- espera operações em andamento do mesmo jogador (não recusa: o recibo precisa ser tratado)
	local waited = 0
	while profile.busy and waited < 10 do
		self.wait(0.2)
		waited += 0.2
	end
	if profile.busy or profile.released then
		return NOT
	end
	profile.busy = true
	local undo = applyGrant(profile.data, grant)
	if not undo then
		profile.busy = false
		self.log("[PurchaseService] concessão inválida para " .. tostring(key))
		return NOT
	end
	profile.meta.receipts[purchaseId] = self.now()
	table.insert(profile.data.purchaseLog, { t = self.now(), kind = "robux", id = key, receipt = purchaseId })
	local saved = self.data:save(player, false)
	if not saved then
		undo()
		profile.meta.receipts[purchaseId] = nil
		table.remove(profile.data.purchaseLog)
		profile.busy = false
		return NOT
	end
	profile.busy = false
	self.data:changed(player)
	return GRANTED
end

return PurchaseService
