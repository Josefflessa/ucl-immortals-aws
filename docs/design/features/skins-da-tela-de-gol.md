# Skins da tela de gol

**Data:** 2026-11-14 · **Tamanho:** G (catálogo, posse, equipar, prévia, arte) · **Estado:** ideias, mais duas prévias em `#animacoes` (Salão de Valhalla e Fiorde dos Corvos, passe da Temporada 1, 2026-11-14). Nada no catálogo nem no jogo, nenhum asset gerado. Qualquer cena ou animação só entra no jogo depois da prévia aprovada pelo usuário em `#animacoes`.

Pedido do usuário: um cosmético equipável novo, as "skins" da tela que aparece quando alguém faz um gol.

Complementa [efeitos-de-gol.md](efeitos-de-gol.md), que trata do **campo** (convergência dos retratos, placas de publicidade, câmera) e fala em "estilo de gol" só como nível 2, sem desenhar nada. Este documento desenha o que aquele deixou aberto: a **tela de gol em si** (`GoalCelebration`) como cosmético. Os dois se encaixam, e a decisão de revisar o overlay (tirar halo, brilho e raios) vale para as duas ideias.

## Decisões do usuário (2026-11-14)

- A skin vale **só para o gol do time de quem a equipou**. O gol sofrido continua com a tela sóbria padrão.
- O **espectador vê** a skin de quem marcou (o servidor precisa guardar a skin equipada de cada jogador na sala, como `pitchKey`).
- Uma skin tem o **mesmo esqueleto e a mesma informação** da Padrão e muda só a superfície (regra 4 dos princípios).
- A **disputa de pênaltis** usa a skin, se tiver tela de gol.
- É um cosmético da conta como os outros (posse, loja, evento, passe). Começa com **duas skins no passe da Temporada 1**: Salão de Valhalla e Fiorde dos Corvos (prévias em `#animacoes`, itens 14 a 16, componente `client/src/components/motion/GoalSkins.tsx`: o item 14 é a tela Padrão real para comparar, o 15 é o Salão e o 16 é o Fiorde). **Custo de desempenho escolhido:** a cena de cada skin é um único SVG estático (sem filtro, desfoque nem gradiente animado, sem aleatoriedade) e só pequenas peças se movem, cada uma só com `transform` e `opacity`. No jogo viram keyframes CSS com fill-mode `both`, como no `GoalCelebration`. **Ligado ao jogo (2026-11-15, o usuário disse que as duas estavam aprovadas):** catálogo `shared/game/goalSkins.ts`, visual em `client/src/components/game/match/goalSkinStyles.tsx` (as cenas são SVG únicos e estáticos, com altura que acompanha a tela), migração `0058_goal_skins.sql` (tabela `user_goal_skins` e `profiles.goal_skin_key`), `goalSkinKey` na conta (`PATCH /api/account/profile` confere a posse, `GET /api/account/appearance` devolve `goalSkins`), aba **Gol** em Personalizar com prévia que toca sozinha, prêmio do passe (`goal-skin` em `seasonPass.ts`: Salão no nível 33 da trilha Premium, Fiorde no nível 38 da trilha livre, com prévia em tela cheia como os outros cosméticos). A skin do time que marcou é congelada no time no draft (`Team.goalSkinKey`, como o gramado), então o adversário e o espectador veem a skin de quem marcou. No solo vale a da conta. `GoalCelebration` recebe `goalSkinKey` e só troca a superfície. A prévia do passe e do Personalizar é fixa e genérica (decisão do usuário, 2026-11-15): uma situação só, cartas de modelo com 'Jogador' e 'Assistente', escudo neutro e 'Seu time', sem escolher gol, hat-trick ou gol contra, só 'Repetir'. Falta ver em produção e decidir o gol decisivo e o pênalti da disputa. Falta aprovação delas e decidir trilha e nível no passe.
- "Gol decisivo" ficou sem decisão: o usuário perguntou o que é. É o gol que muda o destino do mata-mata (final, gol que classifica ou desempata). Fica fora da primeira versão.

## Como a tela de gol funciona hoje

Conferido em `client/src/components/game/match/GoalCelebration.tsx` e `client/src/pages/MatchSimPage.tsx`.

**O que aparece e em que ordem** (tudo é keyframe de `transform` e `opacity`, com fill-mode `both`):

1. 0 ms: o fundo escuro entra em 150 ms. É um gradiente radial na cor do tema (dourado se o gol é do espectador, vermelho se é sofrido) sobre quase preto.
2. 0 a 600 ms: a palavra **GOOOOOL!** (gol a favor) ou **GOL** (gol sofrido) entra grande e encolhe até o tamanho final, em `--font-display`. Tem sombra de brilho (`textShadow`).
3. 200 ms: a linha do time (escudo e nome) sobe. No gol sofrido diz "do Time".
4. 120 ms: as cartas só montam depois deste atraso (`CARDS_MOUNT_DELAY_MS`), para o título pintar primeiro. A carta de quem marcou (maior) entra com uma etiqueta GOL ou GOL CONTRA, a carta de quem deu o passe (menor) entra 180 ms depois com ASSISTÊNCIA. Cada uma tem um halo estático atrás.
5. 650 ms: a legenda com o nome do autor e "assistência de". Se for gol contra, uma linha explica "contra o próprio time · ponto para o Time".
6. 900 ms: o selo de marco, quando existe: **HAT-TRICK!** no terceiro gol do mesmo jogador, ou "2º GOL DELE NO JOGO" (e assim por diante).
7. Só no gol a favor: confete (12 peças, layout fixo) e raios girando (`goal-rays`).
8. Só no solo: o texto "TOQUE PARA CONTINUAR".

