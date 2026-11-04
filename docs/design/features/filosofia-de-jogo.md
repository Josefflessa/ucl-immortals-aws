# Filosofia de Jogo

Cada técnico tem uma filosofia (Posse, Pressão, Ferrolho…). Dentro da competição, o jogador libera os
nós da filosofia do seu técnico com **pontos de filosofia**, ganhos jogando: 1 por partida, 2 por
vitória. Os créditos ficam para a loja, os projetos e o Prime. A árvore começa vazia e acaba junto
com a competição; nada vai para a conta.

### Pontos de filosofia

- **Ganho:** `applyPostMatchCardProgress` soma 1 (ou 2 na vitória, inclusive nos pênaltis) em
  `philosophyRaw`, uma vez por partida (`philosophyMatchIds`), só para times humanos.
- **Ajuste por formato:** no início da competição o time grava `philosophyScale` =
  jogos de uma campanha completa em Liga + mata-mata ÷ jogos de uma campanha completa no formato
  escolhido (`expectedCampaignGames`). A liga de 38 rodadas rende menos por jogo; o mata-mata direto,
  mais. Assim uma campanha completa vale cerca de 17 jogos de referência em qualquer formato (Liga + mata-mata padrão: 8 rodadas, playoff, oitavas, quartas e semis em ida e volta, final única).
- **Saldo:** `philosophyPoints(team)` = ganhos × escala (arredondado para baixo) − custo dos nós
  já liberados. Nada é gasto de verdade; o saldo é sempre recalculado.
- **Referência:** uma campanha que chega às quartas em Liga + mata-mata rende uns 20 a 22 pontos; o campeão, perto de 27. O caminho mínimo
  até a Doutrina custa 13, e a árvore inteira, 32.

Os nós **não dão características**. Eles melhoram as regras das características que as cartas já
têm (deltas sobre a regra base) ou combinam duas ou mais delas. Tudo só vale com o técnico que tem
aquela árvore no comando.

## Estrutura de uma filosofia

| Peça | Quantidade | Custo | Regra de compra |
|---|---|---|---|
| Princípio (uma característica) | 3 linhas × 3 níveis | 1 / 2 / 3 | o nível anterior da mesma linha |
| Conexão (combo entre linhas) | 3, uma por par de linhas | 3 | o nível 1 das duas linhas |
| Doutrina (identidade da filosofia) | 1 | 5 | 2 das 3 Conexões |

A filosofia completa custa 32 pontos, mais do que uma campanha rende, então o jogador escolhe um caminho.

A **Assinatura** é do técnico, não da filosofia: o Técnico Prime a liga e ela vale o tempo todo, sem
condição de placar ou fase. O Prime também continua aumentando o bônus base e a habilidade.

## Filosofias e técnicos

| Filosofia | Linhas | Conexões | Doutrina | Técnico |
|---|---|---|---|---|
| Posse | Criação, Ocupação, Circulação | Terceiro Homem, Rotação, Rede de Passes | Posse Total | Pep Guardiola |
| Pressão | Finalização, Intensidade, Transição | Fome Coletiva, Reação Imediata, Tabela | Asfixia | Jürgen Klopp |
| Ferrolho | Sacrifício, Coesão, Malandragem | Muro, Família, Catimba | Ferrolho Total | José Mourinho |
| Galáctica | Craques, Holofote, Ambição | Vitrine, Patrocínio, Camisa 10 | Constelação | Zinedine Zidane |
| Gestão | Banco, Vestiário, Mentalidade | Casa Cheia, Voz do Vestiário, Elenco Fundo | Vestiário Unido | Carlo Ancelotti |
| Formação | Base, Garimpo, Recuperação | Joia Rara, Segunda Chance, Escola de Base | Celeiro de Craques | Arsène Wenger |
| Dinastia Vencedora | Liderança, Mentalidade, Legado | Legado Vencedor, Sucessão Vencedora, Liderança Compartilhada | Dinastia Vencedora | Sir Alex Ferguson |
| Verticalidade | Profundidade, Apoio, Aceleração | Apoio em Profundidade, Corredor Vertical, Ruptura Vertical | Ataque Vertical | Luis Enrique |
| Futebol-Arte | Técnica, Associação, Expressão | Toque Curto, Liberdade Criativa, Arte Coletiva | Futebol-Arte | Telê Santana |
| Cholismo | Resistência, Compromisso, Transição | Compromisso Total, Contra-Ataque, Bloco Compacto | Cholismo | Diego Simeone |

