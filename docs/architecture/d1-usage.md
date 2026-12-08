# Uso e capacidade do D1

## Diagnóstico de 5 de novembro de 2026

Consulta de leitura: `pnpm exec wrangler d1 insights ucl-immortals-prod --time-period=1d --sort-type=sum --sort-by=reads --limit=15 --json`. A consulta de escrita usa `--sort-by=writes`. [D1 Insights](https://developers.cloudflare.com/d1/observability/metrics-analytics/) agrega métricas sem executar SQL no banco. A janela é móvel e pode incluir mais de uma versão implantada; compare o texto exato da consulta com o código atual antes de chamar um número de problema ainda ativo.

Principais sinais observados:

- Uma versão anterior da consulta de conta agregava o histórico de competições de todos os usuários para cada autenticação: 4.462 execuções e 799.693 linhas lidas em 24h. O código no workspace restringe essa agregação ao usuário autenticado e já tem o índice `idx_competition_history_user_difficulty`; a métrica móvel pode ainda conter execuções do deploy anterior.
- A consulta de estado do Álbum leu 313.146 linhas em 310 chamadas (1.010 por chamada). Cada resposta precisa reconstruir o conjunto de cartas; evitar chamadas repetidas é mais seguro que cachear estado autoritativo no Worker, que pode ter várias instâncias.
- A forma atual da consulta de amigos apareceu 539 vezes (29.048 linhas lidas); a janela também inclui uma forma anterior da consulta em 883 execuções. As telas consultavam o mesmo recurso em timers distintos.
- A avaliação de conquistas leu o histórico completo 351 vezes (288.383 linhas, média de 821 por execução). O código agora mantém uma projeção incremental exata por jogador; esse valor é a linha de base anterior ao deploy.
- Heartbeat de presença: 1.662 UPSERTs e 3.324 linhas escritas; heartbeat de tempo de jogo: 474 UPSERTs, 474 linhas escritas e mais uma leitura por chamada.
- O `UPDATE sessions.last_seen_at` foi executado 4.773 vezes e escreveu 4.766 linhas. Não há consumidor dessa coluna da tabela `sessions`; `users.last_seen_at` é separado e continua sendo usado para presença.

Uma segunda consulta de Insights da última hora antes desta alteração mostrou 17 leituras de carreira (4.845 linhas lidas) e 60 updates em `sessions.last_seen_at`. Isso confirma que esses caminhos ainda estavam ativos na versão de produção durante a medição. O código otimizado entrou em produção no deploy automático de 2026-11-05 às 20:24 UTC (versão `73c6b7f1-6eaa-4c7e-bd59-7f2fecc0e34e`, commit `57f1f00`, descendente de `236bfac`). A medição acima continua sendo a linha de base anterior; compare com uma janela limpa de 24h após esse deploy para quantificar a redução.

## Mudanças de eficiência

- Amigos: `AccountContext` compartilha a lista por conta por 30 segundos e ainda deduplica chamadas em andamento. Mudanças de amizade invalidam o cache; foco e retorno à aba aproveitam a lista recente, enquanto push de mensagem força atualização. Timers de lista, presença e convites passam a 30 segundos e não fazem chamadas enquanto a página está oculta.
- Presença: TTL de 150 segundos com heartbeat visível a cada 60 segundos (era 75 s e 30 s, ver rodada de 2026-11-21), deixando margem para atraso de rede e suspensão de abas.
- Tempo de jogo: heartbeat a cada 120 segundos; o servidor recompensa no máximo esse intervalo, ignora gaps acima de 150 segundos e devolve o total pela própria instrução `INSERT ... ON CONFLICT ... RETURNING`, removendo uma ida separada de `SELECT`.
- Sessões: removido o update periódico de `sessions.last_seen_at`, que era metadado sem leitura associada.
- Álbum: GET inicial/explicito continua carregando o conjunto completo de figurinhas. Ações POST retornam apenas as cartas alteradas (ou uma lista vazia quando não alteram cartas); o cliente mescla esses deltas no estado já carregado. Isso elimina a leitura integral da coleção após abrir pacote, sortear banner, vender/aplicar cartas e comprar itens sem cartas. Se uma ação ocorrer antes do primeiro GET, o cliente tenta carregar o estado completo antes de aplicar o delta. A medição de produção de 5 de novembro mostrou a consulta por IDs percorrendo a coleção do jogador. A correção com `CROSS JOIN` agora está no workspace e força `(user_id, card_id)`; só reduzirá as métricas de produção após publicação.
- Conquistas: ao cruzar uma hora de jogo, o endpoint atualiza somente `hours_on_the_pitch`; não carrega nem reavalia `competition_history`. Ao salvar uma competição, a projeção versionada acumula só as linhas novas, preservando o histórico como fonte de verdade.
- Carreira: `user_achievement_career_projection` armazena um acumulador versionado e compacto de métricas, conjuntos, contagens de técnico/escudo e sufixos de sequência. Em cada sincronização, o servidor compara a contagem já processada com `profile_stats.competitions_completed`, lê apenas as linhas após `(completed_at, id)` e aplica compare-and-set. Projeção ausente, inválida, fora de ordem ou com contagem incompatível é reconstruída do histórico. O acumulador foi comparado com o avaliador completo; não guarda cópia integral das competições.
- Eventos: a avaliação só depende de competições dentro das janelas dos eventos iniciados. `syncEventRewards` e a seleção de recompensa consultam apenas o intervalo de datas relevante, em vez de toda a carreira.
- Recordes de eventos: a consulta do intervalo limita recordes a gols e assistências, as únicas categorias usadas pelos objetivos atuais. A migration append-only `0051_competition_records_event_categories.sql` criou em produção o índice `(competition_id, category, value)` em 6 de novembro de 2026; o Worker será atualizado pelo Workers Builds após o push. O plano remoto confirmou `competition_id` e `category` no lookup, com zero linhas lidas/escritas pelo `EXPLAIN`.

## Investigação do ranking de recordes pessoais — 5 de novembro de 2026

Na janela de Insights das 11:35 às 17:35 BRT, `loadRecordHighlights` executou 24 vezes, leu 101.448 linhas no total (4.227 por execução) e levou em média 8,8 ms. A consulta pública de recordes é separada: 15 execuções e 24.225 linhas lidas; ela limita a janela à temporada antes de ranquear.

`loadRecordHighlights` atende `/api/account/records` e também é chamada ao abrir `/api/users/:username`. O cliente pré-carrega os recordes da própria conta após o login e guarda essa resposta por 30 segundos; concluir uma competição invalida o cache. A consulta de perfil público não tem cache no cliente. Insights agrupa por SQL e não permite atribuir essas 24 execuções a uma rota específica.

O plano remoto (`EXPLAIN QUERY PLAN`, zero linhas lidas/escritas) usa `idx_competition_records_public_top10` para filtrar todas as dificuldades e categorias elegíveis, calcula duas `ROW_NUMBER()` sobre essas linhas e só depois filtra `user_id`/recorde pessoal. O plano usa árvores temporárias para ordenação. Isso preserva a posição global e explica por que o custo cresce com o total de recordes válidos; o índice existente reduz a busca por categoria, mas não torna o trabalho proporcional aos recordes do usuário.

Implementado em 5 de novembro: a consulta materializa primeiro as linhas do jogador usando `idx_competition_records_user`, escolhe o melhor recorde por dificuldade/categoria e calcula a posição global só nesses resultados. Três contagens usam o índice público por faixas de valor e data, preservando `value DESC, created_at ASC, id ASC`, inclusive empates. O `EXPLAIN QUERY PLAN` remoto da parte de ranking agora mostra a busca inicial pelo índice do usuário e buscas por faixa no índice público; a própria instrução `EXPLAIN` leu/escreveu zero linhas. O teste focado de ranking e `pnpm check` passaram. Não foi necessária migração. Insights após deploy ainda precisa confirmar as linhas efetivamente lidas com tráfego real.

Uma nova leitura de Insights de 24h, às 21:04 BRT, mostrou a consulta pública `/api/records` em 57 execuções, 86.939 linhas lidas (média 1.525) e 13,7 ms por execução. O plano remoto para a forma usada pela tela (temporada + dificuldade) usa `idx_competition_records_verified_difficulty_completed` para limitar a temporada e cria uma B-tree temporária para manter a ordenação exata do ranking. O custo é proporcional aos recordes elegíveis na temporada; os índices atuais já resolvem a busca temporal. Não há evidência suficiente para adicionar outro índice ou materializar rankings, o que também aumentaria escritas. Uma cache pública curta pode ser reavaliada se a frequência crescer, aceitando atraso de até o TTL para mostrar recordes novos.

Na mesma janela de 24h, a consulta completa de figurinhas (usada por `loadAlbumState` no GET do Álbum e por `albumSummary` no perfil público) apareceu em dois grupos de Insights: 176 execuções/158.606 leituras e 124 execuções/91.184 leituras, total aproximado de 300 execuções e 249.790 linhas lidas (média ponderada de 833 por execução). Insights agrega as duas origens porque o texto SQL é igual. Essa leitura completa é necessária para carregar a coleção/níveis; devolver só uma contagem no resumo público reduz payload/processamento, sem prova de redução equivalente de `rows_read`.

Redução aplicada no cliente: `ReportPage` faz uma sincronização completa após 12 segundos do salvamento online, removendo a chamada redundante aos 6 segundos; a invalidação dos dados da competição continua nos dois momentos. O sync ao voltar ao menu e sua tentativa forçada após 2,5 segundos permanecem intactos, cobrindo quem sai do relatório antes da sincronização final e a persistência atrasada no servidor. Após publicar, compare o total de execuções e leituras da consulta de figurinhas numa janela limpa de 24h; os dados anteriores não medem essa redução.

## Diagnóstico de 6 de novembro de 2026 e checkpoints de reconciliação

Janela de 24h de `wrangler d1 insights` (124 grupos, 38.146 execuções): **1,33 M linhas lidas e 8.075 escritas** (27% e 8% das cotas Free). A base é pequena (5 contas, 168 competições, 2.808 figurinhas), então o custo vinha de repetição, não de volume: a conta mais ativa (115 competições, 1.382 figurinhas) dispara as mesmas reconciliações a cada tela. `EXPLAIN QUERY PLAN` e `meta.rows_read` remotos mostraram que os planos já usam os índices certos (`idx_competition_history_user_date`, chave composta das figurinhas) e que a tabela de figurinhas custa 1 linha lida por figurinha. A coleção completa do Álbum continua sendo leitura necessária.

Maiores grupos: carreira dentro da janela de eventos (484 mil, 564 execuções, ~870 por execução), coleção completa do Álbum (368 mil, 344), competições sem recompensa do Álbum (90 mil, 476, eficiência 0), ledger de pacotes de conquista (71 mil, 335), autenticação (45 mil, 7.662) e conquistas (44 mil).

Implementado (migration `0052_sync_checkpoints.sql`, `server/sync-checkpoint.ts`): a tabela `user_sync_checkpoints(user_id, kind, signature, payload)` guarda "esta entrada exata já foi reconciliada". É só um cache: perder, corromper ou não conseguir gravar um checkpoint faz a chamada seguinte executar o trabalho completo, e leitura/gravação nunca lançam erro (por exemplo, enquanto a migration ainda não foi aplicada). A assinatura é calculada com o estado lido **antes** da varredura e só é gravada **depois** das escritas da própria reconciliação, então algo salvo no meio muda a próxima assinatura.

- Eventos (`syncEventRewards`): assinatura = definições dos eventos iniciados (incluindo o código das funções dos objetivos) + `profile_stats.competitions_completed` + escolhas da conta + `EVENT_SYNC_REVISION`. Com a mesma assinatura, a avaliação guardada no `payload` substitui a leitura do histórico; `status` continua vindo do relógio e os desbloqueios continuam derivados da avaliação, então um prêmio faltante ainda é reparado. Payload ausente, inválido ou incompleto cai na avaliação completa. Conta sem linha em `profile_stats` nunca usa checkpoint.
- Pacotes de campanha (`syncCampaignGrants`): assinatura = `created_at` do Álbum + contador de competições; mesma assinatura pula a antijunção com `album_competition_grants`. O ledger e o `INSERT OR IGNORE` continuam sendo a autoridade da idempotência.
- Pacotes de conquista: o checkpoint `pack_rewards` foi removido (2026-11-14). Os pacotes deixaram de ser entregues em respostas do Álbum e da partida, então não há mais reconciliação automática. O ledger `user_achievement_pack_rewards` só é lido na tela de Conquistas e no resgate (`claimAchievementRewards`).
- `ensureAlbum` lê primeiro e só faz o UPSERT quando a linha falta ou o `now` é anterior ao `created_at`, preservando a regra de manter o menor instante.
- Presença: a migration remove `idx_account_presence_freshness`. Toda consulta de `account_presence` filtra por `user_id` (prefixo da chave primária), então o índice nunca era usado na leitura e dobrava as linhas escritas a cada heartbeat.

Premissa: todo caminho que grava `competition_history` incrementa `profile_stats.competitions_completed` no mesmo batch (hoje, `historyCreate` em `server/account-api.ts` e a persistência online em `server/competition-persistence.ts`). Um novo caminho de escrita precisa manter isso, ou o checkpoint não enxerga a competição nova.

Meta de redução: ~600 mil leituras/dia (carreira, pacotes de campanha e de conquista) e ~800 escritas/dia de presença. Compare com uma janela limpa de 24h depois do deploy, procurando a consulta de carreira em janela e as de ledger com leituras próximas de zero nas chamadas repetidas.

## Ordenação por carreira em Minhas cartas

`GET /api/account/card-stats/all` lê `player_card_career_stats` da própria conta (chave `(user_id, card_id, difficulty_id)`, só cartas que jogaram) com um `GROUP BY card_id`, sem escrever nada. O custo é proporcional às linhas da conta, no máximo cartas que jogaram × 5 dificuldades, a mesma ordem de grandeza de uma leitura do Álbum. Para não repetir: o cliente só chama quando o jogador escolhe uma ordem de carreira, guarda o resultado por 10 minutos no `AccountContext`, compartilha a chamada em andamento e o descarta ao terminar uma competição. A gravação (`cardCareerStatUpserts`) só conta cartas que a conta já tem (`user_stickers` ou, para carta de evento, `user_event_cards`), conferido no próprio `INSERT ... SELECT ... WHERE EXISTS` (leitura por chave primária, sem consulta extra). A estimativa vem do esquema e do código, não de uma medição em produção. Depois do deploy, procure essa consulta nos Insights e compare as linhas lidas por execução.

## Capacidade e acompanhamento

Com 20 jogadores mantendo uma sessão de jogo ativa por 2 horas por dia, o novo heartbeat representa aproximadamente 2.400 UPSERTs/dia (20 × 120), além das leituras leves de autenticação/progresso. O intervalo anterior representaria aproximadamente 7.200 UPSERTs/dia nesse cenário. O número não inclui navegação, conclusão de competição, loja, ranking, inventário ou recursos sociais; deve ser comparado com a métrica real depois de um dia de uso.

O [D1 Free documenta](https://developers.cloudflare.com/d1/platform/pricing/) limites diários de 5 milhões de linhas lidas e 100 mil escritas; confirme a cota vigente do plano e as métricas da conta antes de extrapolar capacidade. A consulta do Álbum, isoladamente, consumiu cerca de 6,3% da cota diária de leitura observada; se 20 contas repetissem exatamente as 310 leituras do dia, ultrapassaria a cota Free. Essa é uma projeção de estresse, não uma previsão: a métrica não identifica quantas contas geraram as execuções. Em produção, compare janelas de 24h após o deploy e procure o maior `totalRowsRead`/`totalRowsWritten`, a média por execução e a frequência. Não some uma consulta antiga de uma janela móvel à carga atual sem separar o período do deploy.

Não há teste de carga de 20 contas nesta mudança. Os limites de plano não substituem a medição de tráfego e padrões de navegação reais. As métricas de Álbum e conquistas citadas acima são anteriores aos deltas; após deploy, compare uma janela de 24h limpa. A query completa do Álbum deverá corresponder principalmente aos GETs explícitos; uma nova query por IDs deve aparecer nos POSTs. O histórico completo de conquistas deverá ser lido no primeiro backfill ou em uma reconstrução por inconsistência; sincronizações regulares devem ler zero ou só as competições ainda não processadas. Os eventos consultam o intervalo de datas ativo. Migrações de índice só devem ser adicionadas após confirmar um gargalo de plano: os hotspots são predominantemente leituras repetidas ou trabalho por chamada, não falta comprovada de índice.

## Diagnóstico pós-reset — 5 de novembro de 2026

Às aproximadamente 23:15 BRT, `wrangler d1 insights ucl-immortals-prod --time-period=135m --sort-type=sum --sort-by=reads --limit=100 --json` agregou 69 grupos: 7.452 execuções, 554.669 linhas lidas e 1.699 linhas escritas. A janela cobre aproximadamente o período desde o reset diário das 21h BRT. Isso representa 11,1% do limite Free de leitura e 1,7% do limite de escrita. Cloudflare conta linhas lidas como linhas escaneadas, inclusive as que não são retornadas; o plano de execução importa mesmo quando a consulta termina rápido. [D1 Insights](https://developers.cloudflare.com/d1/observability/metrics-analytics/) · [limites D1](https://developers.cloudflare.com/d1/platform/pricing/).

Uma consulta separada da última hora mostrou 12.778 leituras e 190 escritas. Por diferença entre janelas móveis, cerca de 541.891 leituras e 1.509 escritas ocorreram antes dessa última hora (aproximadamente 97,7% das leituras da janela de 135 minutos). Portanto, o pico se concentrou no começo do período e não representa o ritmo observado na última hora. As janelas e o horário de captura são aproximados por serem chamadas separadas.

Maiores grupos por linhas lidas:

| Consulta | Linhas lidas | Execuções | Média por execução | Participação |
|---|---:|---:|---:|---:|
| Busca das cartas alteradas do Álbum (`loadStickers` com IDs) | 295.008 | 21 | 14.048 | 53,2% |
| Coleção completa do Álbum (GET/resumo) | 85.366 | 90 | 948 | 15,4% |
| Destaques de recordes pessoais (`loadRecordHighlights`) | 65.820 | 30 | 2.194 | 11,9% |
| Histórico detalhado dentro da janela de eventos | 31.558 | 142 | 222 | 5,7% |
| Busca de competições ainda sem recompensa do Álbum | 14.594 | 102 | 143 | 2,6% |
| Recompensas de pacotes de conquistas | 9.651 | 75 | 129 | 1,7% |

Os três primeiros grupos somam cerca de 80% das leituras. A consulta do Álbum por IDs teve `queryEfficiency` de 0,0007 e média de 1,31 ms: o problema é a varredura, não uma latência elevada. Um `EXPLAIN QUERY PLAN` remoto da forma anterior e da variante `json_each(...) CROSS JOIN user_stickers` confirmou que a nova forma usa `(user_id=? AND card_id=?)`, sem leituras/escritas pelo próprio EXPLAIN; o teste exige as duas colunas. Após a migration 0051, o plano remoto da consulta de eventos usa o índice novo com `competition_id=? AND category=?`, também sem leituras/escritas pelo EXPLAIN. Os totais reais só poderão ser comparados depois que o Worker novo estiver publicado.

Os Insights agrupam por texto SQL e não expõem valores de parâmetros, usuário ou rota. Assim, os 90 carregamentos completos podem combinar o GET do próprio Álbum e o resumo mostrado em perfil público; as 142 leituras do histórico de eventos também incluem chamadas de mais de um fluxo. Não atribuir essas contagens a um único jogador ou tela sem uma medição de rota separada. O [plano de redução](../superpowers/plans/2026-11-05-otimizacao-consumo-d1.md) registra as etapas, os riscos e os critérios de validação.

## Histórico de competições sem arquivamento (2026-11-20)

O jogo parou de arquivar o relatório completo (`historySnapshot`) das competições além das 20 mais recentes (`competition-history-retention.ts` foi removido). Cada competição guarda o detalhe para sempre, e o histórico das personalizadas (`custom_competition_history`) nasceu assim.

- **Tamanho:** cerca de 14 KB por competição medidos em simulação (time de 18 cartas, 17 partidas), esperado entre 15 e 25 KB. 1.000 competições ocupam 14 a 25 MB, longe dos 5 GB gratuitos. Antes, o arquivamento cortava isso para menos de 1 KB.
- **Leituras e gravações do D1:** cada salvamento deixa de rodar a rotina de retenção (leituras por lotes das linhas além da 20ª, mais releitura e reescrita dos recordes e um `UPDATE`). É menos custo por salvamento, e não há mais custo que cresça com o histórico.
- **CPU das varreduras:** as consultas que extraem campos de `report_json` linha a linha (conquistas, créditos do evento principal, Álbum, passe) ficam mais pesadas porque cada linha agora tem JSON maior. Medição em SQLite com 12 extrações por linha: 200 competições, 1,5 ms arquivadas contra 5 a 8 ms completas, e 1.000 competições, 8 ms contra 26 a 37 ms. Essas varreduras já são raras pela projeção de carreira, então o impacto é pequeno.
- **Transferência:** `GET /api/account/history` devolve `report_json` das 10 linhas da página, então toda página passa a pesar 150 a 250 KB em vez de só as duas primeiras. Se incomodar, a saída é a lista devolver só o resumo e um endpoint de detalhe ler 1 linha ao abrir a competição.
- **Irreversível:** competições já arquivadas continuam como resumo (o detalhe foi apagado). Os pontos que leem o resumo (`snapshotArchived`, ranking de recordes com cartas) seguem válidos para elas.

## Rodada de 2026-11-21: medição de 7 dias e cortes

Medição (`wrangler d1 insights --time-period 7d`): cerca de 5,6 milhões de linhas lidas e 31 mil escritas na semana, com 4 contas ativas. Maiores leituras: leitura de todas as cartas do jogador (`bestAlbumCards` e `albumSummary`, 2,4 milhões somadas), `SELECT DISTINCT difficulty_id, category` dos recordes (584 mil), recompensas de conquista (478 mil), destaques de recordes (274 mil), raridade das conquistas (244 mil) e ranking (cerca de 450 mil). Maiores escritas: salvamento da campanha solo (cerca de 10,5 mil, 34%), presença (4,9 mil), conquistas (3,9 mil), `users.last_seen_at` (1,6 mil) e tempo de jogo (1,3 mil).

Mudanças e custo esperado (estimativas, confirmar com uma janela limpa de 24 h depois do deploy):

- Cache curto em memória do Worker (`server/ttl-cache.ts`, por isolate, chaveado pelo banco): `GET /api/records` e `GET /api/leaderboards/score` por 30 s, bloco pesado do perfil público de outra pessoa por 60 s (recordes, posição no ranking, conquistas, resumo do álbum, amigos), melhores cartas do mural e chaves de recordes por 2 min, raridade das conquistas por 30 min (era 5). Cada leitura cara passa a acontecer no máximo uma vez por janela por isolate. O perfil da própria pessoa não usa cache. Atraso máximo de exibição: o TTL de cada item.
- Salvamento solo na nuvem: o save local continua a cada ação, mas o envio ao D1 acontece no máximo a cada 20 s, e o último estado pendente sobe ao esconder a aba. O que ficar só local sobe na próxima abertura (`reconcileSoloCampaign`). Cada envio escreve cerca de 4 linhas, então rajadas de ações deixam de multiplicar isso.
- Presença: heartbeat de 60 s e TTL de 150 s (metade das gravações). `users.last_seen_at` passa a gravar a cada 5 min (era 1 min). Tempo de jogo: heartbeat de 120 s (metade das gravações).
- Não mudou: consultas pontuais de listas de cosméticos (cerca de 10 linhas cada) e as leituras de amizade, que já são pequenas.

## Rodada de 2026-12-04: presença fora do D1

- Presença volátil movida para memória do Durable Object singleton `RoomDirectory` (`server/presence.ts`), zerando leituras e escritas na tabela `account_presence` em produção (fallback para D1 só sem binding de DO).
- Heartbeat de 60 s (TTL 150 s) e gravação de `users.last_seen_at` a cada 5 min foram mantidos para preservar a mesma responsividade nos amigos.
- Cron de 15 min passou a limpar linhas expiradas de `auth_rate_limits` (> 24 h).
