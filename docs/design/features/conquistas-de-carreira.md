# Conquistas de carreira

**Status:** implementado · **Catálogo:** `shared/game/achievements.ts`

## Regras

- Foram adicionadas 20 conquistas ao catálogo existente. Cada uma tem cinco marcos: Bronze, Prata, Ouro, Lendário e Imortal.
- As sequências, viradas, gols por tipo e outros feitos que dependem dos eventos da partida contam no formato padrão `league_knockout` (8 rodadas e mata-mata). Outros totais de carreira usam os fatos compactos guardados em cada campanha, inclusive partidas de outros formatos. Até 8 equipes avançam direto às oitavas; uma equipe com 8 vitórias na liga não disputa o playoff, então 17 vitórias seguidas eram impossíveis.
- Metas que dizem **conclua** contam apenas campanhas completas. Isso vale para Veterano, Explorador, Sem Medo, Desafio Imortal, Multiplayer, dias ativos e fidelidade a escudo/técnico. Títulos e campanhas especiais também ignoram registros parciais.
- Campeão sem Reforços conta apenas escolhas feitas no Centro de Recrutamento. O contador é iniciado em zero ao começar uma campanha e persistido no estado solo e na sala online.
- Campanhas que já estavam em andamento antes do contador existir não podem comprovar esse requisito; elas não recebem o título sem reforços retroativamente.
- Horas em Campo soma tempo de jogo com conta autenticada enquanto uma fase de competição está aberta e a aba está visível. O servidor calcula os segundos por heartbeats limitados; não aceita duração enviada pelo cliente. O total fica em `user_playtime` (migração `0046_user_playtime.sql`).
- Relatórios históricos não guardam os eventos detalhados necessários para a maioria das novas conquistas. Não há concessão retroativa dessas métricas; o tempo de jogo começa a contar após a implantação.

## Revisão do catálogo (2026-11-17)

- O catálogo tem 80 conquistas em seis categorias: **Títulos**, **Campanha**, **Partidas**, **Carreira**, **Dificuldade** e **Online**. A tela de Conquistas e o seletor do mural usam essas mesmas categorias.
- Cada conquista declara os cinco marcos na ordem Bronze, Prata, Ouro, Lendário e Imortal em `shared/game/achievements.ts`. O quinto marco não é mais calculado por uma fórmula, que gerava metas como 107, 1.067 e 12.500.
- Os níveis de desempenho em Títulos, Campanha e Partidas, além de semifinais, gols, assistências, vitórias, missões, apostas e jogos sem sofrer gol na carreira, contam apenas campanhas da dificuldade daquele nível ou acima. Bronze aceita qualquer dificuldade; Imortal exige Imortal. Metas de volume, como partidas disputadas, dias ativos e fidelidade, continuam medindo a carreira inteira.
- Na segunda rodada de balanceamento (2026-11-17), aumentamos de novo os marcos cumulativos e exigimos várias conquistas em série para liberar a maioria das medalhas iniciais. Os níveis Lendário e Imortal pedem progressão de longo prazo.
- Os marcos de carreira agora terminam em 300 competições, 3.000 partidas, 2.000 vitórias, 10.000 gols, 10.000 pontos de ranking, 1.000 assistências, missões ou apostas e 300 campanhas com o mesmo escudo ou técnico. Sem Medo termina em 350 competições Lendário/Imortal; Desafio Imortal, em 100 campanhas Imortal.
- Horas em Campo usa 10, 30, 60, 100 e 150 horas. Frequentador termina em 120 dias ativos. Sequência de Vitórias usa 4, 6, 8, 10 e 15 jogos; nenhuma medalha pede 17 vitórias seguidas. Invicto em Série termina em 16 jogos sem derrota.
- Explorador exige concluir uma competição em cada dificuldade contada; abandonar uma campanha não libera uma nova dificuldade. O mesmo critério de campanha completa é usado nos totais que prometem conclusão.
- Na revisão de versão, o progresso é recalculado pelo histórico atual, mas níveis já conquistados continuam permanentes. Metas novas podem liberar níveis e deixar pacotes pendentes para resgate; pacotes já resgatados permanecem no inventário. Essa alteração só muda definições: não precisa de migração SQL; a projeção existente é reconstruída pela versão do acumulador quando os dados agregados mudam.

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