Todas as 32 características ativas aparecem como Princípio em pelo menos uma filosofia; algumas aparecem
em duas, com o mesmo efeito, porque fazem parte de duas ideias de jogo. O teste
`shared/game/coachMastery.test.ts` confere isso.

## Como escalar

- **Novo técnico:** escolha a filosofia (`school`) em `COACHES` (`shared/game/gameData.ts`) e escreva a Assinatura
  em `COACH_SIGNATURES` (`shared/game/coachMastery.ts`), com o efeito no `switch` de
  `applyMasteryBoosts` (`shared/game/engine/mastery.ts`).
- **Nova característica:** escreva o Princípio em `PRINCIPLES` (o tipo exige um por característica),
  ponha-o numa linha de uma ou mais filosofias e implemente o delta em `applyMasteryBoosts` ou no
  pós-jogo. Pode também entrar nas `tags` de uma Conexão ou Doutrina.
- **Nova filosofia:** um item em `SCHOOLS` com 3 linhas de 3 Princípios, 3 Conexões (na ordem dos
  pares 0–1, 1–2, 0–2) e uma Doutrina. A árvore, os preços e as regras de compra saem de
  `schoolTree`, sem código novo de interface.

## Onde está no código

- **Regras, textos e valores:** `shared/game/coachMastery.ts` (`MASTERY`, `COACH_SIGNATURE_VALUES`).
- **Efeitos no motor:** `shared/game/engine/mastery.ts`.
  - Atributos: fonte `maestria` no mapa de características, inclusive os efeitos ao vivo (gols, gols
    sofridos) que a partida recalcula a cada evento.
  - Química: `masteryChemistryBonus`, via `calculateChemistry`.
  - Pós-jogo: `applyMatchStatGrowth` e `applyPostMatchCardProgress`. Loja: `shopItemCost`.
- **Compra (com pontos de filosofia):** `unlockMasteryNode` em `shared/game/seatRules.ts`; solo pela ação `MASTERY_UNLOCK`,
  online pela mensagem `mastery_unlock`. **Reset:** `resetMastery` apaga a árvore do técnico atual por 250 créditos fixos (`MASTERY_RESET_COST`) e devolve os pontos gastos nela (ação `MASTERY_RESET`, mensagem `mastery_reset`). Ao trocar de técnico, a árvore e o Prime do anterior ficam guardados com ele (`primeCoachIds`) e voltam se ele voltar; o novo técnico só é Prime se já tiver evoluído nesta competição.
- **Tela:** `client/src/components/game/CoachMasteryTree.tsx` desenha a filosofia como um triângulo
  tático (linhas para fora, Conexões nas arestas, Doutrina no círculo central). O card do
  treinador em Meu Time mostra a filosofia e o progresso por linha (`CoachMasteryButton`, variante `strip`).

## Equilíbrio

Não há tetos do tipo "até +3". O equilíbrio vem das taxas ("a cada N") e do preço. Bônus para o XI
inteiro pesam muito no motor (+2 em tudo para os 11 rende cerca de 10 pontos percentuais de vitória),
por isso as Doutrinas usam taxas lentas.

Medição de outubro de 2026, com a filosofia completa e um elenco em que 45% das cartas têm
características dela: ganho médio por titular de +2,0 (Posse), +1,9 (Ferrolho), +1,2 (Galáctica),
+0,9 (Pressão), +0,9 (Gestão) e +0,8 (Formação). Algumas também ganham química: +4,4
(Ferrolho), +2,8 (Gestão) e +1,8 (Posse). Pressão, Galáctica e Formação ganham também o que a
medição não captura: gols durante a partida, cartas Lendárias e Imortais, evolução depois do jogo.
