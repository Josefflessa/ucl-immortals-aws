# Resumo: cinco ideias para decidir a ordem

**Data:** 2026-11-14, revisado no mesmo dia com o feedback do usuário. Só análise. Nada foi implementado, nenhuma migração ou asset foi criado, nada foi commitado.

Decisão do usuário: **as ideias 4 e 5 ficam para depois.** As specs delas continuam escritas e prontas para quando voltarem. As ideias 1 a 3 foram revisadas.

## Em uma tabela

| # | Ideia | Esforço | Estado |
|---|---|---|---|
| 1 | [Recompensa diária com sequência](recompensa-diaria-sequencia.md) | Médio | revisada: só pacote, 4 semanas e depois fica no nível máximo, sem prêmio extra e todos começam do zero |
| 2 | [Patch notes (Novidades)](patch-notes.md) | Médio (núcleo pequeno) | revisada: só o que o jogador percebe, com histórico elaborado e imagens |
| 3 | [Tutorial: guia e partida guiada](tutorial.md) | Grande, em dois lotes | revisada: guia "Como jogar" mais partida de tutorial guiada |
| 4 | [Reações online](reacoes-na-partida-online.md) | Médio | implementada em 2026-11-14 (leão mascote, 8 reações) |
| 5 | [Efeitos de gol](efeitos-de-gol.md) | Médio | adiada |

## O que mudou em cada uma

1. **Recompensa diária.** A recompensa é só pacote (as moedas aparecem apenas como régua de comparação). A quantidade multiplica por semana (1, 2, 3 e 4 de cada) e **depois da semana 4 fica no nível máximo, sem resetar**. Sem prêmio de marco e sem cosmético de constância, e todos começam do zero. Como não há reset, o nível máximo é permanente, então a decisão de economia é o platô: recomendo 1, 2, 2, 3 (3 vezes o de hoje) em vez de 1, 2, 3, 4 (4 vezes).
2. **Patch notes.** Só entra o que o jogador percebe, em linguagem simples. O agente compara a versão anterior com o estado atual, traduz em itens e **não cria versão** se a mudança não valer (refatoração, teste e ajuste interno ficam de fora). O rascunho passa pelo usuário. O histórico é uma tela própria, com a versão mais recente em destaque, linha do tempo por mês, filtro por tipo e imagens do próprio jogo (cartas, molduras, gramados).
3. **Tutorial.** Duas partes. O **guia "Como jogar"** é uma tela com nove capítulos, números lidos do código, fontes declaradas e conferidas por teste e marca "Atualizado" quando algo importante muda. A **partida de tutorial** é uma competição pequena, roteirizada e descartável, com destaque nos botões, bloqueio do resto da tela e saída sempre possível. O ponto que mais protege o jogo: ela nunca grava histórico nem sobrescreve a campanha salva.

## Ordem sugerida

1. **Patch notes, núcleo primeiro** (arquivo tipado, ponto e modal), porque é barato e passa a anunciar o que vier depois. A página completa com histórico e imagens vem em seguida.
2. **Recompensa diária.** Maior efeito sobre retenção e usa infraestrutura pronta. Precisa do ok do usuário na curva e no perdão.
3. **Tutorial, lote 1** (guia). Já ajuda sozinho e é a base de texto do lote 2.
4. **Tutorial, lote 2** (partida guiada). O mais caro e o que o usuário mais quer, então vale fazer com calma e com prévia aprovada.

Os lotes 1 e 2 do tutorial e as Novidades dividem a mesma peça (ponto de novidade e fila de avisos), e o guia usa o "Atualizado" das Novidades. Fazer as Novidades antes deixa essa peça pronta.

## Franqueza

- **Partida de tutorial:** é a parte mais arriscada. Se vazar para o jogo real, vira fonte de ranking, missão e pacote. O desenho fecha as portas por uma flag e nunca grava histórico, mas o primeiro passo da implementação é auditar cada gravador.
- **Manter o guia atualizado** é disciplina, não só código. As defesas propostas (números do código, fontes conferidas por teste, passo na skill de fluxo) reduzem o risco, mas não o eliminam.
- **Patch notes:** o agente só vê código e testes, não o jogo. Por isso o rascunho passa pelo usuário. A tela de histórico com imagens é o que torna a ideia mais do que uma lista.
- **Sequência diária** muda a linha "pacotes semanais: não mexer" do plano da temporada. É decisão do usuário.

## Decisões que só o usuário pode tomar

1. **Diária:** multiplicadores (1, 2, 3, 4 ou 1, 2, 2, 3) e se a folga entra. O resto foi decidido.
2. **Patch notes:** nome ("Novidades" ou "Patch notes"), se o rascunho passa por ele sempre, e se há aviso ao entrar ou só o ponto.
3. **Tutorial:** tela própria para o guia, o formato da partida (liga e mata-mata ou algo mais curto), se há recompensa por concluir e se as figuras são capturas ou ilustrações.

As perguntas completas estão no fim de cada spec.

## Estado do repositório

Foram criados apenas arquivos novos em `docs/design/features/` (as cinco specs e este resumo). Nada mais foi alterado. Não foram rodados `pnpm check` nem testes, porque não houve mudança de código.
