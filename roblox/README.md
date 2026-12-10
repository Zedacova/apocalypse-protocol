# Apocalypse Protocol — versão Roblox

Migração em andamento do Apocalypse Protocol (navegador, Three.js) para o Roblox, com Rojo e Luau.
Esta etapa cobre o **menu principal e os sistemas de lobby**: JOGAR (salas públicas/privadas, senha, código,
lobby de até 4 jogadores), EQUIPAMENTO, SKINS DE ARMAS e caixas, CONFIGURAÇÕES, persistência e validação no
servidor. O gameplay ainda não foi migrado.

| Pasta | Conteúdo |
| --- | --- |
| `src/shared` | configuração (`Config/`), regras puras (`Rules/`), catálogo gerado do original (`Generated/`), modelos procedurais (`Models/`), rede (`Net.lua`) |
| `src/server` | serviços: dados, salas, partida, equipamento, skins, caixas, compras, configurações |
| `src/client` | interface (`UI/`) e controladores (áudio, gráficos, câmera, cena do menu) |
| `tests` | testes com Lune (`npm run roblox:test`) |
| `assets/images` | prévias dos mapas geradas do original |
| `assets/export` | arquivos gerados para upload (fora do git) |

- Configuração, publicação e testes: [`docs/roblox/CONFIGURACAO.md`](../docs/roblox/CONFIGURACAO.md)
- Inventário e importação de assets: [`docs/roblox/INVENTARIO_ASSETS.md`](../docs/roblox/INVENTARIO_ASSETS.md)
