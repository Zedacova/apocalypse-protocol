# Qualidade gráfica e modo Ultra Desempenho

A qualidade gráfica é uma única preferência local (`quality` em `localStorage`), escolhida em **Configurações → Qualidade gráfica** e aplicada na hora, inclusive no meio da partida. Cada jogador escolhe a sua: o servidor, a simulação, as colisões, as hitboxes, o dano, a IA, as ondas e a quantidade de zumbis nunca dependem dela.

| Nível | Valor | Para quê |
|---|---|---|
| Ultra Desempenho | -1 | Chromebooks e GPUs integradas: desempenho acima de tudo |
| Baixa | 0 | Modo clássico mais leve |
| Média | 1 | Bloom e luz volumétrica |
| Alta | 2 | Sombras dinâmicas, MSAA, mais luzes |

Todos os sistemas leem o orçamento do mesmo perfil (`src/client/render/gfx.ts`).

## O que o Ultra Desempenho faz

- **Resolução**: a imagem 3D é desenhada a 62% da resolução da tela, com **resolução dinâmica** entre 45% e 85% (cai rápido quando os quadros atrasam, sobe aos poucos quando sobra tempo; mira 80 FPS ou a taxa do monitor, se for menor). O HUD, a mira, os textos e os menus são HTML e ficam sempre nítidos.
- **Sem pós-processamento**: nada de bloom, MSAA, granulação, aberração cromática ou vinheta pesada; a cena vai direto para a tela. Os efeitos de tela que informam algo (dano, gás, clarão, caído, atordoado) são desenhados por uma camada HTML leve.
- **Sem sombras dinâmicas** (as manchas de sombra sob os zumbis continuam).
- **Materiais Lambert** no lugar de PBR para o cenário, os objetos e os zumbis; as mesmas texturas e cores. A arma e as mãos em primeira pessoa e os materiais com shader próprio (ferimentos, decalques) não mudam.
- **2 luzes pontuais** (as mais próximas e os clarões de tiro e explosão têm prioridade), sem cones volumétricos nem poeira no ar.
- **Distância de visão de ~60 m** com neblina correspondente (plano distante em 75 m); objetos de cenário até 44 m, decoração sem colisão até 26 m, lixo no chão (papéis, folhas, cacos...) até 14 m.
- **Efeitos**: partículas secundárias (fumaça, faíscas, névoa) reduzidas a ~35% e com 60% da duração; clarões de disparo e de impacto sempre aparecem. Menos estilhaços, cápsulas e marcas de sangue e de bala ao mesmo tempo; até 5 corpos caídos, por 6 s.
- **Animação por distância**: zumbis a menos de 14 m são animados a cada quadro, até 34 m a 15 Hz, mais longe a 6 Hz. **Nenhum zumbi é escondido**: a posição de todos é atualizada a cada quadro; só os que a neblina já apagou deixam de ser vistos.

## O que mudou para todos os níveis

- A geometria do mapa e do campus da Escola, antes uma malha por material para o mapa inteiro, é dividida em blocos de 64 m: a câmera descarta o que está fora da tela e o que a neblina já escondeu.
- Máquinas, portas, compras de parede e barricadas são descartadas além da neblina.
- As armas expostas (compra de parede, caixa, altar) são fundidas em uma malha por material (o lança-dardos ia de ~100 desenhos para poucos).

## Monitor de FPS

**Configurações → Mostrar FPS e latência** mostra no topo da tela: FPS atual, média dos últimos 10 s, *1% low* (FPS dos 1% quadros mais lentos), tempo de quadro e de CPU em ms, a escala de resolução em uso e o ping. Tudo medido, nada estimado.

## Benchmark

Abra o jogo com `?bench=1` (partida solo, semente `BENCH`). Opções:

- `&map=school` para a Escola (padrão: Salas);
- `&benchModes=2,1,0,-1` para escolher os níveis (padrão: o nível salvo contra o Ultra);
- `&benchSlice=6` segundos medidos por fatia (padrão 2,5).

O mesmo roteiro roda em cada nível, alternando os níveis em fatias (A, B, A, B...) para que todos vejam a mesma cena: parado na sala inicial olhando ao redor, explorando a maior área aberta (o pátio da Escola), combate contra 24 zumbis mantidos em campo com tiro contínuo e combate com explosões. O jogador não morre durante o teste. O resultado aparece numa tabela na tela, em `window.__bench` e no console.

### Resultados medidos (sem GPU)

Medido em Chromium sem interface **sem GPU** (renderização WebGL por software, SwiftShader, em 4 núcleos de CPU), 1280×720, sem vsync, fatias de 6 s, duas por nível. Não representa um Chromebook: serve para comparar os níveis entre si. Os números absolutos num aparelho com GPU são muito maiores; a meta de 80 FPS precisa ser conferida num Chromebook real com `?bench=1`.

FPS médio (mapa Salas / Escola):

| Cenário | Alta | Média | Baixa | Ultra |
|---|---|---|---|---|
| Sala inicial | 0,96 / 1,03 | 1,65 / 1,66 | 3,61 / 3,54 | **11,73 / 9,04** |
| Maior área aberta | 1,48 / 2,05 | 2,44 / 2,87 | 4,70 / 6,17 | **13,07 / 14,59** |
| Combate, 24 zumbis | 1,39 / 1,51 | 2,38 / 2,50 | 5,08 / 5,29 | **10,62 / 8,53** |
| Combate com explosões | 1,37 / 1,32 | 1,76 / 1,43 | 3,49 / 2,92 | **7,03 / 5,25** |

Chamadas de desenho por quadro na sala inicial, antes → depois destas mudanças (640×360, mesma posição): Salas, Média 549 → 431 e Ultra 320; Escola, Média 523 → 471 e Ultra 333.
