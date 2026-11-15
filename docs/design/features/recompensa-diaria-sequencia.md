# Recompensa diária com sequência

**Data:** 2026-11-14 · **Tamanho:** M · **Estado:** implementado em 2026-11-14 (ainda sem commit). Decisões do usuário abaixo.

Pedido do usuário: deixar a recompensa diária mais elaborada, melhorando conforme a conta acumula dias seguidos.

## Como funciona hoje

Lido em `shared/game/dailyRewards.ts`, `server/account-api.ts` (`claimWeeklyPackReward`) e `client/src/components/account/DailyRewards.tsx`.

- É um calendário de **semana fixa**, segunda a domingo, no fuso de São Paulo. Cada dia tem um pacote definido pelo dia da semana: bronze, bronze, prata, prata, ouro, ouro e lendário no domingo.
- O resgate é um por dia. A tabela `user_weekly_pack_claims` (migração `0021`) tem chave `(user_id, week_start, day_index)`. Um `INSERT ... DO NOTHING` e o crédito no inventário vão na mesma `batch`, e o crédito só roda se `changes() = 1`. Resgatar duas vezes devolve 409.
- Perder um dia não custa nada além do pacote daquele dia. Não existe sequência, e o domingo lendário vale para quem entrou só nesse dia.
- Uma semana completa dá 7 pacotes (2 bronze, 2 prata, 2 ouro e 1 lendário). Somando os preços de loja (`SHOP_PACK_PRICE`) isso equivale a **1.260 moedas**, número que uso neste documento só como régua de comparação (2×60 + 2×120 + 2×250 + 400).
- A tela é um modal com sete cartões. O botão da Home (`HomeMobile`, lado direito do palco) mostra "Grátis" quando há algo a resgatar.
- `proxima-temporada.md` marca os pacotes semanais como "Não mexer". Esta proposta muda a regra, então precisa do ok do usuário e deve atualizar essa linha.

## O que falta

O dia da semana decide o prêmio, não a constância. Quem joga todo dia e quem entra na sexta e no sábado ganham a mesma coisa nesses dias. Não há motivo para voltar amanhã além do pacote em si.

## Implementado (2026-11-14)

Decisões finais: multiplicadores **1, 2, 2 e 3** (semanas 1, 2, 3 e 4 em diante, platô sem reset), folga aprovada, sem push, todas as contas começam do zero, só pacote. Detalhes que a spec deixava em aberto:

- Folga: ganha 1 a cada dia de sequência múltiplo de 7, guarda até 2. Os dias perdidos gastam 1 folga cada, só se as folgas cobrirem todos. Se não cobrirem, a sequência cai uma semana e as folgas ficam guardadas.
- Queda: volta ao dia 1 da semana anterior da sequência (a semana não tem teto na queda, no platô o dia 40 cai para o dia 29), ou da primeira. O recorde nunca zera.
- Código: `shared/game/dailyStreak.ts` (regras e testes), `server/daily-streak.ts` (resgate por token com chave usuário e dia, e teste de resgate duplo), migração `0056` (`user_daily_streak`, `user_daily_claims`). A rota devolve `streak`, `claimedToday`, `todayStreak`, `week`, `dayIndex`, `reward`, `atRisk`, `missedDays` e `willFall`, e ainda os campos antigos `rewards`, `todayIndex` e `claims`, que podem sair na próxima versão.
- Para simular dias no dev: `?hoje=AAAA-MM-DD` na página. Para resgatar em outro dia sem recarregar, use XMLHttpRequest com o cabeçalho `x-dev-now` (o fetch da página sobrescreve o cabeçalho).

## Desenho proposto (decisões do usuário em 2026-11-14)

- A recompensa é só **pacote**, nas mesmas casas de hoje (bronze, bronze, prata, prata, ouro, ouro e lendário).
- A quantidade sobe por semana de sequência: **1 de cada** na semana 1, **2 de cada** na 2, **3** na 3 e **4** na 4. Isso é a ideia do usuário e vale como base.
- **Depois da semana 4 não reseta.** A sequência continua e o jogador permanece no nível da semana 4 enquanto não perder um dia.
- **Sem prêmio de marco e sem cosmético de constância.** Só o pacote do dia, nada mais.
- **Todo mundo começa do zero**, inclusive quem já resgata hoje. A sequência não é herdada do histórico.

