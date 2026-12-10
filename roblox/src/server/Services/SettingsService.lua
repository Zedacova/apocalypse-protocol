--!strict
-- Configurações do jogador (áudio, sensibilidade, gráficos): saneadas no servidor e salvas no perfil.
-- O cliente aplica as mudanças na hora (localmente) e envia o conjunto com atraso (debounce); aqui só guardamos.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local SettingsSchema = require(Shared.Rules.SettingsSchema)

local SettingsService = {}
SettingsService.__index = SettingsService

function SettingsService.new(deps: { data: any })
	return setmetatable({ data = deps.data }, SettingsService)
end

function SettingsService.save(self, player: any, raw: any)
	local profile = self.data:get(player)
	if not profile then
		return { ok = false, err = "no_profile" }
	end
	profile.data.settings = SettingsSchema.sanitize(raw)
	self.data:markDirty(player)
	return { ok = true, settings = profile.data.settings }
end

return SettingsService
