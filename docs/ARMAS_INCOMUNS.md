# Armas incomuns (8 máquinas experimentais de parede)

Oito armas experimentais, vendidas **só na parede**. Nenhuma sai da Caixa Misteriosa (`boxWeight: 0`).

Elas ficam um degrau acima das 12 de sucata (`docs/ARMAS_SUCATA.md`) e abaixo das raras clássicas. Não
se destacam pelo dano num alvo só: o que justifica o preço é o que fazem com a horda. Cada uma tem
mecânica, modelo, animações, sons e efeitos próprios. Nenhuma reaproveita modelo, som ou efeito de outra
arma.

## Onde está cada coisa

| Camada | Arquivo |
|---|---|
| Definições e balanceamento | `src/shared/weapons.ts` (`UNCOMMON_IDS`, família `lab`) |
| Paredes por mapa | `src/shared/mapgen.ts` (`WALLBUY_LAB_SLOTS = 4`, só em salas atrás de pelo menos duas portas, uma por zona) |
| Estados, áreas, cone, onda e carga | `src/shared/sim/lab.ts` e `src/shared/sim/combat.ts` |
| Modelos e animações em primeira pessoa | `src/client/render/labModels.ts` |
| Marcas de tempo da recarga e do ciclo | `src/client/scrapMarks.ts` (compartilhadas entre animação e som) |
| Projéteis, chama, feixe, ondas, áreas e estados | `src/client/render/labFx.ts` |
| Corrosão e fogo sobre a criatura | `src/client/render/coats.ts` |
| Síntese de disparo, laços, foley e impactos | `src/client/audio/labSynth.ts` |
| Mapa de eventos sonoros | `src/client/audio/foleyMap.ts` (`LAB_CUES`) |
| Laços contínuos (chama, bomba, rotor, carga, motor) | `src/client/audio/Audio.ts` (`labHold`, `labCharge`, `loop`) |

## As armas

| Arma | id | Custo | Rodada | Dano | Pente / reserva | Mecânica |
|---|---|---|---|---|---|---|
| Pulverizador de Ácido | `acid` | 1500 | 4 | 14 + 55/s por 3 s | 60 / 240 | jato contínuo de lama corrosiva (balística), corrosão progressiva, poças que corroem quem pisa (34/s, 6 s) |
| Metralhadora de Pregos | `nailgun` | 1600 | 4 | 28 | 90 / 270 | quatro canos giratórios que precisam acelerar (0,55 s), 900 tpm, cada prego atravessa 2 corpos e fica cravado |
| Incinerador Portátil | `incinerator` | 1750 | 5 | 18 + 55/s por 3 s | 100 / 300 | cone de chama de 7 m que acende até 8 criaturas, queimadura contínua |
| Canhão Magnético | `railgun` | 1800 | 5 | 420 | 5 / 30 | carga de 0,7 s; o lingote atravessa até 8 criaturas e perde 10% a cada uma |
| Lança-Gás | `gaslauncher` | 1400 | 3 | 40 + 70/s | 4 / 24 | cápsula em arco que quica 1 vez e abre uma nuvem tóxica (raio 2,8 m, 7 s) que sufoca e retarda |
| Ricocheteador | `ricochet` | 1450 | 3 | 70 + 110 em área | 6 / 36 | esfera que quica em paredes e corpos (5 quiques) e explode no último impacto ou após 2,6 s |
| Emissor Sônico | `sonic` | 1300 | 3 | 45 | 8 / 48 | onda de pressão frontal (8 m, cone de 0,5 rad) que empurra e atordoa por 1,4 s |
| Lança-Serras | `sawlauncher` | 1650 | 4 | 150 | 6 / 36 | disco giratório que atravessa até 5 corpos, perde 18% a cada um, decepa membros e ricocheteia 2 vezes |

Cada mapa pendura 4 das 8, fora da sala inicial. Pelo menos uma delas é das liberadas até a rodada 3.

### Estados e áreas (decididos na simulação compartilhada)

- **Queimadura** (`EF_BURN`): dano contínuo enquanto durar. O cliente desenha línguas de fogo sobre o corpo,
  fagulhas e fumaça escura, e uma luz tremulante.
- **Corrosão** (`EF_ACID` e o estágio em 2 bits a partir de `EF_ACID_SHIFT`): o estágio cresce enquanto a
  criatura está molhada (`corroded`, de 0 a 1) e **não volta** quando a lama seca. A criatura fica marcada
  com crateras escuras e, no estágio 3, osso exposto.
