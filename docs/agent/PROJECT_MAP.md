# Mapa do UCL Immortals

**Verificado em:** 2026-10-29 (linhas de temporadas e migrações revisadas em 2026-11-13). Este arquivo serve para localizar o sistema e suas dependências. Confirme sempre as regras no código e nos testes atuais.

## Arquitetura

| Área | Responsabilidade | Entradas principais |
|---|---|---|
| Interface | React 19, Vite, telas da campanha, conta e ferramentas de desenvolvimento | `client/src/App.tsx`, `client/src/pages/`, `client/src/components/` |
| Regras compartilhadas | Modelos e regras usados pelo cliente e pelo servidor | `shared/game/`, `shared/` |
| Abertura da partida (Confronto) e suas skins | `client/src/components/motion/MatchClash.tsx`, `client/src/components/motion/clashSkins.ts` (visual), `client/src/components/motion/ClashSkinPreview.tsx`, `shared/game/clashSkins.ts` (catálogo), `migrations/0065_clash_skins.sql`, `client/src/components/game/match/MatchClashIntro.tsx`, `client/src/components/game/match/clashIntro.ts` | `MatchReplay` em `client/src/pages/MatchSimPage.tsx` (segura o relógio até os escudos subirem), passe (Valhalla, nível 34), mini-eventos de sábado e evento por escolha em `shared/game/events.ts` (recompensas `rewardClashSkinKey`, inclusive por opção), equipar no Inventário (Cosméticos, Aberturas), skin de cada lado no time online, prévia `#animacoes`, artes em `client/public/clash/`, `docs/design/features/skins-do-confronto.md` e `docs/design/ANIMACOES.md` |
| Reações da partida | Emotes do leão entre dois humanos, só leitura no servidor com balde de fichas | `shared/reactions.ts`, `server/handlers.ts` (`match_reaction`), `client/src/components/game/MatchReactions.tsx`, `client/src/components/account/ReactionSlotsPicker.tsx` (usado na aba Cosméticos do Inventário), `docs/design/features/reacoes-na-partida-online.md` |
| Backend | Cloudflare Worker, Durable Objects, APIs de conta, salas e tempo real | `server/cloudflare-worker.ts`, `server/handlers.ts`, `server/account-api.ts`, `server/room-host.ts` |
| Dados persistentes | Schema SQLite/D1, contas, histórico, social, itens e progresso | `migrations/` |
| Conteúdo visual e áudio | Cartas, retratos, escudos, molduras, capas, gramados, sons e fontes | `client/public/`, `client/src/audio/`, catálogos em `shared/` e `client/src/` |

No modo solo o estado da campanha é aplicado pelo reducer do cliente. No online o Durable Object aplica e persiste o estado autoritativo. Regras comuns devem ficar em `shared/`; confira `shared/game/seatRules.ts`, `shared/game/onlineReadiness.ts` e `server/handlers.ts` ao tocar fluxo de competição.

## Sistemas do jogo

A tabela de sistemas foi dividida por domínio para ler menos. Procure o sistema pelo nome abaixo (`Grep` em `docs/agent/map/`) e abra só o arquivo certo.

- [map/motor-e-partida.md](map/motor-e-partida.md): campanha, draft, técnicos, simulação, campo ao vivo. Sistemas: Formatos, fases, classificação e chaveamento, Draft, elenco, posições, cartas e raridade, Técnicos, formações, química, traits e força, Simulação, táticas e progresso da campanha, Campo ao vivo, narrativas e replay.
- [map/economia-e-conta.md](map/economia-e-conta.md): loja, missões, álbum, recompensa diária, inventário, conta, amigos, amuletos, modo sem conta. Sistemas: Recompensas, loja, apostas, mercado e trocas, Missões, projetos, estádio e cores do clube, Álbum e cartas colecionáveis, Recompensa diária com sequência, Inventário da conta, Conta, perfil, campanha salva e progressão, Área da conta (perfil, rankings, histórico, amigos, entrar), Modo sem conta (áreas bloqueadas), Amigos, chat, convites, presença e push, Amuletos de competição.
- [map/eventos-e-cosmeticos.md](map/eventos-e-cosmeticos.md): Únicas, eventos, cosméticos, temporadas, Novidades. Sistemas: Arte e fluxo das cartas Únicas, Eventos principais, mini-eventos e recompensas, Cosméticos de perfil e de partida, Temporadas, passe, missões e ranking, Novidades (patch notes).
- [map/interface-e-cliente.md](map/interface-e-cliente.md): Início, animações, abertura, Guia, Consulta, som e offline. Sistemas: Início no celular e navegação entre abas, Animações de ação (cerimônia de Turbinar, prévias), Tela de abertura e pré-carga, Guia: partida de treino e Consulta do jogo, Consulta do jogo (técnicos, filosofia e características, mais seções nas fases seguintes), Som, instalação e comportamento offline.

