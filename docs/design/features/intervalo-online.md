# Intervalo tático no online (Modo Personalizado)

Estado: **etapas 1 e 2 implementadas (2026-12-06)**: liga, fase de grupos e mata-mata (jogo único, ida e volta), atrás de `match.halftimePause`. No mata-mata, `startKnockoutHalftimes` para a perna ativa e `runKnockoutLeg` a fecha; `playActiveKnockoutLeg` recebe o 90' já jogado (`PlayedLeg`) e a prorrogação e os pênaltis seguem no agregado. Contra bot o botão do intervalo não espera ninguém e segue o texto do solo ("Voltar para o 2º tempo"). O intervalo solo vive em `HalftimeModal`, `simulateFirstHalf` e `simulateSecondHalf` (`shared/game/engine/matchSim.ts`) e na prop `halftime` de `MatchReplay`.

## Decisões do usuário
- O intervalo online usa o botão **Pronto**, no padrão do "Estou pronto" da sala. Não há relógio.
- A espera é **por partida**: quando os dois lados da partida derem Pronto, ela segue para o 2º tempo. Um lado bot é Pronto desde o início. Partida sem humano não para.
- Vale no Modo Personalizado com `match.halftimePause` ligado. Sala sem a regra não muda em nada.

## Fluxo
1. O anfitrião inicia a rodada (`play_round`). Para cada partida com humano, o servidor simula só o 1º tempo (`simulateFirstHalf`) e guarda o snapshot na sala. Partida sem humano segue como hoje, inteira.
2. Os clientes da partida recebem o resultado parcial (eventos até 45') e fazem o replay do 1º tempo. Aos 45' abre o intervalo, a mesma tela do solo, com **Pronto** no lugar de "Voltar para o 2º tempo". Quem só assiste vê a partida parada nos 45'.
3. Pronto envia ao servidor as trocas, a formação, a tática e as funções. O servidor valida (até 5 trocas, expulso não sai, indisponível não entra, banco dentro de `reserveLimit`, formação e tática permitidas pela regra da sala) e trava a escolha. Dá para desfazer o Pronto até o outro lado confirmar.
4. Com os dois Prontos (humano desconectado conta como Pronto, com o time como estava), o servidor roda `simulateSecondHalf` da partida e libera o replay do 2º tempo.
5. O que vale para a **rodada inteira** (disciplina, estatísticas de carta, recompensas, tabela, missões, palpites) só é aplicado quando a última partida da rodada termina o 2º tempo. A revelação dos resultados segue as regras de `docs/design/features/revelacao-de-resultados-online.md`: resultado de partida pendente nunca vai para quem não pode ver.

## Etapas
1. **Liga e fase de grupos** (partida única), atrás da regra. Inclui o servidor, o cliente, os testes da lógica de intervalo e a conferência numa sala de duas pessoas.
2. **Mata-mata** (jogo único, ida e volta com prorrogação e pênaltis no agregado). Feito.

## Pontos de atenção
- `HalftimeSnapshot` tem um `Map` (`fragilInjurySchedule`) que não serializa. Antes de guardar na sala (Durable Object), converter para objeto ou recalcular de forma determinística.
- Mexe em `server/handlers.ts` (`play_round`, bloco de pós-rodada, `hiddenResultsFor`, readiness), no cliente (`reducer`, `provider`, `MatchReplay` em modo transmissão) e no treino guiado se a tela da partida mudar.
- D1: nenhuma gravação nova por ação. O estado do intervalo vive na sala e é persistido pelo checkpoint que já existe.
- Guia e Novidades: ao entregar, atualizar o texto do intervalo na Consulta e entrar em `shared/patchNotes.ts` com imagem.

## Como funciona no código
- `server/handlers.ts`: `startLeagueHalftimes` (1º tempo das partidas com humano, estado em `room.halftimes` por chave da partida), eventos `halftime_ready` e `halftime_unready`, `resolveLeagueHalftimes` (2º tempo quando os dois lados estão prontos; bot e humano desconectado contam como prontos) e `runLeagueRound`, o fechamento da rodada que antes vivia dentro de `play_round` e agora roda quando a última partida acaba. Partida sem humano é simulada inteira no fechamento. `room.halftimes` fica até `advance_round`, para o dono ainda achar os times ajustados do 2º tempo.
- `shared/game/halftimeAdjust.ts`: valida o pedido do cliente (elenco igual ao do time, até 5 trocas, expulso não sai, indisponível não entra, formação e tática liberadas pela regra, funções entre os titulares) e monta o time ajustado no servidor. O cliente nunca manda `Team`. Também serializa o snapshot (o `Map` de lesões frágeis vira objeto).
- Visão por jogador: `halftimeView` em `roomViewForSocket` (todos veem quem está pronto; só os dois donos recebem o 1º tempo e depois o 2º). Cliente: `state.onlineHalftimes`, efeito em `useLeagueHub` que abre a transmissão parada nos 45', `ONLINE_SECOND_HALF` quando o 2º tempo chega, e o `HalftimeModal` com a prop `online` (botão Pronto, trava a edição, Desfazer Pronto). Enquanto a rodada está parada o rodapé da liga mostra o aviso e esconde Jogar rodada.
- Ao começar o 2º tempo, os dois donos veem o resumo do que cada time mudou (`SecondHalfChangesModal`). No online o jogo segue por trás do resumo, sem pausa nem espera pelo outro lado. No solo e na Sobrevivência a partida espera o Continuar.
- Dev: `#hub-online?s=intervalo` e `?s=intervalo-pronto`.
- Custo no D1: nenhuma gravação nova. O estado vive na sala e vai no checkpoint que já existe; a rodada ganha um snapshot por partida com humano.
- Pendente: uma nota nas Novidades (`shared/patchNotes.ts`, pede imagem).
