# Repertório de lances animados
**Atualizado:** 2026-10-29 · **Status:** catálogo implementado; integração do replay aprimorada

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
- O encerramento da cena preserva a consequência registrada, como escanteio após uma defesa. Em disputas de pênaltis, o resultado do chute e sua forma visual são compartilhados entre animação e narração.
- Lances épicos recebem uma janela de câmera lenta de 1,9 s ou mais na finalização; o tempo aumenta quando a trajetória exigir mais voo. Lances comuns mantêm os limites de velocidade de passe e chute.

## Direção de qualidade física

- Na posse, a bola acompanha o portador junto à circunferência do rosto/marcador, com um pequeno espaço visível. A condução comum gira muito lentamente em direção à orientação do portador, limitada a 0,08 rad/s, e a contenção limita a deriva tangencial residual. Quando o próximo toque do mesmo jogador é conhecido, a apresentação calcula a trajetória de saída em janelas progressivas (para não confundir um passe lento com o lado de chegada) e faz um único alinhamento calmo até esse ponto da circunferência, limitado a 0,55 rad/s; a bola deve sair daquele ponto, sem avanço radial ou correção brusca no contato.
- Em recepções, só o próximo toque registrado na timeline pode atrair visualmente a bola. Uma única correção temporal de 360 ms aproxima a bola do retrato e fixa o lado de chegada a partir do ponto real de contato na timeline, usando a trajetória atual como fallback quando o contato cai no centro do retrato; se a trajetória continua por dentro do retrato, a bola fica na borda próxima em vez de reaparecer no lado oposto. Ao mudar de voo para posse, a posição no contato é preservada e o giro controlado começa aos poucos. Não empilhe uma segunda mola sobre essa correção. O ajuste não cria contato nem altera ponto, autor ou tempo do evento.
- Em um toque que muda a direção da bola, prepare a circunferência para coincidir com a direção real da trajetória depois do toque. A rotação começa assim que a saída fica conhecida, segue um arco contínuo e chega ao contato alinhada. Em um chute direto sem janela suficiente de preparação, a correção de contato se distribui suavemente por 180 ms; não derive o ponto de saída apenas da orientação do jogador nem corrija um erro grande em um único quadro.
- Na interceptação, a coreografia mostra o adversário com a bola, um passe que atravessa a linha e a corrida de antecipação; o interceptador domina a bola no ponto do corte e continua dali. Não reposicione a bola diretamente nos pés nem crie um toque instantâneo.
- Em escanteios, o cobrador espera a 2,9–3,4 m da bola durante a preparação, sem invadir o retrato nem deixá-la isolada, e só se aproxima no run-up que antecede a cobrança registrada; no escanteio curto, quem espera no ponto é o ajudante, e no olímpico é o finalizador.
- Em voo livre, um filtro visual curto e simétrico suaviza mudanças de velocidade entre keyframes; ele desaparece gradualmente até cada toque registrado e nunca altera a amostra esportiva. O rastro é amostrado por idade em milissegundos, não por quantidade de quadros.
- No rebote, a trajetória horizontal mantém direção e velocidade contínuas no impacto com o gramado; a altura faz um arco de queda e uma quicada baixa, e a recepção acontece depois da quicada sem reiniciar ou acelerar a bola de forma artificial.
- Ao iniciar uma nova cena, offsets e velocidades visuais da bola são reiniciados para que uma posse ou finalização anterior não contamine a jogada seguinte.
- O primeiro toque da cena identifica quem começa com a bola. Bola parada permanece sem portador até a cobrança.
- Condução e drible mantêm a bola próxima e estável, com giro angular lento e sem oscilação lateral ou avanço radial; passe e cruzamento saem do último ponto de contato, viajam com velocidade limitada e chegam ao receptor antes do domínio.
- Bolas aéreas usam arco parabólico entre as alturas inicial e final. Em voo livre, a trajetória não é repelida nem atraída por retratos próximos; o desenho visual só compensa o tamanho do retrato no contato registrado, sem alterar resultado, autoria ou eventos do motor.
- A auditoria deve cobrir contato, velocidade, trajetória, último toque, posse no início da cena e coerência de lado/resultado para as combinações existentes.

## Ferramentas de desenvolvimento

- `#lances` abre a galeria de variações e desfechos.
- `#partida?lance=<tipo>/<variação>/<desfecho>` força uma combinação na partida de desenvolvimento, incluindo disputas interrompidas.
- `shared/game/pitch/audit.test.ts` contém a auditoria completa das combinações e é opt-in via `AUDIT=1`. O tempo varia com a máquina; nesta revisão local, a execução completa levou cerca de 19 minutos.

## Critérios para novas variações

- A jogada deve respeitar os participantes, o último toque, o lado do ataque e a consequência do resultado.
- A trajetória e o movimento precisam permanecer dentro dos limites físicos definidos no sistema.
- A narração deve usar os mesmos atores e descrever exatamente o que a coreografia mostra.
- A combinação deve estar disponível na galeria e no harness de partida para inspeção completa.

## Fora do escopo

VAR, mudança de resultado pela animação, eventos esportivos inventados pela apresentação e assinatura de jogada exclusiva por jogador.
