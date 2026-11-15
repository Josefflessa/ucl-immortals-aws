# D1: custo de linhas lidas e escritas

Auditoria de 2026-11-15, complementar a [docs/architecture/d1-usage.md](architecture/d1-usage.md), que registra as rodadas anteriores (checkpoints, projeção de conquistas, deltas do Álbum, presença).

## Como medir de novo

Só leitura, sem executar SQL no banco de produção:

```bash
pnpm exec wrangler d1 insights ucl-immortals-prod --time-period=1d --sort-type=sum --sort-by=reads --limit=25 --json
pnpm exec wrangler d1 insights ucl-immortals-prod --time-period=1d --sort-type=sum --sort-by=writes --limit=25 --json
```

Campos úteis: `totalRowsRead`, `totalRowsWritten`, `numberOfTimesRun`, `queryEfficiency`. O Insights agrupa por texto SQL e não diz rota nem usuário. O `wrangler d1 execute --local` não devolve `rows_read`, então localmente use `EXPLAIN QUERY PLAN` para achar SCAN e conte por índice e tabela.

## Linha de base (janela móvel de 24h, medida em 2026-11-15)

Soma das 25 maiores consultas de cada lista: **383 mil linhas lidas** em 7.752 execuções (cerca de 8% da cota Free de 5 milhões por dia) e **3 mil linhas escritas** (cerca de 3% da cota de 100 mil). Não há risco de cota hoje. As escritas pesam mais no preço (cada milhão escrito custa 1.000 vezes o de um milhão lido), então um índice novo só compensa se economizar muito mais de mil leituras por escrita extra.

### Leituras, por custo total

| # | Consulta | Linhas lidas | Execuções | Por execução | Observação |
|---|---|---:|---:|---:|---|
| 1 | Coleção completa do Álbum com progresso de evento (`loadStickers`, GET do Álbum, resumo de perfil) | 108.440 | 143 | 758 | Eficiência 0,99: já lê só o necessário. A única redução é chamar menos |
| 2 | Totais da temporada do ranking (`scoreTotalsSql`, placar e posição) | 81.000 | 186 | 435 | Varre `competition_history` da temporada. Placar e posição repetem a mesma varredura |
| 3 | Cartas possuídas entre as de uma página (`loadOwnedStickerIdsForPages`) | 32.456 | 26 | 1.248 | Abertura de pacote e sorteio |
| 4 | Destaques de recordes pessoais (`loadRecordHighlights`) | 54.000 | 39 | 1.390 | O cliente guarda 30 s |
| 5 | Conquistas do jogador | 21.564 | 298 | 72 | Necessário |
| 6 | **Raridade das conquistas (contagem global)** | 20.448 | 36 | 568 | **Corrigido neste trabalho** |
| 7 | Autenticação (`ACCOUNT_SELECT`) | 17.144 | 3.067 | 5,6 | Já mínimo |
| 8 | `DISTINCT difficulty_id, category` de recordes | 8.964 | 12 | 747 | Pouco frequente, ver pendências |

### Escritas, por custo total

| Consulta | Linhas escritas | Execuções | Observação |
|---|---:|---:|---|
| Upsert de `user_achievements` | 608 | 304 | Só roda quando nível, progresso ou detalhe mudam (já filtrado) |
| Presença (`account_presence`) | 366 | 366 | Heartbeat de 30 s, um índice só |
| Inserção em `user_stickers` | cerca de 700 | 38 | Duas linhas por carta (tabela e chave primária) |
| `competition_records` | 216 | 24 | Nove linhas por recorde (sete índices) |
| `users.last_seen_at` | 160 | 427 | Já condicionado a `last_seen_at <= ?` |
| Tempo de jogo | 114 | 114 | Já é um único UPSERT com `RETURNING` |

Nenhuma gravação sem mudança foi encontrada: os UPSERTs de conquistas, checkpoints e presença já têm condição, e o Álbum só grava quando a linha falta.

## Correção aplicada

**Raridade das conquistas** (`achievementRarity` em [server/achievements.ts](../server/achievements.ts)). A consulta agrega as conquistas de todas as contas e rodava a cada abertura de perfil público ou de Conquistas. O resultado é só uma porcentagem de exibição, então cada isolate do Worker agora reaproveita o resultado por 5 minutos, por instância do banco, e descarta o cache quando a leitura falha. Estimativa: tirar cerca de 20 mil leituras por dia (5% do total medido), e o ganho cresce com o número de contas porque o custo da consulta é proporcional a elas. Nenhuma regra de saldo, progressão ou recompensa depende desse valor. Teste novo em [server/achievements.test.ts](../server/achievements.test.ts) (`achievement rarity cache`).

Números depois: não há medição de produção ainda, porque nada foi implantado. Compare uma janela limpa de 24h depois do deploy: a consulta `SELECT ua.achievement_id, ua.level, COUNT(*) AS holders` deve cair de cerca de 36 execuções por dia para uma por isolate a cada 5 minutos.

## O que foi descartado e por quê

- **Índice coberto para os totais da temporada** (`completed_at, difficulty_id, user_id, competition_points, champion`): reduziria a leitura pela metade (cerca de 40 mil por dia), mas soma uma escrita por competição salva. Como a escrita custa 1.000 vezes mais, o ganho em dinheiro é nulo e a cota não está sob pressão.
- **Cache do placar e da posição do ranking**: mostraria pontos velhos logo depois de a pessoa terminar uma competição (o relatório lê a posição). Seria mudança de comportamento visível.
- **Índice coberto em `user_stickers`**: metade das leituras do item 1, mas uma escrita a mais em cada alteração de cópias.
- **Remover índices de `competition_history` e `competition_records`**: cada competição salva escreve 7 linhas no histórico e 9 por recorde, mas são cerca de 25 competições por dia. Economizar duas ou três linhas por competição dá poucas dezenas de escritas por dia, e remover um índice sem uma varredura de planos em dados reais pode criar SCAN. Não vale o risco agora.

## Pendências e decisões do usuário

1. **Polling da sala de troca (1,5 s por participante, `TradeRoom.tsx`)**: cada ciclo executa ao menos 5 consultas (amizade, dois UPDATEs de expiração, troca, itens). Não aparece no top 25 porque trocas são raras, mas é o maior amplificador por jogador ativo: dois jogadores fazem cerca de 80 ciclos por minuto. Uma opção segura seria subir para 3 s ou fazer o GET de troca responder `304` por `revision`, o que muda o contrato da rota. Precisa da sua decisão por afetar a sensação de troca ao vivo.
2. **Chat de amigos (5 s, `FriendChatDialog.tsx`)**: só com a conversa aberta. Pode subir para 10 s se quiser economizar, ao custo de atraso na mensagem.
3. **`DISTINCT difficulty_id, category` de recordes**: 747 leituras por execução para contas com muitos recordes, 12 execuções por dia. Se crescer, mantenha a lista numa projeção em vez de um índice novo.
4. **Cache do placar do ranking** só faz sentido se o relatório aceitar posição com até 30 s de atraso.
