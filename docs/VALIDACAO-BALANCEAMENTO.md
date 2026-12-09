# Validação do balanceamento

Os números da horda ficam em `src/shared/balance.ts`, e os da economia em `src/shared/constants.ts` (`POINTS`).
As tabelas completas por rodada e por arma ficam em `docs/BALANCEAMENTO.md` (`npm run balance`).

## Infectados especiais (dezembro de 2026)

Constantes em `SPECIALS` (`src/shared/balance.ts`), definições em `src/shared/enemies.ts`, comportamento em
`src/shared/sim/specials.ts`. Testes em `tests/specials.test.ts` e `tests/server.test.ts`.

### Vida na rodada de estreia (dificuldade normal)

| Criatura | Rodada | Raridade | Peso | Vida | Comum na rodada | Razão | Dano | Pontos (× comum) |
|---|---|---|---|---|---|---|---|---|
| Aracnídeo | 5 | incomum | 9 | 240 | 300 | 0,80 | 30 (queda 34) | 3 |
| Inchado | 6 | incomum | 8 | 560 | 350 | 1,60 | 40 (estouro 34) | 2,5 |
| Gritador | 8 | incomum | 6 | 405 | 450 | 0,90 | 25 | 3 |
| Hospedeiro | 10 | especial | 4 | 990 | 550 | 1,80 | 38 | 5 |
| Desmembrado | 11 | especial | 4 | 839 | 599 | 1,40 | 30 (agarrão 9/0,35 s) | 6 |
| Espectro | 17 | especial | 3,5 | 650 | 867 | 0,75 | 42 (investida) | 6 |
| Aberração | 21 | especial | 2,5 | 3272 | 1024 | 3,20 | 40 | 8 |

Nenhuma passa da vida de um Brutamontes; os parasitas têm menos de 40% da vida de um comum. O teste
"no artificial health inflation" verifica isso nas rodadas 10, 21 e 30.

### Quantos ao mesmo tempo (limite por raridade, `specialCap`)

| Rodada | Incomuns (1 jogador) | Incomuns (4) | Especiais (1) | Especiais (4) | Parasitas por Hospedeiro |
|---|---|---|---|---|---|
| 5–6 | 1 | 1 | 0 | 0 | 3 |
| 8–11 | 2 | 3 | 1 | 1 | 3–4 |
| 15–17 | 3 | 4 | 1 | 2 | 4 |
| 21+ | 4 | 5 | 2 | 3 | 5 |

Cada tipo tem 1 vivo nas suas 2 primeiras rodadas. No sorteio de 3000 inimigos na rodada 30 (2 jogadores), os comuns
são 47% e os sete especiais somados ficam abaixo de 30%. Nas simulações das rodadas 5, 6, 8, 10, 11, 17 e 21 cada
estreante aparece, sozinho, e nenhum tipo aparece antes da sua rodada.

### Janelas de reação

Aviso mínimo antes de cada habilidade: Gritador 1,0 s, Aberração 0,85 s + 0,3 s de viagem do braço, Inchado 0,8 s,
Espectro 0,5 s, Aracnídeo 0,5 s, Desmembrado 0,45 s. Agarrão no máximo 1,5 s; puxão no máximo 1,4 s. Dano durante o
aviso ou a pegada (12–18% da vida) cancela o grito, solta o agarrão e o puxão.

### Desempenho

Com 21 especiais, 12 parasitas, 4 nuvens e 4 jogadores, um passo de simulação mais o snapshot fica abaixo de 8 ms
(o teste de desempenho em `tests/specials.test.ts`). Modelos: 800 a 9000 triângulos cada; efeitos com menos de 60
partículas por evento; nuvens com 7 sprites e no máximo 6 nuvens.

## Mapas expandidos e barricadas (dezembro de 2026)

Constantes em `BARRICADE` (`src/shared/balance.ts`); comportamento em `src/shared/sim/barricades.ts`.

### Tamanho dos mapas (30 sementes)

