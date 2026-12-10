--!strict
-- Descrição e munição das pistolas/revólveres mostradas em PERSONALIZAR LAYOUT.
--
-- Fonte: os comentários que descrevem cada arma em src/shared/weapons.ts (traduzidos) e os campos `caliber`
-- do original (Generated/Weapons.lua). Quando o original não descreve a arma ou não diz a munição, o campo
-- fica nil e a interface mostra "—" — nada foi inventado. O calibre que só aparece no NOME da arma
-- (ex. "Revenant .50") também é mostrado, marcado como `fromName`.

export type Info = { description: string?, ammo: string?, fromName: boolean? }

local Info: { [string]: Info } = {
	warden = { description = nil, ammo = nil }, -- o original não descreve a Warden M9 (pistola inicial padrão)
	revenant = { description = nil, ammo = ".50", fromName = true },
	drifter = {
		description = "Revólver .357 de tambor basculante, com fita ventilada e trilho inferior completo: preciso, dano moderado, seis tiros, recarregado de uma vez com carregador rápido.",
		ammo = ".357",
		fromName = true,
	},
	undertaker = {
		description = "Revólver .44 de ação simples com portinhola: bate mais forte que o Drifter, o cão é armado pelo polegar a cada tiro e a recarga é bala a bala (recarga interrompida mantém as balas colocadas).",
		ammo = ".44",
		fromName = true,
	},
	sovereign = {
		description = "Revólver .45 gravado de oito tiros com tambor basculante: a arma de mão mais precisa, dano pesado que atravessa uma fila da horda e tiros na cabeça devastadores; recarga com clipe lunar.",
		ammo = ".45",
		fromName = true,
	},
	lodestar = {
		description = "O revólver .45 de báscula da Vega: arma inicial dela e só dela. Menos balas e mais pesadas que a Warden com dano parecido; a armação articulada o torna o revólver de recarga mais rápida.",
		ammo = ".45",
		fromName = true,
	},
	marshal = {
		description = "Pistola tática .45 de tamanho completo vendida nas paredes: a evolução confiável da arma inicial, com mais dano por tiro, carregador de 12 e disparo reto e preciso.",
		ammo = ".45",
		fromName = true,
	},
	wraith = {
		description = "A 9 mm suprimida do Ossian: arma inicial dele e só dele. Mesmo rendimento das outras armas iniciais, distribuído num carregador maior; o supressor abafa estampido, clarão e coice.",
		ammo = "9 mm",
		fromName = false,
	},
	lancet = {
		description = "A pistola-metralhadora de fogo seletivo da Marlow: arma inicial dela e achado da caixa misteriosa para os outros. Automática e rápida, leve por tiro, com recuo e dispersão que crescem numa rajada longa.",
		ammo = nil,
	},
	nailer = {
		description = "Pregadeira pneumática a CO2 sem a trava de segurança: rápida, precisa, os pregos atravessam o primeiro corpo.",
		ammo = nil, -- usa o `caliber` do original
	},
	shock = {
		description = "Arma de choque de bolso sobrecarregada com um banco de capacitores improvisado: faíscas curtas que deixam lento o que atingem.",
		ammo = nil,
	},
	scraprevolver = {
		description = "Revólver de cabo enfitado com camisa de cano furada: cinco balas pesadas carregadas pela portinhola.",
		ammo = nil,
	},
}

local WeaponInfo = {}

function WeaponInfo.get(weaponId: string, def: any?): Info
	local i = Info[weaponId] or {}
	local ammo = i.ammo
	if def and type(def.caliber) == "string" then
		ammo = def.caliber
	end
	return { description = i.description or (def and def.variant), ammo = ammo, fromName = i.fromName and ammo == i.ammo }
end

return WeaponInfo
