# APOCALYPSE PROTOCOL

FPS 3D cooperativo de sobrevivência em rodadas infinitas, jogável no navegador — solo ou online com até 4 jogadores.

Qualidade gráfica, modo Ultra Desempenho, monitor de FPS e benchmark: veja [docs/GRAFICOS.md](docs/GRAFICOS.md).

Modelos, texturas, efeitos sonoros e mapas são gerados proceduralmente pelo próprio código. As únicas mídias gravadas são as trilhas originais (`src/client/assets/music/`).

## Como rodar

Requisitos: Node.js 20+.

```bash
npm install
npm run build      # typecheck + build do cliente em dist/client
npm start          # site em http://localhost:8080, jogo em /jogo/, multiplayer em /ws
```

## Publicar no Render

O arquivo `render.yaml` já configura tudo. No Render: **New → Blueprint**, escolha este repositório e clique em **Apply**.
O mesmo endereço serve o site (`/`), o jogo (`/jogo/`) e o servidor online (`/ws`), então criar e entrar em salas funciona direto.

Desenvolvimento (recarregamento automático):

```bash
npm run dev:server   # servidor WebSocket em :8080
npm run dev:client   # Vite em http://localhost:5173 (proxy /ws → :8080)
```

Testes:

```bash
npm test             # vitest: mapas, simulação, economia, anti-cheat, servidor multiplayer
```

## Controles

| Tecla | Ação |
|---|---|
| WASD / mouse | mover / olhar |
| Botão esquerdo / direito | atirar / mirar |
| Shift / Ctrl ou C / Espaço | correr / agachar / pular |
| R | recarregar |
| T | inspecionar a arma |
| 1 2 3, roda do mouse, Q | trocar arma |
| E | interagir / comprar (segure para reanimar ou para reconstruir uma barricada) |
| V / G / F | faca / granada / lanterna |
| B | dançar: toque repete a última dança (ou para); segure, aponte o mouse e solte para escolher |
| 1 2 3 (quando oferecido) | escolher mutação |
| Esc | pausa / menu |

## Revólveres

| Revólver | Raridade | Como obter | Mecanismo |
|---|---|---|---|
| Drifter .357 | Rara | só na Caixa Misteriosa | ação dupla, tambor basculante, recarga com *speedloader* |
| Undertaker .44 | Épica | só na Caixa Misteriosa | ação simples, portinhola de carga: uma bala por vez (pode atirar no meio) |
| Sovereign .45 | Lendária | só na Caixa Misteriosa | ação dupla, 8 tiros, gravado em níquel, recarga com *moon clip* |
| Lodestar .45 | Comum | arma inicial exclusiva da **Vega** | ação simples, quebra (*top-break*) com extrator automático |

Nenhum revólver é vendido nas paredes. A Lodestar nunca sai da caixa e nenhum outro sobrevivente pode recebê-la
(regras em `src/shared/weapons.ts`: `boxOnly`, `exclusive`, `boxPool`, `canUseWeapon`, `startingWeapon`).
Os revólveres obtidos ficam registrados no navegador e aparecem na tela **Arsenal** do menu principal
(prévia 3D, raridade, regra de obtenção, atributos e data do desbloqueio). Modelos em `render/revolverModels.ts`,
animações (tiro, engatilhar, recarga, inspeção, saque) em `render/revolverAnim.ts`.

## Pistolas

| Pistola | Raridade | Como obter | Funcionamento |
|---|---|---|---|
| Marshal .45T | Incomum | **parede de armas** (850 pontos; toda partida tem uma, numa sala atrás de pelo menos duas portas) | semiautomática, .45 tática, cão externo, protetor de rosca |
| Wraith 9 SD | Comum | arma inicial exclusiva do **Ossian** | semiautomática com supressor: disparo abafado e clarão mínimo |
| Lancet 9A | Rara | arma inicial da **Marlow**; para os demais, só na Caixa Misteriosa | **automática** (900 tiros/min enquanto o gatilho estiver pressionado), recuo progressivo, carregador estendido |

