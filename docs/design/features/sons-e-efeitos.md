# Sons e efeitos sonoros: varredura e estudo

Estudo de 2026-11-21, a pedido do usuário. Escopo: tudo o que está **fora da partida ao vivo**. A partida tem áudio próprio (`client/src/audio/matchAudio.ts`) e o usuário disse que não quer sons novos lá. Nada deste documento foi implementado ainda, é proposta para aprovação. Os números de linha vêm da leitura de 2026-11-21 e envelhecem, confira o código antes de editar.

## 1. Como o som funciona hoje

- **Efeitos de interface** em `client/src/audio/uiSound.ts`. Todos sintetizados com Web Audio, sem arquivo. A API é `playSound(nome)`.
- **Clique automático** (`installUiSounds`): todo botão, aba, switch e carta clicável já toca `tap`, `tab`, `select`, `confirm`, `back` ou `toggle`. Um elemento escolhe outro som com `data-sound="nome"` ou silencia com `data-sound="none"`.
- **Sons de servidor** (`soundForRequest`, chamado no fim de `api()` em `AccountContext.tsx`): só vale para POST bem sucedido em rota exata. Hoje cobre `daily-rewards/claim` e `seasons/claim` (claim), `album/buy-*` (spend), `album/sell` e `sell-batch` (coin) e `events/:id/choice` (success).
- **Sons por componente**: `useSoundOnMount` (usado em `StatusBanner` e em conquistas) e as linhas de cues do `useTimeline` (sorteios, confronto, carimbos de missão, leque da Home, cerimônia de característica).
- **Limites** do `playSound`: não toca antes do primeiro toque do jogador, não toca em aba oculta, cada som tem um intervalo mínimo e comuns são cortados quando há 6 na mesma janela de 100 ms. Sons de recompensa nunca são cortados.
- **Música** em `musicPlayer.ts`: duas faixas (menu e competição), uma por vendedor da Loja e silêncio na partida. Dentro da cena de um vendedor (`music.setVendor`, chamado por `StorePage`) o tema dele (`/music/pacotes.mp3`, `banners.mp3`, `cosmeticos.mp3`) toma o lugar da música do menu e, ao voltar ao hub, o menu retorna na hora: o motor guarda a faixa do menu já decodificada (uns 39 MB, só enquanto o jogador está numa cena de vendedor), porque decodificá-la leva cerca de 0,8 s, e a troca é um corte de 0,35 s, não uma mistura de 1,8 s. Os temas dos vendedores têm 71 a 78 s, começam já no groove (sem introdução) e os arquivos são cortados no fim do loop (mp3 80 kbps, 32 kHz, cerca de 0,7 a 0,8 MB cada). Os pontos de loop (`TRACKS`) vêm de busca automática de trecho com o mesmo espectro e o mesmo pulso no começo e no fim, e o motor faz o crossfade de 3 s de sempre. Fora do escopo deste estudo.
- **Ouvir em dev**: `#sons`.

### Catálogo atual (24 sons)

| Família | Sons |
|---|---|
| Interface | `tap`, `select`, `tab`, `confirm`, `back`, `toggleOn`, `toggleOff` |
| Avisos | `error`, `success`, `notify`, `message` |
| Dinheiro e prêmio | `coin`, `spend`, `claim`, `achievement` |
| Pacotes | `packTear`, `revealBronze` a `revealImmortal` |
| Título | `champion` |
| Escalação | `place` (definido e nunca usado), `swap` (liga só no caminho da lista do `SquadEditor`) |

## 2. Diagnóstico

