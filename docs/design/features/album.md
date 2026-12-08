# Feature: Álbum de figurinhas
**Data**: 2026-10-10 · **Tamanho**: G · **Status**: implementado (2026-10-10)

Em 2026-11-16, por pedido do usuário, as cartas de José Rodríguez (Vasco), Juan Nardoni (Grêmio), José López (Palmeiras) e Rafael Borré (Internacional) saem do catálogo, dos sorteios e das coleções, incluindo cópias já obtidas. A migração cancela trocas em andamento que as incluam e remove as cópias; recompensas já recebidas e histórico ficam preservados. Campanhas em andamento mantêm seus snapshots para não quebrar escalações ou partidas já geradas.

## Implementação
- Regras: `shared/game/album.ts` (páginas, níveis, pacotes, economia) e `shared/game/clubRewards.ts`.
- Servidor: `server/album.ts` + rotas `/api/account/album*` em `server/account-api.ts`; migração `0018_album.sql`.
- Cliente: `client/src/contexts/AlbumContext.tsx` e `client/src/components/album/` (livro, ficha, abertura, aviso de pacotes e carreira por carta). Tela em 3 abas: **Minhas cartas** (todas / repetidas, com aplicar e vender em lote; em Todas, dá para ordenar também por gols, assistências, nota média, partidas, desarmes e defesas da carreira, ver [estatisticas-por-carta.md](estatisticas-por-carta.md)), **Páginas** e **Catálogo**. Pacotes e envelopes são abertos no **Inventário** da conta (ver [inventario-da-conta.md](inventario-da-conta.md)).
- No catálogo mobile, cartas Únicas de evento mostram a posição/ícone em uma linha e o nome completo do evento na linha abaixo, sem truncar a origem.
- A origem das cartas exclusivas é montada em `client/src/components/album/albumData.ts` a partir dos catálogos de eventos, temporadas e banners. O tipo de origem (`ExclusiveKind`) segue as quatro formas exclusivas descritas em “Como se obtém uma Única”. A carta em destaque de um evento principal deve registrar o período correto para que o Álbum mostre o evento de origem e onde obtê-la.
- As fichas do catálogo e da coleção incluem estatísticas acumuladas da versão exata da carta por dificuldade (partidas, gols, assistências e dados da partida). A conta agrega somente quem entrou em campo; a migration `0045_player_card_career_stats.sql` guarda uma linha por carta e dificuldade. O modo online calcula no servidor; o relatório solo envia totais validados junto do histórico idempotente. As validações aceitam cartas conhecidas vendidas depois de atuar. Como snapshots antigos não guardam os dados detalhados, a contagem começa em campanhas salvas após a ativação. Especificação: [estatisticas-por-carta.md](estatisticas-por-carta.md).
- Níveis nas cartas próprias: prop `showAlbumLevel` do `PlayerCard` (draft, Meu Time, mercado, relatório).
- Draft online: cada carta aparece com o nível e os bônus congelados do dono (`competitionAlbumLevel` e `competitionAlbumPageBonus`, tirados na largada da sala), nunca com o nível de quem olha. Revelação, Mesa e time de rival leem a carta do assento de quem pegou (`cardOfPick`). O overall do histórico, do mini campo e da carta vêm de `getDraftCardStats` (`shared/game/engine/chemistry.ts`), e Visão e Compostura da carta em mãos levam o mesmo bônus. As posições que faltam e as novas opções são sempre as do próprio jogador, também na vez dos outros.
- Espaço das molduras: `PlayerCard` usa `AlbumFrameSpace mode="reserve"` e cancela o alcance máximo com margens negativas para manter as cartas alinhadas; a arte ainda pode avançar nos vãos da grade. Para isolar uma carta de títulos, nomes ou rótulos, use `mode="room"` com o nível, o ID e as dimensões já escaladas, ou a opção `frameRoom` do `PlayerCard` (o mesmo alcance máximo, mas como espaço real e sem depender do nível; usada na revisão, na espera e no erro do Turbinar). As prévias e revelações dos pacotes da competição usam esse modo e mostram o nível da conta no Álbum. Grades largas usam colunas que comportam a moldura inteira.
- Moldura/fundo de clube: `client/src/components/account/ClubRewards.tsx`, usados em `AvatarFrame` e no perfil.

