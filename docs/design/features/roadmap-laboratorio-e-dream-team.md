# Laboratório do Personalizado + Time dos Sonhos (planejamento)

**Status:** concluído — **Etapas 1, 2, 4 e 5 implementadas** (2026-12-06, Etapa 3 descartada por decisão do usuário).

> **Filosofia central:** o **Modo Personalizado** funciona como laboratório oficial de regras e modos alternativos. Recursos experimentais nascem opcionais dentro do `RuleSet` (`shared/game/ruleset/types.ts`) — o que funcionar muito bem pode depois ser promovido ao modo Clássico ou virar modo oficial. Em paralelo, o **Time dos Sonhos** no Perfil conecta o Álbum com o Social por meio de duelos rápidos assíncronos contra amigos.

---

## Ordem recomendada de execução

| Etapa | Pilar | Complexidade | Impacto | Depende de |
|---|---|---|---|---|
| **1** | Curva de dificuldade customizada dos bots | Baixa | Alto (controle fino no Personalizado) | — |
| **2** | Meu Time dos Sonhos no Perfil + X1 Relâmpago contra Amigos | Média | Muito alto (Álbum + Perfil + Social) | — |
| **3** | Dilemas de Vestiário (roguelike) | Média | Alto (história e variedade por campanha) | — |
| **4** | Intervalo Tático aos 45' com substituições | Média-Alta | Muito alto (muda a agência na partida) | Refatorar `simulateMatch` em 2 tempos |
| **5** | Modo Sobrevivência | Alta | Muito alto (rejogabilidade infinita) | Beneficia-se da Etapa 1 |

---

## 1. Curva de dificuldade customizada dos bots (Personalizado)

### Estado atual
Em `shared/game/engine/difficultyCurve.ts`, cada nível (`bronze` a `immortal`) fixa o elenco inicial (`BOT_SQUAD_PROFILE`) e o multiplicador inicial/final (`MULTIPLIER_START` de 100% a 116% e `MULTIPLIER_END` de 120% a 160%). No `RuleSet.bots`, o jogador hoje só escolhe `difficulty` e `growth` (`flat`, `late`, `standard`, `early`).

### Proposta
Separar no editor do Personalizado o **nível base do elenco** da **evolução percentual**:
- **Campos opcionais em `RuleSet.bots`:**
  - `baseOverall?: number` (`65` a `95`, passo `1` — overall médio alvo na geração do elenco dos bots)
  - `chemPct?: number` (`0` a `100`, passo `5` — prioridade de química e escolha de técnico compatível)
  - `uniques?: number` (`0` a `11`, passo `1` — cartas Únicas de overall 99 no XI titular de cada bot)
  - `startPct?: number` (`60` a `200`, passo `2` — quando omitido, usa o padrão de `difficulty`)
  - `endPct?: number` (`60` a `250`, passo `2` — pode ser maior, igual ou menor que `startPct`)
  - `growth`: mantém `flat`, `late`, `standard`, `early` controlando o formato da curva entre `startPct` e `endPct`
- **No motor (`difficultyCurve.ts`):** `botStrengthMultiplier` aceita override opcional `{ startPct, endPct }`, mantendo o comportamento oficial 100% intocado quando `ruleSet` é `null`.
- **Na UI do Personalizado:** manter os botões rápidos de preset (`Bronze` a `Imortal`) e abrir um ajuste fino (sliders ou inputs de `% inicial`, `% final` e curva) com prévia visual da curva (início → meio → final e overall médio estimado).
- **Custo D1:** zero (salvo dentro do JSON já existente do modelo personalizado).

---

## 2. Meu Time dos Sonhos (Perfil) + X1 Relâmpago contra Amigos

### Conceito
Cada jogador monta e exibe no **Perfil** o seu **XI dos Sonhos** usando **cartas que realmente possui no Álbum** (com estrelas de nível, formação, técnico, tática e funções). Qualquer amigo pode abrir o perfil e clicar em **Desafiar Time dos Sonhos** para jogar um **X1 Relâmpago** contra aquele time controlado pela IA, sem o amigo precisar estar online. É uma partida única de 90 minutos, com prorrogação e pênaltis se necessário.

### Como funciona
1. **Montagem (reaproveitando o que já existe):**
   - Reaproveita o seletor do Álbum (`AlbumPickPage` / `SquadEditor` / `FormationField`) para escolher 11 titulares (+ opcionalmente 3 reservas para banco visual) dentre as cartas da conta, além de formação, técnico, tática, capitão, batedor de falta e pênalti.
   - Validação no servidor: todas as cartas precisam existir no Álbum da conta no momento de salvar.