1. **Os grandes momentos de progressão são mudos.** Vitória, empate e derrota de cada jogo, classificação, eliminação, subir de nível uma carta, evoluir atributo, treinar, subir projeto do clube. Só o campeão toca algo (`ReportPage`), vice e eliminado não.
2. **O draft é silencioso entre os cliques.** Contagem do timer, aviso dos últimos segundos, escolha automática por tempo, "sua vez" e a pick do adversário no online não têm som.
3. **Social e online mudam a tela sem avisar.** Jogador entrando ou saindo da sala, sala pronta, início da competição online, aceitar amizade, mensagem nova com o chat aberto, troca concluída, contagem de 5 segundos da troca.
4. **Equipar não confirma.** Moldura, fundo, fonte de nome, gramado, abertura, gol e reações. Só o clique do botão.
5. **Cerca de 80 `GameModal` abrem sem som.** Existe um ponto único (`design-system/patterns.tsx`) com a prop `tone`, hoje só visual.
6. **Toasts não tocam nada e não há ponto central.** Vários `toast.error` e `toast.success` espalhados pelas telas.
7. **Há som duplicado hoje.** `daily-rewards/claim` toca `claim` pela rota e `success` pelo banner. `events/:id/choice` toca `success` pela rota e o card mostra um banner de sucesso que toca de novo.
8. **`StatusBanner` toca ao montar**, inclusive banners de erro persistentes de carregamento. Ao trocar de aba e voltar, o `error` toca outra vez. Isso já é invasivo hoje.
9. **O som de rota só enxerga POST em rota exata.** Ações por PATCH, PUT e DELETE (perfil, amuletos, mural, amizade, push), por `fetch` direto (evento principal, Novidades) e por WebSocket (loja da competição, sala online) precisam de `playSound` no handler.
10. **Componentes de animação prontos e não usados no jogo real** só aparecem em `MotionPreviewPage`: `BracketAdvance`, `ChampionMoment`, `EliminatedSeal`, `QualifiedSeal`, `ProjectLevelUp`, `TrainingGain`, `SigningCard`, `ScoutReveal`, `TradeSwap`. Se algum for ligado depois, o som deve nascer junto, como cue.
11. **Não existem no cliente:** detecção de subir no ranking ou de divisão, aviso de início ou fim de evento, intervalo e substituição na interface. Som para esses momentos exige criar a detecção antes.
12. **"Ascensão das Lendas" não existe no código** (só o preset "Só Lendas"). Segue como planejamento.

**Corrigido em 2026-11-21 (itens 7 e 8):** `StatusBanner` ganhou a prop `silent` e não repete o mesmo banner dentro de um minuto (`useBannerSound`). Ficaram silenciosos o banner do resgate diário (a rota já toca `claim`) e os banners de "liberado" e "desbloqueado" de `GameEvents`, que restauram um estado a cada montagem.

## 3. Princípios para os sons novos

Valem as preferências já registradas: sem excesso de efeitos, movimento e som com função, nada de enfeite genérico.

1. **Um som por acontecimento.** Se a tela já toca algo (banner, cue, rota), o som novo substitui o antigo ou não entra.
2. **Escada de intensidade.** Clique é sussurro, confirmação é curta, recompensa é longa, título é o maior. Todo som novo entra nessa escada e leva um `TRIM` calibrado para ficar entre os vizinhos.
3. **Silêncio é padrão.** Só ganha som o que o jogador precisa perceber sem olhar ou o que comemora. Navegação, salvar em segundo plano, marcar e favoritar ficam mudos.
4. **Derrota não pune.** Derrota e eliminação soam como fechamento calmo, sem buzina nem queda dramática. O jogador vê esse som dezenas de vezes.
5. **Mesma tonalidade dos atuais.** Notas da escala já usada em `uiSound.ts`, para vários sons juntos não destoarem. Sintetizados, sem arquivo e sem licença.
6. **Som de evento de rede sempre compara com o valor anterior.** Em sala online o servidor reenvia o estado inteiro a cada mensagem. Detecção por contagem ou por montagem de componente toca repetido. Compare IDs em ref.
7. **Lote toca uma vez.** "Resgatar tudo" do passe, vender em lote e aplicar cópias em lote tocam um som no fim, não um por item.
8. **Sem som em dev, prévia, espectador ou histórico.** `useTimeline` toca os cues de qualquer um, então cue novo em componente compartilhado com prévia vai tocar na prévia. Quem assiste a partida alheia não ouve vitória pessoal.

## 4. Catálogo proposto

Nomes provisórios. Todos sintetizados e todos para audição em `#sons` antes de ligar.

