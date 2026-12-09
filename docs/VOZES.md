# Falas dos sobreviventes — sistema e roteiro de gravação

Os sobreviventes gritam durante o combate: provocam a horda ao lançar granada, pedem socorro quando caem,
pedem cobertura ao recarregar e comemoram quando tiram uma arma épica ou lendária da caixa.

O sistema está pronto e ligado ao jogo. **Faltam só as gravações:** sem elas o jogo simplesmente não fala
(nenhum áudio provisório é tocado no lugar). Para ligar uma voz, basta colocar os arquivos nas pastas abaixo e
publicar.

## 1. Direção de voz (vale para todas as gravações)

A prioridade é a interpretação. Nada de voz de GPS, de narração ou de leitura de texto.

- **Gritado de verdade**, projetado como no meio de um tiroteio, mas com as palavras claras.
- **Cada categoria tem sua emoção**: agressividade na granada, desespero na queda, pressa na recarga,
  euforia na arma boa. Não grave tudo com a mesma entonação.
- **Variação**: grave 2 ou 3 takes de cada frase com intensidades e ritmos diferentes (o jogo sorteia entre
  eles). Cada take é uma interpretação de verdade, não a mesma gravação editada.
- **Personalidade**: descontraído, agressivo, irreverente, exagerado. Soldados desesperados, não locutores.
- **Uma voz por personagem**: cada sobrevivente precisa de um ator ou uma interpretação própria. **Não**
  altere o pitch de uma gravação para fazer outro personagem.

### Identidade vocal de cada sobrevivente

| Voz (pasta) | Personagem | Identidade |
|---|---|---|
| `vega` | Vega, Engenheira | feminina, médio-aguda, rápida e sarcástica; grita cortante e ri da desgraça |
| `kade` | Kade, Soldado | masculina grave e rouca, sargento de quartel; frases secas e latidas, muito volume |
| `marlow` | Marlow, Médica | feminina, médio-grave, nervosa e intensa; fala atropelada, grito que falha no desespero |
| `ossian` | Ossian, Saqueador | masculina arranhada, malandro desequilibrado; arrasta as vogais e gargalha nos gritos |
| `padrao` | quem ainda não tem voz própria | masculina média, soldado debochado |

Se um personagem ainda não tem gravações, ele usa a voz `padrao`. Dá para começar só com a `padrao` e
acrescentar as outras depois.

## 2. Roteiro (o que gravar)

O **nome do arquivo** está na primeira coluna. Takes extras: `nome_2`, `nome_3`...

### Grenade — ao lançar uma granada
Agressivo, provocando a horda, explosivo e rápido. O grito acompanha o arremesso, sem respiração antes.

| Arquivo | Frase | Interpretação |
|---|---|---|
| `estoura-o-cu-desses-arrombados` | ESTOURA O CU DESSES ARROMBADOS! | gritado com prazer, acento forte em "ESTOURA" e "ARROMBADOS", soltando o ar no arremesso |
| `engole-essa-filha-da-puta` | ENGOLE ESSA, FILHA DA PUTA! | provocação rápida e cuspida; pausa mínima na vírgula; "PUTA" esticado |
| `coloca-no-cu-porra` | COLOCA NO CU, PORRA! | curto e explosivo, como quem acerta um soco; "PORRA" no ápice do grito |

### Downed — ao cair e precisar ser reanimado
Desespero de verdade, dor e urgência, cercado de zumbis. Algumas mais sofridas, outras mais engraçadas.

| Arquivo | Frase | Interpretação |
|---|---|---|
| `me-ajuda-aqui-porra` | ME AJUDA AQUI, PORRA! | pedido desesperado, voz falhando de dor; "PORRA" quase chorando de raiva |
| `comeram-meu-rabo` | COMERAM MEU RABO! | cômico mas sofrido: indignação e dor juntas, como quem não acredita que caiu |
| `me-revive-logo-filho-da-puta` | ME REVIVE LOGO, FILHO DA PUTA! | urgência máxima e irritação; rápido, atropelando as palavras |
| `puta-que-pariu-me-fudi` | PUTA QUE PARIU, ME FUDI! | grito de dor que vira frustração; "PARIU" alto, "ME FUDI" derrotado |

