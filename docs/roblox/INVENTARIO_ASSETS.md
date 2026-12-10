# Inventário de assets — migração para o Roblox

Este documento lista **todos os recursos do Apocalypse Protocol original**, de onde cada um vem, como ele chega
ao Roblox e qual campo do projeto Roblox recebe o asset depois do upload. Nenhum recurso original foi removido
ou trocado por um genérico: o que ainda não foi importado aparece no jogo como **pendente** (e o código trata a
ausência sem quebrar).

Legenda do status:

| Status | Significado |
| --- | --- |
| **Exportado** | Há um script que gera o arquivo pronto para upload a partir do original. Falta só enviar e colar o ID. |
| **Recriado no Roblox** | O recurso é procedural no original e foi refeito em Luau com as mesmas medidas/cores. Não precisa de upload. |
| **Copiado** | O arquivo original é enviado sem alteração. |
| **Pendente — captura** | Existe no original, mas não pode ser exportado automaticamente (gerado em tempo real). |
| **Pendente — modelagem** | Não existe como peça separada no original; precisa ser modelado. |
| **Fora desta etapa** | Pertence ao gameplay, que não foi migrado nesta etapa. |

Todos os arquivos gerados ficam em `roblox/assets/export/` (fora do git). Para gerá-los:

```bash
npm run roblox:export-audio
```

```bash
npm run roblox:export-models
```

O áudio precisa do `ffmpeg` com `libvorbis` instalado (use `--no-ogg` para gerar só os WAV).

---

## 1. Modelos das armas de fogo (63 armas)

| | |
| --- | --- |
| Origem | `src/client/render/weaponModels.ts` (`buildWeapon`), com os construtores de cada família (`pistolModels.ts`, `rifleModels.ts`, `smgModels.ts`...) |
| Exportador | `scripts/roblox/export-weapon-models.ts` → `roblox/assets/export/models/weapons/<id>.obj` |
| Status | **Exportado** (as 63 armas; nenhuma malha passa de 20 000 triângulos) |
| Destino no Studio | `ReplicatedStorage.Assets.Weapons.<id>` (um `Model` por arma) |
| Lido por | `shared/Models/WeaponModels.lua` (prévia 3D do EQUIPAMENTO e das SKINS) |

Cada `.obj` tem **um objeto por (peça móvel × acabamento)**, com o nome `<peça>__<acabamento>__<n>`
(ex.: `slide__steel__1`, `mag__brass__1`). A peça móvel (`slide`, `mag`, `trigger`, `hammer`, `crane`...) é a
mesma do original, para a futura animação. A escala já está em studs (1 stud = 0,28 m, como em todo o projeto).

`roblox/assets/export/models/manifest.json` registra, por objeto: acabamento original, região de skin
(`Metal`, `Polimero`, `Madeira`, `Detalhe`, `Optica`, `Brilho`), cor, metal/rugosidade, opacidade e triângulos.

**Importação (por arma):**

1. Studio → *Avatar/Model* → **Import 3D** → escolha `weapons/<id>.obj`. Mantenha *Import Only As Model*,
   e não marque *Merge Meshes* (cada acabamento precisa continuar sendo uma peça; o script do passo 3 ancora tudo).
2. Renomeie o `Model` importado para o id da arma (ex.: `warden`) e mova para `ReplicatedStorage.Assets.Weapons`.
3. Depois de importar as armas desejadas, cole o conteúdo de
   `roblox/assets/export/models/ApplyWeaponManifest.lua` na **barra de comandos** do Studio. Ele grava em cada
   `MeshPart` os atributos `Finish`, `SkinRegion` e `BaseColor` (usados pelas skins em `Rules/SkinRules.lua`) e
   aplica a cor/material do acabamento original. Pode ser executado de novo a qualquer momento.
4. Salve/publique o place. Como os modelos ficam no place (não no Rojo), use `rojo serve` só para os scripts.

## 2. Acessórios de arma

| Acessório (`Config/Accessories.lua`) | Peça original | Status |
| --- | --- | --- |
| Mira reflex (`mira_reflex`) | `miniReflex()` em `weaponModels.ts` | **Exportado** → `models/accessories/miniReflex.obj` |
| Mira micro dot (`mira_microdot`) | `tubeDot()` em `weaponModels.ts` | **Exportado** → `models/accessories/tubeDot.obj` |
| Compensador (`compensador`) | `brake()` em `weaponModels.ts` (o das pistolas grandes) | **Exportado** → `models/accessories/brake.obj` |
| Supressor (`supressor`) | Só existe integrado a uma SMG (`smgModels`), não como peça | **Pendente — modelagem** (`suppressor`) |
| Carregador estendido (`carregador_estendido`) | Não existe no original como peça | **Pendente — modelagem** (`extendedMag`) |

