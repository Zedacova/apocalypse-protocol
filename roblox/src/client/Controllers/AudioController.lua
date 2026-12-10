--!strict
-- Volumes (aplicados na hora, só neste cliente) e sons da interface.
--
-- O desenho de som do jogo não muda: só o volume de cada SoundGroup (SoundService.Master/*). Os sons da
-- interface são os sintetizados pelo próprio DSP do jogo (scripts/roblox/export-audio.ts); enquanto o ID do
-- upload não estiver em Config/AssetIds.lua, o som correspondente simplesmente não toca (nada genérico no lugar).

local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local SettingsSchema = require(Shared.Rules.SettingsSchema)
local AssetIds = require(Shared.Config.AssetIds)

local AudioController = {}

local master = SoundService:WaitForChild("Master") :: SoundGroup
local pool: { [string]: Sound } = {}
local music: Sound? = nil

local function group(key: string): SoundGroup?
	local name = SettingsSchema.AudioGroup[key]
	if name == "Master" then
		return master
	end
	return master:FindFirstChild(name) :: SoundGroup?
end

function AudioController.apply(audio: { [string]: number }?)
	if type(audio) ~= "table" then
		return
	end
	for _, key in SettingsSchema.AudioKeys do
		local g = group(key)
		local v = audio[key]
		if g and type(v) == "number" then
			g.Volume = math.clamp(v, 0, 1)
		end
	end
end

-- Sons curtos da interface: hover, click, back, confirm, error, crate_open, reveal_*
function AudioController.ui(name: string)
	local uri = AssetIds.uri((AssetIds.UiSounds :: any)[name])
	if not uri then
		return
	end
	local s = pool[name]
	if not s then
		local snd = Instance.new("Sound")
		snd.Name = "UI_" .. name
		snd.SoundId = uri
		snd.SoundGroup = group("interface")
		snd.Parent = SoundService
		pool[name] = snd
		s = snd
	end
	SoundService:PlayLocalSound(s :: Sound)
end

-- Trilha do menu (stillness-between-the-stones.mp3 no original), quando importada.
function AudioController.playMenuMusic()
	local uri = AssetIds.uri(AssetIds.Music.menu)
	if not uri then
		return
	end
	if not music then
		local m = Instance.new("Sound")
		m.Name = "MenuMusic"
		m.SoundId = uri
		m.Looped = true
		m.Volume = 0.5
		m.SoundGroup = group("music")
		m.Parent = SoundService
		music = m
	end
	if music and not music.IsPlaying then
		music:Play()
	end
end

return AudioController
