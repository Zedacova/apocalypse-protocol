--!strict
-- Caixas de skins: estado (com a política de itens aleatórios pagos de cada jogador), compra com Pontos,
-- pedido de compra com Robux (concedida só no ProcessReceipt) e abertura.
-- O RESULTADO da abertura é sorteado aqui, no servidor, antes de qualquer animação no cliente.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Crates = require(Shared.Config.Crates)
local Skins = require(Shared.Config.Skins)
local CrateRules = require(Shared.Rules.CrateRules)
local Economy = require(Shared.Config.Economy)
local SkinService = require(script.Parent.SkinService)

local CrateService = {}
CrateService.__index = CrateService

CrateService.POLICY_CACHE = 300

type Deps = {
	data: any,
	random: any,
	now: () -> number,
	isStudio: boolean,
	-- PolicyService: (player) -> (ok, ArePaidRandomItemsRestricted)
	getPolicy: (player: any) -> (boolean, boolean?),
	-- MarketplaceService:PromptProductPurchase
	prompt: (player: any, productId: number) -> (),
	-- preço real em Robux do produto (GetProductInfo), ou nil
	productPrice: (productId: number) -> number?,
	log: ((string) -> ())?,
}

function CrateService.new(deps: Deps)
	return setmetatable({
		data = deps.data,
		random = deps.random,
		now = deps.now,
		isStudio = deps.isStudio,
		getPolicy = deps.getPolicy,
		prompt = deps.prompt,
		productPrice = deps.productPrice,
		log = deps.log or warn,
		policyCache = {} :: { [any]: { t: number, allowed: boolean } },
		priceCache = {} :: { [number]: { t: number, price: number? } },
	}, CrateService)
end

-- Itens aleatórios pagos liberados para este jogador? Na dúvida (erro), NÃO.
function CrateService.paidRandomAllowed(self, player: any): boolean
	local c = self.policyCache[player]
	if c and self.now() - c.t < CrateService.POLICY_CACHE then
		return c.allowed
	end
	local ok, restricted = self.getPolicy(player)
	local allowed = ok and restricted == false
	if ok then
		self.policyCache[player] = { t = self.now(), allowed = allowed }
	end
	return allowed
end

function CrateService._price(self, productId: number?): number?
	if not productId then
		return nil
	end
	local c = self.priceCache[productId]
	if c and self.now() - c.t < 600 then
		return c.price
	end
	local p = self.productPrice(productId)
	self.priceCache[productId] = { t = self.now(), price = p }
	return p
end

function CrateService._crate(self, id: any): Crates.CrateDef?
	local crate = if type(id) == "string" then Crates.get(id) else nil
	if not crate or (crate.studioOnly and not self.isStudio) then
		return nil
	end
	return crate
end

-- Tudo o que a aba CAIXAS mostra: recompensas, raridades, probabilidades reais, preços e o que está liberado.
function CrateService.status(self, player: any)
	local allowed = self:paidRandomAllowed(player)
	local list = {}
	for _, id in Crates.Order do
		local crate = self:_crate(id)
		if crate then
			local st = CrateRules.status(crate, self.isStudio, allowed)
			local contents = {}
			for _, skinId in crate.contents do
				local skin = Skins.get(skinId) :: any
				table.insert(contents, {
					id = skinId,
					name = skin.name,
					rarity = skin.rarity,
					odds = if st.oddsValid and crate.odds then crate.odds[skinId] else nil,
				})
			end
			table.insert(list, {
				id = crate.id,
				name = crate.name,
				description = crate.description,
				contents = contents,
				oddsValid = st.oddsValid,
				oddsProblem = st.oddsProblem,
				price = crate.price,
				currencyName = Economy.CurrencyName,
				currencyEnabled = st.currencyEnabled,
				currencyProblem = st.currencyProblem,
				robuxEnabled = st.robuxEnabled,
				robuxProblem = st.robuxProblem,
				robuxPrice = if st.robuxEnabled then self:_price(st.productId) else nil,
				studioOnly = crate.studioOnly == true,
			})
		end
	end
	return { ok = true, crates = list, paidRandomAllowed = allowed }
end

function CrateService.buyWithCurrency(self, player: any, crateId: string)
	local crate = self:_crate(crateId)
	if not crate then
		return { ok = false, err = "bad_request" }
	end
	local st = CrateRules.status(crate, self.isStudio, self:paidRandomAllowed(player))
	if not st.currencyEnabled then
		return { ok = false, err = "crate_disabled", message = st.currencyProblem }
	end
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		local price = crate.price :: number
		if d.currency < price then
			return { ok = false, err = "insufficient_funds" }
		end
		d.currency -= price
		d.crates[crate.id] = (d.crates[crate.id] or 0) + 1
		table.insert(d.purchaseLog, { t = self.now(), kind = "crate", id = crate.id, price = price, cur = Economy.CurrencyName })
		self.data:changed(player)
		task.spawn(function()
			self.data:save(player, false)
		end)
		return { ok = true, crate = crate.id }
	end)
end

-- Abre a janela de compra com Robux. NÃO concede nada: a caixa só entra no inventário quando o recibo for
-- processado pelo PurchaseService (ProcessReceipt).
function CrateService.promptRobux(self, player: any, crateId: string)
	local crate = self:_crate(crateId)
	if not crate then
		return { ok = false, err = "bad_request" }
	end
	local st = CrateRules.status(crate, self.isStudio, self:paidRandomAllowed(player))
	if not st.robuxEnabled or not st.productId then
		return { ok = false, err = "crate_disabled", message = st.robuxProblem }
	end
	self.prompt(player, st.productId)
	return { ok = true }
end

-- Abre uma caixa possuída: sorteio no servidor com Random do servidor, consumo e concessão na mesma operação.
function CrateService.open(self, player: any, crateId: string)
	local crate = self:_crate(crateId)
	if not crate then
		return { ok = false, err = "bad_request" }
	end
	local oddsValid = CrateRules.validateOdds(crate)
	if not oddsValid then
		return { ok = false, err = "crate_disabled" }
	end
	return self.data:exclusive(player, function(profile)
		local d = profile.data
		if (d.crates[crate.id] or 0) < 1 then
			return { ok = false, err = "no_crate" }
		end
		local roll = self.random:NextInteger(1, CrateRules.TOTAL)
		local skinId = CrateRules.pick(crate, roll)
		if not skinId then
			return { ok = false, err = "crate_disabled" }
		end
		d.crates[crate.id] -= 1
		if d.crates[crate.id] <= 0 then
			d.crates[crate.id] = nil
		end
		local duplicate = SkinService.grant(d, skinId)
		table.insert(d.purchaseLog, { t = self.now(), kind = "open", id = crate.id, result = skinId })
		self.data:changed(player)
		task.spawn(function()
			self.data:save(player, false)
		end)
		local skin = Skins.get(skinId) :: any
		return { ok = true, crate = crate.id, skin = skinId, name = skin.name, rarity = skin.rarity, duplicate = duplicate }
	end)
end

function CrateService.playerRemoving(self, player: any)
	self.policyCache[player] = nil
end

return CrateService
