# Revelação de resultados no online

Escrito em 2026-11-10 e implementado no mesmo dia (etapas 1 a 4). Substitui o bloqueio de spoiler "tudo ou nada" por uma revelação partida a partida. As seções 1 e 2 descrevem como era antes. O estado atual está na seção 7.

## 1. Como é hoje

Lido no código em 2026-11-10 (`server/handlers.ts`, `client/src/pages/league/useLeagueHub.ts`, `SpoilerLock.tsx`, `MatchSimPage.tsx`).

- O servidor simula a rodada inteira de uma vez. Cada jogador assiste só ao próprio jogo, numa transmissão sincronizada: no online não dá para pausar nem pular (`broadcastMode`).
- As partidas duram tempos diferentes (gols, prorrogação, pênaltis), então uns terminam antes dos outros.
- O servidor guarda quem já assistiu (`watchedRoundPlayers` na liga, `watchedKnockoutLegPlayers` no mata-mata). Quem desconecta conta como assistido na hora (`revealAbandonedPlayerMatch`).
- Enquanto falta um humano conectado assistir, a tela esconde de **todos**:
  - todos os placares da rodada, inclusive o do jogo que você acabou de ver e os jogos só de bots (`hideRoundScore`),
  - a Tabela, as Estatísticas e o Chaveamento inteiros, trocados por um cadeado (`spoilerLock`, `SpoilerLock`),
  - o aviso da sua posição.
- O anfitrião não avança a rodada nesse período (`advance_round` responde `advance_blocked`).
- Os créditos do seu jogo saem quando você termina o seu. Aposta em jogo de humano sai quando o dono assiste. Aposta em jogo só de bots espera todo mundo (`revealBotOnlyLeagueMatches`).
- Não havia limite de tempo: um jogador conectado que não concluía a partida segurava a sala.
- O esconder é só da tela. O servidor envia os resultados e as estatísticas da rodada a todos os clientes.

## 2. O que é spoiler de verdade

Um resultado só precisa de segredo enquanto **algum humano dono daquela partida ainda está assistindo**. Disso sai tudo:

| Resultado | É segredo para quem | Até quando |
|---|---|---|
| Jogo só de bots | ninguém | nunca. Pode aparecer assim que a rodada é simulada |
| O seu jogo, depois que você assistiu | ninguém do seu lado | já pode aparecer para você |
| Jogo de outro humano | os outros da sala (para ninguém contar o placar na chamada) | até o dono terminar de assistir |
| Jogo entre dois humanos | os outros da sala | até os dois terminarem |

Quem ainda está assistindo não vê o hub (a tela da partida cobre tudo), então nada do que o hub mostra aos outros estraga a partida dele. O único vazamento possível é social, e é por isso que o jogo de um humano continua escondido dos outros até ele terminar.

Hoje o bloqueio trata os quatro casos como se fossem o terceiro, e para a rodada inteira.

## 3. Proposta

### 3.1 Revelar por partida, não por rodada

Cada partida da rodada tem um estado próprio para cada jogador que olha:

- **revelada**: mostra o placar e abre os detalhes,
- **em jogo**: mostra "em jogo" no lugar do placar, sem detalhes.

Regra única, numa função pura em `shared/game/` usada pela tela e pelo servidor:

> uma partida está revelada para o jogador X se nenhum humano conectado dono dela está pendente de assistir, ou se X é dono dela e já assistiu.

Efeitos:

- jogos só de bots aparecem na hora,
- o seu placar aparece assim que você sai da sua partida,
- o jogo de um colega aparece quando ele termina, sem esperar os outros.

### 3.2 Tabela, Estatísticas e Chaveamento: parciais, sem cadeado

Em vez do cadeado, as telas mostram o que já foi revelado:

- **Tabela**: calculada só com as partidas reveladas. Time com partida "em jogo" leva um marcador e fica com os números da rodada anterior. Uma faixa no topo diz "Rodada em andamento · faltam N jogos".
- **Chaveamento**: confrontos revelados com placar, os outros com o selo "em jogo" (o selo "Oculto" de hoje vira esse).
- **Estatísticas**: rankings só com as partidas reveladas. É a parte mais cara, porque hoje o servidor soma tudo e manda um número pronto (`buildSeasonPlayerStats`). O servidor passa a somar por conjunto de partidas reveladas (um por jogador que olha, com cache pela chave do conjunto).
- **Aviso de posição**: aparece com a tabela parcial e o texto "parcial".