**Quanto dura** (`GOAL_CELEBRATION_MS`): 3.600 ms gol a favor, 2.800 ms gol sofrido, 3.400 ms para os dois lados no online (os dois jogadores repetem a partida em relógios próprios). Mais 220 ms de saída. O overlay **segura o relógio da repetição**, e o campo ao vivo fica suspenso enquanto ele está aberto.

**Dados que ele usa** (`GoalMoment`, montado pelo motor): time creditado, minuto, autor (`scorer`) e o time dono dele (muda no gol contra), assistente, `ownGoal`, `scorerGoalCount`, placar da casa e de fora. Mais: escudo e nome do time, nível de álbum e moldura das cartas (inclusive o conjunto de molduras do Kane), e as estatísticas efetivas de cada carta. **O placar vai no `GoalMoment`, mas hoje a tela não o desenha.** Não há minuto visível nem placar na tela de gol.

**Como pula e onde o toque encerra:** no solo, um toque simples em qualquer ponto chama `onSkip` e vai para a saída. No online (`broadcastMode`) não pula, porque ele segura o relógio dos dois lados. O atalho de dois toques foi removido (2026-11-04). A tela tem `role="alert"` e `aria-live="assertive"`. Em modo paisagem do celular (campo em tela cheia) o layout vira duas colunas (`wide`).

**Reduzir movimento:** só esconde confete e raios (`.goal-fx`). Os keyframes de entrada continuam rodando.

**O que NÃO existe e as skins precisariam** (informações que o motor já registra, só falta passar adiante):

- Se o gol veio de **pênalti**. Hoje não há pênalti durante o jogo, só a disputa depois do tempo normal, que tem tela própria (`penaltyMode`) e não passa pelo `GoalCelebration`. Veja "Pênalti" mais abaixo.
- Se o gol é **decisivo** (fim do jogo, gol que classifica, gol do título). O `MatchSimPage` conhece `isKnockout` e `isFinal` e o placar, então dá para derivar, mas o `GoalMoment` não leva essa informação.
- A **raridade** da carta do autor e se ela é **Única**. Está no `Player`, que o `GoalMoment` já carrega.
- As **cores do time**. O `Team` tem escudo e nome, e o overlay hoje não usa a cor da camisa.

Tudo isso é leitura de dado que já existe. Nada decide nada, nada consome aleatoriedade.

## Como os cosméticos equipáveis funcionam hoje (o molde que a skin seguiria)

| Cosmético | Catálogo | Visual | Como se obtém | Equipar |
|---|---|---|---|---|
| Gramado | `shared/game/pitchSkins.ts` (`PITCH_SKINS`: `key`, `shopPrice` ou `eventOnly`) | `pitchThemes.ts` e `LivePitch.tsx`, mesma chave | loja (500 moedas), prêmio de evento, passe da temporada (Valhalla) | Personalizar e logo após a compra. Posse em `user_pitches` (migração 0035). O perfil guarda `pitchKey` e `ownedPitchKeys` (`shared/profileAppearance.ts`) e a sala aceita a escolha |
| Estilo de nome | `shared/game/nameStyles.ts` (`NAME_STYLES`, `shopPrice` opcional) | `StyledName` e `styledName.css`, fonte e textura em `client/public/name-styles/` | loja (200), eventos, temporada | Personalizar |
| Moldura de avatar | `AVATAR_FRAMES` em `shared/game/events.ts` | `AvatarFrame.tsx`, WebP em `client/public/frames/`. O fundo do avatar pertence à moldura | evento, temporada, loja | Personalizar |
| Capa de perfil | `shared/profileCovers.ts` | WebP 1200×840 | loja, evento | Personalizar |
| Temporada | `shared/game/seasonPass.ts` (`SEASON_THEMES`) | cada tema traz moldura, gramado, fonte | passe (trilha livre e premium) | os prêmios caem nos catálogos acima |

**Regras que já valem e a skin herda** (da skill `ucl-immortals-cosmetics`):

- Moldura, fundo e fonte novos são **apresentados ao usuário em lote e só entram no catálogo depois do ok** (2026-10-31).
- Cosmético temático é **cena completa desde a primeira versão** (2026-10-31, o Halloween rejeitado por ter só abóbora, lápide e morcego).
- Estilo de nome com material usa folha de textura 3×2 recortada em WebP de 192 px, não `background` shorthand depois do recorte.
- A posse é autoridade do servidor. O cliente nunca decide o que a conta tem.

Uma skin de gol seguiria exatamente isso: chave em `shared/` (por exemplo `shared/game/goalSkins.ts`), tabela de posse no molde de `user_pitches`, validação no servidor, `goalSkinKey` no perfil e no Personalizar, e prévia na loja.

## Princípios para as skins (valem para qualquer ideia abaixo)

