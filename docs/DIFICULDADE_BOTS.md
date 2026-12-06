# Dificuldade dos bots

A dificuldade tem duas partes:

1. **Nível** (Bronze a Imortal): define o elenco dos bots (faixa de overall, química, técnico e tática). Está em `shared/game/engine/bots.ts` (`difficultyProfile`) e não muda durante a campanha. O reforço aleatório de +4 nos titulares foi removido.
2. **Curva da campanha**: define o percentual aplicado aos atributos e ao Geral de cada carta dos bots, do começo ao fim. Está em `shared/game/engine/difficultyCurve.ts`.

## Por que a curva existe

O time do jogador cresce durante a campanha (reforços a cada rodada, características que evoluem). Com a força dos bots fixa, o começo ficava duro e o fim fácil. Agora os bots também crescem.

## Como funciona

Desde 2026-12-02, a evolução é aplicada às cartas em vez de multiplicar a força calculada do time. A mudança vale no próximo jogo de campanhas em andamento, no solo e online.

- `campaignProgress(formato, fase)` vai de 0 (primeira rodada) a 1 (a final). Cada rodada da liga ou da fase de grupos pesa 1 e cada fase do mata-mata pesa 1,6. A liga esquenta devagar e o mata-mata aperta mais.
- `botStrengthMultiplier(botStrength, progresso)` define o multiplicador aplicado aos atributos e ao Geral dos jogadores do bot. Os valores são arredondados individualmente e podem ultrapassar 99. Ele vai do valor "começo" ao valor "final" do nível:

| Nível | Começo | Final |
|---|---|---|
| Bronze | 1,00 | 1,10 |
| Prata | 1,04 | 1,20 |
| Ouro | 1,08 | 1,30 |
| Lendário | 1,12 | 1,40 |
| Imortal | 1,16 | 1,50 |

O multiplicador interpolado é arredondado a percentuais inteiros. A cópia usada na partida e as cartas exibidas usam os mesmos valores. O percentual do apito inicial fica no resultado para os replays, e a cópia é refeita a partir dos atributos originais para não acumular o bônus. A curva foi reduzida após uma amostra exploratória de partidas indicar que aplicar os percentuais antigos aos atributos aumentava muito mais a dificuldade; a amostra é pequena e não estabelece taxas precisas de vitória.

- O progresso é posto no bot antes de cada partida (`withCampaignProgress`), no solo (`reducer.ts`) e no online (`server/handlers.ts`). Sem progresso informado, o bot joga com a força do começo.

## Calibração

Na calibração anterior aos aumentos posteriores e à aplicação da evolução nos atributos, um jogador que escolhia sempre a melhor carta oferecida no draft (XI de overall ~86, sem características) e recebia os reforços da liga (8 trocas do pior titular) ganhava, em % de vitórias. Estes números são históricos e não medem a regra atual:

| Nível | Começo | Final | Antes (força fixa) |
|---|---|---|---|
| Bronze | ~80% | ~62% | 82% a 90% |
| Prata | ~66% | ~40% a 50% | 57% a 83% |
| Ouro | ~42% | ~33% | 36% a 61% |
| Lendário | ~27% | ~24% | 26% a 43% |
| Imortal | ~11% | ~5% | 8% a 13% |

Em 2026-10-21 (segundo ajuste) todas as tabelas subiram +0,012 duas vezes (+0,024 no total; sem recalibrar por simulação; o efeito esperado é cerca de 1 a 3 pontos a menos de vitórias).

Em 2026-10-23 houve um terceiro aumento, mais forte (Bronze e Prata +0,04, Ouro +0,04, Lendário +0,035, Imortal +0,025 no final (e +0,035, +0,03, +0,02 no começo); sem recalibrar por simulação). Em seguida, a pedido ("um aumento de 5%"), todas as tabelas foram multiplicadas por 1,05 (também sem recalibrar). Em 2026-10-24, a pedido ("um pouco mais difícil"), todas as tabelas foram multiplicadas por 1,03 e depois por 1,02 (somando cerca de 10% desde o 2026-10-23; sem recalibrar). O ajuste de 2026-11-16 também não foi recalibrado por simulação. Em 2026-12-01, a pedido ("buffa o Imortal em 5%"), só o Imortal foi multiplicado por 1,05 no começo (1,19805 para 1,25795) e no final (1,4532 para 1,52586), sem recalibrar. Os níveis entre Lendário e Imortal (Modo Personalizado) interpolam entre as duas pontas e sobem junto, na proporção.

Alvo de projeto: Ouro ~50% no começo caindo para ~38% no fim, Bronze mais acessível e Imortal quase impossível. Margem de erro das simulações: cerca de 3 a 4 pontos percentuais.

Para recalibrar: simule um jogador de referência contra bots de cada nível com `campaignProgress` em 0 e em 1 (usando `generateBotTeam` e `simulateMatch`), procure o multiplicador que entrega a taxa desejada e ajuste as tabelas `MULTIPLIER_START` e `MULTIPLIER_END`.

Em 2026-12-02, a pedido ("de 10 a 50"), as tabelas passaram a: começo +0%, +4%, +8%, +12% e +16% e final +10%, +20%, +30%, +40% e +50%, de Bronze a Imortal, sem recalibrar por simulação. O crescimento ao longo da campanha sobe com o nível (+10, +16, +22, +28 e +34 pontos). Vale também nas campanhas em andamento. Uma medição rápida mostrou que o Imortal a +50% chega a Geral médio ~132 e força ~124 no XI, bem acima de um time de jogador. O aviso de evolução saiu da tela da rodada e ficou só na visão do time do bot.

Ainda em 2026-12-02, a pedido, o final subiu mais 10 pontos em cada nível: +20%, +30%, +40%, +50% e +60% (começo inalterado). Sem recalibrar por simulação: o Imortal na final chega a Geral médio ~140.

Em 2026-12-02 a tela de dificuldade passou a mostrar por nível o Geral médio do XI inicial e na final, a química média e a evolução (início → final). Os valores vêm de `BOT_SQUAD_PROFILE` e `botLevelSummary` em `difficultyCurve.ts`, e um teste compara com o elenco real gerado: se o gerador de bots mudar, atualize a tabela.