A Marshal nunca sai da caixa e a Wraith nunca sai da caixa nem da parede; só o Ossian pode recebê-la.
A Lancet usa o raro existente da caixa, não é vendida nas paredes e não é oferecida à Marlow, que já começa com ela.
O recuo progressivo é o campo `ramp` da definição: cada disparo seguido aumenta o recuo da câmera e
o cone de dispersão no servidor, até um teto; uma pausa curta zera o acúmulo. Toda partida nova (e todo
renascimento) entrega a arma inicial do personagem via `startingWeapon`. Os modelos estão em
`render/pistolModels.ts`. A recarga é por soltar o carregador nas semiautomáticas e por puxá-lo com a mão,
com tapa na base, na Lancet; com a arma vazia, o ferrolho é puxado na serrilha traseira.

## Expansão do arsenal

22 armas em 11 famílias: Bazuca, Metralhadoras pesadas (Bulwark, Ravager), Rifles de precisão (Huntsman,
Bastion, Requiem), Shotguns (Trench, Ferryman, Vanguard, Deadwood), Rifles (Garrison, Talon), Repetidores
(Frontier, Pilgrim, Goldcrest), AK-47, Parafal, Submetralhadoras (Viper, Hush, Tempest), SCAR-H e Thompson.
Todas saem só da Caixa Misteriosa (peso por raridade): nenhuma rara, épica ou lendária é vendida nas paredes
(veja "Armas de parede por progressão"). A bazuca dispara foguetes com dano em área e munição curta. Detalhes de
obtenção, balanceamento, modelos (com LOD) e animações por mecanismo em
[`docs/ARSENAL_EXPANSAO.md`](docs/ARSENAL_EXPANSAO.md).

## Som das armas

Cada arma tem som próprio, sintetizado no navegador (nada é baixado ou enviado pela rede): disparo realista em
cinco camadas (ataque, corpo, textura, cauda, mecânica) reconstruído a partir de uma gravação de referência medida em
bandas de frequência — blast nos médios-graves, boom de ruído (sem tom sintético), campo denso e granulado de ~200 ms,
"slap" de parede, saturação de microfone — com identidade própria por categoria; versões de primeira pessoa, terceira pessoa, estalo supersônico e
distante; recargas feitas de foley separado sincronizado quadro a quadro com a animação e próprio de cada mecanismo
(revólver nunca usa som de carregador); cápsulas no chão conforme a superfície; som 3D com diretividade, oclusão,
absorção do ar e reverberação por tipo de sala; recargas e trocas de outros jogadores ouvidas na posição deles;
nível consistente, limitador e limite de vozes para computadores fracos. Detalhes em [`docs/AUDIO.md`](docs/AUDIO.md).

## Animações em primeira pessoa

Procedurais e contínuas: respiração e micro-oscilações parado, passo sincronizado com a câmera, pose própria de
sprint, inércia de movimento e do mouse, agachar e aterrissar; mãos com dedos posados e braços com cotovelo (IK);
recuo por arma com subida e recuperação nas automáticas; ADS em arco com a mira exatamente no centro da tela;
recargas apresentadas à câmera com o carregador levado pela mão (e caindo com gravidade nas pistolas), sons no
quadro do contato; troca, inspeção e interrupções sem saltos. Detalhes em [`docs/ANIMACOES.md`](docs/ANIMACOES.md).

## Progressão e economia

Todos os números da horda ficam em `src/shared/balance.ts`, e os da economia em `src/shared/constants.ts` (`POINTS`).
O modo solo e o servidor multiplayer usam o mesmo código. `npm run balance` gera as tabelas em `docs/BALANCEAMENTO.md`,
e `docs/VALIDACAO-BALANCEAMENTO.md` registra as simulações.

- **Vida:** cresce de forma linear até a rodada 9 e, depois, por um acréscimo fixo que diminui a cada rodada. Nada se
  multiplica sobre si mesmo; a vida tem um teto configurável.
- **Pressão nas rodadas avançadas:** vem de velocidade, agressividade, quantidade de zumbis, um pouco mais de zumbis
  vivos ao mesmo tempo e golpes um pouco mais fortes a partir da rodada 15, e não de vida sem limite.
