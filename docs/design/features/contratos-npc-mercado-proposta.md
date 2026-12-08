# Contratos no Mercado — 4º NPC e Desafios Diários/Semanais (proposta)

**Status:** proposta guardada para depois (2026-12-06). Nada implementado.

> **Relação com outra proposta:** veja também [desafio-semanal-proposta.md](desafio-semanal-proposta.md) (2026-12-04), que propõe um desafio semanal com semente fixa e placar no topo do Personalizado. As duas ideias podem conviver ou ser unificadas no futuro (por exemplo, usando a semente fixa e o placar dentro do Contrato da Semana do Otto).

---

## Visão geral

Adicionar um **4º NPC ao Mercado da conta** (`StorePage.tsx`), dedicado a **Contratos** — desafios diários e semanais construídos sobre o `RuleSet` do Modo Personalizado (`shared/game/ruleset/types.ts`).

Enquanto **Barney** (Pacotes e Amuletos), **Larry** (Banners) e **Clotilde** (Cosméticos) são onde o jogador *gasta* moedas da conta, o 4º NPC fecha o ciclo econômico como o lugar onde o jogador aceita serviços com regulamento fechado para *ganhar* moedas, pacotes e carimbos de progressão. Um atalho no Início (`HomeMobile` e `HomeDashboard`) leva direto para a cena dele para facilitar a descoberta.

---

## 1. O 4º NPC — Arquétipo e identidade

- **Nome sugerido:** Otto (Mestre Otto)
- **Espécie / silhueta:** Buldogue veterano (contrasta com a raposa esguia e a coruja elegante, com silhueta forte no recorte do busto)
- **Visual de cena:** casaco de treino antigo, apito metálico no pescoço, prancheta de madeira riscada a giz, cronômetro parado na mesa, caneca lascada de café frio e quadro tático ao fundo
- **Cor da faixa no Mercado:** Azul Safira (`#2563eb`), fechando a paleta com laranja (Barney), verde (Larry) e magenta (Clotilde)
- **Título da faixa:** `Contratos` · subtítulo: `Desafios do dia e da semana`
- **Voz (`UiSound`):** `voiceBuldogue` (grave, curta e cadenciada)
- **Personalidade:** ex-técnico de times pequenos que viveu sem orçamento, inventando soluções táticas para enfrentar gigantes. Fala curto, não passa a mão na cabeça, mas respeita quem se vira com pouco.

### Arco narrativo (10 capítulos em `shopkeeperScripts.ts`)

Seguindo a mesma convenção dos outros três (história fechada, sem cruzar falas entre vendedores e apoiada nos objetos visíveis na cena):

1. A prancheta rachada herdada do primeiro clube da terceira divisão.
2. O hábito de montar treinos impossíveis (jogar com um a menos, sem bola parada, só com garotos) por falta de dinheiro.
3. O cronômetro da mesa, parado aos 89 minutos da única semifinal grande que disputou — perdeu num lance bobo, mas o time saiu aplaudido de pé.
4. A recusa de um contrato milionário num clube rico, onde o resultado já vinha comprado antes do apito.
5. A caneca de café frio (nunca terminou uma quente em dia de jogo).
6. O caderno de regulamentos, onde anota situações absurdas de jogo para testar quem realmente entende de banco e escalação.
7. O apito sem bolinha que hoje só usa para começar o relógio de quem aceita um contrato.
8. A descoberta de que treinar alguém de fora do gramado também é treinar.
9. O silêncio de quando um plano torto encaixa no segundo tempo.
10. A conclusão: elenco caro ganha temporada, mas é no aperto que se descobre quem sabe mandar num time.

### Reações próprias

Além de `spent` / `browsed`, o Otto reage quando o jogador volta após **vencer um contrato** ou **cair no meio da campanha**, reforçando o vínculo entre a cena dele e o resultado em campo.

---

## 2. Estrutura dos desafios

Dois contratos ativos ao mesmo tempo, ambos **solo**, com regulamento travado (`RuleSet` fechado) e **tentativas livres** enquanto estiverem ativos (sem taxa de entrada, para incentivar experimentar modos diferentes sem frustração).