| | Antes | Agora |
|---|---|---|
| Grade | 68×68 | 104×104 |
| Salas | 16–20 (média 18) | 28–33 (média 30) |
| Área de chão | 1× | 1,9×–3,4× (média 2,4×) |
| Entradas com barricada | — | 59–73 (média 66); 2 na área inicial |

A sala inicial é a mesma do gerador original, campo a campo (`tests/barricades.test.ts`, 25 sementes).

### Abertura dos mapas: salas amplas, colunatas e átrio (30 sementes)

Comparação com a versão anterior do mapa expandido (104×104). Medido com o gerador em 30 sementes; a sala inicial
continua idêntica à do gerador original (`tests/barricades.test.ts`) e as novas regras têm testes próprios em
`tests/mapExpansion.test.ts`.

| | Antes (104×104) | Agora (128×128) |
|---|---|---|
| Salas | 28–33 (média 30) | 35–41 (média 37,5) |
| Área de chão | 2 268 células | 5 060 células (2,2×) |
| Área média / mediana das salas | 311 / 261 m² | 552 / 521 m² |
| Maior sala | 837 m² | 1 441 m² (Grande Átrio ou salão) |
| Salas com 400 m² ou mais | 8,9 | 23,2 |
| Corredores de 2 células | 7,4 por mapa | 0 (galerias de 3–4 células) |
| Passagens de 2 células (4 m) | 73% | 6% (só as portas originais da sala inicial) |
| Largura média das passagens | 4,5 m | 8,8 m (portas de 3–5 células e colunatas) |
| Pé-direito médio | 4,7 m | 7,0 m (salões 9 m, depósitos 8,5 m, átrio 10 m) |
| Obstáculos sólidos por célula de chão | 0,088 | 0,054 (soltos, longe das paredes) |
| Luzes por célula de chão | 0,082 | 0,065 (penduradas, mais queimadas, um quadrante escuro) |
| Entradas com barricada | 66 | 113 |
| Tempo de geração | 8 ms | 11 ms |

Estrutura nova:

- **Colunata:** toda ligação aberta entre duas salas (fora a sala inicial) abre a parede inteira que elas
  compartilham, com um pilar a cada 4 células (vãos de 6 m) e viga na altura do teto mais baixo menos 0,8 m.
- **Grande Átrio** (1 ou 2 por mapa, sempre pelo menos 1): 36–44 × 32–38 m, teto de 10 m, anel de colunas
  a 8 m das paredes formando nave e corredores laterais, monumento 2×2 células no centro.
- **Pilares estruturais:** salões com grade a cada 4 células e faixa livre de 6 m junto às paredes; depósitos e
  garagens grandes com grade a cada 5 células.
- **Obstáculos:** só em células que não encostam na parede (salas com 6+ células de lado) e sem nada sólido nas 8
  células em volta, então todo obstáculo pode ser contornado.
- **Sem mezanino:** a sala com plataforma elevada e escada saiu do mapa expandido (o gerador original, de onde
  vem a sala inicial, continua com ela). As salas desta seção foram depois substituídas (ver a seção seguinte).
- **Rotas:** 90% das salas vizinhas ganham uma ligação extra; dentro da mesma zona ela é uma passagem aberta (rota
  de fuga gratuita), entre zonas uma porta comprável.

Navegação e desempenho:

- 16 zumbis colocados nas salas mais distantes de 3 mapas, com as portas abertas, alcançam um sobrevivente parado
  no átrio (teste em `tests/mapExpansion.test.ts`); todas as entradas continuam alcançáveis (`validateMap`).
- Campo de fluxo (Dijkstra por jogador): leitura direta das tabelas e altura de degrau só nas escadas, resultado
  idêntico bit a bit ao anterior (300 campos comparados) e 35% mais rápido.
- Simulação com 4 jogadores espalhados, todas as portas abertas e 28 zumbis (rodada 25): 0,46 ms → 0,85 ms por tick
  (orçamento de 33 ms a 30 Hz).