- **Pontos:** acerto, abate (corpo, cabeça e corpo a corpo, com um pequeno bônus por rodada), abates especiais
  (multiplicador por tipo) e bônus por rodada concluída, pago a todos os jogadores ainda na partida.
- **Últimos 5 zumbis:** quando não há mais zumbis para surgir e restam 5 ou menos vivos, a simulação marca todos
  (`EF_MARKED` no snapshot), e cada cliente desenha um contorno ao redor deles. Atrás de paredes eles aparecem
  como uma silhueta brilhante, para o jogador saber onde estão; à vista, só o contorno. Continuam visíveis no
  escuro e à distância.

## Armas de parede por progressão

As armas de parede seguem o avanço pelo mapa, medido em portas compradas a partir da sala inicial (`doorDepth` em
`src/shared/mapgen.ts`; salas ligadas por aberturas contam como uma só zona):

| Área | Portas até ela | Paredes |
|---|---|---|
| Sala inicial | 0 | só comuns: Deacon (600), Wasp (1000) e 2 armas de sucata baratas, como sempre |
| Salas atrás da primeira porta (área inicial) | 1 | só comuns: AR-7 Ranger (1400), Breacher 12 (1500) e as outras 4 armas de sucata (350–1100) |
| Salas intermediárias e avançadas | 2 ou mais | as incomuns: a Marshal (850) e 4 das 8 armas experimentais (1300–1800), uma por sala, cada uma numa zona |
| — | — | raras, épicas e lendárias: nunca na parede, só na Caixa Misteriosa, com os pesos de antes |

- As incomuns se espalham pelas zonas da mais próxima à mais funda; a mais barata (a Marshal) fica na mais próxima,
  as de rodada mais alta mais longe. Nenhuma fica na área inicial: para chegar nelas é preciso comprar pelo menos
  duas portas.
- A Stinger, a Kestrel e as 8 raras da expansão saíram das paredes (perderam o `wallCost`) e continuam na caixa com
  o mesmo peso. A Marshal, que só existia na parede (`boxWeight: 0`), passou a ser **incomum** para continuar à venda
  sem mexer nas probabilidades da caixa. A caixa continua oferecendo as comuns e raras que já oferecia.
- A compra continua decidida pelo servidor: a parede só vende se a zona dela já estiver aberta (`zoneOpen`), e cada
  jogador paga uma vez pela arma; usar a parede de novo só repõe munição. Servidor e clientes geram o mesmo mapa a
  partir da semente, então todos veem as mesmas armas nos mesmos lugares.
- A sala inicial e todo o resto do mapa (portas, entradas, móveis, luzes) saem idênticos: só as armas de parede fora
  da sala inicial mudaram de lugar. Testes em `tests/weaponProgression.test.ts`.

## Mapas e barricadas

- **Mapas amplos e abertos:** a instalação tem 128×128 células de 2 m (o gerador original tinha 68×68), em média
  37 salas de 595 m² e pé-direito alto. O mapa expandido é feito só de ambientes próprios, nenhuma sala antiga:
  - **Grande Salão** (1–2 por mapa, até 1 900 m², teto de 12 m): galeria de 3 células com balaustrada de pedra em
    volta de uma nave rebaixada 3,6 m, duas escadarias de 4 células de largura descendo até ela, pilares com base
    e capitel, paredes de cantaria com rodapé escuro e friso, janelas altas em arco, teto em caixotões, lustres e
    o monumento em ruínas no centro da nave.
  - **Galpão industrial**: pilares de aço em perfil I a cada 10 m, tesouras e terças no teto de 10 m, ponte rolante
    com gancho, janelas altas, chapa ondulada sobre base de concreto, prensas, tornos, bobinas e estantes.
  - **Enfermaria** (hospital abandonado): leitos com a cabeceira na parede, carrinhos, suportes de soro,
    cadeiras de rodas, janelas gradeadas, parede de duas cores descascando, piso vinílico, luz fria piscando.
  - **Pavilhão hospitalar** (dois pavimentos): passarela no nível de cima com guarda-corpo em volta de um poço
    3,4 m mais baixo, ponte cruzando o poço, uma escada para cada metade, colunas na borda, azulejo no andar de
    baixo e janelas nos dois andares, para ver de um pavimento ao outro.
  - **Complexo industrial destruído**: teto desabado com buracos para o céu, bordas da laje quebrada com
    vergalhões, tocos de parede de alturas diferentes com brechas, vigas caídas, tanques, máquinas queimadas.
  - **Hospital subterrâneo**: corredores de 3–4 células com azulejo, piso de cerâmica vermelha, tubulação e
    eletrocalha no teto baixo, portas de aço lacradas, macas; e salas (necrotério, câmara fria) com gavetas
    mortuárias, mesas de autópsia, ralos e sacos de corpo. Luz quase toda queimada, com lâmpadas de emergência.

  Portas e passagens têm 3 a 5 células (6–10 m); quando duas salas se abrem uma para a outra, a parede entre elas
  vira uma **colunata**. Os obstáculos ficam soltos no meio das salas (os móveis de parede ficam encostados nela),
  todo desnível tem guarda-corpo (que segura jogadores e zumbis) e os zumbis sobem e descem pelas escadas.
  Detalhes e medições em `docs/VALIDACAO-BALANCEAMENTO.md`.
