--!strict
-- Registro dos mapas pelo identificador (o mesmo do original: "rooms", "school"). Os mapas NÃO são copiados para
-- o menu: a sala guarda só o id, e o servidor da partida chama MapRegistry.load(id) quando o mapa importado
-- existir em ServerStorage.Maps.<id> (Model). Ver docs/roblox/INVENTARIO_ASSETS.md para a importação.

local ServerStorage = game:GetService("ServerStorage")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Maps = require(ReplicatedStorage:WaitForChild("Shared").Generated.Maps)

local MapRegistry = {}

function MapRegistry.isKnown(id: string): boolean
	return Maps.Maps[id] ~= nil
end

function MapRegistry.source(id: string): Instance?
	local folder = ServerStorage:FindFirstChild("Maps")
	return folder and folder:FindFirstChild(id) or nil
end

-- Coloca o mapa no Workspace. Retorna o modelo ou nil + motivo (ainda não importado).
function MapRegistry.load(id: string): (Instance?, string?)
	if not MapRegistry.isKnown(id) then
		return nil, "unknown_map"
	end
	local src = MapRegistry.source(id)
	if not src then
		warn(string.format("[MapRegistry] O mapa '%s' ainda não foi importado para ServerStorage.Maps.%s", id, id))
		return nil, "map_not_imported"
	end
	local map = src:Clone()
	map.Name = "Map"
	map.Parent = workspace
	return map, nil
end

return MapRegistry
