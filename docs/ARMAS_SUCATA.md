# Armas de sucata (12 comuns de parede)

Doze armas improvisadas, montadas com sucata, vendidas **só na parede**. Nenhuma sai da Caixa Misteriosa
(`boxWeight: 0`). São armas de começo de partida: baratas, úteis nas primeiras rodadas e sempre mais fracas
que as raras, épicas e lendárias.

## Onde está cada coisa

| Camada | Arquivo |
|---|---|
| Definições e balanceamento | `src/shared/weapons.ts` (`SCRAP_IDS`, família `scrap`, `wallCost`, `wallRound`) |
| Paredes por mapa | `src/shared/mapgen.ts` (`WALLBUY_SCRAP_SLOTS = 6`, `WALLBUY_SCRAP_EARLY = 2`) |
| Rodada mínima de compra | `src/shared/sim/Simulation.ts` (nega a compra com "Disponível a partir da rodada N") |
| Projéteis, nuvens, choque e derrubada | `src/shared/sim/combat.ts`, `src/shared/sim/ai.ts` |
| Modelos e animações em primeira pessoa | `src/client/render/scrapModels.ts` (um `ScrapScript` por arma) |
| Marcas de tempo da recarga e do ciclo | `src/client/scrapMarks.ts` (compartilhadas entre animação e som) |
| Projéteis modelados, clarões e impactos | `src/client/render/scrapFx.ts`, `src/client/render/pickups.ts` |
| Tinta e veias de choque nas criaturas | `src/client/render/coats.ts`, `src/client/render/enemyViews.ts` |
| Síntese do disparo, foley e impactos | `src/client/audio/scrapSynth.ts`, `src/client/audio/prims.ts` |
| Mapa de eventos sonoros por arma | `src/client/audio/foleyMap.ts` (`SCRAP_CUES`) |

## As armas

| Arma | id | Custo | Rodada | Dano | Pente / reserva | Comportamento |
|---|---|---|---|---|---|---|
| Atirador de Lixo | `junk` | 650 | 1 | 30 × 5 | 6 / 36 | punhado de sucata (porca, parafuso, gargalo, lata) com queda balística, padrão largo |
| Estilingue Reforçado | `sling` | 350 | 1 | 62 | 8 / 64 | pedra ou esfera de aço, preciso, cabeça ×3,6 |
| Pistola de Pregos | `nailer` | 450 | 1 | 32 | 24 / 144 | pneumática, rápida, o prego atravessa um corpo e fica cravado na parede |
| Lança-Coco | `coconut` | 850 | 3 | 150 | 1 / 18 | coco com física (quica 2 vezes) que derruba a criatura |
| Canhão de Cano | `pipecannon` | 750 | 2 | 56 × 8 | 1 / 16 | tiro único brutal de perto, recarga lenta com o cano para cima |
| Lança-Foguetes de Garrafa | `bottlerocket` | 1000 | 3 | 55 + 130 em área | 4 / 24 | foguetinhos que serpenteiam e estouram como fogos |
| Zarabatana Industrial | `dartgun` | 600 | 1 | 22 | 30 / 180 | automática a ar, dardos que ficam cravados |
| Choque de Bolso | `shock` | 750 | 2 | 40 | 16 / 96 | arco elétrico que salta para 1 vizinho e deixa a criatura 50% mais lenta por 2,2 s |
| Arpão Improvisado | `harpoon` | 1100 | 3 | 420 | 1 / 14 | arpão pesado com recarga própria (elásticos), crava na parede |
| Lança-Tinta | `paint` | 700 | 2 | 18 | 40 / 160 | cápsulas que viram nuvem colorida; a criatura dentro dela perde o alvo e tateia |
| Revólver de Sucata | `scraprevolver` | 800 | 1 | 96 | 5 / 40 | cinco tiros pesados, recarga bala a bala pela portinhola |
| Dupla de Cano | `doublebarrel` | 900 | 2 | 40 × 8 | 2 / 30 | dois tiros, padrão largo e achatado (`spreadAspect 1.7`) |

Cada mapa pendura 6 das 12. Pelo menos 2 delas são vendidas desde a rodada 1 e ficam na sala inicial. As demais
ficam nas salas atrás da primeira porta (a área inicial, só de comuns), uma por sala sempre que der. Nas armas liberadas mais tarde, o quadro de giz da parede
mostra "RODADA N+".

### Efeitos especiais (todos decididos na simulação compartilhada)

- **Derrubada (Lança-Coco):** `knockDown` com a duração do projétil. O Brutamontes resiste.
- **Choque:** flag `EF_SHOCK` no snapshot. A criatura anda mais devagar, e o cliente desenha veias azuis
  que piscam (`coats.ts`) e faíscas.
