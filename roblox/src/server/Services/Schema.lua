--!strict
-- Esquema VERSIONADO dos dados persistentes do jogador (DataStore).
--
-- Documento salvo:  { schema = <versão>, data = <dados do jogador>, meta = { lock, receipts, created, updated, saves } }
-- Para mudar o formato: incremente VERSION e acrescente uma função em MIGRATIONS[versãoAntiga] que transforme o
-- documento da versão antiga na seguinte. Documentos antigos são migrados um passo por vez ao carregar.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared.Catalog)
local Economy = require(Shared.Config.Economy)
local Melee = require(Shared.Config.Melee)
local Accessories = require(Shared.Config.Accessories)
local Skins = require(Shared.Config.Skins)
local Crates = require(Shared.Config.Crates)
local SettingsSchema = require(Shared.Rules.SettingsSchema)
local LoadoutRules = require(Shared.Rules.LoadoutRules)

local Schema = {}

Schema.VERSION = 1
Schema.MAX_RECEIPTS = 100
Schema.MAX_LOG = 30

function Schema.defaultData()
	local character = Catalog.defaultCharacter()
	return {
		currency = Economy.StartingBalance,
		character = character,
		-- recordes do original (prefs.ts Records)
		records = { bestRound = 0, bestKills = 0, games = 0 },
		owned = { pistols = {}, melee = {}, accessories = {} },
		-- como no original, cada sobrevivente começa com a própria arma inicial (weapons.ts startingWeapon)
		loadout = { pistol = Catalog.StartingWeapon[character] or Catalog.DefaultStartingWeapon, melee = Melee.Default, attachments = {} },
		skins = { owned = {}, equipped = {} },
		crates = {},
		settings = SettingsSchema.defaults(),
		purchaseLog = {},
	}
end

function Schema.newDocument(now: number)
	return {
		schema = Schema.VERSION,
		data = Schema.defaultData(),
		meta = { lock = nil, receipts = {}, created = now, updated = now, saves = 0 },
	}
end

-- MIGRATIONS[n] recebe um documento da versão n e devolve o da versão n+1.
local MIGRATIONS: { [number]: (any) -> any } = {
	-- versão 0: qualquer valor sem campo `schema` (inexistente/corrompido) vira um documento novo
	[0] = function(_old)
		return Schema.newDocument(os.time())
	end,
}

local function count(t: any): number
	local n = 0
	if type(t) == "table" then
		for _ in t do
			n += 1
		end
	end
	return n
end

local function int(v: any, lo: number, hi: number, def: number): number
	if type(v) ~= "number" or v ~= v then
		return def
	end
	return math.clamp(math.floor(v), lo, hi)
end

