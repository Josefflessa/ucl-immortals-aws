# Espectador ao vivo (online, mata-mata)

Escrito e implementado em 2026-11-10. Quem está eliminado (ou não jogou a rodada) pode assistir à partida de outro jogador no mata-mata. Antes, a transmissão sempre começava do apito inicial. Agora, ao entrar, o espectador começa **do minuto em que a partida está na tela de quem joga**.

## Regra

- Vale só para confrontos com pelo menos um jogador humano conectado e com a partida na tela. Um confronto só de bots, ou uma partida que o dono já terminou de assistir, começa do começo, como antes.
- O espectador vê o que o dono vê naquele momento: os eventos, o placar, os cartões, as estatísticas e a barra de momentum até o minuto anterior ao dele já aparecem prontos, sem as cenas passadas, e dali a partida segue ao vivo. O resultado e os autores continuam vindo do motor, sem sorteio novo.
- Uma disputa de pênaltis em andamento é assistida a partir da primeira cobrança (começa depois do tempo normal).
- A barra de cima mostra "Espectador" e **Ver do começo**, que reinicia a mesma partida do apito inicial. O "Ao vivo" já está no indicador de baixo da transmissão, então não se repete em cima.
- Quem só quer a partida do começo não perde nada: o botão fica sempre ali.

## Como funciona (sem custo enquanto ninguém assiste)

1. O espectador toca em "Assistir". O aparelho pergunta uma vez `match_progress_request` (sala, confronto, perna).
2. O servidor repassa a pergunta (`match_progress_ask`) só aos jogadores donos do confronto, conectados. Se não há nenhum, responde "nenhum" na hora.
3. A tela de cada dono responde (`match_progress_report`) com o minuto em que sua transmissão está (`liveMatchProgress`, registrado enquanto a partida está na tela).
4. O servidor repassa a resposta (`match_progress`) ao espectador. Vale o primeiro minuto de verdade. Se todos disserem "nenhum", ou ninguém responder em 1,5 s, o espectador começa do começo.
5. A tela da partida do espectador junta o que já passou numa conta só (`catchUpReplay`) e começa a transmissão a partir dali.

São três mensagens pequenas por entrada. Nada trafega durante a partida. Os eventos são **só de leitura** no servidor: não mexem na sala, não gravam e não mandam atualização aos outros jogadores (mesmo caminho do `request_match_result`).

## Onde está

- Regra pura e testes: `shared/game/replayCatchUp.ts`, `client/src/lib/liveMatchProgress.ts`.
- Servidor: `match_progress_request` e `match_progress_report` em `server/handlers.ts` (e na lista de eventos só de leitura de `server/cloudflare-worker.ts`).
- Cliente: `GameProvider` (`requestMatchProgressOnline`), `KnockoutTiesTab` (o pedido ao assistir), `MatchSimPage` (o início no minuto e o registro do próprio minuto), `PitchDirector.catchUp` (cartões e lesões já no campo).
- Estado: `spectateProgress` e `spectateEpoch` (o `RESTART_SPECTATE` troca a chave da tela para recomeçar).
- Página dev: `#partida?espectador=<minuto>` abre a tela como um espectador que entrou nesse minuto.

## Limites conhecidos

- O momentum do espectador é reconstruído com as mesmas somas da transmissão ao vivo. Ele e o do dono podem divergir por alguns pontos em lances com cena, porque o tamanho exato de cada empurrão depende de quem ataca na narração. Não afeta resultado.
- O minuto é o do relógio da transmissão do dono, não do relógio do servidor: pausas de gol e de lance de perigo fazem parte dele. O atraso da resposta é de décimos de segundo, menos de um minuto de jogo.
- A sala e o minuto dependem de a tela do dono estar na partida. Se o dono abriu a partida em outro aparelho, o espectador começa do começo.
- Não foi testado com duas pessoas reais, só com testes do servidor e a página dev.
