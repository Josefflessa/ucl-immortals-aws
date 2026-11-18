# Novas características especiais: ideias

**Data:** 2026-11-14. **Estado:** só ideias, para o usuário escolher. Nada foi implementado, nenhuma migração, asset ou teste foi criado e nada foi commitado.

**Resumo.** Hoje nenhuma característica especial muda como um lance é sorteado. Todas mexem em atributos, química, créditos ou progressão, antes da partida. Goleiro, zagueiro, volante e lateral (quase 47% do catálogo) não têm característica que mude o que eles fazem em campo. Recomendo três, cada uma num ponto diferente do motor e para uma família diferente de posições:

| # | Nome | Para quem | O que muda no motor |
|---|---|---|---|
| 1 | **Xerife** | zagueiro, lateral, volante | quem defende o lance de perigo, e o preço em faltas e cartões |
| 2 | **Paredão** | goleiro | o goleiro sozinho contra o chutador: um contra um, pênalti, falta e disputa de pênaltis |
| 3 | **Regente** | meia (qualquer posição vale) | a qualidade da construção do time e quem leva o crédito da assistência |

As três são **sem estado** (nenhum contador novo), **não criam sorteio novo** e não precisam de migração. Reserva forte, fora da partida: **Olheiro** (Caça-Talentos).

---

## 1. Como funciona hoje

### Onde vive

- Tipos e lista: `VARIANT_FLAGS` e `VariantFlag` em `shared/game/engine/draft.ts`, `ShopVariant`, `VARIANT_CATALOG` (nome, ícone, cor, texto) e `RETIRED_VARIANTS` em `shared/game/shop.ts`.
- Aplicar e remover: `applyShopVariant`, `stripVariant`, `stripSpecificVariant` (draft.ts). Validação autoritativa do servidor em `shared/game/seatRules.ts` (`applyVariant`/`removeVariant`).
- Loja: `client/src/components/game/VariantShopFlows.tsx` (Turbinar e Remover) e `VariantCeremony.tsx`.
- Regra de uso: **uma por carta** e **duas nas Únicas** (`maxVariantsFor`). Turbinar custa **300 fixos para todas** (`SHOP_COSTS.turbinar`) e remover custa 150. **Não existe raridade de característica especial.** No draft, 25% das cartas vêm com uma e no recrutamento 40%, sorteadas **uniformemente** em `DRAFT_VARIANT_POOL` (um único `random()` indexa a lista, em `applyDraftVariant`).
- Há 36 sinalizadores. 4 estão aposentados, então o pool e o Turbinar têm 32 (confere com o capítulo 6 do guia, em `docs/design/features/tutorial.md`).

### O que cada uma faz e onde atua

Todas entram por `getEffectiveAttribute` (`shared/game/engine/attributes.ts`), `computeCharacteristicBoosts`/química (`engine/chemistry.ts`, `engine/teamModel.ts`) ou por créditos e progressão pós-jogo. Fonte dos números: `docs/design/features/ajuste-de-caracteristicas.md` (rebalanceamento aprovado em 2026-11-11, commit `a81ec27`) e os textos em `shop.ts`.

| Família | Características especiais | Parte do motor |
|---|---|---|
| Crescem com um contador | Prodígio, Resiliente, Pipoqueiro, Goleador, Garçom, Arrogante, Fominha, Conquistador, Apostador, Frágil, Mártir, Padrinho, Lapidador | atributos (bônus acumulado por titularidade, derrota, gol, assistência, missão, aposta, lesão curada) |
| Dependem da composição do elenco | Ídolo, Forasteiro, Noé, Colecionador, Humilde, Poliglota, Agregador, Todos por um, 12º Homem, Desenfreado | atributos do XI e **química** (por clube, nacionalidade, banco, raridade, tipos de característica) |
| Dependem de posição | Coringa, Improvisador, Faz-Tudo | penalidade de posição, química e posições aprendidas |
| Capitão | Capitão Nato | multiplicador do bônus de capitão, cresce com vitórias |
| Economia e progressão | Magnata, Estribado, Midiático, Pechincheiro, Mentor | créditos por partida e por gol, desconto da loja, evolução do elenco |

**Constatação central:** em `matchSim.ts`, `discipline.ts` e `teamModel.ts` só `fragil` aparece como comportamento ao vivo (a rolagem de lesão de 50% por partida). Nenhuma característica especial altera quem chuta, quem defende, quem comete falta, quem bate pênalti, como o goleiro defende ou como a construção do time funciona. O que cada uma faz é, no fundo, "+N em tudo" em momentos e condições diferentes.

### Aposentadas

| Aposentada | Efeito antigo | Observação |
|---|---|---|
| Em Alta | +4 em todos os atributos, fixo | bônus sem condição e sem decisão |
| Lobo Solitário | +7 em tudo, mas −12 de química geral por Lobo | o preço em química dominava a escolha (inferência) |
| Pilar | +12 de química geral por Pilar titular | sem custo, química dominante (inferência) |
| Nômade | sem vínculo de química por nacionalidade | já aposentada quando o vínculo foi removido (`docs/superpowers/specs/2026-11-05-quimica-individual-proposta.md`) |

O commit `f64234f` só registra "fora do sorteio, do Turbinar e das missões". **O motivo exato não está documentado**, então as colunas acima marcadas como inferência são leitura minha dos efeitos. As aposentadas seguem válidas nas cartas e no histórico.

### Ganchos do motor que já existem e estão desligados

O catálogo de estilos individuais em `shared/game/traits.ts` está desligado (`PLAYER_STYLES_ENABLED = false`), mas deixou ganchos prontos no motor: escolha de batedor de pênalti (`getPenaltyTaker`) e de falta (`getFreeKickTaker`), alvo de cabeceio em escanteio (`getHeaderTarget`), bônus de goleiro (`getGoalkeeperTraitBonus`) e bônus de compostura em pênalti. O contexto de `getEffectiveAttribute` também já carrega `isKnockout`, `isFinal`, `isLosing`, `isLeading` e `isDrawing`, usados só pelo técnico. **As ideias abaixo não reativam estilos e evitam os nomes deles** (Cobrador, Cabeceador, Maestro do Passe), mas podem reaproveitar a mesma fiação.

---

## 2. Lacunas

### Posições do catálogo

Contagem de `PLAYERS` em 2026-11-14 (3.099 cartas regulares, sem as 31 Únicas), conferida com `pnpm catalog --stats`.

| Posição | Cartas | % | O que existe hoje para ela |
|---|---|---|---|
| Zagueiro (CB) | 509 | 16% | nada que mude o que faz em campo |
| Centroavante (ST) | 497 | 16% | Goleador, Arrogante, Fominha, Midiático (todas por gols) |
| Meia ofensivo (CAM) | 403 | 13% | Garçom (assistências) |
| Volante (CDM) | 322 | 10% | nada |
| Goleiro (GK) | 272 | 9% | nada |
| Ponta esquerda (LW) | 271 | 9% | gols, assistências |
| Meia central (CM) | 268 | 9% | Garçom |
| Ponta direita (RW) | 212 | 7% | gols, assistências |
| Lateral esquerdo (LB) | 176 | 6% | nada |
| Lateral direito (RB) | 169 | 5% | nada |

Zagueiro, volante, lateral e goleiro somam 1.448 cartas (47%) sem uma única característica especial pensada para o papel deles. As que servem "qualquer posição" são bônus de atributo.