1. **Movimento com função** (`ANIMACOES.md`, regra 10). Nada de brilho, desfoque, flash, raio girando ou confete em todo gol. O que se move é uma carta que chega, um carimbo que cai, uma faixa que desliza, um número que vira. Se a pessoa não percebe o que o movimento contou, ele sai.
2. **Informação em texto** (regra 7). Autor, assistência, minuto e placar são texto legível em qualquer skin, mesmo sem animação.
3. **Intensidade proporcional** (regra 4). Gol normal é mais curto e discreto. Hat-trick e gol decisivo ganham mais.
4. **Uma skin é só pele (decisão do usuário, 2026-11-14).** Ela tem o **mesmo esqueleto** da tela Padrão (título, linha do time, cartas com as etiquetas, legenda, selo de marco), os mesmos tamanhos, a mesma ordem e os mesmos tempos, e mostra **a mesma informação**. Muda só a superfície: cena de fundo, letras, estilo das etiquetas, da linha do time e do selo, a base sob cada carta. Nada de placar, minuto ou outra informação que a Padrão não mostra. Se um dia o placar e o minuto entrarem, entram na Padrão e em todas as skins ao mesmo tempo. Vários itens do catálogo abaixo foram escritos antes desta regra e citam placar ou minuto: leia-os como ideia de **superfície**, sem o dado extra.
5. **O jogador e o placar são sempre legíveis em retrato**, no celular de 360 px de largura. A skin nunca cobre a carta, só a emoldura e a coloca num lugar.
6. **Gramado e celebração parecem a mesma casa.** Skins de temporada e evento falam com o gramado do mesmo tema (Valhalla com Valhalla), mas **não dependem** de a conta ter o gramado.
7. **Nada decide nada.** A skin só desenha o que o motor já registrou. Mesma posição de cada peça para o mesmo gol (layout fixo, sem `Math.random`).
8. **Celular e PC são desenhados juntos (decisão do usuário, 2026-11-16).** Toda cena recebe `h` e `w` em unidades de cena (`goalSkinStyles.tsx`): celular em pé tem 420 de largura e pelo menos 560 de altura, e uma tela larga (proporção a partir de 3:4, inclusive celular deitado) tem 560 de altura e a largura que precisar, então a cena nunca é esticada nem cortada. Faixas e padrões repetem ao longo da largura e nada pendura atrás do título no centro. As prévias (passe, Inventário e `#animacoes`, variante "No PC") mostram a versão larga a partir de 1024 px. Skin nova só vale com as duas versões.

## Componentes que toda skin pode trocar

Para o sistema ser modular, a skin é um **pacote de seis peças trocáveis** mais um **ritmo de entrada**, e não uma tela inteira por skin. A tela continua sendo um componente só (`GoalCelebration`) que lê o pacote da skin ativa. Uma skin nova costuma ser só dados mais uma ou duas peças novas.

| Peça | O que troca | Custo típico |
|---|---|---|
| **Fundo** | a superfície atrás de tudo: cor chapada, padrão repetido, papel, pedra, lousa, arquibancada em SVG. Substitui o gradiente radial de hoje | CSS e SVG, ou um WebP de textura |
| **Moldura das cartas** | a "bandeja" onde as duas cartas ficam: placa, cartaz, pedra, figurinha colada, camisa. Hoje é só o halo e a etiqueta `GOL`/`ASSISTÊNCIA` | SVG, ou WebP recortado |
| **Tipografia do GOL** | a palavra (fonte, texto, forma): letreiro, carimbo, onomatopeia, letras de painel. Reaproveita as fontes de `NAME_STYLES` quando fizer sentido | fonte já carregada ou nova (decisão à parte) |
| **Faixa de placar e minuto** | a peça nova de todas: "Time A 2 × 1 Time B" mais o minuto, desenhada em cada estilo (painel, súmula, bug de TV) | SVG e texto |
| **Camada estática** | ornamento **parado** nas bordas e cantos: serpentina, runas, estrelas, rachaduras, folhas. Nada animado, nada em loop. É o que faz a tela ter tema sem virar enfeite de movimento | SVG, uma camada só |
| **Som curto** | um som de `uiSound.ts` que já existe. Som novo é decisão à parte (regra 6) | nenhum no caso comum |
| **Coreografia** | um de **três ritmos** compartilhados, não um por skin: **Chegada** (carta entra por um lado, como hoje), **Carimbo** (o texto cai e as cartas aparecem prontas) e **Faixa** (a tela fica à vista e a faixa desliza de baixo) | já feito uma vez, as skins escolhem |

Dois reaproveitamentos que valem ouro: a **moldura das cartas** pode reusar o sistema de molduras por nível do Álbum (`AlbumFrameSpace`), e o **fundo** pode usar o mesmo `boards` do gramado equipado como padrão de decoração (`efeitos-de-gol.md`, peça 2).

## Catálogo de ideias (18 skins, em seis famílias)

Cada uma com: composição, clima e paleta, quando faz sentido, como obter e custo. "Clássica" quer dizer que não depende de tema e funciona o ano todo. A Padrão (a tela de hoje, revisada sem halo nem raios) é de todas as contas e não aparece como skin.

### Família 1 · Clássicas (o ano todo, só CSS e SVG)

**1. Transmissão**
- **Composição:** a tela **não escurece**. Uma faixa de TV (terço inferior) desliza de baixo: escudo, "GOL", nome do autor e, numa segunda linha menor, "assist. Fulano". No alto, o bug do placar fica à vista (`Time 2 × 1 Time`, minuto). As duas cartas aparecem numa fila pequena sobre a faixa, a do autor maior. O campo continua escurecido só 40%, o suficiente para ler.
- **Clima e paleta:** transmissão esportiva limpa. Azul-marinho `#0B1A33`, branco, um filete de cor do time na borda da faixa. Tipografia condensada (Teko ou Saira, já usadas no jogo).
- **Entrada e saída:** a faixa desliza e as cartas sobem, 300 ms. Saída desliza de volta.
- **Quando:** a skin universal para quem prefere ver o jogo. Coreografia **Faixa**.
- **Como obter:** loja, 300 moedas.
- **Custo:** só CSS e SVG. É a mais barata.

