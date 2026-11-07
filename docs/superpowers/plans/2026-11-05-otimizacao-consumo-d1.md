# Plano — reduzir o consumo de linhas do Cloudflare D1

**Data:** 2026-11-05 · **Status:** código validado; migration 0051 aplicada em produção em 2026-11-06; publicação do Worker por Workers Builds via push para `master`.

## Objetivo

Reduzir as leituras de produção sem enfraquecer a autoridade do servidor, a idempotência das recompensas, a atualização do progresso ou a persistência das competições. A primeira correção deve atacar a consulta que gerou o pico; as demais mudanças entram somente quando a medição justificar seu risco.

## Evidência de produção

Após o reset diário das 21h BRT de 5 de novembro, Insights mediu aproximadamente 554.669 linhas lidas e 1.699 escritas em 135 minutos (69 grupos, 7.452 execuções). Isso é 11,1% da cota diária de leitura de 5 milhões e 1,7% da cota de 100 mil escritas do plano Free; as cotas reiniciam à meia-noite UTC, equivalente a 21h BRT. A janela móvel da última hora registrou 12.778 leituras e 190 escritas, então aproximadamente 97,7% das leituras do intervalo aconteceram antes dela. Cloudflare define linhas lidas como linhas escaneadas, não apenas retornadas; consulta rápida ainda pode gastar quota se seu plano varrer linhas demais. [D1 Insights](https://developers.cloudflare.com/d1/observability/metrics-analytics/) · [preços e limites](https://developers.cloudflare.com/d1/platform/pricing/).

O Worker mais recente visível na lista de deployments era de 21:41 UTC de 5 de novembro, antes do reset. O pico ocorreu depois desse deployment. A consulta problemática está ativa no código implantado e também no workspace.

| Grupo em Insights | Linhas lidas | Execuções | Média | Leitura do sinal |
|---|---:|---:|---:|---|
| Álbum: lookup de cartas alteradas | 295.008 | 21 | 14.048 | 53,2% do total; `queryEfficiency` 0,0007; causa raiz confirmada no plano remoto |
| Álbum: coleção completa | 85.366 | 90 | 948 | 15,4%; leitura necessária em alguns fluxos, frequência precisa ser atribuída por rota |
| Destaques de recordes pessoais | 65.820 | 30 | 2.194 | 11,9%; inclui cálculo de posições globais por índices |
| Histórico dentro das janelas de eventos | 31.558 | 142 | 222 | 5,7%; o cabeçalho busca eventos a cada 30 s |
| Competições pendentes de recompensa do Álbum | 14.594 | 102 | 143 | 2,6%; verifica todo o histórico desde a criação do Álbum |
| Recompensas de pacotes de conquistas | 9.651 | 75 | 129 | 1,7%; reconciliação executada em respostas do Álbum |

Os três primeiros grupos representam aproximadamente 80% das leituras. O maior grupo surgiu 21 vezes na janela de duas horas, mas não apareceu entre as consultas da última hora: o uso foi um pico de operações do Álbum, e não uma consulta periódica contínua. Insights não identifica usuário nem endpoint; não é possível afirmar que todos os grupos vieram da conta de teste ou de uma tela só.

## Causa raiz prioritária: Álbum

`server/album.ts::loadStickers()` recebe IDs deduplicados depois de abrir pacote, sortear no banner ou aplicar/vender cartas. A consulta atual começa com `json_each(?) requested JOIN user_stickers s`. O plano remoto escolhe `user_stickers` primeiro e usa o índice composto somente por `user_id=?`; em seguida percorre a lista `requested` dentro desse loop, combinando as linhas da coleção com os IDs pedidos. O array é limitado pelos fluxos atuais (até 250 cartas na abertura de pacotes, até 10 sorteios no banner, até 100 cartas em lote), portanto o custo não deve crescer para 14 mil leituras por resposta.

O `PRIMARY KEY (user_id, card_id)` já existe. Não é falta de índice e não precisa de migration. No plano atual, `user_stickers` fica como lado externo e o virtual table `requested` é percorrido dentro desse loop; o custo combina as linhas da coleção com a quantidade de IDs solicitados. A variante `json_each(...) requested CROSS JOIN user_stickers s ON ...` força o lado solicitado primeiro; o `EXPLAIN QUERY PLAN` remoto passa a buscar `user_stickers` com `user_id=? AND card_id=?`. A consulta irmã `loadOwnedStickerIdsForPages()` já usa o padrão `CROSS JOIN`.

## Etapas propostas

### P0 — corrigir a ordem do lookup do Álbum — implementado

1. `server/album.ts::loadStickers()` agora força cada ID solicitado a consultar a chave composta `(user_id, card_id)`, mantendo o filtro do catálogo, o `LEFT JOIN` de progresso e o formato da resposta.
2. `server/album.test.ts` agora exige as duas colunas no plano local, além de preservar verificações de cartas novas, repetidas, ausentes, listas deduplicadas e `stickerChanges`.
3. O plano remoto foi conferido com `EXPLAIN QUERY PLAN`: a variante usa `(user_id=? AND card_id=?)` e o próprio EXPLAIN registrou zero `rows_read`/`rows_written`. Não é necessário criar índice nem migration.
4. Após deploy, compare o novo grupo de Insights por `rowsRead / numberOfTimesRun` e o total. A causa da varredura foi removida; a redução exata depende da quantidade de IDs solicitados por operação e deve ser medida.

**Risco e proteção:** join order diferente não deve mudar os resultados, mas a regressão mais provável é omitir/duplicar uma carta na resposta após sorteio em lote. Cobrir isso no teste; não mexer na concessão dos prêmios nem na transação de compra.

### P1 — diminuir leituras dos recordes ligados aos eventos — implementado

`loadCareerInWindow()` agora limita o `LEFT JOIN` aos recordes de gols e assistências, únicos campos de recorde usados pelos objetivos atuais em `shared/game/events.ts`. Foi criada a migration append-only `0051_competition_records_event_categories.sql` com índice `(competition_id, category, value)`, para o filtro consultar diretamente apenas essas categorias. Cada competição grava no máximo quatro categorias; a consulta de eventos precisa de duas. O índice adiciona uma entrada por recorde gravado, em troca de evitar ler as categorias que o evento não usa. `loadCareer()` sem janela continua carregando todos os tipos e preserva os dados usados por conquistas. O teste compara a avaliação dos objetivos antes/depois e exige o índice no plano local.

O intervalo de consulta/cache de 30 segundos foi mantido; ampliar o TTL poderia atrasar progresso visível. Depois da aplicação da migration, o plano remoto confirmou a busca por `(competition_id, category)` e `EXPLAIN` registrou zero `rows_read`/`rows_written`. O consumo real da consulta ainda precisa ser comparado após a publicação do Worker.

### P1 — conter leituras completas redundantes do Álbum

Há 90 execuções da consulta completa, com média de 948 linhas por execução. Alguns chamadores precisam do conjunto inteiro (carga inicial/refresh do Álbum, resumo de álbum de perfil e snapshot usado na preparação de competição); não substituir esses fluxos por cache do Worker ou por estado de cliente não validado.

Primeiro separar as chamadas por uso no cliente e no servidor. Remover somente GETs repetidos quando o mesmo snapshot recente e da mesma conta já está disponível; a aba do Álbum pode reaproveitar a carga do `AlbumContext`. O snapshot usado para iniciar partida deve continuar consistente com as regras e ser renovado quando vencer o TTL ou quando uma alteração do Álbum o invalidar. Insights não separa `/api/account/album` de `albumSummary()`, então confirmar a distribuição com um trace temporário sem identificadores pessoais antes de alterar cache/frequência.

### P2 — reduzir leituras de carreira dos eventos sem perder reconciliação — implementado em 2026-11-06 (checkpoints, ver `docs/architecture/d1-usage.md`)

Uma projeção incremental por evento pode evitar reler o histórico a cada polling, mantendo a atualização visível atual, mas exige versão do algoritmo, watermark correto sob saves concorrentes/fora de ordem, backfill, reparo de lacunas e commit atômico do progresso com as recompensas. A leitura atual é restrita à janela de eventos e continua sendo a fonte de verdade. Não implementar sem cobertura desses casos e medir o custo depois da otimização P0/P1.

### P2 — avaliar o ledger de recompensas do Álbum — implementado em 2026-11-06 com checkpoint por contador (ver `docs/architecture/d1-usage.md`)

`syncCampaignGrants()` consulta até 143 competições por chamada para descobrir recompensas ainda não lançadas; a checagem executou 102 vezes. O caminho de salvar competição também tenta conceder os prêmios. Evitar a verificação por leitura do Álbum poderia reduzir até 14,6 mil leituras nessa janela, mas a reconciliação atual protege contra falha na concessão durante o save. Só adotar cursor/checkpoint após definir recuperação de falhas, histórico inserido fora de ordem, retries e contas antigas; o ledger atual continua sendo a autoridade e `INSERT OR IGNORE` deve manter idempotência.

### P3 — recordes pessoais e demais consultas

`loadRecordHighlights()` restringe primeiro aos recordes do usuário e calcula as posições globais via índices; foram 30 execuções, 65.820 leituras e 5,55 ms médios. Após P0/P1, medir de novo e conferir o plano remoto. Se seguir relevante, preferir cache curto no cliente por perfil ou carregar os destaques quando a seção de recordes for aberta. Invalidar recordes próprios após concluir competição; não cachear a resposta completa do perfil, que inclui dados dependentes do visitante, e não materializar ranking em D1 sem evidência de que a leitura ainda domina.

Autenticação (7.724 leituras/1.472 execuções), amizades (8.906/182), placar da temporada (9.578/28) e escritas estão em faixa menor no período. As 1.699 linhas escritas são 1,7% da cota. Presença respondeu por 518 linhas métricas em 259 execuções; cartas, por 336 linhas em 12 operações de pacote/banner. As métricas de escrita podem incluir manutenção de índices, então não equivalem necessariamente a linhas lógicas alteradas. Esses são fluxos funcionais. Manter autenticação autoritativa, autosave de competição e heartbeats até que leituras pós-P0 mostrem necessidade; não trocar segurança ou durabilidade por cache/intervalo maior sem medir. [Como D1 conta escritas](https://developers.cloudflare.com/d1/observability/find-expensive-queries/).

## Validação de capacidade e rollout

1. Capturar baseline de Insights no mesmo intervalo e guardar `rowsRead`, `rowsWritten`, execuções e média por consulta. Consultas modificadas ganham um grupo SQL novo; comparar o grupo novo, não somar uma forma antiga que ainda possa estar dentro da janela móvel.
2. Rodar testes focados do Álbum e eventos e `pnpm check`. Antes de aplicar a migration, confirmar sucesso, latência e índice pelo plano remoto. Projeções/cursors exigem comparação com o cálculo integral e testes de falha/retry/out-of-order antes de produção.
3. Fazer um teste de carga com 20 contas sintéticas em D1 isolado da produção, reproduzindo login, 2h de jogo por conta, leituras periódicas do cabeçalho, início/conclusão de competição, Álbum, perfil, inventário e recompensa. Medir totais e queries dominantes no banco de teste. Meta operacional inicial: ≤2,5 milhões de leituras e ≤50 mil escritas por dia no cenário previsto, mantendo pelo menos metade da cota Free como margem; ajustar a duração e os fluxos para representar o uso real.
4. Após deploy/migration autorizados, conferir Insights em 1h e 24h. Se a leitura cai por execução mas a frequência sobe, olhar também o total. Não executar teste sintético na produção nem inferir capacidade de 20 contas multiplicando a janela atual, pois Insights não informa o número de usuários.

## Fora do escopo desta etapa

- Não criar índices sem gargalo confirmado pelo plano, nem cachear saldo, autenticação, recompensas ou estado de competição no Worker. A migration desta rodada só adiciona o índice específico do join de eventos medido.
- Não remover ou atrasar autosave, progressão, sincronização de campanha ou dados de perfil para reduzir métrica de escrita/leitura.
- A migration foi aplicada; o push para `master` aciona Workers Builds, conforme o fluxo do repositório. Não usar deploy manual em paralelo.
