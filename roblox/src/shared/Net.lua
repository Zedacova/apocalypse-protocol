--!strict
-- Contrato de comunicação cliente-servidor. O servidor cria os remotes (Server/Services/NetService.lua) dentro
-- de ReplicatedStorage.Remotes; o cliente só os encontra por estes nomes. Nenhum remote confia no cliente:
-- todo valor recebido é revalidado (tipo, limites, permissão, propriedade, saldo, frequência e contexto).

local Net = {}

-- Requisição/resposta (RemoteFunction). Toda resposta é { ok: boolean, err: string?, ... }.
Net.Functions = {
	"GetProfile",
	"ListRooms",
	"CreateRoom",
	"JoinRoom",
	"LeaveRoom",
	"SetReady",
	"KickPlayer",
	"StartMatch",
	"BuyItem",
	"Equip",
	"EquipSkin",
	"GetCrateStatus",
	"BuyCrate",
	"PromptCrateRobux",
	"OpenCrate",
	"SaveSettings",
	"DevAction",
}

-- Servidor -> cliente (RemoteEvent).
Net.Events = {
	"ProfileUpdated", -- (view) dados persistentes visíveis ao jogador
	"LobbyUpdated", -- (roomView | nil, reason?) estado da sala atual
	"Notice", -- (kind, text) aviso pontual
}

-- Mensagens de erro padronizadas (o servidor responde com a chave; a interface mostra o texto).
Net.Errors = {
	rate_limited = "Muitas solicitações. Aguarde um instante.",
	bad_request = "Solicitação inválida.",
	busy = "Operação em andamento. Aguarde.",
	no_profile = "Seus dados ainda estão carregando.",
	not_found = "Código inexistente: nenhuma sala ativa com esse código.",
	wrong_password = "Senha incorreta.",
	full = "Sala lotada.",
	closed = "Sala encerrada.",
	started = "A partida já começou e não aceita mais jogadores.",
	kicked = "Você foi expulso desta sala.",
	not_host = "Só o criador da sala pode fazer isso.",
	not_in_room = "Você não está em uma sala.",
	not_ready = "Todos os jogadores precisam estar PRONTOS.",
	self_kick = "Você não pode expulsar a si mesmo.",
	too_many_attempts = "Muitas tentativas de senha. Aguarde um minuto.",
	name_filtered = "O nome da sala não passou pelo filtro de texto do Roblox.",
	store_unavailable = "Serviço de salas indisponível no momento. Tente novamente.",
	teleport_failed = "Não foi possível enviar a sala para a partida.",
	studio_teleport = "No Roblox Studio o TeleportService não funciona: a partida só pode ser iniciada na experiência publicada.",
	insufficient_funds = "Saldo insuficiente.",
	already_owned = "Você já possui este item.",
	not_owned = "Você ainda não possui este item.",
	not_for_sale = "Este item não está à venda.",
	price_pending = "Preço ainda não configurado.",
	incompatible = "Acessório incompatível com esta arma.",
	exclusive = "Exclusiva de outro sobrevivente.",
	crate_disabled = "Compra desta caixa desabilitada.",
	no_crate = "Você não tem esta caixa.",
	policy_restricted = "Itens aleatórios pagos não estão disponíveis na sua conta/região.",
	save_failed = "Não foi possível salvar agora. Nada foi cobrado; tente novamente.",
}

function Net.folder(): Folder
	local RS = game:GetService("ReplicatedStorage")
	return RS:WaitForChild("Remotes") :: Folder
end

return Net
