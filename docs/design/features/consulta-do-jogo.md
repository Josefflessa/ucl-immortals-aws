# Consulta do jogo (proposta, 2026-11-16)

Status: **fase 1 ligada ao app (2026-11-16)**, dentro da tela **Guia** (o antigo Como jogar: cartão da partida de treino no
topo e a Consulta abaixo). O texto escrito do Como jogar foi removido a pedido do usuário. Feito: índice, seções Técnicos,
Filosofia de jogo e Características especiais, busca sem acento, tela genérica para celular e PC (`ReferenceView`), testes
de cobertura e de ícones (`shared/game/reference/reference.test.ts`) e a linha em Novidades. **Falta:** endereço próprio por
entrada (link direto de outras telas) e as fases 2 a 4. A descrição de característica usa `variantDescription` (texto
genérico da loja), que ainda mistura números literais e constantes em `VARIANT_CATALOG`. Prévia dev: `#proposta-consulta`. O detalhe de cada item abre num modal (pedido do usuário, 2026-11-17: o painel lateral e a tela cheia do celular saíram). No celular, seção com mais de 12 itens mostra 12 e o botão "Mostrar mais" (a busca e o PC mostram tudo). Estrutura do modal (refeita em 2026-11-17): cartão do topo (foto ou selo, etiquetas, o texto inteiro como um parágrafo ao lado da arte, e, no técnico, o seletor Normal/Prime), depois seções com título e filete, só com cartões: Bônus para o time, Formação e evolução, a árvore (filosofia) e os vínculos. A filosofia não tem arte no topo.

## Desenho da tela (2026-11-16)

- **Vocabulário (2026-11-16):** a consulta chama o Princípio de **nó da filosofia (do técnico)** e não mostra "Trocar de técnico" na página do técnico.
- **Termos de pouco uso ficam de fora (pedido do usuário, 2026-11-16):** Princípio, Doutrina e Assinatura não têm verbete próprio
  nem destaque nas páginas. O que importa é o técnico, as características de cada árvore e o que cada nó dá.
  A Doutrina e as Conexões aparecem só como nós da árvore. O efeito extra do Prime aparece como um cartão simples.

- **Seções como placas com arte** (técnicos, filosofia, características), no lugar de abas de texto.
- **Cada tipo tem o seu desenho.** Técnico: foto com a cor dele, bônus como valores (Passe +7), formação desenhada no
  `MiniPitch`, alternador **Normal | Prime** que troca a foto, os valores e liga a Assinatura. Filosofia: emblema próprio,
  os nove ícones das características e a **árvore real** (`CoachMasteryTree` em modo `inline`, todos os nós coloridos,
  toque mostra o efeito e o custo). Característica: ícone, Princípio, custos com ícone (Turbinar, Remover, draft).
  Termo: ícone próprio.
- **Regra visual (2026-11-16, segunda revisão):** pessoa vira **foto** (técnico em retrato, com a cor dele), filosofia vira
  **emblema**, característica vira o **selo**, custo vira **ícone** (créditos, vitórias). Todo bloco de texto é um **cartão**
  com ícone, regra em destaque (números coloridos), notas em lista e os **links com foto ou emblema** (`ReferenceBlock.links`,
  cartões ou etiquetas). A primeira frase de uma descrição é a regra, as demais são notas. Dados rápidos (custos,
  requisitos) são quadros verticais com ícone grande. Nada de quadro só com texto.
- **Ícone em tudo.** Arte nova em `client/public/consulta/` (2 objetos: filosofia e característica) e `consulta/escolas/` (10 emblemas hexagonais, aro na cor do técnico da escola),
  geradas pelo fluxo da skill `ucl-immortals-imagegen` (folha com referência do acabamento). Pré-carga em
  `screenArt.ts` (`GUIDE_ART`) e cache em `_headers`.
- **Rótulos exaustivos.** `shared/game/reference/labels.ts` usa `Record` e `switch` exaustivos para atributo, alvo e
  condição de técnico: um tipo novo quebra o `tsc` até alguém dar o nome em português.
- O teste de ícones garante que todo ícone citado pela consulta tem arquivo.

Nasceu de um pedido do usuário: ver o buff de um técnico, a filosofia, as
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

A Consulta é o corpo da tela **Guia** (cartão da partida de treino no topo, Consulta abaixo, sem abas), com busca única no topo (sem acento nem caixa, como
`normalizeVariantSearch` em `VariantShopFlows.tsx`). Cada entrada tem endereço próprio (`#guia/consulta/<seção>/<id>`),
para outras telas apontarem ("Ver na consulta" na carta, na ficha do técnico, na loja). Os capítulos do guia continuam
explicando a ideia. A consulta guarda o detalhe.

## Seções (o "completo")

O **Glossário** foi retirado a pedido do usuário (2026-11-16): os termos importantes já aparecem nas páginas, com o número ao lado.

| # | Seção | Entradas | Fonte da verdade | Estado |
|---|---|---|---|---|
| 1 | Técnicos | 10: buff base, habilidade, formação preferida, filosofia, Prime (custo, vitórias), assinatura, como obter | `COACHES`, `COACH_SIGNATURES`, `PRIME_*`, `schoolOf` | pronto no dado |
| 2 | Filosofia de jogo | 10 escolas: lema, 3 pilares, 9 princípios, conexões, doutrina, custos e pontos | `SCHOOLS`, `PRINCIPLES`, `CONNECTIONS`, `DOCTRINES`, `PRINCIPLE_COSTS` | pronto no dado |
| 3 | Características especiais | 36 ativas: ícone, regra, números, quem as ensina (princípio), chance no draft, preço de Turbinar e Remover | `VARIANT_CATALOG`, `DRAFT_VARIANT_POOL`, `traitBalance.ts` | **lacuna**: textos misturam literais e constantes |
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

## Como fica "sozinho" (o ponto central)

- **Tipo comum:** `ReferenceSection { id, title, fontes[], entries(): ReferenceEntry[] }` e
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
- **Guia:** o texto escrito do antigo Como jogar foi removido. Atualizar o
  passo do tutorial se um atalho "Ver na consulta" for criado.
- **Novidades:** feito (item "O Como jogar virou o Guia", com o botão Abrir).
- **D1:** zero leituras e zero gravações novas.
- **Peso:** pedaço carregado sob demanda, sem arte nova na abertura.

## Decisões em aberto

- Ordem das fases (a proposta acima começa pelo que foi pedido).
- Se a primeira entrega é só uma prévia em `#proposta-consulta` (padrão do projeto: aprovar antes de ligar) ou já
  ligada ao Como jogar.

## Seção Amuletos (2026-11-21)

Quarta seção da Consulta, `shared/game/reference/amulets.ts`, lida de `AMULETS` (`shared/game/amulets.ts`). Cada entrada traz os fatos O que dobra, Duração, Onde vale e Onde obter (este vem de `shop`), com a arte do amuleto (`amulet:<id>`) e a cor dele. O teste de cobertura compara os ids da seção com o catálogo, então amuleto novo sem entrada derruba `reference.test.ts`.