**A recompensa não é dinheiro.** As moedas aparecem neste documento só como **régua de comparação** (preço de loja, `SHOP_PACK_PRICE`: bronze 60, prata 120, ouro 250 e lendário 400), porque é a forma de comparar uma semana com outra.

### Semanas e o platô

A sequência vira "semana da sequência" (dias 1 a 7 é a semana 1, e assim por diante), limitada a 4.

| Semana da sequência | Pacotes por dia da semana | Pacotes na semana | Régua |
|---|---|---|---|
| 1 | 1 de cada | 7 | 1.260 |
| 2 | 2 de cada | 14 | 2.520 |
| 3 | 3 de cada | 21 | 3.780 |
| 4 em diante | 4 de cada | 28 | 5.040 |

Hoje a recompensa diária vale 1.260 por semana na régua.

**Ponto de atenção que antes não existia.** Como não há reset, a semana 4 deixa de ser um pico e passa a ser o **estado permanente** de quem não falha. Para essa pessoa, o pagamento fixo é 28 pacotes por semana, quatro vezes o de hoje, para sempre. Uma conta ativa ganha cerca de 5.250 moedas por semana (`proxima-temporada.md`), então o platô de 5.040 na régua equivale ao ganho semanal inteiro e tira o motivo de comprar pacote na loja. Cartas repetidas valem pouco (`SELL_VALUE`), então o álbum satura e o inventário enche. O número a decidir não é mais a média do ciclo, e sim **o platô**:

| Multiplicadores (semanas 1, 2, 3 e 4 em diante) | Platô na régua | Sobre hoje | Comentário |
|---|---|---|---|
| 1, 2, 3, 4 (a ideia do usuário) | 5.040 | 4 vezes | a mais forte, e para sempre |
| **1, 2, 2, 3 (recomendada)** | 3.780 | 3 vezes | sobe quase toda semana e o platô é mais sustentável |
| 1, 1, 2, 2 | 2.520 | 2 vezes | só melhora a partir da semana 3 |

Variante para manter 1, 2, 3, 4 sem encher o inventário de lendários: o multiplicador cheio vale para bronze e prata, e ouro e lendário sobem mais devagar (1, 1, 2, 2).

Se o usuário mantiver 1, 2, 3, 4, o desenho funciona. É só decisão de economia, e vale conferir depois do primeiro mês de uso (a base de produção é pequena, então ler a tendência).

### Perder um dia

Com o platô permanente, perder um dia custa mais, então o perdão importa.

| Opção | O que acontece | Comentário |
|---|---|---|
| A. Reinício | volta ao dia 1 da semana 1 | simples, mas a perda é grande e tende a gerar abandono |
| **B. Folga (recomendada)** | a cada 7 dias seguidos a conta ganha 1 folga (guarda até 2), e cada dia perdido gasta 1 automaticamente. Sem folga, cai uma semana (opção C) | perdoa o azar sem apagar o esforço |
| C. Queda de uma semana | volta ao dia 1 da semana anterior (ou da primeira, se já estiver nela) | a perda é proporcional |

A folga não é prêmio nem item. É só o perdão, ganho sozinho. O usuário ainda não confirmou se quer a folga, está em perguntas. Em qualquer opção a tela mostra o **recorde** de sequência, que nunca zera. O dia termina à meia-noite de São Paulo. Sem horário de verão desde 2019, a fronteira é estável.

## Regras do servidor

A sequência é calculada no servidor, a partir da última data resgatada. O cliente só mostra.

1. Lê a linha de sequência da conta (`current_streak`, `best_streak`, `last_claim_date`, `freezes`). Conta sem linha começa em zero.
2. Se `last_claim_date` é hoje, responde 409 como hoje. Se foi ontem, a sequência soma 1. Se foi antes, são `diasPerdidos = diferença - 1`: com folgas suficientes elas são gastas e a sequência soma 1, senão aplica a queda escolhida (reinício ou uma semana).
3. Calcula a semana (`min(4, ceil(sequência / 7))`) e o dia da semana (`((sequência - 1) mod 7) + 1`), e o prêmio do dia com a tabela, em `shared/game/dailyStreak.ts`, função pura com teste.
4. Grava tudo numa `batch` com o **padrão de token de `server/season-pass.ts`**: insere a linha do ledger do dia com um token novo, atualiza a sequência só `WHERE last_claim_date IS ?anterior` (controle de concorrência) e a concessão do pacote tem a guarda `EXISTS` do token. Depois relê o token. Se não for o seu, devolve 409. Dois toques ao mesmo tempo, ou a mesma rede repetida, nunca pagam duas vezes.