## Pitch
No modo com conta, o álbum vira uma coleção de verdade: você ganha pacotes jogando, cola as
figurinhas nas páginas de cada clube, usa as repetidas para evoluir a moldura dos jogadores
(★1 a ★5) ou vende para comprar mais pacotes, e fecha times para ganhar recompensas do clube.

## Objetivo / fantasia
Equilibrar vontade de completar, orgulho de exibir e motivo para jogar mais.
"Estou completando o maior álbum da história da Champions — e meus craques favoritos têm a moldura mais rara."

## Como o álbum funciona
- **Organização**: por liga → uma página por clube → uma vaga para cada carta daquele clube
  (versões normais, versões de clube e Únicas).
- **Só clubes com 10+ cartas têm página própria** (em 2026-11-14, após a expansão do catálogo, 95 de 216 clubes com cartas). Os demais entram numa
  **página compartilhada por região** ("Outros clubes da Inglaterra", "…da Itália", "…do Brasil",
  "…do Resto do Mundo"), com as figurinhas agrupadas por clube. Quando um clube chega a 10 cartas,
  ganha página própria automaticamente.
- **Vaga**: vazia (silhueta numerada) ou colada (a carta, com o nível em estrelas).
- **Página**: contador "31/40" com barra; destaque para páginas quase completas ("falta 1!").
- **Progresso total**: "Álbum 38% · 12 páginas completas".

## De onde vêm as figurinhas
- **Pacotes por dificuldade** (Bronze, Prata, Ouro, Lendária, Imortal), com 5 cartas e chances por carta
  (`TIER_ODDS` em `shared/game/album.ts`). Bronze: 80% Bronze, 18% Prata, 1,5% Ouro, 0,3% Lendária, 0,1% Imortal, 0,1% Única. Prata: 45% Bronze, 46,5% Prata, 8% Ouro, 0,3% Lendária, 0,1% Imortal, 0,1% Única. Ouro: 15% Bronze, 45% Prata, 35% Ouro, 4,5% Lendária, 0,4% Imortal, 0,1% Única. Lendário: 5% Bronze, 10% Prata, 60% Ouro, 22% Lendária, 2,5% Imortal, 0,5% Única. Imortal: 2% Bronze, 5% Prata, 43% Ouro, 42% Lendária, 7,5% Imortal, 0,5% Única.
  (Em 2026-11-15 o usuário pediu para reforçar a raridade do próprio pacote e voltou às chances anteriores. Em 2026-11-17 pediu para reduzir as chances e arredondar os percentuais.)
  **Não há raridade garantida** (a garantia foi removida em 2026-11-14 a pedido do usuário, porque deixava o jogo fácil).
  Envelopes (2 cartas) usam as mesmas chances.
- **Campeão** na dificuldade X → 1 pacote X (5 figurinhas). Primeiro título numa dificuldade → +1 pacote.
- **Toda campanha terminada após a ativação do álbum da conta** → 1 envelope (2 figurinhas) da dificuldade jogada.
- A ativação acontece automaticamente ao carregar os dados da conta ou salvar uma campanha; não exige abrir a tela do álbum. Campanhas anteriores à ativação não recebem pacotes retroativos. Ao voltar para o menu, o álbum sincroniza campanhas persistidas pelo servidor da sala.
- **Loja do Álbum** → pacotes dos cinco níveis por moedas da conta (Bronze 50, Prata 100, Ouro 180, Lendário 260, Imortal 400, `SHOP_PACK_PRICE`, baixados em 2026-11-15 a pedido do usuário, com desconto maior nos pacotes mais caros).
- **Banner 2** (aba na Loja) → 1 carta custa 50 moedas. A Única em destaque do dia sai **das mesmas 31 Únicas do pool geral** que os pacotes e envelopes do Álbum podem dar, e há uma Única garantida no 40º sorteio. A Única que sai do banner é uma figurinha comum (não exclusiva), na página do clube dela.
- **Banner sazonal (Banner 3, aba “Sazonal” na Loja), Halloween 2026**: sorteia as cartas em destaque, incluindo a Única de Halloween do Suárez. Disponível de 28/10/2026 às 19h até 6/11/2026 às 23h59, horário de Brasília.

## Como se obtém uma Única (2026-11-14)
Decisão do usuário: toda Única entra por **uma de cinco formas**, e este é o vocabulário único do jogo (docs, Álbum, Loja e código). Uma carta nunca pertence a duas formas. Em 2026-11-14 o Pacote e o Banner 2 viraram uma forma só (o pool geral de 31 Únicas), então só restam quatro formas exclusivas.

