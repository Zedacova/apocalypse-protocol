--!strict
-- Regras e limites das salas (iguais no servidor e na interface; o servidor sempre revalida).

local Shared = script.Parent.Parent
local Maps = require(Shared.Generated.Maps)
local Original = require(Shared.Generated.Original)

local RoomRules = {}

RoomRules.MAX_PLAYERS = Original.MaxPlayers -- 4, como no original (constants.ts MAX_PLAYERS)

-- Código: 8 caracteres de um alfabeto sem ambíguos (sem 0/O, 1/I/L): 31^8 ≈ 8,5·10^11 combinações.
RoomRules.CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
RoomRules.CODE_LENGTH = 8

RoomRules.NAME_MIN = 3
RoomRules.NAME_MAX = 24
RoomRules.PASSWORD_MIN = 4
RoomRules.PASSWORD_MAX = 32

RoomRules.Status = {
	Waiting = "waiting", -- no lobby, aceitando jogadores
	Starting = "starting", -- criador iniciou: reservando servidor
	InMatch = "in_match", -- jogadores enviados ao mapa
	Closed = "closed",
}

RoomRules.StatusLabel = {
	waiting = "AGUARDANDO",
	starting = "INICIANDO",
	in_match = "EM PARTIDA",
	closed = "ENCERRADA",
	full = "LOTADA",
}

function RoomRules.normalizeCode(code: any): string?
	if type(code) ~= "string" then
		return nil
	end
	local c = code:upper():gsub("[%s%-]", "")
	if #c ~= RoomRules.CODE_LENGTH then
		return nil
	end
	for i = 1, #c do
		if not RoomRules.CODE_ALPHABET:find(c:sub(i, i), 1, true) then
			return nil
		end
	end
	return c
end

function RoomRules.isMapId(id: any): boolean
	return type(id) == "string" and Maps.Maps[id] ~= nil
end

function RoomRules.validVisibility(v: any): boolean
	return v == "public" or v == "private"
end

-- Nome digitado (antes do filtro de texto do Roblox, que roda no servidor).
function RoomRules.validateName(name: any): (boolean, string?)
	if type(name) ~= "string" then
		return false, "Nome inválido"
	end
	local trimmed = name:match("^%s*(.-)%s*$") or ""
	local len = utf8.len(trimmed)
	if not len then
		return false, "Nome inválido"
	end
	if len < RoomRules.NAME_MIN or len > RoomRules.NAME_MAX then
		return false, string.format("O nome da sala deve ter de %d a %d caracteres", RoomRules.NAME_MIN, RoomRules.NAME_MAX)
	end
	if trimmed:find("[%c]") then
		return false, "Nome inválido"
	end
	return true, nil
end

-- visibility "private" exige senha; "public" aceita vazio (aberta) ou senha válida.
function RoomRules.validatePassword(password: any, visibility: string): (boolean, string?)
	if password == nil or password == "" then
		if visibility == "private" then
			return false, "Salas privadas exigem senha"
		end
		return true, nil
	end
	if type(password) ~= "string" then
		return false, "Senha inválida"
	end
	local len = utf8.len(password)
	if not len or len < RoomRules.PASSWORD_MIN or len > RoomRules.PASSWORD_MAX then
		return false, string.format("A senha deve ter de %d a %d caracteres", RoomRules.PASSWORD_MIN, RoomRules.PASSWORD_MAX)
	end
	if password:find("%c") then
		return false, "Senha inválida"
	end
	return true, nil
end

return RoomRules