**2. Placar de Estádio**
- **Composição:** fundo é a face de um placar eletrônico de estádio: matriz de pontos laranja em fundo quase preto. "GOL" em letras de pontos, o placar em dois dígitos grandes (`2 × 1`), minuto em um mostrador pequeno. As cartas em duas janelas retangulares como painéis. O gol conta número crescendo (só o dígito do time que marcou vira, do número antigo para o novo).
- **Clima e paleta:** retrô, noturno, âmbar `#FF9F1C` sobre `#0A0804`. Sem glow: a matriz de pontos é desenhada, não brilhada.
- **Coreografia:** **Carimbo**. O dígito do time vira de N para N+1 (única animação com função: mostra que o placar mudou).
- **Quando:** quem curte número e placar. Combina com o gramado Noite de Champions.
- **Como obter:** loja, 500 moedas.
- **Custo:** SVG e uma fonte de pontos (Monoton ou uma matriz já usada). Sem asset.

**3. Súmula**
- **Composição:** uma folha de papel da súmula oficial: linhas de tabela com "Minuto 34 · Gol · Fulano · Assistência: Beltrano" escrito à mão e carimbado com um selo redondo GOL em vermelho. O placar é a linha de resultado no rodapé da folha. As cartas ficam presas por clipes de papel nos cantos.
- **Clima e paleta:** burocrático e afetivo. Papel `#F3EAD3`, tinta preta e carimbo vermelho `#B3261E`.
- **Coreografia:** **Carimbo**: a folha já está na mesa e o selo cai (200 ms, com um pequeno recuo), a assinatura aparece escrita.
- **Quando:** humor sutil, o jogo "no papel". Combina com Várzea.
- **Como obter:** evento ou loja. Bom brinde de aniversário do jogo.
- **Custo:** SVG e textura de papel em WebP (um asset).

**4. Manchete**
- **Composição:** capa de jornal esportivo de domingo. Manchete enorme "GOOOL!" em fonte serifada pesada, retrato do autor em meio-tom (halftone) com a carta ao lado, subtítulo "Fulano abre o placar aos 34 minutos". A assistência vira legenda da foto.
- **Clima e paleta:** papel `#EDE7D9`, preto, um toque de vermelho. Sem animação além da manchete que entra de lado.
- **Coreografia:** **Chegada** (a página entra, 280 ms).
- **Quando:** gols que contam história (decisivo, hat-trick). Vale muito no título, como "edição extra".
- **Como obter:** loja, 500 moedas.
- **Custo:** SVG, fonte (Bodoni Moda já está no jogo para Bodoni Dourado) e um efeito de meio-tom em CSS.

### Família 2 · Temporada e evento (rotativas, cena completa)

Cada uma é **cena completa**, no mesmo nível dos gramados Valhalla e Halloween. Entram só depois da aprovação da prévia (ver "Como isto entra").

**5. Valhalla** (Temporada 1, trilha Premium)
- **Composição:** o fundo é uma parede de pedra escura com runas gravadas nas bordas (camada estática). "GOL" vira entalhado na pedra, com runas nas laterais do minuto. As cartas ficam em dois escudos de madeira com aro de ferro, o do autor maior. Uma faixa de couro cruzada embaixo leva o placar.
- **Clima e paleta:** frio nórdico. Cinza-azulado `#1B2230`, ferro `#4A5568`, ouro velho `#B88A44`, um toque de gelo.
- **Coreografia:** **Chegada**. Os escudos entram como se fossem pendurados na parede.
- **Quando:** casa com o gramado e a moldura Valhalla do passe. A conta sem o gramado ainda escolhe esta skin.
- **Como obter:** passe da Temporada 1, trilha Premium (não vende).
- **Custo:** SVG de runas e escudos, textura de pedra WebP. Sem som novo (usa `revealGold`).

**6. Noite de Champions**
- **Composição:** azul-noite com a bola de estrelas da competição como marca d'água estática. "GOL" em letreiro branco de hino, o placar numa moldura em estrela. As cartas em fundo azul com filete prateado.
- **Clima e paleta:** `#0A1233` e `#FFFFFF`, prata `#C0C7D4`. Solene.
- **Coreografia:** **Carimbo** curto.
- **Quando:** o evento Noite de Champions (já tem gramado e moldura).
- **Como obter:** prêmio do evento.
- **Custo:** SVG (estrelas) e tipografia que já existe.

**7. Carnaval**
- **Composição:** o fundo é um desfile: faixas de serpentina **fixas** ao longo das bordas (camada estática, nada caindo), plumas e lantejoulas desenhadas em SVG nos cantos. "GOL" em letras de samba-enredo, curvado numa faixa de bateria. As cartas em carros alegóricos pequenos (placas inclinadas).
- **Clima e paleta:** vivo mas desenhado, nunca brilhado. Magenta `#D6336C`, verde `#2F9E44`, amarelo `#F4B400`, azul `#1C7ED6`. Cada cor em bloco chapado.
- **Coreografia:** **Chegada**, as duas cartas entram balançando uma vez só (sem loop).
- **Quando:** evento Carnaval. Já existe gramado Carnaval.
- **Como obter:** prêmio do evento.
- **Custo:** SVG pesado de desenhar, sem asset. Cuidado para não virar a "serpentina em movimento", que seria o enfeite que o usuário rejeitou.

**8. Cartaz de Terror (Halloween)**
- **Composição:** a tela vira o cartaz de um filme B antigo. "GOL" em letras que pingam, o minuto como "NOS CINEMAS". O autor vira o "protagonista" na carta, o assistente o "coadjuvante". Teias e morcegos como camada estática.
- **Clima e paleta:** `#16101E`, laranja `#E8590C`, verde-ácido `#74B816` só em detalhe.
- **Quando:** evento Halloween. **Aprendizado do Halloween rejeitado** (2026-10-31): um cartaz, e não abóbora e morcego soltos. O texto e a composição precisam ser elaborados.
- **Como obter:** prêmio do evento.
- **Custo:** SVG e fonte de terror (Creepster já está no jogo para Assombrado).

