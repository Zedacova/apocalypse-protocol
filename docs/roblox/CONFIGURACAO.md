# Versão Roblox — configuração, publicação e testes

Este guia diz **exatamente o que falta configurar** fora do código para cada sistema do menu/lobby funcionar na
experiência publicada. Tudo o que depende de um valor ainda não decidido pelo projeto (preço, probabilidade, ID
de produto, asset) está `nil` no código e aparece como **PENDENTE** na interface. O servidor também recusa a
ação enquanto o valor estiver `nil`. Nada foi inventado para preencher esses campos.

## 1. Ferramentas

| Ferramenta | Versão usada | Para quê |
| --- | --- | --- |
| [Rojo](https://rojo.space) | 7.7 | sincronizar `roblox/src` com o Studio (`rojo serve`) ou gerar o place (`rojo build`) |
| [Lune](https://lune-org.github.io/docs) | 0.11 | testes automatizados fora do Studio |
| [selene](https://kampfkarren.github.io/selene) | 0.33 | lint (`roblox/selene.toml`) |
| Node 20+ e `ffmpeg` com `libvorbis` | — | exportadores de catálogo, áudio e modelos |

Comandos (sempre a partir da raiz do repositório):

```bash
npm run roblox:test
```

```bash
npm run roblox:lint
```

```bash
npm run roblox:build
```

```bash
npm run roblox:catalog
```

`roblox:catalog` regenera `roblox/src/shared/Generated/*` a partir do código original (armas, acabamentos,
mapas, sobreviventes). Rode-o sempre que o original mudar; nunca edite os arquivos gerados à mão.

## 2. Estrutura do place

`roblox/default.project.json` monta:

| Local no Studio | Conteúdo |
| --- | --- |
| `ReplicatedStorage.Shared` | configuração, regras, catálogo gerado, modelos procedurais, `Net` |
| `ReplicatedStorage.Assets.Weapons` / `.Weapons.Accessories` / `.Melee` | modelos importados (ver `INVENTARIO_ASSETS.md`) |
| `ServerStorage.Maps` | geometria jogável dos mapas (importação futura) |
| `ServerScriptService.Server` | serviços do servidor (`Main.server.lua`) |
| `StarterPlayer.StarterPlayerScripts.Client` | interface e controladores (`Main.client.lua`) |
| `SoundService.Master` (Music/Effects/Weapons/Ambient/Interface) | grupos de som ligados aos volumes das configurações |

`Players.CharacterAutoLoads` fica desligado: o menu não cria personagem.

## 3. Publicação e APIs (obrigatório para persistência)

1. Publique o place numa experiência (*File → Publish to Roblox*).
2. *Game Settings → Security*: ative **Enable Studio Access to API Services** para testar DataStore e
   MemoryStore no Studio. Sem isso o servidor usa armazenamento **local** e o menu mostra
   "PERSISTÊNCIA LOCAL" (nada é salvo ao sair). Na experiência publicada, a falta de acesso derruba o servidor
   com erro em vez de jogar sem salvar.
3. Armazenamentos usados (criados automaticamente no primeiro uso):

| Nome | Serviço | Conteúdo |
| --- | --- | --- |
| `AP_PlayerData_v1` | DataStore | perfil: Pontos, inventário, equipamento, skins, caixas, configurações, recibos |
| `AP_Rooms` | MemoryStore HashMap | salas ativas (membros, prontos, criador, hash da senha) |
| `AP_PublicRooms` | MemoryStore SortedMap | índice da lista de salas públicas |
| `AP_Matches` | MemoryStore HashMap | sessões de partida reservadas (quem pode entrar) |
| tópico de `RoomService.TOPIC` | MessagingService | aviso entre servidores quando uma sala muda |

## 4. Partidas (TeleportService)

`Config/Places.lua`:

- `MatchPlaceId = nil` usa o próprio place para as partidas: INICIAR PARTIDA reserva um servidor privado
  (`TeleportService:ReserveServer`) e teleporta a sala inteira. O servidor reservado aceita só os membros da
  sala e carrega `ServerStorage.Maps.<mapa>`.
- Para separar a partida num place próprio, crie o place na experiência e coloque o ID aqui.
- **Teleporte não funciona no Studio.** Lá o botão valida tudo e informa que o teleporte só roda publicado.
- O gameplay ainda não foi migrado: no servidor da partida não há rodadas, zumbis nem armas funcionando.

## 5. Produtos com Robux (Developer Products)

1. Creator Dashboard → a experiência → **Monetization → Developer Products → Create**.
2. Crie um produto por item vendido com Robux. Hoje só existe um previsto: **Caixa do Protocolo**
   (`caixa_protocolo`). O preço em Robux é decidido no painel; o menu lê o preço real com
   `MarketplaceService:GetProductInfo`.
3. Cole o ID numérico em `roblox/src/shared/Config/Products.lua`:

```lua
caixa_protocolo = { ProductId = 123456789, grant = { kind = "crate", id = "caixa_protocolo", amount = 1 } },
```

Enquanto `ProductId` for `nil`, o botão de Robux fica desabilitado e o servidor recusa o pedido.
A concessão acontece **somente** no `ProcessReceipt` (idempotente pelo `PurchaseId`, registrado no perfil).

## 6. Caixas de skins (itens aleatórios pagos)

`roblox/src/shared/Config/Crates.lua`, caixa `caixa_protocolo`:

| Campo | O que colocar | Hoje |
| --- | --- | --- |
| `odds` | probabilidade de cada skin em **pontos-base** inteiros (1 = 0,01 %), somando **exatamente 10000** | `nil` — PENDENTE |
| `price` | preço em Pontos (se a caixa também for vendida por Pontos) | `nil` — PENDENTE |
| `robuxProduct` | chave em `Products.DeveloperProducts` | `"caixa_protocolo"` (falta o ID) |

Regras já implementadas (`Rules/CrateRules.lua`):

- Todo o conteúdo e as probabilidades aparecem **antes** da compra (botão PROBABILIDADES).
- Probabilidades ausentes, negativas, de skin fora do conteúdo ou que não somam 10000 bloqueiam qualquer compra.
- Compra com Robux consulta o `PolicyService` (`ArePaidRandomItemsRestricted`) no servidor; se o jogador não puder
  comprar itens aleatórios pagos, a compra é recusada e a interface explica o motivo. Se a política não puder ser
  lida, a compra também é recusada.
- Se a moeda passar a ser vendida por Robux (`Products.CurrencyProducts` ou `Economy.CurrencyPurchasableWithRobux`),
  a mesma regra passa a valer para caixas pagas com Pontos.
- O sorteio é feito só no servidor (`Random` do servidor); o resultado é registrado no perfil e enviado para salvar antes de a resposta chegar ao cliente, que só então anima a abertura.
- Skin repetida: `Crates.DuplicateRefund` (`nil` = só conta a cópia, sem reembolso; o original não define).

Revise também as diretrizes de itens aleatórios pagos do Roblox e o questionário de maturidade/conteúdo da
experiência antes de habilitar a venda.

## 7. Preços em Pontos

`roblox/src/shared/Config/Economy.lua`:

| Campo | Hoje |
| --- | --- |
| Pistolas | preço de parede do original (`wallCost`), resolvido em `Rules/Pricing.lua`; `PistolPriceOverrides` permite ajustar |
| `MeleePrices` | faca de combate = 0 (a faca do original); machado, taco, facão, frigideira = `nil` (PENDENTE) |
| `AccessoryPrices` | todos `nil` (PENDENTE) |
| `MatchConversion.Rate` / `MaxPerMatch` | `nil`: nenhuma partida credita Pontos ainda (o original não tem moeda persistente) |
| `StartingBalance` | 0 (o original não define saldo inicial) |

Item com preço `nil` aparece no EQUIPAMENTO como "PREÇO PENDENTE" e o servidor recusa a compra.

## 8. Assets

Siga `docs/roblox/INVENTARIO_ASSETS.md`: exporte, envie pelo Creator Hub/Asset Manager e cole cada ID em
`roblox/src/shared/Config/AssetIds.lua`. Modelos de arma vão para `ReplicatedStorage.Assets.Weapons` e passam pelo
script `ApplyWeaponManifest.lua`. Sem os assets, o menu funciona por completo, mas sem música, sem sons de interface
e com "MODELO 3D PENDENTE DE IMPORTAÇÃO" nas prévias das armas.

## 9. Testando no Studio

1. `rojo serve` (raiz: `roblox/default.project.json`) e conecte o plugin do Rojo no Studio.
2. **Play**. O menu abre direto (sem personagem).
3. **Salas com mais de um jogador:** *Test → Clients and Servers*, 2 a 4 jogadores. Crie a sala num cliente e
   entre pelo código no outro (ou pela lista, se pública). Pronto, expulsar, transferência de liderança e
   INICIAR PARTIDA (até o aviso de que o teleporte não roda no Studio) funcionam ali.
4. **Pontos e caixas para testar compras:** no Studio, existe a ação de servidor `DevAction` (recusada na
   experiência publicada). Na barra de comandos, com o contexto **Client** selecionado durante o Play:

```lua
local R = require(game.Players.LocalPlayer.PlayerScripts.Client.Controllers.Remote)
print(R.call("DevAction", { action = "grant_currency", amount = 5000 }))
print(R.call("DevAction", { action = "grant_crate", crate = "caixa_protocolo" }))
```

5. **Fluxo de caixa completo sem probabilidades oficiais:** a caixa **Caixa de Teste (Studio)** (`teste_studio`,
   preço 0, 4 skins com 25 % cada) aparece só no Studio. Compre, abra e equipe a skin sorteada.
6. **Convite de amigo:** só funciona na experiência publicada (`SocialService:PromptGameInvite`). O convite leva
   **apenas o código** da sala no `LaunchData`; a senha nunca é enviada e continua sendo pedida.

## 10. Testes automatizados

`npm run roblox:test` roda, com Lune, fora do Studio:

- `roblox/tests/run.luau`: servidor (salas entre vários servidores simulados com o mesmo MemoryStore, perfis e
  travas de sessão, compras, caixas, recibos, configurações, regras). Usa a implementação em memória de
  `Server/Util/LocalStores.lua` com relógio controlado.
- `roblox/tests/client.luau`: a interface real (`src/client`) sobre instâncias do `@lune/roblox`, simulando
  cliques e textos e falando com os serviços reais do servidor.

Os testes não substituem um teste no Studio publicado: TeleportService, MessagingService real, ProcessReceipt
real, PolicyService e a renderização da interface só podem ser conferidos lá.
