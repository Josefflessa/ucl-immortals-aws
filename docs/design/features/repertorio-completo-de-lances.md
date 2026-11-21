# Repertório de lances animados
**Atualizado:** 2026-11-21 · **Status:** catálogo implementado; integração do replay aprimorada

## Catálogo atual

O jogo registra 13 tipos de jogada e 123 variações em `shared/game/playVariants.ts`:

- Ataques: cruzamento (16), passe em profundidade (15), drible (17), chute de longe (14) e contra-ataque (11).
- Bolas paradas: escanteio (11), falta (10) e pênalti em jogo (8).
- Jogadas especiais: gol contra (4), falha do goleiro (4), desvio (4), chute espetacular (4) e bola na trave (5).

Os desfechos têm repertórios separados: 12 formas de gol, 9 de defesa, 10 de erro e 5 de disputa interrompida. Doze variações e três desfechos são reservados aos lances épicos. Cartões vermelhos usam outro catálogo, com 6 tipos e 14 variações, e lesões têm o seu, com 3 tipos e 8 variações (mais a jogada do goleiro): veja `docs/LESAO_AO_VIVO.md`.

- **Adicionadas em 2026-10-31:** passe em profundidade vindo da ponta (`through/wing`) e do meio-espaço (`through/halfspace`); recuo da linha de fundo para o chute da entrada da área (`longrange/pullback`); contra-ataque com passe rasteiro no corredor (`counter/ground`); e dois épicos: a lambreta (`dribble/rainbow`), em que a bola sobe por trás, por cima do marcador, e é finalizada de primeira, e o voleio de fora da área (`longrange/volley`), em que a bola alta é batida no ar, sem dominar. O peso de cada épico no sorteio segue o drible ou o chute de longe do jogador (`epicPlays.ts`).

## Como a apresentação funciona

- O motor continua responsável pelo resultado, autores e assistências. A apresentação escolhe apenas uma forma válida de mostrar cada resultado.
- A escolha é determinada pelo evento da partida. Narração, campo e replay usam a mesma variação e finalização.
- Cada cena tem preparação, tentativa e revelação. O tempo do lance, as linhas da narração e a trajetória da bola compartilham o relógio da cena.
- As rotinas são coreografias por keyframes, com movimentos limitados por velocidade e trajetórias de bola controladas. Os 123 registros reutilizam roteiros-base e ramificações; não são 117 animações independentes.
- Lances do mesmo minuto que pedem cena própria são reproduzidos em sequência. O placar é atualizado na revelação de cada gol.
- Gols, defesas, chutes para fora, expulsões e lesões sempre ganham cena. Desarmes (o motor registra uns 5–6 por jogo) só ganham cena quando `duelSceneIndices` os escolhe: no máximo 2 por partida, 30% de chance cada, a pelo menos 6 minutos de qualquer outra cena, sorteados pela semente do evento (média de ~0,8 por jogo). Os demais não aparecem na tela (nem aviso no campo, nem no feed): só contam na nota do desarmador e do atacante. O harness `#partida?lance=…` com desfecho de desarme sempre mostra a cena.
- O encerramento da cena preserva a consequência registrada, como escanteio após uma defesa. Em disputas de pênaltis, o resultado do chute e sua forma visual são compartilhados entre animação e narração.
- Lances épicos recebem uma janela de câmera lenta de 1,9 s ou mais na finalização; o tempo aumenta quando a trajetória exigir mais voo. Lances comuns mantêm os limites de velocidade de passe e chute.
- O campo congela enquanto está coberto pela tela de gol, durante a pausa do usuário ou após o apito final. As prévias preservam os motivos de partícula em um quadro estático, sem overscan nem camada SVG decorativa duplicada; no campo ao vivo, o espaço de overscan acompanha o deslocamento máximo de cada efeito.

## Direção de qualidade física