| Forma | Como sai | Exclusiva? | Exemplos |
|--|--|--|--|
| **Pacote e Banner 2** | Pool geral de **31 Únicas** (`UNIQUE_CARDS`: as 12 de `uniqueCards.ts` e as 19 de `banner2UniqueCards.ts`). Saem em todos os níveis de pacote e envelope (por carta: 0,1% no Bronze, Prata e Ouro, 0,5% no Lendário e Imortal) e no Banner 2 da Loja, com uma Única em destaque por dia (rotação à meia-noite de São Paulo) e garantia no 40º sorteio. São figurinhas comuns do Álbum, na página do clube. | Não | Kaká, Cruyff, Cristiano, Seedorf, Ceni |
| **Evento principal** | Banner dentro da página da campanha, com moeda e catálogo próprios. Só durante a campanha. | Sim | Harry Kane (Bola de Ouro) |
| **Mini-evento** | Objetivos do mini-evento (`GameEvent`). Algumas têm opções de escolha, definitivas, mas continuam sendo mini-evento. Fica disponível no Escolher Única de quem conquistou. | Sim | Raí, Romário, Cássio, Djalminha, Roberto Dinamite, Messi Inter Miami (Noites de Neon, 18 a 24/11/2026, junto com moldura, capa e estilo de nome) |
| **Temporada** | Prêmio de quem termina a temporada em 1º lugar no ranking. | Sim | Lampard (Temporada 0), Haaland Valhalla (Temporada 1) |
| **Banner sazonal** | Banner da Loja com janela de datas (Banner 3, aba “Sazonal”). Reservado a ofertas sazonais independentes (Halloween, Páscoa, Natal). Não volta depois. | Sim | Suárez de Halloween |

Regras de vocabulário:
- “Evento principal” e “Mini-evento” são sempre separados. O banner de um evento principal fica dentro da página dele e não ocupa o banner sazonal.
- Evento “de escolha” não é uma forma à parte, é um mini-evento com opções.
- No código: `ExclusiveKind` em `albumData.ts` (`main_event`, `mini_event`, `season`, `banner`, `seasonal_banner`). A forma Pacote não é exclusiva, então não tem origem no Álbum. Pools em `shared/game/players/index.ts`. Ao criar uma Única nova, escolha primeiro a forma.

## Leitura incremental e custo no D1 (2026-11-22)

O Álbum era o maior consumo de leitura do D1 (cerca de 45% em um dia): cada abertura relia as ~1.000 cartas da conta.

- `GET /api/account/album` devolve `syncedAt` (início da leitura menos 60 s de folga). Com `?since=<syncedAt>` o servidor lê só as cartas com `updated_at` maior (índice `idx_user_stickers_user_updated`, migração 0067) mais as de evento com progresso por partidas (esse progresso muda por gatilho, sem tocar em `user_stickers`) e devolve `stickerChanges`, o mesmo formato das ações. Moedas, itens e páginas continuam vindo inteiros (poucas linhas).
- O cliente (`AlbumContext`) faz uma leitura completa e depois só incrementais. Volta à completa a cada 10 minutos, na troca de conta e no login, o que também pega carta removida no servidor (revogação de evento), que o incremental não enxerga.
- **Regra para quem grava em `user_stickers`:** sempre atualize `updated_at`, senão a carta não chega aos outros aparelhos até a leitura completa. Marcar (trancar/favoritar) também atualiza.
- Custo esperado: de ~1.070 linhas por abertura para ~1 linha por carta alterada (zero numa abertura sem mudança), mais as tabelas pequenas. Cada escrita em carta ganha uma entrada de índice.
- Junto: o resumo do mural (chaves de recorde e melhores cartas) fica 10 minutos em cache, as listas públicas 90 s e a posição no ranking 30 s.

## Inventário da conta
- Pacotes e envelopes ficam no Inventário da conta (item da barra de navegação), não no Álbum; ao ganhar:
  "Abrir agora" ou "Guardar no Inventário". Detalhes em [inventario-da-conta.md](inventario-da-conta.md).