- **Sala inicial preservada:** o gerador original continua rodando com a mesma semente; a sala inicial dele (tamanho,
  nome, piso, paredes, portas e preços, armas de parede, móveis, decoração, luzes e as duas aberturas) é copiada
  intacta para o mapa expandido, e as salas novas se ligam nas portas originais. Um teste compara as duas, campo a
  campo, em 25 sementes.
- **Entradas com barricadas:** os zumbis surgem no fundo escuro de passagens estreitas abertas nas paredes (em média
  108 por mapa, viradas para os quatro lados; 2 na área inicial), fechadas por 6 tábuas pregadas numa moldura. Eles
  andam até as tábuas, arrancam uma por golpe (intacta → danificada → muito danificada → destruída), passam pela
  abertura e caçam os jogadores. Com 3 tábuas ou menos eles alcançam quem estiver colado na abertura pelas frestas.
  Tiros passam pelas frestas.
- **Reconstruir:** segure **E** em frente à abertura. Cada tábua leva 0,7 s (até 1 s nas rodadas altas; Mãos
  Rápidas encurta para 65%) e paga 10 pontos, até um limite de tábuas pagas por rodada (7 na rodada 1, até 40). Soltar
  o E, se afastar, atirar, recarregar, trocar de arma ou cair interrompe: as tábuas já pregadas ficam, a que estava na
  mão é perdida. Dois jogadores podem reconstruir juntos; cada um recebe pelas tábuas que pregou.
- **Dificuldade:** dano por golpe nas tábuas, zumbis por entrada (1 atacante até a rodada 4, depois 2, com fila maior
  a partir da 12) e número de entradas ativas ao mesmo tempo sobem com a rodada (tabela em
  `docs/VALIDACAO-BALANCEAMENTO.md`). O Brutamontes arranca três tábuas por golpe.
- **Multiplayer:** o servidor decide a vida de cada barricada, os golpes, as reconstruções e os pontos. O cliente só
  manda "estou segurando E na barricada N" ou "soltei"; o snapshot traz apenas as barricadas danificadas.

## Mapa 2: Escola

Ao **criar uma sala** (ou começar uma partida solo) escolhe-se o mapa: **Mapa 1 – Rooms** (o complexo de salas
original, sem mudanças, ainda o padrão) ou **Mapa 2 – Escola**. Cada opção mostra nome, uma prévia vista de cima
gerada das células do próprio mapa e uma descrição; a escolhida fica destacada. No lobby o anfitrião ainda pode
trocar o mapa; os outros jogadores veem a escolha, sem poder mudá-la. O servidor aceita apenas ids conhecidos
(`src/shared/maps.ts`), tanto na criação (`create.map`) quanto nas configurações; um id forjado é descartado e a
sala fica no padrão. Todos os jogadores da sala constroem o mesmo mapa a partir de `settings.map` + semente.

