# Reações rápidas na partida online

**Data:** 2026-11-14 · **Tamanho:** M (G com cosméticos e arte própria) · **Estado:** implementada em 2026-11-14 (aprovada pelo usuário, arte estática). Estilo atualizado em 2026-11-14: personagem expressivo (emotes ao estilo dos de Clash Royale), não objetos.

Pedido do usuário: emojis e figurinhas na partida online, para os jogadores ficarem mandando.

**Nome na interface:** "Reações". O Álbum já chama as cartas coletáveis de figurinhas, então usar "figurinha" aqui confundiria.

## Como ficou implementado

- **Arte:** o leão mascote, 8 webp em `client/public/reactions/` (`rindo`, `comemorando`, `chorando`, `provocando` com o rótulo "Não ouvi", `assustado`, `bravo`, `palmas`, `gg`). Estática, sem animação (decisão do usuário). Folha original recortada com `cut-row.cjs` (`GAP=3`, grade `2x4`).
- **Lista e limite:** `shared/reactions.ts` (ids, rótulos, balde de fichas) e `shared/reactions.test.ts`.
- **Servidor:** `match_reaction` em `server/handlers.ts`, tratado como só de leitura (também em `server/cloudflare-worker.ts`). O cliente manda `{ roomCode, homeTeamId, awayTeamId, reactionId }`. O servidor confere que o socket é jogador da sala e dono de exatamente um dos dois times, acha o dono do outro time (humano, conectado) e entrega `{ fromPlayerId, reactionId }`. Balde por conexão (rajada de 3, 1 ficha a cada 2 s), excesso descartado em silêncio. Testes em `server/game-runtime.test.ts` ("reações da partida"). Vale para liga e mata-mata, porque a validação é pelos times e não por um id de confronto.
- **Cliente:** `client/src/components/game/MatchReactions.tsx` (`ReactionsTray` no rodapé da partida online, `ReactionBubbles` dentro do placar), `client/src/lib/matchReactions.ts` (canal de eventos e silêncio no `localStorage`), `sendReactionOnline` no provider. Só aparece contra outro humano conectado e nunca para quem assiste. Para ver na partida de verdade (tela real, adversário humano simulado): `#partida?reacoes=1` (`MatchHarnessPage`), com botões que tocam as reações do adversário. Página dev `#proposta-reacoes` (`pages/dev/ReactionsProposalPage.tsx`) simula a bandeja e o cartão sem partida.
- **Balão (pedido do usuário, 2026-11-14):** a reação aparece só como o personagem, sem texto, num balão de fala com a ponta para cima, saindo do lado do time no placar. A que você manda sai do seu lado (e some após 2,5 s), a do adversário do lado dele (texto só para leitor de tela). A bandeja é uma folha fixa acima do rodapé e os 8 desenhos têm a mesma altura (recorte com `KEEP_ASPECT=1`).
- **Recarga visível (2026-11-14):** depois de enviar, uma barra fina enche em 2 s na base do botão "REAÇÕES" e dentro da bandeja ("Aguarde para mandar outra"), e os 8 botões ficam desativados. É o mesmo tempo da reposição de ficha do servidor (`REACTION_REFILL_MS`). Com `prefers-reduced-motion` a barra aparece cheia, sem enchimento. O balão dura 2,5 s (`REACTION_SHOW_MS`).
- **Durante a tela de gol (decisão do usuário, 2026-11-14):** a reação que chega nesse momento **se perde**. O balão dura 2,5 s e não espera a tela de gol sair. Isso substitui a ideia de guardar a mais recente que está no levantamento abaixo.
- **Diferenças da proposta abaixo:** o balão sai do placar, sem a placa ao lado do escudo. O silêncio é só do cliente (sem `match_reaction_mute`): o servidor entrega e o cliente descarta. Não há pacote cosmético.

## Escolha no perfil (implementada em 2026-11-14)

Decisões do usuário: **8 vagas fixas**, as 8 iniciais **podem ser trocadas** por outras, não existem outras reações ainda (nenhuma arte nova agora), e a escolha fica no **Personalizar perfil**, como mais uma aba. **Revisto no mesmo dia:** a escolha vira só uma seção da etapa Cosméticos, e a aba do perfil foi **removida** (decisão do usuário, reordenar não é necessário hoje).

