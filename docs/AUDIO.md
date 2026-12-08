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

### Referência

O timbre foi reconstruído a partir de uma gravação de referência (fuzil de assalto, tiro simples e rajada), medida —
não "de ouvido" — com espectro por bandas de oitava em quatro janelas (ataque 0–8 ms, corpo 8–60 ms, campo inicial
60–200 ms, final 200–400 ms), envelope, largura estéreo e detecção de reflexões, com o piso da música subtraído.
O que a referência mostra, e o que o som antigo não tinha:

| Traço | Referência | Som antigo |
|---|---|---|
| Ataque | blast largo com energia em 250 Hz–1 kHz, topo moderado (4 kHz −13, 8 kHz −19 dB) | médios 16–20 dB abaixo, quase só grave |
| Corpo | boom grave de ruído com centro em ~63 Hz | senoide limpa de ~110 Hz (o "boing" sintético) |
| Campo inicial | parede densa e granulada de ~200 ms, pico em 250 Hz, a 2–4 dB do ataque | caía ~10 dB em 60 ms |
| Estéreo | quase mono (lado/meio −20 dB ou menos) | largo (−7 dB) |
| Reflexão | "slap" escuro a 150–200 ms | ausente |
| Forma de onda | picos achatados e assimétricos (microfone/ouvido saturado) | limpa |
| Rajada | cada tiro é um transiente distinto (+2 a +8 dB) sobre um "wash" contínuo | — |

Limites honestos da análise: a referência é um vídeo com música por baixo de todo o áudio, AAC a 32 kbps (corte em
~16 kHz) e limitação forte; depois de ~200 ms a cauda fica mascarada pela música, e o disparo de pistola do vídeo
ficou encoberto. A comparação foi feita por medição acústica.

### As cinco camadas (`gun()` em `synth.ts`)

Cada camada tem uma função, não só volume:

1. **Ataque** — onda de pressão curta + blast de ruído com energia nos médios-graves (banda centrada em
   `bark × VOICE.atk`), presença 2–8 kHz curta, a "borda" sub-milissegundo, o estalo supersônico (onda-N) para o atirador,
   jato do tambor (revólver) e o sopro lateral do freio de boca.
2. **Corpo** — boom de ruído grave filtrado em torno de `body × VOICE.boom` (≈ 63 Hz no AK), que começa alguns ms depois
   do blast. Sem senoide: peso sem som de brinquedo.
3. **Textura** — o campo denso e granulado (gás, chão, paredes próximas): ruído rosa com bandas planas até ~600 Hz e
   −6 dB/oitava acima, modulação de amplitude aleatória (`grain`), mais ~10 reflexões iniciais escurecendo a cada
   salto; o "rolar" grave dos cartuchos grandes.
4. **Cauda** — decaimento grave-médio no espaço e o primeiro "slap" (cópia escura do blast a 120–280 ms, por classe).
5. **Mecânica** — ferrolho/slide/tambor/correia depois do disparo (só para o atirador).

Depois, o **"microfone"**: um compressor rápido (1,5 ms / 90 ms) puxa o campo para perto do blast e uma saturação
assimétrica (`overload`) achata os picos como na referência. EQ final: médios-graves (260 Hz) à frente, presença
domada, topo escuro.

O AK-47 foi a arma de referência; medido nas mesmas janelas, fica dentro de ~1–3 dB da gravação na maioria das
bandas (ataque com pico em 250–500 Hz, 4 kHz −13, 8 kHz −20; corpo com pico em 63 Hz; campo com pico em 250 Hz).

### Identidade por categoria (`VOICE`)

| Classe | Caráter |
|---|---|
| Fuzil (referência) | blast médio, boom profundo, campo de ~200 ms, slap tardio |
| Fuzil de batalha / metralhadora | mais grave e mais pesado, campo mais longo; LMG um pouco mais curto para a cadência |
| Pistola | "pop" mais agudo e seco, campo curto |
| Revólver | boom maior, jato do tambor, campo mais longo |
| SMG | apertado e rápido: cada tiro da rajada fica distinto |
| Alavanca (repeater) | boom redondo e lento, pouco estalo |
| Precisão / antimaterial | o estalo e o blast mais fortes, campo longo e "rolante" |
| Escopeta | "whump" grave-médio largo, pouco estalo, campo grosso |
| Suprimidas | blast e topo cortados, campo curto, mecânica em evidência |
| Lançadores / bazuca | receitas próprias (tubo "thoonk"; back-blast de ruído grave + rugido do motor, sem tom) |

### Arquivos de cada arma

| Camada | Chave | Conteúdo |
|---|---|---|
| Primeira pessoa | `shot/<id>/fp/<v>` (4 variações) | as cinco camadas, núcleo quase mono com campo levemente largo |
| Cauda | `shot/<id>/tail/<v>` | decaimento da rajada, cortado pelo tiro seguinte |
| Terceira pessoa | `shot/<id>/tp/<v>` | o mesmo timbre visto de fora (mono, sem mecânica nem slap — o espaço vem da reverberação) |
| Estalo | `shot/<id>/crack/<v>` | onda-N supersônica — só toca quando o ouvinte está perto da trajetória |
| Distante | `shot/<id>/dist/<v>` | estampido abafado pelo ar (boom de ruído, não tom) com trem de ecos |

Cada arma tem perfil ajustado à mão (46 perfis) sobre a identidade da classe, então duas armas da mesma categoria não
soam iguais.

**Nível**: cada camada é nivelada por loudness (janela de ~50 ms) para um alvo comum (1ª pessoa −10,5, 3ª −11,5,
distante −15 dB) mais uma fração (`LOUD_K`) da diferença natural da arma, e passa por um limitador. Resultado: o
arsenal fica coerente (diferença de poucos dB entre uma pistola e um .50) sem aumentar o volume de tudo.

**Variação**: as variações têm o mesmo nível e o mesmo caráter; a mesma variação nunca toca duas vezes seguidas e há
uma leve variação de altura/ganho; dentro de cada variação o ruído, o grão, as reflexões e o slap mudam. Em fogo
automático cada atirador mantém só as últimas vozes soando (choke), cada tiro novo **mascara** o campo dos anteriores
(−4,4 dB por tiro, como o ouvido faz) — o resultado é um transiente distinto a cada tiro sobre um "wash" estável, sem
acumular em ronco — e a cauda de rajada é agendada e cancelada pelo tiro seguinte.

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
  com dispersão pequena; assinaturas por categoria; o relatório é realista (campo denso a poucos dB do ataque,
  núcleo quase mono, ataque nos médios e não em sub-grave); compressor / saturação assimétrica / grão; cada relatório é único; variações diferentes com o mesmo nível;
  estalo e distante; IRs; foley e explosões; cada cue de cada recarga (cheia e tática) tem som da própria arma e já
  foi preparado com ela; revólveres nunca usam carregador; ciclo de pump/alavanca/ferrolho; troca; inspeção;
  recarga interrompida; roteiros de terceira pessoa.
- No navegador (build de produção, Chromium): todas as 46 armas — tiro simples e automático, sem duplicatas,
  nível medido na saída, sem clipping; recarga vazia com a sequência de cues; recarga interrompida; outro jogador
  perto/de costas/atrás de parede/longe; recarga remota; ambientes; estresse com 4 jogadores e horda.