### Reload — ao começar uma recarga
Urgência e pressa, voz projetada, vulnerável, pedindo ajuda no meio do cerco.

| Arquivo | Frase | Interpretação |
|---|---|---|
| `me-da-cobertura-porra` | ME DÁ COBERTURA, PORRA! | ordem gritada e apressada, sem fôlego |
| `essa-desgraca-acabou-a-municao` | ESSA DESGRAÇA ACABOU A MUNIÇÃO! | revolta com a arma, falado rápido enquanto troca o carregador |
| `municao-do-satanas` | MUNIÇÃO DO SATANÁS! | xingamento indignado, quase engraçado; "SATANÁS" arrastado |

### EpicWeapon — arma ÉPICA da caixa
Comemoração explosiva, confiante e arrogante, sensação de poder.

| Arquivo | Frase | Interpretação |
|---|---|---|
| `agora-esses-filhos-da-puta-vao-ver` | AGORA ESSES FILHOS DA PUTA VÃO VER! | ameaça confiante, sorriso na voz |
| `esses-arrombados-tao-fudidos` | ESSES ARROMBADOS TÃO FUDIDOS! | deboche arrogante, saboreando cada palavra |
| `agora-que-eu-estouro-o-cu-desses-putos` | AGORA QUE EU ESTOURO O CU DESSES PUTOS! | empolgação crescente até o fim da frase |
| `era-disso-que-eu-tava-falando` | ERA DISSO QUE EU TAVA FALANDO! | comemoração de quem acertou na loteria, quase rindo |

### LegendaryWeapon — arma LENDÁRIA da caixa
As **mesmas quatro frases**, numa segunda interpretação **muito mais intensa**: a maior comemoração do jogo.

| Arquivo | Frase | Interpretação |
|---|---|---|
| `agora-esses-filhos-da-puta-vao-ver` | AGORA ESSES FILHOS DA PUTA VÃO VER! | berrado no limite, triunfante, como um grito de guerra |
| `esses-arrombados-tao-fudidos` | ESSES ARROMBADOS TÃO FUDIDOS! | euforia insana, risada no meio da frase |
| `agora-que-eu-estouro-o-cu-desses-putos` | AGORA QUE EU ESTOURO O CU DESSES PUTOS! | grito de vitória do começo ao fim, sem segurar nada |
| `era-disso-que-eu-tava-falando` | ERA DISSO QUE EU TAVA FALANDO! | explosão de alegria, "ERA DISSO" quase rouco de tanto gritar |

Se a pasta `LegendaryWeapon` de uma voz estiver vazia, o jogo usa as gravações da `EpicWeapon`, um pouco mais
altas.

## 3. Especificação técnica das gravações

- Português brasileiro, uma frase por arquivo, sem música ou efeitos.
- Mono, 44,1 ou 48 kHz, WAV 24 bits (ou o melhor formato que o estúdio entregar).
- Microfone a uns 30–50 cm, com espaço para gritar sem distorcer: **nada de clipping**. Na dúvida, grave mais
  baixo; o volume é ajustado depois.
- Sala seca (sem eco), sem ruído de fundo.
- Comece a gritar logo: o script de preparação corta o silêncio, mas não corta respiração longa antes da frase.

## 4. Como colocar as gravações no jogo

1. Organize os arquivos assim (uma pasta por categoria, com os nomes do roteiro):
   ```
   gravacoes-kade/
     Grenade/engole-essa-filha-da-puta.wav
     Grenade/engole-essa-filha-da-puta_2.wav
     Downed/comeram-meu-rabo.wav
     ...
   ```
2. Rode o script de preparação (precisa do `ffmpeg`), indicando a voz:
   ```bash
   node scripts/prepare-voices.mjs gravacoes-kade kade
   ```
   Ele converte para mono, corta ruído grave e o silêncio antes e depois do grito, normaliza o volume
   (-16 LUFS, pico -1,5 dBTP) e grava MP3 em `src/client/assets/voice/kade/<Categoria>/`.
3. Teste no jogo (`npm run dev:client`), faça o commit e publique. Nenhuma linha de código precisa mudar.