- Geometria fixa do mapa: 56 mil → 83 mil triângulos (piso e teto sem nada em volta viram 1 quad de 2 triângulos
  em vez de 8). No navegador, por quadro: cerca de 470 mil triângulos e 400 chamadas de desenho na sala inicial,
  nas duas versões; até 490 chamadas olhando o átrio.

### Substituição das salas: seis ambientes novos (30 sementes)

O mapa expandido deixou de usar as salas do gerador original (corredor, sala pequena, salão, depósito, laboratório,
garagem, pátio, túnel, átrio). Agora ele é feito de sete tipos próprios, que formam seis ambientes; a sala inicial
continua a do gerador original, campo a campo (`tests/barricades.test.ts`, 25 sementes). Os ambientes são
originais, com escala, alturas, níveis, passarelas e materiais pensados para cada tipo, e não cópias de cenários
de outros jogos.

| Tipo | Por mapa | Área média | Teto | Estrutura |
|---|---|---|---|---|
| Grande Salão | 1,3 (sempre ≥ 1) | 1 650 m² (1 360–1 920) | 12 m | nave rebaixada 3,6 m, galeria de 3 células com balaustrada, 2 escadarias de 4×4 células, pilares, monumento |
| Galpão industrial | 5,0 | 907 m² | 10 m | pilares de aço a cada 10 m, tesouras, ponte rolante, máquinas e estantes |
| Enfermaria | 7,5 | 410 m² | 5,4 m | leitos encostados na parede, janelas gradeadas |
| Pavilhão hospitalar | 3,6 | 980 m² | 9,5 m | 2 pavimentos: passarela em volta de um poço de 3,4 m, ponte, 1 escada por metade |
| Complexo destruído | 5,0 | 893 m² | 7 m (com buracos) | teto aberto em 2–4 pontos, tocos de parede, vigas caídas |
| Corredor subterrâneo | 7,5 | 178 m² | 4,4 m | 3–4 células de largura, portas lacradas, tubulação |
| Necrotério / câmara fria | 5,6 | 374 m² | 5 m | gavetas mortuárias, mesas de autópsia |

| | Antes (salas antigas) | Agora |
|---|---|---|
| Salas por mapa | 37,5 | 37,5 (35–41) |
| Área de chão | 5 060 células | 5 448 células |
| Área média das salas | 552 m² | 595 m² |
| Maior sala | 1 441 m² | 1 684 m² (Grande Salão) |
| Pé-direito médio | 7,0 m | 6,7 m (o subsolo é baixo de propósito: 4,4–5 m; fora dele, 7,8 m) |
| Células no andar de baixo / degraus | 0 / 0 | 450 / 93 por mapa |
| Células a céu aberto | pátios | 113 por mapa (buracos no teto das ruínas) |
| Entradas com barricada | 113 | 108 |
| Tempo de geração | 11 ms | 16 ms |

Níveis, colisão e navegação:

- **Andar de baixo:** a nave do salão e o poço do pavilhão ficam abaixo do nível 0, e as escadas são rampas por
  célula (0,9 m por célula no salão, 0,85 m no pavilhão), dentro do limite de 0,6 m por aresta do campo de fluxo.
  Barricadas, máquinas e armas de parede ficam na galeria (nível 0); o andar de baixo é chão de combate.
- **Guarda-corpo com colisão:** toda borda com desnível maior que 0,5 m tem guarda-corpo desenhado (balaustrada
  de pedra no salão, tubo esmaltado no hospital) e `World.collide` segura jogadores e zumbis nessa borda; só se
  desce pelas escadas. Os obstáculos soltos não ficam colados ao guarda-corpo nem no pé ou no topo das escadas.
- **Campo de fluxo:** `FlowField.next` agora só escolhe vizinhos para os quais dá para andar (mesma regra de
  altura e de canto do cálculo do campo). Antes, um zumbi ao pé da parede do poço ia na direção da célula de cima,
  que tem distância menor, e ficava parado contra a parede em vez de ir até a escada.
