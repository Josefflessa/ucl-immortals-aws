# Feature: Álbum de figurinhas
**Data**: 2026-10-10 · **Tamanho**: G · **Status**: implementado (2026-10-10)

## Implementação
- Regras: `shared/game/album.ts` (páginas, níveis, pacotes, economia) e `shared/game/clubRewards.ts`.
- Servidor: `server/album.ts` + rotas `/api/account/album*` em `server/account-api.ts`; migração `0018_album.sql`.
- Cliente: `client/src/contexts/AlbumContext.tsx` e `client/src/components/album/` (livro, ficha, abertura, aviso de pacotes e carreira por carta). Tela em 3 abas: **Minhas cartas** (todas / repetidas, com aplicar e vender em lote; em Todas, dá para ordenar também por gols, assistências, nota média, partidas, desarmes e defesas da carreira, ver [estatisticas-por-carta.md](estatisticas-por-carta.md)), **Páginas** e **Catálogo**. Pacotes e envelopes são abertos no **Inventário** da conta (ver [inventario-da-conta.md](inventario-da-conta.md)).
- No catálogo mobile, cartas Únicas de evento mostram a posição/ícone em uma linha e o nome completo do evento na linha abaixo, sem truncar a origem.
- A origem das cartas exclusivas é montada em `client/src/components/album/albumData.ts` a partir dos catálogos de eventos, temporadas e banners. Banners de eventos principais também devem registrar sua carta em destaque com o período correto para que o Álbum mostre o evento de origem e onde obtê-la.
- As fichas do catálogo e da coleção incluem estatísticas acumuladas da versão exata da carta por dificuldade (partidas, gols, assistências e dados da partida). A conta agrega somente quem entrou em campo; a migration `0045_player_card_career_stats.sql` guarda uma linha por carta e dificuldade. O modo online calcula no servidor; o relatório solo envia totais validados junto do histórico idempotente. As validações aceitam cartas conhecidas vendidas depois de atuar. Como snapshots antigos não guardam os dados detalhados, a contagem começa em campanhas salvas após a ativação. Especificação: [estatisticas-por-carta.md](estatisticas-por-carta.md).
- Níveis nas cartas próprias: prop `showAlbumLevel` do `PlayerCard` (draft, Meu Time, mercado, relatório).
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
- **Só clubes com 10+ cartas têm página própria** (hoje 47 de 121). Os demais entram numa
  **página compartilhada por região** ("Outros clubes da Inglaterra", "…da Itália", "…do Brasil",
  "…do Resto do Mundo"), com as figurinhas agrupadas por clube. Quando um clube chega a 10 cartas,
  ganha página própria automaticamente.
- **Vaga**: vazia (silhueta numerada) ou colada (a carta, com o nível em estrelas).
- **Página**: contador "31/40" com barra; destaque para páginas quase completas ("falta 1!").
- **Progresso total**: "Álbum 38% · 12 páginas completas".

## De onde vêm as figurinhas
- **Pacotes por dificuldade** (Bronze, Prata, Ouro, Lendária, Imortal), com 5 cartas e chances
  por carta. Ouro: 34% Prata, 52% Ouro, 12,9% Lendária, 1% Imortal e 0,1% Única; Lendário:
  60% Ouro, 35,5% Lendária, 4% Imortal e 0,5% Única; Imortal: 32% Ouro, 54,5% Lendária,
  12% Imortal e 1,5% Única. Pacotes Prata, Ouro, Lendário e Imortal garantem ao menos uma carta da raridade
  indicada ou melhor; envelopes usam as mesmas chances, mas não têm garantia.
- **Campeão** na dificuldade X → 1 pacote X (5 figurinhas). Primeiro título numa dificuldade → +1 pacote.
- **Toda campanha terminada após a ativação do álbum da conta** → 1 envelope (2 figurinhas) da dificuldade jogada.
- A ativação acontece automaticamente ao carregar os dados da conta ou salvar uma campanha; não exige abrir a tela do álbum. Campanhas anteriores à ativação não recebem pacotes retroativos. Ao voltar para o menu, o álbum sincroniza campanhas persistidas pelo servidor da sala.
- **Loja do Álbum** → pacotes Bronze, Prata e Ouro por pontos; Lendário e Imortal não são vendidos.
- Lendário e Imortal **não** são vendidos: só por título.
- **Banner 3 sazonal (Halloween 2026)**: sorteia as cartas em destaque, incluindo a Única de Halloween do Suárez. Disponível de 28/10/2026 às 19h até 6/11/2026 às 23h59, horário de Brasília.