## Regras de domínio que cruzam sistemas

- O servidor deriva recompensas de eventos do histórico de competições; o cliente apresenta progresso e solicita ações, mas não concede prêmio.
- Itens de conta têm chaves compartilhadas para catálogo e validação do servidor. Uma entrada visual pode depender também de asset, preço, desbloqueio, equipagem, API e persistência.
- Em molduras de perfil, `rewardOnly` informa que a moldura vem de uma recompensa, não que seja de temporada. A origem é determinada pela associação em `GAME_EVENTS` ou `SEASON_THEMES`.
- Uma carta pode existir em catálogos distintos (regular, única, exclusiva de evento, banner e álbum). Antes de cadastrar, pesquise todas as fontes e valide ID, identidade histórica, temporada, clube e posição.
- O resultado do motor, a narração e a cena do campo precisam contar o mesmo evento. Uma correção visual não deve mudar a simulação.
- Mudanças em competições podem afetar saves, histórico, estatísticas, eventos, conquistas e ranking, além da tela em que a regra aparece.

## Documentação e qualidade existentes

- Visão geral: `docs/VISAO_GERAL_DO_JOGO.md`.
- Regras específicas: `docs/DIFICULDADE_BOTS.md`, `docs/CARTAO_VERMELHO_AO_VIVO.md`, `docs/PROJETOS_DO_CLUBE_IMPLEMENTACAO.md`, `docs/TECNICO_PRIME_ESTADIO_SEPARACAO.md`, `docs/ACCOUNT_SETUP.md`, `docs/WEB_PUSH_SETUP.md`.
- Modo Personalizado (regras editáveis, solo): `shared/game/ruleset/` (tipos, registro, validação, pool, formato, modelos prontos), `server/rule-models.ts` (modelos salvos), tela `CustomModelsPage` (lista, editor e início) com `components/custom/`, sorteio em `ruleset/surprise.ts`, escolha do Álbum em `ruleset/albumPick.ts` e `pages/AlbumPickPage.tsx`, tambor do país sorteado em `components/motion/NationDraw.tsx` e `components/game/draft/NationDrawOverlay.tsx`, guarda em `client/src/contexts/game/tutorialGuard.ts`. Plano e status em `docs/design/features/modo-personalizado-implementacao.md`. Estrutura atual do editor (nove mesas, `panels/`, `sectionMeta.tsx`) e a ligação entre regras (`ruleset/compat.ts`) em `modo-personalizado-reorganizacao.md`.
- Design e specs: `docs/design/`, `docs/superpowers/specs/`, `docs/superpowers/plans/`, `docs/architecture/`.
- Testes ficam principalmente junto dos módulos (`*.test.ts`) e usam Vitest. Comandos disponíveis no `package.json`: `pnpm check`, `pnpm test`, `pnpm catalog`.
- O repositório contém migrações SQL append-only (a última é `0063_custom_competition_history`; há dois arquivos com o prefixo `0045`; confira os nomes com `Get-ChildItem migrations -Filter '*.sql'`). Migrações existentes não devem ser reescritas depois de aplicadas.
- Em 2026-10-29, `pnpm catalog --stats` reporta 2.006 entradas para a ferramenta (1.994 cartas das fontes regulares e 12 únicas incluídas no comando; os pools exclusivos de evento/banner são catálogos separados). Recalcule com o comando antes de publicar números novos.
