# Estatísticas de carreira por carta

**Data:** 2026-11-03 · **Status:** implementado

## Decisão

O detalhe de cada carta no catálogo do Álbum mostra as estatísticas acumuladas daquela **versão exata da carta**. Cartas de versões diferentes do mesmo jogador mantêm números separados. A identidade é o `PlayerCard.id`, não `basePlayerId`.

O filtro reutiliza as cinco dificuldades ranqueadas (**Todas**, Bronze, Prata, Ouro, Lendária e Imortal). **Todas** soma as cinco dificuldades. Só se cria um agregado quando a carta participa de uma partida.

## Estatísticas e contagem

Usar a semântica já definida por `getPlayerSeasonStats`. Uma partida conta quando o motor registrou a carta em `playerStats`; isso inclui quem entrou durante o jogo e não conta quem ficou no banco.

O painel exibe seis estatísticas: partidas, gols, assistências, nota média, desarmes e defesas. Nota média é a média aritmética das notas finais da carta em cada partida com participação, exibida com duas casas decimais. Em **Todas**, soma-se a nota acumulada e as partidas das dificuldades antes de dividir, produzindo uma média ponderada pelo número de jogos.

As estatísticas são acumuladas por conta, carta e dificuldade. Os demais campos retornados pelo motor não são exibidos no painel.

## Fluxo e integridade

- **Solo:** o cliente calcula o resumo a partir dos resultados da campanha antes de descartar os detalhes; o servidor valida formato, limites e IDs do catálogo oficial. O resumo entra no mesmo lote transacional do histórico. A validação não exige que a carta ainda esteja no elenco final: um reserva pode ter jogado e sido vendido depois.
- **Online:** o servidor calcula o resumo usando os resultados autoritativos da sala e o grava no mesmo lote do histórico.
- A chave de origem da campanha impede que uma nova tentativa conte os mesmos números duas vezes.
- A leitura do Álbum é autenticada e recebe uma carta e, opcionalmente, uma dificuldade (`GET /api/account/card-stats`).
- Uma segunda leitura, `GET /api/account/card-stats/all`, devolve de uma vez os números de **todas as cartas da conta que já jogaram**, somados entre dificuldades, em `{ stats: { [cardId]: CardCareerStatsView } }`. Carta sem partidas fica fora da resposta e o cliente a trata como zero. É uma consulta só, que lê as linhas da própria conta pelo prefixo `user_id` da chave primária (no máximo cartas que jogaram × 5 dificuldades) e não escreve nada.
- Relatórios antigos não preservam estatísticas por jogador de forma completa; não há reconstrução retroativa confiável. A contagem começa com campanhas salvas após a ativação.

## Interface

O painel **Carreira desta carta** aparece na ficha do catálogo e na ficha da coleção, com o seletor de dificuldade. Em telas pequenas, as métricas usam duas colunas. Sem uma conta, o painel explica que é preciso entrar para salvar a carreira.

### Ordenar Minhas cartas pela carreira

Na aba **Minhas cartas → Todas**, o seletor de ordem ganha **Gols**, **Assistências**, **Nota média**, **Partidas**, **Desarmes** e **Defesas** (regras em `client/src/components/album/cardStatSort.ts`).

- Começam do maior para o menor. O botão de direção inverte. A carta sem número (nunca jogou) fica sempre no fim, em qualquer direção. Empate vale o melhor geral e depois o número do álbum.
- Cada carta mostra o valor sob o nome ("12 gols", "Nota 7,4"), ou "—" quando não tem. A soma é de todas as dificuldades.
- **Nota média** só conta cartas com pelo menos 5 partidas (`MIN_MATCHES_FOR_RATING`): sem isso, uma carta com uma partida e nota alta lideraria.
- **Custo:** nada é buscado ao abrir a aba. A leitura em lote só acontece quando o jogador escolhe uma dessas ordens. O `AccountContext` guarda o resultado (`getCardCareerStats`, 10 minutos, com a mesma chamada em andamento compartilhada) e o descarta ao terminar uma competição (`markCompetitionCompleted`), que é a única hora em que os números mudam. Trocar entre as ordens de carreira ou inverter a direção só reordena no cliente.
- Estados: carregando, erro com "Tentar de novo", e "nenhuma carta tem partidas registradas ainda". Em Repetidas e no catálogo não há essas ordens.
- Revisão visual: `#cartas-carreira`, `#cartas-carreira-vazio` e `#cartas-carreira-erro` no dev server (conta e respostas simuladas).

## Critérios de aceite

- Duas versões do mesmo jogador nunca compartilham estatísticas.
- Partidas, gols, assistências e demais métricas são agregadas por dificuldade e em **Todas**.
- Um salvamento solo repetido com a mesma chave de origem não duplica os totais.
- Estatísticas online vêm dos resultados do servidor, não do payload do cliente.
- IDs fora do catálogo oficial e valores inválidos não são gravados; uma carta conhecida continua válida se foi vendida após atuar.
- Campanhas sem participação de uma carta não criam linha de agregado.