- **Testes** (`tests/mapExpansion.test.ts`): só salas novas em 20 sementes, e todas aparecem; salão e pavilhão com
  andar de baixo, escadas e guarda-corpo que segura um corpo empurrado contra ele; ruínas com céu aberto e sem
  lâmpada sob o buraco; móveis de parede encostados na parede e com a colisão dentro da célula; 20 zumbis de todo
  o mapa (4 deles na galeria) alcançam um sobrevivente no fundo da nave do salão em 3 mapas; zumbis no andar de
  baixo do pavilhão sobem até um sobrevivente na passarela.

Desempenho:

- **Props por blocos:** os props são instanciados por tipo **e** por bloco de 16×16 células (32 m), então o
  frustum descarta blocos fora da visão, e os blocos além da distância em que a neblina da sala apaga tudo
  (2,3 / densidade, 35–72 m) nem são desenhados. Antes cada tipo era um único conjunto do mapa inteiro, sempre
  desenhado.
- **Menos triângulos por prop:** cantos arredondados com 1 segmento (108 triângulos por caixa em vez de 300).
- **Aberturas de zumbi (janelas, dutos, buracos):** fundidas numa malha por material em vez de 5–9 malhas cada.
- **Luz:** um conjunto fixo de luzes pontuais (sem recompilar shaders), nenhuma luz com sombra além da lanterna;
  lâmpadas penduradas muito acima do chão (nave do salão, galpão, poço do pavilhão) têm alcance e intensidade
  proporcionais à altura, em vez de mais luzes.
- **Estrutura** (tesouras, ponte rolante, janelas, portas lacradas, molduras dos pilares, guarda-corpos, bordas
  da laje): geometria estática fundida numa malha por material, materiais compartilhados com os props.
- Simulação com 4 jogadores, todas as portas abertas e 28 zumbis: 0,86 ms por tick (antes 0,85 ms).
- **Texturas sob demanda:** as texturas de cada superfície de sala são geradas na primeira vez que uma sala as usa;
  as das salas antigas (laboratório, tijolo, asfalto, terra, chapa) não são mais geradas no mapa expandido, o que
  compensa as 8 texturas novas (cerca de 150 ms cada na geração).
- Navegador, por quadro (sem zumbis em cena; 12 salas × 2 direções por mapa, mesmas posições nas duas versões):

  | Mapa | Chamadas de desenho (média / máx.) antes → agora | Triângulos (média / máx.) antes → agora |
  |---|---|---|
  | plan-1 | 401 / 736 → 386 / 774 | 504 mil / 562 mil → 311 mil / 405 mil |
  | plan-2 | 307 / 657 → 305 / 602 | 362 mil / 427 mil → 237 mil / 307 mil |

  Chamadas de desenho iguais em média e cerca de 35% menos triângulos, com muito mais geometria no mapa
  (props, estrutura, níveis). A taxa de quadros não é medida aqui: o navegador sem GPU deste ambiente renderiza
  em software (cerca de 2–3 quadros por segundo nas duas versões).

### Progressão das barricadas (6 tábuas × 100 de vida)

Tempo para quebrar = um Infectado sozinho, do surgimento até a última tábua cair (simulado).

| Rodada | Dano por golpe | Atacantes / espera | Entradas ativas (1 jogador) | Tempo p/ quebrar | Tempo por tábua | Tábuas pagas na rodada |
|---|---|---|---|---|---|---|
| 1 | 50 | 1 / 1 | 2 | 22,0 s | 0,70 s | 7 |
| 3 | 60 | 1 / 1 | 2 | 17,4 s | 0,72 s | 9 |
| 5 | 70 | 2 / 1 | 3 | 15,6 s | 0,75 s | 11 |
| 8 | 85 | 2 / 1 | 3 | 13,6 s | 0,78 s | 14 |
| 12 | 100 | 2 / 2 | 4 | 9,6 s | 0,83 s | 18 |
| 16 | 100 | 2 / 2 | 5 | 9,2 s | 0,88 s | 22 |
| 20 | 100 | 2 / 2 | 6 | 8,9 s | 0,93 s | 26 |
| 25 | 100 | 2 / 2 | 8 | 8,7 s | 0,99 s | 31 |
| 30 | 100 | 2 / 2 | 9 | 8,3 s | 1,00 s | 36 |

