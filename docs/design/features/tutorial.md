# Tutorial: guia "Como jogar" e partida de treino

**Criado:** 2026-11-14 · **Revisado por inteiro:** 2026-11-15 · **Estado:** guia e partida de treino **ligados** e aprovados pelo usuário. Pendências na última seção.

O jogo ensina de duas formas que se completam:

- **Guia "Como jogar":** uma tela com 17 capítulos, na ordem em que o jogador vive o jogo. Serve para ler e para consultar.
- **Partida de treino:** uma competição pequena, guiada e descartável, com um destaque que aponta cada botão. Serve para aprender fazendo. Nada dela vai para a conta.

Fontes de verdade: o código manda. Os arquivos estão em "Onde está cada peça". Este documento descreve a intenção e as decisões, e deve ser atualizado junto com o código.

## Onde está cada peça

| Peça | Arquivo |
|---|---|
| Capítulos do guia, `fontes`, `revision` | `shared/game/howToPlay.ts` (teste ao lado confere as fontes e os números) |
| Tela do guia, figuras, etiqueta "Atualizado" | `client/src/components/guide/` e `client/src/pages/GuidePage.tsx` (fase `como_jogar`) |
| Roteiro, formato da liga, mural fixo, passos avulsos | `shared/game/tutorial.ts` |
| Condução do roteiro e passos avulsos | `client/src/components/tutorial/TutorialDriver.tsx` |
| Onde cada passo aponta (`data-tour`) | `client/src/components/tutorial/tutorialTargets.ts` (teste ao lado) |
| Motor de destaque (véu, contorno, placa) | `client/src/design-system/tour.tsx`, `tour.css`, token `--ui-z-tour` |
| Portas fechadas do isolamento | `client/src/contexts/game/tutorialGuard.ts` e `client/src/contexts/tutorial-isolation.test.ts` |
| Prévias de desenho (só em desenvolvimento) | `#proposta-como-jogar` e `#proposta-tutorial` |

## Parte 1. O guia

### Estrutura

Dezessete capítulos, cada um com `fontes` (os arquivos de regra e de tela que ele explica) e `revision` (sobe quando o capítulo é revisado e faz aparecer a etiqueta "Atualizado" até a pessoa ver).

| # | Capítulo | Para que serve |
|---|---|---|
| 1 | O jogo em um minuto | o que é uma competição, solo e online, o que é da conta |
| 2 | A tela inicial | atalhos, abas e o que muda no computador |
| 3 | Começar uma competição | formato, dificuldade, ordem das telas, cosméticos equipados |
| 4 | Escudo, treinador e formação | a identidade do time |
| 5 | Draft | 6 opções, relógio de 30 s, novas opções, raridade |
| 6 | Elenco e química | posição, química, banco, funções |
| 7 | Características especiais | os tipos e exemplos |
| 8 | A partida | tática, plano de jogo, transmissão, titular indisponível |
| 9 | Entre as rodadas | a tela da competição: abas, histórico, palpites, missões |
| 10 | Melhorar o time | reforços, loja da competição, vender jogadores, evolução, projetos, filosofia |
| 11 | Mata-mata e relatório | chaveamento e o que fica salvo |
| 12 | A sua conta | moedas e créditos, áreas da conta, Cosméticos, celular e computador |
| 13 | Álbum e pacotes | níveis das cartas, de onde vêm as figurinhas, loja de moedas |
| 14 | Eventos, temporada e recompensa diária | janelas, temporada de cerca de 45 dias, sequência de resgates |
| 15 | Rankings, conquistas e social | pontos, histórico, amigos e troca de cartas |
| 16 | Jogar online | sala, convite, Pronto, relógio |
| 17 | Termos do jogo | glossário em três grupos (do jogo, da competição, da conta) |

As referências entre capítulos são montadas pela ordem em `ORDER`, então renumerar não deixa "capítulo N" velho.

### Como o guia não envelhece

