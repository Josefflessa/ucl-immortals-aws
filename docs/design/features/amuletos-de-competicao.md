# Feature: Amuletos de competição
**Data**: 2026-11-21, regra unificada em 2026-11-22 · **Tamanho**: M/G · **Status**: implementação completa; migration 0068 aplicada em produção em 2026-11-22

## Pitch
Itens consumíveis que o jogador aplica no Inventário e que multiplicam o que ela entrega: moeda da conta, recompensas, progresso de missões e eventos, titularidades das Únicas de evento. Nenhum amuleto mexe em força, placar, estatística de carreira, ranking ou conquistas.

## Objetivo / fantasia
O ritual do vestiário, no estilo dos buffs de próxima partida do Wild Rift: você joga igual e ganha mais por isso. O jogador escolhe o que levar e gasta recursos (moeda da conta ou Prestígio) para isso.

## Regras decididas
- **Só ganho.** Sem buff de força, placar ou estatística. Fora do escopo: pontos de ranking e de temporada, conquistas de carreira, créditos da campanha (Torcida, Magnata e Recuperação não mudam).
- **Dois espaços iguais** no Inventário (aba Itens, painel "Aplicados"). Qualquer amuleto serve em qualquer espaço. Dois iguais **somam** (decisão de 2026-11-21): cada um dá +100%, então dois dão x3. Vale para todos os amuletos.
- **Multiplica com o fim de semana.** O bônus de sexta a domingo alterna a cada semana (pedido de 2026-12-05): moedas x2 (`weekendBonusKind` é `coins`) ou envelope e pacote x2 (`rewards`). Ele vale por cima do total dos amuletos do mesmo tipo: um Cofre num fim de semana de moedas dá x4, dois dão x6, e a Recompensa em Dobro age igual nos fins de semana de recompensa. Antes de 2026-12-04 todo fim de semana era de moedas e o passado não muda. A alternância começa em 2026-12-04, de recompensa (pedido de 2026-12-05), e 2026-12-11 volta a ser de moedas.
- **Duração:** a próxima competição que o jogador terminar, e a Titularidade em Dobro dobra **todas** as titularidades da competição (15 viram 30), não só uma partida.
- **Progresso em Dobro (regra de 2026-11-22):** um amuleto substitui Gols, Vitórias e Competição em Dobro. Regra única: **a competição que entra num objetivo conta em dobro nele**, seja qual for o objetivo. O filtro do objetivo (dificuldade, escudo, título, fase, "sofrendo no máximo 6 gols") decide se a competição entra, e o amuleto só multiplica o que ela soma: cada gol, vitória, goleada ou jogo sem sofrer gol, e 1 para título, fase ou competição concluída, que passa a valer 2 ("campeão 10 vezes" se cumpre com 5 títulos). Vale nos objetivos de eventos e mini-eventos e nas missões do passe (concluir, chegar a uma fase, título e pontos da missão). **Não dobra:** missões de variedade (dificuldades ou dias diferentes), Prestígio, ranking, conquistas, estatísticas, placar nem força. Duas cópias dão x3.
- **Só no modo Clássico**, nas cinco dificuldades (Bronze, Prata, Ouro, Lendário e Imortal), solo e online, que são as que pagam moeda da conta. O Personalizado não paga nada e nunca gasta amuleto. O Faro só rende no Lendário e no Imortal.
- **Gasto ao salvar a competição concluída**, e só se o amuleto rendeu algo. O que foi gasto sai dos aplicados e o que não rendeu continua aplicado para a próxima. Competição abandonada não gasta. Dois aparelhos com o mesmo item: só um consome.
- **Depois do evento**, o amuleto de evento fica no Inventário como recordação, marcado como encerrado, e não pode mais ser equipado. O aviso diz até quando dá para usar.
- **Nome da categoria:** Amuletos. Padrão "... em Dobro".