- **Dado:** coluna `profiles.reaction_keys` (JSON de ids, migração `0057_reaction_set.sql`), `NULL` = conjunto padrão. `shared/reactions.ts` tem `normalizeReactionSet` (sempre devolve 8 válidos e distintos) e `isReactionSet` (a gravação recusa qualquer coisa que não seja 8 distintos, `invalid_reaction_set`).
- **Servidor:** `PATCH /api/account/profile` aceita `reactionKeys`. A conta devolve `reactionKeys` no perfil.
- **Cliente:** seção Reações da aba Cosméticos do Inventário, em Competição (`ReactionSlotsPicker`, fora do perfil, só com as reações que a conta tem e a origem das ganhas): toque numa vaga e depois na reação (se já estiver em outra vaga, as duas trocam). A bandeja da partida lê `account.reactionKeys` na ordem salva.
- **Onde se escolhe (2026-11-15):** a etapa Cosméticos da competição foi removida. A escolha fica no Inventário, aba Cosméticos, seção Competição. As reações só valem em partidas entre jogadores, mas a escolha vale em qualquer momento.
- **Posse ainda não é validada:** hoje todas as reações são de todo mundo, então o servidor só confere que o id existe. Quando surgirem reações de evento, passe e mini-evento, a posse entra no mesmo lugar (tabela no molde de `user_pitches`, validação na gravação do perfil e no `match_reaction`) e o catálogo em `shared/reactions.ts` ganha a origem de cada uma. Essas reações novas dependem de arte nova, ainda inexistente.

## Como funcionava antes (levantamento da proposta)

Conferido em `server/handlers.ts`, `server/cloudflare-worker.ts`, `shared/realtime-protocol.ts` e `docs/design/features/espectador-ao-vivo.md`.

- Não existe chat nem reação **dentro da sala ou da partida**. O único chat é o de amigos (`FriendChatDialog`, `server/social.ts`), por conta e fora da sala.
- A sala é um Durable Object com no máximo 8 jogadores (`MAX_ONLINE_PLAYERS`). O servidor fala com todos por `io.to(room.code).emit(...)` e com um jogador pelo `socketId`.
- Cada jogador assiste só ao **próprio** jogo, na transmissão sincronizada. Os relógios dos dois lados não são idênticos, porque cada tela repete a partida no seu ritmo, e por isso o placar e o minuto de um não coincidem exatamente com os do outro.
- Todo evento de gameplay passa por `on(event, handler)` e entra num limite global de **120 eventos por segundo por conexão** (`MAX_EVENTS_PER_SECOND`). Esse limite protege o servidor, não serve contra spam de reação. Depois do limite, o evento comum **clona, compara e persiste** o estado inteiro da sala, o que seria um desperdício para uma reação.
- Existe um caminho barato para mensagens que não mudam a sala: os eventos só de leitura (`sync_room`, `request_match_result`, `match_progress_request`, `match_progress_report`). Eles saem do fluxo de persistência em `server/cloudflare-worker.ts`. O espectador usa esse caminho para trocar três mensagens pequenas sem tocar no estado.
- O servidor sabe quem são os donos de cada confronto (usa isso em `match_progress_ask`). Ele **não sabe** quem está assistindo de fora, porque nada trafega durante a partida.
- A tela da partida online é `MatchSimPage.tsx` em `broadcastMode`, sem pausa. O placar, o relógio e os eventos ocupam o topo, o campo ao vivo o meio.

## Desenho proposto

### Quem recebe

| Opção | Quem vê | Comentário |
|---|---|---|
| **A. Só o adversário (recomendada)** | os dois donos do confronto | o que o usuário descreveu ("pros jogadores ficarem mandando"), fácil de validar, nada para moderar em quem só quer jogar |
| B. A sala toda | todos os jogadores conectados | mistura reação de um jogo com outro. Se ninguém olha o jogo do outro, o texto "Fulano reagiu" não significa nada |
| C. Dono mais espectadores | os donos e quem assiste ao confronto | exige o servidor saber quem espectou, que hoje ele não sabe |

Primeiro lote: A. Espectador entra depois, só se o servidor passar a registrar quem assiste (hoje é "sem custo enquanto ninguém assiste", e vale manter).

Onde vale: somente na tela da partida online contra **outro humano** (jogo de humano contra bot não tem para quem mandar). Fora da partida (lobby, draft, loja) não entra neste lote, o tempo ali é de decisão.