**9. Panteão (Imortal)**
- **Composição:** a tela vira uma sala de mármore. O gol vira uma **inscrição** num friso: "GOL · Fulano · 34'" em letras romanas gravadas. As cartas em nichos, o autor no maior. O placar numa placa de bronze.
- **Clima e paleta:** mármore `#E6E1D6` com veios sutis, bronze `#8C6A3B`, sombra suave. O oposto do preto-e-dourado reluzente: sóbrio.
- **Coreografia:** **Carimbo** (o friso aparece como se alguém acabasse de gravar).
- **Quando:** evento Imortal. Combina com o gramado Imortal.
- **Como obter:** prêmio do evento.
- **Custo:** SVG, textura de mármore em WebP.

### Família 3 · De clube (dados da camisa do time, sem asset por clube)

Estas usam as **cores do `Team`** e o escudo que já existe. Uma skin vale para todos os times, e cada time a vê na sua cor. Isso evita fazer uma arte por clube.

**10. Camisa**
- **Composição:** o fundo tem a cor principal do time em listras verticais simples (ou liso), como uma camisa vista de frente. O autor aparece "nas costas": o sobrenome em letra de camisa e o número em grande, acima da carta. A assistência vira um número menor ao lado. O escudo no peito, o minuto no punho.
- **Clima e paleta:** a do time. Os outros elementos em branco e cinza, para o time mandar sozinho.
- **Coreografia:** **Chegada** da camisa (sobe uns 24 px), cartas entram depois.
- **Quando:** gols de qualquer time. Funciona melhor com times de cores fortes.
- **Como obter:** loja, 500 moedas.
- **Custo:** só CSS e SVG, e precisa de **cor do time disponível no `Team`** (verificar antes de prometer). Se não existir, a cor sai do escudo (decisão a confirmar).

**11. Mosaico de Torcida**
- **Composição:** o fundo é uma arquibancada vista de frente, desenhada em quadrados, com a torcida formando as cores do time em mosaico (card stunt). "GOL" aparece em letras de mosaico no meio. As cartas ficam à frente, num quadro claro.
- **Clima e paleta:** as duas cores do time, em blocos chapados. Sem animação além de a cor do mosaico mudar uma vez ao escudo.
- **Coreografia:** **Carimbo**.
- **Quando:** jogos grandes, final e gol do título.
- **Como obter:** loja ou evento de torcida (já houve Voz da Arquibancada).
- **Custo:** SVG com grade, cores via dado. Sem asset.

**12. Bandeirinha**
- **Composição:** fundo em duas cores do time divididas na diagonal. O placar numa **bandeira de escanteio** pequena no canto e o "GOL" numa **faixa de capitão** em volta do braço (uma tira com letras). A carta do autor em moldura de escudo do time.
- **Clima:** simples, esportivo, muito limpo.
- **Coreografia:** **Faixa**.
- **Quando:** quem quer clube sem exagero. É a skin de clube mais discreta.
- **Como obter:** loja, 300 moedas.
- **Custo:** SVG, dados do time.

### Família 4 · De raridade (reage à carta do autor)

**13. Sala de Troféus**
- **Composição:** o fundo é uma prateleira de vitrine. O **material da vitrine** vem da raridade da carta do autor: bronze, prata, ouro, lenda, Única. A moldura das cartas acompanha. "GOL" numa plaquinha gravada. O placar na base da vitrine.
- **Clima e paleta:** sempre sóbrio, cor do material em bloco chapado. A diferença entre raridades precisa ser **legível sem ver a carta**.
- **Coreografia:** **Carimbo** curto no comum, **Chegada** completa na lenda.
- **Quando:** quem gosta de ver o valor da carta no gol. Cria desejo de marcar com carta rara.
- **Como obter:** loja, 800 moedas.
- **Custo:** SVG e seis tabelas de cor. Exige a raridade do autor, que o `Player` já tem.

**14. Cena da Única**
- **Composição:** quando o autor (ou o assistente) é uma carta **Única**, a tela usa a **textura e o fundo daquela Única** (as Únicas já têm fundo próprio, ver `ucl-immortals-unique-cards`) como cenário. Nas demais cartas, cai na Sala de Troféus.
- **Clima:** cada Única é diferente, o que já está desenhado vira palco.
- **Quando:** só existe quando a conta tem Únicas. É a skin que premia quem tem poucas cartas muito especiais. **Não altera a Única**: lê o que já existe.
- **Como obter:** prêmio ligado à coleção (por exemplo, ter 3 Únicas) ou à Ascensão.
- **Custo:** reaproveita o fundo das Únicas, quase nenhum asset novo. Preciso conferir se o fundo da Única vive em formato reutilizável.

### Família 5 · Divertidas (humor desenhado, sem enfeite de movimento)

**15. Quadrinhos**
- **Composição:** página de gibi. "GOL!" vira uma onomatopeia em balão serrilhado de borda grossa, o autor em quadro retangular, o assistente num quadro menor, o placar numa legenda amarela de canto ("34' · 2 × 1"). Meio-tom nos cantos como camada estática.
- **Clima e paleta:** `#FFE066` de fundo, preto, vermelho e azul primários. Chapado, com contorno grosso.
- **Coreografia:** **Carimbo**: o balão cresce de uma vez (scale em 180 ms) e para.
- **Quando:** gol normal, é a skin leve do dia a dia.
- **Como obter:** loja, 300 moedas.
- **Custo:** SVG e CSS. Sem asset.