## Como usar (decisão de 2026-11-21: aplicar no Inventário, sem etapa na criação da competição)
- **Aplicar:** Inventário, na aba **Itens**, na sub-aba **Amuletos** (abas sublinhadas como as do Cosméticos, ao lado de **Outros**, que guarda moedas especiais e materiais, sem pílulas). O painel "Aplicados" mostra os dois espaços e a ficha de cada amuleto tem "Aplicar" e "Cancelar". Aplicar não gasta nada. Cancelar é aplicar uma lista menor.
- **Onde fica:** na conta, em `profiles.armed_amulets` (criado na migração `0064`, IDs unificados pela `0068`), devolvido em `account.armedAmulets` junto do perfil, sem leitura extra. Sincroniza entre aparelhos e vale para solo e online, porque o servidor lê a lista ao salvar a competição (o cliente nunca manda amuletos).
- **Valem para a próxima competição que for salva**, mesmo que ela já esteja em andamento. Aplicar no meio só muda quando o item é gasto, nunca dá vantagem de jogo, e o item é gasto do mesmo jeito.
- **Rota:** `PUT /api/account/amulets` com `{ amulets }`. Valida ids, no máximo 2, usável agora (Faro só com o evento ativo) e não mais cópias do que o estoque. Custo: uma leitura de estoque (no máximo 2 chaves) e uma escrita.
- **Titularidade em Dobro** dobra cada titularidade da competição. No solo o cliente manda a contagem simples (`startsBase: true`, até `jogos` por carta) e o servidor multiplica pelo amuleto que ele mesmo gastou, então sem o item gasto nada dobra. No online o servidor aplica o multiplicador em `recordOnlineEventCardStarts`. Clientes antigos, sem `startsBase`, ainda mandam a contagem dobrada e valem até `jogos × multiplicador`.

## Home: amuletos aplicados
- A Home mostra os amuletos aplicados como **chips redondos pequenos com a arte, no canto inferior direito do escudo**, com ou sem campanha salva (sem campanha, no canto do leque de cartas), no celular (`HomeMobile`), no PC (`HomeDesktop`) e no tablet (`HomeDashboard`). Tocar num chip abre uma ficha curta com "Abrir Inventário" e "Cancelar amuleto".
- Os dados vêm de `account.armedAmulets`, que já está carregada: custo zero no D1.

## Resgate nas Novidades (2026-11-21)
- Um item das Novidades pode ter **resgate**: um botão "Resgatar" no card que entrega itens ao Inventário. Serve para premiar a atualização, e o primeiro uso é o kit de lançamento dos amuletos, com **1 de cada**.
- **Dados:** campo opcional `resgate` em `PatchNoteItem` (`shared/patchNotes.ts`), com itens e quantidades. O servidor lê a mesma lista e **não confia no cliente**.
- **Concessão única** por conta e por item: `grantItemsOnceStatements` (`server/inventory.ts`) com `ref = patchnote:<versão>:<item>`. O ledger `inventory_grants` já garante isso.
- **Custo no D1:** ao abrir as Novidades com conta, uma leitura por prefixo dos resgates da conta (poucas linhas). Ao resgatar, uma escrita no ledger e uma por amuleto, num lote só, uma vez na vida.
- O item chega ao Inventário com a marca de novidade que já existe. Visitante vê o card, com "Entre para resgatar".
- Sem prazo por enquanto.

## Arte (aprovada pelo usuário em 2026-11-21 e instalada)
- **Arquivos ativos:** `client/public/amuletos/{cofre,recompensa,competicao,progresso,titularidade,faro}.webp`, 192 px, fundo transparente. Os antigos `gols.webp` e `vitorias.webp` permanecem para clientes com o bundle anterior. Listados em `AMULET_ART` (`lib/screenArt.ts`) e pré-carregados em `ACCOUNT_SCREEN_ART` (`lib/appPrefetch.ts`).
- **Chips da Home:** usam a mesma arte, com o cordão. Não haverá versão sem cordão (a prévia de 30 a 56 px continua legível). Preferir chips de 36 px ou mais.
- **Como foi feita:** `codex exec` com um prompt de folha única em fundo magenta `#FF00FF` (o verde dos objetos engole o trevo), recorte por componentes conectados e desmistura da borda creme. Sem referência dos ícones grafite.
- **Os amuletos não seguem o estilo dos ícones do jogo** (grafite e ouro de `client/public/objects/`). Ícone é interface, amuleto é um objeto colecionável, com identidade própria.
- **Estilo:** talismãs de torcida brasileira em ilustração 2D chapada, como figurinha: contorno azul-marinho grosso e uniforme, cores lisas e um tom de sombra. Todos usam o mesmo cordão trançado padronizado; um amuleto novo deve manter esse modelo sem inventar outra forma de cordão.
- **Objetos:** Cofre = trevo com moeda, Recompensa = patuá de pano, Gols = bola com rede, Vitórias = ferradura, Competição = olho grego, Titularidade = mini camisa listrada, Faro de Artilheiro = chuteira dourada. Progresso em Dobro = troféu dourado com faixa verde-água e bola, gerado por IA no mesmo padrão de cordão e acabamento.
- **Sem texto dentro da arte.** O "x2" e os nomes vêm da interface, porque texto gerado por IA é o que mais denuncia a imagem.
- **Formato:** WebP com fundo transparente, quadrado, pequeno, entrando na tela de abertura (`lib/screenArt.ts`) para nada carregar na frente do jogador.
- **Prévia:** comparação conjunta em `.tmp-amuletos-juntos.png`; o arquivo temporário não faz parte do catálogo nem do build.

