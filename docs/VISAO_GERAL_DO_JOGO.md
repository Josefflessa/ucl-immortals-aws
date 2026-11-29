# UCL Immortals — Visão geral do jogo

> Visão técnica e de design (estado conferido em 2026-10-29). Para localização por domínio e pontos de integração, consulte [o mapa do projeto](agent/PROJECT_MAP.md).

## 1. O que é

Jogo web de **gestão + draft de cartas de futebol** no estilo Champions League. Cada jogador monta um time de lendas (draft de cartas), disputa um campeonato contra bots ou amigos, assiste às partidas simuladas minuto a minuto e gerencia economia, evolução e táticas entre rodadas. Fora das partidas há uma camada de **conta persistente** (álbum de figurinhas, conquistas, eventos, ranking, amigos).

Modos: **Solo** (estado no cliente, campanha salva na conta) e **Online** (até 8 humanos + bots, servidor autoritativo).

## 2. Arquitetura

| Camada | Tecnologia | Papel |
|---|---|---|
| `client/` | React 19 + Vite + Tailwind 4 + Framer Motion | UI, reducer do modo solo (`contexts/game/reducer.ts`), conexão realtime |
| `shared/` | TypeScript puro | **Todas as regras do jogo** — motor de partida, draft, economia, missões, álbum. Usado igual por cliente e servidor |
| `server/` | Cloudflare Worker | `GameRoom` (Durable Object por sala), `RoomDirectory` (códigos de sala), API de conta, push |
| `migrations/` | D1 (SQLite) | 41 migrações até `0041`: contas, amigos, álbum, histórico, eventos, cosméticos e push |

Princípio central: **regra pura em `shared/`, aplicada por quem é autoritativo**. No solo o reducer do cliente aplica; no online o Durable Object aplica (`server/handlers.ts`, ~65 ações). Módulos como `seatRules.ts` e `onlineReadiness.ts` existem justamente para que solo e online nunca divirjam.

Consistência online (ADR-001, `docs/architecture/`): `stateRevision` monotônica, `commandId` idempotente com recibos, `roomEpoch` para reinícios, backup/restore por handler, mensagens enviadas só após persistir, visão da sala filtrada por socket (saldo, apostas e opções de draft são privados).

## 3. Fluxo de uma competição

Telas em `client/src/App.tsx`, fases da sala em `RoomState.phase`:

```
menu → format → setup → crest → coach → formation → draft → squad_review → league ⇄ match_sim → knockout ⇄ match_sim → report
```

1. **Formato** (`shared/game/competition.ts`): `league`, `league_knockout` (padrão), `groups_knockout`, `knockout`. Configura nº de times (4–20), rodadas, ida/volta, classificados, final em jogo único, regras de reforço e de pontos.
2. **Setup**: nome, escudo, dificuldade dos bots (Bronze 0.45 → Imortal 0.97 de força).
3. **Técnico** (7 opções, com bônus próprios e evolução "Prime") e **formação** (6).
4. **Draft** (`engine/draft.ts`): por turno, 6 opções por vez, 30 s por escolha no online (auto-pick no timeout), com 3 s de pausa depois de cada escolha para a mesa ver a carta (`DRAFT_REVEAL_SECONDS`; o relógio do próximo só começa depois). Raridade sorteada por chance; 25% das cartas vêm com **variante** (Lobo, Coringa, Nômade, Pilar…). Há veto.
5. **Revisão do elenco** → **liga/grupos** → **mata-mata** (chaveamento, ida/volta, pênaltis) → **relatório** final.

Os destaques do relatório (gols, assistências, nota média, defesas, desarmes e cartões) somam todas as partidas jogadas da competição, da liga/grupos até o mata-mata. Cada jogador é identificado pelo par time + carta; quem atuou e depois foi vendido continua elegível. O mesmo vale para as classificações da aba Estatísticas (`buildCompetitionSeasonRows`), para os detalhes de uma partida antiga (`teamLineupAtKickoff` devolve a escalação gravada, com a carta do catálogo no lugar de um titular vendido) e para os recordes de gols, assistências e defesas. A carta de um recordista vendido vem do catálogo, sem características nem atributos efetivos, e no solo viaja em `historySnapshot.recordCards`. O recorde de overall efetivo só considera o elenco final.

Entre rodadas: loja, reforços, mercado/trocas (online), apostas, missões, plano de jogo, cura de lesões, evolução.

## 4. Cartas e atributos

