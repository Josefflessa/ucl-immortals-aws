# Panteão do Olimpo (proposta de evento principal)

Estado: **ideia e régua de dificuldade aprovadas em 2026-11-27, janela fixada no fim do passe**. Implementado em 2026-11-28: catálogo, regras, servidor, templo, banner (Mbappé), amuletos na loja, prêmios por selos com Ambrosia, amuletos e a Única de Maradona (ver [eventos-principais.md](eventos-principais.md)). Cosméticos já no jogo: nome Mármore, molduras Coração do Olimpo (4 acabamentos, a última animada, cada uma com o seu fundo de avatar) e capa Mosaico do Olimpo (ilustração de mosaico greco-romano, aprovada em 2026-11-28 entre três conceitos). Reações Marombado (Minotauro) e Olhar de pedra (Medusa) já entregues. Abertura Titanomaquia, tela de gol Trovão do Olimpo e gramado Ágora entregues (o Escudo Égide foi trocado pelo gramado). Patrono entregue (escolha definitiva, +20% de Ambrosia nas provas do deus, sem cor de acento própria por enquanto). Melhoria geral de 2026-11-28 (moldura do card na Home, presente do dia de Ambrosia, aba Prêmios refeita, Loja com pacotes do Álbum e mais dois amuletos): ver [eventos-principais.md](eventos-principais.md). Falta: Escudo Égide, skin Titanomaquia, a Insígnia, as molduras de nível das duas Únicas e as cenas (despertar dos deuses, coroação). A data de abertura é a do fim da Bola de Ouro. Pedido do usuário: a próxima campanha principal, absurda de bem feita, com doze provas como estrutura. Segundo ato proposto em 2026-12-04 (conjuntos de cosméticos por deus, para gastar a Ambrosia que sobrou): [ascensao-dos-deuses.md](ascensao-dos-deuses.md). Nada aqui muda o motor da partida: tudo lê o `CareerCompetition` e o `CareerSummary` que o servidor já grava ao fim de cada competição.

## 1. Conceito

Doze deuses despertam e cada um julga um jeito de jogar. O jogador prova que merece o nome Immortals e sobe até o Olimpo. Três ideias seguram o evento:

1. **Cada deus é um estilo.** Contra-ataque, bola parada, defesa, goleada, bola aérea, jogo coletivo. Ninguém fecha tudo jogando sempre igual, o que dá motivo para variar elenco, técnico e tática.
2. **Progresso e gasto separados.** **Selos** são progresso garantido, de graça, e destravam a identidade (moldura, capa, nome, Única, insígnia). **Ambrosia** é a moeda de gasto da Loja e do Banner. O jogador nunca escolhe entre terminar o evento e comprar.
3. **O perfil conta a história.** A moldura evolui com os selos e a Insígnia do Olimpo ao lado do nome mostra quem fechou a campanha, então quem entra no perfil de outro jogador vê o que ele fez.

Visual: mármore, ouro velho e azul-noite, raios e nuvens, tipografia clássica (estilo Cinzel). Cada deus tem cor de acento e glifo próprios.

| Deus | Cor | Glifo |
|---|---|---|
| Zeus | azul elétrico | raio |
| Poseidon | turquesa | tridente |
| Hades | roxo-fumaça | elmo |
| Atena | Estratégia, virar o jogo | `comebackWins` | 10 vitórias de virada | 25 | 5 numa competição |
| Ares | vermelho | lança |
| Apolo | ouro | lira |
| Ártemis | verde-lua | arco |
| Hermes | ciano | sandália alada |
| Afrodite | rosa | pomba |
| Hefesto | laranja-brasa | martelo |
| Deméter | âmbar | espiga |
| Dionísio | A festa | `tripleAssistMatches` | 120 jogos com um craque dando 3 assistências | 280 | 14 numa competição |

## 2. Janela e ondas

Decisões do usuário em 2026-11-27: o evento **começa quando a Bola de Ouro (Harry Kane) termina** e **termina junto do passe**.

- **Começa:** sábado 28 de novembro de 2026 às 12:00 em Brasília, a mesma hora em que a Bola de Ouro fecha (`GALA_MAIN_EVENT.endsAt`).
- **Termina:** 1 de janeiro de 2027 às 00:00 em Brasília, o fim do passe da Valhalla (Temporada 1, `seasonBounds(1).end`).
- São 33 dias e meio. O código lê as duas pontas dos catálogos existentes, então nada se separa se uma data mudar.
- Sem teaser de dias: a Home passa a mostrar o Panteão no mesmo instante em que o card da Bola de Ouro sai.