## Catálogo
| Amuleto | Dobra | Duração |
|---|---|---|
| Cofre em Dobro | moeda da conta paga no fim da competição | próxima competição |
| Recompensa em Dobro | envelope e pacote da competição | próxima competição |
| Progresso em Dobro | a competição que entra num objetivo de evento ou mini-evento, ou numa missão do passe, conta em dobro (gols, vitórias, títulos, fases, competições) | próxima competição |
| Titularidade em Dobro | titularidades que sobem o nível ★ de **qualquer Única de evento** do Álbum, sem mexer na estatística da carta | a próxima competição |
| Faro de Artilheiro (Kane) | Prestígio do evento do Kane. Cada evento batiza o seu | próxima competição |

## Onde obter (por enquanto, só Loja e evento principal)
| Amuleto | Onde | Moeda |
|---|---|---|
| Progresso em Dobro | Loja da conta, sempre | moeda da conta |
| Recompensa em Dobro | Loja da conta, sempre | moeda da conta |
| Faro de Artilheiro | Loja da conta, só enquanto o evento do Kane estiver ativo | moeda da conta |
| Cofre em Dobro | loja do evento principal | Prestígio |
| Titularidade em Dobro | loja do evento principal | Prestígio |

## Preços atuais
| Amuleto | Preço | Disponibilidade |
|---|---:|---|
| Cofre em Dobro | 50 Prestígios | Loja do evento principal |
| Recompensa em Dobro | 400 moedas da conta | Loja da conta |
| Progresso em Dobro | 800 moedas da conta | Loja da conta |
| Titularidade em Dobro | 100 Prestígios | Loja do evento principal |
| Faro de Artilheiro | 300 moedas da conta | Loja da conta durante a Bola de Ouro |

Os valores vêm do catálogo em `shared/game/amulets.ts`; os itens de Prestígio da loja do evento são conferidos contra esse catálogo em `server/amulets.test.ts`.

## Conversão dos amuletos anteriores (migration 0068)
- O estoque de `consumable:gols`, `consumable:vitorias` e `consumable:competicao` é somado em `consumable:progresso`; as linhas antigas são removidas.
- Os IDs antigos em `profiles.armed_amulets` viram `progresso`, na mesma ordem e mantendo cópias repetidas. Assim os espaços aplicados continuam equivalentes.
- O snapshot `user_inventory_seen.quantities` também soma as quantidades convertidas, para o Inventário não sinalizar tudo como novo.
- Relatórios de competições antigas não são alterados; seguem mostrando os multiplicadores separados que tinham quando foram salvos.

- **Cofre não é vendido por moeda da conta**: gastar moeda para dobrar moeda não faria sentido. Por isso ele fica na loja do evento, que usa Prestígio.
- Cofre e Titularidade não são exclusivos do Kane: toda loja de evento principal futuro pode vender os mesmos.
- Fora de escopo por enquanto: passe da temporada, missões, conquistas, Top da temporada e mini eventos como origem.

## Loop
Jogar competições ranqueadas gera moeda e Prestígio. Parte disso vira amuleto. O amuleto faz a próxima competição render mais ou avançar mais rápido em missões, eventos e Únicas. Gastar Prestígio em amuleto tira pulls do banner, e isso é a escolha do jogador.

