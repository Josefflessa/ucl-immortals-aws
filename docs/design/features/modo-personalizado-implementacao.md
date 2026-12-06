# Modo Personalizado: implementação, fases e testes

## Revisão de dependências (2026-12-02)

O editor e o resumo devem apresentar controles conforme as regras efetivamente usadas. Preserve valores temporariamente inativos para que o jogador possa voltar à opção anterior sem perder suas escolhas. Uma opção escondida não deve mudar o comportamento de outro modo. O sorteio automático ainda usa o estilo do sorteio e a chance de característica, mas não deve depender da quantidade de alternativas configurada para o draft. Partidas sem mata-mata não apresentam prorrogação, partidas sem cartões não apresentam suspensão e controles de sorteio de característica só aparecem onde podem produzir efeito. Validar as mesmas regras no solo e no servidor, sem alterar campanhas salvas nem adicionar consultas ao D1.

Pedido adicional: limites existem para proteger o que o jogo consegue executar, não para impedir combinações fortes. As chances de características chegam a 100%, as listas obrigatórias aceitam uma opção e os grupos podem ter até dois turnos, como o calendário já suporta. Na montagem automática, priorizar posição natural entre as opções e tentar novamente quando só houver posições secundárias, sem alterar as cartas e mantendo o encaixe secundário como alternativa para não travar um pool restrito.

Os preços de loja e venda agora vão de 0% a 1000%, substituindo a faixa histórica de 50% a 200% descrita abaixo. Formações, táticas e técnicos liberados também valem para os bots. O teto de nota do elenco foi removido em 2026-12-02. A rede de segurança ainda pode recorrer ao catálogo quando o pool não fornece opções.

Os clubes dos bots são sorteados entre os escudos de clubes disponíveis, sem repetir nomes ou escudos humanos. A dificuldade escolhida continua definindo a força dos bots. O treino mantém a ordem fixa de clubes.
**Data**: 2026-11-20 · Produto e UX: [modo-personalizado.md](modo-personalizado.md)
Baseado em três mapeamentos do código (cliente e solo, servidor e D1, motor compartilhado). Referências de linha valem para 2026-11-20 e devem ser conferidas antes de editar.

## Status da implementação (2026-11-20)

> Segunda rodada no mesmo dia: ver "Atualização de 2026-11-20 (segunda rodada)" no fim de `modo-personalizado.md` (países, estilo do draft, orçamento, 8 modelos, arte nova, visitante sem jogo).
**Pronto (fases 0 e 1, só solo):**
- `shared/game/ruleset/`: `RuleSet` (formato com recompensas próprias, economia, pool, montagem, bots), `STANDARD_RULES`, `validateRuleSet` (estrito, usado também no servidor), `normalizeRuleSet` (gentil), `diffFromStandard`, `isCustomRuleSet`, `describeRuleSet`, `poolViability`, `reshapeFormat` (a tela só gera formatos válidos) e 8 modelos prontos (Clássico, Copa, Relâmpago, Hardcore, Só Lendas, País Sorteado e Azarão).
- Motor: `generateDraftOptions` e `generateBotTeam` ganharam o parâmetro `pool` (padrão idêntico, mesma ordem de `random()`), e o sorteio de característica com conjunto vazio não quebra mais. `draftOptionsForRules` nunca devolve vazio, e a oferta de recrutamento também não.
- Cliente: `GameState.ruleSet`, ação `SET_RULESET` (valida de novo), fase `custom_models` (lista, editor e revisão numa fase só), `isCustomCompetition` nos portões de `tutorialGuard.ts` (histórico padrão e tempo de jogo fechados, `canRecordCustomHistory` abre só a aba Personalizadas, salvar a campanha para continuar segue aberto), faixa no relatório, restauração tolerante e marca "Personalizada" na Home.
- Servidor: migração `0062`, rotas `GET`, `PUT` e `DELETE /api/account/rule-models`, limite de 20, e `PUT /solo-campaign` não conta partida de carta de evento quando há `ruleSet`.
- Testes: `ruleset.test.ts` (padrão, validação, fuzz de 3000 conjuntos com draft e bots em lote), `formatEdit.test.ts`, `rule-models.test.ts`, `custom-mode.test.ts`.