- **Catálogo**: `pnpm catalog --stats` reporta 3.130 entradas em 2026-11-14 (inclui as 1.021 de `catalogExpansion1000.ts`, que trouxe ligas novas, versões de ligas existentes e lendas em preto e branco; as Únicas de evento e de banner têm pools separados). Rode o comando para o total atual.
- **Atributos**: ritmo, finalização, passe, drible, defesa (para GK = defesa a gol), físico, compostura, visão.
- **47 traits** (`traits.ts`) com efeito estruturado — o motor aplica por dados, não por `includes` espalhados.
- **Características de time** (em `Player`): Mártir, Ídolo, 12º Homem, Pipoqueiro, Noé, Forasteiro, Colecionador, Estribado, Todos por Um, Capitão Nato, Magnata etc. Calculadas em `chemistry.computeCharacteristicBoosts`.
- **Magnata**: sem debuff nas cartas novas. Como titular, aumenta os créditos-base da partida em +10% na primeira partida e em +5% a mais a cada partida como titular na competição (+7% com o nó Herdeiro do técnico). O contador zera a cada competição, não empilha entre Magnatas e não tem teto. Cartas antigas mantêm o −7 que já trazem.
- **Evolução** (`engine/attributes.ts`): níveis 0–4 por partidas jogadas, pontos de evolução distribuíveis, **especializações** (finalizador, maestro, motor, muralha).
- **Posições secundárias**: a vaga da formação reconhece LWB/LB e RWB/RB como o mesmo lado de lateral; quando essa cobertura vem de uma posição secundária, mantém a penalidade de secundária.
- **Fora de posição**: penalidade de atributo e química (Coringa ignora). Jogador de linha no gol rende 70%.
- **Bônus do álbum**: nível do álbum da carta (0–5) e +3 por página completa, travados no início da competição.

## 5. Química e força do time

`engine/chemistry.ts` + `engine/strength.ts`:
- Química individual (0–3 níveis, +0% a +15% nos atributos): cada titular soma, por colega, o vínculo mais forte com ele — **mesmo clube 3, mesma nação 2, mesmo país do clube 1** (um vínculo por dupla). Nível = pontos ÷ 3, até 3. Fora de posição zera a individual. Posição secundária aplica −10%. Coringa ignora a penalidade de posição.
- A química geral (0 a 99 na base) é a soma dos pontos individuais de cada titular, com teto de 9 por jogador. Sobre ela entram os bônus de equipe: formação preferida do técnico, Pilar, Noé, 12º Homem, Improvisador, Todos por Um (+100 com os 11 titulares) e maestria, com os negativos de Lobo Solitário, Forasteiro e Fominha. O bônus global vem das faixas 50, 65, 80 e 95. Não há bônus de dupla ou trio históricos.
- A química global tem faixas em 50/65/80/95: respectivamente, bônus de passe/ritmo de +2/+1, +4/+2, +6/+3 e +8/+4; o bônus para todos os atributos permanece +2/+3/+5/+7.
- A legenda das conexões (Meu Time e relatório) abre o modal **Química do time**: química geral e faixa, como cada conexão conta, e para cada titular o nível, os pontos, quanto falta para o próximo nível e os vínculos com foto.
- Táticas (6): Equilibrado, Posse, Contra-ataque, Pressão Alta, Defensivo, Tudo pro Ataque — cada uma muda volume de chances, perigo e exposição.
- Capitão, plano de jogo (`MatchPlan`: gatilhos de mudança tática por placar/minuto), papéis de cobrança (pênalti, falta, escanteio).
- **Projetos do Clube** (`clubProjects.ts`) — upgrades permanentes na campanha; o **Estádio** é a única fonte do mando de campo.

## 6. Motor de partida

`engine/matchSim.ts` — simulação **minuto a minuto**, determinística dado o RNG (`random.ts` / `withRandomSource`, teste golden em `__snapshots__`):

- Por minuto: lesão aleatória (pelo físico), força de cada lado (com ajuste de quem está perdendo), **momentum** com reversão à média, posse por meio-campo.
- **Minutos-chave** geram as jogadas perigosas: duelo atacante × defesa → finalização × goleiro via curvas de vantagem (`curves.edgeChance`).
- Eventos de "sabor": chutes, faltas (→ falta direta ou pênalti), escanteios (→ cabeceio), impedimentos.
- **Disciplina** (`discipline.ts`): amarelos/vermelhos dependentes de tática/formação agressiva, lesões por falta e suspensões que atravessam a temporada. Se um titular estiver indisponível e não houver reserva compatível, a partida fica bloqueada até o jogador escolher uma carta prata ou bronze gratuita para cobrir a vaga; isso vale também entre ida e volta ou fases do mata-mata.
- **Lances épicos** (`epicPlays.ts`): bicicleta, gol do meio-campo, dupla defesa — ~1 a cada 3–4 jogos, ponderado pelo atributo/trait.
- Narração (`matchNarrative.ts`, `dangerNarration.ts`) e **campo ao vivo** (`shared/game/pitch/`: 4k linhas de jogadas posicionais + timeline) para a tela `MatchSimPage`.
- Saída: placar, eventos, estatísticas, notas por jogador (rating, de 3 a 10, base 6.4, ajustada ao fim por `applyResultRatings`: goleiro e defensores ganham por jogo sem gols sofridos e goleada e perdem por gols sofridos numa derrota, sem punir a falta de ação), disputa de pênaltis (`pitch/shootout.ts`).

