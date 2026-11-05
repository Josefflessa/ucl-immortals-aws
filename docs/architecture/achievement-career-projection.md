# Projeção incremental de conquistas

## Objetivo

Evitar reler todo `competition_history` a cada competição concluída, preservando exatamente os níveis, progresso e detalhes calculados pelo avaliador atual.

## Fonte de verdade e recuperação

- `competition_history` e `competition_records` continuam sendo a fonte de verdade; a projeção por usuário é descartável.
- A projeção guarda o acumulador de métricas, a versão do algoritmo, a quantidade processada e o cursor ordenado por `(completed_at, id)`.
- Sem projeção válida, o servidor reconstrói o acumulador do histórico existente.
- Com novas linhas depois do cursor, o servidor lê apenas essas linhas e as acumula. Se contagem, cursor ou ordem não baterem, reconstrói pelo histórico completo.
- Atualizações concorrentes usam compare-and-set na contagem processada; quem perder relê a projeção e tenta novamente. Uma falha após salvar a competição deixa o histórico intacto e a projeção será reconciliada na próxima sincronização.

## Invariantes

- Solo e online continuam chamando a mesma sincronização pós-salvamento; IDs duplicados não entram duas vezes.
- O resumo incremental deve produzir os mesmos `CareerMetrics`, detalhes e `AchievementProgress` que `summarizeCareer`/`evaluateAchievements` para a mesma sequência ordenada.
- Mudanças na forma de acumular métricas incrementam a versão do algoritmo e forçam rebuild preguiçoso.
- Horas de jogo permanecem independentes do histórico de competições.

## Verificação

Testar acumulador diferencial contra o avaliador completo, backfill, avanço por cursor, save duplicado, competição fora de ordem, rebase, falha/reconciliação e concorrência. Acompanhar D1 Insights numa janela posterior ao deploy; não atribuir redução de produção antes dessa medição.