Destino: `ReplicatedStorage.Assets.Weapons.Accessories.<modelPart>` (o nome em `modelPart` de cada acessório).
Os exportados usam os mesmos parâmetros das armas que os montam no original. O `ApplyWeaponManifest.lua` também
configura os acessórios.

## 3. Armas corpo a corpo

| Arma (`Config/Melee.lua`) | Origem | Status |
| --- | --- | --- |
| Faca de combate (`faca_combate`) | Faca do viewmodel (`Viewmodel.ts`): lâmina 0,012 × 0,035 × 0,24 m `#bfc4c8`, cabo de polímero 0,1 m | **Recriado no Roblox** com as medidas originais (`shared/Models/MeleeModels.lua`) |
| Machado, taco, facão, frigideira | Não existem no original | Modelo procedural provisório em `MeleeModels.lua`; **Pendente — modelagem** para a versão final |

Um modelo enviado para `ReplicatedStorage.Assets.Melee.<id>` tem prioridade sobre o procedural
(`MeleeModels.get`). Animações de golpe: `AssetIds.MeleeAnimations[<estilo>]` (estilos `estocada`, `golpe_cima`,
`balanco`, `corte`, `pancada`) — **Fora desta etapa** (dependem do sistema de combate).

## 4. Áudio

### 4.1 Disparos e manuseio das armas — **Exportado**

| | |
| --- | --- |
| Origem | DSP do próprio jogo: `render(key)` em `src/client/audio/synth.ts` (código puro, sem WebAudio) |
| Arquivo | `roblox/assets/export/audio/weapons/<id>.ogg` + `<id>.json` (63 armas) |
| Campo | `AssetIds.WeaponAudio[<id>]` |

Cada `.ogg` é um **atlas**: todas as camadas que o jogo pré-renderiza para aquela arma em `Audio.prepareWeapon`
(disparo em 1ª pessoa `fp`, cauda automática `tail`, 3ª pessoa `tp`, estalo supersônico `crack`, distante `dist`,
foley de recarga/ciclo por superfície, impactos das linhas sucata/laboratório, explosões e loops), com 0,08 s de
silêncio entre elas. O `.json` dá o início/fim de cada camada em segundos, para tocar com
`Sound.PlaybackRegion` + `PlaybackRegionsEnabled`. 48 kHz estéreo, sem normalização para cima (o balanço entre
armas é o do jogo).

### 4.2 Camadas comuns — **Exportado**

`weapons/comum.ogg` + `comum.json` → `AssetIds.CommonAudio`: cápsulas caindo (pistola, fuzil, cartucho) em
concreto/metal/terra e as explosões genéricas (granada, foguete, grande), que o original pré-carrega ao iniciar.

### 4.3 Trilhas — **Copiado**

| Arquivo original (`src/client/assets/music/`) | Papel (`Music.ts`) | Campo |
| --- | --- | --- |
| `stillness-between-the-stones.mp3` | menu, lobby, configurações | `AssetIds.Music.menu` |
| `iron-maw-closing.mp3` | rodadas | `AssetIds.Music.round_a` |
| `beneath-the-heavy-steel.mp3` | rodadas | `AssetIds.Music.round_b` |
| `titan-at-the-threshold.mp3` | chefão | `AssetIds.Music.boss` |
| `ameba-mode-on.mp3` | fim de jogo | `AssetIds.Music.game_over` |

Envie somente músicas cujos direitos de uso no Roblox o projeto tenha.

### 4.4 Sons da interface — **Exportado**

| Arquivo (`audio/ui/`) | Receita original | Campo |
| --- | --- | --- |
| `confirm.ogg` | `Audio.buy()` | `AssetIds.UiSounds.confirm` |
| `error.ogg` | `Audio.deny()` | `AssetIds.UiSounds.error` |
| `crate_open.ogg` | `Audio.boxJingle()` (Caixa Misteriosa) | `AssetIds.UiSounds.crate_open` |
| `reveal_common.ogg` | `Audio.revived()` | `AssetIds.UiSounds.reveal_common` |
| `reveal_rare.ogg` | `Audio.pick()` | `AssetIds.UiSounds.reveal_rare` |
| `reveal_legendary.ogg` | `Audio.pick()` + final do `boxJingle()` | `AssetIds.UiSounds.reveal_legendary` |
| `hover.ogg`, `click.ogg`, `back.ogg` | **novos** (o original não tem sons de navegação) | `AssetIds.UiSounds.hover/click/back` |

Enquanto um campo estiver `nil`, `AudioController.ui()` simplesmente não toca nada.

### 4.5 Sons gerados em tempo real — **Pendente — captura**

Estes sons são grafos WebAudio montados na hora (osciladores, ruído filtrado, envelopes, posição 3D) em
`src/client/audio/Audio.ts`; não passam por `render()` e por isso não são exportados automaticamente. Para
migrá-los sem perder a identidade, grave-os do jogo original (ou porte as receitas para o exportador) e envie:

| Grupo | Métodos em `Audio.ts` | Usado em |
| --- | --- | --- |
| Zumbis | `growl`, `screech`, `roar`, `slam`, `specialIdle`, `special` (15 variações) | gameplay |
| Ambiente | `startAmbient`, `setWind` | mapas |
| Passos e corpo | `footstep` (por superfície), `land`, `hurt`, `heartbeat`, `downed` | gameplay |
| Combate | `melee`, `hitmarker`, `flesh`, `mech`, `zap` | gameplay |
| Barricadas e portas | `woodHit`, `woodBreak`, `woodHandle`, `boardFixed`, `door` | gameplay |
| Máquinas e eventos | `papSound`, `perkJingle`, `powerup`, `roundStart`, `roundEnd`, `gameOver` | gameplay |
| Reverberação das salas | respostas ao impulso `ir/<ambiente>` | substituída por `ReverbSoundEffect`/`SoundService.AmbientReverb` |

Todos são de gameplay (**Fora desta etapa** para uso), mas estão listados aqui para não serem esquecidos.

## 5. Mapas

| Mapa | Origem | Status |
| --- | --- | --- |
| `rooms` (Salas) | `src/shared/maps.ts` / `mapgen.ts` + `MapBuilder.ts` | Prévia do menu: **Exportado** (`roblox/assets/images/map_rooms.png` e `Generated/Maps.lua`). Geometria: **Fora desta etapa** |
| `school` (Escola) | `src/shared/school.ts` + `schoolDecor.ts` | Igual ao anterior (`map_school.png`) |

A prévia de cada mapa é desenhada a partir das células reais (`Generated/Maps.lua`) enquanto
`AssetIds.MapPreview.<id>` for `nil`; enviando o PNG, o menu passa a mostrar a imagem.
A geometria jogável deve ir para `ServerStorage.Maps.<id>` (`Model`); `server/Services/MapRegistry.lua` avisa no
log quando um mapa escolhido ainda não foi importado. O menu, as salas e o início de partida já funcionam sem ela.

## 6. Personagens e inimigos — **Fora desta etapa**

| Recurso | Origem |
| --- | --- |
| Sobreviventes Vega, Kade, Marlow, Ossian | `survivorModel.ts`, `playerViews.ts` (`CHARACTERS` em `src/shared/constants.ts`) |
| 14 tipos de zumbi (7 especiais) | `zombieModel.ts`, `enemyViews.ts` (`ENEMY_DEFS` em `src/shared/enemies.ts`) |
| Danças | `src/client/assets/dances/*.bin` (5 clipes) |
| Retratos | `portraits.ts` |

O menu usa os nomes e cores dos sobreviventes (`Generated/Original.lua`); os modelos e as animações entram junto
com o gameplay.

## 7. Cenário do menu — **Recriado no Roblox**

`client/Controllers/MenuScene.lua` monta o fundo do menu com recursos do original e as mesmas medidas:
barricada (7 tábuas 0,22 × 0,08 m, inclinação ±0,175 rad, de `barricades.ts`), Caixa Misteriosa (de
`machines.ts`: caixa 1,5 × 0,75 × 0,75 m, tampa articulada, runas `#7fe8ff`, luz `0x4ac8ff` de 7 m) e lâmpada.
A caixa 3D das telas de SKINS e da abertura de caixa é a mesma (`shared/Models/CrateModel.lua`).

## 8. Texturas e materiais

As texturas do original são procedurais (`textures.ts`: concreto, granilite, tijolo, metal, asfalto, terra,
madeira, tecido, sangue, furos de bala...). Os acabamentos das armas (`gunMaterials.ts`, `FINISH`) foram
convertidos em `Generated/Finishes.lua` (cor, metal, rugosidade) e mapeados para materiais do Roblox em
`Rules/SkinRules.lua`. As texturas de cenário ficam para a migração dos mapas (**Fora desta etapa**); a opção
é gerá-las como `MaterialVariant` a partir das mesmas funções.

## 9. Upload e moderação

- Envie pelo **Creator Hub → Development Items** ou pelo **Asset Manager** do Studio (envio em lote).
  O ID numérico de cada asset vai no campo indicado em `roblox/src/shared/Config/AssetIds.lua`.
- Áudio passa por moderação antes de tocar; um asset recusado ou ainda em análise simplesmente não toca.
  Verifique a cota de uploads de áudio da conta no Creator Hub antes de enviar os 64 atlas.
- Os áudios precisam ser da mesma conta/grupo dono da experiência (ou ter permissão concedida a ela).
- Modelos importados pelo Import 3D ficam no place; para reutilizar entre places, publique-os como pacote.