## 7. Economia da competição

Créditos ganhos por partida (`competition.ts`): vitória 100, empate 45, derrota 15, +12 por saldo, +3 por gol, +20 sem sofrer gol (configurável). Gastos (`shop.ts`, desenhado como *sink*, não *snowball*):

| Item | Custo |
|---|---|
| Pacote de jogador | 60 (bronze) → 450 (imortal) / 750 (único) |
| Caça-talentos (por posição) | 220 |
| Turbinar | 300 |
| Trocar técnico | 250 |
| Técnico Prime (exige 5 vitórias) | 500 |
| Remover característica | 150 |
| Treino, fisioterapia, projetos | fórmulas próprias |

Na loja, **Turbinar** e **Remover característica** seguem as etapas jogador → característica → revisão (prévia da carta, efeito e saldo depois). A regra (`seatRules.turbinar`/`removeVariant` no solo, `shop_turbinar`/`shop_remove_variant` no servidor online) decide o resultado; a tela espera o elenco mudar no estado e só então toca a animação do anel mudando de cor, que pode ser pulada. Única com duas características: metade esquerda do anel na cor da primeira na ordem das características da carta (`VARIANT_ORDER`), direita na da segunda.

Outros sistemas: **reforços** por rodada (3–6 opções, reroll), **apostas** em partidas (`bets.ts`, crédito só na revelação, teto por rodada), **missões** (`missions.ts`, quadro rotativo idêntico em solo e online), **mercado** com escrow e **trocas diretas** (online).

## 8. Camada de conta (persistente, D1)

Rotas em `server/account-api.ts`:
- Login local, perfil (avatar, capa, estilo de nome, molduras), presença, **Social** (amigos, favoritos, conversas, troca de cartas ao vivo com contagem de 5 s — ver `docs/design/features/social.md`), convites de sala, push (VAPID).
- **Álbum** (`album.ts`, `server/album.ts`): páginas por clube, figurinhas, pacotes, Banner 1 diário (25) e Banner 2 especial diário (50), ambos com *pity*; também inclui trocas entre amigos e cartas exclusivas. O banner sazonal (Banner 3) aparece durante ofertas sazonais, como o Halloween. As Únicas têm cinco formas de obtenção (pacote e Banner 2, que dividem o mesmo pool de 31, evento principal, mini-evento, temporada e banner sazonal), descritas em `docs/design/features/album.md`. Nível do álbum dá bônus às cartas nas competições.
- **Conquistas** permanentes, **eventos** com janela de tempo e recompensas (derivados do `competition_history` no servidor — o cliente nunca concede recompensa), **recompensas diárias/semanais** (calendário de São Paulo), **ranking** por dificuldade, recordes, vitrine e histórico.
- Save da **campanha solo** na conta.

## 9. Qualidade e ferramentas

- Testes Vitest ao lado dos módulos (`*.test.ts`) — motor (golden snapshot), balanço de cartões/lesões, formatos, missões, álbum, runtime do servidor, reconexão de mata-mata.
- `pnpm check` (tsc), `pnpm catalog` (dedup do catálogo de jogadores), `pnpm dev:all` (Vite + Worker local), deploy único via `wrangler deploy`.
- Docs de design em `docs/design/features/` e specs em `docs/superpowers/specs/`.

## 10. Pontos de atenção

- **Arquivos muito grandes**: `pitch/plays.ts` (4,2k linhas), `server/handlers.ts` (3,8k), `account-api.ts` (2,2k), `MatchSimPage.tsx` (1,5k), `matchSim.ts` (1,5k). Candidatos a divisão por domínio (ex.: handlers de loja/mercado/draft em módulos separados).
- **Duas implementações de aplicação de regra** (reducer solo × handlers online): a convergência depende de manter regras em `shared/`. Toda regra nova deve nascer lá.
- **Complexidade de características**: ~20 efeitos de time interagindo com química, evolução, álbum e traits — balanceamento exige testes de simulação, não só unitários.
- Tipos `any` pontuais (ex.: `getActiveKnockoutMatches`) no código de torneio.
