# Filosofia de Jogo, nós fortes

Reformulação das Conexões (3 pontos), das Doutrinas (5 pontos) e das Assinaturas do Prime, pedida em
2026-11-13 e implementada no mesmo dia. Complementa [filosofia-de-jogo.md](filosofia-de-jogo.md). Os ids dos
nós continuam os mesmos, então árvores salvas seguem válidas e só mudam os efeitos e os textos.

## Regras

- **Nada de buff até o fim da partida.** Nenhum nó depende de gol, assistência ou gol sofrido durante o jogo.
  Tudo é calculado pela composição do elenco no apito inicial (titulares, reservas, raridade, setor, evolução).
  Por isso o caminho ao vivo (`MasteryLive`, recálculo por evento na `matchSim`) e os contadores da Vitrine
  foram removidos, e o motor usa um único mapa de bônus por time durante a partida.
- **Nós fortes.** Conexão vale mais que um Princípio, Doutrina vale mais que qualquer Conexão da própria filosofia
  e a Assinatura do Prime fica na faixa da Doutrina.
- **Sem tetos.** O equilíbrio vem das taxas, como já era.
- **Cada nó só cita características da própria filosofia.** Conexões e Doutrinas derivam o texto e as
  características (`tags`) dos pilares, em `CONNECTION_RULES` e `DOCTRINES` (`shared/game/coachMastery.ts`).
  Antes havia nós que contavam características que a árvore não ensinava (por exemplo o Celeiro de Craques
  contava Resiliente, Conquistador e Apostador, e a Asfixia contava Midiático) e nós que deixavam de fora
  características dos próprios pilares. O teste `coachMasteryBalance.test.ts` impede a volta disso.

## Unidade e faixas

Unidade: soma, sobre o time, do "+N em tudo" entregue. Um bônus em atributos soltos vale 1/8 de "tudo", porque
são 8 atributos. O elenco típico do teste tem 5 titulares com característica especial da filosofia (2, 2 e 1
por pilar), 3 reservas com característica especial e um Lendário no primeiro pilar. É uma hipótese de
partida: no draft puro só 25% das cartas vêm com característica (40% no Centro de Recrutamento), então esse
elenco pede investimento em Turbinar e recrutamento.

| Peça | Faixa no teste | Medido hoje |
|---|---|---|
| Conexão (3 pts) | 10 a 22 | 10 a 20 |
| Doutrina (5 pts) | 20 a 34 | 22 a 33 |
| Assinatura Prime | 20 a 32 | 23 a 28 |

"Titular de X" é o titular com alguma característica do pilar X. "Titular com característica especial da filosofia"
é o titular que tem qualquer uma das 9 características que a filosofia ensina. Característica especial é qualquer
uma das 32 ativas. Setor é o grupo de posição (Goleiro, Defesa, Meio, Ataque) pela função na formação, e "defesa"
inclui o goleiro.

## Formas das Conexões

Todas exigem pelo menos um titular em cada um dos dois pilares que ligam (pessoas diferentes).

| Forma | Regra | Valores em `MASTERY` |
|---|---|---|
| Ponte | Todo titular dos dois pilares ganha +3 em tudo, mais +1 por titular desses pilares além do segundo | `ponteBase`, `ponteExtraPerHolder` |
| Herança | Cada titular do pilar de origem dá +5 em tudo a cada titular do pilar de destino | `herancaPerGiver` |
| Setor | Cada titular dos dois pilares dá +1 em tudo a cada titular do setor (+2 se o setor é só o ataque) | `setorPerHolder`, `setorAttackPerHolder` |
| Banco | Cada reserva com característica especial dá +2 em tudo a cada titular dos dois pilares | `bancoPerReserve` |
| Vitrine (elite) | Titulares Lendários e Imortais dos dois pilares +6 em tudo e os Ouro +4 | `eliteTop`, `eliteGold` |
| Joia Rara (carreira) | Cartas Bronze e Prata do elenco +2 em tudo por nível de evolução | `carreiraPerLevel` |
| Segunda Chance (fixo) | Titulares Bronze e Prata +3 em tudo | `fixoBoost` |

## Conexões por filosofia

Ordem dos pares: pilares 0–1, 1–2 e 0–2. O número é o total medido no elenco típico.

| Filosofia | 0–1 | 1–2 | 0–2 |
|---|---|---|---|
| Posse | Terceiro Homem, Ponte com +2 extra a quem joga fora da posição natural (20) | Rotação, Setor de meias e atacantes (18) | Rede de Passes, Ponte (12) |
| Pressão | Fome Coletiva, Ponte (20) | Reação Imediata, Banco (18) | Tabela, Herança de Transição para Finalização (10) |
| Ferrolho | Muro, Setor da defesa (20) | Família, Ponte (12) | Catimba, Banco (18) |
| Galáctica | Vitrine, elite (14) | Patrocínio, Ponte (12) | Camisa 10, Setor de ataque (18) |
| Gestão | Casa Cheia, Ponte (20) | Voz do Vestiário, Herança de Vestiário para Mentalidade (10) | Elenco Fundo, Banco (18) |
| Formação | Joia Rara, carreira (12) | Segunda Chance, fixo (18) | Escola de Base, Ponte (12) |
| Dinastia Vencedora | Legado Vencedor, Ponte (20) | Sucessão Vencedora, Herança de Mentalidade para Legado (10) | Liderança Compartilhada, Banco (18) |
| Verticalidade | Apoio em Profundidade, Herança de Apoio para Profundidade (20) | Corredor Vertical, Setor de ataque (18) | Ruptura Vertical, Ponte (12) |
| Futebol-Arte | Toque Curto, Ponte (20) | Liberdade Criativa, Herança de Associação para Expressão (10) | Arte Coletiva, Setor de meias e atacantes (18) |
| Cholismo | Compromisso Total, Ponte (20) | Contra-Ataque, Herança de Compromisso para Transição (10) | Bloco Compacto, Setor da defesa (15) |