- Cada jogador a mais abre uma entrada ativa a mais (máximo 9). O Brutamontes tira 3 tábuas por golpe (rodada 10:
  4,8 s para abrir uma entrada sozinho).
- As primeiras rodadas dão tempo de aprender: 22 s por barricada e um só zumbi por abertura.
- Reconstruir paga 10 pontos por tábua até o limite da rodada (6 + rodada, no máximo 40); acima disso continua
  funcionando, sem pagar. O limite zera a cada rodada.
- Desempenho: rodada 30 com 4 jogadores e 28 zumbis em fluxo contínuo pelas barricadas por 90 s simulados,
  média abaixo de 3 ms por passo da simulação (teste automatizado).

## Rebalanceamento de progressão (dezembro de 2026)

### O que causava os zumbis "esponja"

- **Fórmula de vida:** subia +70 por rodada até a R9 e depois crescia em porcentagem (+8,5% decaindo). Resultado: a R10
  tinha 7,5× a vida da R1, a R20 tinha 14× e a R30 tinha 20×, enquanto o dano das armas não muda com a rodada.
- **Multiplicadores duplicados:** nenhum. A vida é aplicada uma única vez ao surgir (curva × tipo × dificuldade). O
  número de jogadores só altera a vida do chefe. Isso é verificado em `tests/balance.test.ts` e `tests/progression.test.ts`.
- **Dano dos zumbis:** era fixo por tipo. A agressividade (preparo e intervalo dos golpes) e a velocidade já cresciam
  com a rodada.

### Mudanças

| Sistema | Antes | Depois |
|---|---|---|
| Vida do Infectado | 95, +70/rodada até R9, depois +8,5% decaindo, teto 5000 | 100, +50/rodada até R9, depois +50 por rodada encolhendo 2,5% por rodada (mínimo +22), teto 3000 |
| Vida R1 / R5 / R10 / R20 / R30 / R50 | 95 / 375 / 711 / 1331 / 1947 / 2817 | 100 / 300 / 550 / 986 / 1325 / 1809 |
| Chefe (O Colosso) | 26000 | 32000 (acompanha o aumento de dano das armas) |
| Golpes dos zumbis | fixos | +1,2% por rodada a partir da R15, no máximo +30% |
| Zumbis vivos ao mesmo tempo | 20 + 2 por jogador | +1 a cada 4 rodadas depois da R12 (o limite global de 28 continua) |
| Dano das armas | — | pistolas +40%, revólveres +35%, submetralhadoras +30%, rifles +30%, escopetas +30%, rifles de precisão +30%, metralhadoras +40%, lançadores +25% (inclusive explosão), plasma +20%, arco elétrico +15% |
| Multiplicador de cabeça | — | pistolas +0,5, revólveres +0,6, submetralhadoras +0,3, fuzis +0,4, DMR e repetidores +0,5, escopetas +0,2, rifles de precisão +1,0, metralhadoras +0,3 |
| Abate (corpo / cabeça / corpo a corpo) | 60 / 100 / 130 | 75 / 125 / 160, +1 por rodada (até +25) |
| Abates especiais | multiplicador por tipo (até 6×) | o mesmo multiplicador, sobre os novos valores |
| Bônus por rodada concluída | não existia | 50 + 20 × rodada (máx. 600), para cada jogador ainda na partida |
| Reviver / chefe | 150 / 2500 | 200 / 3000 |
| Preços | — | sem alteração (paredes, caixa, portas, vantagens, melhorias) |

### Tiros para matar e tempo de disparo (Infectado, tiros no corpo)

Melhoria aplicada num ritmo razoável: base até a R10, +1 na R15, +2 na R20 e +3 na R30.
Formato de cada célula: tiros antes → depois (tempo de disparo antes → depois).

