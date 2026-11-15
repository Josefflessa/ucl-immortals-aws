# Efeitos de gol no campo ao vivo

**Data:** 2026-11-14 · **Tamanho:** M · **Estado:** proposta, nada implementado. Nada entra no jogo sem aprovação de cada animação na prévia `#animacoes`.

Pedido do usuário: efeitos de gol, "tipo como tem no FIFA, que aparece algo no campo", sem saber como seria.

## Como funciona hoje

Conferido em `client/src/components/game/match/GoalCelebration.tsx`, `MatchSimPage.tsx`, `LivePitch.tsx`, `pitchThemes.ts`, `docs/design/ANIMACOES.md` e na skill `ucl-immortals-match-engine`.

**O gol já tem uma celebração, e ela cobre o campo.**

- Quando o chute vira gol, `MatchSimPage` aplica o placar e os eventos e chama `showGoalAlert`. O `GoalCelebration` é um **overlay de tela cheia** com o título GOL, a carta de quem marcou e a de quem deu a assistência, o escudo do time e confete. O gol a favor é dourado, o gol sofrido é uma versão sóbria em vermelho.
- Durações em `GOAL_CELEBRATION_MS`: 3.600 ms a favor, 2.800 ms contra e 3.400 ms **para os dois lados no online** (os dois jogadores repetem a partida em relógios próprios, e tempos diferentes por lado os afastariam a cada gol). O overlay segura o relógio da repetição.
- Enquanto o overlay aparece, o campo ao vivo fica **suspenso** (`suspended` em `LivePitch`): a câmera volta à visão de rádio e a cena para. **Qualquer efeito no campo ficaria escondido atrás do overlay.**
- O que já existe no campo, antes do overlay: o balanço da rede (`netPath` com `bulge`), a câmera que segue o chute, o pulso do toque (`bursts`, `kick` e `flash`) e o efeito dos gramados temáticos (luz, partículas, placas de publicidade com `BoardStyle`).
- Os gramados temáticos (`pitchThemes.ts`) já têm paleta própria de placas (`boards`: fundo, borda, tinta, motivo). Quem tem o gramado o vê durante toda a partida.
- O usuário removeu o atalho de dois toques para encerrar a tela de gol (2026-11-04). O toque simples no solo ficou.
- **Franqueza:** o overlay atual já contradiz a regra 10 de `ANIMACOES.md` (sem brilho, sem desfoque, confete só no título Campeão). Ele usa gradiente radial com a cor do time, `textShadow` de brilho, um halo estático atrás da carta e raios que giram (`goal-rays`). O confete são 12 peças. Não foi mexido porque é anterior à regra, mas vale revisar junto desta ideia.

## O que o usuário imagina e o que o jogo tem

No FIFA, a graça é o **modelo do jogador comemorando** e a torcida. Aqui os jogadores são retratos em círculo e não há animação de corpo. Um efeito "de explosão e luz" é exatamente o que o usuário já rejeitou em outras telas. A saída é pensar em **movimento com função**: o que o gol faz **mudar de lugar** no campo e o que ele **conta**.

## Desenho proposto

O princípio: o gol precisa acontecer **no campo**, e o campo precisa continuar visível. Isso muda a relação com o overlay. Três caminhos:

| Opção | O que muda | Comentário |
|---|---|---|
| A. Só acrescentar ao overlay | efeito dentro do `GoalCelebration` | o campo continua escondido. Não é "algo no campo" |
| **B. Celebração de campo antes do overlay (recomendada)** | uma cena curta de 1,2 a 1,6 s no campo ao vivo, e depois o overlay, que fica mais curto e mais leve | usa a janela que já existe entre o chute e o overlay, e conta quem marcou **onde ele está** |
| C. Trocar o overlay por uma barra | o campo fica à vista e a identificação do gol vai para uma faixa | mudança grande de apresentação. O usuário aprovou o GOL em tela cheia como momento. Só com pedido explícito |

### Peças da recomendação B

Cada peça tem uma função, e cada uma é um item da prévia.