- **Campus inspirado na foto aérea de referência:** blocos de tijolo vermelho com telhado plano (platibanda,
  condensadoras de ar-condicionado, painéis solares no bloco leste), ligados por corredores e com pátio interno;
  quadras de basquete a noroeste, campo de futebol com pista vermelha ao norte, quadras de tênis a nordeste,
  playground a sudoeste (balanços, escorregador, trepa-trepa, gangorra, caixa de areia, amarelinha), estacionamento
  a sudeste com carros e um ônibus escolar, ruas a oeste e ao sul (faixa de pedestres, carros abandonados) e casas
  do outro lado da rua. O layout é fixo; a semente varia móveis, decoração e a escolha das janelas.
- **Interior:** recepção (sala inicial), secretaria, diretoria, 4 corredores, ~13 salas de aula, laboratórios
  (informática, ciências, robótica), biblioteca, auditório, refeitório e cozinha, ginásio com vestiários,
  banheiros, enfermaria, sala de música, almoxarifados. Carteiras em fileiras viradas para a lousa, mesa do
  professor, armários, estantes, cabines de banheiro, arquibancadas, mesas do refeitório, fogões e geladeiras, e o
  abandono: papéis, livros, cadeiras caídas, vidro quebrado, sangue, poças, folhas.
- **Exterior jogável:** todo o campus é chão de verdade, sem paredes invisíveis — o que bloqueia é sempre algo
  visível (alambrado, sebe, muro com grade, carro, árvore). As áreas externas são zonas compradas com as portas de
  vidro, de madeira e os portões, como as salas.
- **Janelas são a entrada dos zumbis (estilo CoD):** ~57 janelas nas paredes externas de salas e corredores
  (2 na recepção), com peitoril, vão e tábuas pregadas por dentro; dá para ver e atirar através delas. Os zumbis
  **nascem só do lado de fora**, fora da vista de todos e a pelo menos 12 m, **andam** pelo campus até uma janela
  (flow field por janela, contornando obstáculos), arrancam as tábuas e pulam para dentro pelo peitoril. Várias
  janelas ficam ativas ao mesmo tempo, conforme a rodada. Segurar **E** reconstrói as tábuas, como nas barricadas
  do Rooms. Se os jogadores saírem, os zumbis os perseguem pelo campus a pé. Nunca há teleporte para dentro ou
  perto dos jogadores: um zumbi preso é reposicionado só do lado de fora, fora da vista e a ≥ 20 m de todos.
- **Progressão:** comuns na recepção e nas áreas logo atrás da primeira porta; incomuns só atrás de duas portas ou
  mais; raras, épicas e lendárias só na Caixa Misteriosa. Pack-a-Punch no ginásio, vantagens espalhadas.
- **Som:** vento no campus (forte do lado de fora, uma corrente de ar através das janelas por dentro), pássaros
  noturnos e cães ao longe, rosnado e mãos na moldura quando um zumbi chega a uma janela, tábuas batendo e
  quebrando, passos diferentes em grama, asfalto, madeira, carpete e piso frio; reverb por ambiente (ginásio,
  corredor, sala, banheiro) e áudio posicional com oclusão.
- **Desempenho:** móveis instanciados por pedaços de 16 células e descartados além da névoa, cenário do campus
  fundido em uma malha por material, poucas luzes dinâmicas (as mais próximas), texturas procedurais de 256 px.

## Infectados especiais

Sete criaturas raras que surgem no meio da horda comum, cada uma com uma habilidade, um aviso visível e sonoro antes
dela e uma forma de reagir. Nenhuma tem vida inflada: a ameaça está na habilidade.