- Na abertura, a animação começa logo após o rasgo ou toque no envelope com uma carga visual grafite enquanto o servidor sorteia; a cor da raridade entra quando o resultado chega.
- As repetidas são cartas, não itens: ficam em `user_stickers.spare` e aparecem em Minhas cartas → Repetidas.
- **Favoritar e trancar (2026-11-17):** duas marcas por carta, em `user_stickers.favorite` e `user_stickers.locked` (migração 0061). **Favorita** é só um atalho: estrela na carta e opções **Favoritas** e **Trancadas** (com contagem) dentro do filtro **Tipo** de Minhas cartas → Todas, sem um filtro só para elas. **Trancada** protege as repetidas: não podem ser vendidas (venda unitária e em lote, erro `card_locked`, e o lote recusado não vende nada) nem entrar numa troca com amigos (a lista de troca omite a carta e, se a trava vier depois da oferta, o débito quebra o `CHECK` e a troca inteira é desfeita). Aplicar repetidas continua permitido, porque sobe o nível e é uma ação explícita. Dá para trancar uma carta sem repetidas, para proteger as próximas. As marcas são **mudadas só na ficha da carta** (`CardMarks.tsx`): botões redondos de 44px no resumo fixo do anel, e uma barra com rótulos no topo da ficha larga. Nas listas elas só **aparecem**, nunca são botões: em Minhas cartas e nas páginas, estrela e cadeado (ícones pequenos, só nas cartas marcadas) ficam fora da carta, no canto superior esquerdo do ladrilho, alinhados com a borda esquerda dela, porque a moldura de nível passa da caixa da carta e nada deve ficar por cima nem por baixo. Todo ladrilho reserva em cima e embaixo o espaço da moldura ★5 (`albumFrameOverflow`), para a moldura não ser cortada nem encostar no nome e para os nomes de uma fileira ficarem na mesma linha. **Exceção, a lista de Repetidas:** ali a estrela e o cadeado são ícones clicáveis (sem círculo, apagados quando desligados) no fim de cada linha, ao lado do "+N", porque trancar é o motivo de estar nessa lista. Vão para o cliente como máscara de bits no fim da tupla da figurinha (`CARD_MARK_*` em `shared/game/album.ts`) e são gravadas por `POST /api/account/album/mark` (1 a 100 cartas numa instrução, resposta só com as marcas, sem recarregar o álbum). Em Repetidas, o filtro Progresso ganha **Trancadas** e a venda em lote não deixa selecionar carta trancada. Vale para PC e celular.