**Decisão do usuário em 2026-11-28: todos os deuses abertos desde o início, sem ondas.** O progresso de todos conta desde a abertura do evento. A única trava é Prometeu, que abre depois de 8 Oferendas dos outros deuses. Com mais de 33 dias, as metas da seção 3 (calibradas para três semanas) ficam mais fáceis que o planejado. Se os primeiros dias mostrarem isso, suba as metas pelo catálogo (`shared/game/panteao.ts`).

## 3. As provas

Pedido do usuário em 2026-11-27: **não pode ser fácil**, porque os jogadores já batem metas enormes nas partidas. Em 2026-11-27 consultei a produção (só leitura, números anônimos, 228 competições de Lendário e Imortal dos últimos 60 dias, 131 delas com os detalhes de campanha). O que os dados mostram:

| Por competição (Lendário e Imortal) | Mediana | p90 | Máximo |
|---|---|---|---|
| Gols marcados | 117 | 150 | 173 |
| Gols de fora da área | 10 | 17 | 24 |
| Gols de cabeça | 26 | 36 | 49 |
| Gols de bola parada | 10 | 17 | 21 |
| Gols de contra-ataque | 17 | 25 | 35 |
| Hat-tricks | 18 | 27 | 31 |
| Jogos com 3 artilheiros | 5 | 13 | 15 de 15 |
| Jogos com 5 gols ou mais | 12 | 15 | 15 de 15 |
| Vitórias por 5 gols ou mais | 12 | 14 | 15 de 15 |
| Vitórias com gol aos 80 min ou depois | 0 | 1 | 2 |
| Maior sequência de vitórias | 14 | 15 | 15 de 15 |
| Gols sofridos | 3 | 17 | 33 |

Além disso: 84% das competições terminam em título (110 de 131) e 76% em título sofrendo 10 gols ou menos. Pouquíssimos jogadores fazem a maior parte: nos últimos 21 dias só 3 contas jogaram esses níveis, com 38 a 51 competições cada. **Cuidado com a amostra:** é uma base pequena e muito dedicada, não há jogador casual nela, e os números do modo solo são autodeclarados pelo cliente.

**Consequência:** os valores da versão anterior (15 a 40 gols somados, 8 vitórias seguidas, finais sem sofrer gol) seriam cumpridos em **uma ou duas competições**. Três provas viram piada: Deméter (sequência de 8 a 15 vitórias), Atena (a final sem gol já é regra: 34 de 38 títulos) e Dionísio (12 jogos de 15 já têm 5 gols). Refiz tudo com esta régua:

- **Oferenda**: soma ao longo da janela, equivalente a cerca de 25 competições na **mediana**. Quem joga bastante chega, quem joga pouco não.
- **Bênção**: soma equivalente a cerca de 60 competições na mediana, ou seja, só com muito volume **ou** foco no estilo do deus.
- **Ápice**: um **feito numa só competição, acima do melhor que já aconteceu** na produção (o máximo da tabela). Não conta como selo e tem prêmio próprio (seção 4).

Todas valem para competições **completas** no **Lendário ou Imortal**, solo ou online, concluídas dentro da janela.

| Deus | Domínio | Campo | Oferenda (soma) | Bênção (soma) | Ápice (uma competição) |
|---|---|---|---|---|---|
| Zeus | Raio, gols de longe | `longRangeGoals` | 250 | 600 | 28 gols |
| Poseidon | Ondas, bola aérea | `headerGoals` | 600 | 1.400 | 55 gols |
| Hades | Muralha do submundo | campeão com `goalsAgainst` ≤ 3 | 15 títulos | 35 | campeão sem sofrer gol |
| Atena | Estratégia | técnicos diferentes campeões (o campo `coachId` já é gravado) | 4 técnicos | 8 | 12 técnicos |
| Ares | Guerra, goleada | `winsBy5` | 300 | 700 | 15 de 15 jogos |
| Apolo | Brilho individual | `hatTricks` | 450 | 1.000 | 35 |
| Ártemis | A caçada | `counterAttackGoals` | 400 | 900 | 40 |
| Hermes | Velocidade, viradas tardias | `lateWinningMatches` | 10 | 25 | 4 |
| Afrodite | O jogo bonito | `threeScorerMatches` | 120 | 300 | 15 de 15 jogos |
| Hefesto | A forja, bola parada | `setPieceGoals` | 250 | 600 | 25 gols |
| Deméter | A colheita, constância | títulos seguidos na janela | 10 seguidos | 20 | 35 |
| Dionísio | A festa, gols | `goals` | 2.500 gols | 5.500 | 185 numa competição |
| Prometeu | O Fogo roubado | `champion` no Imortal | 30 títulos | 55 | título perfeito (15 de 15, nenhum gol sofrido) com 160 gols ou mais, sem Dobra (desde 2026-12-04, pedido do usuário) |

