--!strict
-- Lugares (places) da experiência.
--
-- Arquitetura: o menu/lobby e as partidas podem ser o MESMO place. Ao iniciar, o servidor reserva um servidor
-- privado (TeleportService:ReserveServer) e teleporta a sala para ele; o servidor reservado detecta que é uma
-- partida (game.PrivateServerId ~= "" e PrivateServerOwnerId == 0) e carrega o mapa escolhido.
-- Para separar a partida num place próprio, crie-o na experiência e coloque o ID aqui.

local Places = {}

Places.MatchPlaceId = nil :: number? -- nil = usa o próprio place (game.PlaceId)

-- Tempo (s) que uma sessão de partida reservada fica registrada no MemoryStore esperando os jogadores.
Places.MatchSessionTtl = 15 * 60

return Places
