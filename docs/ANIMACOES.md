# Animações em primeira pessoa

O viewmodel (`src/client/render/Viewmodel.ts`) é procedural: não há clipes pré-gravados. Cada quadro, a pose
da arma e das mãos é composta em camadas, e cada camada é contínua no tempo (molas, curvas de suavização e
uma proteção contra saltos). A lógica do jogo (munição, cadência, dano, raycast, rede) não mudou: a animação
só lê o estado dela.

## Camadas, de baixo para cima

1. **Pose base**: quadril ou mira (ADS), por arma (`m.hip`, `m.sight`).
2. **Corpo** (`src/client/render/vmMotion.ts`, `VmMotion`), tudo com molas de segunda ordem (`Spring`,
   frequência em Hz e razão de amortecimento) escaladas pela massa da arma (`WEAPON_MASS`) e reduzidas em
   ADS (a 12 %):
   - **parado**: respiração (~0,24 Hz, mais funda e rápida depois de correr), tremor leve das mãos,
     deriva lenta da postura e um reajuste de empunhadura de vez em quando (a cada 6–13 s);
   - **andar/correr**: o passo da arma trava na fase dos passos da câmera (`PlayerController.bobPhase`), com um
     pequeno atraso, variação de passo a passo e impacto mais seco ao correr;
   - **sprint**: pose de transporte própria de cada família (`HANDLING.sprint`), passo mais pesado e balanço
     dos braços. Pistolas e revólveres vão em "high ready": recolhidos ao peito, cano para cima e cruzando o
     corpo, inclinados. A mão livre solta a arma e balança com a passada, em oposição às pernas, e entra na tela
     no balanço para a frente. Ao parar de correr, ela volta à empunhadura;
   - **inércia**: a arma escorrega e inclina contra o strafe, atrasa ao acelerar e balança ao parar;
   - **mouse**: atraso, inclinação e pequeno excesso atrás do movimento do mouse, limitados (um giro brusco
     nunca joga a arma para fora da tela) e quase nulos em ADS;
   - **agachar, pular e aterrissar**: pose baixa, queda e amortecimento da aterrissagem.
3. **Recuo** por arma (`HANDLING` mais `m.handling`): impulso de recuo, subida, rolagem e desvio lateral. Nas
   automáticas a rajada acumula subida (`climb`) e deriva lateral num padrão; o recuo se recupera
   progressivamente quando o gatilho é solto. Nas semiautomáticas cada tiro tem o impulso cheio. Nas armas
   pesadas o ombro absorve o tiro (a arma inteira sobe e recua).
4. **Ações**: sacar/guardar, recarga, ciclo de ferrolho/bomba/alavanca, inspeção, faca e granada.
5. **Proteção contra saltos** (`Glide`): se a coreografia pedir um salto (troca de alvo da mão, modelo trocado,
   ação interrompida), a arma e cada mão deslizam numa curva suave a partir do que estava na tela. O coice do
   recuo fica fora dela, porque ele deve ser súbito.

## Mãos e braços

- **Dedos**: variantes de malha por pose. A mão direita tem *grip*, *fire* (indicador no gatilho) e *grab*
  (ferrolho, alavanca, giro). A esquerda tem *support*, *open* (em trânsito), *grab* (carregador, cartucho,
  carregador rápido) e *pinch* (alavanca de manejo, ferrolho da pistola, tampa). Por dedo, a curvatura vem de
  `survivorHand`.
- **Braços**: IK analítica de dois ossos (ombro, cotovelo, punho) com vetor de polo, cotovelos para baixo e para
  fora; antebraço e braço com a roupa de cada personagem (mangas arregaçadas mostram a pele).

## Recargas

Cada família tem sua coreografia em `reloadPose`, em tempo normalizado:

- **Apresentação** (`PRESENT`): a arma sobe, vem para o centro e para perto, inclinada e com a boca do cano
  para o lado da mão de apoio, de modo que o encaixe do carregador ou a janela de alimentação fique à vista.
  Ela passa um pouco do ponto e assenta.
- **Carregador destacável**: a mão de apoio pega o carregador, puxa, **leva o carregador vazio na mão** até a
  bolsa (`magCarry`), volta **já com o novo** na mão, alinha, insere e bate. Depois, se a arma estava vazia,
  vem o manejo do ferrolho. Nas pistolas o carregador vazio **cai livre com gravidade e gira** enquanto a mão
  busca o novo.
- **Pistolas**: o ferrolho é puxado pelas serrilhas ou liberado pelo retém. Nos **revólveres** a coreografia
  é própria (`revolverAnim.ts`): tambor aberto, extração, carregador rápido, clipe lunar ou cartucho a
  cartucho, conforme a arma.
- **Espingardas e carregamento por janela**: um cartucho por vez, da bolsa até a janela. Na última vez a mão
  fica na arma.
- **Fuzis de ferrolho, LMG e mecanismos especiais**: ferrolho, tampa, cinta, alavanca, basculante, tubo,
  en-bloc e lâmina, como em `docs/ARSENAL_EXPANSAO.md`.

As marcas de tempo dos sons (`marks`) são as mesmas do foley (`foleyMap`): cada som toca no quadro do contato
visual, uma única vez e em ordem, a qualquer taxa de quadros (testado a 20, 60 e 600 Hz). O relógio da recarga é
o tempo real e alcança o servidor no fim (`finishReload`), então o som não termina antes nem dobra.

## Mira, troca, inspeção e interrupções

- **ADS**: a arma entra em arco (primeiro para a linha do rosto, depois sobe ao olho), com um mergulho e uma
  inclinação durante a transição, e assenta na distância do olho com uma mola curta. Mirando, o centro da mira
  fica no eixo da câmera: o raycast parte do centro da tela e acerta o ponto da mira. Erro testado para todas as
  armas: menos de 1,5 mm na mira traseira e menos de 0,25° na linha de mira.
- **Troca**: ao guardar, a mão de apoio solta primeiro e a arma cai acelerando, girando o cano para baixo. Ao
  sacar, ela sobe desacelerando, passa um pouco do ponto e assenta, e a mão de apoio volta por último. A arma
  só atira quando está pronta (`busy`).
- **Inspeção** por estilo: checagem da câmara nas pistolas, conferência da bomba nas espingardas e toque no
  carregador nas demais.
- **Interrupções**: atirar durante a inspeção, trocar no meio da recarga, cancelar a recarga, faca ou granada.
  A pose desliza para a nova ação (`blend`) e o carregador volta ao lugar.

## Desempenho

Só há matemática por quadro: algumas molas, duas IKs e troca de visibilidade de malhas. Não há alocação de
geometria nem esqueleto animado. Funciona igual em computadores fracos (Chromebook), porque tudo independe da
taxa de quadros (as molas são integradas em subpassos).

## Testes

`tests/animation.test.ts`:

- alinhamento da mira em ADS para todas as armas, e o desvio andando mirando;
- continuidade numa sequência longa de ações encadeadas e interrompidas para todas as armas (velocidade máxima da
  arma e das mãos; antes da proteção, as emendas da coreografia moviam as mãos a 20–95 m/s, ou seja, saltos de
  um quadro);
- os sons da recarga, um de cada, na mesma ordem a 20, 60 e 600 Hz;
- sprint das armas curtas: a arma fica na tela com o cano para cima, a mão livre solta e balança, e volta à
  empunhadura depois;
- arma ocupada até estar pronta, recarga cancelada sem salto, carregador levado na mão, queda com gravidade,
  subida e recuperação do recuo;
- molas, respiração e passo independentes da taxa de quadros, e o limite da inércia do mouse.