2. **Exibição no Perfil (`ProfileSection` e perfil público):**
   - Aba ou bloco **Time dos Sonhos** mostrando o campo compacto com o XI, overall médio, química, técnico e botão **Editar** (para o dono) ou **Desafiar** (para amigos/visitantes).
   - No card do perfil, o grupo com escudo, nome, overall e química fica centralizado na horizontal, inclusive quando quebra de linha no celular.
   - No celular, o rodapé do editor traz **Salvar no perfil** na primeira linha. **Remover time** e **Cancelar** ficam na segunda.
3. **O Duelo (X1 Relâmpago / Fantasma):**
   - O X1 usa as regras de uma final em campo neutro. Nenhum time recebe bônus de mando, inclusive nos pênaltis. O replay identifica os lados como **Seu time** e **Adversário**.
   - O replay e o placar final abrem em tela cheia, fora do modal do perfil. A rolagem do perfil fica bloqueada durante o duelo e só o conteúdo interno do replay conserva a rolagem da partida normal.
   - A faixa de fim de jogo usa o mesmo visual das partidas normais. Os nomes do vencedor e do melhor em campo quebram de linha quando o espaço é curto.
   - **Seu Time dos Sonhos vs Time dos Sonhos do amigo** (caso quem desafia ainda não tenha montado o seu, oferece montar na hora ou usar um time rápido / Último Time).
   - Roda uma única partida no `MatchSimPage` / `LivePitch` com as aberturas de confronto e telas de gol de cada lado.
   - Sem custo de entrada e sem afetar ranking oficial, conquistas do Clássico ou amuletos.
   - **Pós-jogo social:** card de resultado com botão **Compartilhar no chat do amigo** e contador leve de vitórias/derrotas contra aquele amigo (ou dentro do Confronto Direto).
4. **Custo esperado no D1:**
   - 1 tabela `user_dream_teams (user_id PRIMARY KEY, payload_json, updated_at)` — 1 leitura ao abrir perfil ou iniciar duelo, 1 escrita ao salvar.
   - Opcionalmente reutilizar a tabela de chat/histórico de confrontos se o jogador quiser registrar os duelos de Time dos Sonhos.

---

## 3. Dilemas de Vestiário (estilo roguelike no Personalizado)

### Conceito
Entre rodadas de uma campanha, surgem decisões curtas de risco e recompensa que dão personalidade e narrativa única a cada temporada, usando sistemas já existentes (atributos temporários, química, créditos, DM e elenco).

### Regras propostas
- **Configuração em `RuleSet`:** `match.dilemmas?: 'off' | 'normal' | 'frequent'` (padrão `'off'` no Clássico, ligável no Personalizado e pronto para virar preset).
- **Cadência:** 2 a 4 vezes por campanha (ex.: rodada 3 da liga, última rodada da liga, antes da semifinal e antes da final).
- **Estrutura de cada dilema (`shared/game/dilemmas.ts`):**
  - Título curto + contexto de 1 frase.
  - 2 opções de escolha (sempre com efeitos numéricos explícitos, sem pegadinha escondida) e, quando fizer sentido, uma opção neutra de recusar.
- **Exemplos de categorias:**
  - **Treino intenso:** `+4 Ritmo` no próximo jogo, mas dobra chance de lesão naquela partida.
  - **Coletiva ousada:** se vencer o próximo jogo ganha `+150 créditos`, se perder sofre `-6 Química` na rodada seguinte.
  - **Departamento Médico:** recupera 1 rodada de lesão de todos os lesionados agora em troca de `-2 Físico` no próximo jogo.
  - **Olheiro relâmpago:** paga `100 créditos` no escuro por 1 reserva Ouro aleatório ou guarda o caixa.
  - **Vestiário unido:** paga `80 créditos` de bicho para ganhar `+8 Química` nos próximos 2 jogos.
- **Estado e persistência:** fica só no estado da campanha (`pendingDilemma` + `activeModifiers` por rodada), com zero custo extra no D1.

---

## 4. Intervalo Tático aos 45' com substituições (Personalizado)