| Família | Som | Quando | Caráter |
|---|---|---|---|
| Draft | `turn` | começou a sua vez (online) | duas notas curtas subindo, claras |
| Draft | `tick` | cada segundo dos últimos 5 s | clique seco e grave, nunca agudo |
| Draft | `timeUp` | escolha automática por tempo | nota única descendo, suave |
| Draft | `pickOther` | pick do adversário revelada (online) | `select` mais grave e curto |
| Resultado | `win` | vitória no jogo | arpejo curto ascendente, mais forte que `success` |
| Resultado | `draw` | empate | duas notas iguais, neutro |
| Resultado | `loss` | derrota | duas notas descendo, macio |
| Resultado | `qualify` | classificou, avançou de fase | arpejo com brilho, menor que `win` |
| Resultado | `eliminated` | eliminação | acorde suave que se apaga |
| Progressão | `levelUp` | carta, projeto, técnico subiu de nível | subida em três notas mais sino |
| Progressão | `evolve` | ponto de atributo gasto, especialização | blip rápido ascendente |
| Progressão | `unlock` | desbloqueio importante (maestria, prime) | `evolve` mais um sino longo |
| Equipar | `equip` | cosmético, gramado, amuleto aplicado | clique de encaixe mais brilho curto |
| Social | `join` | jogador entrou na sala ou aceitou amizade | duas notas curtas convidativas |
| Social | `leave` | jogador saiu | inverso de `join`, mais baixo |
| Social | `roomReady` | sala completa, pode iniciar | `confirm` com sino |
| Social | `tradeDone` | troca concluída | duas moedas e um arpejo curto |
| Social | `countdownTick` | contagem de 5 s da troca | reaproveitar `tick` |
| Aviso | `news` | aviso de nova versão ao entrar | sino discreto, único |

Reaproveitar o que existe, sem criar som novo: aplicar cópia e salvar aparência usam `success`, compra do passe usa `spend`, resgate de conquista e do passe usa `claim`, prêmio do evento principal usa `spend` na compra e o reveal na revelação.

Lembrete: `place` está sem uso. Ou liga em escolher a carta no draft ou sai do catálogo.

## 5. Mapa de ligação por prioridade

Notação: arquivo e referência, conferir linha. Marca (rota) significa que dá para ligar só em `soundForRequest`, sem tocar em tela.

### Etapa 1: sem mexer em tela (rota e deduplicação)

- `season-pass/claim` → `claim`, mas o "resgatar tudo" faz N chamadas. Tocar uma vez no handler de `SeasonPage`, não por rota.
- `season-pass/premium` → `spend` (rota).
- `album/apply` e `album/apply-batch` → `success` (rota).
- `album/equip-pitch` → `equip` (rota).
- `achievements/claim` → `claim`, só quando `claimed` não for vazio. A rota não enxerga o corpo da resposta, então ligar no handler de `AchievementRewards.tsx`.
- Dedupe: tirar o `success` do banner pós resgate diário, ou o `claim` da rota. Mesma coisa em `events/:id/choice` e no banner do card.
- Rotas que **nunca** entram por regex amplo: `friends/:id/messages/read` (polling de 5 s), `presence`, `playtime/heartbeat`, `inventory/seen`, `history`, `custom-history`, `album/mark`. Hoje o filtro `album/[a-z-]+` é largo, novos casos entram por nome exato.

### Etapa 2: resultado e progressão da competição (maior ganho emocional)

- Resultado do jogo: no hub, quando o `MatchCreditsModal` abre (`useLeagueHub.ts`, `points.outcome` já existe). Tocar `win`, `draw` ou `loss` uma vez, respeitando `initialCreditsSignature` e `postMatchModalQueueReady` para não repetir ao remontar o hub.
- Classificação para o mata-mata e avanço de fase: `qualify` ao aparecer a condição (`useLeagueHub.ts`, `qualifies`).
- Eliminação: `eliminated` ao entrar no estado de eliminado (`FixturesTab` e `StandingsTab`).
- Relatório final: vice, eliminado e parcial tocam `qualify` ou `eliminated`, com o mesmo guarda de histórico e de relatório parcial que o `champion` já usa (`ReportPage`, `titleSounded`).
- Não tocar para espectador nem em `CompetitionReview`.

### Etapa 3: draft

- Escolher a carta: o clique de carta já toca `select`, nada a fazer. Opcional: `place` ao confirmar.
- `turn`: na transição de `isMyTurn` para verdadeiro, com ref de "já tocou nesta vez". Não colocar no `DraftTimer`, ele remonta a cada turno.
- `tick` e `timeUp`: dentro do `DraftTimer` nos últimos 5 s, cuidando da remontagem. Parado no treino, sem som.
- `pickOther`: na revelação da pick do outro (online), em efeito e não no corpo do render.
- Fim do draft: sem som próprio, a tela de revisão do elenco já é a resposta.

