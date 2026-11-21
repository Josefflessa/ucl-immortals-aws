# Animações de ação do jogo

Este documento cobre as animações que contam o que acabou de acontecer numa ação do jogador, como a cerimônia de Turbinar e Remover característica. O movimento básico de interface (durações, curvas, `prefers-reduced-motion`) está em [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), na seção Movimento. A animação do campo ao vivo e dos lances é outro domínio, descrito na skill `ucl-immortals-match-engine`.

Atualizado em 2026-11-10. As prévias passaram por uma limpeza de brilhos nesta data (regra 10). Para saber o estado atual, confira o código: o catálogo abaixo pode ficar para trás.

## Regras

Decisão do usuário (2026-11-08): animações novas são propostas isoladas e só entram no jogo depois que ele aprova **cada uma**.

1. **O resultado vem antes.** A animação só conta o que a regra ou o servidor já decidiu. No online o servidor é autoritativo: enquanto a resposta não chega, mostre um estado de espera (como o "Aplicando a característica…" de `VariantShopFlows`) e só então toque a animação. Ela nunca altera saldo, carta ou recompensa.
2. **Pulável.** Um toque em qualquer ponto, ou Enter e Espaço, vai direto ao fim. Sem botão visível de pular.
3. **Reduzir movimento.** Com `prefers-reduced-motion` a animação começa no estado final.
4. **Intensidade proporcional.** Um treino pequeno não ganha a mesma festa que uma carta lendária. O tamanho do efeito acompanha o valor do momento.
5. **Sem entrada em cascata** ao abrir telas. A animação responde a uma ação da pessoa, nunca é enfeite em loop.
6. **Som que já existe.** Use os sons de `client/src/audio/uiSound.ts` (por exemplo `revealGold` e `toggleOff` na cerimônia). Um som novo é decisão à parte.
7. **Informação nunca só na animação.** O que ela mostra também aparece em texto (legenda da cerimônia, saldo, mensagem).
8. **Depois de uma ação repetível** (treinar, comprar), não tire a pessoa do modal.
9. **Textos** em português, sem ponto e vírgula.
10. **Contenção (2026-11-10, pedido do usuário).** Sem excesso de brilho, desfoque ou efeitos na tela, e nada com cara de enfeite genérico. Cada momento tem um movimento com função: a carta que sai de um lugar e chega em outro, o número que sobe até o valor novo, a linha que liga um nó ao próximo. Não use flash de tela, brilho em volta de texto ou carta (`textShadow`, `drop-shadow`, `box-shadow` de brilho), explosões de partículas nem anéis que se expandem. Partículas e confete só no título (Campeão). Se o efeito pode sair sem a pessoa perceber o que a animação contou, ele sai.

## Como criar uma animação nova

1. Crie um componente puro em `client/src/components/motion/`. Ele recebe o `t` (ms desde o início) e desenha a cena só a partir dele. Use `motionMath.ts` (`seg`, `lerp`, `easeOut`, `easeInOut`, `easeOutBack`, `pulse`) e as peças de `MotionParts.tsx` (`MotionStage`, `Flash`, `Ring`, `Burst`, `BalancePill`).
2. Exporte a duração e, se houver som, a lista de `Cue` (`{ at, sound }`). `useTimeline` toca a linha do tempo, dispara cada som uma vez e começa no fim com reduzir movimento.
3. Registre a animação em `PREVIEWS` de `client/src/pages/dev/MotionPreviewPage.tsx`, com título, "quando acontece" e variantes.
4. Abra `#animacoes` e mostre ao usuário. A página tem botão de repetir, slider de tempo e o endereço `#animacoes?s=<id>&v=<variante>&t=<ms>` que congela um instante para conferir um quadro.
5. **Só depois do ok explícito dele**, ligue ao jogo, mantendo as regras acima. Atualize o catálogo abaixo.

## Como cada uma aparece no jogo

Hoje o resultado das missões e a troca do leque do Início estão no jogo. O usuário aprovou outras seis em 2026-11-10 (evoluir projeto, venda de reservas, filosofia do técnico, classificado, eliminado e palpite), mas depois pediu para tirar todas e ficar só com as missões. Elas voltaram a ser prévias ou foram apagadas. Cada tentativa mostrou que a forma de apresentação importa tanto quanto a animação: nem tudo cabe num modal, e um modal só faz sentido quando o momento já é um modal (como o das missões, que aparece no fim de cada partida).

