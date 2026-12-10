--!strict
-- Caixas de skins (aba CAIXAS dentro de SKINS DE ARMAS).
--
-- REGRAS (itens aleatórios pagos do Roblox):
--  * Todas as recompensas possíveis ficam listadas em `contents` e aparecem ANTES da compra.
--  * As probabilidades são guardadas em pontos-base inteiros (1 = 0,01%) e precisam somar EXATAMENTE 10000.
--  * Enquanto `odds` for nil (PENDENTE) ou inválido, nenhuma compra é habilitada (nem com Pontos, nem com Robux).
--  * Preço em Pontos (`price`) e produto Robux (Config/Products.lua) também ficam nil até serem definidos.
-- Ninguém inventou estas probabilidades: preencha-as com os valores decididos pelo projeto.

export type CrateDef = {
	id: string,
	name: string,
	description: string,
	contents: { string }, -- ids de Config/Skins.lua
	odds: { [string]: number }?, -- skinId -> pontos-base (soma = 10000); nil = pendente
	price: number?, -- preço em Pontos; nil = pendente
	robuxProduct: string?, -- chave em Config/Products.lua DeveloperProducts
	studioOnly: boolean?,
}

local Crates = {}

Crates.Items = {
	caixa_protocolo = {
		id = "caixa_protocolo",
		name = "Caixa do Protocolo",
		description = "Uma caixa de suprimentos lacrada com acabamentos de armas do Apocalypse Protocol.",
		contents = { "azulado", "verde_oliva", "deserto", "cementado", "niquelado", "sangue_de_boi", "cobre_velho", "osso", "gravado_ouro" },
		odds = nil, -- PENDENTE: definir as probabilidades reais (pontos-base, soma 10000)
		price = nil, -- PENDENTE: preço em Pontos
		robuxProduct = "caixa_protocolo",
	},
	-- Só existe no Roblox Studio (servidor e cliente filtram por RunService:IsStudio()), para testar o fluxo de
	-- compra/abertura/animação sem publicar probabilidades. Nunca aparece na experiência publicada.
	teste_studio = {
		id = "teste_studio",
		name = "Caixa de Teste (Studio)",
		description = "Somente no Studio: probabilidades iguais, preço 0, para testar o fluxo completo.",
		contents = { "azulado", "niquelado", "cobre_velho", "gravado_ouro" },
		odds = { azulado = 2500, niquelado = 2500, cobre_velho = 2500, gravado_ouro = 2500 },
		price = 0,
		robuxProduct = nil,
		studioOnly = true,
	},
} :: { [string]: CrateDef }

Crates.Order = { "caixa_protocolo", "teste_studio" }

-- O que acontece quando a skin sorteada já é do jogador. O original não define compensação: a cópia é
-- registrada (contador), sem conceder nada além disso. Configure aqui se o projeto decidir outra regra.
Crates.DuplicateRefund = nil :: number?

function Crates.get(id: string): CrateDef?
	return Crates.Items[id]
end

return Crates