1. **Convergência.** Os retratos dos companheiros do time que marcou correm até o autor do gol e formam um grupo pequeno em volta dele. O assistente recebe uma linha fina até o autor. Função: mostra quem fez e quem deu o passe, no lugar onde o lance aconteceu. É movimento dos retratos que já existem em `LivePitch`, com a mesma suavização, sem nada novo na tela. Duração de 1,2 s. No gol sofrido, só o goleiro e o zagueiro baixam (um pequeno recuo), os outros ficam. Sóbrio e sem festa.
2. **Placas de publicidade com o gol.** Nas placas já desenhadas, o motivo passa a mostrar por 2 s a sigla do time e o placar, nas cores do `boards` do gramado equipado. Função: o placar aparece no próprio cenário, e cada gramado temático ganha o seu jeito sem asset novo. Sem piscar, sem animação de luz.
3. **Rede e câmera.** O que já existe, só revisado. A câmera segura 400 ms o enquadramento no gol antes de voltar à visão de rádio. Função: ver a bola dentro.
4. **Revisão do overlay.** Tira o halo, o texto com brilho e os raios, mantém o título, as cartas e o escudo. Confete só no gol do **título** ou da decisão (final, gol que classifica), não em todo gol. Isso é proporcional ao valor do momento (regra 4 de `ANIMACOES.md`).

Fora desta proposta, de propósito:

- **Torcida pulando, bandeiras e fogos.** Exigem arte por gramado e viram enfeite genérico.
- **Explosão de confete e luz por time** em todo gol. Contradiz a regra 10.
- **Replay curto do lance.** O motor já tem repetição própria (`PitchDirector`, `timeline`) e o lance é o mesmo que o usuário acabou de ver. Reexibir dobra o tempo da partida e pesa no online. Só se o usuário pedir.

### Cosmético escolhido pela conta

Três níveis, do mais barato ao mais caro:

| Nível | O que é | Posse nova? |
|---|---|---|
| 1. Vem junto do gramado | as placas do gol usam o `boards` do gramado equipado | não, é o que a conta já tem |
| 2. Estilo de gol | a conta escolhe a coreografia da convergência: grupo, corrida até a lateral, filete até o banco | sim, tabela de posse no molde de `user_pitches` |
| 3. Título do gol por temporada | a fonte e o fundo do título trocam por tema | sim, atravessa o passe e as fontes de temporada |

Recomendação: **entregar o nível 1** e deixar 2 e 3 para depois da aprovação das peças. Ligar posse de cosmético a uma animação que o usuário ainda não viu é o caminho mais caro de errar. O nível 1 já faz o gramado "valer mais", e vender gramado é o que a loja já faz.

### Regra de ouro do motor

Nenhum efeito pode mudar resultado, autor, consequência ou consumo de aleatoriedade (`AGENTS.md` e a skill do motor).

- O efeito nasce do `GoalMoment` e dos eventos que o motor **já decidiu** (`rg.goalAlert`, o autor e o assistente). Nada decide nada.
- **Sem `Math.random`.** Cada posição de efeito vem de uma tabela fixa ou de uma semente do índice do lance, como o confete atual (layout fixo). Teste: duas execuções do mesmo gol produzem o mesmo quadro.
- Nenhuma chamada ao gerador do motor. Vale um teste do tipo "consumo da fonte aleatória é igual com e sem efeito".
- **Duração:** a cena de campo entra **dentro** do tempo que o overlay já ocupava. No online usa uma constante única para os dois lados. Se o conjunto passar do tempo atual, aumentar a constante para os dois lados e nunca por lado.
- Online: cada tela dispara o efeito pelo mesmo evento. A diferença de relógio entre jogadores continua igual à de hoje.

### Desempenho no celular

- Só `transform` e `opacity`, no molde do `GoalCelebration` (fill-mode `both`, sem biblioteca que reaplique o estilo). Isso evita o "piscar" que já aconteceu.
- Nada de filtro, blur, `box-shadow` animado nem `mix-blend-mode`.
- A convergência move no máximo 10 retratos já existentes, sem camada nova por jogador.
- Placas: troca de texto, sem animar camada inteira.
- Conferir com a CPU reduzida do navegador (4× e 6×) e em um aparelho de entrada. Se um quadro cair, a convergência vira um corte (retratos já no grupo) sem transição.