Alternativa mais barata, se a parcial parecer confusa: mostrar as três telas **congeladas na rodada anterior**, com a mesma faixa. Continua melhor que o cadeado, mas não usa os jogos de bots já revelados.

### 3.3 Limite de tempo para assistir

- O servidor guarda a hora em que a rodada foi simulada e calcula um prazo: a duração máxima possível da transmissão (com prorrogação e pênaltis) mais uma folga.
- Passado o prazo, quem ainda está pendente conta como assistido, igual a quem desconectou.
- Confirmar antes de implementar: em que momento exato o cliente avisa "assisti" (no apito final ou ao sair da tela de resultado). Se for ao sair, mudar para o apito final, para ninguém segurar a sala parado no placar.
- O servidor já tem temporizadores que sobrevivem à hibernação do Durable Object (`alarm` em `cloudflare-worker.ts`). O prazo deve usar o mesmo mecanismo.

### 3.4 A espera

- A faixa de espera mostra **quem** falta, pelo nome, não só a contagem.
- O anfitrião continua só avançando quando todos assistiram ou o prazo venceu. A barra de ação diz o motivo ("Aguardando Bruno e Ana").
- Nada novo para fazer na espera: Loja, Clube, Mercado e Missões já funcionam nesse intervalo.

### 3.5 Apostas

Seguem a mesma regra da 3.1, no servidor:

- aposta em jogo só de bots é resolvida para quem apostou assim que ele termina o próprio jogo, ou na hora se não tem jogo na rodada, sem esperar os outros e nunca antes do seu jogo acabar (hoje espera todos),
- aposta em jogo de humano continua saindo quando o dono termina.

As apostas já ficam travadas antes da rodada começar, então resolver mais cedo não abre brecha. O resumo depois da sua partida passa a poder mostrar o bilhete de bots já resolvido.

### 3.6 Mata-mata e quem não joga a rodada

- Mata-mata: mesma regra por confronto e por perna. O agregado só aparece quando a perna em questão está revelada.
- Quem não tem partida na rodada (classificado direto, eliminado): vê os jogos de bots na hora e os de humanos conforme terminam. Hoje fica só com cadeados.

### 3.7 Fora do escopo

- Assistir ao jogo de outro humano ao vivo.
- Opção da sala para escolher o modo de revelação.
- Esconder no servidor (não enviar ao cliente o resultado ainda oculto). Fecharia o vazamento por ferramentas do navegador, mas mexe na sincronização da sala inteira. Fica como etapa futura, depois que a regra da 3.1 existir numa função só.

## 4. Etapas

| Etapa | O que entra | Onde | Risco |
|---|---|---|---|
| 1 | Função pura da regra de revelação, com testes. Placares por partida na Rodada, nos Confrontos, no Histórico e nos detalhes. Seu placar após assistir. Bots na hora. Apostas de bots resolvidas na simulação. | `shared/game/` (novo), `useLeagueHub.ts`, `FixturesTab`, `RoundHero`, `TieCard`, `KnockoutTiesTab`, `HistoryTab`, `server/handlers.ts` (apostas) | baixo |
| 2 | Tabela e Chaveamento parciais com marcador "em jogo" e faixa de rodada em andamento. Sai o `SpoilerLock` dessas telas. | `StandingsTab`, `BracketTab`, `HubHeader`, `RoundHero` | médio |
| 3 | Estatísticas parciais, somadas no servidor por conjunto revelado. | `server/handlers.ts` (`buildSeasonPlayerStats`, `roomViewForSocket`), `StatsTab` | médio, mexe no custo do envio da sala |
| 4 | Prazo para assistir e aviso no apito final. Nomes de quem falta. | `server/handlers.ts`, `cloudflare-worker.ts`, `MatchSimPage`, barras de ação | médio |

Cada etapa funciona sozinha. A 1 já resolve as três queixas principais (placar próprio, bots, colega que terminou).

## 5. Decisões que faltam

1. Tabela e Estatísticas **parciais** (3.2) ou **congeladas na rodada anterior**. Recomendação: parciais para Tabela e Chaveamento, e decidir as Estatísticas depois de medir o custo da etapa 3.
2. Tamanho da folga do prazo (3.3). Sugestão inicial: 60 segundos.
3. Manter o jogo de outro humano escondido até ele terminar. Recomendação: manter, é o que protege a surpresa numa chamada entre amigos.

## 6. O que conferir ao implementar

