-- Persistência: perfil novo, salvar/carregar, trava de sessão, migração, dados corrompidos, exclusividade.
local World = require("./world")

return function(H)
	H.section("Dados persistentes (DataService)")
	local h = H.new()
	local Schema = h.module("Server/Services/Schema")
	local LocalStores = h.module("Server/Util/LocalStores")

	H.test("perfil novo com o esquema versionado", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local _, profile = a.join(1)
		H.truthy(profile, "carregou")
		H.eq(profile.data.currency, 0, "saldo inicial")
		H.eq(profile.data.character, "vega", "sobrevivente padrão")
		H.eq(profile.data.loadout.pistol, "lodestar", "arma inicial da Vega")
		H.eq(profile.data.loadout.melee, "faca_combate", "faca")
		local raw = w.backends.player.values["player_1"].v
		H.eq(raw.schema, Schema.VERSION, "versão gravada")
		H.eq(raw.meta.lock.job, "A", "trava do servidor A")
	end)

	H.test("salvar e carregar em outro servidor depois de sair", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		local p, profile = a.join(7)
		profile.data.currency = 1234
		profile.data.settings.audio.master = 0.35
		a.leave(p)
		local raw = w.backends.player.values["player_7"].v
		H.eq(raw.meta.lock, nil, "trava liberada")
		local _, again = b.join(7)
		H.eq(again.data.currency, 1234, "saldo")
		H.eq(again.data.settings.audio.master, 0.35, "configuração restaurada")
	end)

	H.test("trava de sessão impede dois servidores com o mesmo perfil", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		a.join(9)
		local clock0 = w.clock
		local p2, profile2, err = b.join(9)
		H.eq(profile2, nil, "B não carrega enquanto A tem a trava")
		H.eq(err, "locked", "motivo")
		H.truthy(w.clock > clock0, "B esperou e tentou de novo")
		H.eq(p2.kicked, nil, "kick é decisão do Main")
	end)

	H.test("trava de servidor morto expira", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		local _, pa = a.join(11)
		pa.data.currency = 50
		a.data:save(a.players[11], false)
		a.crash()
		w.advance(200)
		local _, pb = b.join(11)
		H.truthy(pb, "B assume depois do prazo")
		H.eq(pb.data.currency, 50, "dados do último salvamento")
	end)

	H.test("servidor que perdeu a trava não sobrescreve", function()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		local pa, profA = a.join(12)
		profA.data.currency = 10
		a.data:save(pa, false)
		w.advance(200) -- A parou de renovar (travado), B assume
		local _, profB = b.join(12)
		profB.data.currency = 999
		b.data:save(b.players[12], false)
		profA.data.currency = 1
		local saved = a.data:save(pa, false)
		H.eq(saved, false, "A recusado")
		H.eq(w.backends.player.values["player_12"].v.data.currency, 999, "valor de B preservado")
	end)

	H.test("dados corrompidos e ids removidos são saneados", function()
		local w = World.new(H, h)
		w.backends.player.values["player_13"] = { v = {
			schema = 1,
			data = {
				currency = -50,
				character = "ninguem",
				owned = { pistols = { marshal = true, ranger = true, fake = true }, melee = { faca_combate = true, sabre = true } },
				loadout = { pistol = "ranger", melee = "x", attachments = { drifter = { Magazine = "carregador_estendido" }, warden = { Muzzle = "supressor" } } },
				skins = { owned = { niquelado = 2, inexistente = 1 }, equipped = { warden = "niquelado", ranger = "nada" } },
				settings = { audio = { master = 9 } },
			},
			meta = { receipts = { abc = 5 } },
		} }
		local a = w.server("A")
		local _, p = a.join(13)
		local d = p.data
		H.eq(d.currency, 0, "saldo negativo")
		H.eq(d.character, "vega", "personagem inválido")
		H.eq(d.owned.pistols.marshal, true, "pistola válida mantida")
		H.eq(d.owned.pistols.ranger, nil, "rifle removido")
		H.eq(d.owned.melee.sabre, nil, "corpo a corpo inexistente")
		H.eq(d.loadout.pistol, "lodestar", "rifle não pode ser inicial")
		H.eq(d.loadout.attachments.drifter, nil, "acessório incompatível descartado")
		H.eq(d.loadout.attachments.warden.Muzzle, "supressor", "compatível mantido")
		H.eq(d.skins.owned.inexistente, nil, "skin inexistente")
		H.eq(d.skins.equipped.ranger, nil, "skin inválida")
		H.eq(d.settings.audio.master, 1, "volume limitado")
		H.eq(p.meta.receipts.abc, 5, "recibos preservados")
	end)

	H.test("documento de versão mais nova não é sobrescrito", function()
		local w = World.new(H, h)
		w.backends.player.values["player_14"] = { v = { schema = 99, data = { currency = 5 }, meta = {} } }
		local a = w.server("A")
		local _, p, err = a.join(14)
		H.eq(p, nil, "não carrega")
		H.eq(err, "newer_schema", "motivo")
		H.eq(w.backends.player.values["player_14"].v.schema, 99, "intacto")
	end)

	H.test("operações exclusivas recusam chamadas simultâneas", function()
		local w = World.new(H, h)
		local a = w.server("A")
		local p = a.join(15)
		local inner
		local outer = a.data:exclusive(p, function()
			inner = a.data:exclusive(p, function()
				return { ok = true }
			end)
			return { ok = true }
		end)
		H.eq(outer.ok, true, "primeira")
		H.eq(inner.err, "busy", "segunda recusada")
	end)

	H.test("falha do DataStore é tentada de novo", function()
		local w = World.new(H, h)
		local base = LocalStores.map(w.backends.player, w.now)
		local failures = 2
		local flaky = {
			UpdateAsync = function(_s, ...)
				if failures > 0 then
					failures -= 1
					error("DataStore request was throttled")
				end
				return base:UpdateAsync(...)
			end,
		}
		local a = w.server("A", { store = flaky })
		local _, p = a.join(16)
		H.truthy(p, "carregou depois de 2 falhas")
	end)
end