## Repetidas, níveis e Loja do Álbum
- **Únicas de evento**: evoluem por partidas concluídas como titulares, sem cópias ou moedas. ★1 ao conquistar, ★2 com 100 partidas, ★3 com 200, ★4 com 300 e ★5 com 400. Progresso permanente por conta, acumulado entre campanhas solo e online; replays, saves repetidos e reconexões não contam novamente. Únicas da loja e demais cartas mantêm a evolução por cópias. Os bônus continuam iguais aos outros níveis e são congelados no início de cada competição.
- **Ficha da carta no álbum:** em celulares (abaixo de 640px) e PCs (1280px ou mais), abre em tela cheia com a carta no centro de um anel de setores (`RadialActionRing`, ver [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md)). No PC, os painéis dos setores ficam numa coluna à direita; no celular, sobem de baixo enquanto o anel encolhe para o topo. Em telas de 640px a 1279px continua a ficha larga. Os setores dependem do que a carta pode mostrar. **Carta que o jogador tem:** **Ficha** (geral com bônus de nível, posição, país, 8 atributos, clube e liga, disponibilidade com a origem em uma linha, como "Veio do evento X", e a página do álbum), **Evolução** (nível, trilha ★1–★5 com a barra proporcional às cópias, depois aplicar e vender cópias repetidas e a recompensa do ★5, tudo no mesmo painel para a trilha andar ao aplicar uma cópia, com a quantidade de repetidas no selo) e **Carreira** (estatísticas por dificuldade, contadas só a partir de quando a carta entra no álbum, nunca em partidas anteriores nem no Modo Personalizado). Evolução só existe quando há registro da carta no álbum, então uma exclusiva de evento ainda sem partidas tem só Ficha e Carreira. **Carta que falta:** **Ficha** e **Como obter** (pacotes e envelopes que sorteiam a raridade, ou a regra da exclusiva), e esse mesmo "como conseguir" aparece direto no resumo sob o anel, porque é o que quem abre uma carta que não tem quer saber. Não há setor de Zoom nem de Origem: tocar na carta amplia a própria carta até o centro da tela, sem abrir outro modal, e some com o anel e o resto (tocar em qualquer lugar volta). A carta e a moldura do nível são dimensionadas juntas para caber no disco central (`albumFrameOverflow`). Código: `StickerSheet.tsx` (monta setores e painéis), `StickerRadialView.tsx` (tela), `CardFicha.tsx`, `LevelRail.tsx` e `CardOrigin.tsx`.
- **Ficha da carta do catálogo:** em celulares e PCs, usa o anel de setores (`CatalogCardRadial.tsx`), adaptado ao catálogo: a carta aparece sempre colorida e a ficha é só de leitura. Setores: **Ficha** (atributos base e a origem, se a carta está no álbum), **Versões** (só quando o jogador tem mais de uma carta no catálogo, com o número no selo: lista ordenada pelo geral, a atual destacada, ✓ nas que a conta tem, e tocar numa troca a carta sem fechar a ficha), **No álbum** (só com conta: carta que a conta tem mostra o nível e o trilho como no álbum, sem aplicar nem vender, e manda abrir a carta em Minhas cartas; carta que falta mostra como conseguir) e **Carreira**. A carta do anel é sempre a base, sem moldura nem bônus de nível. O resumo sob o anel diz "No seu álbum" com clube e liga, "Fora do seu álbum" com como conseguir, ou, para visitante, clube, liga e geral. No PC os painéis ficam à direita. Em telas de 640px a 1279px continua a ficha larga. Revisão visual: `#anel-radial-catalogo`, `#anel-radial-catalogo-faltando`, `#anel-radial-catalogo-sem-versao` (jogador com uma única carta, sem o setor Versões) e `#anel-radial-visitante`; a página `#anel-radial` tem uma barra no topo para alternar entre todos os estados (álbum e catálogo).
- **Ficha da carta no celular:** seletor de quantidade e botão de venda ficam lado a lado; o botão pode dividir rótulo e valor em duas linhas para manter ambos dentro do card, com alvos de toque de pelo menos 44px.
- Persistência: migração `0038_event_card_match_levels.sql`, com contagem acumulada por campanha/carta e atualização atômica apenas da diferença. Campanhas já arquivadas não são importadas; campanhas ativas contribuem quando sincronizadas novamente. Saves antigos sem identificação passam a ter uma identificação permanente ao serem retomados.
- Figurinha nova é colada sozinha; **repetida vai para o inventário** e o jogador escolhe:
  - **Usar** para subir o nível do jogador: ★1 = 1 cópia, ★2 = 2, ★3 = 4, ★4 = 7, ★5 = 10 (total).
  - **Vender** por **pontos do álbum** (separados dos créditos da campanha).
    Valores iniciais: Bronze 5 · Prata 10 · Ouro 20 · Lendária 50 · Imortal 120 · Única 300.
- **Loja do Álbum**: pacotes Bronze/Prata/Ouro. **Não dá para comprar uma figurinha específica** (decisão de 2026-10-11): figurinhas só saem de pacotes e envelopes.

## Recompensas (só visuais)
Os níveis mudam o **desenho**, nunca a **cor**: a cor da moldura da carta já diz a raridade e as
características especiais.
- **Nível do jogador = evolução do desenho da moldura da carta**, no álbum e nas campanhas do
  dono (draft, elenco, partidas — inclusive online), sempre na cor da raridade:
  ★1 moldura normal · ★2 cantos com ornamento discreto · ★3 cantos ornamentados + estrelas
  gravadas na borda · ★4 ornamento completo com louros · ★5 ornamento completo + borda com brilho animado.
- **Arte das molduras de nível — aprovada (2026-10-10)**: minimalista art déco, crescendo para
  FORA do escudo (a carta fica intacta): ★2 contorno fino · ★3 + losangos no topo e na ponta ·
  ★4 contorno duplo + detalhes angulares nos ombros · ★5 + coroa geométrica e entalhes laterais.
  Artes em `client/public/cards/album-level-{2..5}.webp`, ligadas por `AlbumLevelFrame`
  (`PlayerCard albumLevel`), coloridas pelo aro da carta. Cor do aro (2026-10-31), em ordem de prioridade: característica
  especial, cor da Única, raridade. Uma Única com 1 característica também fica na cor dela. Com 2 características,
  metade esquerda do aro e da moldura na cor da 1ª e metade direita na da 2ª (`DUAL_RIGHT_HALF`).
  **Na integração:** ★4/★5 avançam ~8% para os lados e ~12% para cima — dar espaço nas grades e
  no campo do "meu time" onde houver cartas com nível.