1. **Números vêm do código.** Opções do draft, segundos, limites, preços, pontos e chances são lidos das constantes de `shared/` na hora de montar o texto.
2. **Cada capítulo declara as `fontes`.** O teste confere que os arquivos existem.
3. **Regra de trabalho.** Ao mudar regra ou fluxo de um sistema que um capítulo explica, revise o capítulo e suba a `revision` e o `revisedOn`. As skills `ucl-immortals-feature-workflow` e `ucl-immortals-maintenance` lembram disso.
4. **Etiqueta "Atualizado".** Hoje usa `useGuideSeen` (`localStorage`). Está pendente trocar por `hasSeen` e `markSeen` de `client/src/lib/entryPrompts.ts`.
5. **Capturas de tela.** Ficam em `client/public/guide/screens/` e envelhecem. Estão listadas na auditoria da skill `ucl-immortals-maintenance`. Para refazer um recorte, com o servidor de desenvolvimento no ar rode o Chrome sem janela: `chrome.exe --headless=new --hide-scrollbars --window-size=500,1000 --force-device-scale-factor=2 --virtual-time-budget=30000 --screenshot=saida.png "http://localhost:3000/#hub-stats"`. Recorte com `sharp` (1000 px de largura, redimensione para 720, salve em webp) e ajuste `x`, `y` e `ratio` dos marcadores em `SCREENS` (`GuideFigures.tsx`). A largura mínima da janela é 500 px, que ainda é o layout de celular. As figuras montadas com componentes reais (cartas, táticas, mini-campo, raridades) não envelhecem.
6. **Figura do PC (2026-11-16).** Em 1280 px ou mais o jogo mostra o layout largo, então a figura também: `SCREENS['screen-home'].wide` usa `inicio-pc.webp` (`GuideFigures.tsx`, escolhida por `useMediaQuery`). As outras figuras ainda são só do celular (o draft do PC, por exemplo, ainda não tem a versão larga). Para capturar uma tela larga como visitante, com o servidor no ar, rode `node .agents/skills/ucl-immortals-maintenance/scripts/capture-screen.mjs <saida.png> 1440 900`: ele abre o Chrome sem janela, entra, fecha o aviso das Novidades e salva a captura. Reduza para 1200 px de largura em webp e ajuste os marcadores em porcentagem.

### Onde se chega ao guia

| Onde | Para quem |
|---|---|
| Atalho **Como jogar** no palco do Início do celular (`HomeMobile`) | todos |
| Botão com ponto de interrogação na barra do visitante (`GuestHeader`) | visitante |
| Botão **Como jogar e partida de treino** abaixo dos cartões do Início do computador (`HomeDashboard`, prop `onGuide`) | todos |
| Aviso "Primeira vez?" no lobby online enquanto o treino não foi concluído neste aparelho (`MenuPage`) | quem abre o lobby |

Serve a quem tem conta e a quem não tem. Não há bloco novo no Início do celular.

## Parte 2. A partida de treino

### O que é

Uma competição de verdade, mas pequena e roteirizada, jogada no solo:

- **Formato:** liga de turno único com 4 times e 3 rodadas, dificuldade Bronze. O mínimo do jogo é 4 times, e `validateCompetitionFormat` só aceita `league` e `knockout` nesse tamanho. O mata-mata de 36 times não cabe, então o treino é só a liga e diz isso nos textos. O mata-mata é explicado no capítulo 11 do guia. A validação não foi afrouxada, porque protege as competições reais.
- **Sem Voltar na primeira tela (2026-11-16):** o treino abre no escudo, e o "← VOLTAR" dessa tela levava às telas da campanha normal, até a home. No treino ele não aparece (`CrestPage`). A saída é só "Sair do treino".
- **Só a primeira partida é assistida com explicação.** As outras o treino manda simular (Pular).
- **Dura uns 15 minutos** (`TUTORIAL_MINUTES`, lido pelo guia e pelo passo 1). Tem 63 passos mais os passos avulsos.
- **Tudo é descartável:** créditos, loja, mercado, evolução e reforços existem só dentro do treino.

### O roteiro por blocos

