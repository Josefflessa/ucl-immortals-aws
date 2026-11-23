# Ajuste de características especiais

## Escopo aprovado — 2026-11-11

Os valores abaixo são regras compartilhadas pelo modo solo, partidas online, cartas e Filosofia. O motor é a fonte dos números; a interface monta as descrições a partir das mesmas constantes sempre que possível.

| Característica | Regra base | Princípio de técnico |
|---|---|---|
| Ídolo | +2 em todos os atributos ao XI por outro titular do mesmo clube, conforme o limite de acumulação que já existe. | Identidade: +1 no efeito, totalizando +3 por colega elegível. |
| Pipoqueiro | +4 em tudo por titularidade na fase de liga; −2 por titularidade no mata-mata. | Sangue Frio: reduz a penalidade do mata-mata para −1. |
| Forasteiro | +4 em tudo por colega titular de outro clube e outra nacionalidade; −2 de química por colega elegível. | Adaptação: reduz a penalidade para −1 por colega. |
| Todos por um | Com os 11 titulares com a característica: +30 em tudo e +100 de química geral. | Um por Todos: com exatamente 10 titulares com a característica, +22 em tudo e +75 de química geral. |
| Capitão Nato | O bônus do capitão começa em ×2; cada vitória com ele capitão soma ×1. Só contam partidas em que ele tinha a característica. Vitórias decididas nos pênaltis contam como vitória. | Braçadeira aumenta somente a base em +1, de ×2 para ×3; os incrementos por vitória permanecem iguais. |
| Frágil | +6 em tudo por recuperação completa de uma lesão. | Volta por Cima: +8 por recuperação e o debuff de lesão na partida cai de −20% para −15%. |
| Mentor | Cada vitória em que começa titular dá +1 de progresso de evolução a todo o elenco. | Escola de Talentos: também conta empate e derrota. |
| Prodígio | +3 em tudo por partida iniciada como titular. | Base de Treino: +1 adicional a cada 2 titularidades. |
| Resiliente | +8 em tudo por derrota em partida iniciada como titular. | Couro Duro: +10 por derrota. |
| Garçom | +1 em tudo por assistência. | Passe Decisivo: +2 por assistência no total. |
| Arrogante | +2 em tudo por gol; a cada 2 gols, −1 em tudo nos outros titulares. | Holofote não aumenta o bônus: o castigo nos outros titulares passa a ocorrer a cada 3 gols. |
| Fominha | +1 em tudo por gol como titular; −2 de química geral por gol. | Fome de Bola não aumenta o bônus: reduz a perda para −1 de química por gol. |
| Midiático | 60 créditos por gol marcado depois de receber a característica. | Negócio da Bola: 80 créditos por gol. |
| Faz-Tudo | Cada etapa exige 2 titularidades na mesma posição: fora de posição → posição secundária; secundária → posição normal, sem penalidade. | Polivalência reduz cada etapa para 1 titularidade. |

Os outros Princípios não mudam neste ajuste. O bônus de Todos por um só pode exceder 100 de química geral pelo cálculo normal do time; não é limitado a 100.

## Estado salvo e replay

Capitão Nato começa com zero vitórias acumuladas, inclusive em cartões já existentes; não há recálculo de resultados antigos. Uma vitória só avança o contador se o capitão e a característica forem os registrados no início daquela partida. Repetir o mesmo resultado não pode somar de novo.

Faz-Tudo mantém por posição o progresso de cada etapa, as posições aprendidas e as posições dominadas durante a competição. As cartas antigas que já aprenderam uma secundária mantêm essa posição e começam a nova etapa de domínio sem partidas creditadas. Os snapshots de início de jogo guardam os dados necessários para o replay reconstruir a posição e o multiplicador usados naquela partida.


## Repetidor e Embaixador (2026-11-23)

Selos em `client/public/traits/sintonia.webp` e `linhagem.webp`, gerados por IA com um selo existente como referência de moldura (aro de blocos na cor da característica). Cores: Repetidor `#367126` e Embaixador `#A2436D`, medidas no aro do selo (ΔE mínimo ~26 contra as demais). Filosofias: ver `filosofia-de-jogo.md`.

Repetidor titular encontra a característica especial mais frequente entre os titulares, excluindo Repetidor, e dá ao XI +1 em todos os atributos por titular com ela. Empates têm o mesmo valor. Cada Repetidor titular soma seu próprio bônus. Uma outra característica na mesma carta Única conta normalmente.

Embaixador titular dá ao XI +2 em todos os atributos por titular da mesma raridade. Cada raridade com Embaixador titular ativa esse bônus uma única vez, e raridades diferentes somam. Reservas não entram nas contagens nem ativam esses efeitos. As regras são calculadas em `shared/game/engine/chemistry.ts`, no solo e no online.


Faz-Tudo foi aposentado em 2026-11-23. Não aparece em novos drafts, no Turbinar nem no quadro de missões. Cartas antigas preservam seus dados e continuam usando as posições aprendidas. O nó Polivalência antigo é substituído por Repetidor ou Embaixador, na mesma posição da árvore, para preservar o nível investido.
