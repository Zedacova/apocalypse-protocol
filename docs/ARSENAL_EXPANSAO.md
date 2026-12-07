# Expansão do arsenal

22 armas novas, distribuídas nas 11 famílias pedidas. As definições estão em `src/shared/weapons.ts`
(`EXPANSION_IDS`, `family`, `caliber`, `variant`), os modelos em `src/client/render/*Models.ts` e as
animações em `src/client/render/Viewmodel.ts`.

## Armas

| Pedido | id | Nome no jogo | Raridade | Calibre | Mecanismo / variante |
|---|---|---|---|---|---|
| Bazuca | `bazooka` | Bazuca RK-84 | Épica | Foguete HE 84 mm | sem recuo, culatra (venturi) basculante, luneta 3x |
| Metralhadora Pesada 01 | `bulwark` | Bulwark P-47 | Rara | 7,62×54 mmR | carregador-prato superior de 47, bipé, quebra-chamas cônico |
| Metralhadora Pesada 02 | `ravager` | Ravager GPMG | Épica | 7,92×57 mm | alimentada por fita (caixa de 120), tampa articulada, camisa perfurada |
| Rifle de Precisão 01 | `huntsman` | Huntsman .30-06 | Rara | .30-06 Springfield | ferrolho rotativo, luneta 4x avançada, carregado por pente (*stripper clip*) |
| Rifle de Precisão 02 | `bastion` | Bastion .50 | Épica | .50 BMG | antimaterial semiautomático, freio de boca duplo, bipé |
| Rifle de Precisão 03 | `requiem` | Requiem 7mm | Lendária | 7 mm Rem. Mag. | ferrolho linear (*straight-pull*), coronha laminada *thumbhole*, báscula gravada |
| Shotgun 01 | `trench` | Trench 12 | Rara | 12 ga | pump de trincheira, cão exposto, guarda-calor perfurado |
| Shotgun 02 | `ferryman` | Ferryman SxS | Rara | 12 ga | canos lado a lado, abertura basculante, dois gatilhos |
| Shotgun 03 | `vanguard` | Vanguard SA-12 | Épica | 12 ga | semiautomática por inércia, porta-cartuchos lateral |
| Shotgun 04 | `deadwood` | Deadwood 10 | Lendária | 10 ga Magnum | alavanca, báscula gravada, carga pela janela superior |
| Rifle 01 | `garrison` | Garrison M1 | Rara | .30-06 Springfield | semiautomático de serviço, clipe *en-bloc* de 8 com "ping" |
| Rifle 02 | `talon` | Talon BPR | Épica | 5,56×45 mm | *bullpup* automático com luneta integrada 1,5x |
| Repetidor 01 | `frontier` | Frontier Carbine | Rara | .44-40 WCF | carabina de alavanca, portinhola lateral, anel de sela |
| Repetidor 02 | `pilgrim` | Pilgrim Slide | Épica | .44-40 WCF | ação por bomba (*slide-action*), cano octogonal |
| Repetidor 03 | `goldcrest` | Goldcrest Repeater | Lendária | .44 Henry | alavanca, báscula de latão gravada, tubo carregado pela frente |
| AK-47 | `ak47` | AK-47 | Épica | 7,62×39 mm | Tipo 3 de receptor fresado, madeira, carregador curvo encaixado "de balanço" |
| Parafal | `parafal` | Parafal M964A1 | Rara | 7,62×51 mm | IMBEL M964A1 MD1, coronha esqueletada rebatível, alça de transporte |
| Submetralhadora 01 | `viper` | Viper 9 | Rara | 9×19 mm | chapa estampada, carregador no punho |
| Submetralhadora 02 | `hush` | Hush SD9 | Épica | 9×19 mm | supressor integral, ferrolho retardado por roletes |
| Submetralhadora 03 | `tempest` | Tempest 71 | Lendária | 7,62×25 mm | tambor de 71, coronha de madeira, camisa perfurada |
| SCAR | `scar` | SCAR-H | Rara | 7,62×51 mm | Mk 17 cor areia, coronha rebatível |
| Thompson | `thompson` | Thompson M1928 | Rara | .45 ACP | M1928A1, cano aletado, compensador Cutts, punho vertical |

Os modelos das armas genéricas são desenhos próprios; AK-47, Parafal, SCAR-H e Thompson seguem o padrão
real pedido. As épicas e lendárias se distinguem por acabamento (gravação, latão, madeira laminada,
níquel), nunca por brilho ou estética futurista.

## Obtenção

Nenhum método novo foi inventado: as armas usam os dois canais que o jogo já tinha.

* **Caixa Misteriosa**: todas as 22, com peso por raridade (rara 7–8, épica 4–5,5, lendária 2,5;
  a bazuca 4). Nenhuma é exclusiva de personagem.