| Bloco | Passos | O que ensina |
|---|---|---|
| Identidade | 1 a 7 | convite, nome e escudo, treinador, formação. Cada tela termina num toque no botão de avançar |
| Draft | 8 a 14 | status, 6 opções, **relógio** e **novas opções**, escolher e confirmar a carta, completar o elenco (passo livre) |
| Revisão do elenco | 15 a 25 | titulares, **ficha do jogador**, química, banco, formação e tática, filosofia, plano de jogo, funções, iniciar |
| Visão da competição | 26 a 34 | a tela da rodada, **missões** (abrir, mural, aceitar, voltar), **palpites** (abrir o bilhete, fechar sem apostar), jogar a rodada 1 |
| Partida | 35 a 37 | campo, lances e o passo livre "Assista ao jogo" |
| Depois da partida | 38 a 43 | créditos (diferença para moedas), resultado da missão, recrutamento e a escolha do reforço |
| Abas da competição | 44 a 60 | visão das abas, **Histórico**, Tabela, Clube (Meu time e Projetos), Mercado (loja e **Vender jogadores**), Estatísticas |
| Fim da liga | 61 a 63 | "Jogue as outras rodadas" (livre), relatório e o encerramento |

Os três passos de palpite vêm **antes** de jogar a rodada 1, porque depois da partida o botão de apostar deixa de existir.

### Passos avulsos

O roteiro é linear, mas duas situações dependem do que a pessoa faz. O `TutorialDriver` as detecta no DOM e mostra um passo separado, uma vez por vez que a situação aparece:

- **Titular indisponível** (`TUTORIAL_EMERGENCY_STEP`): abre o modal de Contratação emergencial quando um titular está fora e não há reserva para a posição dele. Explica lesão, suspensão e a escolha gratuita de prata ou bronze.
- **Fim da liga** (`TUTORIAL_FINISH_STEP`): depois da última rodada, quando nenhum modal da partida (créditos, missões) está aberto, aponta o botão **Encerrar competição**.

Um ajuste de fluxo parecido: no passo da **ficha**, o contorno envolve o campo todo e o passo avança quando a ficha abre, seja qual for o titular tocado.

### Regras do roteiro

- **Determinismo.** `gameReducer` envolve o reducer e roda cada ação do treino com `withRandomSource(seededRandom(TUTORIAL_SEED + semente do estado))`. A semente vem da ação, da tela, da rodada, das escolhas do draft e dos times da partida, então abrir uma aba ou aceitar uma missão não muda o que sai depois. As cartas do treino não têm característica especial nem nível de Álbum (snapshot vazio), mas o draft **não é idêntico entre execuções**: depende do catálogo e do Álbum.
- **Mural de missões fixo.** `createTutorialMissions` põe a **Primeira Vitória** no topo e as outras de uma semente fixa. O resultado da partida não é forçado: vencer paga a missão, empatar ou perder a deixa expirada. O texto do passo explica as duas saídas.
- **No máximo um desfalque por vez** no time do jogador (`capTutorialAbsences` e `TUTORIAL_MAX_ABSENCES`, aplicados em `FINISH_LEAGUE_MATCH` só com `state.tutorial`). Sem isso a simulação podia deixar dois titulares fora e travar a rodada. Os amarelos e os bots não mudam.
- **Uma oferta de reforço** (depois da rodada 1) para mostrar o modal de recrutamento sem alongar.
- **Números nos textos** vêm das constantes (missões ativas, gatilhos do plano, ofertas de reforço, níveis dos projetos, pontos da tabela, filosofia). O formato real citado no passo da liga e da tabela vem de `DEFAULT_COMPETITION_FORMAT`.
- **Sem ponto e vírgula** nos textos, e o teste de roteiro confere.

### O motor de destaque

Cada passo tem `target` (um `data-tour`), título, texto curto e uma condição de avanço:

| `advance` | Significa |
|---|---|
| `tap` | a pessoa toca no alvo |
| `button` | avança pelo botão da placa |
| `state` | avança quando o jogo muda de estado (o `TutorialDriver` decide) |

Campos opcionais: `free` (sem véu, a tela rola e a pessoa age sozinha), `top` (leva a rolagem ao topo antes de apontar) e `frame` (um elemento maior que o alvo: o contorno envolve o cartão e o toque vale só no botão, usado em "Aceite uma missão").

Aparência e comportamento, dentro das preferências do projeto (sem brilho, blur nem flash):

