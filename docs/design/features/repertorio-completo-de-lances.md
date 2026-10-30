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

A timeline dá a trajetória real da bola em metros. Os retratos têm tamanho fixo na tela, então a bola "no pé" ficaria dentro do retrato. `shared/game/pitch/ballPath.ts` planeja, uma vez por lance, onde a bola é **desenhada**. Não há molas nem correções por quadro: cada instante do lance tem uma única posição.

- **Posse:** a bola está perto do jogador (até 2,6 m) e anda com ele (velocidade relativa abaixo de 6 m/s). Fica na borda do retrato, com um leve vai e vem no ritmo da passada (até 0,16 m a cada 1,9 m corridos). Recebida para ser conduzida, a bola chega pelo lado do jogador (nunca por trás) e gira até a frente, devagar se ele anda e até ~200°/s se ele corre. Na saída gira no máximo 90°: o resto da mudança de direção é a curva do passe. Recebida e tocada logo (menos de 420 ms), fica parada num ponto da borda entre o lado de chegada e o de saída, sem chicotear em volta dele. A posse começa no instante do toque (sem "limbo" antes do contorno branco) quando a bola já está ao alcance. Toques seguidos do mesmo jogador com a bola ao alcance formam uma posse só. Posse de menos de 100 ms vira um toque.
- **Em viagem:** a bola segue a trajetória real, curvada para sair da borda de um retrato e chegar na borda do próximo. A curva é distribuída pelos primeiros e últimos 10 m percorridos. Quando o trecho termina num jogador (passe, cruzamento, recepção, defesa do goleiro), a bola percorre esse caminho em **velocidade constante**: sai e chega no mesmo ritmo, sem desacelerar perto de quem recebe. Pode esperar até 300 ms no pé de quem passa ou no ponto onde é recebida. Se a bola fica parada no meio do caminho (por exemplo, na marca antes da cobrança), o trecho segue a trajetória real. Na troca entre dois jogadores (passe ou desarme), a transição dura pelo menos 160 ms; com a bola quase parada (disputa), a passagem de uma borda à outra é uniforme. Um toque de mais de 3,2 m (bote, carrinho) não puxa a bola para o retrato: ela só passa a ser dele quando chega perto.
- **De primeira** (cabeceio, voleio, chute de primeira): a bola só encosta na borda, no ponto entre o lado de onde vem e o lado para onde vai. Ela não aparece dominada. Como o trecho até o toque vai em velocidade constante, a bola não fica pendurada esperando o contato quando o roteiro a faz chegar antes.
- **Bola parada** (escanteio, falta, pênalti, cobrança da disputa): a bola fica na marca até a cobrança. No escanteio, a marca fica dentro do quarto de círculo, a ~0,6 m da quina (`plays.ts`). O retrato do batedor contorna a bola e termina atrás dela, no lado do chute, sem nunca cobri-la. A espera é medida com amostragem exata logo antes do chute.
- **Jogadores:** desenhados com média ponderada de ±150 ms da timeline (`PLAYER_SMOOTHING`), a mesma usada pelo plano da bola.
- **Cobertura:** `shared/game/pitch/ballPath.test.ts` cobre todas as combinações. Ele verifica que não há salto entre quadros, que a bola fica na borda durante a posse e ao sair/chegar, que o cabeceio de cruzamento é de primeira e sem espera, e que o batedor não cobre a bola parada.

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