**Observações dos números.**
- Hades usa ≤ 3 gols sofridos (a mediana é 3), porque ≤ 10 acontece em 76% dos títulos e não prova nada. O Ápice de Hades (título sem sofrer gol) precisa de conferência: não consultei quantos já existem.
- Atena conta vitórias de virada (rara de verdade: cerca de 0,2 por competição na produção, recorde de 4 numa competição) e Dionísio conta jogos com um craque dando 3 assistências (cerca de 2,7 por competição, recorde de 12). A prova de técnicos diferentes saiu a pedido do usuário. Deméter conta títulos seguidos. A sequência de títulos exige o servidor ordenar as competições da janela por data e guardar a melhor sequência no JSON da conta.
- Hermes é o deus mais raro de verdade: a mediana é zero, então 10 jogos decididos no fim já é difícil mesmo para quem domina.
- Os Ápices usam o **máximo observado + um pouco**: ninguém fez 28 gols de longe numa competição (o recorde é 24). Os que já foram alcançados (15 de 15 jogos) exigem repetição, e Afrodite e Ares podem pedir "15 de 15" duas vezes se a calibragem final mostrar que é comum.
- Como a base é pequena e já é de elite, **os valores de Oferenda e Bênção podem ficar altos demais para quem não é elite**. Se o público casual for o foco, o ajuste seguro é baixar só a Oferenda, mantendo Bênção e Ápice difíceis.

**Ritmo-alvo por perfil** (com base nas contas de elite que existem hoje, a confirmar no lançamento):

| Perfil | Competições na janela | Selos esperados | Ápices |
|---|---|---|---|
| Casual | cerca de 8 | 2 a 6, só Oferendas dos estilos que ele já joga | 0 |
| Regular | cerca de 25 | 8 a 14 | 0 |
| Dedicado | 40 a 50 | 16 a 22 | 2 a 4 |
| Elite | 50 ou mais | 24 | 6 a 10, os 12 só para quem planejar cada deus |

**Dia do deus.** Cada dia destaca um deus (ciclo de 12 dias, calendário de Brasília) e o progresso dele conta em dobro naquele dia, usando o multiplicador `amount` que o objetivo já suporta. O Progresso em Dobro (amuleto) soma por cima, como já faz nos objetivos de evento (`amuletWeight`). É o gancho diário sem exigir login diário.

**Patrono.** No primeiro acesso o jogador escolhe um deus patrono, uma vez e para sempre (mesmo molde do `EventChoice`). O patrono dá: a cor de acento do templo, da moldura e do nome, e **+20% de Ambrosia** nas provas do próprio deus. É escolha de identidade, pequena na mecânica para não distorcer o balanço, e a conta mostra o patrono no perfil.

## 4. Prêmios por Selos (progresso garantido)

Vinte e quatro selos, um prêmio a cada dois. O jogador sempre vê o próximo prêmio perto, e quem fecha menos do que tudo sai com algo bom.

| Selos | Prêmio |
|---|---|
| 2 | 100 Ambrosia |
| 4 | Amuleto Titularidade em Dobro |
| 6 | Estilo de nome **Mármore** (gradiente de mármore e ouro) |
| 8 | Reação **Raio** (emote de partida) |
| 10 | 150 Ambrosia e Amuleto Cofre em Dobro |
| 12 | Moldura de perfil **Louros** (Bronze) |
| 14 | Escudo cosmético **Égide** |
| 16 | 200 Ambrosia e um pacote do Álbum |
| 18 | Capa de perfil **Olimpo** e Louros sobe para Prata |
| 20 | Skin do Confronto **Titanomaquia** |
| 22 | Louros sobe para Ouro e 250 Ambrosia |
| 24 | **Única do Panteão** (carta de evento), Louros Imortais (animada com raios) e a **Insígnia do Olimpo** (versão dourada) no perfil |

