# Guia: partida de treino e Consulta do jogo

**Criado:** 2026-11-14 · **Revisado por inteiro:** 2026-11-15 · **Guia reformulado:** 2026-11-16 (o texto escrito saiu, a Consulta entrou) · **Estado:** partida de treino **escondida desde 2026-11-20, a pedido do usuário**, até ser reformulada (o código segue no repositório, só sem entrada na interface). Hoje o Guia mostra só a Consulta. Pendências na última seção.

> **Escondida (2026-11-20):** `GuidePage` não passa mais `intro` ao `ReferenceView` (sem o cartão `TrainingCta`, o cabeçalho e o texto da Consulta se adaptam), o aviso "Primeira vez?" saiu do lobby online (`MenuPage`) e o botão do PC virou só **Guia**. Para religar: passar `<TrainingCta onStart={() => dispatch({ type: 'START_TUTORIAL' })} />` em `GuidePage` e devolver o aviso. As seções abaixo descrevem o treino como ele é quando ligado.

A tela **Guia** (antes "Como jogar") tem duas partes que se completam:

- **Partida de treino:** uma competição pequena, guiada e descartável, com um destaque que aponta cada botão. Serve para aprender fazendo. Nada dela vai para a conta.
- **Consulta do jogo:** técnicos, filosofias e características, lidos das regras do jogo (spec em [consulta-do-jogo.md](consulta-do-jogo.md)). Serve para consultar sem abrir uma partida.

Fontes de verdade: o código manda. Os arquivos estão em "Onde está cada peça". Este documento descreve a intenção e as decisões, e deve ser atualizado junto com o código.

## Onde está cada peça

| Peça | Arquivo |
|---|---|
| Tela do Guia: cartão da partida de treino e Consulta | `client/src/components/guide/` (`TrainingCta`, `ReferenceView`, `GuideIcon`) e `client/src/pages/GuidePage.tsx` (fase `como_jogar`) |
| Índice da Consulta | `shared/game/reference/` (teste de cobertura ao lado) |
| Roteiro, formato da liga, mural fixo, passos avulsos | `shared/game/tutorial.ts` |
| Condução do roteiro e passos avulsos | `client/src/components/tutorial/TutorialDriver.tsx` |
| Onde cada passo aponta (`data-tour`) | `client/src/components/tutorial/tutorialTargets.ts` (teste ao lado) |
| Motor de destaque (véu, contorno, placa) | `client/src/design-system/tour.tsx`, `tour.css`, token `--ui-z-tour` |
| Portas fechadas do isolamento | `client/src/contexts/game/tutorialGuard.ts` e `client/src/contexts/tutorial-isolation.test.ts` |
| Prévias de desenho (só em desenvolvimento) | `#proposta-consulta` (o Guia) e `#proposta-tutorial` |

## Parte 1. O Guia

O texto escrito (17 capítulos em `shared/game/howToPlay.ts`, figuras, etiqueta "Atualizado" e recortes de tela) foi **removido a pedido do usuário em 2026-11-16**. O treino ensina o fluxo na prática, e a Consulta mostra o que o jogador queria ver sem abrir uma partida.

- **Topo:** o cartão **Partida de treino** (`TrainingCta`), com o botão de fazer ou refazer.
- **Abaixo:** a **Consulta do jogo** (`ReferenceView`): busca, três seções (Técnicos, Filosofia de jogo, Características especiais) e o detalhe de cada item.
- **Nome:** a tela se chama **Guia**. O atalho no Início, o botão do PC e as mensagens do jogo usam esse nome. O identificador interno da fase continua `como_jogar`.
- **Como não envelhece:** a Consulta lê os catálogos do motor, então mudar uma regra não pede revisar capítulo. Catálogo novo entra no índice (`shared/game/reference/`), e o teste de cobertura avisa se faltar. O que fica por conta de quem mexe é a **partida de treino**: conferir `tutorialTargets.ts` e o roteiro.

### Onde se chega ao Guia

| Onde | Para quem |
|---|---|
| Atalho **Guia** no palco do Início do celular (`HomeMobile`) | todos |
| Botão com ponto de interrogação na barra do visitante (`GuestHeader`) | visitante |
| Botão **Guia e partida de treino** abaixo dos cartões do Início do computador (`HomeDashboard`, prop `onGuide`) | todos |
| Aviso "Primeira vez?" no lobby online enquanto o treino não foi concluído neste aparelho (`MenuPage`) | quem abre o lobby |

Serve a quem tem conta e a quem não tem. Não há bloco novo no Início do celular.