**16. Fliperama**
- **Composição:** gabinete de arcade. "GOAL!" em pixel, o placar como "1UP 2 · HI 1", o autor com o retrato pixelado (via filtro de pixel em CSS, sem canvas). "INSIRA FICHA" no lugar de "toque para continuar".
- **Clima e paleta:** `#0D0221` com ciano `#00F5D4` e magenta `#F15BB5`. Cuidado: neon sem glow, só cor chapada.
- **Coreografia:** **Carimbo**, com um digitar do placar em passos.
- **Quando:** lembra o estilo Arcade de nome (`Press Start 2P`). Bom para eventos retrô.
- **Como obter:** evento Era de Ouro ou loja.
- **Custo:** fonte já no jogo, SVG, filtro de pixel.

**17. Figurinha**
- **Composição:** a tela é a **página de um álbum** e o gol é uma **figurinha colada**. A carta do autor fica numa figurinha com canto levemente dobrado e fita adesiva. A assistência é uma figurinha menor. O minuto e o placar numa tarja de legenda. "GOL" como carimbo no canto.
- **Clima e paleta:** papel creme, bordas brancas de figurinha, cores do álbum. Liga com o sistema de Álbum (pasta de cartas) que o jogo já tem.
- **Coreografia:** **Carimbo**: a figurinha cola (translateY de 12 px e para).
- **Quando:** conta que gosta de colecionar. Combina com a tela do Álbum.
- **Como obter:** loja, 500 moedas.
- **Custo:** SVG e CSS. Textura de papel opcional.

**18. Lousa de Giz**
- **Composição:** campo de várzea: lousa do bar com o placar escrito a giz e um "GOL" rabiscado. O autor e a assistência como linhas de giz com o nome, e as cartas coladas na lousa com fita. Poeira de giz como camada estática nos cantos.
- **Clima e paleta:** verde-escuro `#1E3A2F`, giz branco, um traço amarelo.
- **Coreografia:** **Carimbo**, escrita da palavra de uma vez, sem animação do traço.
- **Quando:** gramado Várzea e Praia, jogo descontraído.
- **Como obter:** loja, 300 moedas.
- **Custo:** SVG com fonte manuscrita (Permanent Marker ou Caveat já estão no jogo).

## As 4 recomendadas

A ordem é a que eu implementaria, e a escolha cruza **baixo custo, boa leitura no celular e um caso de uso real para cada cenário**.

1. **Transmissão** (clássica): a mais barata, a mais legível, e a única que **mostra o jogo**. Resolve a perda do placar e do minuto na tela de gol. É a que eu entregaria primeiro para validar a arquitetura de skins.
2. **Valhalla** (temporada): prova que a skin funciona com cena completa e que o passe pode vender uma. É a que **dá valor ao passe**.
3. **Camisa** (de clube): dá a sensação de "o meu time" sem pedir arte por clube. É a que **mais vai ser usada** no dia a dia.
4. **Figurinha** (divertida): liga o gol ao Álbum, a identidade mais forte do jogo, e tem personalidade sem recorrer a efeito.

### Como cada uma lida com os cinco casos

Dados que cada caso usa estão em "Como a tela de gol funciona hoje". Onde falta dado, está dito.

**Gol normal** (um gol a favor, minuto qualquer)

| Skin | O que a tela faz |
|---|---|
| Transmissão | faixa desliza com escudo, "GOL", autor e assistência. Bug do placar no alto. As cartas sobem pequenas sobre a faixa. 2,4 s no total, o tempo é menor que hoje porque o jogo continua à vista |
| Valhalla | o letreiro entalha na pedra em 400 ms, os dois escudos entram pendurados. Placar na faixa de couro. 3 s |
| Camisa | camisa do time à vista, sobrenome e número do autor nas costas, carta na frente. Escudo no peito, minuto no punho. 3 s |
| Figurinha | a figurinha cola na página, a menor vem 180 ms depois. Tarja com o minuto e o placar. 3 s |

**Gol de pênalti**

Hoje **não existe pênalti durante a partida**, só a disputa no fim (que tem tela e UI próprias e não passa pelo `GoalCelebration`). Dois caminhos, e a escolha é do usuário (pergunta 5):
- Se o pênalti **da disputa** continua com a tela própria, as skins nem entram. A tela de disputa poderia usar só a **Faixa de placar** e o fundo da skin, de forma simples, como um "modo mínimo".
- Se um dia houver **pênalti em jogo** (flag `penalty` no `GoalMoment` vinda do motor), cada skin ganha uma **etiqueta** "DE PÊNALTI" na peça da legenda (faixa na Transmissão, tarja na Figurinha, número 11 de pênalti na Camisa, runa de pedra na Valhalla) e o título perde um pouco de escala, porque pênalti é um gol menos épico. Sem mudar o resto.

**Gol contra**

A tela já distingue (`ownGoal`, etiqueta `GOL CONTRA`, "ponto para o Time"). Em todas as skins:
- o **título** vira um texto mais sóbrio ("GOL CONTRA"), sem o "GOOOOOL!", e a cor de acento vira o vermelho de hoje
- o **autor** vem do time dele, e o ponto vai para o outro (a skin lê `scorerTeamId`)
- **Transmissão:** a faixa fica vermelho-escuro e o texto diz "Gol contra de Fulano. Ponto para o Time"
- **Valhalla:** o escudo do autor entra rachado (um risco, desenho estático) e o placar sobe para o outro lado
- **Camisa:** a camisa é a do time do autor, com a legenda "contra o próprio time". Ponto no placar do outro
- **Figurinha:** a figurinha vem com um X vermelho de rasgo e a legenda do ponto

