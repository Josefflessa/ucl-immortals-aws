# Consulta do jogo (proposta, 2026-11-16)

Status: **fase 1 em prévia** (`#proposta-consulta`, aprovada a fase 1 em 2026-11-16). Feito: tipos, índice, seções
Técnicos, Filosofia de jogo, Características especiais e Glossário, busca sem acento, tela genérica para celular e PC
(`ReferenceView`) e o teste de cobertura (`shared/game/reference/reference.test.ts`). **Falta:** ligar a aba ao Como jogar
depois da aprovação da prévia, endereço próprio por entrada, o passo no tutorial, a linha em Novidades e a extração das
constantes das fases 2 e 3. A descrição de característica usa `variantDescription` (o texto genérico da loja), que ainda
mistura números literais e constantes em `VARIANT_CATALOG`. Nasceu de um pedido do usuário: ver o buff de um técnico, a filosofia, as
características especiais e "tudo que faz sentido" sem criar uma partida, de forma clara, completa e que **se atualize
sozinha** quando o jogo mudar.

## Princípios

1. **A consulta lê, não copia.** Cada entrada é derivada do catálogo que o motor usa (`COACHES`, `VARIANT_CATALOG`,
   `FORMATIONS`, `SHOP_COSTS`...). Nenhum número ou nome é escrito à mão na consulta. Mudou a regra, mudou a tela.
2. **Um índice em `shared/`, uma tela genérica no cliente.** O índice (`shared/game/reference/`) devolve seções com
   entradas já em texto para o jogador. A tela só desenha seções, busca e detalhe. Seção nova não pede tela nova.
3. **Cobertura por teste, não por boa vontade.** Cada seção tem um teste "todo item do catálogo aparece na consulta"
   (padrão de `cosmeticOrigin.test.ts`). Item novo sem entrada derruba o teste. É isso que garante o "sozinho".
4. **Sem custo no D1.** Tudo é dado estático. O que é estado da conta (posse, ranking, progresso) fica fora. Uma fase
   futura pode cruzar "o que você já tem" com dados que o app já carrega, sem leitura nova.
5. **Nada pesado na abertura.** A consulta é um pedaço carregado sob demanda (`lazy`), só quando a aba abre.
6. **Celular e PC juntos.** Celular: lista com busca e detalhe em folha. PC: lista à esquerda, detalhe à direita.
7. **Só o que o jogador percebe.** Constantes internas do motor (`DUEL_SCALE`, `FINISH_EDGE`, `MATCH_NOISE`) ficam de
   fora. Estilos de jogador (`TRAITS`, desligados por `PLAYER_STYLES_ENABLED`) e características aposentadas também.

## Onde mora

Aba **Consulta** no topo do Como jogar (Guia | Consulta), com busca única no topo (sem acento nem caixa, como
`normalizeVariantSearch` em `VariantShopFlows.tsx`). Cada entrada tem endereço próprio (`#guia/consulta/<seção>/<id>`),
para outras telas apontarem ("Ver na consulta" na carta, na ficha do técnico, na loja). Os capítulos do guia continuam
explicando a ideia. A consulta guarda o detalhe.

## Seções (o "completo")

| # | Seção | Entradas | Fonte da verdade | Estado |
|---|---|---|---|---|
| 1 | Técnicos | 10: buff base, habilidade, formação preferida, filosofia, Prime (custo, vitórias), assinatura, como obter | `COACHES`, `COACH_SIGNATURES`, `PRIME_*`, `schoolOf` | pronto no dado |
| 2 | Filosofia de jogo | 10 escolas: lema, 3 pilares, 9 princípios, conexões, doutrina, custos e pontos | `SCHOOLS`, `PRINCIPLES`, `CONNECTIONS`, `DOCTRINES`, `PRINCIPLE_COSTS` | pronto no dado |
| 3 | Características especiais | 35 ativas: ícone, regra, números, quem as ensina (princípio), chance no draft, preço de Turbinar e Remover | `VARIANT_CATALOG`, `DRAFT_VARIANT_POOL`, `traitBalance.ts` | **lacuna**: textos misturam literais e constantes |
| 4 | Formações e posições | 6 formações: vagas, forças, fraquezas, quem contra-ataca quem. Posições, secundárias e penalidade | `FORMATIONS`, `POSITION_GROUPS`, `SECONDARY_STAT_MULT` | **lacuna**: fora de posição (`0.85`) é literal duplicado |
| 5 | Táticas | todas: efeito, quando usar, efeito por nível de Análise | `TACTICS`, `tacticBuffMultiplierForAnalysisLevel` | **lacuna**: `short` é texto solto |
| 6 | Química e atributos | links clube 3, nação 2, país 1, faixas do time, Capitão, Mando, 8 atributos | `CHEMISTRY_LINK_POINTS`, `CAPTAIN_BOOST`, `stadiumHomeBonus` | **lacuna**: faixas de química em if/else |
| 7 | Raridades, pacotes e Álbum | raridades e chances do draft, pacotes (custo, conteúdo), níveis ★1–★5, páginas, banners e pity, Únicas e como obter | `PLAYER_PACK_META`, `SHOP_COSTS`, `LEVEL_COPIES`, `album.ts`, `UNIQUE_*` | **lacuna**: origem das Únicas só no cliente |
| 8 | Competições e pontos | formatos, pontos por partida, Recuperação, dificuldades, premiação, pontos de ranking, bônus de fim de semana | `COMPETITION_FORMAT_PRESETS`, `DEFAULT_REWARDS_CONFIG`, `DIFFICULTY_LEVELS`, `COMPETITION_RANKING_POINTS` | **lacuna**: perfil dos bots privado, rótulo PT das fases ausente |
| 9 | Regras da partida | cartões e suspensão, lesões, prorrogação e pênaltis, plano de jogo, reservas, substituição de emergência | `YELLOW_ACCUM_THRESHOLD`, `RED_*`, `INJURY_DEBUFF`, `MAX_MATCH_TRIGGERS` | **lacuna**: 90/120 min, 10 pênaltis, 1 jogo de vermelho são literais |
| 10 | Evolução e especializações | níveis de evolução, pontos, 4 especializações, custo | `EVOLVE_*`, `PLAYER_SPECIALIZATIONS`, `SPECIALIZATION_*` | pronto no dado |
| 11 | Projetos do clube e apostas | 8 projetos com efeito por nível, custos; regras de aposta | `CLUB_PROJECT_*`, `bets.ts` | **lacuna**: `levelEffects` é texto com números literais |
| 12 | Missões e conquistas | missões de competição e de temporada, conquistas por nível | `MISSION_CATALOG`, `*_SEASON_MISSIONS`, `ACHIEVEMENTS` | **lacuna**: prêmio por nível só no servidor |
| 13 | Temporada, passe e eventos | tema, janela, prêmios do Top 10, passe (níveis, XP, preço), eventos ativos | `SEASON_THEMES`, `SEASON_PASSES`, `GAME_EVENTS`, `MAIN_EVENTS` | pronto no dado (janelas por fórmula) |
| 14 | Cosméticos | molduras, avatares, fundos, capas, estilos de nome, escudos, gramados, skins de gol, reações, com onde obter | `cosmeticInfo`, `COSMETIC_KIND_LABEL` | pronto, falta agregar escudos e fundos |
| 15 | Glossário | termos curtos (química, Prime, pity, Única...) | derivado das seções acima | novo |