**Moldura que evolui.** Louros muda de acabamento em quatro etapas (Bronze, Prata, Ouro, Imortais) sem ser comprada de novo, então o jogador carrega o progresso no perfil e quem vê entende o nível dele.

**Domínios (o Ápice de cada deus).** Os treze Ápices (Prometeu ganhou o dele em 2026-12-04) não valem selo e não são necessários para nada acima. São o desafio dos melhores, com prêmio próprio por quantidade de Domínios fechados:

| Domínios | Prêmio |
|---|---|
| Cada um | 200 Ambrosia |
| 4 | 300 Ambrosia e dois amuletos |
| 8 | Louros **Divinos** (quinto acabamento da moldura, com brasa dourada) |
| 12 | ~~Insígnia do Olimpo animada~~ cortada em 2026-11-28 (o jogo não tem selo de perfil). Virou **1.000 Ambrosia e dois amuletos de cada** |

Isso mantém os 24 selos como uma meta difícil mas possível, e deixa o topo do ranking de dedicação com algo que o jogador regular não tem.

**Insígnia do Olimpo.** Hoje o jogo não tem sistema de títulos de perfil, só estilos de nome, molduras e capas. Em vez de criar títulos só para este evento, a insígnia é uma peça visual pequena ao lado do nome (coroa de louros). Se o usuário preferir um sistema de títulos de verdade, isso vira uma feature à parte.

## 5. Ambrosia, Loja e Banner

**Ganhos de Ambrosia:**

- Oferenda concluída: 40. Bênção: 100. Prometeu: 300. Total das provas: 12 × 140 + 300 = 1.980.
- Competição elegível concluída: 5, e mais 10 se for título.
- **Presente de boas-vindas** de cada onda: 100 Ambrosia na primeira competição elegível concluída depois da abertura (3 presentes, 300 no total). Não há timer de resgate, então ninguém perde por esquecer.
- Marcos de selos pagam 100, 150, 200 e 250 (seção 4), 700 no total.
- Patrono: +20% nas provas do próprio deus.

Referência: o jogador regular ganha cerca de 1.700 a 2.000, o dedicado cerca de 3.400 a 3.600 (estimativa a refazer depois da calibragem). O dedicado compra tudo da Loja e ainda tem sobra, o regular escolhe, e o casual vai direto ao que mais quer.

**Loja** (cada item uma vez, exceto amuletos). Os itens de identidade ficam nos Selos, então a Loja vende **utilidade e variações**:

| Item | Preço |
|---|---|
| Gramado **Ágora** (mármore, colunas e nuvens ao fundo) | 600 |
| Conjunto de molduras da Única do Banner (★2 a ★5) | 1.000 |
| Variação de cor da moldura Louros por deus (uma cor de patrono, só cosmética) | 300 cada |
| Capa alternativa (cena noturna do templo) | 700 |
| Estilo de nome **Raio** (o dourado de Mármore mais um fio azul de energia) | 400 |
| Amuleto Cofre em Dobro | 50 |
| Amuleto Titularidade em Dobro | 100 |
| **Ânfora de Ambrosia** (amuleto exclusivo, dobra a Ambrosia da próxima competição) | 120 |

O Cofre e a Titularidade hoje estão presos ao evento da Bola de Ouro no código (`shop.eventId`). Para o Olimpo vender os mesmos amuletos é preciso estender a definição para aceitar mais de um evento. Isso entra no escopo técnico.

**Banner "Invocação":**

- 20 Ambrosias por tentativa, pity em 40, 2% para a Única principal, com as mesmas probabilidades de raridade da Bola de Ouro (34 bronze, 30 prata, 20 ouro, 10 lendária, 4 imortal, 2 única).
- Cartas em destaque pelo rodízio diário de Lendárias e Imortais (`mainEventDailyCards`).
- Revelação com um raio que corta a tela antes da carta, reaproveitando o fluxo existente.
- Pior caso da garantia: 40 tentativas, 800 Ambrosias para uma cópia. Para chegar ao ★5 são dez cópias, e é de propósito um objetivo de longo prazo.

## 6. Cartas Únicas