- **Edições temáticas da moldura de nível (por carta)**: mesma silhueta e mesma espessura da
  padrão, com arte própria. O metal continua na cor do aro da carta, e uma camada opcional `-glow`
  mantém a cor dela por cima (por exemplo, a abóbora acesa). Registro em `ALBUM_LEVEL_FRAME_VARIANTS`
  e `ALBUM_FRAME_VARIANT_BY_CARD` (`AlbumLevelFrame.tsx`); `albumFrameOverflow(nível, cardId)` reserva o espaço.
  - **Halloween (2026-10-31)**: só `suarez_halloween_unico`. Abóbora no topo (acesa a partir do ★3),
    asas de morcego no ★4/★5, teias nos ombros, espinhos e cipó no ★5 e aranha na ponta. Folha
    aprovada em `docs/design/referencias/moldura-album-halloween-folha.webp`; recortes em
    `client/public/cards/halloween/album-frame/`.
  - **Únicas de temporada (2026-11-14)**: `lampard_unico` (Temporada 0, Gênese) e `haaland_valhalla_unico`
    (Temporada 1, Valhalla). Quem tem a carta tem a moldura, do ★2 ao ★5, sem compra de conjunto (diferente do
    Kane). Combinam com o tema de `SEASON_THEMES`. O metal é arte fixa. Aprovadas pelo usuário.
    - Gênese: ouro com um fio de azul-aço, estrela no ★2, disco solar no ★3/★4, órbitas e constelações no ★5.
    - Valhalla: ferro escuro e ouro, serpente no ★2, elmo e nó trançado no ★3, corvos e dragão no ★4, dragões de
      proa, chifres e runas no ★5.
  - **Únicas do Panteão do Olimpo (2026-11-28)**: `mbappe_olimpo_unico` e `maradona_olimpo_unico` dividem um conjunto só, `olimpo`, em `client/public/cards/olimpo/album-frame/` (quem tem a carta tem a moldura, ★2 a ★5, sem brilho). Ouro antigo em relevo: filete com folhas de oliveira no ★2, filete duplo com meandro e louros na ponta no ★3, raio alado e louros nos ombros no ★4, raio alado e louros nos ombros no ★4, e no ★5 louros colados à linha por todo o contorno, coroa e raio alado com duas safiras no entalhe do topo. O ★5 da primeira folha (arco, louros afastados e capitéis soltos) foi recusado pelo usuário e refeito. Os níveis ★2 a ★4 vêm da folha `moldura-album-olimpo-folha-2-a-4.webp` e o ★5 da `moldura-album-olimpo-folha.webp`. Folha gerada com o formato do Valhalla e a silhueta da moldura padrão como referência (o primeiro resultado saiu com silhueta pentagonal e foi refeito).
    - Folhas em `docs/design/referencias/moldura-album-genese-folha.webp` e `...-valhalla-folha.webp`; recortes em
      `client/public/cards/genese/album-frame/` e `client/public/cards/valhalla/album-frame/`. Sem camada de brilho.
    - A ponta de baixo do V foi puxada para a curva do escudo (veja a skill de molduras), por isso os encaixes
      não são os impressos pelo script de corte.
  - **Como criar outra**: gere uma folha com os 4 níveis lado a lado, sobre preto liso, usando como
    referência `docs/design/referencias/moldura-album-niveis-referencia.png` e pedindo o mesmo contorno
    e a mesma espessura. Depois rode `node scripts/cut-album-frame-sheet.mjs <folha> <pasta>`, que recorta,
    remove o fundo, extrai o brilho e imprime os encaixes. Cole os encaixes na variante, ligue a carta e
    revise em `#molduras` (dev), em todos os níveis, com 0, 1 e 2 características ativas.
- **Página compartilhada completa** → pacote Ouro na primeira conclusão; se a página crescer e for
  completada de novo, pacote Prata.
