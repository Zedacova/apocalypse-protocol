--!strict
-- Estado do cliente: cópia somente-leitura dos dados persistentes (o servidor é a fonte da verdade) e da sala
-- atual. As telas leem daqui e escutam os sinais; nenhuma alteração local vira dado salvo sem passar pelo servidor.

local Signal = require(script.Parent.Signal)
local Remote = require(script.Parent.Remote)

local State = {
	profile = nil :: any, -- DataService.view
	currencyName = "Pontos",
	persistent = true,
	studio = false,
	inMatch = false,
	room = nil :: any, -- RoomService.view da sala atual
	loaded = false,
	invite = nil :: string?, -- código de sala recebido por convite (LaunchData)
	ProfileChanged = Signal.new(),
	RoomChanged = Signal.new(), -- (room?, reason?)
	Notice = Signal.new(), -- (kind, text)
}

function State.load(): (boolean, string?)
	for attempt = 1, 4 do
		local res = Remote.call("GetProfile")
		if res.ok then
			State.profile = res.profile
			State.currencyName = res.currencyName or State.currencyName
			State.persistent = res.persistent ~= false
			State.studio = res.studio == true
			State.inMatch = res.inMatch == true
			State.invite = if type(res.invite) == "string" then res.invite else nil
			State.loaded = true
			State.ProfileChanged:Fire(State.profile)
			return true, nil
		end
		if res.err ~= "no_profile" and res.err ~= "store_unavailable" then
			return false, Remote.errorText(res)
		end
		task.wait(attempt * 1.5)
	end
	return false, "Não foi possível carregar seus dados. Tente entrar novamente."
end

function State.listen()
	Remote.on("ProfileUpdated", function(view)
		if type(view) == "table" then
			State.profile = view
			State.ProfileChanged:Fire(view)
		end
	end)
	Remote.on("LobbyUpdated", function(view, reason)
		State.room = if type(view) == "table" then view else nil
		State.RoomChanged:Fire(State.room, reason)
	end)
	Remote.on("Notice", function(kind, text)
		State.Notice:Fire(kind, text)
	end)
end

-- Atalhos de leitura
function State.currency(): number
	return if State.profile then State.profile.currency or 0 else 0
end

function State.settings(): any
	return if State.profile then State.profile.settings else nil
end

return State