## Parte 2. A partida de treino

### O que é

Uma competição de verdade, mas pequena e roteirizada, jogada no solo:

- **Formato:** liga de turno único com 4 times e 3 rodadas, dificuldade Bronze. O mínimo do jogo é 4 times, e `validateCompetitionFormat` só aceita `league` e `knockout` nesse tamanho. O mata-mata de 36 times não cabe, então o treino é só a liga e diz isso nos textos. O mata-mata não cabe no treino. A validação não foi afrouxada, porque protege as competições reais.
- **Sem Voltar na primeira tela (2026-11-16):** o treino abre no escudo, e o "← VOLTAR" dessa tela levava às telas da campanha normal, até a home. No treino ele não aparece (`CrestPage`). A saída é só "Sair do treino".
- **Só a primeira partida é assistida com explicação.** As outras o treino manda simular (Pular).
- **Dura uns 15 minutos** (`TUTORIAL_MINUTES`, lido pelo cartão do Guia e pelo passo 1). Tem 63 passos mais os passos avulsos.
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
- Ao concluir uma mudança, atualize este documento, e rode `pnpm check` e os testes `tutorial`, `tutorialTargets`, `tutorial-isolation` e `reference`.

## Pendências

- **Computador:** o conteúdo das abas (`A classificação`, `Meu time e Projetos`, `Projetos do clube`, `Loja da competição`, `Os números da competição`, Histórico, Vender jogadores) e a química da revisão ainda não têm alvo no PC. O passo vira texto com Continuar e não trava. Mapear exige abrir cada aba no PC e ajustar `table-box`, `clube-tabs`, `clube-projects`, `mercado-loja`, `stats-box`, `historico-box`, `market-sell-box` e `squad-chemistry`.
- **Convite de primeira entrada** ("Quer aprender a jogar?"): o id `tutorial-invite` existe na fila de `client/src/lib/entryPrompts.ts` (dono: sessão Novidades), mas nenhum componente o usa. Não editar a fila sem avisar a sessão dela.
- **Entrada nas configurações:** não existe.
- **Consulta:** só tem três seções. As fases seguintes (formações, táticas, química, pacotes, competições, partida, economia e cosméticos) estão no plano da spec da Consulta.
- **Medição:** não há contador de passos vistos ou pulados. Se o usuário quiser, um contador mínimo local (`localStorage`) ou no D1 (migração e rota) ajudaria a ver onde as pessoas desistem.

## Decisões e histórico resumido

- **2026-11-14, pedido do usuário:** uma tela ou modal que explica todo o fluxo, mantida atualizada, e dentro dela uma partida de tutorial completa e guiada. Decisões delegadas por ele: guia como tela própria e acessível ao visitante, entrega em dois lotes, sem recompensa por concluir, figuras montadas com assets do jogo (os recortes reais vieram depois).
- **2026-11-14:** o usuário aprovou o destaque ("ficou bom") e pediu a tela fixa durante os passos, a bolinha "?" para não atrapalhar, ocultar em qualquer passo e que o que variava (missões e resultados) fosse fixo. Reprovou usar objetos de destino (jogadores, cartas, estádio) como etapas do fluxo, então há ícones próprios em `client/public/guide/`.
- **2026-11-15:** a etapa Cosméticos da competição foi removida, então o treino usa o gramado padrão e o guia manda equipar no Inventário, aba Cosméticos.
- **2026-11-15, revisão completa** (guia e treino, contra o código e no navegador): corrigidos a trava de rolagem, o relógio do draft, a entrada no computador, os alvos do computador, os palpites antes da partida, a contratação emergencial, o fim da liga e o recrutamento sem "Entendi". Entraram a ficha do jogador, o Histórico e Vender jogadores. O guia passou de 13 para 17 capítulos (o de "Entre as rodadas" foi dividido em dois, o de conta em quatro, e o glossário cresceu). O treino não ensina mais que "o primeiro é o campeão": ele descreve o formato real (36 times, 8 rodadas, 24 seguem para o mata-mata).
- **Risco assumido:** os recortes de tela do guia envelhecem. Os textos e os números não, porque leem do código.
- **2026-11-16, pedido do usuário:** remover o texto escrito do "Como jogar" e deixar só a partida de treino guiada, com a Consulta no lugar. A tela passou a se chamar **Guia** (partida de treino no topo, Consulta abaixo). Saíram `howToPlay.ts` e seu teste, as figuras, a etiqueta "Atualizado" e a pasta `client/public/guide/`.