### Reduzir movimento

Com `prefers-reduced-motion` a cena começa no estado final: o grupo já formado, a placa do gol já escrita, sem confete. A informação continua inteira em texto (o overlay segue com o autor e a assistência).

## O que mostrar em `#animacoes` para aprovar

Cada item é uma prévia isolada, desenhada a partir de um único `t`, com slider e `?s=<id>&v=<variante>&t=<ms>` (ver `docs/design/ANIMACOES.md`). O usuário aprova **cada uma**.

| Prévia | Variantes | O que ele decide |
|---|---|---|
| Convergência no campo | gol a favor, gol sofrido, gol contra, sem assistência | se a ideia de "correr até o autor" faz sentido com retratos |
| Placa de gol nas placas de publicidade | cada gramado temático (clássico, noturno, Halloween, Valhalla, Imortal) | se mostra o placar sem virar enfeite |
| Enquadramento da rede | gol de fora da área, de cabeça, pênalti | se a câmera segurar 400 ms ajuda |
| Overlay revisado, ao lado do atual | a favor, sofrido, gol decisivo (com confete) | se tirar o brilho melhora ou empobrece |
| Linha do tempo completa | 1ª cena (campo) mais o overlay, no solo e no online | a duração total e o ritmo |

Cada uma com a legenda "o que isto conta". Se alguma não tiver resposta clara, sai.

## Custo por camada

| Camada | Trabalho |
|---|---|
| shared | quase nada: a tabela fixa de posições do grupo, se ficar no `shared/game/pitch/` para ser testável. Testes de determinismo e de consumo de aleatoriedade |
| server | nenhum. A apresentação é do cliente |
| D1 | nenhuma no nível 1. Níveis 2 e 3 pedem tabela de posse |
| cliente | prévia em `components/motion/` registrada em `MotionPreviewPage`, depois integração em `LivePitch` (convergência, placas) e `GoalCelebration` (revisão), medições de desempenho |
| arte | nenhuma no nível 1. Nível 2 pede ícones das coreografias, nível 3 pede título por tema e passa por aprovação |

## Riscos

- **Mexer em `LivePitch`:** são cerca de 1.950 linhas e várias rodadas de ajuste fino da bola, com preferência explícita do usuário por trajetórias estáveis (memória de 2026-10-29 a 2026-10-31). A convergência mexe nos mesmos retratos que a bola segue. Isolar numa camada que só roda **depois** do `Timeline.cut` do gol, nunca durante o lance.
- **Tempo do jogo:** alongar o momento do gol dilata a partida, sobretudo no online, onde tudo é em tempo real. Manter o total atual.
- **Excesso:** a ideia mais fácil de desandar para enfeite. O corte é a regra 10: se a pessoa não percebe o que a animação contou, ela sai.
- **Compatibilidade com as cenas de lance** (cartão vermelho, pênalti): o gol de pênalti e o gol depois de lance de cartão passam pelo mesmo `showGoalAlert`. Conferir os dois nas prévias de `#lances`.
- **Duplicação:** o usuário já tem um GOL de tela cheia e talvez ache que "efeito de gol" já existe. A conversa útil é sobre o que falta (o campo), não sobre trocar o que há.

## Perguntas para o usuário

1. A convergência dos retratos até o autor é o que ele imaginava ao dizer "aparecer algo no campo"? Se pensou em torcida, fogos ou luz, vale dizer agora.
2. Aceita o overlay mais leve (sem brilho e raios, confete só em gol decisivo)?
3. Gramado temático mudar a placa do gol é suficiente como "cosmético", ou ele quer escolher o estilo de comemoração à parte (nível 2)?
4. Replay curto do lance fica de fora?
5. Pode mostrar as cinco prévias em `#animacoes` antes de qualquer integração?