### Etapa 4: nível, evolução e treino

- Nível de carta no álbum: `levelUp` depois do `apply`, uma vez por lote.
- Evoluir atributo, especialização, prime e maestria na competição (`LeagueSquadTab`): `evolve` e `unlock`.
- Treinar jogador e subir projeto do clube (`ClubProjectsTab`): `evolve` e `levelUp`. Se `ProjectLevelUp` e `TrainingGain` forem ligados no futuro, o som vai nos cues.
- Trocar titular e reserva: `swap` também no `confirmPlayerSwap` do `SquadEditor` (hoje só na lista). Cuidado com o clique de "Confirmar", que já toca `confirm`. Use `data-sound` no botão.

### Etapa 5: social e online

- `join` e `leave` em sala: comparar IDs do estado anterior com `SET_ONLINE_STATE` no provider ou no reducer, nunca no render de `MenuPage`.
- `roomReady`: quando o botão de iniciar passa a habilitar.
- Início da competição online: sem som novo, o `confirm` do clique já cobre para quem inicia. Para os outros, `confirm` na troca de fase.
- Conexão perdida e reconectada: no máximo `error` na perda e nada na volta. Pense duas vezes antes de ligar, evita ruído.
- Amizade aceita e troca concluída: `join` e `tradeDone`. A troca hoje toca `success` pelo banner, trocar por `tradeDone` e silenciar o banner.
- Mensagem nova com o chat aberto: `message`, só quando o chat está visível e a mensagem é do outro.
- Contagem da troca (5 s): `tick` por segundo.
- Convite de sala e de troca: já tocam `notify`, nada a fazer.

### Etapa 6: equipar, modais e toasts

- `equip` nos handlers de `AppearanceShop`, `PitchShop`, `CosmeticsInventory`, `AppearanceEditor` e `GameEvents` (cosmético equipado). São PATCH ou POST em rota `equip-pitch`.
- Reações em `CosmeticsInventory`: sem som, trocar de slot é uma ação de lista.
- `GameModal`: som por `tone` ao abrir, só nos tons de resultado (`success`, `danger`). Tom neutro continua mudo. Decisão a confirmar com o usuário.
- Toasts: não criar wrapper global. Dar som só onde o toast é a única confirmação de um momento que importa, usando `equip` ou `success` no handler.
- `news`: ao abrir o destaque de nova versão em `NovidadesPrompt`, com guarda de uma vez por versão.

## 6. Cuidados técnicos que valem para todas as etapas

- Nunca tocar som no corpo do render. Há `setState` dentro do render em `DraftPage` e em `useNationDraw`. Use `useEffect` ou `useSoundOnMount`.
- `AccountCoinBalance` aparece duas vezes (cabeçalho e loja, uma escondida por CSS) e dispara em qualquer refresh. Não ligar som no `delta` do saldo.
- `AccountTabBar` remonta por tela. Detecção de "amigo online" por ref reinicia a cada montagem.
- Telas dev e prévia não devem tocar: `pages/dev/*`, `ClashSkinPreview`, `PassRewardPreview`, prévia de gol em `CosmeticsInventory`.
- Duplo clique em técnico e formação dispara selecionar e avançar no mesmo gesto, sons colidem.
- Decidir se o som acompanha `prefers-reduced-motion`. Sugestão: o som continua, é separado do movimento.
- O primeiro toque do jogador libera o áudio. Splash, login automático e boot ficam sem som, isso é aceitável e esperado.

## 7. Plano sugerido

1. Criar os sons da etapa que for começar e mostrar em `#sons` para o usuário ouvir e aprovar timbre e volume antes de qualquer ligação.
2. Ligar uma etapa por vez, na ordem 1, 2, 3, 4, 5, 6.
3. A cada etapa: teste de `soundForRequest` e de mapeamento de sons, `pnpm check` e os testes de áudio.
4. Quando o conjunto estiver no ar, Novidades com um único item sobre os novos sons, com imagem, na versão da semana. Conferir se o treino guiado em `tutorial.ts` aponta algum botão que ganhou som de outro tipo (nenhum risco esperado).
5. Custo no D1: zero. Nenhuma etapa lê ou grava no banco.
6. PC e celular: os componentes são únicos e responsivos em quase tudo. Só a Home tem três versões e o resgate diário é o mesmo componente nas três.