- véu escuro chapado em 4 retângulos com um recorte e contorno de 2 px no alvo, placa chanfrada neutra com seta, tudo com `opacity` e `transform` curtos (sem transição com `prefers-reduced-motion`)
- enquanto o passo conduz, a tela fica fixa. A trava é a classe `ui-tour-locked` no `html`. **Não use `style.overflow`**: o `ModalScrollLock` do `App` também o usa e, juntos, deixavam a página travada
- **Ocultar** encolhe a placa para uma bolinha "?" arrastável. **Entendi** faz o mesmo nos passos livres. A placa volta sozinha no passo seguinte
- **Voltar** só volta o texto, entre dois passos de leitura da mesma tela. Depois de um toque ou de um passo livre ele fica desligado
- **Sair do tutorial** pede confirmação e reinicia (`RESET_GAME`). O Início volta com a campanha salva intacta
- alvos dentro de um modal ficam acima dele (`--ui-z-tour`), e o `GameModal` ignora toques dentro de `[data-tour-layer]`
- se o alvo não existe, o passo vira só a placa, com o botão Continuar e um aviso. Nunca trava
- a placa cabe em qualquer altura e nunca cobre o alvo. Alvos altos levam a placa à base, por cima

### Onde cada passo aponta

`tutorialTargets.ts` marca em tempo de execução, a cada 250 ms, os elementos reais da fase atual (por `aria-label`, texto do botão, estrutura da barra de ação ou título do modal), sem mexer nas telas. O teste ao lado confere que todo `target` e `frame` do roteiro e dos passos avulsos tem localizador, e que nenhum localizador ficou sem passo.

**Celular e computador têm estruturas diferentes** e os localizadores têm uma variante de cada:

| No celular | No computador |
|---|---|
| barra de baixo: Rodada, Tabela, Clube, Mercado, Estatísticas | abas no alto: Rodada, Classificação, Estatísticas, Meu clube, Histórico, Loja, Mercado |
| "Aceitar" | "Aceitar missão" |
| campo da revisão em `.ui-gesture-surface` | lista TITULARES ao lado |
| draft com abas Opções e Meu time | grade de cartas e "Minha formação" |

Os textos dos passos das abas já citam o nome do computador entre parênteses.

## Isolamento (o que mais importa)

O treino é `mode === 'solo'` com `state.tutorial === true`. Cada porta pergunta ao guarda (`tutorialGuard.ts`) antes de gravar. O teste de isolamento prova que o estado de treino fecha todas, que o fluxo normal as mantém abertas, que sair ou restaurar uma campanha limpa a flag e que cada porta de fato pergunta.

| Porta | Regra |
|---|---|
| Salvamento local (IndexedDB) e na nuvem da campanha | desligado (`canPersistCampaign`, `provider.tsx`) |
| Apagar a campanha salva | nunca no treino (`canDiscardCampaign`). Sair do relatório do treino não apaga a campanha real |
| `saveHistory` e `markCompetitionCompleted` (`ReportPage`) | nunca chamados (`canRecordHistory`) |
| Estatística por carta, missões, eventos, conquistas, ranking e passe | derivam do histórico no servidor, então ficam fora por consequência |
| Tempo de jogo (`PLAYTIME_PHASES`) | não conta (`countsPlaytime`) |
| Níveis do Álbum e gramado equipado | o treino usa snapshot vazio e o gramado padrão (`useStartDraft`) |
| Online (sala, convites, relógio do servidor) | o treino nunca monta em sala online, e `START_TUTORIAL` não faz nada dentro de uma |
| Presença (`POST /api/account/presence`) | continua o batimento normal. Conferir o conteúdo se virar um problema |
| `localStorage` `ucl-immortals.tutorial-done` | gravado ao concluir. Só local, serve para o aviso do lobby e o botão "Refazer" |

**Como conferir de novo.** Rode um treino inteiro com a conta de teste local e compare o D1 local antes e depois: `competition_history`, `user_playtime` (soma de `total_seconds`), `solo_campaign_saves` (soma de `updated_at`), `player_card_career_stats` e `user_sync_checkpoints` (contagem e soma de `updated_at`). Em 2026-11-15, depois de quatro treinos, tudo ficou idêntico.