| Aspecto | Serviço do Dia (Diário) | Contrato da Semana (Semanal) |
|---|---|---|
| **Virada** | Todo dia às 00h (horário de São Paulo) | Toda segunda-feira às 00h (horário de São Paulo) |
| **Duração alvo** | Curto (5 a 10 min) | Campanha densa (15 a 25 min) |
| **Formato base** | Mata-mata de 8 times (3 jogos) | Copa (`groups_knockout`) ou Mata-mata de 16 times |
| **Complexidade** | 1 ideia principal bem clara | 2 a 3 regras combinadas + bots mais fortes |
| **Bônus do Álbum** | Desligado (`albumBonuses: false`) na maioria | Desligado na maioria (exceto desafios de Álbum) |
| **Recompensa base** | ~120 a 150 moedas + `pack:silver` | ~400 a 500 moedas + `pack:gold` (ou `pack:legendary` nos mais duros) |
| **Cláusula Extra** | Sem cláusula (mantém o diário leve) | **Selo do Otto:** meta secundária na mesma campanha (+150 moedas extras e +1 carimbo) |

**Por que desligar `albumBonuses` na maioria:** nivela novatos e veteranos na mesma régua para testar draft, química, tática e gestão. Em contrapartida, 1 ou 2 contratos do rodízio usam `pool.source = 'album'` para valorizar a coleção.

---

## 3. Catálogo inicial (compatível com o `RuleSet` atual)

Todos os contratos abaixo usam campos já existentes em `shared/game/ruleset/types.ts`:

### Pool de Diários (curtos, mata-mata de 8 times)

1. **Fábrica de Pratas:** `pool.rarities: ['silver']`, `bots.difficulty: 'silver'`, sem Loja (`shopItems: []`).
2. **Roleta de Nações:** `draftStyle: 'nation'`, `vetoes: 4`, `match.chemistry: true`.
3. **Mão Trocada:** `build.method: 'random'`, `economy.startingPoints: 300`, `shopItems: ['coach', 'turbinar']`.
4. **Marca da Cal:** `match.extraTime: false` (empate vai direto aos pênaltis), `bots.difficulty: 'gold'`, `vetoes: 2`.
5. **Três Zagueiros:** `build.formations` travado nas formações de 3 zagueiros, `match.cards: 'high'`.
6. **Vestiário Enxuto:** `build.reserves: 0`, `build.benchLimit: 2`, `match.injuries: 'low'`.
7. **Sem Palpite, Sem Desculpa:** `economy.bets: false`, `club.projects: false`, `build.philosophy: false`.
8. **Chuva de Características:** `build.variantChancePct: 70`, `bots.traitChancePct: 60`, `shopItems: ['turbinar', 'removeVariant']`.

### Pool de Semanais (campanha completa)

1. **Clube de Bairro:** Copa (`groups_knockout`), `draftStyle: 'modest'`, `club.max` travado em 2, `economy.shopPricePct: 130`, `bots.difficulty: 'gold'`. Cláusula Extra: ser campeão sem comprar pacotes na Loja.
2. **Noite de Caos:** Mata-mata 16 times, `variantChancePct: 60`, `bots.traitChancePct: 50`, `injuries: 'high'`, `cards: 'high'`, `suspensions: true`. Cláusula Extra: no máximo 1 derrota ou elenco inteiro disponível na final.
3. **Copa das Camisas:** Copa (`groups_knockout`), `draftStyle: 'club'`, `vetoes: 6`, `bots.difficulty: 'legendary'`. Cláusula Extra: vencer a final por 2 ou mais gols de diferença.
4. **Olimpo Fechado:** Mata-mata 16 times, `pool.rarities: ['legendary', 'immortal']`, `bots.difficulty: 'immortal'`, `vetoes: 1`, `draftOptions: 3`. Cláusula Extra: nenhum jogo decidido nos pênaltis.
5. **Força do Álbum:** Copa (`groups_knockout`), `pool.source: 'album'`, `build.method: 'album'`, `albumBonuses: true`, `bots.difficulty: 'legendary'` (com fallback de catálogo caso a conta ainda não tenha cartas suficientes).
6. **Austeridade Total:** Copa (`groups_knockout`), `startingPoints: 0`, `bets: false`, `shopPricePct: 150`, `sellPricePct: 150`.