Também dá para copiar os arquivos à mão para `src/client/assets/voice/<voz>/<Categoria>/` (formatos aceitos:
mp3, ogg, wav, m4a, opus).

**Frases novas** entram do mesmo jeito: um arquivo novo na pasta da categoria já faz parte do sorteio. Para
documentar o texto e a direção dela, acrescente-a em `VOICE_LINES` (`src/client/audio/voiceLines.ts`) e neste
roteiro.

## 5. Como o sistema funciona

Arquivos: `src/client/audio/voiceLines.ts` (catálogo, regras, leitura das pastas, normalização),
`src/client/audio/Voice.ts` (diretor central) e `Audio.voice()` (reprodução e espacialização).

| Categoria | Quando fala | Prioridade | Intervalo mínimo da categoria |
|---|---|---|---|
| Downed | o jogador cai (vida chega a zero), uma vez por queda | 5 | — |
| LegendaryWeapon | pega arma lendária da caixa | 4 | — |
| EpicWeapon | pega arma épica da caixa | 3 | — |
| Grenade | lança uma granada | 2 | 2,5 s |
| Reload | uma recarga começa (aceita pelo servidor) | 1 | 6 s |

- **Uma fala por vez por jogador.** Uma fala só interrompe outra de prioridade **menor**: nada corta a queda.
- **Eventos simultâneos**: só o mais importante fala.
- **Fôlego**: 0,6 s depois de uma fala antes de outra de prioridade igual ou menor.
- **Variedade**: sorteio entre as frases, nunca a mesma duas vezes seguidas; sorteio entre os takes da frase.
- **Nada falso**: a fala sai do evento real do servidor (recarga aceita, granada lançada, queda, arma da caixa).
  Recarga com o pente cheio, sem munição ou de armas que não recarregam não gera fala; ser reanimado ou ficar
  no chão não repete a queda; arma comum ou rara não comemora. A granada do próprio jogador fala no instante
  em que a tecla é apertada, junto com a animação, sem esperar a rede.
- **Multiplayer**: cada evento chega uma única vez a cada jogador. A sua fala toca perto, sem espacialização,
  e a música baixa um pouco por baixo dela. A fala dos outros sai da posição deles e acompanha o movimento,
  diminui com a distância, perde agudos de longe, fica abafada atrás de paredes e ganha a reverberação do
  lugar onde eles estão. No máximo 3 jogadores gritando ao mesmo tempo (a sua fala sempre passa).
- **Mixagem**: cada gravação é normalizada ao ser carregada (nível da fala em -14 dBFS, sem passar do pico),
  depois passa por um barramento próprio: corte de graves (110 Hz), realce de presença em 3,2 kHz para as
  palavras atravessarem os tiros e compressão leve; o limitador geral evita distorção.
- **Configurações**: "Falas dos personagens" ajusta o volume; 0% desliga.

## 6. Gravações atuais

Geradas com ElevenLabs (modelo `eleven_v4`, tags de direção como `[shouting]`, `[screaming]`, `[laughs maniacally]`),
cada categoria numa tomada só, separada por pausas e cortada por silêncio; depois passaram por
`scripts/prepare-voices.mjs`. Vozes da biblioteca do ElevenLabs, uma por personagem (timbres diferentes, sem
alterar o pitch de uma mesma gravação):

| Voz do jogo | Voz ElevenLabs | Pronto | Falta |
|---|---|---|---|
| `kade` | Márcio (grave, intensa) | tudo, 2 takes por frase | — |
| `vega` | Bianca (aguda, expressiva) | Grenade (2 takes), Downed, Reload, LegendaryWeapon | EpicWeapon |
| `marlow` | Lucinda (médio-grave, rouca) | Grenade | Downed, Reload, EpicWeapon, LegendaryWeapon |
| `ossian` | Nikolas (enérgico, debochado) | Grenade, EpicWeapon (também usado na lendária) | Downed, Reload, LegendaryWeapon |
| `padrao` | — | — | vazia de propósito: com ela vazia, ninguém grita com a voz de outro personagem |

Categoria sem gravação fica em silêncio para aquele personagem (a lendária usa a épica, se existir). Para
completar, gere ou grave as frases que faltam e coloque-as como descrito na seção 3.