| Criatura | Rodada | Raridade | Habilidade | Como reagir |
|---|---|---|---|---|
| **Aracnídeo** | 5 | incomum | anda nas paredes e no teto, para no alto e se solta em cima de um jogador | tremor e estalos antes da queda (0,5 s): sair de baixo; um tiro forte derruba ele do teto |
| **Inchado** | 6 | incomum | ao morrer incha (0,8 s), estoura (dano por distância, não atravessa paredes) e deixa uma nuvem tóxica (dano por segundo, 8 s) | matar de longe, sair do raio e da nuvem |
| **Gritador** | 8 | incomum | inspira (1 s) e grita: som abafado, zumbido, imagem dupla e tremor por alguns segundos, sem tirar o controle; os zumbis num raio de 30 m correm até o grito pela navegação normal (nada surge nem teletransporta) | alvo prioritário, pouca vida; dano forte durante a inspiração cancela o grito |
| **Hospedeiro** | 10 | especial | parasitas se mexem sob a pele; ao morrer rompe e solta 3 a 5 parasitas pequenos e rápidos (no máximo 12 vivos no total) | matar perto de uma porta ou com explosivo; parasitas morrem com um tiro |
| **Desmembrado** | 11 | especial | rasteja aos espasmos com braços invertidos; se ergue (0,45 s) e agarra por até 1,5 s; arranca tábuas no dobro da velocidade, mas uma a uma, pelas regras normais da barricada | recuar durante o aviso; atirar nele solta na hora |
| **Espectro** | 17 | especial | escuro e de baixo contraste (nunca invisível); prefere as áreas escuras, chega em silêncio, se encolhe (0,5 s), avança rápido, golpeia e recua | lanterna e luz: iluminado e olhado ele fica lento; ouvir a respiração a menos de 7 m |
| **Aberração** | 21 | especial | braços longos: varredura horizontal com preparação; arremessa o braço (0,85 s de aviso) e puxa pelo chão quem estiver na linha, nunca através de paredes | sair da linha durante o aviso; atirar nela durante o puxão solta |

- **Surgimento:** cada uma estreia sozinha na sua rodada (um único exemplar garantido). Depois o limite de vivos ao
  mesmo tempo cresce devagar (incomuns: 1 → até 4; especiais: 1 → até 2; +1 a cada 2 jogadores extras) e o peso no
  sorteio sobe aos poucos. Os comuns continuam sendo a maior parte da horda.
- **Modelos:** low-poly facetado sobre o mesmo esqueleto humanoide dos zumbis (a mesma ragdoll, ferimentos e
  desmembramento), com partes extras animadas: barriga que respira e incha, papo do Gritador, sete caroços que andam sob
  a pele do Hospedeiro, olhos extras do Aracnídeo. Animações próprias de locomoção, aviso, habilidade e recuperação.
- **Som:** cada criatura tem uma biblioteca sintetizada e posicional (respiração, chiados, estalos, gorgolejos), com
  variações a cada chamada, e sons próprios de aviso, habilidade e morte.
- **Multiplayer:** tudo é decidido pelo servidor (estados, golpes, agarrões, puxões, nuvens, surdez). Enquanto
  agarrado ou puxado, o servidor controla a posição do jogador e ignora a enviada pelo cliente; mirar continua livre.
  O snapshot leva a surdez (`df`), quem segura (`hold`/`hb`) e as nuvens (`gas`). Não há mensagem do cliente para
  habilidades.

## Danças

Cinco danças: Dança Desengonçada, Hip Hop da Cobra, Twerk, Breakdance 1990 e Flair.

- **Jogadores:** com **B**, a câmera vai para trás do personagem e o mouse gira ao redor dele. Andar, pular, correr,
  mirar, atirar, recarregar, usar algo ou apertar B de novo encerra a dança. O servidor guarda qual dança cada um faz
  e quando ela começou (`emo`/`emt` no snapshot), então todos os jogadores veem o mesmo passo no mesmo momento. O
  servidor também encerra a dança se o jogador se afastar do lugar ou cair.
- **Zumbis:** quando a equipe perde, todo zumbi ainda de pé dança uma das cinco, sorteada pelo id do zumbi (a mesma em
  todos os computadores). A câmera sobe e circula a horda por alguns segundos antes dos resultados; clique ou Espaço
  pula para os resultados.
- **Música:** nesse momento toca "Ameba Mode On" desde o começo, e ela continua na tela de resultados. Ao sair dos
  resultados volta a música do menu.