## Interação com sistemas existentes
- **Inventário:** `shared/game/inventory.ts` define consumíveis com `source` e `validUntil`; `server/inventory.ts` e o ledger garantem concessão única.
- **Pagamento:** `syncCampaignGrants` (`server/album.ts`) calcula moeda e envelope depois, a partir do histórico. Por isso o amuleto precisa estar gravado no `report_json` quando a competição é salva.
- **Contadores:** eventos e missões do passe leem o histórico em lugares diferentes. Uma função única em `shared/` aplica o multiplicador nos dois.
- **Únicas de evento:** `eventCardProgress.starts` e `user_event_card_progress` já existem. O amuleto multiplica o que entra ali.
- **Prestígio:** carteira da campanha do evento, 1 por gol em competição completa no Lendário ou Imortal.
- **Telas:** sub-aba Amuletos da aba Itens do Inventário (painel Aplicados e ficha), chips da Home, Loja da conta (aba Itens, sub-aba Amuletos) e loja do evento principal.

## Implementação (fonte atual: o código)
- **Catálogo e regras:** `shared/game/amulets.ts` (ids, preços, `amuletPays`, `amuletNote`, `buildAmuletReport`, multiplicadores) e `shared/game/inventory.ts` (cada amuleto é um consumível `consumable:<id>`). Testes: `shared/game/amulets.test.ts`, `server/amulets.test.ts`, `server/amulet-migration.test.ts`.
- **Gasto e relatório:** `spendAmulets`, `refundAmulets`, `armedWithout` e `armedAmuletsUpdateStatement` em `server/inventory.ts` (uma baixa condicional por tipo de amuleto, `quantity >= n`). Solo em `historyCreate` (`server/account-api.ts`), que lê `account.armedAmulets` (o cliente não manda amuletos e qualquer `report.amulets` dele é descartado), gasta o que rende, devolve o item se o salvamento falhar e tira os gastos dos aplicados no mesmo lote do histórico. Online em `server/competition-persistence.ts`, que lê os aplicados na mesma consulta de perfis que já existia, sem leitura extra, e salva o histórico e a baixa dos aplicados no mesmo lote. A baixa compara a lista lida no início para preservar uma aplicação/cancelamento mais recente. O efeito mora em `report.amulets` (`coins`, `reward`, `goals`, `wins`, `competitions`, `starts`, `prestige`); Progresso em Dobro preenche `goals`, `wins` e `competitions` juntos.
- **Quem lê o efeito:** moeda e envelope em `syncCampaignGrants` (`server/album.ts`), Prestígio em `syncMainEventCompetitionCredits` (`server/main-events.ts`), objetivos de eventos em `evaluateGameEvent` (`shared/game/events.ts`, qualquer objetivo que a competição cumprir), missões do passe em `SeasonMissionRow.weight` (competições, fases, títulos e pontos; missões de variedade ficam de fora), titularidade em `eventCardStarts(..., boost)` (`shared/game/album.ts`). Ranking, conquistas e estatísticas ficam intocados.
- **Compra:** `buyAmulet` e a rota `POST /api/account/album/buy-amulet` (Loja da conta, moeda da conta), e itens `kind: 'amulet'` repetíveis na loja do evento (`shared/game/mainEvents.ts`, `server/main-events.ts`, em Prestígio).
- **Novidades:** `PatchNoteItem.id` e `resgate`, rotas `GET /api/account/patch-claims` e `POST /api/account/patch-notes/claim` (`server/patch-claims.ts`, concessão única por `inventory_grants`). Custo: uma leitura por prefixo ao abrir as Novidades e, ao resgatar, uma escrita no ledger mais uma por amuleto, uma vez na vida.
- **Cliente:** painel "Aplicados" e botões Aplicar e Cancelar em `InventoryPage`, `applyAmulets` no `AccountContext` (`PUT /api/account/amulets`), `AmuletChips` na Home (`client/src/components/amulets/`), `AmuletShop` na Loja, e a seção Amuletos na Consulta. A partida não guarda amuletos. O `ReportPage` só usa `account.armedAmulets` para contar a titularidade em dobro.
- **Próximas missões do passe:** se uma missão passar a somar gols ou vitórias, inclua esses contadores em `SeasonMissionRow` e aplique o peso único do Progresso ao total. Missões de variedade continuam contando fatos distintos, sem multiplicador.
- **Migration 0068:** converte apenas estoques, perfis aplicados e snapshots que contenham uma chave antiga. Atualiza até uma linha de estoque, um perfil e um snapshot por conta afetada, removendo até três linhas antigas. Não altera históricos nem adiciona leituras ou escritas nas partidas futuras.
- **Custo no D1 em partidas:** até duas linhas de estoque (uma por tipo equipado), só para quem equipou, mais uma atualização condicional do perfil no mesmo lote que já grava o histórico. Não há leitura extra nem linha por partida.
- **Regra aprovada em 2026-11-22:** Gols, Vitórias e Competição em Dobro viraram Progresso em Dobro, e a regra ficou uniforme: um peso único por competição (`CareerCompetition.amuletWeight`, o maior dos três contadores do relatório, que o Progresso grava iguais) multiplica a soma de **todo** objetivo (`evaluateGameEvent`) e as missões do passe que contam (`weight` em `SeasonMissionRow`). Não há mais `unit` por objetivo, então um objetivo novo dobra sozinho, sem marcar nada. Relatórios antigos mantêm o que tinham.
- **Verificado em 2026-11-22:** 62 testes relacionados passaram, incluindo conversão dos estoques, aplicações, snapshots, histórico legado, efeitos em eventos e passe nos fluxos solo e online. `pnpm check` também passou.
- **Verificado em 2026-11-21:** `tsc` limpo, testes do servidor e do compartilhado, e no navegador (celular) o resgate nas Novidades, aplicar e cancelar no Inventário e o chip na Home com campanha salva. **Não verificado visualmente:** os chips sem campanha (leque de cartas), no tablet e no PC depois do retrabalho, a loja de amuletos e o fluxo online com duas contas.
- **Pontos em aberto:** com o Faro de Artilheiro, o contador "gols convertidos" do evento passa a mostrar o valor dobrado (ele divide os pontos por gol). Os preços atuais podem ser reavaliados com dados reais de jogo.

