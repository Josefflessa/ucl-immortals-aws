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

- A bola fica fora da superfície visível dos retratos, com um pequeno espaço, na posse e nos contatos; não deve aparecer dentro da foto quando passa por um jogador, em cabeçadas, chutes, defesas ou recepções. Na posse, acompanha a circunferência do portador também na entrada da cena e durante mudanças de direção.
- Em recepções, a correção visual entre o ponto de chegada da trajetória e a borda do retrato começa suavemente até 220 ms antes do toque. O instante de posse não deve reposicionar a bola de uma vez; a antecipação é só apresentação e mantém intacto o ponto, autor e tempo do toque.
- O primeiro toque da cena identifica quem começa com a bola. Bola parada permanece sem portador até a cobrança.
- Condução e drible mantêm uma distância controlada ao ritmo da passada; passe e cruzamento saem do último toque, viajam com velocidade limitada e chegam ao receptor antes do domínio.
- Bolas aéreas usam arco parabólico entre as alturas inicial e final. O desenho visual pode compensar o tamanho do retrato, mas não altera o resultado, a autoria nem os eventos do motor.
- A auditoria deve cobrir contato, velocidade, trajetória, último toque, posse no início da cena e coerência de lado/resultado para as combinações existentes.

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