| Arma | Dano | Cabeça | R1 | R5 | R10 | R15 (+1) | R20 (+2) | R30 (+3) |
|---|---|---|---|---|---|---|---|---|
| Warden M9 | 48 → 67 | ×3.5 → ×4 | 2 → 2 (0.14 → 0.14 s) | 8 → 5 (1.00 → 0.57 s) | 15 → 9 (2.00 → 1.14 s) | 11 → 6 (1.32 → 0.66 s) | 9 → 5 (0.99 → 0.50 s) | 9 → 4 (0.94 → 0.35 s) |
| Marshal .45T | 68 → 95 | ×3.4 → ×3.9 | 2 → 2 (0.17 → 0.17 s) | 6 → 4 (0.83 → 0.50 s) | 11 → 6 (1.67 → 0.83 s) | 8 → 5 (1.08 → 0.62 s) | 7 → 4 (0.87 → 0.43 s) | 6 → 3 (0.68 → 0.27 s) |
| Undertaker .44 | 175 → 236 | ×3.2 → ×3.8 | 1 → 1 (0.00 → 0.00 s) | 3 → 2 (0.96 → 0.48 s) | 5 → 3 (1.92 → 0.96 s) | 3 → 2 (0.89 → 0.44 s) | 3 → 2 (0.83 → 0.42 s) | 3 → 2 (0.79 → 0.39 s) |
| Wasp SMG | 36 → 47 | ×2.4 → ×2.7 | 3 → 3 (0.14 → 0.14 s) | 11 → 7 (0.70 → 0.42 s) | 20 → 12 (1.33 → 0.77 s) | 15 → 9 (0.90 → 0.52 s) | 12 → 7 (0.67 → 0.36 s) | 11 → 6 (0.57 → 0.29 s) |
| Thompson M1928 | 54 → 70 | ×2.5 → ×2.8 | 2 → 2 (0.09 → 0.09 s) | 7 → 5 (0.56 → 0.38 s) | 14 → 8 (1.22 → 0.66 s) | 10 → 6 (0.78 → 0.43 s) | 8 → 5 (0.57 → 0.33 s) | 8 → 4 (0.54 → 0.23 s) |
| AR-7 Ranger | 52 → 68 | ×2.5 → ×2.9 | 2 → 2 (0.10 → 0.10 s) | 8 → 5 (0.68 → 0.39 s) | 14 → 9 (1.26 → 0.77 s) | 10 → 6 (0.81 → 0.45 s) | 8 → 5 (0.59 → 0.34 s) | 8 → 4 (0.56 → 0.24 s) |
| AK-47 | 72 → 94 | ×2.6 → ×3 | 2 → 2 (0.10 → 0.10 s) | 6 → 4 (0.50 → 0.30 s) | 10 → 6 (0.90 → 0.50 s) | 8 → 5 (0.65 → 0.37 s) | 6 → 4 (0.43 → 0.26 s) | 6 → 3 (0.41 → 0.16 s) |
| SCAR-H | 74 → 96 | ×2.6 → ×3 | 2 → 2 (0.11 → 0.11 s) | 6 → 4 (0.56 → 0.33 s) | 10 → 6 (1.00 → 0.56 s) | 7 → 5 (0.62 → 0.41 s) | 6 → 4 (0.48 → 0.29 s) | 6 → 3 (0.46 → 0.18 s) |
| Breacher 12 | 42 → 55 | ×1.6 → ×1.8 | 1 → 1 (0.00 → 0.00 s) | 2 → 1 (0.80 → 0.00 s) | 3 → 2 (1.60 → 0.80 s) | 2 → 1 (0.74 → 0.00 s) | 2 → 1 (0.70 → 0.00 s) | 2 → 1 (0.66 → 0.00 s) |
| Trench 12 | 46 → 60 | ×1.6 → ×1.8 | 1 → 1 (0.00 → 0.00 s) | 2 → 1 (0.71 → 0.00 s) | 2 → 2 (0.71 → 0.71 s) | 2 → 1 (0.65 → 0.00 s) | 2 → 1 (0.61 → 0.00 s) | 2 → 1 (0.58 → 0.00 s) |
| Longshot .338 | 390 → 507 | ×4 → ×5 | 1 → 1 (0.00 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) | 2 → 2 (1.15 → 1.15 s) | 2 → 1 (1.07 → 0.00 s) | 2 → 1 (1.00 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) |
| Requiem 7mm | 520 → 676 | ×4.5 → ×5.5 | 1 → 1 (0.00 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) | 2 → 1 (0.80 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) | 1 → 1 (0.00 → 0.00 s) |
| Grinder LMG | 56 → 78 | ×2.2 → ×2.5 | 2 → 2 (0.09 → 0.09 s) | 7 → 4 (0.51 → 0.26 s) | 13 → 8 (1.03 → 0.60 s) | 10 → 6 (0.71 → 0.40 s) | 8 → 4 (0.52 → 0.22 s) | 7 → 4 (0.42 → 0.21 s) |
| Ravager GPMG | 52 → 73 | ×2.2 → ×2.5 | 2 → 2 (0.07 → 0.07 s) | 8 → 5 (0.51 → 0.29 s) | 14 → 8 (0.95 → 0.51 s) | 10 → 6 (0.61 → 0.34 s) | 8 → 5 (0.45 → 0.25 s) | 8 → 4 (0.42 → 0.18 s) |


