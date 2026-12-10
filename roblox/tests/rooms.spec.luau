-- Salas entre servidores: criação, listagem, senha, privada, lotação, prontos, expulsão, liderança, início.
local World = require("./world")

return function(H)
	H.section("Salas (RoomService, 2 servidores simulados)")
	local h = H.new()
	local RoomRules = h.module("Shared/Rules/RoomRules")

	local function setup()
		local w = World.new(H, h)
		local a, b = w.server("A"), w.server("B")
		return w, a, b
	end
	local function req(name, map, visibility, password)
		return { name = name, map = map, visibility = visibility, password = password }
	end

	H.test("criar sala pública: código válido, mapa registrado, aparece na lista", function()
		local _, a, b = setup()
		local host = a.join(1, "Host")
		local r = a.rooms:create(host, req("Bunker 7", "school", "public"))
		H.eq(r.ok, true, "criou")
		H.truthy(RoomRules.normalizeCode(r.code) == r.code, "código no formato")
		H.eq(r.room.map, "school", "mapa da sala")
		H.eq(r.room.isHost, true, "criador")
		local list = b.rooms:listPublic()
		H.eq(#list.rooms, 1, "listada em outro servidor")
		H.eq(list.rooms[1].map, "school", "mapa na lista")
		H.eq(list.rooms[1].hostName, "Host", "criador na lista")
		H.eq(list.rooms[1].count, 1, "1/4")
		H.eq(list.rooms[1].hasPassword, false, "aberta")
		H.eq(list.rooms[1].joinable, true, "pode entrar")
	end)

	H.test("validações de criação", function()
		local _, a = setup()
		local p = a.join(2)
		H.eq(a.rooms:create(p, req("X", "rooms", "public")).err, "bad_request", "nome curto")
		H.eq(a.rooms:create(p, req("Sala boa", "lua", "public")).err, "bad_request", "mapa inexistente")
		H.eq(a.rooms:create(p, req("Sala boa", "rooms", "private")).err, "bad_request", "privada sem senha")
		H.eq(a.rooms:create(p, req("PALAVRAO feio", "rooms", "public")).ok, true, "nome filtrado aceito")
		H.eq(p.lastView.name, string.rep("#", 13), "nome que os outros veem é o filtrado")
	end)

	H.test("sala pública com senha: indicador na lista e senha validada no servidor", function()
		local _, a, b = setup()
		local host = a.join(3)
		local r = a.rooms:create(host, req("Fechada", "rooms", "public", "segredo1"))
		local list = b.rooms:listPublic().rooms
		H.eq(list[1].hasPassword, true, "cadeado")
		H.eq(list[1].password, nil, "senha nunca vai para o cliente")
		local guest = b.join(4)
		H.eq(b.rooms:join(guest, r.code, nil).err, "wrong_password", "sem senha")
		H.eq(b.rooms:join(guest, r.code, "errada").err, "wrong_password", "senha errada")
		local ok = b.rooms:join(guest, r.code, "segredo1")
		H.eq(ok.ok, true, "senha certa")
		H.eq(#ok.room.members, 2, "2/4")
		-- o hash guardado não é a senha
		local stored = a.rooms.map:GetAsync("r:" .. r.code)
		H.truthy(stored.pw.h ~= "segredo1" and #stored.pw.h == 64, "hash sha-256")
	end)

	H.test("sala privada não aparece na lista; entra com código + senha", function()
		local _, a, b = setup()
		local host = a.join(5)
		local r = a.rooms:create(host, req("Privada", "rooms", "private", "1234"))
		H.eq(#b.rooms:listPublic().rooms, 0, "fora da lista")
		local guest = b.join(6)
		H.eq(b.rooms:join(guest, "ZZZZZZZZ", "1234").err, "not_found", "código inexistente")
		H.eq(b.rooms:join(guest, "lixo", "1234").err, "not_found", "código malformado")
		H.eq(b.rooms:join(guest, string.lower(r.code), "1234").ok, true, "código digitado em minúsculas")
	end)

	H.test("limite de tentativas de senha", function()
		local _, a, b = setup()
		local host = a.join(7)
		local r = a.rooms:create(host, req("Cofre", "rooms", "private", "certa"))
		local guest = b.join(8)
		local last
		for _ = 1, 6 do
			last = b.rooms:join(guest, r.code, "errada")
		end
		H.eq(last.err, "too_many_attempts", "bloqueado")
	end)

	H.test("sala lotada recusa o quinto jogador", function()
		local w, a, b = setup()
		local host = a.join(10)
		local r = a.rooms:create(host, req("Cheia", "rooms", "public"))
		for i = 11, 13 do
			H.eq(b.rooms:join(b.join(i), r.code).ok, true, "jogador " .. i)
		end
		local fifth = b.join(14)
		H.eq(b.rooms:join(fifth, r.code).err, "full", "lotada")
		local list = a.rooms:listPublic()
		local _ = w
		H.eq(list.rooms[1].status, "full", "status LOTADA na lista")
		H.eq(list.rooms[1].joinable, false, "botão desabilitado")
	end)

	H.test("todos veem o mesmo lobby; prontos; só o criador inicia", function()
		local w, a, b = setup()
		local host = a.join(20, "Host")
		local r = a.rooms:create(host, req("Equipe", "school", "public"))
		local g1, g2 = b.join(21, "G1"), b.join(22, "G2")
		b.rooms:join(g1, r.code)
		b.rooms:join(g2, r.code)
		-- servidor A recebeu a atualização pelo MessagingService
		H.eq(#host.lastView.members, 3, "host vê 3")
		H.eq(host.lastView.map, "school", "mesmo mapa")
		H.eq(g1.lastView.code, r.code, "convidado vê o código")
		H.eq(a.rooms:start(host).err, "not_ready", "ninguém pronto")
		H.eq(host.lastView.canStart, false, "botão desabilitado")
		a.rooms:setReady(host, true)
		b.rooms:setReady(g1, true)
		H.eq(a.rooms:start(host).err, "not_ready", "G2 não pronto")
		b.rooms:setReady(g2, true)
		H.eq(host.lastView.allReady, true, "todos prontos (visto pelo host)")
		H.eq(host.lastView.canStart, true, "botão habilitado")
		H.eq(g1.lastView.canStart, false, "convidado não inicia")
		H.eq(b.rooms:start(g1).err, "not_host", "convidado tentou iniciar")
		b.rooms:setReady(g2, false)
		H.eq(g1.lastView.members[3].ready, false, "estado de pronto sincronizado")
		b.rooms:setReady(g2, true)
		local s = a.rooms:start(host)
		H.eq(s.ok, true, "iniciou")
		-- cada servidor teleporta os seus membros para o mesmo servidor reservado
		H.eq(#w.teleports, 3, "3 teleportes")
		local servers = {}
		for _, t in w.teleports do
			servers[t.server] = (servers[t.server] or 0) + 1
			H.eq(t.map, "school", "mapa da sala")
			H.eq(t.code, r.code, "sala")
		end
		H.eq(servers.A, 1, "A envia o host")
		H.eq(servers.B, 2, "B envia os convidados")
		local late = b.join(23)
		H.eq(b.rooms:join(late, r.code).err, "started", "partida já iniciada")
	end)

	H.test("expulsar: só o criador, nunca a si mesmo, e o expulso não volta", function()
		local _, a, b = setup()
		local host = a.join(30)
		local r = a.rooms:create(host, req("Lobby", "rooms", "public"))
		local g1, g2 = b.join(31), b.join(32)
		b.rooms:join(g1, r.code)
		b.rooms:join(g2, r.code)
		H.eq(b.rooms:kick(g1, 32).err, "not_host", "comum não expulsa")
		H.eq(a.rooms:kick(host, 30).err, "self_kick", "não expulsa a si mesmo")
		H.eq(a.rooms:kick(host, 31).ok, true, "expulsou")
		H.eq(g1.lastView, nil, "expulso saiu do lobby")
		H.eq(g1.lastReason, "kicked", "motivo informado ao expulso (outro servidor)")
		H.eq(#g2.lastView.members, 2, "lobby atualizado para todos")
		H.eq(b.rooms:join(g1, r.code).err, "kicked", "não volta")
	end)

	H.test("criador sai: liderança passa para quem entrou primeiro", function()
		local w, a, b = setup()
		local host = a.join(40)
		local r = a.rooms:create(host, req("Herança", "rooms", "public"))
		local g1 = b.join(41)
		b.rooms:join(g1, r.code)
		w.advance(1)
		local g2 = b.join(42)
		b.rooms:join(g2, r.code)
		a.leave(host)
		H.eq(g1.lastView.hostId, 41, "novo criador")
		H.eq(g1.lastView.isHost, true, "G1 pode iniciar/expulsar")
		H.eq(#g1.lastView.members, 2, "host saiu")
		H.eq(b.rooms:listPublic().rooms[1].hostName, "Jogador41", "lista atualizada")
	end)

	H.test("último a sair encerra a sala", function()
		local _, a, b = setup()
		local host = a.join(50)
		local r = a.rooms:create(host, req("Vazia", "rooms", "public"))
		a.rooms:leave(host)
		H.eq(#b.rooms:listPublic().rooms, 0, "saiu da lista")
		local g = b.join(51)
		H.eq(b.rooms:join(g, r.code).err, "closed", "sala encerrada")
	end)

	H.test("desconexão do servidor do criador: batimento remove e transfere", function()
		local w, a, b = setup()
		local host = a.join(60)
		local r = a.rooms:create(host, req("Queda", "rooms", "public"))
		local g = b.join(61)
		b.rooms:join(g, r.code)
		a.crash()
		w.advance(45)
		b.rooms:heartbeat()
		H.eq(g.lastView.hostId, 61, "liderança transferida")
		H.eq(#g.lastView.members, 1, "membro caído removido")
	end)

	H.test("códigos únicos entre salas ativas (colisões refeitas)", function()
		local w = World.new(H, h)
		-- Random repetitivo força colisões: a 2ª sala precisa sortear de novo
		local seq = 0
		local fixed = {
			NextInteger = function(_s, lo, hi)
				seq += 1
				if seq <= 16 then
					return lo + ((seq - 1) % 8) % (hi - lo + 1)
				end
				return lo + (seq * 7) % (hi - lo + 1)
			end,
		}
		local a = w.server("A", { random = fixed })
		local p1, p2 = a.join(70), a.join(71)
		local r1 = a.rooms:create(p1, req("Sala Um", "rooms", "public"))
		H.truthy(r1.ok, "1ª sala criada")
		local c1 = r1.code
		seq = 0 -- repete a mesma sequência
		local r2 = a.rooms:create(p2, req("Sala Dois", "rooms", "public"))
		H.truthy(r2.ok, "2ª sala criada apesar das colisões: " .. tostring(r2.err))
		local c2 = r2.code
		H.truthy(c1 ~= c2, "códigos diferentes: " .. c1 .. " / " .. c2)
		local seen = {}
		local b = w.server("B")
		for i = 1, 40 do
			local p = b.join(1000 + i)
			local code = b.rooms:create(p, req("Sala " .. i, "rooms", "private", "abcd")).code
			H.truthy(not seen[code], "único")
			seen[code] = true
		end
	end)

	H.test("Studio: iniciar valida tudo e informa que o teleporte não roda no Studio", function()
		local w = World.new(H, h)
		local a = w.server("A", { isStudio = true })
		local host = a.join(80)
		a.rooms:create(host, req("Teste", "rooms", "public"))
		a.rooms:setReady(host, true)
		local s = a.rooms:start(host)
		H.eq(s.err, "studio_teleport", "mensagem clara")
		H.eq(host.lastView.status, "waiting", "sala volta a aguardar")
		H.eq(#w.teleports, 0, "ninguém teleportado")
	end)

	H.test("falha ao reservar servidor devolve a sala ao lobby", function()
		local w = World.new(H, h)
		local a = w.server("A", {
			matchStart = function()
				return false, "teleport_failed"
			end,
		})
		local host = a.join(90)
		a.rooms:create(host, req("Falha", "rooms", "public"))
		a.rooms:setReady(host, true)
		H.eq(a.rooms:start(host).err, "teleport_failed", "erro")
		H.eq(host.lastView.status, "waiting", "aguardando de novo")
	end)
end