- **Arquivos:** as animações foram baixadas do Mixamo e convertidas para o esqueleto do jogo por
  `npx tsx scripts/convert-dances.mts <pasta com os .fbx>`. O script grava `src/client/assets/dances/*.bin` (só
  rotações das juntas, sem o modelo do Mixamo). Os `.fbx` originais não vão para o repositório.

## Arquitetura

```
src/shared/        código usado pelo servidor E pelo cliente
  maps.ts          lista de mapas (Rooms, Escola), validação do id e construção do mapa da partida
  school.ts        gerador do mapa Escola (campus, salas, janelas, zonas, móveis, luzes, pontos de surgimento externos)
  mapgen.ts        gerador procedural por semente (salas, portas, escadas, segredos, máquinas, entradas com barricada;
                   sala inicial copiada do gerador original) + validação de navegabilidade
  world.ts         colisão de cilindro, chão/escadas, raycast em grade com props
  nav.ts           flow fields (Dijkstra) para a IA
  sim/             simulação autoritativa: Simulation (rodadas, economia, caixa, altar, vantagens, mutações,
                   quedas/reanimação), combat.ts (tiros, projéteis, explosões, regiões de acerto), ai.ts (6 classes de inimigos + chefe),
                   specials.ts (7 infectados especiais: habilidades, agarrões, nuvens, mapa de luz),
                   barricades.ts (entradas: filas, golpes nas tábuas, passagem, reconstrução e recompensa)
  protocol.ts      mensagens cliente/servidor e snapshot
  validate.ts      validação estrita de toda mensagem do cliente
src/server/        Node + ws: salas por código, lobby, prontos, 30 Hz de simulação, 20 Hz de snapshots, rate limiting
site/              site de apresentação (copiado para dist/client na build; o jogo vai para dist/client/jogo)
src/client/
  game/            Game (interpolação, previsão de movimento, armas, interação, espectador), Input, PlayerController
  render/          schoolDecor (cercas, telhados, fachadas, marcações das quadras, casas da Escola), Renderer (bloom, gradação, lanterna com sombra, névoa por sala), MapBuilder, props, barricades (tábuas instanciadas), rig humanoide + ragdoll,
                   inimigos (+ specialModels/specialAnim/specialFx: modelos, animações e efeitos dos especiais), máquinas, viewmodel (+ vmMotion: camada de corpo), efeitos (partículas, decalques, traçantes, arcos), texturas procedurais
  audio/           som das armas sintetizado num Worker (dsp/synth/bank/foleyMap, ver docs/AUDIO.md), motor WebAudio
                   (posicional, oclusão, IRs por ambiente, limitador) + Music/Soundtrack: trilhas originais
                   (menu: "Stillness Between the Stones"; rodadas: "Iron Maw Closing" e "Beneath the Heavy Steel" se
                   alternando; chefão: "Titan at the Threshold"; fim de jogo: "Ameba Mode On"; loop encadeado, fades,
                   volume/silenciar nas configurações; nova faixa = entrada em TRACKS e ROUND_PLAYLIST de Music.ts)
  ui/ e main.ts    HUD, menus, lobby, configurações, pausa, fim de jogo
```

### Segurança do multiplayer
O servidor é a única autoridade sobre vida, dano, munição, pontos, compras, inimigos, rodadas e resultados.
O cliente envia apenas intenções (entrada de movimento, "atirar nesta direção", "usar máquina X").
O servidor valida formato, cadência de tiro, origem do disparo, proximidade das interações, zona liberada e
velocidade de movimento (teleporte/speed hack geram correção). Mensagens com campos extras são descartadas.

No modo solo a mesma `Simulation` roda no navegador (sem servidor), garantindo comportamento idêntico.

## Hospedar num VPS Ubuntu (ex.: aaPanel)

No terminal do servidor, como root:

```bash
git clone https://github.com/Zedacova/apocalypse-protocol /www/wwwroot/jogo
bash /www/wwwroot/jogo/deploy/instalar.sh
```

O script instala o Node 22 se faltar, monta o jogo e cria o serviço `apocalypse` (porta 8080, liga sozinho no boot e reinicia se cair). Para atualizar depois: `atualizar-jogo`.