## 8. Perguntas em aberto

- Quer vitória, empate e derrota com sons distintos, ou só um som de "jogo terminou" mais discreto?
- `GameModal` com som por tom: sim ou não?
- `place` no draft ao confirmar a carta ou fica fora?
- Sons de sala online (`join`, `leave`) valem para todo jogador entrando ou só para a sala em que você está? (Sempre só a sua.)
- A música entra neste esforço (faixas novas, resultado, loja) ou fica para outro estudo?

## Música dos vendedores da Loja: estilo aprovado (2026-12-05)

Os temas atuais (`pacotes.mp3`, `banners.mp3`, `cosmeticos.mp3`) saíram destes prompts, depois de muitas tentativas recusadas. Gerador de música por texto, uma faixa de 2 minutos por vendedor. Para criar outro tema da Loja, ou refazer um, parta destes prompts e mantenha o formato.

**Estilo aprovado:** lo-fi hip-hop jazzy e quente (84 a 92 BPM), energia constante e baixa a média, um instrumento de assinatura e uma textura de fundo por vendedor, sempre começando já no groove.

- **Barney (pacotes e amuletos):** `Instrumental only, no vocals. A warm lo-fi hip-hop beat with a jovial character, 88 BPM, major key. Signature sound: a mellow flugelhorn (soft trumpet) and a warm nylon guitar trading one friendly, memorable 8-bar hook that repeats the whole time, over a warm Rhodes, a round upright bass, dusty boom-bap drums with a relaxed swing. Faint background texture of a lantern crackle and distant market chatter, very quiet. A big, laughing, red-bearded merchant with a monocle who greets everyone like an old friend. Warm, generous, easygoing. Starts at second 0 with the full groove, no intro, constant low-mid energy, no build-ups, no drops, no solos, 2-minute seamless loop. Polished mix, medium volume.`
- **Larry (banners):** `Instrumental only, no vocals. A cool lo-fi jazz-hop beat with a sly character, 92 BPM, minor key but playful. Signature sound: a clean wah-tinged electric guitar and a soft vibraphone playing one sneaky, memorable 4-bar hook that repeats the whole time, over a walking upright bass, finger snaps on the off-beats, crisp dusty drums with a loose shuffle. Faint background texture of playing cards being shuffled and flicked, very quiet. A smooth-talking fox in a purple top hat with a card trick up his sleeve. Cool, cunning, stylish. Starts at second 0 with the full groove, no intro, constant mid energy, no build-ups, no drops, no solos, 2-minute seamless loop. Polished mix, medium volume.`
- **Clotilde (cosméticos):** `Instrumental only, no vocals. A dreamy, elegant lo-fi beat with a refined character, 84 BPM, major key. Signature sound: a soft celesta and a gentle harp playing one graceful, memorable 8-bar melody that repeats the whole time, over a velvety Rhodes, a smooth round bass, soft brushed-style drums with light snaps. Faint background texture of tiny glass bottles chiming and a soft powder-brush swish, very quiet. A wise owl with round glasses and a silk scarf in a glamorous midnight boutique. Calm, chic, charming. Starts at second 0 with the full groove, no intro, constant low-mid energy, no build-ups, no drops, no solos, 2-minute seamless loop. Polished mix, medium volume.`

**O que o usuário recusou (não repita):** estilo cozy e lento demais, infantil (glockenspiel, caixa de música, marimba, shaker), animado e rápido demais, adulto e sombrio demais, 8-bit puro "bip-bip", folk, faroeste, ragtime, swing, samba, metais de feira e a referência Undertale ou Stardew. Ele quer algo constante, sem picos e baixos, agradável de ouvir por muito tempo, com personalidade do vendedor. Geradores ignoram o BPM e fazem introdução lenta, então peça "starts at second 0 with the full groove" e, se vier introdução, corte no ffmpeg. Achar o loop: busca de trecho com mesmo espectro e mesmo pulso no começo e no fim (ver acima), e cortar o arquivo no fim do loop. Nivelamento: o jogo iguala a potência de todas as faixas e os vendedores têm `boost` de 1,4 em `TRACKS`.
