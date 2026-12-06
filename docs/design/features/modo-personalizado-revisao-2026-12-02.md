# Revisão do Modo Personalizado em 2026-12-02

Revisão do estado local, incluindo alterações ainda não commitadas. A auditoria anterior em `modo-personalizado-auditoria.md` descreve um momento anterior e não é a lista atual de controles. Esta revisão compara contrato, editor, validação, consumidores no solo e no servidor, persistência e testes. Não substitui uma campanha manual completa em aparelhos reais nem prova todas as combinações.

## Achados

1. **Recrutamento com pool de notas baixas — corrigido:** quando o Centro de Recrutamento não encontra cartas no mínimo de nota, a oferta registra o mínimo efetivo. O novo sorteio também trata ofertas antigas e conserva a oferta quando não há cartas. Fontes: `client/src/contexts/game/soloCampaign.ts`, `server/handlers.ts` e `shared/game/seatRules.ts`.
2. **Pool no draft:** como já decidido na conversa, o fallback permanece e pode oferecer cartas do catálogo fora dos filtros ou do Álbum. É um limite conhecido, não uma garantia de que o pool sempre será respeitado. Também pode relaxar o estilo por rodada. Fonte: `shared/game/ruleset/engine.ts`.
3. **Animação de país — corrigido:** o motor registra o país efetivamente sorteado na oferta. O tambor e o prazo da sala usam esse registro. O clube sorteado, o sorteio de regras e a revelação do elenco foram ligados ao jogo no mesmo dia, conforme `modo-personalizado-animacoes.md`.

## Cobertura existente

- O contrato já permite formato, calendário dentro dos limites suportados, pontos e desempate, créditos e recompensas, recrutamento, itens da loja, projetos, disciplina, missões, cartas e filtros, montagem, temporizadores, formação, táticas, técnicos e bots. Há modelos, código de compartilhamento e sorteio de regras.
- Pontos e desempate são passados às classificações de liga e grupos no cliente e servidor. As operações de loja e missões usam validação compartilhada, e a sala confere ações no servidor.
- O Álbum é individual na sala. Há testes de privacidade, início, escolha automática, reconexão, prazos, regras por formação e reservas. Regras antigas são normalizadas e o teto de nota removido fica desativado.
- Não há controle separado para regras de pontos por fase, custos individuais de treino e projetos, taxas individuais por item ou comportamento individual dos bots. A força dos bots segue a dificuldade escolhida e a ordem do draft permanece a mesma, por decisão do usuário.
- Ranking, conquistas e recompensas do modo oficial permanecem separados das partidas personalizadas. Substituições ao vivo exigiriam um sistema novo no motor, não apenas um controle.

## Próximos passos sugeridos

1. Corrigir o mínimo efetivo e a troca de oferta vazia no recrutamento, com testes no solo e na sala.
2. Revisar a personalização de custos depois de estabilizar os fluxos existentes.
3. Antes de integrar animações pendentes, preservar o resultado já sorteado e sincronizar apresentação e prazo online.
4. Testar manualmente editor e partida em celular e PC, incluindo restauração, vetos, desconexão e combinações extremas. Fazer medição de desempenho para pools restritos e oito participantes.

Em 2026-12-02, o usuário descartou calendário e chaveamento livres e recusou variar automaticamente a força entre bots. Essas opções não fazem parte do planejamento.

## Verificações desta revisão

`client/src/contexts/custom-mode.test.ts`, `server/custom-room.test.ts`, `shared/game/ruleset/formatEdit.test.ts` e `shared/game/ruleset/albumPick.test.ts`: 64 testes passaram. O caso do recrutamento foi reproduzido por chamada direta. Não foi executada a suíte completa nem inspeção visual em aparelho nesta revisão. Nenhuma consulta ou gravação D1 foi executada.