### Mecânicas que nenhuma característica toca

Taxas medidas por mim em 100 partidas simuladas (bots no nível 0,7, sementes 1 a 100, `simulateMatch`, 2026-11-14). A amostra é pequena, serve só como ordem de grandeza.

| Mecânica | Por partida (os dois times) | Onde está no motor |
|---|---|---|
| Faltas | 21,3 | `matchSim.ts`, `pickFouler` pesa por `CARD_POS_MULT` |
| Amarelos / vermelhos | 1,4 / 0,07 | `discipline.ts` (`yellowChance`, `STRAIGHT_RED_PROB`) |
| Lesões | 0,16 | `injuryChanceFromFoul`, `randomInjuryChance` |
| Lances com duelo (o zagueiro aparece) | 5,7 | `resolveOpenPlayChance`, defensor sorteado uniforme entre CB, LB, RB, LWB, RWB, CDM |
| Lances abertos de perigo | cerca de 13 (17 no mata-mata) | `buildKeyMinutes` |
| Faltas diretas (gol ou não) | cerca de 1,0 (0,17 gol) | `freeKickGoalChance` |
| Pênaltis | 0,17 | `penaltyGoalChance` |
| Cabeceios de escanteio | 0,41 (0,08 gol) | `getHeaderTarget`, `headerGoalChance` |
| Disputa de pênaltis | 0 em 50 mata-matas simulados, precisa de amostra maior | `simulatePenalties` |
| Estado de jogo (perdendo, ganhando, mata-mata, final) | existe no contexto | só o técnico usa |

Também não existe substituição na partida (não há como uma característica "entrar do banco" no meio do jogo).

---

## 3. Ideias candidatas

Critérios: ser diferente das demais, atender uma posição sem representação, aparecer na partida com frequência suficiente, não mexer no consumo de aleatoriedade e custar pouco para integrar.

| Ideia | Para quem | Gancho no motor | Frequência por jogo | Mexe em RNG | Veredito |
|---|---|---|---|---|---|
| **Xerife** | CB, lateral, CDM | sorteio do defensor + faltas | ~6,5 lances por time | não | **recomendada** |
| **Paredão** | GK | goleiro em um contra um, pênalti, falta, disputa | ~1 um contra um por time, 0,5 falta, disputa rara | não | **recomendada** |
| **Regente** | CM, CAM | construção do time + peso de assistência | todos os ~6,5 lances por time | não | **recomendada** |
| **Olheiro** | qualquer | Caça-Talentos | por compra | não (loja) | reserva forte, fora da partida |
| Cruzador | lateral, ponta | criador do cruzamento e cabeceio | ~2,4 cruzamentos | não | descartada, veja abaixo |
| Batedor | quem cobra | batedor de falta e pênalti | ~1,2 cobranças | não | descartada, veja abaixo |
| Torre | zagueiro | alvo de escanteio | 0,41 cabeceios | não | descartada, pode virar extra do Xerife |
| Garra | qualquer | bônus quando perde | variável | não | descartada |
| Provocador | ponta, meia driblador | quem sofre a falta | 21 faltas | não | descartada |
| Caça-Gigantes | qualquer | bônus contra rival mais forte | variável | não | descartada |
| Cavalheiro | zagueiro, volante | nunca leva amarelo | 1,4 amarelos | não | descartada |
| Pé Quente | atacante | lances de sorte | ~0,4 gols de sorte | não | descartada |
| Intocável | qualquer | imune a lesão | 0,16 lesões | não | descartada |
| Fôlego | qualquer | prorrogação | rara | não | descartada |

### Descartadas, em uma linha cada

- **Cruzador (lateral e ponta):** só vale nos cerca de 2,4 cruzamentos por jogo e o criador do cruzamento hoje é escolhido sem sorteio (primeiro ponta, depois meia), então o efeito seria mais de crédito do que de resultado.
- **Batedor (cobrador de falta e pênalti):** cerca de 1,2 cobranças por jogo e a disputa de pênaltis é rara, brilha pouco e repete o terreno do Paredão. Também colide com o estilo desligado "Cobrador".
- **Torre (zagueiro cabeceador):** 0,41 cabeceios por jogo é pouco. Pode virar um extra opcional do Xerife (peso maior como alvo do escanteio), mas complica o texto.
- **Garra (+ perdendo, − ganhando):** é bônus de atributo condicional em um só cartão, vale uns +0,9 de força média do XI. Continua sendo o mesmo "+N em tudo".
- **Provocador (apanha mais faltas):** 21 faltas e 1,4 amarelos por jogo quase não mudam o placar, o cartão só pesa no vermelho (0,07) ou na suspensão.
- **Caça-Gigantes (bônus contra rival mais forte):** a curva de dificuldade faz todo rival ficar mais forte nas fases finais, então vira bônus fixo.
- **Cavalheiro (nunca leva amarelo):** é só proteção de suspensão, invisível na partida.
- **Pé Quente (lances de sorte):** só 4% dos lances são de sorte e rendem cerca de 0,4 gols por jogo, é variância sem leitura clara.
- **Intocável (imune a lesão):** 0,16 lesões por jogo e o tema já é do Frágil.
- **Fôlego (prorrogação):** a prorrogação é rara e o motor não tem cansaço para tornar a ideia legível.

---

## 4. As três recomendadas

### Observações que valem para as três

- **Sem estado:** nenhum contador, então não entram em `KICKOFF_CARD_FIELDS`, não precisam de migração e saves antigos continuam válidos. O sinalizador booleano na carta é o mesmo caso de Coringa e Ídolo (conferir que o snapshot de início da partida já o leva ao replay).
- **Sem sorteio novo:** cada uma muda o **valor** de um sorteio que já existe ou o **peso** de uma escolha que já usa um único `random()`. Sem a característica em campo, o resultado deve ser idêntico ao de hoje, e `engine-golden.test.ts` (40 sementes) prova isso.
- **Calibração com comparação pareada:** como não há sorteio novo, rodar a mesma semente com e sem a característica gera um A/B quase sem ruído. Detalhe no plano de teste de cada uma.
- **Régua de força:** a meta é cada uma valer entre um titular com **+5 e +10 em todos os atributos** no mesmo harness (grupo de controle), medido em saldo de gols por jogo. Pela fórmula, cada uma deve ficar perto de **0,10 a 0,15 gol de saldo por jogo**. São hipóteses de partida, a simulação decide.
- **Custo e raridade da loja:** Turbinar não tem raridade e todas custam 300. Recomendo manter 300 e entrar no sorteio uniforme do draft. Cada nova característica reduz as demais em ~3% de presença (35 em vez de 32 no pool) e **muda o índice sorteado em todo draft com semente fixa**, então os testes que fixam sementes de draft precisam ser revisados.
- **Integração comum (para qualquer uma):** `VARIANT_FLAGS`, `ShopVariant`, `VARIANT_CATALOG` (ícone, nome, cor, texto), `VARIANT_RULE_NOTES`, `stripVariant` e `stripSpecificVariant`, validação em `seatRules.ts`, selo em `PlayerCard.tsx`, linha em `BuffBreakdown.tsx`, `TeamChemistryModal` se houver química, capítulo 6 do guia (`shared/game/howToPlay.ts`, subir a `revision`), item em `shared/patchNotes.ts`, testes ao lado de `newCharacteristics.test.ts`/`newTraits.test.ts` e verificação de `missions.ts` (missões que citam características). Ao entrar em jogo, bots também recebem pelo pool: rever `docs/DIFICULDADE_BOTS.md`.
- Texto que o jogador lê sempre diz **característica especial**, nunca só "característica".