O tempo para matar fica numa faixa estável do começo ao fim, em vez de despencar a cada rodada. A identidade das armas
se mantém: os rifles de precisão matam com um tiro na cabeça até a R30, as escopetas derrubam de perto, os revólveres
batem mais forte por tiro, e as submetralhadoras e metralhadoras compensam com cadência.

### Horda simulada (mesmo bot antes e depois)

Um bot parado mira na cabeça ou no peito (50% cada) do zumbi visível mais próximo. A simulação é a mesma do servidor
multiplayer, no modo Normal com 1 jogador. Cada linha é a média de 3 sementes. O bot não morre, e o dano recebido
é contado em golpes de zumbi comum (45).

| Rodada | Arma | Duração (antes → depois) | Tiros por abate | Golpes sofridos | Vel. média (m/s) |
|---|---|---|---|---|---|
| R1 | Warden M9 | 12 s → 12 s | 1.6 → 1.5 | 0.0 → 0.0 | 1.75 |
| R5 | Warden M9 | 28 s → 27 s | 4.1 → 2.4 | 0.0 → 0.0 | 3.18 |
| R5 | AR-7 Ranger | 27 s → 27 s | 4.6 → 3.1 | 0.0 → 0.0 | 3.09 |
| R10 | AR-7 Ranger | 40 s → 40 s | 9.1 → 5.8 | 12.0 → 4.1 | 4.45 |
| R10 | AR-7 Ranger +1 | 40 s → 40 s | 5.3 → 3.2 | 0.4 → 0.0 | 4.49 |
| R15 | AR-7 Ranger +1 | 31 s → 20 s | 10.3 → 8.7 | 57.6 → 21.6 | 4.87 |
| R15 | SCAR-H +1 | 22 s → 19 s | 7.1 → 6.6 | 31.3 → 23.3 | 4.76 |
| R20 | AR-7 Ranger +1 | 60 s → 30 s | 9.2 → 4.0 | 371.4 → 77.9 | 5.11 |
| R20 | AR-7 Ranger +2 | 29 s → 26 s | 3.9 → 2.1 | 51.9 → 0.0 | 5.11 |
| R20 | AR-7 Ranger +3 | 26 s → 25 s | 2.2 → 1.3 | 0.0 → 0.0 | 5.19 |
| R30 | AR-7 Ranger +2 | 60 s → 45 s | 5.1 → 3.1 | 345.5 → 33.9 | 5.72 |
| R30 | AR-7 Ranger +3 | 46 s → 44 s | 3.1 → 1.7 | 48.7 → 0.0 | 5.72 |
| R30 | Grinder LMG +3 | 44 s → 44 s | 3.0 → 1.4 | 0.6 → 0.0 | 5.70 |

