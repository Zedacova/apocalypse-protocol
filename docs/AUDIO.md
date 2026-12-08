# Sound design das armas

Todo o áudio das armas é **sintetizado no navegador** com DSP offline (nenhum arquivo é baixado e nada de áudio
trafega pela rede: o servidor só envia os eventos do jogo — tiro, recarga, troca, explosão — e cada cliente toca
os sons da sua própria cópia do banco). A síntese roda num *Web Worker* e gera, uma vez por chave, buffers curtos que
ficam num banco com orçamento de memória.

```
src/client/audio/
  dsp.ts             blocos de DSP: ruídos, biquads, envelopes, onda de Friedlander, onda-N, ressonadores modais,
                     saturação, medição de loudness, limitador, reflexões, decorrelação
  weaponProfiles.ts  perfil acústico por arma (SHOT_PROFILE: classe, potência, corpo, "bark", brilho, estalo
                     supersônico, mecanismo, aço, cauda, tamanho...) e família de manuseio (HANDLING)
  synth.ts           receitas: camadas do disparo, cauda, terceira pessoa, estalo, distante, foley, explosões, IRs
  bankWorker.ts      renderiza as chaves fora da thread principal (buffers transferidos, sem cópia)
  bank.ts            SoundBank: LRU com orçamento de 72 MB, IRs fixos, fallback síncrono raro (contado em diagnóstico)
  foleyMap.ts        cue da animação → eventos de foley da arma; roteiros de recarga/ciclo para outros jogadores
  Audio.ts           motor: barramentos, vozes, propagação 3D, ambientes, mixagem, API do jogo
```

## Disparo em camadas

Cada tiro é montado a partir de camadas renderizadas para aquela arma:

| Camada | Chave | Conteúdo |
|---|---|---|
| Primeira pessoa | `shot/<id>/fp/<v>` (4 variações) | transiente (Friedlander), corpo grave, "bark" médio, ar/brilho, mecânica da ação (ferrolho, slide, tambor, gás), ressonância do aço — estéreo |
| Cauda | `shot/<id>/tail/<v>` | reflexões e decaimento próprios da arma, cortado pelo tiro seguinte em rajada |
| Terceira pessoa | `shot/<id>/tp/<v>` | mesmo timbre visto de fora (menos mecânica, mais corpo da boca do cano) |
| Estalo | `shot/<id>/crack/<v>` | onda-N supersônica — só toca quando o ouvinte está perto da trajetória |
| Distante | `shot/<id>/dist/<v>` | relatório filtrado pelo ar com trem de ecos, para quem ouve de longe |

Assinaturas por categoria: pistolas secas e curtas, revólveres com estalo do cilindro e corpo maior, SMGs leves e
rápidas, fuzis com estalo forte e cauda média, DMR/precisão com corpo grave e cauda longa, escopetas largas e graves,
metralhadoras com corpo pesado e mecânica de ferrolho aberto, armas suprimidas (Hush, Wraith) com o "tuf" do supressor e o
ferrolho em evidência, lançadores com o "thump" e a mecânica, plasma/arco com camadas próprias. Cada arma tem perfil
ajustado à mão (46 perfis), então duas armas da mesma categoria não soam iguais.

**Nível**: cada camada é nivelada por loudness (janela de ~50 ms) para um alvo comum (1ª pessoa −10,5, 3ª −11,5,
distante −15 dB) mais uma fração (`LOUD_K`) da diferença natural da arma, e passa por um limitador. Resultado: o
arsenal fica coerente (diferença de poucos dB entre uma pistola e um .50) sem aumentar o volume de tudo.

**Variação**: as variações têm o mesmo nível e o mesmo caráter; a mesma variação nunca toca duas vezes seguidas e há
uma leve variação de altura/ganho. Em fogo automático cada atirador mantém só as últimas vozes soando (choke), e a
cauda de rajada é agendada e cancelada pelo tiro seguinte — a cadência continua nítida.

## Foley sincronizado com a animação

As recargas **não são um arquivo único**: o `Viewmodel` emite *cues* nos quadros exatos da animação
(`magRelease`, `magOut`, `magDrop`, `magPouch`, `magIn`, `magSeat`, `chargeBack`/`chargeFwd`, `slideLock`,
`coverOpen`/`beltLay`/`coverClose`, `shellGrab`/`shellIn`, `boltLift`/`boltPull`/`boltPush`/`boltLock`,
`clipIn`/`strip`/`ping`, `breakOpen`/`extract`/`breakClose`, `cellOut`/`cellIn`/`chargeUp`...). Cada cue vira um
ou mais eventos de foley daquela arma (`foley/<evento>/<tamanho>/<v>`), com o tamanho/material do mecanismo.

