# Modo Sobrevivência (Personalizado)

Corrida solo e local: sem servidor e sem D1. O estado da corrida vive em `SurvivalPage`, e o elenco e os créditos passam pelo reducer (`SURVIVAL_SYNC`, com `reset` na nova corrida).

## Configuração e combinação com outras regras

A Sobrevivência é um tipo de jogo escolhido na mesa Modo do editor, ao lado da Competição. Com ela ligada, somem formato e tabela, recrutamento, créditos por partida, palpites, missões e mercado e trocas online, o leilão fica bloqueado e a sala online não existe (o servidor recusa). Detalhes e código em [modo-personalizado-reorganizacao.md](modo-personalizado-reorganizacao.md) e `shared/game/ruleset/compat.ts`.

## Estrutura

- **Atos:** cada ato tem `bossEvery` ondas (padrão 5) e termina num Chefe. Nomes em `ACT_NAMES`.
- **Mapa:** após cada vitória o jogador escolhe 1 de até 3 passos (`nextNodes`). Onda 1 só tem Confronto, a onda do Chefe tem só o Chefe, e depois de um passo sem partida só vêm partidas.
  - **Confronto:** rival comum. **Elite:** rival mais forte (+6% de força) com 2 afixos e 1 relíquia (comum a épica).
  - **Chefe:** assinatura própria, afixos fixos (`BOSS_AFFIXES`), devolve 1 vida e dá 1 relíquia (rara a lendária).
  - **Descanso:** recupera 1 vida ou treino leve (`REST_TRAIN_BOOST`). **Mercado:** vende relíquias por preço (`marketStock`). **Evento:** escolha com risco (`SURVIVAL_EVENTS`).
- **Relíquias (`RELICS`):** efeitos que duram a corrida. As de atributo são aplicadas no time da casa no início da partida (`applyRelics`), as de crédito e vida entram em `survivalMatchCredits` e `survivalRunAddRelic`. Segunda Chance absorve uma derrota.
- **Afixos (`AFFIXES`):** transformam o XI do rival antes da partida (`applyAffixes`).
- **Rival:** `generateSurvivalOpponent`. A evolução do bot já escala a nota, então a força exibida é `xiOverall(opponent.team)`.

## Invariantes

- O motor da partida não muda: todo efeito é transformação de atributos antes do jogo (`boostXI`, teto 99, sem alterar o time original).
- O rival fica guardado na partida em andamento, e só sorteia de novo ao escolher o passo.
- Vitória avança a onda, derrota tira 1 vida e repete a onda com outro rival e 35% do prêmio como consolo.
- Pontuação: `survivalScore`. Recorde só no aparelho (`localStorage`).

## Arte

`client/public/survival/` (Chefes `boss-*`, passos `no-*`, relíquias `relic-*`) e o ícone `client/public/objects/preset-sobrevivencia.webp`. Gerada com a CLI do Codex em folhas sobre fundo verde, recortadas e convertidas para webp. Cache em `client/public/_headers`.

## Pendências

- Equilíbrio não foi ajustado em partidas reais: rivais de Chefe passam de 100 de nota contra elencos de 80. Testar e ajustar `survivalWaveInfo`.
- Fora do escopo por ora: ascensões (dificuldade crescente entre corridas) e desafio do dia.