O ganho mais visível aparece quando o jogador está um nível de melhoria atrasado: na R20 com o rifle +1, a rodada
caiu de 60 s para 30 s e os golpes sofridos, de 371 para 78. Com a arma em dia, a dificuldade vem da velocidade
(5,1 a 5,7 m/s) e da quantidade de zumbis. Sem melhoria nenhuma, a R20 e a R30 continuam sendo perigosas.

### Economia (mesmo bot, sem power-ups para isolar a economia)

| Rodada | Arma | Pontos na rodada (antes → depois) | Por abate (antes → depois) | Variação por abate |
|---|---|---|---|---|
| R1 | Warden M9 | 597 → 803 | 100 → 134 | +35% |
| R5 | Warden M9 | 2027 → 2391 | 119 → 141 | +18% |
| R5 | AR-7 Ranger | 2121 → 2500 | 125 → 147 | +18% |
| R10 | AR-7 Ranger | 6574 → 7085 | 193 → 208 | +8% |
| R10 | AR-7 Ranger +1 | 4874 → 6620 | 143 → 195 | +36% |
| R15 | AR-7 Ranger +1 | 9510 → 9814 | 257 → 338 | +32% |
| R15 | SCAR-H +1 | 7570 → 9580 | 261 → 330 | +27% |
| R20 | AR-7 Ranger +1 | 15101 → 16721 | 180 → 199 | +11% |
| R20 | AR-7 Ranger +2 | 12641 → 16153 | 150 → 192 | +28% |
| R20 | AR-7 Ranger +3 | 12314 → 16485 | 147 → 196 | +34% |
| R30 | AR-7 Ranger +2 | 29049 → 32870 | 189 → 213 | +13% |
| R30 | AR-7 Ranger +3 | 24532 → 32702 | 159 → 212 | +33% |
| R30 | Grinder LMG +3 | 25741 → 29328 | 167 → 190 | +14% |

- O ganho **por abate** subiu de 8% a 36%, em média uns 25%. Onde os zumbis precisam de bem menos tiros (R10 com a arma
  base), o aumento é menor, porque os pontos por acerto diminuem junto.
- O ganho **por minuto** subiu bem mais, porque as rodadas terminam mais rápido quando o jogador está atrasado.
- Com os preços atuais, uma R10 perfeita rende cerca de 7.000 pontos: dá para a primeira melhoria (5.000) ou uma
  vantagem com uma arma de parede, mas não para tudo de uma vez.

### Últimos 5 zumbis

- **Testes da simulação (`tests/progression.test.ts`):**
  - Ninguém é marcado com 6 ou mais vivos, nem enquanto ainda há zumbis para surgir.
  - Com 5 vivos, os 5 são marcados.
  - Cada morte tira a marca só daquele zumbi, até o último.
  - Na troca de rodada, nada fica marcado.
  - Numa rodada real do começo ao fim, as marcas só aparecem quando o gerador de zumbis termina.
- **Multiplayer pelo servidor real (`tests/server.test.ts`):**
  - Dois clientes conectados.
  - O jogador A mata pela rede: os dois clientes recebem as mesmas 5 marcas e depois as mesmas 4.
  - Os pontos são pagos uma única vez, pelo servidor.
- **Navegador (build de produção, software rendering):**
  - Solo: o contorno aparece em 5 de 5 zumbis, sai de cada um ao morrer e some no fim da rodada, sem erros no console.
  - Zumbis marcados atrás de uma parede aparecem através dela como silhueta brilhante (pedido posterior; antes
    o contorno ficava escondido pela parede).
  - O formato do contorno é o mesmo entre quadros seguidos (sem flickering).
  - Multiplayer: dois navegadores numa sala do servidor real. Nos 558 snapshots recebidos pelos dois, 154 tinham
    marcas, com **0 divergências** entre os jogadores. O número de contornos desenhados acompanhou as marcas nos
    dois clientes.

## Rebalanceamento anterior

O rebalanceamento anterior trocou o crescimento de ×1,1 por rodada, sem limite, pela curva com decaimento. As medições
daquela fase foram substituídas pelas tabelas acima, que comparam diretamente aquela versão com a atual.