### O conjunto

Decisão do usuário (2026-11-14): o estilo é o dos emotes do Clash Royale, **um personagem expressivo e cartunesco reagindo**, com **8 emotes base** para ter de opção. Emoji do sistema e objetos de futebol ficam fora.

Regras da identidade: o jogo precisa de personagem próprio (azul-noite e ouro da marca com cores vivas de apoio), sem copiar o Clash Royale e sem bola de estrelas genérica. Sem brilho, blur nem flash (regra 10 de `ANIMACOES.md`).

Etapas de arte, cada uma com aprovação do usuário:

1. **Direção do personagem (aprovada em 2026-11-14): o leão mascote**, em 2D vetorial com contorno grosso azul-marinho, cores vivas (pelagem laranja-dourada, juba azul-noite com pontas douradas, coroa de louros). O usuário pediu mais cor e menos cara de IA, então a primeira rodada em grafite e pedra foi descartada.
2. **Os 8 emotes base** numa só folha (mesmo acabamento, fundo `#00B140`, recorte com `cut-row.cjs`), aprovados um a um.
3. **Prévia** em `#proposta-reacoes`, depois a ligação ao jogo.

Oito sentidos sugeridos, todos de partida e legíveis sem texto:

| Reação | Rótulo | Sentido |
|---|---|---|
| Rindo | Rindo | "tá fácil" |
| Comemorando | Comemorar | gol, vitória |
| Chorando | Chorando | "que azar" ou provocação de choro |
| Provocando | Provocar | língua de fora ou sorriso de lado |
| Assustado | Assustado | "essa foi perto" |
| Bravo | Bravo | "ah, não" |
| Aplaudindo | Aplaudir | "boa jogada" |
| GG | Bom jogo | "bom jogo" (o único com texto desenhado, de duas letras) |

A lista final depende do que o usuário pedir ao ver a folha. Sempre um rótulo curto em texto acessível (leitor de tela e dica ao segurar), porque a informação nunca pode estar só no desenho. Sem texto livre, então não há xingamento nem link.

### Ligação com loja e cosméticos

Conjuntos extras seriam um **cosmético novo**: "pacote de reações", concedido por evento, temporada ou loja. Cada pacote troca a arte do mesmo conjunto de sentidos, então o significado fica igual para quem vê. Isso exige uma tabela de posse (no molde de `user_frames` e `user_pitches`), catálogo em `shared/`, validação no servidor de que a reação enviada pertence à conta e uma tela de escolha. Para o primeiro lote, **não recomendo**: os oito gratuitos bastam para validar o uso.

Cosmético precisa de aprovação do usuário antes de entrar (regra de 2026-10-31).

### Como o servidor retransmite

Um evento novo `match_reaction`, tratado como **só de leitura** (mesmo caminho do espectador, fora da persistência da sala):

1. O cliente envia só `{ reactionId }`. O id passa por uma lista fixa no `shared/`. Id desconhecido é descartado em silêncio.
2. O servidor confere que o socket pertence a um jogador da sala e que ele é **dono do confronto em andamento**. O remetente nunca vem do payload, o servidor o preenche.
3. Aplica o limite próprio (abaixo).
4. Entrega a reação ao outro dono pelo `socketId` dele, com `{ fromPlayerId, reactionId }`.
5. **Nada é gravado.** Não entra em `roomState`, não incrementa a revisão de sincronização, não existe em reconexão. O que a pessoa perdeu enquanto estava offline, perdeu.

Custo no Durable Object: uma mensagem pequena por reação, sem leitura nem escrita de armazenamento. Insignificante perto de um `room_updated` completo.

### Limites contra abuso

- **No servidor**, por conexão e só para este evento: balde de fichas com rajada de 3 e reposição de 1 a cada 2 segundos. O que passar disso é descartado sem erro (para o spam não receber retorno). O limite global de 120 por segundo continua valendo por cima.
- **No cliente**, os botões ficam desativados por 2 segundos depois de enviar, como retorno visual. O limite real é o do servidor.
- Reação não é reenviada se o destinatário silenciou (abaixo), então não gasta tráfego atoa.

### Silenciar