---

### 1. Xerife

**Em uma frase:** o zagueiro, lateral ou volante que aparece em todo desarme, mas que também cai mais em falta e leva mais cartão.

**Efeito exato (valores iniciais, para calibrar):**

- **Quem defende o lance:** hoje o defensor do lance de perigo é sorteado igual entre CB, LB, RB, LWB, RWB e CDM (`defenders[Math.floor(random() * defenders.length)]`, em `matchSim.ts`). O Xerife entra com **peso 2** contra 1 dos demais, na mesma rolagem. Em torno de 30% dos lances em vez de 15 a 20%.
- **Quando é o defensor:** **+8 em Defesa e Físico** só na conta daquele duelo (`defDefending` e `defPhysical` de `resolveOpenPlayChance`). Não entra na força do time nem aparece como atributo da carta. Faixa a testar: +6 a +10. Perto do equilíbrio, +8 em `defScore` com `DUEL_SCALE = 9` tira cerca de 22 pontos percentuais da chance de o lance virar finalização quando ele é o defensor.
- **O preço:** em `pickFouler`, o peso do Xerife é multiplicado por **1,5**, e a chance de amarelo nas faltas dele é multiplicada por **1,3**. O vermelho direto (`STRAIGHT_RED_PROB`) não muda, para não criar morte súbita. O segundo amarelo continua expulsando.
- **Vários Xerifes:** cada um tem peso 2 na escolha, e o bônus **diminui** com a quantidade (proposta: +8, +6, +4, contando por Xerife titular em ordem) para três Xerifes não blindarem a defesa inteira. Sem esse limite, três Xerifes numa linha de cinco cobririam cerca de 75% dos lances com +8.

**Contas de apoio:** cerca de 6,5 lances abertos por time por jogo, cerca de 30% com o Xerife como defensor, 22 pontos a menos de chance de finalização, cerca de 0,38 gol por finalização. Isso dá algo perto de **−0,15 gol sofrido por jogo**. O preço esperado é **+0,15 a +0,30 amarelo por jogo** com ele titular. Hipótese pela fórmula.

**A quem se destina:** CB (509), CDM (322), LB (176) e RB (169), ou seja, 1.176 cartas (38% do catálogo). Atacantes e meias podem receber (nada trava), mas o efeito só liga quando a carta é escalada como defensor no lance, então perde valor fora da defesa. Pergunta ao usuário sobre travar por posição, no fim.

**Custo e raridade:** 300 fixos, sorteio uniforme.

**Combina e conflita:**

- Combina com **Coringa** (um volante que joga de zagueiro sem penalidade), com **Capitão Nato** (capitão defensivo) e com **Ídolo** (zaga do mesmo clube).
- **Pipoqueiro** no mesmo time cobra o preço dos dois lados (liga forte, mata-mata fraco), e o Xerife compensa justamente o mata-mata. Não é conflito, é um bom par.
- Empilhar dois no mesmo XI funciona, com o bônus decrescente descrito. Nas Únicas (duas características especiais), o par com **Mártir** é arriscado e deixaria a carta forte demais.

**Como o jogador percebe:**

- O defensor já aparece nas descrições do lance (`duelDesc` recebe o nome do defensor) e nos desarmes em cena. Com o peso 2, o nome do Xerife passa a ser o mais visto. A regra de cena não muda (no máximo dois desarmes por jogo viram cena, `duelSceneIndices`).
- Selo na carta e linha no detalhamento: "Xerife: +8 em Defesa e Físico quando é o defensor do lance. Cobra o preço em faltas e cartões."
- No relatório pós-jogo, desarmes e amarelos dele já existem em `playerStats` (`tackles`, `yellowCards`). Uma frase de narração própria do Xerife só pode ser adotada se a escolha da frase **não consumir sorteio** (confirmar em `matchNarrative.ts` antes, é um ponto de atenção).

**Riscos de balanceamento:**

- Defesa forte demais, em especial empilhada. Mitigação: bônus decrescente, teste com 1, 2 e 3 Xerifes.
- Cartões demais: o amarelo extra pode gerar suspensão (3 amarelos = 1 jogo) em fase de liga. É o preço desenhado, mas medir a taxa de suspensão por competição.
- Bots também recebem pelo pool: rever a calibração dos níveis altos.

**Como testar:**

1. Comparação pareada: mesmas sementes, mesmo elenco, com e sem Xerife, 2.000 partidas por nível de dificuldade (0,4, 0,7 e 1,0). Medir gols sofridos, finalizações sofridas, desarmes (duelos) do Xerife, amarelos, vermelhos e suspensões, usando `withRandomSource` com `seededRandom` (`shared/game/random.ts`).
2. Grupo de controle: o mesmo harness com +5 e +10 em todos os atributos do mesmo titular, para encaixar na régua.
3. Sem Xerife em campo, a impressão digital das 40 sementes de `engine-golden.test.ts` tem de ser idêntica.
4. Unitários: o peso do sorteio com e sem Xerife (a distribuição do defensor), o bônus decrescente com 3 Xerifes, e que o bônus não vaza para a força do time nem para `getEffectiveAttribute`.

**Contrato do motor e RNG:** **sem sorteio novo.** O sorteio uniforme do defensor vira sorteio ponderado com a mesma única chamada a `random()`, e com pesos iguais escolhe o mesmo índice (a escolha acumulada de `random() * total` equivale a `Math.floor(random() * n)`), então times sem Xerife não mudam. `pickFouler` já é ponderado por um único `random()`. O duelo recebe um modificador local e `resolveOpenPlayChance` ganha um parâmetro opcional. A apresentação continua consumindo o resultado do motor, sem alterar nada. Vale igual no solo e no online (a regra fica em `shared/`, o servidor é autoritativo).

---

### 2. Paredão

**Em uma frase:** o goleiro que cresce quando está sozinho contra o chutador, nos um contra um, nos pênaltis, nas faltas e na disputa.

**Efeito exato (valores iniciais):**

- **Um contra um:** **+8 na Defesa efetiva do goleiro** (o valor que o motor usa para ele parar chutes, `gkRating`, que sai do atributo Defesa) quando o chute é do tipo `one_on_one` (`through` e `counter`, 60% dos casos).
- **Bola parada e disputa:** **+12** contra pênalti no jogo, falta direta e **pênalti na disputa** (`penaltyKickOutcome`).
- Faixas a testar: +6 a +8 no um contra um, +10 a +14 na bola parada.

**Contas de apoio (hipóteses pela fórmula):** cerca de 1 um contra um por time por jogo, 67% no alvo. Com `KEEPER_DUEL_SCALE = 12`, +8 tira cerca de 16 pontos percentuais da chance de gol quando chuta no alvo, ou perto de 0,11 gol. Nas faltas diretas (0,5 por time) e pênaltis (0,085), mais cerca de 0,05. Total perto de **−0,15 gol sofrido por jogo**. Na disputa, +12 na Defesa efetiva do goleiro derruba a conversão de cerca de 72 a 76% para perto de 63 a 65% e dá uma vantagem de algo como +14 pontos percentuais na decisão, que é um evento raro (0 em 50 mata-matas simulados, precisa de amostra maior).

