# Química individual por clube, nacionalidade e país do clube

**Status:** implementada em 2026-11-06; bônus global de Passe/Ritmo ajustados em 2026-11-08. Pesos e limites ainda precisam de calibração por simulação (ver "Pendências").

## Objetivo

Tornar a química individual fácil de entender e montar no elenco. Cada titular tem de 0 a 3 níveis de química individual, que dão +0%, +5%, +10% ou +15% em todos os atributos.

## Regra

Para cada titular, comparar a carta com cada outro titular. Cada dupla conta só o vínculo mais forte entre as duas cartas:

| Vínculo | Pontos por colega |
|---|---:|
| Mesmo clube | 3 |
| Mesma nacionalidade | 2 |
| Mesmo país do clube | 1 |

Somar os pontos e calcular `nível = min(3, floor(pontos / 3))`. Os níveis vêm em 3, 6 e 9 pontos. Uma dupla nunca soma mais de um vínculo: um colega do mesmo clube vale 3, não 3 + 2 + 1.

**Mesmo país do clube** compara o país do clube (não a liga). O país é um fato estável: o Girona é da Espanha, o Hoffenheim da Alemanha. Não depende de divisão, promoção ou rebaixamento, e não exige dados de temporada. Um clube sem país resolvido não cria vínculo de país.

Exemplos: um colega do mesmo clube dá nível 1, dois dão nível 2 e três dão nível 3. Dois colegas da mesma nacionalidade dão nível 1, e três dão nível 2. Três colegas do mesmo país do clube dão nível 1.

Saem da química individual: técnico histórico, parceria histórica e Nômade. A formação preferida, características e maestrias continuam na química geral.

## Química geral

A base da química geral é a soma dos pontos individuais de cada titular, com teto de 9 por jogador (máximo 99). Os bônus de equipe somam por cima, e o total pode passar de 100.

Faixas do bônus global: 50, 65, 80 e 95 (antes 45, 60, 75 e 90). Passe/Ritmo recebe, respectivamente, +2/+1, +4/+2, +6/+3 e +8/+4; o bônus uniforme em todos os atributos continua +2/+3/+5/+7. Medição com 240 times gerados pelo motor de bots: a faixa de 50+ ficou com 76% dos times, 65+ com 36%, 80+ com 9% e 95+ com 0%. A recalibração foi pedida pelo usuário depois de a base passar de 80 para 99.

## Multiplicadores

- Posição natural: 1,00 / 1,05 / 1,10 / 1,15 conforme o nível.
- Posição secundária: mantém a química individual e aplica o 0,95 existente.
- Fora de posição: química individual zerada e 0,85 existente. Coringa mantém a imunidade.

`individualChemMultiplier` em `shared/game/engine/attributes.ts` é a fonte única desses valores.

## Remoção de duplas e trios históricos

Decisão do usuário (2026-11-06): nenhuma menção a dupla ou trio histórico no jogo, nem em telas, missões ou documentos.

- **Missões removidas:** `historical_trio`, `historical_pairs` e `historical_goal`, com seus helpers. Progresso salvo dessas missões é descartado pela normalização, que já ignora ids fora do catálogo.
- **Dados removidos:** `HISTORICAL_TRIOS`, `chemBonus`, `historicalPartners`, `historicalCoaches` (e o módulo `players/coachLinks.ts`) e `historicalPlayerId`. `basePlayerId` continua como identidade de variantes.
- **Telas removidas:** seção "Conexões históricas" do Álbum, "Parcerias históricas recriadas" do relatório, destaque de trio no Meu Time, textos de técnico e dupla histórica na ficha da carta.
- **Snapshots antigos:** a validação de `historySnapshot` deixou de exigir `report.historicalRecreations`. O campo antigo é ignorado.

## Efeito colateral aceito: Nômade

Nômade deixou de criar vínculo de química (era um vínculo de nacionalidade). O texto da característica foi atualizado em `shop.ts`, `PlayerCard.tsx` e `BuffBreakdown.tsx`. A característica já estava aposentada na loja e fora do quadro de missões.

## Pendências

1. **Calibração:** a química geral mudou (sem bônus de trio, escala individual nova). Reavaliar as missões de química por simulação, como o harness de equilíbrio existente.
2. **Snapshot golden:** `shared/game/engine/__snapshots__/engine-golden.json` foi regenerado por mudança intencional de regra. Revisar o diff com o time de balanço antes de publicar.
3. **Alterações no catálogo:** `coachLinks.ts` e os campos históricos saíram das cartas. Verificar a consistência do catálogo com `pnpm catalog --stats`.

## Verificação feita

- `pnpm check` (tsc) sem erros.
- Testes focados (chemistry, missões, catálogo, histórico de partidas, filosofia, crests e golden do motor) passando, com o snapshot golden regenerado.