### Conceito
Permitir que o jogador pause a partida no intervalo (45') para reagir ao que aconteceu no 1º tempo: trocar jogadores cansados, lesionados ou amarelados, mudar a formação, a tática ou as funções, e voltar para o 2º tempo.

### Arquitetura limpa (sem quebrar o motor nem o replay)
Hoje `simulateMatch` já separa 0→90 e 90→120 (`shared/game/engine/matchSim.ts`). A mesma abordagem divide a partida em dois blocos:
1. **Simulação do 1º tempo (0→45):** retorna o placar parcial, eventos, estatísticas, cartões, lesões, expulsões, momentum e snapshot do estado aos 45'.
2. **Pausa no intervalo (`MatchSimPage`):** quando `ruleSet.match.halftimePause === true` (solo, Sobrevivência e liga/fase de grupos online; mata-mata online ainda não, veja [intervalo-online.md](intervalo-online.md)):
   - O `LivePitch` toca o apito do intervalo aos 45' e abre o **Painel de Intervalo** (reaproveitando `FormationField` + lista do banco, mostrando quem está amarelado, lesionado ou com nota baixa).
   - O jogador pode fazer até **5 substituições** (usando as reservas do banco), trocar tática/formação e confirmar **Voltar para o 2º tempo**.
   - Implementado em `HalftimeModal`, usado pela campanha solo e pela Sobrevivência via `MatchReplay` (prop `halftime`). A edição é o `SquadEditor` do Meu time (campo, banco, ficha do jogador, formação, tática e funções) com as regras do intervalo por cima: no máximo 5 trocas (contadas pela diferença entre o XI inicial e o atual, então desfazer e voltar atrás se resolvem sozinhos), expulso não sai, indisponível não entra e o capitão passa ao melhor do XI se sair. O modal é obrigatório (sem fechar), PULAR no 1º tempo leva aos 45' e o campo e as notas já seguem o XI do 2º tempo. Veja `#partida?intervalo=1` no modo dev.
3. **Simulação do 2º tempo (45→90 + prorrogação/pênaltis se houver):** continua exatamente do snapshot dos 45' com o novo XI e as novas instruções, mantendo o replay contínuo e determinístico.
4. **Regra no `RuleSet`:** `match.halftimePause?: boolean` (padrão `false`) e opcionalmente `match.maxSubs?: number` (padrão `5`).
5. **Caminho para o Clássico:** se a mecânica agradar no Personalizado, pode ser avaliada depois como recurso opcional no Clássico Solo (e no Online com relógio curto de 30s no intervalo).

---

## 5. Modo Sobrevivência (Personalizado)

### Conceito
Um formato de escalada infinita inspirado em *Slay the Spire* e *Balatro*: você monta 1 elenco e enfrenta uma sequência infinita de adversários cada vez mais fortes. A cada vitória, escolhe 1 melhoria para evoluir o time e segue até ser eliminado.

### Regras propostas
- **Formato no `RuleSet`:** `format.id = 'survival'` (com preset pronto **"Sobrevivência"** no Personalizado).
- **Vidas:** padrão **1 vida** (mata-mata puro, perdeu acabou), configurável no Personalizado de 1 a 3 vidas.
- **Escalada de dificuldade:**
  - Começa em `startPct` (ex.: `95%`) e sobe a cada rodada vencida (ex.: `+4%` ou `+5%` por vitória, sem teto).
  - A cada **5 vitórias** aparece um **Chefe de Rodada** (bot Imortal com características especiais e técnico Prime).
- **Escolha pós-vitória (1 de 3 recompensas):**
  1. **Reforço de elenco:** 3 cartas para escolher 1 (raridade sobe conforme a onda: Prata → Ouro → Lendária → Imortal → Única).
  2. **Turbinar / Característica:** aplicar uma característica especial em um titular.
  3. **Melhoria tática ou recuperação:** `+2` permanente em um atributo do XI, ou curar todos os lesionados/suspensos + bônus de créditos.
- **Como ficou (2026-12-06):** derrota tira 1 vida e repete a onda com outro rival, com 35% do prêmio da vitória como consolo. Cada onda a partir da 2ª traz o rival com uma tática sorteada. Vitória avança a onda e Chefe devolve 1 vida. Mercado entre ondas: vida extra (`survivalLifeCost`) e novo sorteio de melhorias (`survivalRerollCost`). Pontuação em `survivalScore`, recorde só no aparelho (`localStorage`). **Nova corrida** restaura o elenco e os créditos do início (`SURVIVAL_SYNC` com `reset`, que também limpa pacotes pagos e não abertos). Mapa com bifurcações, relíquias, Chefes e afixos: [modo-sobrevivencia.md](modo-sobrevivencia.md). Código: `shared/game/survival.ts`, `shared/game/survivalRoguelike.ts` e `client/src/pages/SurvivalPage.tsx`.
- **Recorde no Perfil:** quando jogado no preset padrão **"Sobrevivência"** (regras não alteradas), o maior número de vitórias seguidas pode ser salvo no perfil (1 coluna `best_survival_streak` ou registro leve no D1) para exibição e comparação entre amigos.

---

## Cuidados transversais (antes de implementar cada etapa)

- **PC e celular:** todo editor novo no Personalizado e a seção Time dos Sonhos no Perfil precisam funcionar nos dois layouts (`HomeMobile` / `HomeDesktop`, `AccountPage` e `CustomModelsPage`).
- **Isolamento do Clássico:** nenhuma regra experimental do Personalizado afeta ranking oficial, conquistas do Clássico ou Amuletos.
- **Reaproveitamento de UI:** usar `FormationField`, `SquadEditor`, `AlbumPickPage` e componentes de `client/src/design-system/` sem duplicar telas.
- **Consulta e Novidades:** ao lançar cada pilar visível para o jogador, adicionar entrada em `shared/patchNotes.ts` e na Consulta (`shared/game/reference/`) quando introduzir regra nova.