| Animação | Forma | Onde | Dados |
| --- | --- | --- | --- |
| Resultado das missões | Dentro do modal que já existe | `MissionResolutionModal`: um carimbo cai em cada missão, CONCLUÍDA (verde, com a recompensa) ou EXPIRADA (cinza, com o cartão esmaecido). O espaço do carimbo faz parte do cartão, então ele não cobre o texto. Cada cartão corta o que passa da sua borda, para não aparecer barra de rolagem enquanto o carimbo está grande. Fila após a partida: créditos, missões, recrutamento | Missões e recompensas reais |

O que foi tentado e removido, para não repetir:
- **Evoluir projeto** no próprio cartão (selo com pulo e segmento da barra enchendo), **venda de reservas** com uma linha de resultado acima das cartas e **filosofia do técnico** com o medalhão do nó novo dando um pulo na árvore.
- **Classificado e Eliminado** sobre o jogo, com fundo escuro e sem janela (um componente `MomentOverlay`, já apagado). A ideia de apresentar sobre o jogo, sem moldura, foi bem recebida e pode voltar, mas o usuário não quis agora.
- **Palpite**, primeiro como modal sobre o jogo e depois como a linha de resultado animada no cartão da partida. Se voltar, a ideia mais bem recebida foi a segunda.

## Catálogo

| Animação | Onde fica | Estado |
| --- | --- | --- |
| Cerimônia de Turbinar e Remover característica | `components/game/VariantCeremony.tsx` | No jogo |
| Resultado das missões (`MissionStamps`) | `components/motion/`, usada por `MissionResolutionModal` | No jogo |
| Evoluir projeto (`ProjectLevelUp`), Venda de reservas (`SellCards`), Classificado (`QualifiedSeal`), Eliminado (`EliminatedSeal`) | `components/motion/` | Só prévia (em `#animacoes`) |
| Saldo (`BalanceDelta`), Treino (`TrainingGain`), Avanço no chaveamento (`BracketAdvance`), Campeão (`ChampionMoment`), Caça-Talentos (`ScoutReveal`) | `components/motion/` | Só prévia |
| Contratação (`SigningCard`) e Troca concluída (`TradeSwap`) | `components/motion/` | Só prévia, sem decisão do usuário |
| Leque do Início (`FanFront`, aprovado em 2026-11-14): tocar no leque de Únicas do Início (celular) troca o trio. As três cartas viram uma pilha, saem para os lados em arco e somem antes da borda, e o trio novo, já pré-carregado, abre no leque. A prévia traz estádio e sombra de chão | `components/motion/` | No jogo (`LegendFan` em `HomeDashboard.tsx`). Interruptor `FAN_SHUFFLE` no topo do arquivo: `false` devolve o leque parado, `aria-hidden` |

### Camada básica de movimento (`#movimento`, proposta de 2026-11-21)

Pedido do usuário: a Home e as telas fora da competição estão "muito paradas". Diferente das cerimônias acima, aqui o foco é resposta a ação em todo lugar, discreta e com função. A prévia é interativa (não é linha do tempo) e fica em `client/src/pages/dev/MotionBasicsPage.tsx`, só em desenvolvimento. **Nada está ligado ao jogo até o ok do usuário, parte por parte.**

1. **Resposta ao toque:** cartão e linha tocável afundam (`scale .975`, 120 ms ao pressionar e 220 ms para voltar). Botão de ação passa por enviando (barra corre), feito (verde, marca) e volta.
2. **Troca de tela:** só a tela que entra se move (24 a 28 px e opacidade, 360 ms), vindo do lado da aba tocada. O indicador da aba é um só e desliza. Novidade na aba aparece com uma batida.
3. **Números e recompensas:** saldo conta até o valor novo (650 ms) com a diferença sobe e some ao lado. O prêmio resgatado voa do cartão até o saldo (WAAPI, 620 ms). O valor real já foi decidido antes, a animação só conta.
4. **Vida na Home:** sinais de uma batida só quando o estado muda (missão pronta: barra enche até o ponto novo, selo Pronta aparece). Nada em loop.

Todas respeitam `prefers-reduced-motion` e usam só tokens (`--ui-duration-*`, `--ui-ease-*`). Ao ligar, o botão de ação e o toque entram no `ui-btn` e `ui-plaque` do design system, não em CSS por tela.

A animação de nível de química foi descartada (2026-11-10): não há um momento natural para ela, a química muda em silêncio ao mexer na escalação.

Fora deste catálogo, já existem no jogo as revelações de pacote e de banner (`UniquePackOpening`, `BannerGachaReveal`) e a celebração de gol (`match/GoalCelebration`), cada uma com a sua documentação de domínio.
