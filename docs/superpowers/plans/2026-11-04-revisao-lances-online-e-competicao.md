# Plano — lances, controles online e competição

**Data:** 2026-11-04 · **Status:** implementado e verificado

## Escopo e critérios de aceite

- **Campo ao vivo:** no chute, inclusive após rebote, o contato da bola deve coincidir com a posição de quem finaliza; a bola deve manter ritmo legível sem alterar o resultado do motor.
- **Online:** confirmar que cada participante consegue alterar a própria tática e capitão, e que atualizações de outros participantes não revertem suas escolhas. A oferta de recrutamento não deve desmontar/reabrir ou piscar enquanto os dados da sala atualizam.
- **Técnico Prime:** contar vitórias da liga e das partidas já disputadas no mata-mata, uma vez por partida, tanto no cliente quanto na validação autoritativa online.
- **Cabeçalho da competição:** retirar a colocação ao lado do menu no cabeçalho da fase de liga; preservar a classificação nas áreas próprias da tela.
- **Recompensas pós-partida:** abrir o modal assim que o resultado e a recompensa estiverem disponíveis, sem expor recrutamento ou missão antes da fila correspondente.

## Restrições de implementação

- O resultado e as estatísticas continuam vindo do motor; a apresentação não muda consequência esportiva ou aleatoriedade.
- Para animações, validar a trajetória e a posição de contato visualmente e com as auditorias/testes do campo ao vivo.
- No online, o servidor continua autoritativo; testes devem cobrir alterações concorrentes de outro participante e reconexão/sincronização.
- Preservar alterações preexistentes no workspace. Implementar após localizar a causa concreta de cada relato e manter mudanças separadas por domínio.

## Verificação

- `pnpm check` passou.
- `pnpm exec vitest run shared/game/engine/tournament.test.ts shared/game/pitch/plays.test.ts server/game-runtime.test.ts` passou (90 testes; a matriz do campo levou 75 s). Após ligar o `slot` diretamente ao efeito do chute, a seleção `through → goal|own_goal → goal` passou novamente (4 testes, 61 ignorados) e `pnpm check` passou. A suíte geral não foi executada.
- `pnpm exec vitest run shared/game/pitch/_viz2.test.ts` passou para rebote, segunda defesa e chute comum; as imagens confirmaram o contato do finalizador com a bola e a trajetória visual do chute.
- `git diff --check` e revisão final do diff concluídos.

## Implementação

- Contagem Prime compartilhada entre reducer solo, resumo do elenco e validação do servidor: resultados da liga + pernas disputadas do mata-mata; desempate por pênaltis conta uma única vitória.
- Ações online de tática, formação e cada papel enviam apenas o campo alterado. O servidor preserva os demais papéis e continua aceitando `null` explícito para limpar um papel.
- O portal de recrutamento tolera lacunas curtas em snapshots correlacionados; a fila pós-partida fica pronta antes da primeira pintura. A posição saiu do topo, permanece no resumo.
- O chute normal teve o piso de voo reduzido de 520 ms para 360 ms; finishes deliberadamente lentos mantêm suas regras. Cada beat de chute carrega o `slot` explícito do finalizador.