- **Silenciar o adversário** na própria bandeja ("Silenciar reações") e também **Desligar reações** para todos. Os dois guardados no aparelho (`localStorage`), com try/catch.
- O servidor respeita o silêncio do destinatário só quando o cliente o avisa (um `match_reaction_mute` pequeno, também só de leitura), para não entregar em vão. Se esse aviso não chegar, o cliente filtra no recebimento. A defesa que não pode falhar é a do cliente.
- Sem texto, o risco de abuso é baixo. Se um dia houver texto livre, entra denúncia e filtro, que **não fazem parte** desta proposta.

### Como aparece sem atrapalhar o campo

- **Enviar:** um botão discreto na barra da partida (a mesma barra de baixo da transmissão) abre uma bandeja pequena com as oito reações. Um toque envia e a bandeja fecha. O painel mostra o personagem em tamanho de toque (pelo menos 44 px) com o rótulo embaixo. Alvos de toque de pelo menos 44 px.
- **Receber:** a reação aparece como o **personagem em tamanho pequeno (cerca de 56 px) junto ao escudo e ao nome do adversário no placar do topo**, por 2,5 segundos, e some. Uma reação nova substitui a anterior, nunca empilha. Não passa por cima do campo e não cobre a bola, os jogadores nem a cena de lance.
- Sem animação de entrada em cascata e sem balão flutuante. Um movimento só: o emote surge e some com `opacity`, e com `prefers-reduced-motion` aparece sem transição.
- Durante um **gol** ou um lance em cena, a placa continua no topo, porque o topo é fora da área que a cena ocupa. A tela de gol cobre tudo, e a reação recebida durante ela se perde (decisão final do usuário, ver acima).
- Texto para leitor de tela: região `aria-live="polite"` anunciando "Fulano: Cartão amarelo".
- Som: nenhum novo. Se o usuário quiser, usar um dos sons existentes de `uiSound.ts`.

## Custo por camada

| Camada | Trabalho |
|---|---|
| shared | lista fixa de reações (`id`, rótulo) e tipos do evento, mais teste da lista |
| server | `match_reaction` e `match_reaction_mute` como eventos só de leitura, validação de dono do confronto, balde de fichas, testes (limite, não dono, id inválido, silêncio) |
| D1 | nenhuma no primeiro lote. O pacote de reações (opcional) pede tabela de posse |
| cliente | bandeja, placa de recebimento no placar, silêncio, região `aria-live`, prévia em página dev |
| arte | oito emotes do mesmo personagem, **uma única folha gerada com referência de acabamento** (lição de 2026-11-13). Passa pela aprovação do usuário em duas etapas (direção e emotes) |

## Riscos e franqueza

- **Uso baixo:** a base é pequena e a reação só funciona com **dois humanos jogando um contra o outro ao mesmo tempo**. No começo, será raro. Esta é a ideia com menor retorno imediato, por isso fica no fim da ordem.
- **Provocação:** Provocando e Chorando podem irritar. O silêncio e o limite resolvem o pior caso. Se o usuário prefere um clima só amistoso, tirar os dois.
- **Atraso de sincronia:** a reação chega na hora, mas o jogo de quem recebe pode estar uns segundos antes ou depois. Não ligar a reação a um minuto. A placa só diz quem mandou e o quê.
- **Desconexão:** o remetente cai logo depois de mandar. O servidor entrega o que já saiu e depois nada. Sem estado, sem erro.
- **Não duplica nada existente.** O chat de amigos é outro uso (assíncrono, por conta).

## Perguntas para o usuário

1. Só o adversário recebe (A), ou a sala toda?
2. Os oito sentidos sugeridos estão bons? Algum emote específico que queira?
3. Pacotes de reações como cosmético ficam para depois, de acordo?
4. Reação também no draft e na loja entre rodadas, ou só na partida?
5. Qual direção de personagem (conceito) segue para os oito emotes?

## Reações do passe da Temporada 1 (2026-11-15)

O usuário aprovou a arte e os nomes de **Skål** (`skal`, o viking que brinda, nível 23 da trilha livre) e **Mau agouro** (`corvo`, o corvo que grasna, nível 41 da trilha Premium). O personagem não precisa ser o leão, só o estilo de arte permanece. Posse na tabela `user_reactions` (migração `0059`), `ownedReactionKeys` na conta, `shared/reactions.ts` separa as 8 iniciais (`DEFAULT_REACTION_SET`) das ganhas, a gravação do conjunto e o `match_reaction` só aceitam a reação que a conta tem. A prévia do passe mostra a reação uma vez, grande.
