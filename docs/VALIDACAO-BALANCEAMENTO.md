# Validação do rebalanceamento (horda simulada)

Os valores do balanceamento vivem em `src/shared/balance.ts`. As tabelas por rodada
(vida, velocidade, tiros para abater) estão em `docs/BALANCEAMENTO.md`, que é gerado com `npm run balance`.

Este documento registra a validação jogável. Um bot parado no centro da sala atirou na
cabeça/peito do zumbi mais próximo, com a mesma `Simulation` do servidor multiplayer,
dificuldade normal e 1 jogador. Rodadas jogadas do início ao fim (limite: 600 s).
"Golpes sofridos" = dano recebido ÷ 45 (um golpe de zumbi comum).

## Depois do rebalanceamento

| Rodada | Arma | Abates | Duração | Tiros/abate | Vel. média (m/s) | Golpes sofridos |
|---|---|---|---|---|---|---|
| R1 | Warden M9 | 6 | 12 s | 1.6 | 1.75 | 0 |
| R5 | Warden M9 | 17 | 28 s | 4.1 | 2.96 | 0 |
| R5 | AR-7 Ranger | 17 | 27 s | 4.6 | 2.91 | 0 |
| R10 | AR-7 Ranger | 34 | 40 s | 9.1 | 4.26 | 12 |
| R10 | AR-7 Ranger +1 | 34 | 40 s | 5.3 | 4.35 | 0.4 |
| R15 (chefe) | AR-7 Ranger +2 | 28 | 19 s | 7.5 | 4.75 | 21.6 |
| R20 | AR-7 Ranger +1 | 16 | 600 s (dominado) | 8.5 | 5.19 | 56.5 |
| R20 | AR-7 Ranger +2 | 70 | 219 s | 3.8 | 5.37 | 27.8 |
| R20 | AR-7 Ranger +3 | 84 | 26 s | 2.2 | 5.22 | 0 |
| R30 | AR-7 Ranger +3 | 128 | 230 s | 3.4 | 5.67 | 36 |
| R30 | Grinder LMG +3 | 154 | 44 s | 3.0 | 5.71 | 0.6 |

## Antes (mesmo bot, mesmo plano)

| Rodada | Arma | Tiros/abate | Vel. média (m/s) | Resultado |
|---|---|---|---|---|
| R1 | Warden M9 | 2.8 | 1.33 | 13 s |
| R5 | Warden M9 | 8.3 | 2.69 | 29 s |
| R10 | AR-7 Ranger | 14.3 | 4.27 | 232 s |
| R20 | AR-7 Ranger +3 | 5.1 | 4.31 | 411 s |
| R30 | AR-7 Ranger +3 | 17.4 | 4.75 | 600 s sem terminar, 162 golpes |
| R30 | Grinder LMG +3 | 13.8 | 4.94 | 600 s sem terminar |

## Leitura dos resultados

- Os tiros por abate, que antes explodiam com a rodada, agora ficam numa faixa estável.
- A velocidade sobe progressivamente.
- Quem fica parado com uma arma sem melhoria é dominado a partir da R20. Isso é intencional: nessa fase é preciso melhorar a arma ou se movimentar.

## Verificação no jogo

Testado no jogo real (build de produção, navegador headless), entrando direto nas rodadas 1, 10 e 20:

| Rodada | Vida | Velocidade | Andar |
|---|---|---|---|
| R1 | 95 | 1.6–1.8 m/s | andando |
| R10 | 711 | 4.6–5.9 m/s | correndo |
| R20 | comum 1331, especiais conforme o tipo | 4.5–6.0 m/s | correndo |

Nenhum erro no console. Animações de mancar e rastejar, desmembramento e IA não foram alterados.