- **Revólveres** usam só sons de revólver (cão, abertura do tambor, vareta extratora, cápsulas caindo, cartucho a
  cartucho ou *speedloader*, indexação, giro, fechamento). O Lodestar (basculante) abre e fecha a báscula.
- **Pump**, **alavanca**, **ferrolho**, ***straight-pull*** (Requiem: sem levantar/baixar a manopla), ***en-bloc***
  (Garrison: pente no bolso, clipe, ferrolho batendo, "ping" ao esvaziar), **cinta** (Ravager) × **prato**
  (Bulwark, sem som de cinta), **basculantes**, **lançadores** e **energia** têm cada um sua sequência.
- O relógio da recarga segue o tempo real (não o `dt` limitado dos quadros lentos), e quando o servidor termina a
  recarga com a animação um pouco atrasada (até 0,6 s) ela acelera o trecho final em 0,18 s, tocando os últimos sons
  (encaixe, ferrolho, fechamento) em ordem — eles nunca são cortados por queda de FPS. Marcas cruzadas no mesmo quadro
  saem em ordem de tempo; o revólver carregado pela portinhola emite todos os cartuchos cruzados.
- Recarga interrompida (troca de arma) para de emitir cues na hora; troca de arma tem `holster` + `draw`;
  inspeção tem manuseio e toque no carregador; disparo em seco é diferente por mecanismo (percussor, cão, ferrolho,
  energia).
- **Cápsulas e carregadores** caem no chão com o som da superfície (concreto, metal, madeira, terra) no primeiro
  impacto real da física, com limite de vozes.

## Espaço 3D

- Posição real da fonte (segue o jogador que se move), atenuação por distância, **diretividade** (atirar para longe
  do ouvinte é mais baixo e mais abafado), absorção do ar com a distância, cross-fade camada próxima → distante,
  atraso pela velocidade do som acima de 25 m.
- **Estalo supersônico** só quando a bala passa perto do ouvinte.
- **Oclusão** por linha de visada: fonte atrás de parede fica abafada e com mais reverberação.
- **Ambientes**: o tipo de sala vira um espaço acústico (pequeno, sala, corredor, túnel, salão, aberto) com resposta
  ao impulso própria; ao mudar de sala os dois convolvers fazem cross-fade; ao ar livre há eco de "slap".
- **Mix de primeira pessoa** separado: o seu tiro vai num barramento próprio, abaixa levemente o mundo e a música
  (ducking) e tem cauda própria; tiros de outros jogadores passam pela compressão do mundo.

## Multiplayer

O tiro remoto usa a origem e a direção do evento do servidor, com o dono do evento como "dono" da voz (sem duplicar o
seu próprio tiro). Recargas e trocas de outros jogadores tocam roteiros de foley posicionais (`reloadScript`) com o
mesmo tempo da recarga no servidor e são cortadas se ele trocar de arma no meio.

## Mixagem e desempenho

Barramentos: 1ª pessoa → efeitos, mundo → compressor do mundo → efeitos, foley → efeitos; efeitos → master →
compressor de "cola" → limitador → saída. Compensação de densidade quando muitas vozes soam juntas.
**Orçamento de vozes**: 40, ou 26 em máquinas fracas (≤ 4 núcleos ou ChromeOS), com roubo por prioridade.
O banco é preparado ao equipar a arma (e para as armas dos outros jogadores), em segundo plano.

## Testes

- `tests/audio.test.ts`: todas as camadas de todas as armas renderizam sem NaN e sem clip; nível dentro do alvo e
  com dispersão pequena; assinaturas por categoria; cada relatório é único; variações diferentes com o mesmo nível;
  estalo e distante; IRs; foley e explosões; cada cue de cada recarga (cheia e tática) tem som da própria arma e já
  foi preparado com ela; revólveres nunca usam carregador; ciclo de pump/alavanca/ferrolho; troca; inspeção;
  recarga interrompida; roteiros de terceira pessoa.
- No navegador (build de produção, Chromium): todas as 46 armas — tiro simples e automático, sem duplicatas,
  nível medido na saída, sem clipping; recarga vazia com a sequência de cues; recarga interrompida; outro jogador
  perto/de costas/atrás de parede/longe; recarga remota; ambientes; estresse com 4 jogadores e horda.