**A quem se destina:** goleiro. São 272 cartas (9%) hoje sem nenhuma característica especial pensada para elas.

**Custo e raridade:** 300 fixos.

**Combina e conflita:**

- Combina com **Capitão Nato** (goleiro capitão) e com **Ídolo** (se a defesa é do mesmo clube).
- A **Noé** (geral) não conflita.
- Numa Única de goleiro, evitar o par com **Mártir**, que a deixaria forte demais.

**Como o jogador percebe:**

- Selo no goleiro, linha de detalhamento e destaque quando a defesa decisiva é dele (pênalti ou um contra um defendidos já geram evento `save`).
- Na disputa de pênaltis, a lista de cobranças já tem `gkName` e `gkId`, então dá para mostrar "Paredão" no goleiro sem tocar no resultado.
- O jogador sente a diferença sobretudo na disputa e em lances de um contra um que viram "defesaça".

**Riscos de balanceamento:**

- Valor concentrado em momentos raros: a disputa é rara e a faixa fora dela é pequena (cerca de −0,15 gol por jogo, o que ainda é mais do que parece). Medir com mais partidas.
- Forte demais se subir a faixa do um contra um, porque todo time tem exatamente um goleiro e a escolha é óbvia.
- **Contrato:** só faz sentido em goleiro, então precisa decidir como travar (pergunta no fim).

**Como testar:**

1. Comparação pareada: mesmas sementes com e sem o Paredão no goleiro. Medir gols sofridos, taxa de defesa em um contra um, em falta e em pênalti.
2. Disputa de pênaltis: 5.000 disputas sintéticas (`simulatePenalties`) com e sem Paredão, medir a taxa de vitória. Meta: a vantagem não pode passar de uns 15 pontos percentuais.
3. Impressão digital das 40 sementes inalterada sem Paredão.
4. Unitário: `resolveOpenPlayChance` com `shotType` `one_on_one` aplica o bônus e `normal` não aplica, e o goleiro de linha na posição de GK não ativa o efeito (regra de `isOutfieldGoalkeeper`).

**Contrato do motor e RNG:** **sem sorteio novo.** Há uma **mudança de assinatura**: `shotType` só é decidido dentro de `resolveOpenPlayChance`, depois do primeiro sorteio, então o bônus de um contra um precisa entrar por um parâmetro opcional novo dessa função (exportada, usada por testes de balanço). A ordem e a quantidade dos sorteios ficam iguais. Os outros três pontos são soma no valor que já existe: falta (`fkGkRating`), pênalti no jogo e `penaltyKickOutcome`. O servidor segue autoritativo.

---

### 3. Regente

**Em uma frase:** o meia que dita o ritmo, faz o time chegar melhor ao gol e fica com a maior parte das assistências.

**Efeito exato (valores iniciais):**

- **Construção:** **+2** em `buildUp` (a soma em `midfieldBuildUpEdge` + `formMod` que decide se o ataque vira finalização) para o time, enquanto o Regente estiver titular, em campo e sem lesão. O valor é o mesmo da tática de posse (+2 em `midfieldBuildUpEdge`). **Não acumula:** vários Regentes valem como um. Faixa a testar: +1,5 a +2.
- **Assistência:** o peso dele em `pickWeightedAssister` é **multiplicado por 2** (os pesos dos meias hoje são `5 + passe/10 + visão/10`). A participação dele nas assistências do time passa de cerca de 20% para perto de 40%, na mesma rolagem.

**Contas de apoio:** com `DUEL_SCALE = 9`, +2 dá cerca de 5,6 pontos percentuais por lance a favor, em torno de 6,5 lances abertos por time por jogo, perto de +0,36 finalizações e **+0,14 gol por jogo**. Hipótese pela fórmula.

**A quem se destina:** CM (268) e CAM (403), 671 cartas (22%). O efeito de construção vale em qualquer posição, mas o crédito de assistência só rende para quem já é peça de criação.

**Custo e raridade:** 300 fixos.

**Combina e conflita:**

- Combina com **Garçom** na mesma Única (mais assistências alimenta o crescimento do Garçom, mas o ganho é pequeno, cerca de +0,24 assistência por jogo).
- Combina com **Capitão Nato** e com **Mentor** (meia que também dá evolução ao elenco).
- Não conflita com a tática de posse, mas empilha com ela (+2 + 2). Medir esse caso e decidir se limita a +3 no total.

**Como o jogador percebe:**

- O nome dele aparece mais nas "assistências" do feed e do relatório (já existem `assisterId` e a descrição "assistência de X").
- Selo na carta e linha: "Regente: +2 na construção do time e mais assistências".
- Sem frase nova de narração.

**Riscos de balanceamento:**

- Bônus que vale em qualquer posição pode virar escolha automática de cartão barato. Mitigar com o teto de +3 junto da tática de posse.
- Concentração de assistências em um só jogador desequilibra a nota e o MVP (`rating`), medir.
- Parecido em ideia com o Garçom (assistências), mas o mecanismo é outro: Garçom cresce com o contador, o Regente muda a construção.

**Como testar:**

1. Comparação pareada, mesmas sementes com e sem Regente, 2.000 partidas por nível. Medir finalizações, gols, participação do Regente nas assistências e nota média.
2. Teste de empilhamento com a tática de posse e com dois Regentes (deve contar um).
3. Impressão digital das 40 sementes inalterada sem Regente.
4. Unitário: o peso na escolha do assistente e que o bônus não conta com o Regente expulso ou lesionado.

**Contrato do motor e RNG:** **sem sorteio novo.** `buildUp` é uma soma antes de `resolveOpenPlayChance`. O peso de assistência altera os pesos de uma rolagem que já ocorre, e com pesos iguais o resultado não muda. O servidor segue autoritativo.

---

### Reserva forte: Olheiro (fora da partida)

**Em uma frase:** o jogador que tem olho para talento, e o Caça-Talentos mostra uma opção a mais enquanto ele estiver no elenco.

- Combina muito com **Pechincheiro** (desconto no Caça-Talentos) e é um traço de "montar o time pela loja", sem bônus de atributo.
- Precisa que o servidor gere a oferta (`generateScoutOptions`, `SCOUT_MIN_OVERALL`), então o contrato do online muda.
- **Não** aparece na partida, então não atende ao pedido de o jogador "sentir" a característica no jogo. Fica como segunda escolha se o usuário quiser variar a família.

---

## 5. Perguntas que dependem do usuário

1. **Trava por posição.** O Paredão só faz sentido em goleiro. Recomendo travar no Turbinar, no draft e no servidor para a carta de posição nativa GK (a mesma regra dos estilos de goleiro, que valia para a posição nativa). Isso exige o Turbinar filtrar cartas elegíveis e o sorteio do draft respeitar a posição, o que também muda o consumo de sorteios do draft. Aceita a trava? E o Xerife, trava para CB, LB, RB e CDM ou deixa livre?
2. **A terceira escolha.** Regente (meia, dentro da partida) ou Olheiro (fora da partida)? Recomendo o Regente.
3. **O preço do Xerife.** Aceita o amarelo extra (e o risco de suspensão) como custo? Sem custo, o bônus teria de ser menor para não ficar forte demais.
4. **Entrada no draft.** Entram no sorteio uniforme do draft (mais variedade, dilui as demais em cerca de 3%) ou ficam só no Turbinar e em Únicas?
5. **Nomes.** Xerife, Paredão e Regente estão bons? Alternativas: Muralha (no lugar de Xerife), Santo Goleiro (no lugar de Paredão), Maestro (evitar, é nome do estilo desligado "Maestro do Passe").
6. **Estilos desligados.** Confirma que a fiação deles (batedor, alvo de escanteio, bônus de goleiro) pode ser aproveitada, sem reativar os estilos?
7. **Força inicial.** Começa conservador (perto de 0,10 gol de saldo por jogo) e sobe depois do teste, ou já na faixa de 0,15?
8. **Visual.** Selo no mesmo padrão das demais, sem animação própria nem efeito extra na carta, e uma entrada nas Novidades e no capítulo 6 do guia. Concorda?


