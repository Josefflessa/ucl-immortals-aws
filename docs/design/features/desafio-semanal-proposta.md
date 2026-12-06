# Desafio Semanal (proposta)

**Status:** proposta guardada para depois (2026-12-04). Nada implementado.

## Ideia

Uma competição semanal oficial construída sobre o `RuleSet` do Modo Personalizado, com **regras temáticas e semente fixa** para todos os jogadores naquela semana (inspirado em *Slay the Spire* e *Balatro*). Todo mundo vê as mesmas 6 opções em cada rodada do draft e enfrenta os mesmos bots, então o resultado depende só da montagem do elenco, química, formação, tática e gestão de créditos.

## Onde entra (sem botão novo na Home)

- **No topo de `CustomModelsPage` (Personalizado):** cartão de destaque "Desafio da Semana" com tema, tempo restante, sua colocação, botão **Jogar** e botão **Placar**.
- **Na Home:** apenas um ponto discreto no botão **Personalizado** quando a conta ainda não jogou o desafio da semana.

## Regras propostas

- **Janela:** segunda 00:00 até domingo 23:59 (horário de São Paulo).
- **Formato:** torneio curto (ex.: 8 times, ~10 a 15 min) para incentivar jogar durante a semana.
- **Tentativas:** apenas a **1ª tentativa** conta no placar semanal (evita decorar a semente por tentativa e erro). Depois dela, dá para jogar de novo por diversão.
- **Placar (Geral e Amigos):** fase alcançada, vitórias, saldo de gols e gols pró.
- **Recompensa (1× por semana):** 1 pacote por concluir a 1ª tentativa e um bônus pequeno se for campeão, isolado do ranking oficial da Temporada e das conquistas do modo Clássico.

## Custo esperado no D1

- 1 tabela `weekly_challenge_runs(week_key, user_id, ...)` com PK `(week_key, user_id)`.
- Escrita: 1 linha por jogador por semana na 1ª conclusão.
- Leitura: placar com cache curto em memória no Worker (`ttlMemoResponse` de 60 s), igual ao ranking de pontos.
