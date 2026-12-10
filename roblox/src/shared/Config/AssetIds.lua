--!strict
-- Tabela de correspondência: recurso original -> ID do asset no Roblox.
--
-- Todos começam como nil (PENDENTE): preencha depois de enviar cada arquivo pelo Creator Hub / Asset Manager.
-- A lista completa de arquivos a enviar (gerada pelos scripts de exportação) está em
-- docs/roblox/INVENTARIO_ASSETS.md. Nunca substitua um som/modelo original por um genérico: se um asset não
-- estiver disponível, deixe nil e registre o motivo no inventário. O código trata nil como "não importado".

local AssetIds = {}

-- Trilhas originais (src/client/assets/music/*.mp3), papéis de src/client/audio/Music.ts.
AssetIds.Music = {
	menu = nil :: number?, -- stillness-between-the-stones.mp3 (menu, lobby, configurações)
	round_a = nil :: number?, -- iron-maw-closing.mp3 (rodadas)
	round_b = nil :: number?, -- beneath-the-heavy-steel.mp3 (rodadas)
	boss = nil :: number?, -- titan-at-the-threshold.mp3 (chefão)
	game_over = nil :: number?, -- ameba-mode-on.mp3 (fim de jogo)
}

-- Prévias vistas de cima dos mapas (roblox/assets/images/map_*.png, geradas das células reais pelo gen-catalog).
-- Enquanto nil, o menu desenha a prévia a partir de Generated/Maps.lua (mesmos dados, resolução menor).
AssetIds.MapPreview = {
	rooms = nil :: number?,
	school = nil :: number?,
}

-- Sons da interface (roblox/assets/export/audio/ui/*.ogg, sintetizados com o DSP do jogo: npm run roblox:export-audio).
AssetIds.UiSounds = {
	hover = nil :: number?,
	click = nil :: number?,
	back = nil :: number?,
	confirm = nil :: number?,
	error = nil :: number?,
	crate_open = nil :: number?,
	reveal_common = nil :: number?,
	reveal_rare = nil :: number?,
	reveal_legendary = nil :: number?,
}

-- Atlas de áudio por arma (roblox/assets/export/audio/weapons/<id>.ogg + <id>.json com as regiões de cada camada).
-- weaponId -> asset id. Lido pelo futuro sistema de armas com Sound.PlaybackRegion.
AssetIds.WeaponAudio = {} :: { [string]: number }

-- Atlas comum (roblox/assets/export/audio/weapons/comum.ogg + comum.json): cápsulas caindo por superfície e
-- explosões genéricas (granada, foguete, grande), que o original pré-carrega ao iniciar.
AssetIds.CommonAudio = nil :: number?

-- Animações das armas corpo a corpo (uma por estilo de golpe de Config/Melee.lua), enviadas como Animation.
AssetIds.MeleeAnimations = {} :: { [string]: number }

-- Ícone/thumbnail de cada caixa (opcional; sem ele o menu mostra o modelo 3D procedural da caixa).
AssetIds.CrateImages = {} :: { [string]: number }

function AssetIds.uri(id: number?): string?
	if type(id) == "number" and id > 0 then
		return "rbxassetid://" .. tostring(id)
	end
	return nil
end

return AssetIds