---

## 6. Banco de 30 ideias no estilo das que já existem

**Pedido do usuário (2026-11-14):** 30 ideias no **mesmo estilo** das atuais. A primeira versão desta seção fugiu disso (trocas entre atributos, efeitos por minuto, sorteios). Esta versão segue o molde real do catálogo: um nome de personagem do futebol, **um fato contável** (por gol, por derrota, por colega do mesmo clube, por crédito), **bônus em todos os atributos** (às vezes química) e **um preço** que dá graça à escolha, como o −2 do Pipoqueiro no mata-mata, o −2 de química do Forasteiro ou o castigo do Arrogante.

Sobre o "reflexo" do Paredão: não existe atributo com esse nome. O jogo tem Ritmo, Finalização, Passe, Drible, Defesa, Físico, Visão e Compostura, e o goleiro defende com a **Defesa efetiva** dele. A seção 4 foi corrigida.

**O que é novo em cada uma é a fonte do fato**, não a forma. Muitas leem coisas que nenhuma característica especial lê hoje: sofrer gol, cartão, desarme, defesa, melhor em campo, minuto do gol, saldo da vitória, técnico, formação, posição jogada, temporada da carta, cópias do Álbum. Os números são pontos de partida na mesma escala das atuais (+1 a +4 por fato, limites perto dos de Ídolo e Forasteiro). Nada foi simulado.

**Legenda de integração:** **C** = contador salvo na carta com lista de partidas contadas (idempotência online) e campo em `KICKOFF_CARD_FIELDS`, como Prodígio e Garçom. **E** = depende só do elenco no apito inicial, sem estado novo, como Ídolo e Humilde. **S** = lê um dado de conta, que o servidor precisa validar.

### A. Crescem com o que o jogador faz em campo

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 1 | 🧤 **Retranqueiro.** Ganha +2 em todos os atributos por partida sem sofrer gol que começa como titular. | Depende da defesa do time inteira, difícil acumular em time fraco. | C |
| 2 | 🟨 **Esquentado.** Ganha +3 em todos os atributos por cartão amarelo recebido. Um vermelho zera o acumulado. | Quanto mais cresce, mais perto da expulsão. | C |
| 3 | 🦅 **Casca-Grossa.** Ganha +1 em todos os atributos a cada 3 desarmes na competição. | Não faz nada de bonito, só cresce quem marca. | C |
| 4 | 🧤 **Pegador.** Ganha +1 em todos os atributos a cada 5 defesas na competição. Natural do goleiro. | Em jogador de linha nunca sai do zero. | C |
| 5 | ⭐ **Craque.** Ganha +2 em todos os atributos por vez que foi eleito o melhor em campo. | Só vale para quem decide jogos. | C |
| 6 | 🌅 **Madrugador.** Ganha +3 em todos os atributos por gol marcado até os 15 minutos. | Gol tarde não conta. | C |
| 7 | ⏱️ **Carrasco.** Ganha +3 em todos os atributos por gol marcado depois dos 80 minutos, prorrogação incluída. | Gol cedo não conta. É o espelho do Madrugador. | C |
| 8 | 🎯 **Cobrador.** Ganha +2 em todos os atributos por pênalti convertido e perde 3 por pênalti desperdiçado (no jogo ou na disputa, piso 0). | Quem bate arrisca. | C |
| 9 | 🧼 **Cavalheiro.** Ganha +2 em todos os atributos por partida que começa titular em que o time não leva nenhum cartão. Um vermelho do time zera o acumulado. | Estraga com uma expulsão de qualquer colega. | C |

### B. Crescem com o resultado do time

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 10 | 🦓 **Azarão.** Ganha +3 em todos os atributos por vitória sobre um time mais forte e perde 1 por derrota para um time mais fraco (piso 0). | Só cresce quem enfrenta gigante, e tropeçar custa. | C |
| 11 | 🚜 **Esmagador.** Ganha +1 em todos os atributos por gol de diferença em cada vitória que começa titular (3 a 0 rende +3). | Vitória apertada não rende quase nada. | C |
| 12 | 🤝 **Cozinheiro.** Ganha +4 em todos os atributos por empate que começa titular. | O oposto do Resiliente, premia o time que empata. | C |
| 13 | 🛋️ **Suplente.** Ganha +2 em todos os atributos por vitória em que ficou no banco. | Só cresce sentado, e o time precisa ganhar sem ele. | C |
| 14 | 🔥 **Invicto.** Ganha +2 em todos os atributos por vitória seguida do time. O primeiro empate ou derrota zera. | Tudo ou nada na sequência. | C |

### C. Dependem do elenco e do técnico

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 15 | 🏳️ **Patriota.** Como titular, se 6 ou mais titulares são da mesma nacionalidade dele, o XI recebe +6 em todos os atributos e o time ganha +30 de química geral. | Monta o elenco inteiro em volta de uma nação. | E |
| 16 | 🏘️ **Bairrista.** Como titular, se 5 ou mais titulares são do mesmo clube dele, o XI recebe +5 em todos os atributos, mas os titulares de outros clubes perdem 2 em todos. | Quem é de fora paga a conta. | E |
| 17 | 🎻 **Parceiro.** Ele e o titular do mesmo clube de maior geral recebem +5 em todos os atributos. Sem esse parceiro no XI, nenhum dos dois recebe. | Depende de uma pessoa só. | E |
| 18 | 💎 **Elitista.** Como titular, cada Lendário ou Imortal titular dá +2 em todos os atributos ao XI e cada Bronze ou Prata titular tira 1. | O espelho do Humilde, premia o elenco caro. | E |
| 19 | 📅 **Contemporâneo.** Como titular, recebe +2 em todos os atributos por colega titular com carta da mesma temporada que a dele. | Elenco da mesma época, o oposto do Poliglota. Confirmar o formato do campo `season`. | E |
| 20 | 📻 **Saudosista.** Como titular, dá +1 em todos os atributos ao XI por titular com carta de temporada anterior a 2010. | Só vale para elenco histórico. Confirmar o formato do campo `season`. | E |
| 21 | 🎖️ **Escudeiro.** Enquanto estiver no banco, soma +1 ao multiplicador do bônus de capitão aplicado ao XI. | Fica no banco para valer. É primo do Capitão Nato e do 12º Homem. | E |
| 22 | 👨‍🏫 **Fiel.** Ganha +2 em todos os atributos por partida com o mesmo técnico. Trocar de técnico zera o acumulado. | Pune a troca de técnico (mexe com `changeCoach`). | C |
| 23 | 🧪 **Professor.** Como titular, dá +1 em todos os atributos ao XI por formação diferente que o time já usou numa partida da competição (até 5). | Premia quem testa esquemas. | C |
| 24 | 🎭 **Andarilho.** Ganha +2 em todos os atributos por posição diferente em que já atuou como titular na competição (até 4). | Primo do Faz-Tudo, sem aprender posição. | C |
| 25 | 🏥 **Abutre.** Como titular, recebe +2 em todos os atributos por colega do elenco lesionado ou suspenso. | Cresce com o azar do time. | E |