**Hat-trick** (`scorerGoalCount === 3`, hoje só um selo de texto)

Cada skin troca o selo "HAT-TRICK!" por uma **peça própria**, que é a proporção que a regra 4 pede:
- **Transmissão:** uma segunda faixa "HAT-TRICK" fina acima da faixa principal, com três bolas pequenas preenchidas. Nada piscando
- **Valhalla:** três runas de gol entalhadas, uma por gol, a terceira recém-gravada
- **Camisa:** o número do autor ganha três pontos de gol embaixo, como as marcas da camisa
- **Figurinha:** três figurinhas empilhadas do mesmo jogador, a de cima a recém-colada, com "3 GOLS"
- Pode ganhar 500 ms a mais de tela, e o som `revealGold` (já existe)

**Gol que decide o título** (final, ou gol que classifica ou decide)

Hoje não há marca disso no `GoalMoment`. Derivar de `isFinal`, do placar e do estado do mata-mata (pergunta 6). É o **único momento em que cada skin pode ser mais ousada**, e a única que ganha confete de verdade (como `efeitos-de-gol.md`, peça 4):
- **Transmissão:** a faixa ganha a chamada "GOL DO TÍTULO" (ou "GOL DA CLASSIFICAÇÃO") e uma moldura de troféu desenhada. Fica 4 s
- **Valhalla:** o letreiro ganha o aro de ouro velho, e um corvo parado (estático) no canto do escudo. Sem som novo
- **Camisa:** a camisa vira a **camisa do campeão**, com uma estrela acima do escudo
- **Figurinha:** a figurinha é **dourada** e a página vira a capa do álbum "Campeões", com o nome da competição
- Só o título e a classificação ganham confete (12 peças de layout fixo, como hoje) e 4 s de duração. É o único caso em que a tela dura mais

## Obtenção e economia

Segue o que já existe, e não inventa moeda nem mecânica:

- **Loja** (moedas da conta): as clássicas e as divertidas, entre **300 e 800 moedas** (gramado custa 500 e estilo de nome 200, então o preço da skin fica entre os dois). Uma ou duas por mês na rotação, para a vitrine ter o que mostrar.
- **Evento:** uma skin por evento grande (Noite de Champions, Carnaval, Halloween, Imortal), no molde de `eventOnly`.
- **Passe da temporada:** uma skin Premium por temporada (Valhalla na 1), amarrada ao tema, junto com o gramado e a moldura.
- **Ascensão das Lendas e coleção:** a Cena da Única como prêmio de coleção (ver pergunta 7).
- **A skin Padrão fica na conta de todos**, incluindo quem não tem conta (ver "Sem conta").

## Como isto entra (ponta a ponta, só quando o usuário aprovar)

| Camada | Trabalho |
|---|---|
| **Prévia primeiro** | uma prévia por skin em `#animacoes` (componente puro em `client/src/components/motion/`, com `t`, slider e `?s=<id>&v=<variante>&t=<ms>`), com variantes gol normal, gol contra, hat-trick e decisivo, com e sem assistente, nome longo e nome curto. **O usuário aprova cada skin separadamente** (regras de `ANIMACOES.md`) |
| **shared** | `shared/game/goalSkins.ts` com `key`, `name`, `shopPrice` ou `eventOnly`, a lista de peças e a coreografia. Mais as cores e os dados (cor do time, raridade) como funções puras com teste. Mais os campos novos de `GoalMoment` (`decisive`, `penalty`, cores) vindos do que o motor já sabe |
| **servidor** | tabela `user_goal_skins` no molde de `user_pitches` (nova migração, não editar a 0035), validação na compra e no equipar, entrada no `GET /api/account/appearance`, `goalSkinKey` no perfil |
| **cliente** | `GoalCelebration` lê o pacote e troca fundo, moldura, tipografia, faixa de placar, camada e ritmo. Personalizar ganha a seção "Tela de gol" com prévia. A loja mostra a prévia. Prévia em tamanho reduzido na loja usa o quadro estático (sem animação) |
| **arte** | só as skins com textura pedem WebP (papel, pedra, mármore). A maioria é SVG e CSS. Gerar com a skill `ucl-immortals-imagegen` junto das de cosmético. Folha 3×2 e recorte como nas fontes de nome |
| **testes** | catálogo, compra, desbloqueio, equipar, e um teste de **consumo de aleatoriedade igual com e sem skin** (a skin não pode chamar o gerador do motor) |

## Riscos