**Desvios do plano original:**
- Uma fase só (`custom_models`) em vez de `custom_models` e `custom_editor`: o rascunho fica no estado da própria tela.
- Em vez de `generateBotTeamFromPool`, `generateBotTeam` recebeu o parâmetro opcional `pool`. O golden do motor confirma que o caminho padrão não muda.
- O pool vale para o draft, o recrutamento (inclusive o re-sorteio) e os bots. Os pacotes da loja passaram a respeitar o pool posteriormente, inclusive quando há menos cartas do que o tamanho da oferta.
- Clube sorteado, preços e prorrogação (2026-11-20): `build.draftStyle = 'club'` sorteia um clube por escolha entre os do pool (mesma lógica do país, `groupsOf` em ruleset/engine.ts, vale no solo e na sala, o escudo da rodada aparece no topo do draft, sem tambor porque a animação nova precisa de prévia em #animacoes). `economy.shopPricePct` e `sellPricePct` (50 a 200%, padrão 100) passam por `shopPriceFor` e `sellPriceFor` em seatRules (técnico, pacotes, Única, Caça-Talentos, Turbinar, Remover, re-sorteio de pacote e venda de reservas), e a loja e o Mercado do cliente mostram o mesmo valor. A troca entre jogadores e as taxas dos projetos não mudam. `match.extraTime` (padrão ligado) entra no escopo de `withMatchIntensity` (`extraTimeEnabled`): desligado, o mata-mata empatado (jogo único ou agregado da volta) vai direto aos pênaltis, com `durationMinutes` 90 e o evento aos 90. Gol fora não existe no motor e não foi criado.
- Álbum, segunda posição: `slotFit` (albumPick.ts) separa posição natural de segunda posição. A tela marca cada carta, filtra por tipo e mostra "2ª pos." nas vagas preenchidas.
- Reservas e banco (2026-11-20): `build.reserves` (0 a 7, padrão 2) define o elenco inicial (`squadSizeFor(rules)` = 11 + reservas), usado no draft solo e na sala, no sorteado, no híbrido, no Escolher do Álbum, na capacidade do pool. `build.benchLimit` (0 a 20, padrão 20, nunca abaixo das reservas) substitui o `MAX_RESERVE_PLAYERS` fixo: `reserveLimitFor(rules)` trava a rodada com o banco acima do limite (solo, sala, banners e o contador do editor de elenco). `STANDARD_BENCH_LIMIT` espelha o motor (um teste confere). O Minimalista segue contando as vagas vazias até 20, então um banco menor o deixa mais forte e a validação avisa. Modelos antigos sem os campos entram com o padrão.

**Também pronto (online e extras, 2026-11-20):**
- Online: `create_room` aceita `ruleSet` (só com conta, validação estrita, formato e dificuldade vêm das regras), a sala guarda `ruleSet`, créditos e vetos iniciais valem para todos, `join_room` respeita `maxHumansFor` (menor entre 8, times do formato e o que o pool aguenta), `start_setup` confere os humanos (também no oficial), o draft, o recrutamento, o re-sorteio e os bots usam as regras, e o fim da competição, a eliminação, a interrupção e as partidas de carta de evento não gravam nada (`room.ruleSet`). O lobby mostra o resumo e a faixa de sala personalizada.
- Extras: bots com característica especial (`bots.traitChancePct`, RNG só no caminho personalizado) e elenco sorteado (`build.method = 'random'`, só no solo, o servidor recusa na sala).
- Testes novos: `server/custom-room.test.ts` (sala válida e inválida, limites, banco intocado) e casos de sorteio e bots especiais em `custom-mode.test.ts`.

**Também pronto (rodada final, 2026-11-20):**
- Mesas novas no editor: Partida (lesões e suspensões), Clube (projetos ligados ou desligados), Economia (palpites), Montagem (formações e técnicos liberados, elenco híbrido) e Bots (característica).
- `SeatContext.rules` leva as regras aos portões compartilhados do solo e do online: `upgradeClubProject`, `changeCoach`, `placeBet`, `setFormation`, e o `submit_setup` do servidor. As telas escondem ou desativam o que não vale (formações, técnicos, projetos, palpites com aviso).
- Lesões e suspensões desligadas: `disciplineResultsFor` tira os eventos só da cópia que a disciplina lê. O resultado, a narração e o replay da partida não mudam.
- Pacotes e Caça-Talentos da loja respeitam o pool. Desde 2026-12-02, se houver menos cartas do que o tamanho da oferta, só as elegíveis aparecem. Sem opções não há cobrança.
- Elenco híbrido (`build.method = 'hybrid'`, `autoPicks`), só no solo.
- Código de compartilhamento (`UCLR1.` mais base64url), aberto no modo gentil, e "Mudar as regras" no lobby (`update_room_rules`, só anfitrião, só no lobby, validação estrita e limite de jogadores).

**Controles finos (2026-11-20, última rodada):** não só ligar e desligar.
- Características especiais: mesa própria com a chance no draft e a lista de quais podem aparecer (`traits.allowed`, só as que o jogo sorteia, as aposentadas ficam de fora). Vale para o draft, o recrutamento (inclusive o re-sorteio), os bots e a compra na loja (`turbinar` recusa e a tela esconde). Lista vazia é permitida.
- Clube: liga e desliga e nível máximo dos projetos (`club.maxLevel`, todo projeto começa no 1).
- Partida: frequência de lesões e de cartões (Sem, Raras, Normais, Frequentes, Muito frequentes, multiplicadores 0, 0,5, 1, 2 e 3) e suspensões ligadas ou não. A frequência é um multiplicador de escopo (`withMatchIntensity` em `discipline.ts`, lido por `injuryChanceFromFoul`, `randomInjuryChance`, `yellowChance`, a rolagem do Frágil e o vermelho direto). O solo o liga no `gameReducer` e o servidor no wrapper `on` da sala. **Regra de desenho:** controle que toca projetos só muda a frequência, nunca o que o projeto dá. Por isso não existe duração da lesão nem teto de amarelos: o Departamento Médico decide a duração e o jogo decide as suspensões.
- Palpites: teto por rodada (`economy.betCap`), lido pelo servidor, pelo solo e pelas telas.
- Os modelos prontos foram enxugados para 8 em 2026-11-20, os demais viraram ajustes do editor.

**Rodada de design e controles por item (2026-11-20):**
- Editor refeito em oito abas com a arte do jogo (objetos, medalhões das características, caixas de raridade, emblemas, projetos, fotos dos técnicos, mini-campos das formações). Arte nova gerada com o Codex CLI na mesma folha, com o acabamento dos objetos aprovados: `apito`, `clube`, `bots`, `leilao`, `album` e `carteira` em `client/public/objects`. A mesa de características usa três medalhões agrupados.
- Projetos do clube por item: nível inicial e nível máximo de cada um dos oito (`club.start` e `club.max`, 1 a 5, inicial nunca acima do máximo), mais os atalhos Padrão, Tudo no 5 e Travar todos. O inicial entra em `createInitialClubProjects` (solo e servidor) e o máximo no portão `upgradeClubProject` e na tela. Modelos antigos com `maxLevel` único abrem convertidos.
- Meu Álbum (`pool.source = 'album'`, só no solo): as cartas que a conta tem entram em `pool.albumIds` só em tempo de jogo, congeladas ao iniciar. Nunca vão para o modelo salvo (o servidor as retira) nem para a sala (o servidor recusa). Os bots seguem no catálogo com os mesmos filtros. Se o Álbum não cobre as posições, o editor avisa e bloqueia.

- **Leilão online (`build.method = 'auction'`, 2026-12-05):** disputa ao vivo por cada carta em salas online com 2 ou mais jogadores, usando orçamento próprio (`auctionBudget`, padrão 1000) e tempo por lote configurável (`auctionSeconds`, padrão 12s), motor puro em `shared/game/auction.ts`, tela em `AuctionBoard.tsx` e preset `leilao`.
- **Regras novas e UX do editor (2026-12-05):** `build.albumBonuses` (desliga bônus de estrelas/páginas do Álbum), `match.chemistry` (desliga química do time em humanos e bots), `match.playerGrowth` (desliga evolução de atributos e especializações), `economy.onlineMarket` e `economy.onlineTrades` (travam mercado e trocas P2P em salas online). No editor: busca rápida de regra, filtro `Só alteradas / Tudo` no Resumo (PC e celular), atalhos `Todos / Nenhum` na loja, agrupamento visual das mesas longas, bolinha dourada nas abas alteradas e vitrine com filtro por grupo + tags nos cards.

**Ainda de fora, por pedir decisão de regra:** draft de orçamento (cada carta tem custo e o time precisa fechar dentro de um total, com a tela do draft mostrando o saldo nos três layouts) e draft de pacotes (escolher a raridade que abre a cada rodada).

**Prova de que o oficial não muda:** todo parâmetro novo do motor (`pool`, `variants`, limites da disciplina) tem padrão idêntico e `ruleSet` nulo segue o caminho de sempre. O `ruleset.test.ts` compara, com a mesma semente, as opções do draft oficial com as de `STANDARD_RULES` e com os parâmetros novos passados por extenso, e confere a disciplina com e sem limites. A saída do `engine-golden.test.ts` é idêntica à do HEAD, byte a byte (diff).

**Fica para quando houver pedido (cada um segue o checklist da seção 10):** leilão online, Meu Álbum, banco com tamanho variável (o 13 fixo está em muitos pontos do motor e do servidor), preços da loja (a tela mostra os preços do catálogo, então mudar só no servidor confundiria), prorrogação e pênaltis, formações e táticas por técnico, calibração fina da frequência de lesões e cartões por simulação em lote (os multiplicadores 0,5 a 3 são o ponto de partida).

**Observação de ambiente:** o `engine-golden.test.ts` já falhava no commit que gravou o snapshot (5f2d43e), conferido em um worktree limpo, e a saída era idêntica com e sem este trabalho. Em 2026-11-20 o snapshot foi regravado com o comportamento do HEAD. As falhas de `achievements.test.ts` (versão do acumulador 3, o teste esperava 2) e das duas narrações (falas de falta e de segundo amarelo sem a palavra que o teste exige) também vinham do HEAD e foram corrigidas. No dev local, o D1 do miniflare devolve o blob da campanha salva num formato que `blobBytes` rejeita, o que trava a abertura quando há campanha salva (não vem desta mudança).


**Fluxo de entrada atual (2026-11-20):** a fase `mode_choice` e a `ModeChoicePage` foram removidas. `handlePlaySolo` e `handleCreateRoom` voltaram ao fluxo oficial (e limpam o `ruleSet`). `handleCustom` (MenuPage) abre `custom_models`. O voltar da lista vai ao `menu`. Em `CustomModelsPage`, `play('solo')` despacha `SET_RULESET` e vai ao escudo, e `play('room')` chama `createRoom` com as regras (só se `roomOk`: draft e catálogo).

O editor e a lista de modelos (`custom_models`) usam a música da competição. Ao voltar ao menu, a música do menu retorna.

## Atualização de 2026-11-20 (terceira rodada: variações e organização)
- **Novas regras:** filtro de clubes (`pool.clubs`, pelo nome do escudo, combina com os países, 216 clubes) e evolução dos bots (`bots.growth`: Constante, Tardia, Padrão, Rápida). A evolução reformata só o ponto da competição que a curva oficial lê (`shapeCampaignProgress` em `difficultyCurve.ts`), então todas terminam na mesma final e nenhuma sai da curva calibrada. O time do bot só leva a marca `botGrowth` quando não é Padrão: o caminho oficial e o golden do motor não mudam. Modelos antigos sem os campos abrem com o padrão.
- **Modelos prontos:** 12, em três grupos (Formatos, Desafios, Elenco), com os novos Maratona, Caos, Do Zero e Sorte Grande (arte própria em `client/public/objects/preset-*.webp`).
- **Sortear (Surpreenda-me):** `surpriseRuleSet` monta regras ao acaso só com o que o editor oferece e sempre devolve regras válidas. Cobre todas as seções do editor, menos o que depende do Álbum da conta. Detalhes e a medição das características dos bots em `modo-personalizado.md`.
- **Organização:** faixa de situação no celular (mesas alteradas, cartas no pool, jogos, pendências), duplicar modelo, "Tudo no padrão" com confirmação, aviso ao sair com mudanças não salvas e seletor com busca e escudos para países e clubes (`FilterPicker`).
- **Código de compartilhamento:** agora em UTF-8 (nomes com acento falhavam em `btoa`). Códigos antigos continuam abrindo.
- Custo de D1: nenhum novo (tudo roda no cliente e no motor compartilhado; as regras novas já cabem na mesma linha de modelo salvo).


## Atualização de 2026-11-20 (quarta rodada: Escolher do Álbum, país sorteado ligado e auditoria solo x online)
- **Escolher do Álbum** (`build.method = 'album'`, só no solo): em vez do draft, a pessoa preenche as 13 vagas com cartas do próprio Álbum, uma posição por vez. Regras em `shared/game/ruleset/albumPick.ts` (`slotAccepts` usa o mesmo encaixe do draft, banco aceita qualquer carta, nunca a mesma pessoa duas vezes, `autofillAlbumPick` completa pelas vagas com menos opções). Exige `pool.source = 'album'`. `albumPickFormations` usa emparelhamento exato e só as formações que o Álbum monta ficam liberadas na escolha (`formationPlayable`, também no reducer). Reducer: `START_DRAFT` deixa as 13 vagas vazias, e `ALBUM_PICK_SET`, `CLEAR`, `AUTOFILL` e `CONFIRM` levam à revisão do elenco. A tela `AlbumPickPage` aparece no passo do draft (`DraftScreen` no `App.tsx`). Nas salas o servidor recusa (`method` diferente de draft). Custo de D1: nenhum novo, o Álbum já vinha na abertura.
- **País sorteado ligado ao draft:** `useNationDraw` decide quando toca (primeira escolha, rodada nova, veto) e `NationDrawOverlay` mostra a animação por cima do draft, pausando o relógio. Vale no solo e no online (para quem está na vez), pula com toque, Enter ou Esc, e não toca com movimento reduzido nem no treino. Durações: 6,4 s, 4 s e 4,65 s.
- **Auditoria solo x online** (somente leitura, 2026-11-20): todas as regras do RuleSet valem nos dois modos, exceto as que são só do solo (Álbum, sorteio, híbrido, escolher do Álbum), recusadas de forma explícita no servidor. Nada é gravado na conta em nenhum dos modos. Correções feitas: `restart_room` mantém os créditos iniciais, `submit_squad_review` só aceita formação liberada, quem cai antes de mandar a configuração fica com o primeiro técnico e a primeira formação liberados, `albumIds` nunca ficam nas regras da sala e o rascunho do modal de regras da sala não se perde mais a cada atualização. **Ainda abertas:** o Pacote Único ignora os filtros do pool (solo e online), e a restauração de uma campanha solo cujas regras deixam de validar volta ao padrão em silêncio.


## Atualização de 2026-11-20 (quinta rodada: tudo vale no solo e na sala)
Pedido do usuário: Meu Álbum, elenco sorteado, híbrido e Escolher do Álbum também no multiplayer. Agora a sala aceita todos.
- **Servidor:** `playerRules(room, player)` entrega as regras de cada jogador (com o pool "Meu Álbum", `pool.albumIds` são as cartas daquela conta). As cartas vêm do `competitionAlbumLevelSnapshot` que o hook `start_setup` do Worker já lê (chaves = cartas com `copies > 0`), então **não há leitura nova no D1**. O campo privado `RoomPlayer.albumOwnedIds` nunca vai nas views da sala, e o hook confere se o Álbum de cada humano dá conta das regras antes de começar (mensagem com o nome de quem não dá).
- **Draft:** `startRoomDraft` monta o início do draft. Sorteado: `autoPickSquad` (a mesma função do solo) monta os elencos e a sala vai direto à revisão. Híbrido: as primeiras cartas saem sozinhas e o draft segue só com as rodadas que faltam (`draftState.firstRound`). Meu Álbum: as opções vêm só das cartas do jogador e só as do próprio time saem do sorteio (a mesma carta pode estar em dois times). Recrutamento, pacotes e reforço também usam as regras do jogador.
- **Escolher do Álbum:** sem turnos. Cada jogador manda as 13 cartas (`submit_album_squad`) e o servidor confere cada uma com `placeAlbumCard` contra o Álbum dele. A sala segue quando todos os conectados mandam, ou depois de 5 minutos, e quem não mandou ou caiu fica com `autofillAlbumPick`. No cliente, `AlbumPickPage` guarda o elenco localmente na sala e mostra a espera depois de enviar.
- **Limites:** `maxHumansFor` não usa mais o pool único quando as regras usam o Álbum. As regras do Álbum só funcionam no jogo publicado (o servidor de desenvolvimento não lê o D1).
- **Corrigido junto:** o Pacote Único agora respeita os filtros de país, clube e nota (`passesPoolFilters`, solo e sala), e uma campanha solo cujas regras deixaram de valer segue no formato que já tinha, com aviso (`RULES_RESET_NOTICE`). Quem tem uma campanha personalizada salva e toca em Nova campanha cai nos modelos do Modo Personalizado, não no fluxo oficial.
- **Testes novos:** `server/custom-room.test.ts` (sorteado, híbrido até a revisão, Meu Álbum com Álbuns diferentes, Escolher do Álbum com conferência, queda sem enviar, queda na configuração), `client/src/contexts/album-pick.test.ts`, `shared/game/seatRules.test.ts`.

## Atualização de 2026-11-20 (revisão e polimento da interface)
- **Botões sem ícone** (preferência do usuário): o cabeçalho do editor usa **Compartilhar** e **Padrão** (antes só ícones), os cartões de modelo salvo usam **Duplicar** e **Apagar**, e a barra de ações diz **Criar sala** em vez de só "Sala".
- **Texto atualizado:** a mesa Montagem mostra o tamanho real do elenco (11 mais as reservas), o modelo Sorte Grande não diz mais "só no solo" e as descrições dos modelos prontos cabem em três linhas.
- **Busca sem acento** em países, clubes e características (`foldText`), e `MiniButton` único para os atalhos pequenos das mesas (Todas, Nenhuma, projetos).
- Sem custo de D1: só interface.
- **Link ou código de regras em destaque:** o campo saiu do fim da lista e ficou num cartão logo abaixo do título ("Tem um link ou código de regras?"), e o Enter abre.
- **Modelos prontos novos (13 no total):** **Clube Sorteado** (`draftStyle = 'club'`, 6 vetos, grupo Elenco) e **Pênaltis** (`match.extraTime = false`, grupo Desafios). Arte própria em `client/public/objects/preset-clube-sorteado.webp` e `preset-penaltis.webp`, gerada em fileira com a folha de modelos aprovados como referência e registrada em `EXTRA_OBJECT_ART`.
- **Sorteio do país e do clube sem contagem:** a linha "X jogadores no pool" saiu do tambor e dos cartões de países e clubes do editor, e os escudos e bandeiras dos cartões ficaram maiores (escudo 40 px).
- **Tambor do clube sorteado:** `NationDraw` aceita `kind="club"` (escudos no lugar das bandeiras, textos "Sorteando o clube" e "Clube da rodada") e aparece em `#animacoes`, em **Clube sorteado**. Ligado ao draft em 2026-12-02 (ver a seção abaixo).

## Atualização de 2026-11-20 (robustez das combinações de regras)
Pedido do usuário: problemas de combinação de filtros precisam ser esperados, com avisos e bloqueios, no solo e no online.
- **Validação compartilhada** (`validateRuleSet`, a mesma do servidor, então vale na sala também):
  - **País e clube sorteado:** bloqueia (`build.draftStyle`) quando nenhum país ou clube do pool tem cartas para uma escolha (`drawGroupStats`), e avisa quando só sobram 1 a 4. Mostrar quantos ficam de fora não ajudava (sempre há países pequenos), então não há aviso para isso.
  - **Só craques e Azarão:** avisa quando a fatia do pool (`styleSlice`, a mesma que o motor usa) não cobre as posições (`poolViability` sobre a fatia) ou fica pequena demais.
  - O motor continua com a rede de segurança (se uma rodada não achar opção, usa o pool inteiro nela) para o draft nunca travar. Esse relaxamento não aparece para o jogador durante a partida: a prevenção está no editor.
- **Editor:** erros e avisos aparecem no topo da mesa onde se corrigem (`RulePanel` com `issues`), e a bolinha da aba é vermelha com erro e amarela só com aviso (antes só havia a vermelha e só no resumo).
- **Resumo completo:** `describeRuleSections` ganhou Turnos (liga) ou Mata-mata (jogo único ou ida e volta, final), Créditos por partida e Recrutamento, e `describeRuleSet` descreve o clube sorteado.
- **Testes:** bloco "combinações de regras que o editor avisa ou bloqueia" em `ruleset.test.ts`. Sem custo de D1.

## Atualização de 2026-11-20 (histórico das personalizadas)
- Migração `0063_custom_competition_history.sql`, `server/custom-history.ts` (gravar, listar, validar o solo, sem arquivar), rotas `GET` e `POST /api/account/custom-history` em `account-api.ts`.
- Online: `competition-persistence.ts` deixou de sair cedo para sala com regras. Com `room.ruleSet`, grava só em `custom_competition_history` (sem `recordOnlineEventCardStarts`, sem consulta de perfis, sem registro padrão, recordes, `profile_stats` nem conquistas) e `persistInterruptedCompetition` continua ignorando sala personalizada.
- Solo: `ReportPage` usa `canRecordCustomHistory` e manda o mesmo relatório, mais `rules`. O servidor tira `cardCareerStats`, `eventCardProgress` e `career` antes de guardar.
- Cliente: `HistorySection` virou as abas Padrão e Personalizadas, `CustomHistory`, `HistoryCard` reconhece entrada com `rules`, `RulesRecap` mostra as regras, `presetNameFor` (em `presets.ts`) rotula o modelo.
- Testes: `server/custom-history.test.ts` (gravação única, paginação sem arquivar, validação, isolamento do histórico padrão, online) e `custom-mode.test.ts` (portão novo).


## Animações ligadas ao jogo (2026-12-02)
Pedido do usuário: ligar tudo o que faltava (sorteio de regras, elenco sorteado e Híbrido, clube sorteado). Detalhes e cuidados em [modo-personalizado-animacoes.md](modo-personalizado-animacoes.md).
- **Clube sorteado:** o motor marca cada opção com `draftDrawClub` (como `draftDrawNation`, tirado da carta escolhida e do elenco sorteado). `useNationDraw(kind, ...)` e `NationDrawOverlay` tratam país ou clube, e o servidor reserva `DRAFT_NATION_GRACE_MS` também para o clube.
- **Cenas por cima da tela** (`components/custom/CustomDrawOverlays.tsx`): `RulesDrawOverlay` toca ao tocar em Sortear, com o editor já aberto por baixo. `SquadDrawOverlay` toca no lugar do draft ou da revisão enquanto `state.squadDraw` for verdadeiro: o `START_DRAFT` solo e a entrada da sala no draft ou na revisão, vinda da montagem, ligam o sinal, e `SQUAD_DRAW_DONE` o desliga. Reconexão e retomada de save não repetem a cena, o sinal não é salvo e não há D1 novo.
- **Prazo online:** `squadDrawGraceMs` (em `shared/const.ts`) soma ao primeiro turno do Híbrido o tempo da cena, com ou sem tambor. Um teste do cliente confere que a cena nunca dura mais que isso. A revisão do elenco sorteado não tem relógio no servidor.
- **Toque:** vai ao próximo ponto (um tambor ou uma carta), "Pular tudo", Esc encerram, e movimento reduzido nem mostra as cenas. Não toca no treino.

## Ampliação em andamento (2026-12-02)

O editor permite configurar créditos por gol, saldo positivo e partida sem sofrer gol, além de ligar ou desligar os créditos do mata-mata. A validação mantém esses valores e o resumo de regras os mostra. A mesa Formato também permite alterar os pontos da tabela por vitória, empate e derrota e o primeiro critério de desempate para a liga e os grupos no solo e no online. A mesa Clube permite desligar o mural de missões da competição, sem conceder seus prêmios. A mesa Montagem permite definir o tempo por escolha no solo e no online, e o servidor reserva tempo para a animação de país. A mesa Economia permite definir quais itens da loja ficam liberados. As demais frentes da auditoria continuam em andamento, conforme [modo-personalizado-ampliacao.md](modo-personalizado-ampliacao.md).