## Como fica "sozinho" (o ponto central)

- **Tipo comum:** `ReferenceSection { id, title, lead, fontes[], entries(): ReferenceEntry[] }` e
  `ReferenceEntry { id, title, icon, summary, facts: {label, value}[], body?, links?: EntryRef[] }`. Os `links` ligam
  entradas (técnico → filosofia → característica), então a navegação é por referência, não por texto.
- **Testes obrigatórios por seção:** (a) todo item do catálogo tem entrada com título e resumo não vazios, (b) todo
  `link` aponta para uma entrada que existe, (c) as `fontes` existem (como em `howToPlay.test.ts`), (d) nenhuma entrada
  cita característica aposentada.
- **Teste de varredura:** os exports de catálogo que viram seção ficam listados num manifesto. Um catálogo novo que
  ninguém listou não é detectado sozinho, então a regra de equipe é: catálogo novo do jogo entra no índice (a skill de
  fluxo e o `AGENTS.md` passam a lembrar disso).
- **Lacunas viram constantes.** Para cada "lacuna" acima, a regra é extrair a constante nomeada no `shared/` e fazer o
  motor e a consulta lerem dela (ex.: `OUT_OF_POSITION_MULT`, `CHEMISTRY_TIERS`, `EXTRA_TIME_MINUTES`,
  `RED_CARD_BAN_GAMES`). Isso **não muda o comportamento**: os testes de motor e o snapshot do `engine-golden` precisam
  continuar iguais.
- **Texto ao vivo das características.** Hoje o texto vivo está em `PlayerCard.tsx` e `BuffBreakdown.tsx` (cliente) e
  `VARIANT_CATALOG.desc` mistura literais. A consulta deve usar **uma** fonte. Proposta: mover a descrição para o
  `shared/` gerada das constantes de `traitBalance.ts`, e a carta, o detalhamento de buffs e a consulta passam a ler dela.
- **Guia sem número velho.** Os textos fixos que o levantamento achou no guia ("cerca de 15%", "13 escolhas", "4
  Únicas", tabela diária à mão, "5 segundos" da troca) passam a ler constantes, e o teste do guia ganha uma checagem
  para esses números. Isso é parte do trabalho, porque a consulta e o guia não podem se contradizer.

## Fases

1. **Base + o que o usuário pediu:** índice e tela (busca, seções, detalhe, endereço próprio), seções 1, 2, 3 e 15, e
   a extração de constantes que elas pedem (texto das características em fonte única).
2. **Regras do jogo:** seções 4 a 10 e as constantes que faltam (fora de posição, faixas de química, prorrogação).
3. **Economia e progressão:** seções 11 a 14 e mover para `shared/` o que hoje só o servidor sabe (prêmio de conquista).
4. **Integração:** atalhos "Ver na consulta" a partir da carta, do técnico, da loja e do Turbinar; passo no tutorial.

## Fora de escopo (por ora)

Estado da conta (posse, ranking, progresso), constantes internas do motor, estilos de jogador desligados, e qualquer
mudança de regra. A consulta descreve o jogo como ele é.

## Atenções fixas

- **PC e celular:** os dois, desde a primeira versão.
- **Como jogar:** a aba nova mora lá. Subir a `revision` dos capítulos que passarem a ler constantes e atualizar o
  passo do tutorial quando houver atalho.
- **Novidades:** entra uma linha quando a aba for ligada ao app (o jogador percebe).
- **D1:** zero leituras e zero gravações novas.
- **Peso:** pedaço carregado sob demanda, sem arte nova na abertura.

## Decisões em aberto

- Ordem das fases (a proposta acima começa pelo que foi pedido).
- Se a primeira entrega é só uma prévia em `#proposta-consulta` (padrão do projeto: aprovar antes de ligar) ou já
  ligada ao Como jogar.