- **Gás** (`EF_GAS`): a criatura dentro da nuvem sufoca, anda 28% mais devagar e leva dano contínuo.
- **Atordoamento** (`EF_STUN`): a criatura fica parada e cambaleando.
- **Áreas** (`clouds` no snapshot, com o tipo no 8º campo): 0 = tinta (sucata), 1 = gás, 2 = poça de ácido.
  O limite é `MAX_GAS = 6` nuvens e `MAX_PUDDLES = 14` poças. As mais antigas dão lugar às novas.
- O dano contínuo vai num evento `hit` com `pt === -2` a cada 0,25 s. O cliente não desenha sangue nem
  marcador de acerto para ele.

## Modelos e animações

Cada arma tem seu modelo e seu roteiro de animação em `labModels.ts`, com peças móveis próprias:

| Arma | Modelo e peças móveis |
|---|---|
| Pulverizador de Ácido | corpo de bomba amarelo, bomba de pistão manual em cima (puxada para pressurizar e durante o jato), galão translúcido com o ácido (o nível baixa e sobem bolhas), mangueira reforçada, lança inox, bico de leque que pinga, manômetro voltado para o olho |
| Metralhadora de Pregos | quatro pregadores num cubo giratório (placas-aranha, guias), motor a ar com aletas, tambor de pregos em bobina com janela, rampa de alimentação, garrafa de ar sob a coronha, alça de transporte com a mira |
| Incinerador | garrafa de combustível presa por cinta com volante e regulador, linha trançada até o bloco de válvulas, bocal dentro de um escudo térmico perfurado, chama-piloto azul sempre acesa, eletrodo, ponta que esquenta durante o uso, caixa de ignição com chave |
| Canhão Magnético | dois trilhos de cobre, seis bobinas com anel de luz que acende conforme a carga avança, banco de capacitores engaiolado com barras de carga, cabos de alta tensão, alavanca de disjuntor, carregador de lingotes em pé, coronha de bateria |
| Lança-Gás | cano curto e largo com freio ventilado, tambor de quatro câmaras que gira um quarto de volta a cada tiro (bases amarelas e tampas verdes visíveis atrás), portinhola de carga, reservatório esférico de ar com regulador, coronha de filtro |
| Ricocheteador | dois volantes contra-rotativos com aro de borracha numa gaiola aberta, motores laterais, trilho de lançamento, tubo transparente com as esferas e seus núcleos brilhantes, mola do seguidor, tampa de enchimento, caixa de bateria |
| Emissor Sônico | corneta exponencial com ogiva de fase e anel de luzes na boca, driver de compressão cujo diafragma pulsa a cada disparo, bloco amplificador com aletas e medidor de nível, botão de ganho, cabos de sinal, bateria no punho |
| Lança-Serras | plataforma de lançamento onde o próximo disco gira deitado no eixo, motor elétrico com correia e ventoinha, cartucho de lâminas atrás da plataforma, guarda curva sobre o disco, braço que arremessa, empunhaduras para as duas mãos |

Cada roteiro cobre:

- repouso;
- disparo e recuo;
- recarga cheia e vazia;
- preparo;
- mira (ADS);
- sacar e guardar;
- inspeção.

Além disso:

- O ácido e o incinerador têm **operação contínua** enquanto o gatilho está apertado (`stream`).
- O canhão magnético tem a **animação de carga**: os anéis das bobinas acendem em sequência.
- A metralhadora de pregos tem a **aceleração do rotor** (`spin`).

O teste `tests/animation.test.ts` cobre as oito armas, sem saltos de pose.

## Efeitos visuais (`labFx.ts`, `coats.ts`)

