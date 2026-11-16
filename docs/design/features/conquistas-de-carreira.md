# Conquistas de carreira

**Status:** implementado · **Catálogo:** `shared/game/achievements.ts`

## Regras

- Foram adicionadas 20 conquistas ao catálogo existente. Cada uma tem cinco marcos: Bronze, Prata, Ouro, Lendário e Imortal.
- Conquistas que dependem de partidas ou campanhas contam somente partidas do formato padrão `league_knockout` (fase de liga com 8 rodadas e mata-mata). A maior sequência possível nesse formato é 17 partidas: 8 da liga e até 9 no caminho com playoff até a final.
- Conquistas de título exigem campanha concluída; campanhas parciais não contam para Fair Play, Campeão sem Reforços, Campeão do Playoff ou Campeão Econômico. Pódio da Liga e Campanha Intransponível também exigem campanha completa.
- Campeão sem Reforços conta apenas escolhas feitas no Centro de Recrutamento. O contador é iniciado em zero ao começar uma campanha e persistido no estado solo e na sala online.
- Campanhas que já estavam em andamento antes do contador existir não podem comprovar esse requisito; elas não recebem o título sem reforços retroativamente.
- Horas em Campo soma tempo de jogo com conta autenticada enquanto uma fase de competição está aberta e a aba está visível. O servidor calcula os segundos por heartbeats limitados; não aceita duração enviada pelo cliente. O total fica em `user_playtime` (migração `0046_user_playtime.sql`).
- Relatórios históricos não guardam os eventos detalhados necessários para a maioria das novas conquistas. Não há concessão retroativa dessas métricas; o tempo de jogo começa a contar após a implantação.

## Novas conquistas e marcos

| Conquista | Bronze | Prata | Ouro | Lendário | Imortal |
|---|---:|---:|---:|---:|---:|
| Horas em Campo | 10 h | 50 h | 200 h | 500 h | 1.000 h |
| Sequência de Vitórias | 3 | 6 | 10 | 14 | 17 partidas |
| Invicto em Série | 5 | 8 | 12 | 15 | 17 partidas |
| Virada no Apito | 3 | 10 | 25 | 75 | 150 partidas |
| Trio de Artilheiros | 5 | 20 | 75 | 200 | 500 partidas |
| Garçom da Partida | 1 | 5 | 15 | 40 | 100 partidas |
| Gol no Apagar das Luzes | 1 | 5 | 20 | 60 | 150 partidas |
| Artilharia Pesada | 3 | 15 | 50 | 150 | 400 partidas |
| Bola Parada Mortal | 5 | 25 | 100 | 300 | 750 gols |
| Golaço de Longe | 10 | 50 | 200 | 500 | 1.000 gols |
| Cabeçada Fatal | 10 | 50 | 200 | 500 | 1.000 gols |
| Contra-Ataque Letal | 10 | 50 | 200 | 500 | 1.000 gols |
| Frieza na Marca da Cal | 3 | 15 | 60 | 150 | 350 pênaltis |
| Fair Play | 1 | 5 | 15 | 40 | 100 títulos |
| Campeão sem Reforços | 1 | 3 | 10 | 25 | 50 títulos |
| Pódio da Liga | 3 | 10 | 30 | 75 | 150 campanhas |
| Campanha Intransponível | 1 | 2 | 5 | 10 | 20 campanhas |
| Campeão do Playoff | 1 | 5 | 15 | 40 | 100 títulos |
| Campeão Econômico | 1 | 5 | 15 | 40 | 100 títulos |
| Virada de Três Gols | 1 | 2 | 5 | 15 | 30 partidas |

## Fontes de implementação

- Resumo dos fatos de cada campanha: `shared/game/careerSummary.ts`, usado no relatório solo e na persistência online.
- Contagem por conta e gravação: `server/achievements.ts`, `server/playtime.ts` e `server/account-api.ts`.
- Interface do catálogo: `client/src/components/account/Achievements.tsx`.

## Avaliação eficiente da carreira

- `competition_history` e `competition_records` continuam sendo as fontes de verdade. `user_achievement_career_projection` (migração `0049`) guarda apenas um acumulador compacto e descartável por jogador. `profile_stats.achievements_processed_count` (migração `0050`) confirma até qual número de competições o resultado de conquistas foi salvo atomicamente; isso permite repetir a sincronização se a projeção avançar e o lote de conquistas falhar.
- A projeção retém métricas por piso de dificuldade, conjuntos distintos, uso de técnico/escudo e streaks; cada sync acrescenta somente linhas posteriores ao cursor `(completed_at, id)`.
- Compare-and-set evita perder atualizações simultâneas. Se a projeção estiver ausente, inválida, fora de ordem ou incompatível com a contagem de competições, ela é reconstruída do histórico.
- `CAREER_ACCUMULATOR_VERSION` deve ser incrementada quando mudar a lógica de acumulação; contas com versão anterior são reconstruídas preguiçosamente.
- O teste diferencial em `shared/game/achievements.test.ts` compara métricas e todas as conquistas do acumulador com o avaliador completo. `server/achievements.test.ts` cobre backfill, cursor, reconstrução, idempotência, concorrência e falha entre salvar projeção e salvar conquistas.

## Resgate dos pacotes (2026-11-14)

Pedido do usuário: os pacotes de conquistas não aparecem mais no modal de recompensas depois da partida. Eles são resgatados na tela de Conquistas, com a origem de cada prêmio explicada.

- **Regra:** cada nível alcançado de uma conquista dá um pacote do mesmo nível (Bronze a Imortal). Alcançar o nível não entrega nada sozinho, o pacote fica pendente até o resgate. O modal pós-partida mostra só o que veio da própria competição.
- **Servidor autoritativo:** `claimAchievementRewards` (`server/achievements.ts`) recebe um nível (`{ id, level }`) ou `{ all: true }` em `POST /api/account/achievements/claim`. Só vale para níveis já alcançados. A linha em `user_achievement_pack_rewards` é gravada com `INSERT OR IGNORE` e um token por requisição, e o item só entra no inventário enquanto o token da linha for o da requisição. Toque duplo, repetição e requisições simultâneas entregam uma vez só.
- **Contas antigas (migração `0054`):** a tabela ganhou a coluna `token`. Linhas antigas (sem token) já foram entregues, então contam como resgatadas. Níveis alcançados sem linha, que antes eram entregues na próxima sincronização, viram pendentes e resgatáveis.
- **Tela:** a página Conquistas tem as abas Conquistas e Prêmios (com contador). Cada cartão de prêmio mostra categoria, nome, nível, meta cumprida, data de conclusão (só do nível mais alto, único que tem data guardada), a arte do pacote e o botão Resgatar. O topo da aba tem o contador e Resgatar tudo. Depois do resgate, um aviso oferece Abrir agora, que usa a mesma revelação (`AlbumPackOpening`) do resto do jogo. A lista tem dois filtros (situação, com Para resgatar e Resgatados, e nível do pacote, que só lista níveis que existem na situação) e páginas de 8 prêmios (`GalleryPagination`). Se a seleção esvazia, por exemplo ao resgatar o último prêmio, a tela cai para a situação ou nível que ainda tem itens. Depois de resgatar, a tela relê o cache da conta (`onClaimed`), então o cartão sai de Para resgatar e passa para Resgatados. A lógica de filtro e página fica em `client/src/components/account/achievementRewardList.ts`, com teste. Os cartões de conquista mostram "N prêmios para resgatar".
