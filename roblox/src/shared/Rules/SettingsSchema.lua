--!strict
-- Esquema das configurações do jogador (áudio, sensibilidade, gráficos): padrões, limites e saneamento.
-- Padrões e limites vêm do original (src/client/prefs.ts) sempre que ele os define.

local Shared = script.Parent.Parent
local Original = require(Shared.Generated.Original)

local P = Original.Prefs

local SettingsSchema = {}

-- Volumes 0..1 (mostrados como 0..100%). master/music/ambient = volume/soundtrack/"Ambiente e vinhetas" do
-- original; as novas categorias (efeitos, armas, interface) começam em 100%: o som original, sem atenuação extra.
SettingsSchema.AudioKeys = { "master", "music", "effects", "weapons", "ambient", "interface" }
SettingsSchema.AudioLabel = {
	master = "VOLUME GERAL",
	music = "MÚSICA",
	effects = "EFEITOS SONOROS",
	weapons = "SONS DAS ARMAS",
	ambient = "AMBIENTE",
	interface = "INTERFACE",
}
-- SoundGroup de SoundService.Master correspondente a cada chave (master = o próprio grupo Master)
SettingsSchema.AudioGroup = {
	master = "Master",
	music = "Music",
	effects = "Effects",
	weapons = "Weapons",
	ambient = "Ambient",
	interface = "Interface",
}

-- Qualidade: mesmos níveis do original (render/gfx.ts): -1 Ultra Desempenho, 0 Baixo, 1 Médio, 2 Alto.
SettingsSchema.QualityOrder = { 2, 1, 0, -1 }
SettingsSchema.QualityLabel = { [2] = "ALTO", [1] = "MÉDIO", [0] = "BAIXO", [-1] = "ULTRA DESEMPENHO" }
SettingsSchema.QualityDesc = {
	[2] = "Pós-processamento completo, sombras do jogo, partículas e decoração em toda a distância.",
	[1] = "Bloom e atmosfera; sombras e decoração distante moderadas.",
	[0] = "Sem pós-processamento pesado; menos partículas e decoração próxima.",
	[-1] = "Para computadores fracos e Chromebooks: sem pós-processamento e sem sombras do jogo, partículas mínimas, decoração só de perto. Inimigos, armas e barricadas sempre visíveis.",
}

SettingsSchema.Ranges = {
	sensitivity = { min = P.sensitivity.min, max = P.sensitivity.max, step = 0.01 },
	ads = { min = 0.2, max = 2, step = 0.01 },
	fov = { min = P.fov.min, max = P.fov.max, step = 1 },
}

export type Settings = {
	audio: { [string]: number },
	sensitivity: { horizontal: number, vertical: number, ads: number, invertY: boolean },
	graphics: { quality: number, fov: number, showFps: boolean },
}

function SettingsSchema.defaults(): Settings
	return {
		audio = {
			master = P.volume.default,
			music = P.soundtrack.default,
			effects = 1,
			weapons = 1,
			ambient = P.ambience.default,
			interface = 1,
		},
		sensitivity = { horizontal = P.sensitivity.default, vertical = P.sensitivity.default, ads = 1, invertY = false },
		graphics = { quality = P.quality.default, fov = P.fov.default, showFps = false },
	}
end

local function num(v: any, lo: number, hi: number, def: number, step: number?): number
	if type(v) ~= "number" or v ~= v or v == math.huge or v == -math.huge then
		return def
	end
	local x = math.clamp(v, lo, hi)
	if step then
		local inv = math.floor(1 / step + 0.5) -- passos 0.01 / 1: divide por inteiro (0.35 fica exatamente 0.35)
		x = math.floor(x * inv + 0.5) / inv
		x = math.clamp(x, lo, hi)
	end
	return x
end

-- Aceita qualquer coisa (inclusive dados do cliente ou salvos antigos) e devolve configurações válidas.
function SettingsSchema.sanitize(raw: any): Settings
	local d = SettingsSchema.defaults()
	if type(raw) ~= "table" then
		return d
	end
	local a = if type(raw.audio) == "table" then raw.audio else {}
	for _, k in SettingsSchema.AudioKeys do
		d.audio[k] = num(a[k], 0, 1, d.audio[k], 0.01)
	end
	local s = if type(raw.sensitivity) == "table" then raw.sensitivity else {}
	local R = SettingsSchema.Ranges
	d.sensitivity.horizontal = num(s.horizontal, R.sensitivity.min, R.sensitivity.max, d.sensitivity.horizontal, R.sensitivity.step)
	d.sensitivity.vertical = num(s.vertical, R.sensitivity.min, R.sensitivity.max, d.sensitivity.vertical, R.sensitivity.step)
	d.sensitivity.ads = num(s.ads, R.ads.min, R.ads.max, d.sensitivity.ads, R.ads.step)
	d.sensitivity.invertY = s.invertY == true
	local g = if type(raw.graphics) == "table" then raw.graphics else {}
	local q = num(g.quality, -1, 2, d.graphics.quality, 1)
	d.graphics.quality = math.floor(q)
	d.graphics.fov = num(g.fov, R.fov.min, R.fov.max, d.graphics.fov, R.fov.step)
	d.graphics.showFps = g.showFps == true
	return d
end

return SettingsSchema
