# Animações do Modo Personalizado

Todas ligadas ao jogo em 2026-12-02, por pedido do usuário, e também vistas em `#animacoes`. O resultado das regras e das cartas continua sendo decidido pelas regras existentes e pelo servidor no online. Uma animação nunca faz outro sorteio nem altera a formação, os jogadores ou o consumo de aleatoriedade.

## Momentos mapeados

| Momento | Situação | Implementação |
| --- | --- | --- |
| Sortear características, países, clubes, formações, táticas, técnicos ou escudos no editor | No jogo | `ListDrawOverlay` (`components/custom/`) |
| País ou clube sorteado no draft | No jogo | `NationDrawOverlay` (`components/game/draft/`) |
| Sortear regras | No jogo | `RulesDrawOverlay` (`CustomDrawOverlays`), por cima do editor ao tocar em Sortear |
| Elenco Sorteado e começo do Híbrido | No jogo | `SquadDrawOverlay` (`CustomDrawOverlays`), no lugar da revisão (Sorteado) ou do draft (Híbrido) |
| Completar vagas do Álbum | Não animar | Preenche posições com as melhores cartas disponíveis, sem cerimônia e sem entrada em cascata no campo |

## Decisões de apresentação e integração

- **Sorteio do elenco (`SquadDrawPreview`):** cada carta surge no destaque, sem verso nem giro (sem placa com "UCL") e entra na lista com escudo, clube, posição e geral, com contagem única no topo da lista. As cartas mantêm um ritmo constante, mantendo o elenco completo legível até 7 reservas (18 cartas, com rolagem automática suave quando excede a tela). Ao finalizar, o destaque mostra um selo simples de concluído em vez de prender a última carta.
- **Por país ou clube:** o tambor existente do draft antecede cada carta, com a duração normal da primeira escolha e das seguintes. Um toque encerra só a animação atual, seja o tambor ou a carta. Na cena do jogo o país ou clube de cada carta é o da própria carta, que já saiu daquele grupo.
- **Quando toca:** o sinal `state.squadDraw` nasce no `START_DRAFT` solo e na entrada da sala no draft ou na revisão vinda da montagem. O treino, a reconexão e a retomada de um save não ligam o sinal. A cena não lê nem grava no D1.
- **Online:** a sala reserva o tempo da cena no primeiro turno do Híbrido (`squadDrawGraceMs`), então o relógio só conta depois dela, e o relógio nunca é pausado só no cliente. O Elenco Sorteado não tem relógio na revisão.
- **País e clube:** o motor tenta grupos por escolha e pode recorrer ao pool completo se nenhum grupo gerar opções viáveis. O país (`draftDrawNation`) ou clube (`draftDrawClub`) efetivamente sorteado acompanha as opções de draft e é retirado da carta escolhida. O tambor e o prazo online usam esse registro, sem inferir o sorteio pelas cartas. Ofertas antigas sem registro não mostram tambor.
- **Tela cheia (2026-12-02):** as cenas cobrem o viewport inteiro, sem cartão nem margens laterais: o fundo com brilho (`custom-draw-stage`) é do overlay e o conteúdo (`custom-draw__in`) usa o espaço todo, com medidas em `cqw`/`cqh` da própria cena (container query), então vale igual no jogo e na prévia. Regras: título e as cinco linhas largas empilhadas. Elenco: barra de progresso, carta em destaque (surge com um halo, sem verso nem giro) que cresce com o espaço (`useBox`) à esquerda e a lista de cartas à direita, sem painel; a carta voa para a lista. O tambor de país e clube (`DrumStage`, `drumScaleFor`) é centrado e ampliado até 2,2x. A dica de toque e o Pular tudo ficam numa barra fixa embaixo (`custom-draw-bar`). Nenhum tempo, som ou resultado mudou.