- **Desempenho (o maior).** A celebração já monta cartas pesadas depois de um atraso curto (`CARDS_MOUNT_DELAY_MS`, 120 ms), e o campo ao vivo está suspenso por baixo. Cada skin acrescenta camadas. Regras: uma camada estática por skin, só `transform` e `opacity`, fill-mode `both`, **nada de filtro, blur, `box-shadow` animado nem `mix-blend-mode`**, nada que antecipe a montagem das cartas. Medir com CPU reduzida (4× e 6×) e em um celular de entrada. Se um quadro cair, a coreografia vira corte.
- **Tempo de leitura e da partida.** O overlay segura o relógio. Skins com mais texto e peças (faixa, hat-trick, decisivo) não podem aumentar a duração padrão. No online, uma constante única para os dois lados (como hoje). Só o gol decisivo estoura o tempo, e isso precisa ser igual dos dois lados.
- **Acessibilidade e movimento reduzido.** Com `prefers-reduced-motion`, cada skin começa no **estado final** (hoje a tela só esconde confete e raios e deixa o resto animar, o que é pouco). A informação continua inteira em texto. Conferir contraste (placar e nome em 4,5:1) em cada skin, sobretudo as claras (Súmula, Manchete, Panteão) e as de fundo ilustrado (Carnaval, Quadrinhos).
- **Excesso de efeitos.** A família Carnaval e o Fliperama são as que mais puxam para o enfeite que o usuário já recusou. A regra é testar na prévia sem as peças de movimento e só então acrescentar o que tiver função.
- **Gramado diferente da celebração.** Quem tem o gramado Valhalla mas não a skin vê dois mundos. Aceitável: são cosméticos separados, e é um bom motivo de compra.
- **Mexer em `GoalCelebration` e em `MatchSimPage`.** O overlay é do motor de apresentação e já passou por correção de "piscar" (carta que perdia a camada). A refatoração para pacote de skin precisa manter o fill-mode e o tempo de montagem. Trabalhar primeiro numa cópia (prévia) e só depois trocar.
- **Skins de clube dependem de cor do time.** Confirmar se `Team` guarda cor. Se não, é decisão à parte (tirar do escudo, ou acrescentar cor ao catálogo de clubes).
- **Contas antigas e saves.** Migração nova, `goalSkinKey` opcional com padrão `default`, nada de mexer em contas existentes.
- **Duplicação com `efeitos-de-gol.md`.** O nível 2 daquele documento (estilo de gol) e as skins são o mesmo cosmético visto de dois lados. Decidir um só (pergunta 1).

## Quem não tem conta

- Quem joga sem conta (convidado) vê **só a skin Padrão** revisada. Não há loja, evento nem passe sem conta, então não há como ter outra.
- A **prévia** na loja e nos eventos pode ser mostrada a todos, mas equipar pede conta (como estilo de nome e gramado).
- Se o convidado entrar numa sala e o outro lado tiver uma skin, o **espectador** (ver pergunta 3) pode vê-la ou não, e isso é decisão de produto. A skin nunca deve alterar a duração da tela de quem não a tem.

## Perguntas para o usuário

1. **Um cosmético ou dois?** O nível 2 de `efeitos-de-gol.md` (estilo de comemoração no campo) e estas skins da tela são o mesmo "estilo de gol", ou duas coisas separadas, uma no campo e outra na tela?
2. **A skin é por conta ou por time?** Por conta: um equipado vale para todos os times do usuário. Por time: cada elenco leva a sua (e a skin de clube Camisa poderia ficar automática).
3. **Vale para os gols do adversário?** Uma ideia: a **skin é de quem marca**, então o adversário vê a skin dele quando faz gol em você. Outra: cada um vê sempre a sua, e o gol sofrido continua sóbrio e vermelho. Acho a segunda mais segura, porque o gol sofrido hoje é de propósito mais contido.
4. **No online, o espectador vê a skin de quem marcou?** Se sim, o servidor precisa guardar a skin de cada jogador na sala (como `pitchKey`). Se não, cada espectador vê a própria.
5. **Pênalti.** A disputa de pênaltis (que tem tela própria) entra no cosmético, em modo mínimo? E existe interesse em pênalti durante o jogo, que hoje não existe?
6. **Gol decisivo.** Entra na primeira versão, ou fica depois? Se entra, qual é a regra: só final, ou também o gol que classifica ou desempata?
7. **Cena da Única.** Vale premiar quem tem Únicas com uma skin só delas? Em qual coleção?
8. **Placar e minuto na tela de gol.** A Padrão não mostra os dois hoje, então as skins também não. Se você quiser, eles entram na Padrão e nas skins juntos.
9. **A tela Padrão atual muda?** Ela contradiz a regra 10 (brilho, halo e raios). Aceita revisar para todos (sem raios nem brilho, confete só no decisivo), como em `efeitos-de-gol.md`?
10. **Quais das 18 ideias ficam?** Em especial, a ordem das quatro recomendadas, e se alguma família (por exemplo, as divertidas) é de menos.
11. **Preço e vitrine.** A faixa de 300 a 800 moedas faz sentido, e quantas skins na loja ao mesmo tempo?
12. **Posso montar as prévias em `#animacoes`?** Uma por skin, com as variantes da seção "Como isto entra", antes de qualquer catálogo, migração ou arte.

## Ascensão dos Deuses (2026-12-05)

Treze telas (`ascensao-<deus>`), prêmio do nível III da Ascensão. Detalhes em [ascensao-dos-deuses.md](ascensao-dos-deuses.md#tela-de-gol-pedido-do-usuário-2026-12-05). Regra de arte: o deus é pequeno e alto no celular e as zonas do título e das cartas ficam calmas, porque o esqueleto não muda.

## Trovão do Olimpo (2026-11-28)

Terceira skin, prêmio dos 10 selos do Panteão do Olimpo (`olimpo-trovao`). Primeira com cena de IA: duas ilustrações espelhadas no eixo (`client/public/goal-skins/olimpo-trovao-portrait.webp` para o celular e `-wide.webp` para o PC), com friso de meandro, brasão de raio entre louros, colunas e piso de lajes. O miolo é escuro e calmo. O título usa a mesma fonte e o mesmo tamanho da tela Padrão (`titleScale` 1), só em dourado: a Cinzel Decorative, por ser larga e baixa, nunca ficou do tamanho visual das outras (pedido do usuário, 2026-11-28: o texto de gol deve ter o mesmo tamanho em todas as telas; em 2026-11-28 o Salão de Valhalla passou para escala 1, com as letras mais juntas para não tocar nos estandartes, e o Fiorde para 0,82 em uma linha só, porque a Metal Mania é larga demais para a escala 1). A arte da skin equipada é pré-carregada em tempo ocioso (`warmGoalSkin`). Prévia: `#animacoes`, item 23.