O Escola de Base antigo (Mentor contando como titularidade do Prodígio e Lapidador lapidando titulares) e o
Patrocínio antigo (missões e apostas) saíram: viraram Pontes. As telas e o texto das características deixaram de
citar Vitrine, Patrocínio, Rotação, Rede de Passes e Casa Cheia como efeitos sobre outras características.

## Doutrinas (5 pontos, exigem 2 Conexões)

Os efeitos valem para titulares com característica especial da filosofia.

| Doutrina | Efeito | Medido |
|---|---|---|
| Posse Total | Time +1 em tudo a cada 2 titulares | 22 |
| Asfixia | Meias e atacantes +1 em tudo por titular | 30 |
| Ferrolho Total | Goleiro e defensores +1 em tudo por titular, e o 12º Homem no banco conta como mais um | 30 |
| Constelação | Time +2 em tudo por Lendário ou Imortal titular com Ídolo, Capitão Nato ou Arrogante, e +1 por Ouro com uma delas | 33 |
| Vestiário Unido | Time +1 em tudo a cada 3 características diferentes da filosofia no elenco, e +1 de química a cada 2 delas | 22 |
| Celeiro de Craques | Titulares Bronze e Prata +1 em tudo por titular, e a evolução pós-jogo atual a cada 2 titulares | 30 |
| Dinastia Vencedora | Time +1 em tudo a cada 2 titulares, e o capitão +1 por titular | 27 |
| Ataque Vertical | Atacantes +2 em tudo por titular | 30 |
| Futebol-Arte | Cada titular +1 em tudo por outro titular, e o resto do XI +1 a cada 3 | 26 |
| Cholismo | Cada titular +1 em tudo por outro titular, e goleiro e defensores +1 a cada 3 | 25 |

## Assinaturas do Prime (sempre ativas, sem condição de placar)

| Técnico | Assinatura | Medido |
|---|---|---|
| Guardiola, Jogo de Posição | Titulares fora da posição natural +5 em tudo, e o time +1 em Passe e Visão por titular assim | 23 |
| Klopp, Heavy Metal | Cada Goleador, Fominha ou Arrogante titular dá +4 em Ritmo e Físico ao time e ganha +3 em tudo | 28 |
| Mourinho, Nós Contra Eles | Cada Resiliente, Mártir ou Forasteiro titular dá +5 em Defesa e Físico a goleiro e defensores e ganha +3 em tudo | 28 |
| Ancelotti, Concorrência Interna | Cada reserva com característica especial dá +5 em tudo a um titular do setor dela, do mais fraco ao mais forte, recomeçando quando todos já receberam, e o time ganha +1 a cada 3 reservas assim | 26 |
| Zidane, Galácticos | Titulares Ouro, Lendários e Imortais +3 em tudo, mais +2 por Lendário ou Imortal titular além deles | 23 |
| Ferguson, Cultura Vencedora | Cada Resiliente, Conquistador ou Apostador no elenco, reservas incluídos, dá +1 em tudo ao time inteiro, e os titulares com uma delas ganham +3 | 28 |
| Luis Enrique, Tridente | Cada Garçom ou Padrinho titular dá +6 em Ritmo e Finalização a meias e atacantes e ganha +4 em tudo | 26 |
| Telê Santana, Futebol-Arte | Meias +3 em tudo por característica diferente entre os meias titulares, e atacantes +1 por característica diferente | 24 |
| Wenger, Le Professeur | Titulares Bronze e Prata +2 em tudo, mais +2 por nível de evolução | 24 |
| Simeone, Partido a Partido | O time +4 em Defesa e Físico por Mártir, Forasteiro ou Frágil titular, e eles ganham +3 em tudo | 28 |

A Assinatura do Ferguson era quadrática (cada vencedor ganhava +1 por vencedor no elenco). Passou a dar ao time
inteiro, que cresce de forma linear. Os valores de Ancelotti, Zidane e Mourinho continuam concentrados no mesmo
eixo da árvore da filosofia dele, então o empilhamento é o ponto a acompanhar.

## Riscos e o que acompanhar

- **Crescimento com a densidade.** Ponte e Herança crescem com o quadrado do número de titulares e as Doutrinas
  mútuas (Futebol-Arte e Cholismo) também. Com 8 ou 9 titulares da filosofia no XI uma Ponte passa de 70 pontos
  totais, mais que a Doutrina. É improvável sem muito investimento, mas é o primeiro lugar para ajustar
  (`ponteExtraPerHolder`) se jogadores reais chegarem lá.
- **Empilhamento.** Ferrolho com tudo liberado e Prime do Mourinho concentram bônus na defesa.
  Galáctica com Zidane concentra bônus nas estrelas.
- **Densidade real.** A medição de outubro assumia 45% das cartas com característica da filosofia. O draft puro
  entrega bem menos. Vale medir a densidade real de campanhas jogadas antes de mexer nos valores.
- **Bots.** A força do jogador sobe com esses nós, então revisar a curva em
  [DIFICULDADE_BOTS.md](../../DIFICULDADE_BOTS.md) se a vitória ficar fácil demais.

## Como recalibrar

`BALANCE_TABLE=1 pnpm vitest run shared/game/coachMasteryBalance.test.ts` imprime o total de cada nó no elenco
típico. Ajuste só as taxas em `MASTERY` e `COACH_SIGNATURE_VALUES`, nunca o preço, e mantenha as faixas e a
regra "a Doutrina vale mais que qualquer Conexão da própria filosofia" que o mesmo teste verifica.
