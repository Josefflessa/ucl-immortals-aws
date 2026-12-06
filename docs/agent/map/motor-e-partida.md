# Mapa: Motor e partida

Parte do [mapa do projeto](../PROJECT_MAP.md). Cada linha diz onde o sistema vive e o que conferir ao mexer nele. Abra só quando a tarefa tocar o assunto.

| Domínio | Fonte atual | Ao alterar, verifique também |
|---|---|---|
| Formatos, fases, classificação e chaveamento | `shared/game/competition.ts`, `shared/game/competitionRanking.ts`, `shared/game/competitionFormats.ts`, `shared/game/gameEngine.ts` | `client/src/pages/`, `client/src/contexts/game/reducer.ts`, `server/handlers.ts`, testes `shared/game/competition*.test.ts` |
| Draft, elenco, posições, cartas e raridade | `shared/game/engine/draft.ts`, `shared/game/players/`, `shared/game/gameData.ts`, `shared/game/rarity.ts`, `shared/game/positions.ts` | `scripts/catalog.ts`, `client/src/lib/playerCatalog.ts`, retratos em `client/public/players/`, álbum, loja e testes de catálogo |
| Técnicos, formações, química, traits e força | `shared/game/engine/`, `shared/game/traits.ts`, `shared/game/positions.ts`, `shared/game/formationVariants.ts` (formação ajustada pela Prancheta: `getFormation`, `baseFormationId`), `shared/game/coachMastery.ts` | elenco dos bots, draft, partida, campanha solo e online, testes de balanço; ajuste aprovado de características em `docs/design/features/ajuste-de-caracteristicas.md` |
| Simulação, táticas e progresso da campanha | `shared/game/engine/matchSim.ts`, `shared/game/engine/bots.ts`, `shared/game/engine/difficultyCurve.ts`, `shared/game/matchPlan.ts`, `shared/game/discipline.ts` | reducer solo, handlers online, lesões/suspensões, estatísticas, narrativas e testes determinísticos |
| Campo ao vivo, narrativas e replay | `shared/game/pitch/`, `shared/game/playVariants.ts`, `shared/game/dangerNarration.ts`, `shared/game/redCardNarration.ts`, `client/src/components/game/pitch/`, `client/src/pages/MatchSimPage.tsx` | autoria e consequência dos eventos, relógio da cena, RNG, galeria `#lances`, auditorias e testes em `shared/game/pitch/` |