### D. Dependem da conta, do dinheiro e do risco

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 26 | 🛍️ **Gastador.** Recebe +1 em todos os atributos a cada 200 créditos gastos na loja na competição. | O espelho do Estribado, que prefere guardar. | C |
| 27 | 🧾 **Empresário.** Ganha +2 em todos os atributos por troca ou negociação concluída no mercado. | Premia quem negocia. | S |
| 28 | 📚 **Figurinha.** Recebe +1 em todos os atributos por cópia dessa carta no Álbum (até 10). | A carta repetida deixa de ser sobra. O servidor precisa ler o Álbum. | S |
| 29 | 🎲 **Blefador.** Ganha +2 em todos os atributos por aposta vencida e perde 2 por aposta perdida (piso 0). | O Apostador de hoje só ganha, este arrisca. | C |
| 30 | 🏟️ **Torcedor.** Recebe +1 em todos os atributos por nível somado dos projetos Estádio e Torcida (até 10). | Só vale para quem investe no clube. | S |

### Como ler esta lista

- **Mais baratas de integrar (E, só o elenco no apito inicial):** 15 a 21 e 25.
- **Contadores no mesmo molde de Prodígio e Garçom (C):** 1 a 14, 22 a 24, 26 e 29. Dependem de o motor já registrar o fato. Já existem em `playerStats` ou no resultado: amarelos e vermelhos, desarmes, defesas, gols com minuto, melhor em campo, pênaltis e placar. Os outros precisam ser lidos de onde já estão (técnico, formação, posição do titular, gasto na loja).
- **Dependem do servidor ler dado de conta (S):** 27, 28 e 30.
- **Mais diferentes entre si:** 2 (Esquentado, risco do cartão), 10 (Azarão, força do rival), 16 (Bairrista, castigo aos de fora), 21 (Escudeiro, banco e capitão), 22 (Fiel, técnico) e 26 (Gastador, gasto).
- **Boas para Únicas (duas características especiais):** 17, 21 e 22 dão assinatura forte, e 28 premia quem coleciona.
- **Se o usuário escolher:** com os números que ele aprovar eu fecho efeito, texto do jogo, teto de acumulação, teste e a lista de arquivos a mexer.


---

## 7. Segunda rodada: mais 30 ideias, com nomes no estilo do catálogo

**Pedido do usuário (2026-11-14):** mais ideias, e os nomes da seção 6 não pareciam com os atuais. Os nomes do catálogo são **uma palavra só**, um **arquétipo ou gíria do futebol brasileiro** (Pipoqueiro, Forasteiro, Estribado, Fominha, Arrogante, Midiático, Mártir, Coringa, Ídolo, Noé). As exceções são poucas e curtas (12º Homem, Faz-Tudo, Capitão Nato, Todos por um). A seção 6 foi renomeada nesse molde (tabela de nomes abaixo) e as 30 novas seguem a mesma regra.

### Nomes novos para as 30 da seção 6

| Antes | Agora | Antes | Agora |
|---|---|---|---|
| Muralha | **Retranqueiro** | Elitista | **Elitista** |
| Sangue Quente | **Esquentado** | Mesma Safra | **Contemporâneo** |
| Carrapato | **Casca-Grossa** | Velha Guarda | **Saudosista** |
| Pegador | **Pegador** | Braço Direito | **Escudeiro** |
| Craque do Jogo | **Craque** | Fiel Escudeiro | **Fiel** |
| Madrugador | **Madrugador** | Professor Pardal | **Professor** |
| Decisivo | **Carrasco** | Andarilho | **Andarilho** |
| Cobrador Frio | **Cobrador** | Enfermaria Lotada | **Abutre** |
| Cavalheiro | **Cavalheiro** | Mão-Aberta | **Gastador** |
| Zebra | **Azarão** | Intermediário | **Empresário** |
| Rolo Compressor | **Esmagador** | Camisa Pesada | **Figurinha** |
| Pé no Freio | **Cozinheiro** | Matador de Aposta | **Blefador** |
| Suplente de Luxo | **Suplente** | Torcedor Roxo | **Torcedor** |
| Embalado | **Invicto** | Camisa da Seleção | **Patriota** |
| Panelinha | **Bairrista** | Dupla Sertaneja | **Parceiro** |

### As 30 novas

Legenda de tipo como na seção 6: **C** contador salvo na carta, **E** só o elenco no apito inicial, **S** dado de conta lido pelo servidor.

**A. Que tipo de gol o time faz**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 31 | **Malandro.** Ganha +2 em todos os atributos por gol do time de contra-ataque. | Só conta contra-ataque. | C |
| 32 | **Bombardeiro.** Ganha +2 em todos os atributos por gol do time de fora da área. | Só conta chute de longe. | C |
| 33 | **Gigante.** Ganha +2 em todos os atributos por gol do time de cabeça, de cruzamento ou de escanteio. | Só conta cabeceio. | C |
| 34 | **Oportunista.** Ganha +2 em todos os atributos por gol do time de bola parada (falta, pênalti ou escanteio). | Só conta bola parada. | C |
| 35 | **Sortudo.** Ganha +3 em todos os atributos por gol do time de desvio, falha do goleiro ou gol contra a favor. | Depende de sorte. | C |
| 36 | **Artista.** Ganha +2 em todos os atributos por gol do time saído de drible. | Só conta drible. | C |

**B. Situação do jogo**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 37 | **Salvador.** Ganha +3 em todos os atributos por gol do time marcado enquanto perdia. | Só conta de trás para frente. | C |
| 38 | **Teimoso.** Ganha +3 em todos os atributos por gol dele em partida que o time perde. | Gol em derrota. | C |
| 39 | **Pessimista.** Ganha +4 em todos os atributos por partida em que o time sofre o primeiro gol. | Precisa levar o gol para crescer. | C |
| 40 | **Perfeccionista.** Tem +10 em todos os atributos enquanto o time não perdeu nenhuma partida. Depois da primeira derrota, passa a ter −3. | Um tropeço custa caro e é para sempre. | C |
| 41 | **Chorão.** Ganha +1 em todos os atributos por amarelo do adversário e +4 por vermelho do adversário. | Só vale com juiz ajudando. | C |

**C. Corpo a corpo**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 42 | **Cai-Cai.** Ganha +1 em todos os atributos a cada 4 faltas sofridas na competição. | Só vale para quem apanha. | C |
| 43 | **Ranzinza.** Ganha +1 em todos os atributos a cada 4 faltas cometidas na competição. | Mais falta é mais cartão. | C |
| 44 | **Chutador.** Ganha +1 em todos os atributos a cada 5 finalizações no alvo na competição. | Gol não é obrigatório, mas tem de acertar o gol. | C |