---

## 4. Progressão longa — Caderneta do Otto

Sem criar uma moeda nova, cada contrato concluído carimba a **Caderneta do Otto**:

- Diário concluído = **1 carimbo**
- Semanal concluído = **3 carimbos**
- Cláusula Extra do Semanal = **+1 carimbo**

Marcos permanentes resgatáveis no modal do Otto:

- **5 carimbos:** `pack:gold` + fala especial
- **15 carimbos:** Moldura exclusiva do Otto (Prancheta / Giz)
- **30 carimbos:** Capa de perfil exclusiva (Vestiário / Quadro Tático)
- **50 carimbos:** Estilo de nome ou Abertura de Confronto exclusiva + título na caderneta

---

## 5. Fluxo de interface (PC e celular)

- **Início (`HomeMobile` e `HomeDashboard`):** atalho compacto **Contratos** com indicador discreto quando há Diário ou Semanal pendente, abrindo o Mercado direto na cena do Otto (mesmo padrão do `openAmulets` em `StorePage.tsx`).
- **Mercado (`StorePage.tsx`):** 4ª faixa em `VENDORS` (azul safira) com badge discreto de pendência.
- **Cena do Otto:** vídeo/poster em tela cheia, música própria, `ShopKeeperDialog` e botões para abrir `Contratos` e `Caderneta`.
- **Modal de Contratos:** dois cartões (**Serviço do Dia** e **Contrato da Semana**), cada um com contagem regressiva, 3 a 4 chips curtos do regulamento, recompensa e botão **Aceitar contrato** (ou **Continuar** / **Concluído**).
- **Durante a campanha:** roda como campanha solo com `ruleSet` travado e marcador `challengeRef: { kind: 'daily' | 'weekly', periodKey: string, id: string }` para exibir o selo do contrato, impedir edição das regras e acionar o crédito da recompensa ao ser campeão.

---

## 6. Regras de economia, isolamento e custo no D1

- **Rotação determinística por data (`America/Sao_Paulo`):** módulo puro `shared/game/challenges.ts` escolhe o Diário pelo índice do dia e o Semanal pelo índice da semana (sem repetir em sequência). Mesma oferta para todos os jogadores, sem cron e sem tabela de calendário.
- **Isolamento:**
  - Amuletos continuam exclusivos do modo Clássico.
  - Contratos não entram no ranking do Clássico nem em conquistas exclusivas do Clássico (podem contar para missões genéricas do Passe de jogar partidas).
  - Modo sem conta segue o `AccountGate` do Mercado.
- **Custo esperado no Cloudflare D1:**
  - 1 tabela `user_challenge_claims (user_id, period_key, kind, challenge_id, bonus_done, stamps, completed_at)` com PK `(user_id, period_key)` + registro dos marcos resgatados da Caderneta.
  - **Leitura (abrir o modal):** 1 consulta indexada por `user_id` trazendo o dia atual, a semana atual e o `SUM(stamps)`.
  - **Escrita (concluir contrato):** 1 `db.batch` idempotente com `INSERT OR IGNORE` na tabela de claims + crédito de moedas e pacote no Inventário.

---

## 7. Etapas sugeridas de implementação

1. **Fase 1 (Núcleo + Catálogo + API):** `shared/game/challenges.ts` (rotação determinística, 8 diários, 6 semanais e testes), migração D1 e rotas `/api/account/challenges` + conclusão idempotente.
2. **Fase 2 (Otto no Mercado + Início):** 4º NPC em `StorePage.tsx` e `ShopKeeper.tsx`, roteiro dos 10 capítulos em `shopkeeperScripts.ts`, modal de Contratos, integração com `GameContext` para iniciar/concluir, e atalho em `HomeMobile` e `HomeDashboard`.
3. **Fase 3 (Caderneta + Arte):** artes do Otto (busto, poster, vídeo, música, voz) e marcos da Caderneta com cosméticos exclusivos.
