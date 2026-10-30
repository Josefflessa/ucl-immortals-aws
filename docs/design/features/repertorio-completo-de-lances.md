# Repertório de lances animados
**Atualizado:** 2026-10-30 · **Status:** catálogo implementado; integração do replay aprimorada

## Catálogo atual

O jogo registra 13 tipos de jogada e 117 variações em `shared/game/playVariants.ts`:

- Ataques: cruzamento (16), passe em profundidade (13), drible (16), chute de longe (12) e contra-ataque (10).
- Bolas paradas: escanteio (11), falta (10) e pênalti em jogo (8).
- Jogadas especiais: gol contra (4), falha do goleiro (4), desvio (4), chute espetacular (4) e bola na trave (5).

Os desfechos têm repertórios separados: 12 formas de gol, 9 de defesa, 10 de erro e 5 de disputa interrompida. Dez variações e três desfechos são reservados aos lances épicos. Cartões vermelhos usam outro catálogo, com 6 tipos e 14 variações.

## Como a apresentação funciona

- O motor continua responsável pelo resultado, autores e assistências. A apresentação escolhe apenas uma forma válida de mostrar cada resultado.
- A escolha é determinada pelo evento da partida. Narração, campo e replay usam a mesma variação e finalização.
- Cada cena tem preparação, tentativa e revelação. O tempo do lance, as linhas da narração e a trajetória da bola compartilham o relógio da cena.
- As rotinas são coreografias por keyframes, com movimentos limitados por velocidade e trajetórias de bola controladas. Os 117 registros reutilizam roteiros-base e ramificações; não são 117 animações independentes.
- Lances do mesmo minuto que pedem cena própria são reproduzidos em sequência. O placar é atualizado na revelação de cada gol.
- Gols, defesas, chutes para fora e expulsões sempre ganham cena. Desarmes (o motor registra uns 5–6 por jogo) só ganham cena quando `duelSceneIndices` os escolhe: no máximo 2 por partida, 30% de chance cada, a pelo menos 6 minutos de qualquer outra cena, sorteados pela semente do evento (média de ~0,8 por jogo). Os demais não aparecem na tela (nem aviso no campo, nem no feed): só contam na nota do desarmador e do atacante. O harness `#partida?lance=…` com desfecho de desarme sempre mostra a cena.
- O encerramento da cena preserva a consequência registrada, como escanteio após uma defesa. Em disputas de pênaltis, o resultado do chute e sua forma visual são compartilhados entre animação e narração.
- Lances épicos recebem uma janela de câmera lenta de 1,9 s ou mais na finalização; o tempo aumenta quando a trajetória exigir mais voo. Lances comuns mantêm os limites de velocidade de passe e chute.

## Direção de qualidade física

- Na posse, a bola acompanha o portador junto à circunferência do rosto/marcador, com um pequeno espaço visível; ela não pode atravessar nem ficar centrada sobre o jogador, inclusive na entrada da cena e durante uma mudança de direção.
- O primeiro toque da cena identifica quem começa com a bola. Bola parada permanece sem portador até a cobrança.
- Condução e drible mantêm uma distância controlada ao ritmo da passada; passe e cruzamento saem do último toque, viajam com velocidade limitada e chegam ao receptor antes do domínio.
- Bolas aéreas usam arco parabólico entre as alturas inicial e final. O desenho visual pode compensar o tamanho do retrato, mas não altera o resultado, a autoria nem os eventos do motor.
- A auditoria deve cobrir contato, velocidade, trajetória, último toque, posse no início da cena e coerência de lado/resultado para as combinações existentes.

### Bola desenhada (desde 2026-10-30)

A timeline dá a trajetória real da bola em metros. Os retratos têm tamanho fixo na tela: com o zoom do jogo, o raio de um retrato mais o da bola chega a ~3 m de campo. `shared/game/pitch/ballPath.ts` planeja, uma vez por lance, onde a bola é **desenhada**, sem molas nem correções por quadro.

- **Camada:** no chão (abaixo de 2,4 m) a bola passa **por baixo** dos retratos, como entre os pés do jogador; alta no ar, passa por cima (`LivePitch`, `BALL_OVER_PORTRAITS_M`). Ela nunca aparece desenhada em cima de um jogador.
- **Passe e chute em linha reta:** a bola sai da borda do retrato no sentido em que vai e chega na borda pelo lado de onde vem, seguindo a trajetória real, sem curvas laterais (sem zigue-zague). Num trecho que termina num jogador, ela vai em **velocidade constante** e não desacelera ao chegar. Pode esperar até 300 ms no pé de quem passa ou no ponto onde é recebida; se espera no meio do caminho (na marca antes de uma cobrança), segue a trajetória real.
- **Posse:** a bola está perto do jogador (até 2,6 m) e anda com ele (velocidade relativa abaixo de 6 m/s). Fica na borda, na frente da corrida, com um leve vai e vem da passada. Ela gira com o jogador (devagar se ele anda, até ~200°/s se corre). Ao receber e ao soltar, vai do lado de chegada à frente, e da frente ao lado de saída: contornando a borda quando a diferença é pequena (até 60°), **por baixo do retrato** quando é maior. Nunca dá a volta por fora. Essa travessia acontece na velocidade da bola (`inMs`/`outMs`, de 140 a 360 ms). Com menos de 250 ms de condução, é um toque direto, sem parar.
- **Toque de primeira do próprio time** (cabeceio, voleio, desvio para o companheiro): o toque dura um instante (120 a 320 ms, conforme a velocidade) e a bola atravessa o jogador, sem parar e sem aparecer dominada. Só se alonga enquanto a bola está ao alcance dele.
- **Bloqueio, desvio e defesa (adversário):** a bola **raspa na borda** de quem toca, no ponto entre o lado de onde vem e o lado para onde vai: no flanco num desvio, na frente num bloqueio. O zagueiro se joga na linha do chute com um bote (`lunge`). No desvio, o instante do toque é calculado para a bola perder ~20% da velocidade depois de bater, nunca acelerar.
- **Desarme:** a bola tomada do pé de quem conduz sai direto da borda dele, sem raspão no defensor. No "tackle", o defensor dá o bote e sai conduzindo a bola para a lateral. Um toque de mais de 3,2 m (bote, carrinho) não puxa a bola para o retrato: ela só passa a ser dele quando chega perto. A troca entre dois jogadores dura pelo menos 160 ms.
- **Bola parada** (escanteio, falta, pênalti, cobrança da disputa): a bola fica na marca até a cobrança. No escanteio, a marca fica dentro do quarto de círculo, a ~0,6 m da quina. O batedor espera **atrás da bola**, fora do campo (`cornerWait` em `plays.ts`; colado nela nas variações cobradas na hora), e corre direto para ela, sem rodar em volta. O retrato dele nunca cobre a bola.
- **Jogadores:** desenhados com média ponderada de ±150 ms da timeline (`PLAYER_SMOOTHING`), a mesma usada pelo plano da bola.
- **Cobertura:** `shared/game/pitch/ballPath.test.ts` cobre todas as combinações: sem salto entre quadros, bola na borda (ou por baixo) na posse, chegada no ritmo do passe, cabeceio de primeira sem parar, bola na quina e batedor sem rodar no escanteio, batedor sem cobrir a bola parada.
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