**D. Elenco e identidade**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 45 | **Vedete.** Se for o titular de maior geral, recebe +6 em todos os atributos e os outros titulares perdem 1. | Só funciona sendo o maior, e o time paga. | E |
| 46 | **Ciumento.** Recebe +4 em todos os atributos se for o titular de maior geral da posição dele no XI e perde 4 se houver um titular da mesma posição com geral maior. | Precisa ser o dono da posição. | E |
| 47 | **Fã.** Como titular, recebe +4 em todos os atributos por colega titular de carta Única. | Depende de ter Únicas. | E |
| 48 | **Garoto.** Começa com +12 em todos os atributos e perde 2 a cada partida que começa como titular, até zerar. | Cresce primeiro, cobra depois. É o espelho do Prodígio. | C |
| 49 | **Tarimbado.** Recebe +3 em todos os atributos por nível de evolução da carta. | Depende de evoluir a carta. | E |
| 50 | **Compadre.** Recebe +6 em todos os atributos se o técnico for da mesma nacionalidade dele. | Depende do técnico. Confirmar se o técnico tem nacionalidade. | E |

**E. Mando de campo**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 51 | **Caseiro.** Recebe +8 em todos os atributos jogando em casa e −3 jogando fora. | Na final em campo neutro vale zero. | E |
| 52 | **Viajante.** Recebe +6 em todos os atributos jogando fora de casa e −3 jogando em casa. | Na final em campo neutro vale zero. | E |

**F. Dinheiro e clube**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 53 | **Pão-Duro.** Recebe +10 em todos os atributos enquanto o time não gastou nenhum crédito na loja na competição. | O primeiro gasto acaba com o bônus. | S |
| 54 | **Revendedor.** Ganha +1 em todos os atributos por jogador vendido na competição. | Só cresce vendendo. | C |
| 55 | **Pacoteiro.** Ganha +1 em todos os atributos por pacote de jogador comprado na competição. | Só cresce abrindo pacote. | C |
| 56 | **Dirigente.** Recebe +3 em todos os atributos por projeto do clube no nível máximo. | Exige investir fundo. | S |
| 57 | **Aplicado.** Os pontos de Treino comprados para ele valem em dobro. | Só rende em carta treinada. | E |

**G. Tática, final e continuidade**

| # | Nome e regra | O preço | Tipo |
|---|---|---|---|
| 58 | **Camaleão.** Ganha +1 em todos os atributos por tática trocada pelo gatilho do plano de jogo numa partida em que ele joga. | Só rende com plano de jogo bem montado. | C |
| 59 | **Finalista.** Recebe +15 em todos os atributos na final e −3 nas outras partidas. | Só aparece na final. | E |
| 60 | **Entrosado.** Ganha +2 em todos os atributos por partida seguida com o mesmo XI titular. Mudar um titular zera o acumulado. | Pune a rotação. | C |

### Como ler esta rodada

- **Gols do time por tipo (31 a 36):** o motor já guarda o tipo de cada lance em `MatchEvent.play` (contra-ataque, longe, cabeceio, bola parada, desvio, drible), então a conta sai do resultado sem sorteio novo.
- **Cartão e falta (41 a 43):** `playerStats` e os eventos de falta e cartão já têm o fato. Para o Cai-Cai, conferir que o faltado fica registrado por jogador.
- **Mais diferentes de tudo o que existe:** 40 Perfeccionista, 45 Vedete, 46 Ciumento, 51 e 52 Caseiro e Viajante, 53 Pão-Duro, 57 Aplicado e 60 Entrosado.
- **Pares de espelho (boas para mostrar contraste):** Caseiro e Viajante, Pão-Duro e Gastador, Garoto e Prodígio, Madrugador e Carrasco, Esquentado e Cavalheiro.
- **Cuidados:** 40 e 59 têm prejuízo permanente ou em partidas que não são a final, por isso precisam do teste de balanço antes de entrar. Vedete e Ciumento exigem regra clara de desempate quando dois titulares têm o mesmo geral.

## Seleção da rodada seguinte — 2026-11-14

O usuário gostou destas propostas; são ideias selecionadas, não implementação nem aprovação definitiva de valores:

- **Encostado** (antes Retardatário): +3 em tudo por partida que passa no banco; guarda o bônus para quando entrar como titular.
- **Representante** (antes Queridinho): retirado por enquanto a pedido do usuário. Na última proposta, como titular, daria +2 em tudo por reserva do mesmo país ou +4 por reserva do mesmo clube; para o mesmo reserva, os bônus não se somam e prevalece +4.
- **Desapegado** (antes Faxineiro): descartado a pedido do usuário.
- **Minimalista:** como titular, +2 em tudo por vaga vazia no banco, sem limite adicional.

Origem: escolha explícita do usuário entre 40 ideias apresentadas na conversa. Confirmar a definição de vaga, descarte e limites antes de implementar.

## Paciente e Gêmeos — decisões do usuário, 2026-11-14

- **Paciente (aprovado):** não dá efeito nas primeiras 10 partidas iniciadas como titular. A partir da 11ª titularidade, cada partida iniciada como titular soma permanentemente +8 em todos os atributos da carta e +10 de química geral. Correção explícita do usuário: os dois bônus acumulam por titularidade.
- **Gêmeos (aprovado):** conecta duas cartas e iguala cada atributo pela média dos atributos efetivos das duas, incluindo treinos e outros bônus. A média é refeita quando os atributos efetivos mudam; ambas recebem o mesmo valor em cada atributo. Cada carta tem somente um vínculo; se uma sair do elenco, o vínculo termina. Estatísticas de carreira continuam individuais. A elegibilidade entre posições, especialmente goleiros, arredondamento e tratamento do overall devem ser fechados antes da implementação. Correção explícita do usuário: a média usa os atributos efetivos, não os originais.
- **Ovo, Rival e Poupança:** rejeitados pelo usuário.
- O usuário não gostou de ideias com efeitos sobre lances da partida e decidiu deixar a característica envolvendo defesa para depois.

Fonte: decisões explícitas na conversa. São propostas aprovadas, não comportamento implementado.

---

## 8. Escolhidas pelo usuário (2026-11-14)

O usuário definiu quatro características especiais. Os textos abaixo são dele e valem como regra. Os **pontos em aberto** são lacunas que encontrei no código e precisam de uma decisão antes de implementar. As **propostas** são só o que eu faria na ausência de outra instrução.

### Paciente

- As primeiras 10 partidas como titular com a característica especial não dão bônus.
- A partir da 11ª, cada nova titularidade soma +8 em todos os atributos da carta e +10 de química geral. Os dois bônus acumulam, e o bônus ganho ao fim de uma partida vale nas seguintes.
- Partidas anteriores à aquisição e partidas no banco não contam.
- Exemplo: após a 10ª titularidade, sem bônus. Após a 11ª, +8 e +10. Após a 12ª, +16 e +20.

**Em aberto:** a escala depende do formato. Há formatos com 3 e 8 rodadas de liga e outros com 38 (`shared/game/competition.ts`). Num formato curto o Paciente quase nunca ativa, e no de 38 rodadas passa de +200 em todos os atributos e +250 de química. **Proposta:** manter sem teto como pedido e medir os formatos antes de liberar, ou definir um teto por formato.

### Gêmeos

- Conecta duas cartas do elenco. Para cada atributo, calcula a média dos valores efetivos das duas, incluindo treinos e outros bônus, e as duas ficam com esse resultado.
- A média é refeita quando os atributos efetivos mudarem, então o bônus de uma carta influencia as duas.
- Cada carta tem no máximo uma conexão. Se uma sai do elenco, a conexão termina e a outra volta aos próprios atributos.
- Gols, assistências e demais estatísticas de carreira continuam individuais.
- Exemplo: Passes efetivos de 94 e 70 viram 82 nas duas. Se uma recebe +4 de Passe, a média vira 84.