## Como manter

- Ao mudar uma tela do fluxo (escudo, treinador, formação, draft, revisão, liga, partida, relatório), atualize o localizador nas **duas** variantes e rode um treino inteiro no celular (390 px) e no computador (1400 px).
- Ao mudar uma regra que um passo cita, prefira ler o número da constante em vez de escrever.
- Ao mudar o tempo do treino, mude `TUTORIAL_MINUTES`.
- Um passo de toque precisa existir enquanto o elemento existe (os palpites só existem antes da partida).
- Passos que dependem do que a pessoa faz vão como passo avulso, não no roteiro linear.
- Ao concluir uma mudança, atualize este documento e o capítulo do guia, e rode `pnpm check` e os testes `howToPlay`, `tutorial`, `tutorialTargets` e `tutorial-isolation`.

## Pendências

- **Computador:** o conteúdo das abas (`A classificação`, `Meu time e Projetos`, `Projetos do clube`, `Loja da competição`, `Os números da competição`, Histórico, Vender jogadores) e a química da revisão ainda não têm alvo no PC. O passo vira texto com Continuar e não trava. Mapear exige abrir cada aba no PC e ajustar `table-box`, `clube-tabs`, `clube-projects`, `mercado-loja`, `stats-box`, `historico-box`, `market-sell-box` e `squad-chemistry`.
- **Capturas do guia:** `inicio.webp` (faixa da temporada sem pontos), `rodada.webp` (é de sala online, com o botão "Pronto") e `draft.webp` (botão de novas opções e relógio mudaram) estão velhas. Refazer pelo procedimento acima, com a captura da rodada em solo.
- **Convite de primeira entrada** ("Quer aprender a jogar?"): o id `tutorial-invite` existe na fila de `client/src/lib/entryPrompts.ts` (dono: sessão Novidades), mas nenhum componente o usa. Não editar a fila sem avisar a sessão dela.
- **Entrada nas configurações:** não existe.
- **Etiqueta "Atualizado"** ainda usa `useGuideSeen` em vez de `hasSeen` e `markSeen`.
- **Sem recorte real** da Revisão do elenco, da loja da competição aberta e do relatório.
- **Medição:** não há contador de passos vistos ou pulados. Se o usuário quiser, um contador mínimo local (`localStorage`) ou no D1 (migração e rota) ajudaria a ver onde as pessoas desistem.

## Decisões e histórico resumido

- **2026-11-14, pedido do usuário:** uma tela ou modal que explica todo o fluxo, mantida atualizada, e dentro dela uma partida de tutorial completa e guiada. Decisões delegadas por ele: guia como tela própria e acessível ao visitante, entrega em dois lotes, sem recompensa por concluir, figuras montadas com assets do jogo (os recortes reais vieram depois).
- **2026-11-14:** o usuário aprovou o destaque ("ficou bom") e pediu a tela fixa durante os passos, a bolinha "?" para não atrapalhar, ocultar em qualquer passo e que o que variava (missões e resultados) fosse fixo. Reprovou usar objetos de destino (jogadores, cartas, estádio) como etapas do fluxo, então há ícones próprios em `client/public/guide/`.
- **2026-11-15:** a etapa Cosméticos da competição foi removida, então o treino usa o gramado padrão e o guia manda equipar no Inventário, aba Cosméticos.
- **2026-11-15, revisão completa** (guia e treino, contra o código e no navegador): corrigidos a trava de rolagem, o relógio do draft, a entrada no computador, os alvos do computador, os palpites antes da partida, a contratação emergencial, o fim da liga e o recrutamento sem "Entendi". Entraram a ficha do jogador, o Histórico e Vender jogadores. O guia passou de 13 para 17 capítulos (o de "Entre as rodadas" foi dividido em dois, o de conta em quatro, e o glossário cresceu). O treino não ensina mais que "o primeiro é o campeão": ele descreve o formato real (36 times, 8 rodadas, 24 seguem para o mata-mata).
- **Risco assumido:** os recortes de tela do guia envelhecem. Os textos e os números não, porque leem do código.
