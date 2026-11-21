# Lesão ao vivo

A lesão agora é um lance de campo, como o cartão vermelho: o jogador se machuca, o jogo para, os companheiros se aproximam, e ele fica deitado até o fim da cena. Ninguém sai de campo: o motor mantém o lesionado com o desconto de atributos, e a cena só mostra isso.

## Como o lance chega ao campo

1. **Motor** (`matchSim.ts` → `applyInjury`): cada lesão sai com o **tipo** (`injuryKind`) e a **variação** (`injuryVariant`). Os dois vêm da frase sorteada em `matchNarrative.ts` (`injuryPlay`: cada uma das 20 frases carrega o seu tipo), então o campo e o feed contam a mesma história. Não há sorteio novo: o motor consome o mesmo número de sorteios e escreve as mesmas frases de antes (o teste de referência `engine-golden` continua igual).
2. **Partida** (`MatchSimPage.tsx`): a lesão é uma cena de 3 etapas, no mesmo executor do vermelho, e só entra no feed na etapa 3. Se a lesão veio de uma falta do mesmo minuto, o rival da cena é o autor da falta (o evento `foul` aponta o lesionado como `opponentId`). Quem entra assistindo no meio do jogo vê as lesões já feitas, sem cena (`catchUpReplay`).
3. **Narração** (`injuryNarration.ts`): `narrateInjury` devolve uma fala por etapa: 1 (a jogada), 2 (a queda e o jogo parado) e 3 (a linha do motor). Sorteio semeado pelo evento, evita as últimas falas da partida.
4. **Campo** (`shared/game/pitch/injury.ts`): `buildInjuryTimeline` monta a cena. Relógio fixo: etapa 1 até 2,15 s, lance em 2,4 s, etapa 2 até 4,6 s, fim em 7,2 s.
5. **Diretor** (`PitchDirector.ts`): `startInjury` / `endInjury`. Ao fim, o lesionado ganha a cruz no retrato e o time dele recomeça no terço onde foi.

## Como o lance se explica no campo

- **Ícone e legenda no ponto do lance** (`INJURY_LABELS` em `injuries.ts`): ENTRADA DURA, PISÃO NO PÉ, TRANCO, CHOQUE DE CABEÇAS, CAIU MAL, LESÃO MUSCULAR, ESTIRAMENTO, TORÇÃO.
- **Quem se machucou:** aro âmbar no retrato. O rival, quando existe, fica sem destaque (a lesão não é culpa dele). Na etapa 3, a faixa "LESIONADO" com o rosto e o nome.
- **Depois da queda:** dois companheiros vão até ele, o rival se afasta com as mãos abertas, o lesionado fica deitado, com o retrato tombado, até o fim da cena (ele não levanta nem manca na cena, por pedido do usuário em 2026-11-21).
- **Câmera:** acompanha a jogada, fecha nele e fica parada.
- Toca o mesmo apito de falta do vermelho, logo depois do lance.

## Tipos e variações

| Tipo | Variações | Cena |
|---|---|---|
| `contact` | `slide`, `stamp`, `shoulder` | carrinho por trás, pisão no pé numa dividida, tranco de ombro |
| `aerial` | `heads`, `landing` | choque de cabeças (o outro cai e levanta logo), queda mal feita depois do salto |
| `muscle` | `sprint`, `stretch`, `twist` | puxão na coxa numa arrancada, estiramento ao esticar para a bola, pé que fica preso no giro |

O goleiro lesionado tem jogada própria (`keeperMove`): um recuo de bola, ele planta o pé para chutar e a perna cede. A narração (`keeperLines`) acompanha. Replays antigos, sem `injuryKind`, leem a frase do feed (`injuryKindOf`).

## Para ver e testar

- Galeria: `#lances`, linha "🩹 Lesão" (tipo, variação, de que lado, goleiro, congelar em ms).
- `shared/game/pitch/injury.test.ts`: toda variante, nos dois lados, em todas as formações, com goleiro, nas duas entradas (fade/cut): velocidades, limites do campo, relógio.
- `shared/game/injuryNarration.test.ts`: as falas, o determinismo, o goleiro e a ligação entre cada frase do motor e o tipo dela.
- `client/src/components/game/pitch/PitchDirector.test.ts`: a cena liga e marca o lesionado.

## Para acrescentar uma variação

1. Nova entrada em `INJURY_VARIANTS` e em `INJURY_LABELS` (`injuries.ts`).
2. A cena em `injury.ts` (um movimento que termina na queda em `C`; o resto é comum).
3. As falas em `linesFor` (`injuryNarration.ts`) e a frase do motor em `INJURY_LINES` (`matchNarrative.ts`) com o tipo e a variação. Mudar o número de frases muda o sorteio e as frases do `engine-golden`: regere a referência de propósito.
4. Rodar o teste do campo e olhar a cena na galeria.

## Custo no D1

Nenhuma leitura ou gravação nova: a cena só apresenta o evento que o resultado da partida já carrega, e os campos novos (`injuryKind`, `injuryVariant`) vão dentro do mesmo JSON de eventos.