## MVP (plano original)
1. Registro dos amuletos em `shared/` (efeito, duração, onde vale) e itens consumíveis no inventário.
2. Dois espaços aplicados no Inventário (`profiles.armed_amulets`) e a rota `PUT /api/account/amulets`.
3. Amuletos gravados no relatório da competição e baixa no salvamento, em lote.
4. Efeito de moeda e de recompensa em `syncCampaignGrants`.
5. Peso único de Progresso em Dobro aplicado em todo objetivo de evento e missão do passe que conta.
6. Titularidade em Dobro e Faro de Artilheiro.
7. Venda na Loja da conta e na loja do evento principal.

## Fora do escopo
Buff de força, placar, estatística, ranking ou conquista. Créditos da campanha. Origem por passe, missões, conquistas ou Top da temporada. Expiração e remoção automática do item de evento.

## Ordem de construção
1. Cofre em Dobro de ponta a ponta (aplicar, relatório, baixa, pagamento), que valida todo o encanamento.
2. Contadores (Gols, Vitórias e Competição).
3. Titularidade em Dobro e Faro de Artilheiro.
4. Lojas e Recompensa em Dobro, por último, com os preços ajustados depois de testar.

## Riscos
- **Preços:** ajustar depois de testar. Sem limite por conta nem por semana por enquanto, o preço já regula.
- **Solo é calculado no cliente:** o servidor valida a posse do item na hora da baixa.
- **Dois leitores de contador:** missões e eventos precisam usar a mesma função, senão um dobra e o outro não.
- **Treino e guia:** a partida de treino não muda (os amuletos não passam por ela). Levar o catálogo para `shared/game/reference/`.
- **Custo no D1:** uma escrita no lote do salvamento por amuleto gasto e nenhuma linha por partida. O efeito entra no `report_json`.

## Ideias descartadas nesta sessão
Seguro de Campanha, Escudo de Sequência, Leilão de Repetidas, Faro de Pacote, Passe Acelerado, créditos da campanha dobrados, desconto de treino, Cofre em Dobro na Loja da conta (circular), slot separado de evento.

## Em aberto
- **Arte do Progresso em Dobro:** troféu dourado com faixa verde-água e bola, gerado com IA a partir dos outros amuletos (mesmo cordão e acabamento), em `/amuletos/progresso.webp`. Os arquivos antigos (`gols`, `vitorias`, `competicao`) ficam só para clientes no pacote anterior.
- **Preços** definidos pelo usuário: Progresso em Dobro 800 moedas, Recompensa em Dobro 400, Faro de Artilheiro 300, Cofre em Dobro 50 Prestígios e Titularidade em Dobro 100.
