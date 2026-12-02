# Animações do Modo Personalizado

Prévias isoladas, aguardando aprovação do usuário. O resultado das regras e das cartas continua sendo decidido pelas regras existentes e pelo servidor no online. Uma animação nunca faz outro sorteio nem altera a formação, os jogadores ou o consumo de aleatoriedade.

## Momentos mapeados

| Momento | Situação | Implementação |
| --- | --- | --- |
| Sortear características, países, clubes, formações, táticas, técnicos ou escudos no editor | No jogo | `ListDrawOverlay` (`components/custom/`) |
| País sorteado no draft | No jogo | `NationDrawOverlay` (`components/game/draft/`) |
| Clube sorteado no draft | Só prévia | Prévia existente em `#animacoes`, item Clube sorteado |
| Sortear regras | Só prévia | `RulesDrawPreview`, para apresentar a configuração antes do editor |
| Elenco Sorteado e começo do Híbrido | Só prévia | `SquadDrawPreview`, para apresentar as cartas antes da revisão ou do draft |
| Completar vagas do Álbum | Não animar | Preenche posições com as melhores cartas disponíveis, sem cerimônia e sem entrada em cascata no campo |

## Decisões de apresentação e integração

- **Sorteio do elenco (`SquadDrawPreview`):** cada carta vira do verso para a frente no destaque (sem placa com "UCL") e entra na lista com escudo, clube, posição e geral, com contagem única no topo da lista. As cartas mantêm um ritmo constante, mantendo o elenco completo legível até 7 reservas (18 cartas, com rolagem automática suave quando excede a tela). Ao finalizar, o destaque mostra um selo simples de concluído em vez de prender a última carta.
- **Prévia por país ou clube:** o tambor existente do draft antecede cada carta, com a duração normal da primeira escolha e das seguintes. Um toque encerra só a animação atual, seja o tambor ou a carta. Os dados são exemplos de prévia, não o registro de um sorteio real.
- **Antes de integrar:** criar um identificador por sorteio antes do início da liga, para não confundir campanhas solo. No online, sincronizar a apresentação com o prazo real do servidor e tratar pulo, reconexão e jogadores desconectados. Não adicionar tempo ou pausar o relógio apenas no cliente. A prévia não lê nem grava no D1.
- **País e clube:** o motor tenta grupos por escolha e pode recorrer ao pool completo se nenhum grupo gerar opções viáveis. O país efetivamente sorteado acompanha as opções de draft e é retirado da carta escolhida. O tambor e o prazo online usam esse registro, sem inferir o sorteio pelas nacionalidades. Ofertas antigas sem registro não mostram tambor. Para integrar o clube, registrar também o grupo efetivamente usado.