Haaland está fora (já é Única da temporada). Conferido no catálogo em 2026-11-27: **já são Única**, então não servem, Lewandowski, Cristiano, Ronaldo, Zidane, Pelé, Cruyff, Sergio Ramos, Xavi, Kroos, Figo e Del Piero, além de Messi, Neymar, Kaká, Henry, Maldini, Modric, Ronaldinho, Romário e os demais da lista de Únicas. Sem Única hoje e com carta Imortal ou Lendária de alto nível:

| Papel | Candidato | Por quê |
|---|---|---|
| Banner (Zeus) | **Mbappé** | Velocidade e finalização, o "relâmpago". Só tem Lendária (92 e 93). Sem Única na temporada |
| Banner (alternativas) | Gerd Müller, Van Basten, Eusébio | Artilheiros clássicos, Imortais, sem Única |
| Progresso (Prometeu) | **Maradona** | A "Mão de Deus" casa com Prometeu, o que roubou o fogo dos deuses. Imortal 96, sem Única |
| Progresso (alternativas) | Zico, Baresi, Gullit | Zico (camisa 10 do Flamengo), Baresi (guardião, serve também para Hades) |

Minha recomendação: **Mbappé** no Banner e **Maradona** na de progresso. Cada Única nova segue a skill `ucl-immortals-unique-cards` (retrato, textura, fundo e encaixe).

**Molduras de nível próprias.** Como Kane, Suárez e Haaland, cada uma das duas pode ter molduras ★2 a ★5 temáticas, feitas pela skill `ucl-immortals-album-frames` (uma folha de arte por carta). Proposta: a do Banner usa o mesmo molde do Kane, com o conjunto vendido na Loja por Ambrosia, e a de progresso já vem com as molduras liberadas junto da carta. Se a arte apertar, a de progresso pode ficar só com a moldura padrão.

A Única de progresso é a recompensa-troféu do evento. A do Banner dá motivo para gastar Ambrosia sem prender o troféu a sorte.

## 7. Experiência e telas

1. **Templo.** A Visão geral vira um templo em perspectiva com 12 colunas. Cada coluna acende na Oferenda e ganha o brilho da cor do deus na Bênção. Tocar numa coluna abre a prova, o progresso e a dica ("gols de fora da área"). Colunas de ondas futuras aparecem trancadas, com contagem regressiva.
2. **Despertar dos deuses.** A cada onda, uma cena em tela cheia mostra os quatro novos deuses descendo, cada um com a frase do seu domínio. Mesma linguagem do sorteio do mata-mata: toque avança, botão pula. Vista uma vez por onda.
3. **Escolha do patrono.** Cena curta na primeira abertura, com os doze, cor e bônus de cada um, e confirmação antes de gravar (a escolha é definitiva).
4. **Progresso dos doze.** Só a tela do evento mostra o progresso por deus (no próprio templo). Nada novo no perfil além da moldura Louros e da Insígnia.
5. **Coroação.** Ao fechar os 24 selos, cena de louros e raios e a moldura vira Imortais. Quem não fechar tudo vê o templo com as colunas que faltaram, sem punição.
6. **Chama de Prometeu (meta da comunidade, opcional).** Uma chama no topo do templo cresce com as Oferendas e Bênçãos concluídas por **todos**. Marcos (25%, 50%, 75%, 100% da meta) liberam 100 Ambrosia, um amuleto, um pacote e, no 100%, a Reação **Fogo de Prometeu** para todos. Custo no D1: um contador agregado por evento, somado em lote e lido com cache de alguns minutos. A meta global precisa ser calibrada com o número de jogadores ativos. Só entra se o usuário quiser.
7. **Arte do Home.** O card da Home ganha o templo e o deus do dia. O push anuncia cada onda (regras de `docs/design/features/eventos-principais.md`).

## 8. Pós-evento

- Ao encerrar, a Ambrosia que sobrou continua registrada e pode ser gasta na Loja e no Banner do evento, sem conversão (regra de 2026-11-28, vale também para a Bola de Ouro). Não se ganha mais Ambrosia nem prêmios. Selos e prêmios já ganhos ficam.
- **Cosméticos não somem.** Quem não fechou os selos não pode mais ganhar a Louros Imortais depois, mas o aviso de Novidades diz isso desde a semana 1, para não haver surpresa.
- Os próximos eventos principais terão outra temática e outra pegada (decisão do usuário em 2026-11-27), então este desenho **não** é um molde obrigatório. O que for barato de generalizar no código (selos, progresso por prova) pode ser reaproveitado se fizer sentido, sem prender a UI ao Olimpo.