## Inventário da conta
- Pacotes e envelopes ficam no Inventário da conta (item da barra de navegação), não no Álbum; ao ganhar:
  "Abrir agora" ou "Guardar no Inventário". Detalhes em [inventario-da-conta.md](inventario-da-conta.md).
- Na abertura, a animação começa logo após o rasgo ou toque no envelope com uma carga visual grafite enquanto o servidor sorteia; a cor da raridade entra quando o resultado chega.
- As repetidas são cartas, não itens: ficam em `user_stickers.spare` e aparecem em Minhas cartas → Repetidas.

## Repetidas, níveis e Loja do Álbum
- **Únicas de evento**: evoluem por partidas concluídas como titulares, sem cópias ou moedas. ★1 ao conquistar, ★2 com 100 partidas, ★3 com 200, ★4 com 300 e ★5 com 400. Progresso permanente por conta, acumulado entre campanhas solo e online; replays, saves repetidos e reconexões não contam novamente. Únicas da loja e demais cartas mantêm a evolução por cópias. Os bônus continuam iguais aos outros níveis e são congelados no início de cada competição.
- **Ficha da carta no celular (abaixo de 640px):** tela cheia com a carta no centro de um anel de setores (`RadialActionRing`, ver [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md)). Os setores dependem do que a carta pode mostrar. **Carta que o jogador tem:** **Ficha** (geral com bônus de nível, posição, país, 8 atributos, clube e liga, disponibilidade com a origem em uma linha, como "Veio do evento X", e a página do álbum), **Evolução** (nível, trilha ★1–★5 com a barra proporcional às cópias, depois aplicar e vender cópias repetidas e a recompensa do ★5, tudo no mesmo painel para a trilha andar ao aplicar uma cópia, com a quantidade de repetidas no selo) e **Carreira** (estatísticas por dificuldade). Evolução só existe quando há registro da carta no álbum, então uma exclusiva de evento ainda sem partidas tem só Ficha e Carreira. **Carta que falta:** **Ficha** e **Como obter** (pacotes e envelopes que sorteiam a raridade, ou a regra da exclusiva), e esse mesmo "como conseguir" aparece direto no resumo sob o anel, porque é o que quem abre uma carta que não tem quer saber. Não há setor de Zoom nem de Origem: tocar na carta amplia a própria carta até o centro da tela, sem abrir outro modal, e some com o anel e o resto (tocar em qualquer lugar volta). Cada setor abre um painel que sobe de baixo, e o anel encolhe para o topo. A carta e a moldura do nível são dimensionadas juntas para caber no disco central (`albumFrameOverflow`). Do `sm` para cima continua a ficha larga de antes. Código: `StickerSheet.tsx` (monta setores e painéis), `StickerRadialView.tsx` (tela), `CardFicha.tsx`, `LevelRail.tsx` e `CardOrigin.tsx`. Revisão visual: `#anel-radial` (carta que tem) e `#anel-radial-faltando` (carta que falta) no dev server.
- **Ficha da carta do catálogo no celular (abaixo de 640px):** o mesmo anel (`CatalogCardRadial.tsx`), adaptado ao que o catálogo é: um navegador de todas as cartas, então a carta aparece sempre colorida e a ficha é só de leitura. Setores: **Ficha** (atributos base e a origem, se a carta está no álbum), **Versões** (só quando o jogador tem mais de uma carta no catálogo, com o número no selo: lista ordenada pelo geral, a atual destacada, ✓ nas que a conta tem, e tocar numa troca a carta sem fechar a ficha), **No álbum** (só com conta: carta que a conta tem mostra o nível e o trilho como no álbum, sem aplicar nem vender, e manda abrir a carta em Minhas cartas; carta que falta mostra como conseguir) e **Carreira**. A carta do anel é sempre a base, sem moldura nem bônus de nível. O resumo sob o anel diz "No seu álbum" com clube e liga, "Fora do seu álbum" com como conseguir, ou, para visitante, clube, liga e geral. Do `sm` para cima o catálogo continua com a ficha larga. Revisão visual: `#anel-radial-catalogo`, `#anel-radial-catalogo-faltando`, `#anel-radial-catalogo-sem-versao` (jogador com uma única carta, sem o setor Versões) e `#anel-radial-visitante`; a página `#anel-radial` tem uma barra no topo para alternar entre todos os estados (álbum e catálogo).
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