A tabela antiga `user_weekly_pack_claims` fica intacta e não é lida pelo novo cálculo. No dia do deploy todas as contas estão na sequência zero. O pacote do dia vem de `user_inventory` como hoje, só que com a quantidade multiplicada.

## Tela

Reaproveita `GameModal`, `RewardDay`, `ItemArt`, `Badge` e `ObjIcon` de `DailyRewards.tsx` e o design system do Início (placa, filete neutro, ouro só onde importa). Sem brilho, sem blur e sem animação nova de entrada.

- Faixa de topo em placa: **"Sequência de N dias"**, recorde e folgas (duas casas, cheia ou vazia, se a folga for aprovada). Um número, sem chama nem emoji.
- Os sete cartões do dia da semana, como hoje, agora com a **quantidade** do pacote ("2×" no cartão). Passado resgatado com marca, hoje destacado, futuros com a recompensa visível.
- Uma linha fina com as **4 semanas** (1 de cada, 2 de cada, 3, 4) marcando em qual está a conta e mostrando "Semana 4, máximo" quando chega ao platô.
- Aviso discreto quando a sequência está em risco (ontem foi resgatado, hoje ainda não): "Resgate hoje para manter a sequência". Texto, não alerta piscando.
- No celular, os sete cartões em duas linhas. Alvo de toque e foco por teclado seguem o `GameModal` atual.
- Home: o rótulo do atalho passa de "Grátis" para "Dia N" quando há sequência. Sem bloco novo.
- Modo sem conta: continua bloqueado com cadeado (`HOME_LOCKED_FEATURES.dailyRewards`), com a descrição atualizada.

Push de lembrete é opcional, para quem tem push ligado e sequência de 3 ou mais dias. Um só aviso no fim da tarde. Recomendo deixar para depois e medir primeiro.

## Custo por camada

| Camada | Trabalho |
|---|---|
| shared | `dailyStreak.ts` (tabela de semanas, `streakAfterClaim`, data de São Paulo movida de `account-api.ts`), testes de virada de dia, folgas, platô e multiplicador |
| server | trocar `claimWeeklyPackReward` e `weeklyPackRewardsResponse`, concessão no padrão do passe, teste de resgate duplo e concorrente |
| D1 | uma migração nova (a próxima livre depois da `0055`): `user_daily_streak` e `user_daily_claims` (ledger por dia). A `user_weekly_pack_claims` continua intacta |
| cliente | reescrever o modal de `DailyRewards.tsx`, quantidade no cartão, rótulo na Home e texto no `AccountGate` |
| arte | nenhuma |

Compatibilidade: manter por uma versão os campos atuais (`rewards`, `todayIndex`, `claims`) em `/api/account/daily-rewards`, porque um navegador com o app antigo em cache ainda pode chamar a rota. O servidor decide o prêmio, então o cliente antigo só mostraria o rótulo errado.

## Riscos

- **Economia:** é o principal. Sem reset, o platô é permanente. A escolha do multiplicador é a decisão. Revisar junto com a Temporada 1 (o passe também dá pacotes) e com o ×2 de moedas de fim de semana.
- **Pressão:** a sequência pode virar obrigação. A folga e o recorde que não zera reduzem isso. Sem notificação agressiva.
- **Corrida de dia:** o clique às 23:59 e a resposta depois da meia-noite. O servidor usa a hora do próprio pedido, e o cliente recarrega o estado ao receber 409.
- **Sobreposição de missões:** o passe tem missões diárias. A diferença é que esta recompensa premia **entrar** e as missões premiam **jogar**.
- **Inventário:** 28 pacotes por semana acumulam rápido. Conferir se a tela de Inventário e a abertura em lote aguentam.
- **Teste de datas:** `devTimeTravel.ts` e `?hoje=AAAA-MM-DD` permitem simular dias seguidos em desenvolvimento.

## Perguntas para o usuário

1. Multiplicadores: 1, 2, 3, 4 (a ideia dele, platô de 4 vezes), **1, 2, 2, 3** (recomendada, platô de 3 vezes) ou 1, 1, 2, 2?
2. Perdão: a folga entra? Sem ela, perdendo um dia reinicia tudo ou cai uma semana?
3. Lembrete por push entra agora ou depois?
4. Aceita mudar a linha "pacotes semanais: não mexer" do plano da temporada?
