# Animações de ação do jogo

Este documento cobre as animações que contam o que acabou de acontecer numa ação do jogador, como a cerimônia de Turbinar e Remover característica. O movimento básico de interface (durações, curvas, `prefers-reduced-motion`) está em [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), na seção Movimento. A animação do campo ao vivo e dos lances é outro domínio, descrito na skill `ucl-immortals-match-engine`.

Atualizado em 2026-11-10. Para saber o estado atual, confira o código: o catálogo abaixo pode ficar para trás.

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

## Como criar uma animação nova

1. Crie um componente puro em `client/src/components/motion/`. Ele recebe o `t` (ms desde o início) e desenha a cena só a partir dele. Use `motionMath.ts` (`seg`, `lerp`, `easeOut`, `easeInOut`, `easeOutBack`, `pulse`) e as peças de `MotionParts.tsx` (`MotionStage`, `Flash`, `Ring`, `Burst`, `BalancePill`).
2. Exporte a duração e, se houver som, a lista de `Cue` (`{ at, sound }`). `useTimeline` toca a linha do tempo, dispara cada som uma vez e começa no fim com reduzir movimento.
3. Registre a animação em `PREVIEWS` de `client/src/pages/dev/MotionPreviewPage.tsx`, com título, "quando acontece" e variantes.
4. Abra `#animacoes` e mostre ao usuário. A página tem botão de repetir, slider de tempo e o endereço `#animacoes?s=<id>&v=<variante>&t=<ms>` que congela um instante para conferir um quadro.
5. **Só depois do ok explícito dele**, ligue ao jogo, mantendo as regras acima. Atualize o catálogo abaixo.

## Catálogo

| Animação | Onde fica | Quando acontece | Estado |
| --- | --- | --- | --- |
| Cerimônia de Turbinar e Remover característica | `components/game/VariantCeremony.tsx` e `variantCeremony.css`, usada em `VariantShopFlows.tsx` | Depois que a característica é aplicada ou removida | No jogo. Estágios `charge`, `impact`, `reveal` e `settled`. A carta troca no impacto |
| Saldo (`BalanceDelta`) | `components/motion/` | Créditos gastos ou ganhos | Só prévia |
| Treino (`TrainingGain`) | `components/motion/` | Depois de confirmar "Treinar jogador" | Só prévia |
| Evoluir projeto (`ProjectLevelUp`) | `components/motion/` | Depois de confirmar "Evoluir" num projeto do clube | Só prévia |
| Missão concluída (`MissionDone`) | `components/motion/` | Ao abrir o resultado de uma missão cumprida | Só prévia |
| Aposta (`BetResult`) | `components/motion/` | Quando o bilhete é revelado depois da rodada | Só prévia |
| Classificado (`QualifiedSeal`) | `components/motion/` | No fim da fase de liga, quando o time avança | Só prévia |
| Avanço no chaveamento (`BracketAdvance`) | `components/motion/` | Quando um confronto é decidido e a chave aparece | Só prévia |
| Campeão (`ChampionMoment`) | `components/motion/` | Quando a final é decidida | Só prévia |
| Caça-Talentos (`ScoutReveal`) | `components/motion/` | Depois de pagar, no lugar de mostrar os quatro de uma vez | Só prévia |

Fora deste catálogo, já existem no jogo as revelações de pacote e de banner (`UniquePackOpening`, `BannerGachaReveal`) e a celebração de gol (`match/GoalCelebration`), cada uma com a sua documentação de domínio.
