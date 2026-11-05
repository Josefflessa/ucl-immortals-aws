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

Uma segunda consulta de Insights da última hora antes desta alteração mostrou 17 leituras de carreira (4.845 linhas lidas) e 60 updates em `sessions.last_seen_at`. Isso confirma que esses caminhos ainda estavam ativos na versão de produção durante a medição; o código otimizado descrito abaixo ainda precisa ser implantado para medir o efeito real.

## Mudanças de eficiência

- Amigos: `AccountContext` compartilha a lista por conta por 30 segundos e ainda deduplica chamadas em andamento. Mudanças de amizade invalidam o cache; foco e retorno à aba aproveitam a lista recente, enquanto push de mensagem força atualização. Timers de lista, presença e convites passam a 30 segundos e não fazem chamadas enquanto a página está oculta.
- Presença: TTL de 75 segundos com heartbeat visível a cada 30 segundos, deixando margem para atraso de rede e suspensão de abas.
- Tempo de jogo: heartbeat a cada 60 segundos; o servidor recompensa no máximo esse intervalo, ignora gaps acima de 90 segundos e devolve o total pela própria instrução `INSERT ... ON CONFLICT ... RETURNING`, removendo uma ida separada de `SELECT`.
- Sessões: removido o update periódico de `sessions.last_seen_at`, que era metadado sem leitura associada.
- Álbum: GET inicial/explicito continua carregando o conjunto completo de figurinhas. Ações POST agora retornam apenas as cartas alteradas (ou uma lista vazia quando não alteram cartas); o cliente mescla esses deltas no estado já carregado. Isso elimina a leitura integral da coleção após abrir pacote, sortear banner, vender/aplicar cartas e comprar itens sem cartas. Se uma ação ocorrer antes do primeiro GET, o cliente tenta carregar o estado completo antes de aplicar o delta. A consulta por IDs usa a chave primária `(user_id, card_id)` e foi verificada pelo plano local.
- Conquistas: ao cruzar uma hora de jogo, o endpoint atualiza somente `hours_on_the_pitch`; não carrega nem reavalia `competition_history`. Ao salvar uma competição, a projeção versionada acumula só as linhas novas, preservando o histórico como fonte de verdade.
- Carreira: `user_achievement_career_projection` armazena um acumulador versionado e compacto de métricas, conjuntos, contagens de técnico/escudo e sufixos de sequência. Em cada sincronização, o servidor compara a contagem já processada com `profile_stats.competitions_completed`, lê apenas as linhas após `(completed_at, id)` e aplica compare-and-set. Projeção ausente, inválida, fora de ordem ou com contagem incompatível é reconstruída do histórico. O acumulador foi comparado com o avaliador completo; não guarda cópia integral das competições.
- Eventos: a avaliação só depende de competições dentro das janelas dos eventos iniciados. `syncEventRewards` e a seleção de recompensa consultam apenas o intervalo de datas relevante, em vez de toda a carreira.

## Capacidade e acompanhamento

Com 20 jogadores mantendo uma sessão de jogo ativa por 2 horas por dia, o novo heartbeat representa aproximadamente 2.400 UPSERTs/dia (20 × 120), além das leituras leves de autenticação/progresso. O intervalo anterior representaria aproximadamente 7.200 UPSERTs/dia nesse cenário. O número não inclui navegação, conclusão de competição, loja, ranking, inventário ou recursos sociais; deve ser comparado com a métrica real depois de um dia de uso.

O [D1 Free documenta](https://developers.cloudflare.com/d1/platform/pricing/) limites diários de 5 milhões de linhas lidas e 100 mil escritas; confirme a cota vigente do plano e as métricas da conta antes de extrapolar capacidade. A consulta do Álbum, isoladamente, consumiu cerca de 6,3% da cota diária de leitura observada; se 20 contas repetissem exatamente as 310 leituras do dia, ultrapassaria a cota Free. Essa é uma projeção de estresse, não uma previsão: a métrica não identifica quantas contas geraram as execuções. Em produção, compare janelas de 24h após o deploy e procure o maior `totalRowsRead`/`totalRowsWritten`, a média por execução e a frequência. Não some uma consulta antiga de uma janela móvel à carga atual sem separar o período do deploy.

Não há teste de carga de 20 contas nesta mudança. Os limites de plano não substituem a medição de tráfego e padrões de navegação reais. As métricas de Álbum e conquistas citadas acima são anteriores aos deltas; após deploy, compare uma janela de 24h limpa. A query completa do Álbum deverá corresponder principalmente aos GETs explícitos; uma nova query por IDs deve aparecer nos POSTs. O histórico completo de conquistas deverá ser lido no primeiro backfill ou em uma reconstrução por inconsistência; sincronizações regulares devem ler zero ou só as competições ainda não processadas. Os eventos consultam o intervalo de datas ativo. Migrações de índice só devem ser adicionadas após confirmar um gargalo de plano: os hotspots são predominantemente leituras repetidas ou trabalho por chamada, não falta comprovada de índice.