| Arma | Efeito |
|---|---|
| Ácido | glóbulos alongados e luminosos em voo. Na criatura, uma película tóxica amarelo-lima, distinta da pele verde, com bolhas que estouram, escorridos que descem e crateras escuras de bordas brilhantes, maiores a cada estágio. No estágio 3 aparece osso exposto, e as marcas ficam depois que a lama seca. Fumaça acre, gotas que pingam, poças fumegantes no chão (malha instanciada com *shader* próprio) |
| Pregos | traçador curto, prego de 3" cravado na parede (pool de 120), faíscas e escape do motor |
| Incinerador | jato contínuo emitido quadro a quadro enquanto o gatilho pulsa: núcleo estreito e quente no bocal, depois labaredas que se abrem, sobem e avermelham. Fumaça fina (para não tapar a visão), brasas, chama lambendo e chamuscando a parede, luz tremulante. A criatura acesa ganha línguas de fogo que sobem pelo corpo |
| Canhão Magnético | faíscas sugadas para a boca durante a carga, feixe com núcleo e bainha, hélice de partículas em volta do trajeto, arcos elétricos, clarão frio e marca de queimado |
| Lança-Gás | cápsula modelada que gira no ar, nuvem tóxica com baforadas (`syncAreas`), cápsula vazia que fica no chão |
| Ricocheteador | esfera com halo e luz verde-água, rastro, faísca a cada quique, explosão própria (sem a explosão genérica) |
| Emissor Sônico | três frentes de pressão curvas e visíveis que se expandem (*shader* de distorção), poeira varrida no chão, criatura atingida sacudida |
| Lança-Serras | disco dentado girando com anel de borrão, faíscas e cortes, disco cravado na parede ou deitado no chão |

## Som (`labSynth.ts`)

Cada arma tem o seu próprio som para cada um destes eventos, sem reaproveitar som de outra arma:

- disparo, em camadas de primeira pessoa, terceira pessoa, distância e cauda;
- recarga, peça a peça;
- preparo, sacar e guardar;
- tiro em seco;
- impacto;
- som do mecanismo.

As armas de operação contínua tocam **laços sem emenda**, com variação de pressão e de rotação:

| Laço | Arma |
|---|---|
| chama e chama-piloto | incinerador |
| bomba e borbulho | ácido |
| rotor | pregos |
| carga | canhão magnético |
| motor | serras |

Todos os sons são espaciais (distância, reverberação da sala e oclusão do motor de áudio). O teste
`tests/labAudio.test.ts` garante que:

- os timbres são distintos entre si e das armas de sucata (distância espectral);
- os laços não têm emenda;
- os impactos e as explosões são renderizados sem erro.

## Rede

A simulação emite os eventos uma vez, e todos os clientes os reproduzem:

- `shot`;
- `pimpact` (parede, corpo, chão, abertura de gás);
- `cone` (chama);
- `wave` (onda sônica);
- `charge` (início e cancelamento da carga);
- `explode` com `k: 'ricochet'`.

O cliente local desenha os próprios disparos na hora e ignora o eco do servidor, para não duplicar o
efeito. A carga de outro jogador termina no próprio evento de disparo. Estados e áreas chegam pelo
snapshot, então não duplicam ao reconectar.

O teste de rede em `tests/server.test.ts` usa um servidor real e dois clientes WebSocket. Ele confere que:

- cada puxada do incinerador gera exatamente um evento `cone` em cada cliente, com a criatura atingida;
- a carga do canhão chega uma vez;
- o disparo do canhão chega uma vez;
- os dois clientes recebem a mesma sequência de eventos e veem a mesma criatura queimando.

## Desempenho (navegadores e Chromebooks)

- Tudo usa os pools existentes de partículas (`Effects`), luzes (`LightPool`) e decalques.
- Feixes (4), frentes de onda (9), poças (16), pregos cravados (120), discos cravados (10) e cápsulas vazias
  (8) são pools fixos, reaproveitados sem alocação.
- As partículas de estado têm um orçamento de 70 por quadro e só nascem a até 32 m da câmera.
- A quantidade de partículas segue uma taxa por segundo, não uma chance por quadro.
- As camadas de corrosão e fogo têm limite de 14 e 12 criaturas ao mesmo tempo. As demais ainda recebem
  partículas.
- O áudio limita os laços simultâneos a 4 em aparelhos fracos e 7 nos demais.

Pior caso medido no navegador: 12 criaturas ao mesmo tempo queimando, corroídas (estágio 2) e sufocando,
com o incinerador disparando. O custo de JS por quadro foi:

| Parte | ms por quadro |
|---|---|
| `labFx.update` | 0,04 |
| `labFx.status` | 0,13 |
| `coats.update` | 0,53 |
| `Effects.update` (todas as partículas do jogo) | 0,15 |

No pico havia 271 partículas aditivas e 266 normais, contra limites de 2400 e 1200.
