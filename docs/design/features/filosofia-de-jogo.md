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
  até a Doutrina custa 14 (os três Princípios do nível 1, duas Conexões e a Doutrina), e a árvore inteira, 32.

Os nós **não dão características**. Eles melhoram as regras das características que as cartas já
têm (deltas sobre a regra base) ou combinam duas ou mais delas. Tudo só vale com o técnico que tem
aquela árvore no comando.

## Estrutura de uma filosofia

| Peça | Quantidade | Custo | Regra de compra |
|---|---|---|---|
| Princípio (uma característica) | 3 linhas × 3 níveis | 1 / 2 / 3 | o nível anterior da mesma linha |
| Conexão (liga duas linhas) | 3, uma por par de linhas | 3 | o nível 1 das duas linhas |
| Doutrina (identidade da filosofia) | 1 | 5 | 2 das 3 Conexões |

A filosofia completa custa 32 pontos, mais do que uma campanha rende, então o jogador escolhe um caminho.

Conexões, Doutrinas e Assinaturas valem pela composição do elenco no apito inicial e nunca por lances da partida. As formas, os valores e a medição estão em [filosofia-nos-fortes.md](filosofia-nos-fortes.md).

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

Todas as 36 características ativas aparecem como Princípio em pelo menos uma filosofia; algumas aparecem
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
  pares 0–1, 1–2, 0–2, cada uma com uma forma em `CONNECTION_SPECS`) e uma Doutrina (com um item em
  `DOCTRINE_SPECS`). O texto e as características de cada nó saem dos pilares, e o teste `coachMasteryBalance.test.ts` confere a coerência e as faixas de força. A árvore, os preços e as regras de compra saem de
  `schoolTree`, sem código novo de interface.

## Onde está no código

- **Regras, textos e valores:** `shared/game/coachMastery.ts` (`MASTERY`, `COACH_SIGNATURE_VALUES`).
- **Efeitos no motor:** `shared/game/engine/mastery.ts`.
  - Atributos: fonte `maestria` no mapa de características, calculada uma vez por
    time antes do jogo, sem recálculo por lance.
  - Química: `masteryChemistryBonus`, via `calculateChemistry`.
  - Pós-jogo: `applyMatchStatGrowth` e `applyPostMatchCardProgress`. Loja: `shopItemCost`.
- **Compra (com pontos de filosofia):** `unlockMasteryNode` em `shared/game/seatRules.ts`; solo pela ação `MASTERY_UNLOCK`,
  online pela mensagem `mastery_unlock`. **Reset:** `resetMastery` apaga a árvore do técnico atual por 250 créditos fixos (`MASTERY_RESET_COST`) e devolve os pontos gastos nela (ação `MASTERY_RESET`, mensagem `mastery_reset`). Ao trocar de técnico, a árvore e o Prime do anterior ficam guardados com ele (`primeCoachIds`) e voltam se ele voltar; o novo técnico só é Prime se já tiver evoluído nesta competição.
- **Tela:** `client/src/components/game/CoachMasteryTree.tsx` desenha a filosofia como um triângulo
  tático (linhas para fora, Conexões nas arestas, Doutrina no círculo central). O card do
  treinador em Meu Time mostra a filosofia e o progresso por linha (`CoachMasteryButton`, variante `strip`).

## Equilíbrio

Não há tetos do tipo "até +3". O equilíbrio vem das taxas ("a cada N") e do preço. Bônus para o XI
inteiro pesam muito no motor (+2 em tudo para os 11 rende cerca de 10 pontos percentuais de vitória).

Em 2026-11-13 as Conexões, as Doutrinas e as Assinaturas foram refeitas para valer mais que os Princípios, com
faixas de força e um teste de calibração (`shared/game/coachMasteryBalance.test.ts`). O total medido de cada nó
num elenco típico, as faixas e os riscos estão em [filosofia-nos-fortes.md](filosofia-nos-fortes.md).

A medição de outubro de 2026 (ganho médio por titular com a filosofia completa e 45% das cartas com
características dela: Posse +2,0, Ferrolho +1,9, Galáctica +1,2, Pressão e Gestão +0,9 e Formação +0,8) vale
para os Princípios e foi feita antes da reformulação. Refaça-a ao mexer nos valores.

### Princípios de Paciente, Encostado e Minimalista (valores atualizados em 2026-11-17)

| Característica | Princípio | Efeito |
|---|---|---|
| Paciente | Maturação | o bônus começa 3 titularidades antes (na 8ª, não na 11ª); cada uma dá +6 em atributos e +8 de química |
| Encostado | Aquecimento | +4 em tudo por partida no banco, não +3 |
| Minimalista | Menos é Mais | +2 em tudo por vaga vazia no banco, não +1 |

**Onde cada uma é ensinada.** Paciente e Encostado aparecem em duas filosofias e o Minimalista em uma. Cada uma ocupou o lugar de uma característica que já aparecia em várias filosofias, e nenhuma característica antiga perdeu seu único lugar.

| Característica | Filosofia e pilar | Lugar (custo) | Saiu | Por quê |
|---|---|---|---|---|
| Paciente | Dinastia Vencedora, Mentalidade | 3º (3 pontos) | Goleador | mentalidade vencedora que espera a hora |
| Paciente | Cholismo, Resistência | 1º (1 ponto) | Resiliente | aguentar o bloco compacto sem pressa |
| Encostado | Gestão, Mentalidade | 1º (1 ponto) | Resiliente | cabeça fria de quem espera no banco |
| Encostado | Formação, Recuperação | 1º (1 ponto) | Frágil | quem volta do banco crescido |
| Minimalista | Cholismo, Transição | 3º (3 pontos) | Goleador | bloco enxuto que sai em velocidade |

Contagem de filosofias que ensinam cada uma das trocadas, antes e depois: Goleador 6 e 4, Resiliente 5 e 3, Frágil 4 e 3. As Conexões e Doutrinas dessas filosofias leem os pilares, então o texto delas já cita as novas. A calibração (`BALANCE_TABLE=1 pnpm vitest run shared/game/coachMasteryBalance.test.ts`) não mudou nenhum valor das tabelas de `filosofia-nos-fortes.md`.

Os testes de Segunda Chance e de Celeiro de Craques usavam Frágil como característica de Formação e passaram a usar o Encostado, que ocupou o lugar dele.

### Onde Repetidor e Embaixador são ensinados (2026-11-23)

| Característica | Filosofia e pilar | Lugar (custo) | Saiu | Por quê |
|---|---|---|---|---|
| Repetidor | Posse, Ocupação | 3º (3 pontos) | Faz-Tudo | ocupar o campo repetindo o mesmo tipo de jogador |
| Repetidor | Verticalidade, Aceleração | 3º (3 pontos) | Faz-Tudo | acelerar com um time de perfil parecido |
| Embaixador | Formação, Recuperação | 3º (3 pontos) | Faz-Tudo | a base de uma raridade sustenta a recuperação |
| Embaixador | Dinastia Vencedora, Legado | 3º (3 pontos) | Humilde | o legado de uma raridade carrega o time |

Embaixador era ensinado só por Formação. Entrou também na Dinastia no lugar do Humilde, que aparecia em quatro filosofias e passou a três. Contas com o nó de Humilde na Dinastia perdem esse nó e recebem os pontos de volta na validação da árvore.