- **Fechar um time com página própria** (todos os jogadores do clube colados, qualquer nível) → de uma vez:
  - **moldura de perfil do clube** e **fundo de perfil do clube**, ambos **gerados por código** a partir
    das duas cores do clube (`shared/game/clubColors.ts`) e do brasão — nenhuma arte por clube.
    Protótipo aprovado em `client/src/components/account/ClubRewards.tsx`:
    - moldura: anel metálico na cor principal (serrilhado), filete na secundária, fios dourados,
      pontas art déco nas laterais, losango embaixo e medalhão marfim com o brasão no topo;
    - fundo: pinceladas a seco nas cores do clube, **mesma composição para todos**, brasão grande,
      inclinado, cortado pela borda e esmaecendo para a esquerda (com as cores dele); cores quase
      pretas viram grafite; brasões escuros ganham um contorno claro sutil.
  Não há degraus por nível para o time: os níveis são só da moldura da carta de cada jogador.
- **Jogador novo num clube já fechado**: as recompensas ganhas **nunca são perdidas**; a página mostra
  "Nova carta!" e volta a ficar incompleta; fechar de novo dá um pacote Ouro.

## Loop
- 30 s: abrir um pacote do Inventário, decidir o que fazer com as repetidas em Minhas cartas.
- Sessão: jogar uma campanha → envelope (e pacote se for campeão).
- Dias: fechar páginas, evoluir molduras, vender/comprar na Loja do Álbum.

## Interação com sistemas existentes
- Conta/servidor (D1): novas tabelas de inventário, figurinhas (cópias usadas por nível) e moedas do álbum.
- Fim de competição (histórico já salvo no servidor) dispara a entrega de pacotes — decidida no servidor.
- Animação de abertura de pacote existente; artes de dificuldade e de estádio existentes.
- Perfil: capas, molduras de avatar e vitrine já existem; recebem os itens de clube.
- PlayerCard: aceita a moldura de nível do dono.
- Sem conta: o álbum continua como o catálogo atual.

## MVP
1. Servidor: inventário genérico + cartas da conta + pontos do álbum; entrega no fim da campanha.
2. Tela de inventário com "Abrir"; aviso "Abrir agora / Guardar" ao ganhar.
3. Abertura de pacote (animação existente) com chances por dificuldade.
4. Páginas por clube (vazia/colada, contador, nível em estrelas).
5. Repetidas: subir nível ou vender; Loja do Álbum (pacotes Bronze/Prata/Ouro).
6. Moldura de carta por nível (álbum + campanhas).
7. Recompensa de time completo (moldura + fundo de perfil do clube) e % do álbum no perfil.

## Fora do escopo
- Qualquer efeito no jogo (força, química, frequência no draft).
- Troca de figurinhas entre jogadores.
- Texto de "história" das figurinhas; figurinha brilhante por feitos.
- Pacotes Lendário/Imortal à venda.

## Ordem de construção
1 → 3 → 4 (já dá a graça de abrir e colar) → 2 → 5 → 6 → 7.

## Riscos
- **Economia**: pacotes por campanha, preços da loja e valores de venda — não completar numa semana nem nunca.
- **Catálogo que cresce**: cartas novas reabrem páginas completas (decidir: "página atualizada" mantendo as recompensas já ganhas).
- **Servidor**: tabelas/rotas novas; entrega tem de ser à prova de trapaça.
- **Visual**: 5 desenhos de moldura de nível (sobre a cor de cada raridade) + itens de perfil por clube (muitos clubes) — gerar por template, não à mão.

## Ideias descartadas nesta sessão
- Figurinha brilhante por feitos (título, melhor em campo, gol na final) — trocada pelos níveis por repetidas.
- Verso da figurinha com a história da campanha — complicado demais para todos.
- Museu dos Imortais (salas por clube/época, visitas) — muito trabalho de arte.
- Fichas da Banca de Trocas — substituídas pela Loja do Álbum com moedas.
- Recompensas com efeito leve no jogo (draft ou +1 na carta) — só visual.
- Níveis da carta por cor (prateado/dourado) — a cor já indica raridade e características especiais; os níveis mudam só o desenho.
- Degraus de recompensa do time por nível (todos ★3, todos ★5) — o time completo dá moldura + fundo de perfil de uma vez.