* **Parede de armas**: só as 8 raras de uso comum (`WALLBUY_EXPANSION` em `src/shared/mapgen.ts`):
  Trench 12 (1650), Ferryman SxS (1200), Frontier Carbine (1100), Garrison M1 (1600), Thompson (1700),
  Parafal (1900), SCAR-H (2000) e Viper 9 (1150). Cada mapa pendura no máximo 3 delas
  (`WALLBUY_EXPANSION_SLOTS`), no lugar de repetições das clássicas, com um sorteio separado: o layout
  gerado pela semente continua idêntico e a Marshal continua garantida.
* Épicas, lendárias, a bazuca e as raras pesadas/de precisão (Bulwark, Huntsman) ficam só na caixa.

Cada arma é configurável individualmente pela própria definição: `boxWeight` (0 tira da caixa),
`wallCost` + presença em `WALLBUY_EXPANSION` (parede), `boxOnly`, `exclusive`. A tela **Arsenal**
lê essas regras para mostrar a origem e registra a primeira obtenção de cada arma.

Observação: com 22 armas a mais na caixa, a chance de cada arma clássica cair diminui proporcionalmente.

## Balanceamento

Valores fixos, calculados contra a tabela existente (dano por segundo sustentado = carregador inteiro
mais a recarga; Ranger = 303):

* dentro de cada família, rara < épica < lendária (teste automatizado);
* as raras ficam entre 0,5× e 1,25× da Ranger; nenhuma arma passa de 2,2×;
* armas de ação manual (bomba, ferrolho, alavanca) têm o ciclo da animação limitado ao intervalo de tiro.

A bazuca dispara um foguete (34 m/s) com dano direto de 400 e 1600 de área em raio de 6 m; atinge
quem dispara se o impacto for perto (máx. 35 de dano). Tem 1 foguete no tubo e 7 de reserva, recarga de
3,2 s e reduz a velocidade de movimento: dano sustentado contra um alvo ≈ 85/s, menos de um terço da
Ranger. Serve para grupos, não substitui as armas convencionais.

Tiros para matar por rodada: `docs/BALANCEAMENTO.md` (`npm run balance`).

## Modelos

Construídos com o `GunBuilder` existente: perfis extrudados com chanfro, seções e *lofts* ao longo do
cano, tornos (*lathe*) para canos, quebra-chamas e cartuchos, furos reais (camisas perfuradas,
janelas de ejeção, diopters vazados) e materiais PBR procedurais (nogueira com veio, xadrez em painéis,
gravação, oxidação, desgaste nas arestas, latão, alumínio anodizado, polímero). Peças móveis são partes
separadas (ferrolho, alavanca, telha, cão, gatilho, culatra, tampa, carregador).

* ~7k a ~32k triângulos por arma na primeira pessoa (orçamento de 30k do teste respeitado; o trilho
  Picatinny passou a ser um único perfil "pente", o que também alivia as armas antigas).
* **LOD**: armas no mundo (máquinas de parede, caixa, outros jogadores) usam `THREE.LOD` com o modelo
  completo até 7 m, uma versão leve (metade da segmentação, peças com raio menor que 8 mm removidas, ~45–55 %
  dos triângulos) até 45 m e nada além disso (`WEAPON_LOD`, `buildWorldWeapon`).

## Animações

Por mecanismo, com sons ligados a cada etapa (`Audio.mechCue`) e cápsulas ejetadas no momento certo:

* **alavanca** (Frontier, Goldcrest, Deadwood): alavanca abre e fecha após cada tiro, ferrolho recua,
  cão é armado, mão acompanha o anel; recarga pela portinhola (Frontier), pelo tubo dianteiro com
  seguidor e colar (Goldcrest) ou pela janela superior com a ação aberta (Deadwood);
* **bomba** (Trench, Pilgrim): telha recua/avança; recarga cartucho a cartucho pela portinhola;
* **basculante** (Ferryman): abre, extrai as duas cápsulas, carrega dois cartuchos, fecha;
* **semiautomática de tubo** (Vanguard): cartucho a cartucho, alavanca de manejo se vazia;
* **ferrolho com pente** (Huntsman): abre, encaixa o pente na guia, empurra as balas, fecha;
* **ferrolho linear** (Requiem): puxa e empurra sem girar;
* **en-bloc** (Garrison): o clipe salta com "ping" na última bala; novo clipe empurrado para dentro;
* **carregador de balanço** (AK-47, Parafal): o carregador entra inclinado e gira até travar;
* **foguete** (Bazuca): venturi abre, foguete vem do bolso e entra pela traseira, venturi trava;
  em voo, o foguete tem modelo próprio, chama, rastro de fumaça e luz; o disparo solta o sopro
  traseiro (*back-blast*);
* metralhadoras, submetralhadoras e fuzis: ciclo de ferrolho por tiro, troca de carregador/prato/caixa.