- Na posse, a bola acompanha o portador junto à circunferência do rosto/marcador, com um pequeno espaço visível; ela não pode atravessar nem ficar centrada sobre o jogador, inclusive na entrada da cena e durante uma mudança de direção.
- O primeiro toque da cena identifica quem começa com a bola. Bola parada permanece sem portador até a cobrança.
- Condução e drible mantêm uma distância controlada ao ritmo da passada; passe e cruzamento saem do último toque, viajam com velocidade limitada e chegam ao receptor antes do domínio.
- Bolas aéreas usam arco parabólico entre as alturas inicial e final. O desenho visual pode compensar o tamanho do retrato, mas não altera o resultado, a autoria nem os eventos do motor.
- A auditoria deve cobrir contato, velocidade, trajetória, último toque, posse no início da cena e coerência de lado/resultado para as combinações existentes.

### Bola desenhada (desde 2026-10-30)

A timeline dá a trajetória real da bola em metros. Os retratos têm tamanho fixo na tela: com o zoom do jogo, o raio de um retrato mais o da bola chega a ~3 m de campo. `shared/game/pitch/ballPath.ts` planeja, uma vez por lance, onde a bola é **desenhada**, sem molas nem correções por quadro.

- **Camada:** a bola fica sempre por cima de todos os jogadores (pedido do usuário, 2026-10-30). Na posse ela nunca entra no retrato: fica grudada na borda.
- **Começo do lance (corrigido em 2026-10-31):** a cena é reposicionada num instante (`Timeline.cut`: no fim do corte escuro, ou em 1 ms na entrada por fade vinda do rádio). Nem a suavização dos jogadores (`smoothingTime`) nem o plano da bola atravessam esse instante: antes, o plano espalhava o salto das posições do rádio para as do lance, e a bola cruzava o campo nos primeiros ~180 ms.
- **Passe e chute em linha reta:** a bola vai em linha reta de uma borda de retrato à outra. A diferença lateral entre a trajetória real e as bordas é repartida por todo o trajeto (`steadyPace`); só o deslocamento do retrato de quem toca, causado por rótulos, se solta nos primeiros 10 m (`LEAVE_D`), para a bola em voo não seguir o retrato dele. Num trecho que termina num jogador, ela vai em **velocidade constante** e não desacelera ao chegar. Pode esperar até 300 ms no pé de quem passa ou no ponto onde é recebida; se espera no meio do caminho (na marca antes de uma cobrança), segue a trajetória real.
- **Posse (pedido do usuário, 2026-10-30; recepção refeita em 2026-10-31):** ao chegar no jogador, a bola **encosta na borda e gruda**. Quando precisa contornar o retrato (passe que chega por trás ou de lado), ela chega **tangente à borda**, até ~65° adiante do lado de onde vem (`TANGENT_MAX`, além dos primeiros ~25° `TANGENT_FREE`). O passe continua reto, só mirando de lado. Em seguida a bola segue rolando pela borda e desacelera até a frente da corrida (`slideIn`), sem parar na borda. Na saída, o movimento é o inverso: acelera até o lado do passe (`slideOut`) e sai sem arrancar do zero. Antes a bola parava na borda, contornava até ~170° num "U" e parava de novo antes do passe. Durante a condução ela **desliza pela borda** até a frente da corrida e acompanha o jogador quando ele vira (devagar se ele anda, até ~200°/s se corre). Antes do passe ou chute, desliza até o lado de saída. Nunca passa por baixo do jogador. O deslize vai no máximo a ~250°/s (`SLIDE_RATE`). O sentido de cada deslize é fixado no plano, para não trocar de lado numa meia-volta. Recebida e tocada logo (sem tempo de condução), cada ponta fica com sua parte da tangente, e o resto desliza em ritmo constante. O que não cabe nesse tempo vira mira do passe, sempre em linha reta. Bola acima de 1 m (na altura da cabeça) nunca conta como posse. Também há um leve vai e vem da passada.
- **Toque de primeira** (cabeceio, voleio, passe de primeira, ajeitada, desvio, bloqueio, defesa): sem domínio e sem deslize. A bola chega reta pela própria trajetória, é tocada no ponto real do contato (passando por cima do retrato nesse instante) e sai reta para o novo destino. Uma posse de menos de 0,4 s (`QUICK_TOUCH_MS`) também conta como toque de primeira. Quando o roteiro deixa a bola parada um instante antes do toque, a espera é distribuída no voo de chegada (até 450 ms), e a bola chega em movimento exatamente na hora do toque.
- **Bloqueio e desvio:** o zagueiro se joga na linha do chute com um bote (`lunge`). No desvio, o instante do toque é calculado para a bola perder ~20% da velocidade depois de bater, nunca acelerar. Nenhum toque de primeira entorta a trajetória antes do contato.
- **Desarme:** a bola tomada do pé de quem conduz sai direto da borda dele, sem raspão no defensor. No "tackle", o defensor dá o bote e sai conduzindo a bola para a lateral. Um toque de mais de 3,2 m (bote, carrinho) não puxa a bola para o retrato: ela só passa a ser dele quando chega perto. A troca entre dois jogadores dura pelo menos 160 ms.
- **Contorno branco (2026-11-10):** `ringAt(plan, touches, t)` em `ballPath.ts` é a única fonte: segue o último `Touch` em ou antes de `t`, mantém o passador durante o voo e só troca no contato registrado. Não usa fases visuais que começam antes do toque, proximidade, retenção local ou estado do chute. Em bola parada e pênalti, destaca o primeiro tocador desde a abertura até o contato. A cena não escolhe o jogador por conta própria.
- **Pulsos nos rebotes (2026-11-10):** o pulso de chute/defesa fica no ponto e na altura do `Beat` que o gerou; um frame que chega mais de 100 ms depois descarta o pulso antigo, em vez de desenhá-lo na posição atual da bola.
- **Rebote:** o goleiro espalma a bola para o lado de onde vem o chutador (5 a 5,6 m à frente do gol), a no máximo 6 m dele, e a bola rola até o pé dele durante a corrida (sem ficar parada). O finalizador bate de primeira na maioria dos rebotes; em alguns, domina antes do chute. As duas cenas mantêm a bola ao alcance no contato. `parryIntoBox(..., chaser)`.
- **Assistência do goleiro (2026-11-09):** o goleiro só pode ser creditado com assistência em contra-ataque, que é o lançamento dele (raro). Em qualquer outro gol o sorteio dele vira "sem assistência" (`pickWeightedAssister`, sem mudar o consumo de aleatoriedade). A narração, vendo o goleiro como assistente de um contra-ataque, força a variação `keeper` (só existe assim, o sorteio comum nunca a escolhe), nunca com desfecho de rebote, e o goleiro aparece servindo: chuta de dentro da área, a bola leva uns 3 s de voo (esticamento da jogada até 3,5x) e o atacante finaliza de dentro da área.
- **Desarme (2026-11-09):** antes do bote o defensor se aproxima do lado do gol e se encaixa no portador (a leitura), depois dá o bote (carrinho, desarme limpo ou interceptação), e a bola passa a ser de quem ganhou. Quando dois jogadores estão a menos de 3,5 m, a troca de posse leva ao menos 300 ms (`TAKEN_FREE_MS`), então a bola desliza até o novo dono em vez de saltar (testado em `ballPath.test.ts`). O motor nunca registra falta dentro de um desarme (a falta é outro evento), então não existe "desarme com falta" como cena: o que se distingue é o desarme limpo, o carrinho, a interceptação, o cabeceio e a saída do goleiro.
- **Narração de duelos e interceptações:** a tentativa descreve o gesto defensivo escolhido (bote, carrinho, corte, disputa aérea ou saída do goleiro), sem anunciar chute. A revelação segue o tempo do contato visível, e não um tempo de voo de chute. Em uma roubada durante a saída, a chamada de abertura descreve a pressão; o corte recebe um efeito e é narrado no `step` no mesmo instante da timeline, identificando quem intercepta e quem perde a bola.
- **Desarme e interceptação animados:** o desarme alterna entre bote e corte em pé quando o defensor consegue chegar ao ponto do toque no prazo da cena; se estiver longe, fica com o bote. A interceptação alterna entre antecipar e amortecer a bola para sair controlando, ou dar o bote, desviar a bola e recolhê-la ao virar. A posse e o contorno branco só passam ao defensor no contato encenado.
- **Rebotes:** cada beat de chute coincide com o ponto da bola e deixa o finalizador ao alcance. A checagem da bola desenhada inclui smoothing de jogadores, dois lados e várias sementes para rebotes e defesas duplas; o diagnóstico visual também reproduz câmera, retratos e rótulos.
- **Bola parada** (escanteio, falta, pênalti, cobrança da disputa): a bola fica na marca até a cobrança. No escanteio, a marca fica dentro do quarto de círculo, a ~0,6 m da quina. O batedor espera **ao lado da bola**, nivelado com ela sobre a linha lateral, na direção do meio-campo (`cornerSide`/`cornerWait` em `plays.ts`), e corre de lado até ela. Atrás da bola, fora do campo, o retrato dele ficava cortado pela borda da imagem. Uma trava que prendia retratos dentro da imagem foi descartada, porque fazia o batedor acompanhar o zoom da finalização. Ele nunca roda em volta da bola nem a cobre.
- **Velocidade dos passes (2026-10-30):** a base é `BALL_SPEED` = 24 m/s no passe e 28 m/s no lançamento (`motion.ts`), com 80 ms de folga para o toque (`PASS_SLACK_MS`). Na preparação, o passador segura a bola um instante a mais em vez de o passe se arrastar para preencher o tempo, e o receptor chega em ritmo uniforme, para a bola não frear no fim. Nas combinações, a maioria dos passes fica entre 18 e 27 m/s. Abaixo disso só ficam lances épicos em câmera lenta e alguns toques curtos.
- **Lateral:** o cobrador pega a bola na altura do peito (1,3 m), sem erguê-la alto, e arremessa num arco baixo (0,5 m) a ~19 m/s, em ritmo uniforme até o receptor.
- **Rastro:** os três fantasmas ficam sobre o caminho da bola na tela, a 28, 56 e 84 ms atrás dela (por tempo, não por quadro). O rastro recomeça a cada toque e some enquanto a bola está com alguém, então nunca aponta para a direção de antes do toque.
- **Jogadores:** desenhados com média ponderada de ±150 ms da timeline (`PLAYER_SMOOTHING`), a mesma usada pelo plano da bola, sem atravessar o corte da cena.
- **Cobertura:** `shared/game/pitch/plays.test.ts` cobre as coreografias em ambos os lados e estilos. `shared/game/pitch/ballPath.test.ts` cobre todas as combinações base e rebotes/defesas duplas em várias sementes: sem salto entre quadros, começo do lance sem bola nem retratos atravessando o campo (fade e corte), recepção sem meia-volta no retrato, bola na borda na posse, chegada no ritmo do passe, cabeceio de primeira sem parar, bola na quina e batedor sem rodar no escanteio, batedor sem cobrir a bola parada.
- **Diagnóstico visual:** as ferramentas da skill do motor desenham a trajetória quadro a quadro com a câmera, os tamanhos e os rótulos do jogo (`tools/ball-viz-real.test.ts.txt`). Use-as antes de concluir uma mudança de movimento.

## Ferramentas de desenvolvimento

- `#lances` abre a galeria de variações e desfechos.
- `#partida?lance=<tipo>/<variação>/<desfecho>` força uma combinação na partida de desenvolvimento, incluindo disputas interrompidas.
- `shared/game/pitch/audit.test.ts` contém a auditoria completa das combinações. Ela é opt-in via `AUDIT=1` e leva cerca de 2 minutos neste ambiente.

## Critérios para novas variações

- A jogada deve respeitar os participantes, o último toque, o lado do ataque e a consequência do resultado.
- A trajetória e o movimento precisam permanecer dentro dos limites físicos definidos no sistema.
- A narração deve usar os mesmos atores e descrever exatamente o que a coreografia mostra.
- A combinação deve estar disponível na galeria e no harness de partida para inspeção completa.

## Fora do escopo

VAR, mudança de resultado pela animação, eventos esportivos inventados pela apresentação e assinatura de jogada exclusiva por jogador.
