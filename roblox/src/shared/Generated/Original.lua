-- Sobreviventes, economia (POINTS), vantagens e preferências do jogo original (src/shared/constants.ts, perks.ts, client/prefs.ts).
-- GERADO AUTOMATICAMENTE por scripts/roblox/gen-catalog.ts a partir de src/shared (TypeScript).
-- Não edite à mão: rode `npm run roblox:catalog` depois de mudar o jogo original.

return {
	Characters = {
		{
			id = "vega",
			name = "Vega",
			role = "Engenheira",
			color = "#c8742a",
			accent = "#2a3a44",
		},
		{
			id = "kade",
			name = "Kade",
			role = "Soldado",
			color = "#4d5a36",
			accent = "#1f2418",
		},
		{
			id = "marlow",
			name = "Marlow",
			role = "Médica",
			color = "#7a2c2c",
			accent = "#d9d4c7",
		},
		{
			id = "ossian",
			name = "Ossian",
			role = "Saqueador",
			color = "#3a4a6a",
			accent = "#141922",
		},
	},
	MaxPlayers = 4,
	MaxWeapons = 2,
	BaseHp = 100,
	Points = {
		hit = 10,
		kill = 75,
		headKill = 125,
		meleeKill = 160,
		killPerRound = 1,
		killRoundCap = 25,
		roundBonus = 50,
		roundBonusPerRound = 20,
		roundBonusCap = 600,
		startPoints = 500,
		revive = 200,
		bossKill = 3000,
		nuke = 400,
		cash = 500,
	},
	Perks = {
		vitality = {
			id = "vitality",
			name = "Veia de Ferro",
			desc = "Vida máxima 100 → 250",
			cost = 2500,
			color = "#d8262b",
		},
		swift = {
			id = "swift",
			name = "Passo Ligeiro",
			desc = "+15% de velocidade e corrida sem penalidade",
			cost = 2000,
			color = "#30d27a",
		},
		quick = {
			id = "quick",
			name = "Mãos Rápidas",
			desc = "Recarga 50% mais rápida, reviver 2x mais rápido, prega tábuas mais rápido",
			cost = 3000,
			color = "#2fa6ff",
		},
		steady = {
			id = "steady",
			name = "Mira Firme",
			desc = "-55% de recuo e dispersão",
			cost = 1500,
			color = "#f2e14c",
		},
		regen = {
			id = "regen",
			name = "Sangue Novo",
			desc = "Regeneração rápida de vida",
			cost = 2000,
			color = "#ff7ad9",
		},
		overkill = {
			id = "overkill",
			name = "Excesso",
			desc = "+35% de dano com todas as armas",
			cost = 4000,
			color = "#ff8a1e",
		},
	},
	RecordFields = { "bestRound", "bestKills", "games" },
	Prefs = {
		sensitivity = {
			default = 1,
			min = 0.2,
			max = 3,
		},
		fov = {
			default = 80,
			min = 65,
			max = 105,
		},
		volume = {
			default = 0.8,
			min = 0,
			max = 1,
		},
		ambience = {
			default = 0.6,
			min = 0,
			max = 1,
		},
		soundtrack = {
			default = 0.7,
			min = 0,
			max = 1,
		},
		quality = {
			default = 1,
			min = -1,
			max = 2,
		},
	},
	Camera = {
		radiansPerPixel = 0.0022,
		adsReduction = 0.45,
		scopeAdsBoost = 1.4,
	},
}