- **Tinta:** a nuvem (`clouds` no snapshot) cega quem está dentro. Com `EF_PAINT` mais a cor nos bits 11–12,
  a criatura perde o alvo e só golpeia o que esbarra. O Brutamontes fica cego por metade do tempo.
  A criatura fica coberta de manchas e escorridos da cor da cápsula.
- **Explosão de garrafa:** evento `explode` com `k: 'bottle'`, que gera fogos (não usa a explosão da bazuca)
  e um som próprio de rojão.

## Animações

Cada arma tem seu próprio `ScrapScript` em `scrapModels.ts`. A mão esquerda tem alvos e posturas próprios,
e as peças móveis são do modelo: tampa do reservatório, elásticos, cão, tambor, canos basculantes, isqueiro
e carretel. Cada script cobre:

- **repouso:** respiração e movimento corporal da camada `vmMotion`;
- **disparo e recuo:** recuo próprio de cada arma (`handling`) e peças que se movem no tiro;
- **recarga:** cheia e vazia, com marcas de tempo em `scrapMarks.ts`;
- **mira (ADS):** alça e massa próprias de cada arma;
- **troca de arma** (sacar e guardar) e **inspeção**.

O teste `tests/animation.test.ts` garante que não há saltos de pose: velocidade de posição abaixo de 6 m/s,
rotação abaixo de 30 rad/s e mãos abaixo de 10 m/s, inclusive ao atirar no meio da inspeção. As recargas
foram revisadas quadro a quadro para que nada atravesse a câmera.

## Som

Nenhuma arma reaproveita o disparo de outra, nem com mudança de *pitch*. Cada receita em `scrapSynth.ts`
modela a fonte física do som:

| Arma | Fonte do disparo |
|---|---|
| Atirador de Lixo | baque de ar comprimido no galão e chocalho de sucata |
| Estilingue | estalo do tubo de borracha e assobio da pedra |
| Pistola de Pregos | válvula pneumática, martelo e cliques do pente |
| Lança-Coco | "tunk" grave do sino e mola descomprimindo |
| Canhão de Cano | detonação abafada no tubo, ressonância do cano e chiado do registro |
| Lança-Foguetes | chiado do pavio e assobio do foguete |
| Zarabatana | sopro curto de ar com pequena cauda |
| Choque | descarga do capacitor (zumbido e crepitação) |
| Arpão | estalo dos elásticos e "thwang" da haste |
| Lança-Tinta | "pof" de CO2 e cauda de borbulho |
| Revólver de Sucata | modelo de revólver com chocalho do tambor e chapa batendo |
| Dupla de Cano | dois tubos desafinados entre si, chiado do chumbo e vibração da costela |

Também são próprios de cada arma (`SCRAP_FOLEY`):

- recarga, preparo, sacar e guardar;
- tiro em seco;
- impactos: porca, pedra, prego, coco, arpão, tinta, dardo e faísca;
- o "puf" da nuvem de tinta.

Os impactos tocam em posição 3D (`Audio.impact`). Os que caem no chão mudam de timbre conforme a superfície.
Há um limite de um impacto por evento a cada 30 ms, e nada toca além de 32 m.

A recarga em terceira pessoa usa as mesmas marcas de tempo da animação. O teste `tests/audio.test.ts`
garante que:

- a sonoridade fica dentro da faixa do arsenal;
- cada evento citado existe no banco de sons;
- os roteiros de recarga e de ciclo estão ordenados.

## Rede

Os eventos de disparo (`shot`), impacto de projétil (`pimpact`), arco elétrico (`zap`) e explosão saem
uma vez da simulação e são reproduzidos por todos os clientes.

O projétil leva a `variant` no snapshot, então todos veem o mesmo pedaço de sucata e a mesma cor de tinta.
As nuvens e os estados de choque e tinta chegam pelo snapshot, não por evento, e por isso não duplicam
ao reconectar.

## Desempenho

- Os projéteis são malhas pequenas e mescladas.
- Pregos, dardos e arpões cravados usam um `InstancedMesh` com limite fixo.
- As nuvens têm limite de `MAX_CLOUDS = 10`. Cada uma mantém cerca de 13 baforadas vivas, o que limita
  o *overdraw* em GPUs fracas.
- Os revestimentos de tinta e choque reaproveitam a geometria da criatura e cobrem só as 9 maiores partes
  de cada uma (`COAT_PARTS`). Medição em renderizador por software, 800×450: 12 criaturas, 6 com tinta,
  6 com choque e 6 nuvens somam cerca de 70 chamadas de desenho a mais. Antes do limite eram mais de 400.
- Nenhum som é sintetizado na hora do tiro: tudo vem do banco pré-renderizado na troca de arma
  (`prepareWeapon`).