**Em aberto:**
1. **Como escolher o par e quem pode ser o par.** O par precisa ter a característica ou basta a carta com Gêmeos escolher? **Proposta:** só a carta com Gêmeos escolhe, o par não precisa ter a característica, e uma carta já escolhida por outro Gêmeos fica indisponível. A escolha usa o mesmo fluxo de Padrinho e Mártir, e os bots usam um par automático.
2. **Reserva.** Se uma das duas está no banco, ela entra na média? **Proposta:** só vale quando as duas são titulares e estão disponíveis. Caso contrário, cada uma usa os próprios valores.
3. **Goleiro.** A Defesa do goleiro é o valor de defender chutes e está em outra escala. **Proposta:** o par só vale se as duas são goleiros ou nenhuma é.
4. **Ordem do cálculo.** **Proposta:** média dos valores efetivos de cada uma já com química, técnico, tática e bônus, antes do multiplicador de lesão. Cada uma aplica depois o próprio multiplicador de lesão.
5. **Atributo Geral.** Entra na média? **Proposta:** só os oito atributos, a Geral continua a da carta.
6. **Efeito no balanço.** A média preserva a soma dos atributos, então a característica só redistribui. Pode ser neutra ou até negativa dependendo das posições. **Proposta:** simular antes de liberar e, se ficar neutra, ajustar o efeito.

### Encostado

- Ganha +3 em todos os atributos por partida que passa no banco com a característica.
- O bônus acumula e permanece quando a carta vira titular. Partidas no banco anteriores à aquisição não contam.

**Em aberto:** o motor guarda os titulares do apito inicial (`stampMatchStartingLineups`), mas não o banco. **Proposta:** passar a registrar o banco e contar a partida só se a carta estava disponível (sem lesão nem suspensão) e fora dos 11 iniciais, com a lista de partidas contadas para a idempotência no online.

### Minimalista

- Enquanto for titular, recebe +2 em todos os atributos por vaga vazia no banco, sem limite além das vagas existentes. O bônus é recalculado conforme o banco muda.

**Em aberto:** o banco comporta até 20 reservas (`MAX_RESERVE_PLAYERS`), então um banco vazio dá **+40 em todos os atributos**, bem acima das demais. **Proposta:** confirmar se o valor é +2 por vaga de um limite de 20, e considerar contar só até 10 vagas (+20) ou reduzir para +1. Ele é de propósito o oposto de 12º Homem, Colecionador e Lapidador, que querem banco cheio.

### Próximos passos de implementação

1. **Fechar os pontos em aberto** acima e passar as regras finais para esta spec.
2. **Implementar em ordem de risco:** Minimalista (sem estado), Paciente (contador e química), Encostado (contador do banco) e Gêmeos por último (altera o cálculo dos atributos efetivos).
3. **Em cada uma**, o checklist da seção 4 (observações comuns) mais: o contador em `KICKOFF_CARD_FIELDS` e no crescimento pós-jogo de `teamModel.ts` (modelo de `resilienteDefeats`), o efeito em `attributes.ts` e `chemistry.ts`, o fluxo de escolha de par do Gêmeos no `VariantShopFlows.tsx` e a validação do servidor.
4. **Testes** ao lado de `newCharacteristics.test.ts`: limites de cada regra, idempotência online, replay pelo snapshot, e `engine-golden.test.ts` inalterado sem a característica. Para o Gêmeos, um teste de que a média não gera ciclo (A depende de B que depende de A).
5. **Documentos:** a Consulta do Guia (lê o catálogo sozinha, confira `shared/game/reference/` e o teste de cobertura), `patchNotes.ts`, `docs/design/features/tutorial.md` (32 vira 36 no pool) e este arquivo.


---

## 9. Implementado (2026-11-14)

O usuário pediu para deixar o **Gêmeos fora** e implementar **Paciente, Encostado e Minimalista** com as regras da seção 8. Decisões de implementação:

- **Paciente:** `pacienteStarts` sobe em `bumpStarterAppearances` (só titularidade, uma vez por partida). O bônus em atributos entra como o do Prodígio (`getEffectiveAttribute`, `getPlayerEffectiveStats` e `CARD_INTRINSIC_SOURCES`, então a carta leva o bônus para o mercado e as trocas). A química vem de `calculateChemistry`, só com ele no XI. A química guardada do time é refeita depois da partida.
- **Encostado:** `encostadoBenchGames` e `encostadoMatchIds` sobem em `applyPostMatchCardProgress`, que já roda no solo (`reducer.ts`) e no online (`handlers.ts`). Conta a partida se a carta estava fora dos 11 do apito inicial (`startingLineups`) e não estava indisponível (`kickoffUnavailablePlayerIds`).
- **Minimalista:** sem estado. Entra em `computeCharacteristicBoosts` como o Colecionador, com vagas vazias iguais a `MAX_RESERVE_PLAYERS` (20) menos as reservas. **Com a regra do usuário ("sem limite além das vagas"), um banco vazio dá +40 e um elenco com 2 reservas dá +36.** O valor está em `MINIMALISTA_BOOST_PER_EMPTY_SLOT` (`shared/game/traitBalance.ts`) e a capacidade em `MAX_RESERVE_PLAYERS`. Se for forte demais, a primeira alavanca é contar só até 10 vagas.
- **Filosofia:** Maturação, Aquecimento e Menos é Mais. Paciente e Encostado entram em duas filosofias cada e o Minimalista em uma, sempre no lugar de uma característica muito repetida (Goleador, Resiliente ou Frágil). Detalhes e tabela em `filosofia-de-jogo.md`.
- **Missões:** 6 novas (2 por característica) e dois tipos novos (`trait_bench_and_win`, `trait_starter_bench_max_and_win`).
- **Selos:** `client/public/traits/{paciente,encostado,minimalista}.webp`, no acabamento dos selos vivos (Goleador, Desenfreado, 12º Homem, Arrogante). As cores saíram de um cálculo em CIELAB que maximiza a distância para as 35 cores de `VARIANT_CATALOG` com cores vivas (ΔE de pelo menos 31): Paciente azul-royal `#0D0DF2` (ampulheta de vidro), Encostado magenta-ameixa `#9E2E93` (chuteira pendurada) e Minimalista azul-aço `#2E6C9E` (um cabide com uma camisa de titular, o elenco quase vazio). O selo do Minimalista passou por cinco desenhos: a vaga tracejada, a bola e a pena foram reprovadas ou descartadas, e ele escolheu o cabide entre seis opções (assento, peão, súmula, mala, cabide e tesoura) por ligar melhor com a regra de vaga vazia. O acabamento é um pouco mais fosco que o do Goleador e do Arrogante.
- **Fora do escopo:** o sorteio do draft passou de 32 para 35 características, o que muda quais cartas os bots recebem com a mesma semente. `engine-golden.test.ts` já falhava no working tree antes desta mudança (confirmado tirando as três do pool), então não foi regenerado aqui.

## Ajuste de valores — 2026-11-17

Os valores atuais aprovados pelo usuário substituem os números anteriores desta spec:

- **Paciente:** mantém 10 titularidades sem bônus (7 com Maturação). Cada titularidade com bônus dá +6 em todos os atributos e +8 de química geral.
- **Minimalista:** dá +1 em todos os atributos por vaga vazia no banco. Menos é Mais soma +1 por vaga, totalizando +2.