- Solo não muda: nada disso existe fora do online.
- Reconexão: quem volta no meio da rodada depois de contar como assistido.
- Mata-mata de ida e volta: a chave da perna (`watchedKnockoutLegKey`) na virada entre pernas.
- Ordem dos pagamentos: créditos da partida, apostas e missões não podem sair duas vezes.
- Páginas dev `#hub-online` e `#hub-knockout` (cenário "online com a ida ainda não assistida") para ver os estados sem servidor.
- Testes: a função da regra (`shared/`), o servidor (apostas de bots, prazo) e os rankings parciais.

## 7. Estado atual (implementado em 2026-11-10)

- **Regra:** `shared/game/onlineReadiness.ts` (`pendingWatcherIds`, `matchHasPendingOwner`, `isMatchRevealedFor`), com testes. A tela e o servidor usam as mesmas funções.
- **Servidor** (`server/handlers.ts`):
  - O bilhete é pago ao apostador exatamente quando ele pode ver o resultado na tela (`settleLeagueTickets` e `settleKnockoutTickets`, que usam `isMatchRevealedFor`): em jogo só de bots, quando ele termina o próprio jogo (ou na hora, se não tem jogo na rodada). Em jogo de humano, quando o dono terminou **e** o apostador também terminou o seu. Em jogo seu, quando você assistiu. Antes, o bilhete em jogo de humano saía quando o dono assistia, mesmo com o apostador ainda assistindo.
  - As estatísticas da temporada enviadas a cada jogador deixam de fora as partidas que ele ainda não pode ver (`hiddenResultsFor`, `seasonStatsForViewer`, uma soma por conjunto de partidas ocultas, guardada até esse conjunto ou o número de partidas jogadas mudar. Medido em 2026-11-10 com 36 times e 8 rodadas: refazer a soma custa cerca de 38 ms, então ela não é refeita a cada envio).
  - Prazo para assistir: 4 minutos depois da simulação da rodada ou da perna (`WATCH_DEADLINE_MS`, alarme `watch_deadline`). O prazo é cancelado quando o anfitrião avança a rodada ou a perna. Passado o prazo, quem não concluiu conta como assistido, igual a quem saiu da sala, e recebe os créditos e bilhetes uma vez só.
- **Hub** (`useLeagueHub.ts`): `isLeagueMatchRevealed` e `isKnockoutTieRevealed` decidem o placar de cada partida. A Tabela e a posição são calculadas só com as partidas abertas (`computeStandings` local), o cartão de partida em andamento mostra "Em jogo" (ou "Ao vivo" no seu), a Tabela marca com um ponto vermelho os times cuja partida ainda está em jogo (e a legenda ganha "Em jogo"), o Chaveamento troca o selo "Oculto" por "Em jogo", e a barra de ação diz quem falta pelo nome. A faixa `RoundInProgress` ("Rodada em andamento · Faltam ...") ficou só nas Estatísticas, onde não há linha por time para marcar.
- **Estatísticas:** no online vêm só do que o servidor mandou para aquele jogador. Não há mais soma local de reserva.
- **Aviso de que assistiu:** sai no apito final da partida (`MatchSimPage`), não só quando o jogador aperta o botão de concluir. O botão envia de novo e o servidor ignora o repetido. Assim quem fica olhando o placar final não segura a sala.
- **Cloudflare:** o alarme `watch_deadline` usa o mesmo agendador dos outros temporizadores do Durable Object (`GameRoom.scheduler`, gravado junto da sala e disparado por `alarm()` via `runGameTimer`). Conferido lendo o código, não rodado num Durable Object de verdade.
- **Ficaram como estavam:** o servidor ainda envia `leagueStandings`, `leagueFixtures` e os confrontos completos a todos (só as estatísticas são filtradas no servidor). A tela esconde, então um jogador técnico ainda poderia ler os placares ocultos pelas ferramentas do navegador. Esconder isso no servidor é a etapa futura da seção 3.7.
- **Páginas dev:** `#hub-online?s=aguardando` e `#hub-knockout?s=online-volta` mostram a revelação parcial (a de Estatísticas de `#hub-online` já traz os totais sem o jogo do rival, como o servidor enviaria).
- **Por que o servidor ainda envia tudo:** esconder as partidas, a Tabela e o Chaveamento no próprio envio exige que o dono de cada partida continue recebendo o seu resultado (é dele que sai o replay), que cada confronto do mata-mata tenha um estado "jogado e oculto" que a tela hoje não conhece, e que a Tabela seja calculada por jogador no servidor. É uma mudança grande no contrato da sala, que só dá para validar com dois clientes reais, então não entrou aqui.