-- Garante tipos e limites (protege contra dados corrompidos e ids removidos do catálogo).
function Schema.sanitizeData(raw: any)
	local d = Schema.defaultData()
	if type(raw) ~= "table" then
		return d
	end
	d.currency = int(raw.currency, 0, Economy.MaxBalance, Economy.StartingBalance)
	d.character = if Catalog.isCharacter(raw.character) then raw.character else d.character
	if type(raw.records) == "table" then
		d.records.bestRound = int(raw.records.bestRound, 0, 1e6, 0)
		d.records.bestKills = int(raw.records.bestKills, 0, 1e9, 0)
		d.records.games = int(raw.records.games, 0, 1e9, 0)
	end
	local owned = if type(raw.owned) == "table" then raw.owned else {}
	for id, v in (if type(owned.pistols) == "table" then owned.pistols else {}) do
		if v == true and LoadoutRules.isStartingCategory(id) then
			d.owned.pistols[id] = true
		end
	end
	for id, v in (if type(owned.melee) == "table" then owned.melee else {}) do
		if v == true and Melee.isMelee(id) then
			d.owned.melee[id] = true
		end
	end
	for id, v in (if type(owned.accessories) == "table" then owned.accessories else {}) do
		if v == true and Accessories.get(id) then
			d.owned.accessories[id] = true
		end
	end
	local lo = if type(raw.loadout) == "table" then raw.loadout else {}
	if type(lo.pistol) == "string" and LoadoutRules.isStartingCategory(lo.pistol) then
		d.loadout.pistol = lo.pistol
	end
	if Melee.isMelee(lo.melee) then
		d.loadout.melee = lo.melee
	end
	if type(lo.attachments) == "table" then
		for weaponId, slots in lo.attachments do
			if LoadoutRules.isStartingCategory(weaponId) and type(slots) == "table" then
				local clean = {}
				for _, slot in Accessories.SlotOrder do
					local acc = slots[slot]
					if type(acc) == "string" and LoadoutRules.isCompatible(weaponId, acc) and (Accessories.get(acc) :: any).slot == slot then
						clean[slot] = acc
					end
				end
				if next(clean) then
					d.loadout.attachments[weaponId] = clean
				end
			end
		end
	end
	local sk = if type(raw.skins) == "table" then raw.skins else {}
	for id, n in (if type(sk.owned) == "table" then sk.owned else {}) do
		if Skins.get(id) and id ~= Skins.DefaultId then
			local c = int(n, 0, 1e6, 0)
			if c > 0 then
				d.skins.owned[id] = c
			end
		end
	end
	for weaponId, skinId in (if type(sk.equipped) == "table" then sk.equipped else {}) do
		if Catalog.isWeapon(weaponId) and type(skinId) == "string" and Skins.get(skinId) and skinId ~= Skins.DefaultId then
			d.skins.equipped[weaponId] = skinId
		end
	end
	for id, n in (if type(raw.crates) == "table" then raw.crates else {}) do
		if Crates.get(id) then
			local c = int(n, 0, 1e6, 0)
			if c > 0 then
				d.crates[id] = c
			end
		end
	end
	d.settings = SettingsSchema.sanitize(raw.settings)
	if type(raw.purchaseLog) == "table" then
		for i = math.max(1, #raw.purchaseLog - Schema.MAX_LOG + 1), #raw.purchaseLog do
			local e = raw.purchaseLog[i]
			if type(e) == "table" then
				table.insert(d.purchaseLog, e)
			end
		end
	end
	return d
end

-- Migra qualquer valor lido do DataStore até a versão atual e saneia.
function Schema.migrate(doc: any)
	if type(doc) ~= "table" or type(doc.schema) ~= "number" then
		doc = MIGRATIONS[0](doc)
	end
	if doc.schema > Schema.VERSION then
		-- documento de uma versão mais nova (servidor antigo ainda rodando): não tocar
		return nil, "newer_schema"
	end
	while doc.schema < Schema.VERSION do
		local step = MIGRATIONS[doc.schema]
		if not step then
			return nil, "missing_migration_" .. tostring(doc.schema)
		end
		doc = step(doc)
	end
	local meta = if type(doc.meta) == "table" then doc.meta else {}
	local receipts = {}
	if type(meta.receipts) == "table" then
		for id, t in meta.receipts do
			if type(id) == "string" and type(t) == "number" then
				receipts[id] = t
			end
		end
	end
	return {
		schema = Schema.VERSION,
		data = Schema.sanitizeData(doc.data),
		meta = {
			lock = if type(meta.lock) == "table" then meta.lock else nil,
			receipts = receipts,
			created = if type(meta.created) == "number" then meta.created else os.time(),
			updated = if type(meta.updated) == "number" then meta.updated else 0,
			saves = if type(meta.saves) == "number" then meta.saves else 0,
		},
	},
		nil
end

-- Mantém só os recibos mais recentes.
function Schema.trimReceipts(receipts: { [string]: number })
	if count(receipts) <= Schema.MAX_RECEIPTS then
		return
	end
	local list = {}
	for id, t in receipts do
		table.insert(list, { id = id, t = t })
	end
	table.sort(list, function(a, b)
		return a.t > b.t
	end)
	for i = Schema.MAX_RECEIPTS + 1, #list do
		receipts[list[i].id] = nil
	end
end

return Schema