## Escolher Única, na loja da competição (2026-11-14)
- A Única saiu de "Pacotes de jogador" e ganhou um item próprio na loja, **Escolher Única** (arte `client/public/shop/uniqueChoice.webp`, hexágono de aro creme como os outros itens). Custa 900 créditos (`SHOP_COSTS.uniqueCard`, era 850 e antes 750), não tem limite por campanha e só aparece para quem tem conta (sem conta não há Únicas). A oferta da rodada pode ser vista mesmo sem créditos suficientes, como a dos pacotes (só o botão de contratar fica bloqueado).
- **Comprar vários pacotes (2026-11-15):** depois da revelação de um pacote de jogador da loja da competição, a tela não fecha mais o item. "Adicionar ao banco" volta para a lista de raridades do modal Pacotes de jogador (com o saldo atualizado), e "Adicionar e abrir outro" guarda a carta e abre um pacote da mesma raridade na hora (só aparece com créditos e com carta nova na oferta da rodada; no online espera o servidor limpar o pacote antes de abrir o próximo). O pedido de reabrir fica em `ShopTab.tsx` (`reopen`). Não vale para o Caça-Talentos nem para a Escolher Única.
- **Lista completa, 900 fixo (2026-11-28):** o jogador escolhe qualquer Única que a conta tem (as 31 do pool geral no Álbum, mais as exclusivas de evento, temporada e banner sazonal, `user_event_cards`) e que ainda não está no elenco, por 900 créditos (`SHOP_COSTS.uniqueCard`, era 850). Não há mais oferta de 4 por rodada, sorteio nem "Renovar"; os campos `uniquePackOffer*` e `generateUniquePackOffer` saíram. `openUniquePack(seat, ctx, cardId)` valida que a carta está em `eventUniqueIds`, passa nos filtros do Modo Personalizado (`offerableUniqueIds`) e fora do elenco. A carta escolhida segue a revelação de sempre (`pendingUniquePack`) e entra no banco.
- **Modal (`UniqueChoiceFlow`, `ShopItemFlows.tsx`):** cartas ordenadas por overall e nome, 8 por vez com "Ver mais Únicas". A busca (nome, clube, país, sem acento) e o filtro por posição (Goleiros, Defesa, Meio, Ataque, com contagem, em uma linha rolável no celular) só aparecem com 9 ou mais Únicas disponíveis. A carta toda é o botão, com contorno dourado na escolhida, e o botão fixo no rodapé diz "Contratar <nome> · 900". Prévia em `/#turbinar` (dev).
- As Únicas gerais **não são mais entregues a todos**. Conta sem nenhuma Única: o item mostra como ganhar e não há escolha. Sem Única de boas-vindas nem migração (o usuário disse que não precisa).
- Código: `openUniquePack` (`shared/game/seatRules.ts`), mensagem online `shop_open_unique_pack` com `cardId` (`server/handlers.ts`), `loadOwnedUniqueCards` (`server/events.ts`, lido ao entrar na sala), `EventCardsSync` (`client/src/App.tsx`, no solo), `UniqueChoiceFlow` (`ShopItemFlows.tsx`) e o item em `ShopTab.tsx`. `state.eventUniqueIds` é a lista das Únicas da conta.
- Online, a lista é lida ao entrar na sala: uma Única ganha durante a partida só vale na próxima conexão.

## Pool geral de 31 Únicas (2026-11-14)
- As 19 Únicas do Banner 2 deixaram de ser exclusivas e entraram no pool geral (`UNIQUE_CARDS` em `shared/game/players/index.ts`, junto das 12 de antes). Pacotes, envelopes e Banner 2 sorteiam das mesmas 31.
- No Álbum elas são figurinhas comuns: entram nas páginas de clube (`albumCards()`), contam no progresso e saem do filtro "Exclusivas". `BANNER_2_CARDS` deixou de existir e `STORE_UNIQUE_CARDS` ficou só com as do banner sazonal e do evento principal.
- Banner 2 não grava mais posse exclusiva (`user_event_cards`): a carta é só uma figurinha (`server/album.ts`, `buyBannerDraws`). A migração `0055_banner2_cards_join_album.sql` apaga as linhas antigas `banner-2-%`. As figurinhas que as contas já tinham ficam como estão, com as cópias e o nível.
- Sem prêmio retroativo: uma página só é conferida quando chega uma carta nova dela. Como as páginas cresceram, uma página já completa volta a ser completada com o prêmio de "completar de novo" (pacote Ouro, `CLUB_PAGE_RECOMPLETE`), nunca com um lote de uma vez.
- Cada Única do pool fica menos provável nos pacotes (a chance por carta é a mesma, dividida por 31 em vez de 12). O banner é o caminho direcionado.