## 9. Impacto técnico (sem mexer no motor)

- `shared/game/mainEvents.ts`: segunda entrada em `MAIN_EVENTS`. Hoje `activity.kind` só existe como `'goals'`, então entra `'trials'`, com as provas, os selos e os marcos definidos como os `EventObjective` de `shared/game/events.ts` (`counts` e `amount` sobre `CareerCompetition`).
- Servidor: o mesmo caminho de `syncEventRewards`, com progresso derivado das competições já gravadas, sem coleta nova. Ambrosia e selos no livro-razão por competição, idempotente por chave de competição.
- **Custo no D1 por competição concluída:** uma leitura do estado do evento da conta e uma gravação (UPSERT). Os contadores das provas, a escolha do patrono e os selos ficam em **uma linha JSON por conta e evento**. O crédito de Ambrosia vai no livro-razão em lote (`db.batch`). Sem N+1 e sem varredura do histórico. O contador da Chama, se entrar, é uma linha por evento.
- Amuletos: estender `shop` em `shared/game/amulets.ts` para aceitar mais de um evento e criar a Ânfora (efeito `prestige` já existe).
- Cliente: templo e a moldura evolutiva são componentes novos. As artes entram na pré-carga só da tela do evento (leveza na abertura).
- Integridade: gols e campos de partida do modo solo são **autodeclarados pelo cliente**, como aprovado em 2026-11-04 para a Bola de Ouro. Por isso o evento não tem ranking e a Chama não pode ser competitiva.
- Guia: a Consulta e o treino não explicam eventos, então não mudam. Novidades: entra pela regra de `docs/design/features/patch-notes.md`, com imagem.
- Testes: as provas viram teste de unidade (cada `counts` e `amount` com competições de exemplo), mais o limite de janela e a idempotência de crédito, no mesmo molde dos testes da Bola de Ouro.

## 10. Arte a produzir

| Bloco | Itens |
|---|---|
| Evento | capa e hero, card da Home, moeda Ambrosia, fundo do templo, templo em perspectiva |
| Deuses | 12 glifos, 12 cenas curtas de despertar (arte da onda) |
| Selos | selo em dois acabamentos (Oferenda e Bênção), Insígnia do Olimpo |
| Perfil | moldura Louros em quatro acabamentos, nome Mármore, nome Raio, capa Olimpo, capa noturna, escudo Égide |
| Partida | gramado Ágora, skin Titanomaquia, reações Raio e Fogo de Prometeu |
| Cartas | duas Únicas (retrato e fundo), conjunto de molduras da Única do Banner |
| Itens | Ânfora de Ambrosia, ícones dos amuletos de evento |

É o maior pacote de arte feito até agora. Produzir em ondas: moeda, templo e hero antes de abrir, o resto antes da onda em que cada item sai. Cada arte segue a skill do domínio e a `ucl-immortals-imagegen`.

## 11. Cronograma sugerido

| Prazo | Entrega |
|---|---|
| 27 a 28 nov | servidor e telas mínimas, arte da moeda, hero e templo (o evento abre 28/11 às 12:00) |
| Antes de 5 dez | loja, banner e artes da onda II |
| 28 nov, 12:00 | abre a onda I |
| Entre ondas | arte e itens da onda seguinte, sem mexer nas regras já abertas |
| 1 jan, 00:00 | encerramento, junto do fim do passe |

Se o prazo apertar, a ordem de corte é a Chama de Prometeu, depois as variações de cor da moldura, depois a capa alternativa. O que não pode ser cortado: provas, selos, Louros, as duas Únicas.

## 12. Decisões em aberto (do usuário)

1. Janela já decidida: de 28/11 às 12:00 (fim da Bola de Ouro) até 1/1/2027 (fim do passe).
2. Valores das provas e a calibragem.
3. Quais jogadores viram as duas Únicas (Haaland está fora) e se as duas ganham molduras de nível próprias.
4. A Chama de Prometeu entra na primeira edição?
5. Patrono: mantém (identidade e +20% de Ambrosia) ou só cosmético?
6. A Insígnia do Olimpo basta, ou quer um sistema de títulos de perfil à parte?
7. Os amuletos exclusivos (Ânfora de Ambrosia) entram ou ficamos só com Cofre e Titularidade?
